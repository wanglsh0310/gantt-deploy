# 甘特图共享部署包（可迁移）

## 用途
- 金山文档在线表格（团队协作编辑） → CodeBuddy Agent定时抓取 → 更新gantt.html → push到Gitee Pages → 团队公网访问

## 目录结构
```
gantt-deploy/
├─ gantt.html                    甘特图页面（Agent定期覆盖数据）
├─ data.json                     兜底静态数据源（抓取失败时用）
├─ deploy-config.json            Gitee仓库+令牌配置（迁移后改）
├─ README.md                     本文件
└─ sync-agent/                   抓取Agent子目录
   ├─ package.json               依赖声明
   ├─ install.bat / install.sh   一键安装（Win/Linux）
   ├─ login.bat                  首次扫码登录
   ├─ fetch.bat                  手动抓取一次
   ├─ login-once.js              登录脚本
   ├─ fetch-gantt-data.js        抓取脚本
   ├─ chrome-profile/            独立浏览器profile（登录态跟项目走）
   └─ node_modules/              依赖（install后生成）
```

## 新机器迁移步骤（前提：已装Node.js 18+和CodeBuddy）

1. 复制整个 `gantt-deploy/` 目录到新机器。
2. 打开 `sync-agent/`，运行 `install.bat`（Win）或 `bash install.sh`（Linux/Mac）。
3. 运行 `login.bat`，扫码登录金山文档一次（登录态保存到chrome-profile/）。
4. 运行 `fetch.bat`，确认能抓到表格数据。
5. 改 `deploy-config.json`：填新机器的Gitee用户名+访问令牌。
6. 在CodeBuddy里：
   - 创建Automation定时任务（每3小时跑fetch+更新HTML+push）。
   - 或手动让CodeBuddy执行同步。
7. 团队访问 `deploy-config.json` 里的 `pagesUrl`。

## 常见问题

**Q: chrome-profile登录态过期了？**
A: 90天后会过期，重新运行 `login.bat` 扫码一次即可。

**Q: 抓不到表格数据？**
A: 金山文档可能是canvas渲染，`fetch-gantt-data.js` 里的 `page.evaluate` 需要根据实际页面结构调试。运行 `fetch.bat` 看 `fetch-error.log`。

**Q: Gitee Pages没生效？**
A: 仓库必须public，在仓库「服务 → Gitee Pages」里开启。

**Q: 团队怎么改进度？**
A: 团队成员用各自的金山账号打开表格URL改进度，Agent 3小时内自动同步到HTML。
