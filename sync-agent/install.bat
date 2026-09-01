@echo off
chcp 65001 >nul
echo ============================================
echo  甘特图同步Agent - 一键安装
echo ============================================
echo.

echo [1/3] 安装npm依赖（项目内，不污染全局）...
call npm install --no-fund --no-audit
if errorlevel 1 (
    echo [错误] npm install 失败，请确认已安装 Node.js 18+
    pause
    exit /b 1
)
echo [完成] npm依赖已安装到 node_modules
echo.

echo [2/3] 下载Playwright浏览器内核...
call npx playwright install chromium
if errorlevel 1 (
    echo [错误] Playwright浏览器内核下载失败
    pause
    exit /b 1
)
echo [完成] Playwright Chromium已就绪
echo.

echo [3/3] 检查chrome-profile目录...
if not exist "chrome-profile" mkdir chrome-profile
echo [完成] chrome-profile目录就绪
echo.

echo ============================================
echo  安装完成！
echo  下一步：
echo  1. 首次运行 login.bat 扫码登录金山文档一次
echo  2. 运行 fetch.bat 验证能抓到表格数据
echo  3. 在CodeBuddy里创建Automation定时任务
echo ============================================
pause
