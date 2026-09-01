// sync.js - 一键同步：抓取金山文档 -> 转换为 data.json -> 推送 GitHub
// 用法：node sync.js（可加 --skip-fetch 跳过抓取仅推送）
// 定时：由 Windows 任务计划程序 "GanttHourlySync" 每小时调用 sync.bat

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const AGENT_DIR = __dirname;
const REPO_DIR = path.join(AGENT_DIR, '..');
const RESULT_FILE = path.join(AGENT_DIR, 'fetch-result.json');
const DATA_FILE = path.join(REPO_DIR, 'public', 'data.json');

function log(msg) {
    console.log('[' + new Date().toLocaleString('zh-CN') + '] ' + msg);
}

function run(cmd, args, opts) {
    return execFileSync(cmd, args, Object.assign({ encoding: 'utf8', cwd: REPO_DIR }, opts));
}

(async () => {
    try {
        // 1. 抓取（--skip-fetch 可跳过）
        if (!process.argv.includes('--skip-fetch')) {
            log('开始抓取金山文档...');
            execFileSync('node', [path.join(AGENT_DIR, 'fetch-gantt-data.js')], {
                cwd: AGENT_DIR, stdio: 'inherit', timeout: 5 * 60 * 1000
            });
        }

        // 2. 校验抓取结果
        const result = JSON.parse(fs.readFileSync(RESULT_FILE, 'utf8'));
        if (result.code !== 0 || !Array.isArray(result.data) || result.data.length === 0) {
            throw new Error('抓取结果异常: ' + (result.error || 'data为空'));
        }

        // 3. 转换
        log('转换 ' + result.data.length + ' 条数据...');
        execFileSync('node', [path.join(AGENT_DIR, 'convert.js')], {
            cwd: AGENT_DIR, stdio: 'inherit', timeout: 30 * 1000
        });

        // 4. 检查数据是否有变化（无变化则不提交）
        let status;
        try {
            status = run('git', ['status', '--porcelain', 'public/data.json']).trim();
        } catch (e) {
            throw new Error('git status 失败: ' + e.message);
        }

        if (!status) {
            log('数据无变化，跳过推送');
            return;
        }

        // 5. 提交并推送
        const msg = 'auto-sync: update data.json (' + result.data.length + ' mines, ' +
            new Date().toISOString().slice(0, 16).replace('T', ' ') + ')';
        run('git', ['add', 'public/data.json']);
        run('git', ['commit', '-m', msg]);
        const pushOut = run('git', ['push', 'github', 'master']);
        log('已推送: ' + msg);
        console.log(pushOut.trim());
        log('完成，GitHub Pages 将在 1-2 分钟后自动部署');
    } catch (err) {
        log('同步失败: ' + err.message);
        fs.appendFileSync(path.join(AGENT_DIR, 'sync-error.log'),
            '[' + new Date().toISOString() + '] ' + err.message + '\n', 'utf8');
        process.exit(1);
    }
})();
