/* ==========================================================
   星座撞一下 · poster.js
   用 Canvas 直接画海报（750 x 1200），不走 DOM 截图
   —— 这样在 iOS / 安卓 / 桌面都能稳定出图，且长按可保存
   ========================================================== */

const PW = 750, PH = 1200;

function rr(c, x, y, w, h, r){
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function wrapText(c, text, maxW){
  const lines = [];
  let cur = '';
  for(const ch of text){
    if(ch === '\n'){ lines.push(cur); cur = ''; continue; }
    const t = cur + ch;
    if(c.measureText(t).width > maxW && cur){ lines.push(cur); cur = ch; }
    else cur = t;
  }
  if(cur) lines.push(cur);
  return lines;
}

function spacedWidth(c, text, gap){
  let w = 0;
  for(const ch of text) w += c.measureText(ch).width + gap;
  return w - gap;
}
function drawSpaced(c, text, x, y, gap, align){
  const w = spacedWidth(c, text, gap);
  let cx = align === 'center' ? x - w / 2 : (align === 'right' ? x - w : x);
  for(const ch of text){
    c.fillText(ch, cx, y);
    cx += c.measureText(ch).width + gap;
  }
}

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",-apple-system,sans-serif';

function baseCanvas(){
  const cv = document.createElement('canvas');
  cv.width = PW; cv.height = PH;
  const c = cv.getContext('2d');
  c.textBaseline = 'alphabetic';
  return { cv, c };
}

/* 背景：深色 + 元素色双光斑 + 顶部细线 */
function paintBG(c, col1, col2){
  c.fillStyle = '#06060c';
  c.fillRect(0, 0, PW, PH);

  let g = c.createRadialGradient(-60, -40, 20, 120, 160, 620);
  g.addColorStop(0, hexA(col1, .55));
  g.addColorStop(1, hexA(col1, 0));
  c.fillStyle = g; c.fillRect(0, 0, PW, PH);

  g = c.createRadialGradient(PW + 80, PH + 60, 20, PW - 90, PH - 180, 660);
  g.addColorStop(0, hexA(col2, .42));
  g.addColorStop(1, hexA(col2, 0));
  c.fillStyle = g; c.fillRect(0, 0, PW, PH);

  // 暗角
  g = c.createRadialGradient(PW / 2, PH / 2, 200, PW / 2, PH / 2, 720);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.55)');
  c.fillStyle = g; c.fillRect(0, 0, PW, PH);

  // 星点
  for(let i = 0; i < 90; i++){
    const x = Math.random() * PW, y = Math.random() * PH * 0.92;
    const r = Math.random() * 1.6 + .4;
    c.beginPath(); c.arc(x, y, r, 0, 6.2832);
    c.fillStyle = 'rgba(255,255,255,' + (Math.random() * .35 + .05).toFixed(3) + ')';
    c.fill();
  }
}

function hexA(hex, a){
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(s => s + s).join('') : h, 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}

/* 页头 */
function drawHeader(c, right){
  c.fillStyle = 'rgba(255,255,255,.92)';
  c.font = '700 27px ' + FONT;
  c.fillText('星座撞一下', 52, 84);
  c.fillStyle = 'rgba(255,255,255,.3)';
  c.font = '400 19px ' + FONT;
  c.textAlign = 'right';
  c.fillText(right || '三层错位实验', PW - 52, 83);
  c.textAlign = 'left';
  c.fillStyle = 'rgba(255,255,255,.1)';
  c.fillRect(52, 110, PW - 104, 1);
}

/* 底部码位（正式版替换成 wxacode 图） */
function drawQrZone(c, y, text1, text2){
  const s = 132, x = 52;
  c.strokeStyle = 'rgba(255,255,255,.18)';
  c.lineWidth = 1.5;
  c.setLineDash([7, 6]);
  rr(c, x, y, s, s, 16); c.stroke();
  c.setLineDash([]);
  c.fillStyle = 'rgba(255,255,255,.28)';
  c.font = '500 16px ' + FONT;
  c.textAlign = 'center';
  c.fillText('小程序码', x + s / 2, y + s / 2 - 2);
  c.font = '400 13px ' + FONT;
  c.fillStyle = 'rgba(255,255,255,.16)';
  c.fillText('WXACODE', x + s / 2, y + s / 2 + 20);
  c.textAlign = 'left';

  c.fillStyle = 'rgba(255,255,255,.72)';
  c.font = '600 24px ' + FONT;
  c.fillText(text1, x + s + 26, y + 52);
  c.fillStyle = 'rgba(255,255,255,.34)';
  c.font = '400 19px ' + FONT;
  c.fillText(text2, x + s + 26, y + 84);
}

/* ---------------- 人格海报 ---------------- */
function posterMe(d){
  const { cv, c } = baseCanvas();
  const el = ELS[d.el] || ELS.air;
  paintBG(c, el.c[0], el.c[1]);
  drawHeader(c);

  let y = 200;

  // 小标
  c.fillStyle = 'rgba(255,255,255,.34)';
  c.font = '500 19px ' + FONT;
  drawSpaced(c, '我 的 三 层', 52, y, 9);

  // 称号
  y += 74;
  const titleGrd = c.createLinearGradient(52, 0, PW - 52, 0);
  titleGrd.addColorStop(0, el.c[1]);
  titleGrd.addColorStop(.55, el.c[0]);
  titleGrd.addColorStop(1, '#ffffff');
  c.fillStyle = titleGrd;
  c.font = '800 60px ' + FONT;
  const tLines = wrapText(c, d.title, PW - 104);
  const shown = tLines.slice(0, 2);
  shown.forEach((ln, i) => c.fillText(ln, 52, y + i * 72));
  y += (shown.length - 1) * 72 + 44;

  // 副标题
  c.fillStyle = 'rgba(255,255,255,.52)';
  c.font = '400 24px ' + FONT;
  const sLines = wrapText(c, d.sub, PW - 110);
  sLines.slice(0, 3).forEach((ln, i) => c.fillText(ln, 52, y + i * 38));
  y += (Math.min(sLines.length, 3) - 1) * 38 + 52;

  // 三层信息
  const rows = [
    ['星座', '它以为你是谁', d.star],
    ['MBTI', '你的话怎么被解码', d.mbti],
    ['依恋', '被逼近时你怎么退', d.att]
  ];
  const rowH = 84, gap = 12;
  rows.forEach((r, i) => {
    const ry = y + i * (rowH + gap);
    c.fillStyle = 'rgba(255,255,255,.055)';
    rr(c, 52, ry, PW - 104, rowH, 18); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.08)';
    c.lineWidth = 1;
    rr(c, 52, ry, PW - 104, rowH, 18); c.stroke();

    c.fillStyle = 'rgba(255,255,255,.42)';
    c.font = '500 21px ' + FONT;
    c.fillText(r[0], 76, ry + 36);
    c.fillStyle = 'rgba(255,255,255,.22)';
    c.font = '400 15px ' + FONT;
    c.fillText(r[1], 76, ry + 61);

    c.textAlign = 'right';
    c.fillStyle = i === 2 ? el.c[0] : 'rgba(255,255,255,.94)';
    c.font = '700 27px ' + FONT;
    c.fillText(r[2], PW - 76, ry + 52);
    c.textAlign = 'left';
  });
  y += 3 * (rowH + gap) + 22;

  // 战绩
  if(d.stats){
    c.fillStyle = 'rgba(255,255,255,.14)';
    c.fillRect(52, y, PW - 104, 1);
    y += 42;
    c.fillStyle = 'rgba(255,255,255,.38)';
    c.font = '400 19px ' + FONT;
    c.fillText('战绩', 52, y);
    c.fillStyle = 'rgba(255,255,255,.86)';
    c.font = '600 22px ' + FONT;
    c.textAlign = 'right';
    c.fillText(d.stats, PW - 52, y);
    c.textAlign = 'left';
    y += 30;
  }

  // 召唤
  const ctaY = Math.max(y + 40, PH - 236);
  c.fillStyle = 'rgba(255,255,255,.9)';
  c.font = '700 30px ' + FONT;
  c.fillText(d.cta || '你也来撞一下', 52, ctaY);

  drawQrZone(c, PH - 178, '长按识别，测你的三层', '5 回合，看你把关系撞成什么样');

  c.fillStyle = 'rgba(255,255,255,.16)';
  c.font = '400 15px ' + FONT;
  c.textAlign = 'center';
  c.fillText('娱乐向性格互动 · 不构成心理诊断', PW / 2, PH - 34);
  c.textAlign = 'left';

  return cv.toDataURL('image/png');
}

/* ---------------- 双人海报 ---------------- */
function posterDuo(d){
  const { cv, c } = baseCanvas();
  const el = ELS[d.el] || ELS.air;
  paintBG(c, el.c[0], el.c[1]);
  drawHeader(c, '两个人撞一下');

  const cx = PW / 2;

  // 标题
  c.fillStyle = 'rgba(255,255,255,.34)';
  c.font = '500 19px ' + FONT;
  drawSpaced(c, '你 们 的 错 位 度', cx, 186, 9, 'center');

  // 分数环
  const rCx = cx, rCy = 316, rOut = 110, rIn = 94;
  c.beginPath(); c.arc(rCx, rCy, rOut, 0, 6.2832);
  c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 15; c.stroke();

  const ang = Math.PI * 2 * (d.score / 100) - Math.PI / 2;
  const gArc = c.createLinearGradient(rCx - 110, rCy - 110, rCx + 110, rCy + 110);
  gArc.addColorStop(0, el.c[1]);
  gArc.addColorStop(1, el.c[0]);
  c.beginPath();
  c.arc(rCx, rCy, rOut, -Math.PI / 2, ang);
  c.strokeStyle = gArc; c.lineWidth = 15; c.lineCap = 'round'; c.stroke();

  c.textAlign = 'center';
  c.fillStyle = gArc;
  c.font = '800 72px ' + FONT;
  c.fillText(String(d.score), rCx, rCy + 18);
  c.fillStyle = 'rgba(255,255,255,.34)';
  c.font = '500 16px ' + FONT;
  drawSpaced(c, '契 合 度', rCx, rCy + 50, 5, 'center');
  c.textAlign = 'left';

  // 结论标题
  c.textAlign = 'center';
  c.fillStyle = 'rgba(255,255,255,.95)';
  c.font = '700 36px ' + FONT;
  c.fillText(d.tier, rCx, 494);
  c.textAlign = 'left';

  let y = 534;

  // 两个人
  const people = [
    { label: '你', p: d.me },
    { label: '对方', p: d.other }
  ];
  people.forEach((p, i) => {
    const py = y + i * 92;
    c.fillStyle = 'rgba(255,255,255,.055)';
    rr(c, 52, py, PW - 104, 80, 17); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1;
    rr(c, 52, py, PW - 104, 80, 17); c.stroke();

    c.fillStyle = 'rgba(255,255,255,.34)';
    c.font = '400 16px ' + FONT;
    c.fillText(p.label, 76, py + 30);

    c.fillStyle = 'rgba(255,255,255,.9)';
    c.font = '600 20px ' + FONT;
    c.fillText(p.p.star + ' · ' + p.p.mbti + ' · ' + p.p.att, 76, py + 60);

    c.textAlign = 'right';
    c.fillStyle = el.c[0];
    c.font = '700 22px ' + FONT;
    c.fillText(p.p.title, PW - 76, py + 50);
    c.textAlign = 'left';
  });
  y += 2 * 92 + 18;

  // 三条结论
  c.fillStyle = 'rgba(255,255,255,.14)';
  c.fillRect(52, y, PW - 104, 1);
  y += 40;
  c.font = '400 20px ' + FONT;
  (d.lines || []).slice(0, 3).forEach(ln => {
    c.fillStyle = el.c[0];
    c.beginPath(); c.arc(60, y - 7, 4, 0, 6.2832); c.fill();
    c.fillStyle = 'rgba(255,255,255,.72)';
    const ls = wrapText(c, ln, PW - 150);
    ls.forEach((t, i) => c.fillText(t, 84, y + i * 32));
    y += ls.length * 32 + 12;
  });

  const ctaY = Math.max(y + 34, PH - 236);
  c.fillStyle = 'rgba(255,255,255,.9)';
  c.font = '700 28px ' + FONT;
  c.fillText('把这条发给 TA', 52, ctaY);
  drawQrZone(c, PH - 178, '长按识别，撞你们的关系', '5 回合，看你把关系撞成什么样');

  c.fillStyle = 'rgba(255,255,255,.16)';
  c.font = '400 15px ' + FONT;
  c.textAlign = 'center';
  c.fillText('娱乐向性格互动 · 不构成心理诊断', PW / 2, PH - 34);
  c.textAlign = 'left';

  return cv.toDataURL('image/png');
}
