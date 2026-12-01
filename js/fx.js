/* ==========================================================
   星座撞一下 · fx.js
   星空 / 触感 / toast / 温度轨迹
   ========================================================== */

/* ---------- 星空 ---------- */
/* 只绘制一次，靠 CSS 对整层做缓慢的透明度呼吸。
   之前是整屏 canvas 每帧 clear + 重画上百颗星，在 2K/4K 屏上是非常稳定的一笔持续开销；
   静态星空观感几乎一样，却把空闲绘制成本降到接近 0。 */
(function starfield(){
  const c = document.getElementById('stars');
  if(!c) return;
  const x = c.getContext('2d');
  let w = 0, h = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  function build(){
    w = c.clientWidth || innerWidth;
    h = c.clientHeight || innerHeight;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(110, (w * h) / 9000));
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#fff';
    for(let i = 0; i < count; i++){
      x.globalAlpha = Math.random() * 0.4 + 0.1;
      x.beginPath();
      x.arc(Math.random() * w, Math.random() * h, Math.random() * 1.2 + 0.3, 0, 6.2832);
      x.fill();
    }
    x.globalAlpha = 1;
  }

  build();
  let timer = null;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(build, 180);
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
