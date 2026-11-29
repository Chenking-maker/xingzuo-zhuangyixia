# 星座撞一下

星座 × MBTI × 依恋类型的关系实验小游戏（可玩 H5 版）。

玩法：选星座（或填生日自动识别）→ 选 MBTI（可 32 题自评）→ 5 道依恋问答 → 与 NPC 进行 5 回合关系实验 → 得到错位报告。支持分享海报、撞好友邀请、12 星座图鉴。

## 本地运行

```bash
python -m http.server 8000
```

浏览器打开 http://localhost:8000

## 部署

纯静态站点，无后端依赖，上传到任意静态托管即可：

- **GitHub Pages**：仓库 Settings → Pages → Source 选 `main` 分支根目录；若用子目录，则把本目录内容推到 `gh-pages` 分支。
- 也可直接双击 `index.html` 打开（`file://` 下所有功能可用，调试入口 `?demo=` 仅在本地生效）。

## 调试入口

本地/本地服务器下可用：`?demo=star|birth|mbti|mq|quiz|card|play|react|result|atlas|poster|duo|duoposter`。部署到线上后自动禁用。
