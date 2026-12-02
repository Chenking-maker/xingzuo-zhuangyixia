#!/usr/bin/env bash
# 用法：GITHUB_PAT=你的token bash deploy-github.sh
# token 仅用于本次进程，不写入任何文件；用完请到 GitHub 撤销该 PAT。
set -e
PAT="${GITHUB_PAT}"
if [ -z "$PAT" ]; then echo "缺少 GITHUB_PAT 环境变量"; exit 1; fi

OWNER="Chenking-maker"
REPO="xingzuo-zhuangyixia"
BRANCH="main"
API="https://api.github.com"
HDR_AUTH="Authorization: Bearer $PAT"
HDR_API="Accept: application/vnd.github+json"
HDR_VER="X-GitHub-Api-Version: 2022-11-28"

# Windows schannel 离线无法校验证书吊销，需 --ssl-no-revoke
CURL="curl -sS --ssl-no-revoke -H '$HDR_AUTH' -H '$HDR_API' -H '$HDR_VER'"

echo "=== 1. 创建公开仓库 ==="
HTTP=$(curl -sS --ssl-no-revoke -o /tmp/gh_create.json -w "%{http_code}" \
  -X POST "$API/user/repos" \
  -H "$HDR_AUTH" -H "$HDR_API" -H "$HDR_VER" \
  -d "{\"name\":\"$REPO\",\"description\":\"星座撞一下 — 星座×MBTI×依恋的关系实验 H5 游戏\",\"private\":false,\"auto_init\":false,\"has_pages\":true}")
echo "HTTP $HTTP"; cat /tmp/gh_create.json; echo
if [ "$HTTP" != "201" ]; then echo "仓库创建失败（若已存在可跳过，继续推送）"; fi

echo "=== 2. 配置 git 并推送 ==="
cd "$(dirname "$0")"
git init -q
git config user.name "Chenking-maker"
git config user.email "chenking@example.com"
git add index.html css js README.md
git commit -q -m "feat: 星座撞一下 H5 可玩版" || echo "无改动或已提交"
git branch -M "$BRANCH"
git remote remove origin 2>/dev/null || true
git remote add origin "https://x-access-token:${PAT}@github.com/${OWNER}/${REPO}.git"
git push -q -u origin "$BRANCH" --force
# 清除 .git/config 中嵌入的 token，避免凭证残留
git remote set-url origin "https://github.com/${OWNER}/${REPO}.git"
echo "推送完成（已从本地 git 配置移除 token）"

echo "=== 3. 开启 GitHub Pages ==="
HTTP=$(curl -sS --ssl-no-revoke -o /tmp/gh_pages.json -w "%{http_code}" \
  -X POST "$API/repos/$OWNER/$REPO/pages" \
  -H "$HDR_AUTH" -H "$HDR_API" -H "$HDR_VER" \
  -d "{\"source\":{\"branch\":\"$BRANCH\",\"path\":\"/\"},\"build_type\":\"workflow\"}")
echo "HTTP $HTTP"; cat /tmp/gh_pages.json; echo

echo "=== 4. 等待 Pages 就绪并验证 ==="
for i in 1 2 3 4 5 6 7 8 9 10; do
  STATUS=$(curl -sS --ssl-no-revoke "$API/repos/$OWNER/$REPO/pages" -H "$HDR_AUTH" -H "$HDR_API" -H "$HDR_VER" | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{try{console.log(JSON.parse(s).status||'?')}catch(e){console.log('?')}})")
  echo "Pages status: $STATUS"
  [ "$STATUS" = "built" ] && break
  sleep 6
done
echo "=== 完成 ==="
echo "网站地址: https://$OWNER.github.io/$REPO/"
