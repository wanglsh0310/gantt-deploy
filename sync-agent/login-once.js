// login-once.js - 首次登录金山文档，保存登录态到独立profile目录
// 运行后弹出浏览器，扫码登录金山文档，登录成功后关闭浏览器，cookie保存到 ./chrome-profile/
// 这个profile跟着项目走，迁移到其他机器可直接复用（90天内有效）

const { chromium } = require('playwright');
const path = require('path');

const PROFILE_DIR = path.join(__dirname, 'chrome-profile');
const KDOCS_URL = 'https://www.kdocs.cn/l/cpKzf2frwjWm';

(async () => {
    console.log('启动浏览器，使用独立profile:', PROFILE_DIR);
    const context = await chromium.launchPersistentContext(PROFILE_DIR, {
        headless: false,
        viewport: { width: 1280, height: 800 },
        args: ['--disable-blink-features=AutomationControlled']
    });

    // launchPersistentContext 自带一个空白页，直接用它
    const page = context.pages().length > 0 ? context.pages()[0] : await context.newPage();
    console.log('打开金山文档:', KDOCS_URL);
    await page.goto(KDOCS_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });

    console.log('========================================');
    console.log('  请在弹出的浏览器窗口里完成扫码登录');
    console.log('  登录成功并看到表格内容后，');
    console.log('  回到这个命令行窗口按回车继续...');
    console.log('========================================');

    // 等待用户确认登录完成
    process.stdin.resume();
    await new Promise(resolve => {
        process.stdin.once('data', () => resolve());
    });

    console.log('正在保存登录态到:', PROFILE_DIR);
    await context.close();
    console.log('登录态已保存。后续fetch-gantt-data.js会自动复用，无需再次登录。');
})();
