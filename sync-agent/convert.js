// 一次性转换：fetch-result.json -> public/data.json
const fs = require('fs');
const path = require('path');

const src = JSON.parse(fs.readFileSync(path.join(__dirname, 'fetch-result.json'), 'utf8'));
if (src.code !== 0 || !Array.isArray(src.data)) {
    console.error('fetch-result.json 数据异常: ' + (src.error || 'no data'));
    process.exit(1);
}

let lastCorp = '';
const out = src.data.map(r => {
    if (r.secondCorp) lastCorp = r.secondCorp;
    const cleanName = s => (s || '').replace(/\s+/g, '');
    return {
        secondCorp: r.secondCorp || lastCorp,
        mine: r.mine || '',
        location: r.location || '',
        leader: cleanName(r.leader),
        team: (r.team || '').split('\n').map(s => s.trim()).filter(Boolean).join('、'),
        p1Start: r.p1Start || '',
        p1TrainEnd: r.p1TrainEnd || '',
        p1End: r.p1End || '',
        p2Start: r.p2Start || '',
        p2End: r.p2End || '',
        manuallyPercent: ''
    };
});

const outFile = path.join(__dirname, '..', 'public', 'data.json');
fs.writeFileSync(outFile, JSON.stringify(out, null, 2), 'utf8');
console.log('已写入 ' + outFile + '，共 ' + out.length + ' 条');
