// fetch-gantt-data.js - 抓取金山文档在线表格数据，UTF-8写文件
// 用 APP.workbook.getActiveSheet().getCell(row,col).getValue().private.value.private.str 取值
// 输出：fetch-result.json（UTF-8）

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const PROFILE_DIR = path.join(__dirname, 'chrome-profile');
const KDOCS_URL = 'https://www.kdocs.cn/l/cpKzf2frwjWm';
const OUT_FILE = path.join(__dirname, 'fetch-result.json');

// 字段映射
const FIELD_MAP = {
    '二级企业': 'secondCorp',
    '三级矿山': 'mine',
    '矿山名称': 'mine',
    '地理位置': 'location',
    '负责人': 'leader',
    '团队人员': 'team',
    '团队': 'team',
    '一阶段起始时间': 'p1Start',
    '一阶段起始': 'p1Start',
    '培训结束时间': 'p1TrainEnd',
    '培训结束': 'p1TrainEnd',
    '一阶段培训结束时间': 'p1TrainEnd',
    '一阶段总体结束时间': 'p1End',
    '一阶段结束': 'p1End',
    '二阶段起始时间': 'p2Start',
    '二阶段起始': 'p2Start',
    '二阶段结束时间': 'p2End',
    '二阶段结束': 'p2End',
    '完成进度': 'manuallyPercent',
    '完成进度%': 'manuallyPercent'
};

(async () => {
    let context;
    try {
        // HEADLESS=1 时无头运行（定时任务用）；默认有头，便于扫码登录调试
        const headless = process.env.HEADLESS === '1';
        context = await chromium.launchPersistentContext(PROFILE_DIR, {
            headless,
            viewport: { width: 1280, height: 800 }
        });
        const page = context.pages().length > 0 ? context.pages()[0] : await context.newPage();
        console.log('打开金山文档:' + KDOCS_URL);
        await page.goto(KDOCS_URL, { waitUntil: 'load', timeout: 60000 });

        try {
            await page.waitForFunction(() => window.APP && window.APP.workbook && window.APP.sheetLoaded === true, { timeout: 20000 });
            console.log('sheetLoaded=true');
        } catch (e) {
            console.log('等sheetLoaded超时，继续...');
        }
        await page.waitForTimeout(3000);

        const result = await page.evaluate((fieldMap) => {
            const wb = window.APP && window.APP.workbook;
            if (!wb) return { code: 1, error: 'no workbook' };
            const sheet = wb.getActiveSheet && wb.getActiveSheet();
            if (!sheet) return { code: 1, error: 'no activesheet' };

            function getCellVal(row, col) {
                try {
                    const cell = sheet.getCell(row, col);
                    if (!cell) return '';
                    if (typeof cell.getValue === 'function') {
                        const v = cell.getValue();
                        if (v && v.private && v.private.value && v.private.value.private) {
                            const p = v.private.value.private;
                            if (p.str) return String(p.str);
                            // 数字类型兜底（如进度百分比）
                            if (p.num !== undefined && p.num !== null && p.num !== '') return String(p.num);
                        }
                    }
                    if (cell.private && cell.private.value && cell.private.value.private && cell.private.value.private.str) {
                        return String(cell.private.value.private.str);
                    }
                    try {
                        const j = JSON.parse(JSON.stringify(cell));
                        if (j && j.private && j.private.value && j.private.value.private && j.private.value.private.str) {
                            return String(j.private.value.private.str);
                        }
                    } catch (e) {}
                    return '';
                } catch (e) { return ''; }
            }

            // 找表头行：前10行
            let headerRowIdx = -1;
            const colCountProbe = 15;
            for (let r = 0; r < 10; r++) {
                for (let c = 0; c < colCountProbe; c++) {
                    const v = getCellVal(r, c);
                    if (v.includes('二级企业') || v.includes('矿山') || v.includes('负责人') || v === '序号') {
                        headerRowIdx = r;
                        break;
                    }
                }
                if (headerRowIdx >= 0) break;
            }

            if (headerRowIdx < 0) {
                const samples = [];
                for (let r = 0; r < 10; r++) {
                    const row = [];
                    for (let c = 0; c < colCountProbe; c++) row.push(getCellVal(r, c));
                    samples.push(row);
                }
                return { code: 1, error: '未找到表头行', samples };
            }

            // 建立列映射：先精确匹配，再模糊匹配（解决"完成进度(%)"等变体）
            const colToField = {};
            for (let c = 0; c < 30; c++) {
                const h = getCellVal(headerRowIdx, c);
                if (!h) continue;
                // 1. 精确匹配
                if (fieldMap[h]) {
                    colToField[c] = fieldMap[h];
                    continue;
                }
                // 2. 模糊匹配（去空格后按关键词）
                const hTrim = h.replace(/\s+/g, '');
                for (const key in fieldMap) {
                    if (hTrim.includes(key)) {
                        // 同一字段多列时只取第一次出现的列
                        if (!Object.values(colToField).includes(fieldMap[key])) {
                            colToField[c] = fieldMap[key];
                        }
                        break;
                    }
                }
            }

            // 扫数据：动态读取表格实际行数（兜底500行）
            let maxRow = 500;
            try {
                if (typeof sheet.getMaxRows === 'function') {
                    maxRow = sheet.getMaxRows();
                } else if (sheet.rowCount) {
                    maxRow = sheet.rowCount;
                }
            } catch (e) {}
            if (!maxRow || maxRow > 2000) maxRow = 2000;
            // 从表头后开始，扫描到表格末尾
            const scanEnd = Math.max(headerRowIdx + 1, Math.min(maxRow, headerRowIdx + 1 + 2000));
            const debugRows = [];
            for (let r = headerRowIdx + 1; r < scanEnd; r++) {
                const row = {};
                row._rowIdx = r;
                for (const c in colToField) {
                    row[colToField[c]] = getCellVal(r, parseInt(c));
                }
                // 也看第0列（序号列）
                row._col0 = getCellVal(r, 0);
                debugRows.push(row);
            }

            // 数据行：有 secondCorp 或 mine 任一非空就算数据行
            // 不用连续3空行判断（合并单元格会有间断）
            const data = [];
            for (const row of debugRows) {
                if (row.mine || row.secondCorp) {
                    const obj = {};
                    for (const c in colToField) {
                        obj[colToField[c]] = row[colToField[c]] || '';
                    }
                    data.push(obj);
                }
            }

            return {
                code: 0,
                headerRowIdx,
                colToField,
                count: data.length,
                data,
                debugRows: debugRows.slice(0, 10) // 前10行调试信息
            };
        }, FIELD_MAP);

        // UTF-8 写文件
        fs.writeFileSync(OUT_FILE, JSON.stringify(result, null, 2), 'utf8');
        console.log('结果已写入: ' + OUT_FILE);
        console.log('count: ' + result.count);
        await context.close();
    } catch (err) {
        console.log('抓取失败:' + err.message);
        fs.writeFileSync(OUT_FILE, JSON.stringify({ code: 1, error: err.message }), 'utf8');
        if (context) await context.close();
        process.exit(1);
    }
})();
