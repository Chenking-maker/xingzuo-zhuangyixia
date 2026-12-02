<div align="center">

# 星座撞一下 × 恋爱实验室

**星座 × MBTI × 依恋类型的三层错位人格实验**
再附一间「把说不出口的话先练一遍」的聊天练习室

[![在线试玩](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-live-6C5CE7?style=flat-square)](https://chenking-maker.github.io/xingzuo-zhuangyixia/)
[![License](https://img.shields.io/github/license/Chenking-maker/xingzuo-zhuangyixia?style=flat-square&color=6C5CE7)](LICENSE)
[![Vanilla JS](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?style=flat-square&logo=javascript&logoColor=black)](#技术笔记)
[![No Build](https://img.shields.io/badge/build-none-00B894?style=flat-square)](#本地运行)

[在线体验](https://chenking-maker.github.io/xingzuo-zhuangyixia/) · [功能](#功能) · [技术笔记](#技术笔记) · [本地运行](#本地运行) · [后端服务](https://github.com/Chenking-maker/constellation-love-lab)

</div>

![首页：斜切双入口](docs/screenshots/hero.jpg)

---

## 这是什么

一个纯前端、零构建的双入口小站，两个玩法共用一套视觉语言：

| 入口 | 你在做什么 | 产出 |
|---|---|---|
| **星座撞一下** | 选星座（或填生日自动识别）→ 选 MBTI（可 32 题自评）→ 5 道依恋问答 → 与 NPC 打 5 个回合的关系实验 | 一张「三层错位」报告 + 可分享海报 |
| **恋爱实验室** | 导入你导出的聊天记录（最多 3 天），提取双方的表达习惯，练习怎么回应 | 对话模拟 / 心情分析 / 回复预演 |

首屏是两个互补的斜切入口，桌面端 hover 会互相让位；手机端自动堆叠成上下两张卡。

> 娱乐向性格互动，不是心理测评，也不预测任何真实关系。报告只描述「这几层设定撞在一起会怎样」，不描述「你是什么人」。

---

## 功能

### 星座撞一下

- **12 星座图鉴** —— 每个星座一套性格设定与关系倾向，不是标签，是「在这种设定下会怎么反应」
- **MBTI 自评** —— 32 题，四维打分，允许「不确定」，不强迫二分
- **依恋问卷** —— 5 题定出安全 / 焦虑 / 回避倾向，作为第三层变量
- **5 回合情境博弈** —— 每回合在几个动作里选一个，关系温度要尽量停在 35–70：太冷会断，太热会烧
- **错位报告** —— 三层设定叠加后给出「你们会在哪撞、为什么撞、撞完会怎样」
- **分享海报** —— Canvas 现场绘制，不依赖任何外部图片服务
- **撞好友** —— 生成邀请链接，对方撞完能和你对拼

### 恋爱实验室（需后端）

- **聊天记录解析** —— 导入导出的聊天文本，按时间切分并提取双方的表达特征
- **三种练习模式** —— 模拟聊天、心情分析、回复预演
- **72 小时数据纪律** —— 画像与导入内容自创建起固定保留 72 小时，追加不延期，到期由清理任务删除
- **两种开通方式** —— 支付宝在线付款或兑换码，都不自动续费

<table>
<tr>
<td width="50%"><img src="docs/screenshots/lab.jpg" alt="恋爱实验室营销页"><br><sub>营销页：文案 + 对话练习示意卡</sub></td>
<td width="50%"><img src="docs/screenshots/app.jpg" alt="对话练习页"><br><sub>练习页：左侧人物设定，右侧对话 / 分析 / 预演</sub></td>
</tr>
</table>

<img src="docs/screenshots/plans.jpg" alt="开通中心" width="100%">
<sub>开通中心：价目、兑换码、订单，默认深色，与首页同一片底色</sub>

<img src="docs/screenshots/mobile.jpg" alt="手机端" width="320" align="right">

### 移动端

斜切在竖屏会堆叠成两张完整卡片，按钮高度不低于 44px，字号不缩到读不清。右侧是真实 390px 宽度下的渲染结果，不是等比缩放的效果图。

<br clear="right">

---

## 本地运行

纯静态，不需要 Node、不需要打包：

```bash
python -m http.server 8000
# 或
npx serve .
```

打开 <http://localhost:8000>。直接双击 `index.html` 也能玩（`file://` 下功能完整，调试入口只在本地生效）。

### 调试入口

本地可用 `?demo=star|birth|mbti|quiz|card|play|react|result|atlas|poster|duo|duoposter` 直接跳到指定步骤，线上自动禁用。

### 需要后端的部分

`lab-app.html` 的对话练习依赖 [constellation-love-lab](https://github.com/Chenking-maker/constellation-love-lab) 提供的 Node 服务（含 SQLite、支付宝、模型通道）。纯静态部署下这些页面会提示服务未连接，星座部分不受影响。

---

## 目录结构

```
.
├── index.html            # 双入口首页 + 星座玩法
├── lab.html              # 恋爱实验室营销页
├── lab-app.html          # 对话练习（需后端）
├── plans.html            # 开通中心（需后端）
├── lab-checkout.html     # 收银台
├── css/
│   ├── base.css          # 变量、重置、公共组件
│   ├── game.css          # 首页斜切、星座流程、报告、海报
│   └── love-lab.css      # 实验室与开通中心（深色优先）
├── js/
│   ├── app.js            # 星座流程状态机
│   ├── data.js           # 12 星座 / MBTI 题 / 依恋题 / 情境库
│   ├── collision.js      # 三层叠加与温度计算
│   ├── fx.js             # 动效与粒子
│   ├── poster.js         # Canvas 海报
│   ├── love-lab.js       # 练习页
│   ├── plans.js          # 开通中心
│   └── checkout.js       # 收银台
├── docs/screenshots/     # README 配图
├── sitemap.xml
└── llms.txt              # 给 AI 读的站点说明
```

---

## 技术笔记

**斜切双入口**：两块面板用互补的 `clip-path` 切同一个矩形，接缝由 CSS 变量 `--cut` 控制。悬停时用 `:has()` 让接缝整体偏移，两侧同时让位，不需要 JS：

```css
.gate-left  { clip-path: polygon(0 0, calc(50% + var(--cut)) 0, calc(50% - var(--cut)) 100%, 0 100%); }
.gate-right { clip-path: polygon(calc(50% + var(--cut)) 0, 100% 0, 100% 100%, calc(50% - var(--cut)) 100%); }
.gate:has(.gate-left:hover)  { --cut: 150px; }
.gate:has(.gate-right:hover) { --cut: -150px; }
```

带 `@supports not selector(:has(*))` 与 `prefers-reduced-motion` 降级，老浏览器退化成静态双栏。

**没有内联事件处理器**：站点 CSP 是 `script-src 'self'`，任何 `onclick=""` 都会被拦掉且控制台只报一句含糊的拒绝。所有交互走 `addEventListener`，按钮在 `boot()` 里统一绑定。

**主题是同一套逻辑推导出来的，不是两套皮肤**：深色为默认（首页底色 `#05050a`），浅色由同一组语义变量推导。变量名保持不变，避免业务代码里引用的 `var(--sub)` 之类失效。

**数据不留在浏览器里**：星座结果是纯前端计算，不落库；实验室内容全部在后端，72 小时后由服务端清理任务删除。

---

## 已知边界

- 星座部分完全离线可玩；实验室部分依赖后端，纯静态部署下不可用
- 支付默认跑沙箱，页面顶部会明确标注「沙箱测试环境，不是真实收款」
- 没有账号体系之外的追踪，没有第三方统计脚本
- 中文排版为主，未做多语言

## 路线图

- [ ] 星座图鉴补完每个星座的「冲突场景」独立页
- [ ] 报告支持导出长图（当前是海报）
- [ ] 实验室支持多人共同练习
- [ ] 接入真实收款（当前为沙箱 + 兑换码）

---

## 许可

代码以 [MIT](LICENSE) 许可开放，欢迎参考实现方式。
「星座撞一下」「恋爱实验室」的名称、文案、星座设定文本与视觉设计版权保留，请勿直接用于同名商业产品。

<div align="center">
<sub>如果这个项目让你有点想法，给个 ⭐ 是最好的鼓励</sub>
</div>
