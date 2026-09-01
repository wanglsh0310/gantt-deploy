@echo off
chcp 65001 >nul
echo ============================================
echo  抓取金山文档表格数据（输出到fetch-result.json）
echo ============================================
node fetch-gantt-data.js > fetch-result.json 2> fetch-error.log
type fetch-result.json
echo.
echo 结果已保存到 fetch-result.json，错误日志在 fetch-error.log
pause
