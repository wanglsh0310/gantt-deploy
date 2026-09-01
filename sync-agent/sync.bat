@echo off
rem 一键同步入口：供任务计划程序调用，也支持手动双击执行
rem 无头模式运行浏览器（不弹窗）；调试时手动跑 fetch.bat 即有头
cd /d "%~dp0"
set HEADLESS=1
node sync.js >> sync-run.log 2>&1
