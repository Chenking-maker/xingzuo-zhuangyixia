/* ==========================================================
   星座撞一下 · fx.js
   星空 / 触感 / toast / 温度轨迹
   ========================================================== */

/* ---------- 星空 ---------- */
(function starfield(){
  const c = document.getElementById('stars');
  if(!c) return;
  const x = c.getContext('2d');
  let dots = [], w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);

  function build(){
    w = c.clientWidth || innerWidth;
    h = c.clientHeight || innerHeight;
    c.width = w * dpr; c.height = h * dpr;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(150, (w * h) / 5200));
    dots = [];
    for(let i = 0; i < count; i++){
      dots.push({
        px: Math.random() * w,
        py: Math.random() * h,
        r: Math.random() * 1.25 + 0.25,
        a: Math.random() * 0.42 + 0.1,
        sp: Math.random() * 0.9 + 0.25,
        ph: Math.random() * Math.PI * 2
      });
    }
  }

  let t = 0, raf = null, paused = false;
  function frame(){
    if(paused) return;
    t += 0.016;
    x.clearRect(0, 0, w, h);
    for(let i = 0; i < dots.length; i++){
      const d = dots[i];
      const a = d.a * (0.6 + 0.4 * Math.sin(t * d.sp + d.ph));
      x.beginPath();
      x.arc(d.px, d.py, d.r, 0, 6.2832);
      x.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      x.fill();
    }
    raf = requestAnimationFrame(frame);
  }

  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  build();
  if(reduce){ // 静态绘制一次
    for(const d of dots){
      x.beginPath(); x.arc(d.px, d.py, d.r, 0, 6.2832);
      x.fillStyle = 'rgba(255,255,255,' + d.a.toFixed(3) + ')'; x.fill();
    }
  } else {
    frame();
  }

  let timer = null;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { build(); if(reduce) return; }, 160);
  });
  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
    if(!paused && !reduce && !raf) frame();
  });
})();

/* ---------- 触感反馈 ---------- */
function haptic(ms){
  try{ if(navigator.vibrate) navigator.vibrate(ms || 8); }catch(e){}
}

/* ---------- toast ---------- */
let _toastTimer = null;
function toast(msg){
  const el = document.getElementById('toast');
  if(!el) return;
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('on'), 1800);
}

/* ---------- 温度轨迹（折线） ---------- */
function drawSpark(canvas, hist){
  if(!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = canvas.clientWidth || canvas.parentElement.clientWidth || 320;
  const H = 26;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const x = canvas.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, W, H);

  const pad = 4;
  const top = pad, bot = H - pad;
  const yOf = v => bot - (v / 100) * (bot - top);

  // 安全区带
  x.fillStyle = 'rgba(255,255,255,.05)';
  x.fillRect(0, yOf(70), W, yOf(35) - yOf(70));

  // 安全区上下界虚线
  x.strokeStyle = 'rgba(255,255,255,.1)';
  x.setLineDash([2, 3]);
  x.lineWidth = 1;
  [35, 70].forEach(v => {
    x.beginPath(); x.moveTo(0, yOf(v)); x.lineTo(W, yOf(v)); x.stroke();
  });
  x.setLineDash([]);

  if(!hist || !hist.length) return;

  // 从 50 开始画
  const pts = [{ v: 50, safe: true }].concat(hist);
  const n = pts.length;
  const dx = n > 1 ? W / (n - 1) : 0;

  // 面积
  const grd = x.createLinearGradient(0, top, 0, bot);
  grd.addColorStop(0, 'rgba(255,255,255,.16)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  x.beginPath();
  x.moveTo(0, bot);
  pts.forEach((p, i) => x.lineTo(i * dx, yOf(p.v)));
  x.lineTo((n - 1) * dx, bot);
  x.closePath(); x.fillStyle = grd; x.fill();

  // 折线
  x.beginPath();
  pts.forEach((p, i) => { i ? x.lineTo(i * dx, yOf(p.v)) : x.moveTo(0, yOf(p.v)); });
  x.strokeStyle = 'rgba(255,255,255,.55)';
  x.lineWidth = 1.5; x.lineJoin = 'round'; x.stroke();

  // 点
  pts.forEach((p, i) => {
    x.beginPath();
    x.arc(i * dx, yOf(p.v), i === n - 1 ? 2.6 : 1.6, 0, 6.2832);
    x.fillStyle = p.safe ? 'rgba(255,255,255,.95)' : 'rgba(255,92,122,.95)';
    x.fill();
  });
}
