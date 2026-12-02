/* ==========================================================
   星座撞一下 · app.js
   流程 / 玩法 / 分享 / 双人撞击
   ========================================================== */

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const S = {
  me: { star:null, el:null, mbti:null, att:null, name:'', gridStar:null, birthStar:null },
  lock: false,
  other: null,
  mode: 'solo',
  npc: null,
  temp: 50,
  round: 0,
  safe: 0,
  hist: [],
  worst: null,
  best: null,
  lastNpc: null,
  posterType: 'me'
};

/* ---------------- 基础 ---------------- */
function goto(id){
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('on'));
  const el = $(id);
  if(!el) return;
  el.classList.add('on');
  document.body.dataset.screen = id;
  const step = ['s-play','s-card'].includes(id) ? 2 : ['s-result','s-duo','s-atlas'].includes(id) ? 3 : 1;
  document.querySelectorAll('.journey li').forEach(item => {
    const n = Number(item.dataset.step);
    item.classList.toggle('current', n === step);
    item.classList.toggle('complete', n < step);
    if(n === step) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current');
  });
  $('railTitle').innerHTML = step === 1 ? '先认识你，<br>再遇见不同的 TA。' : step === 2 ? '同一句话，<br>可能有两种回声。' : '每次碰撞，<br>都多懂彼此一点。';
  $('railDescription').textContent = step === 1 ? '三个侧面，拼出一个不一样的你。' : step === 2 ? '观察对方的回应，找到刚刚好的距离。' : '结果是游戏里的一个切面，关系还有更多可能。';
  $('railProfile').textContent = [S.me.star, S.me.mbti, S.me.att && ATT[S.me.att].n].filter(Boolean).join(' / ') || '等待认识你';
  document.querySelector('.help-menu').open = false;
  el.scrollTop = 0;
  try{ el.scrollTo(0, 0); }catch(e){}
}

function setElement(el){
  S.me.el = el;
  document.documentElement.setAttribute('data-el', el || 'air');
}

function glyphOf(starName){
  const s = STARS.find(x => x.n === starName);
  return s ? s.gl : '\u2726';
}
function elOf(starName){
  const s = STARS.find(x => x.n === starName);
  return s ? s.g : 'air';
}

/* ---------------- 星座 ---------------- */
(function buildStars(){
  const grid = $('starGrid');
  STARS.forEach(s => {
    const b = document.createElement('button');
    b.className = 'cell';
    b.type = 'button';
    b.innerHTML = '<span class="glyph">' + s.gl + '</span><b>' + s.n.replace('座','') + '</b><s>' + s.d + '</s>';
    b.onclick = () => {
      [...grid.children].forEach(c => c.classList.remove('sel'));
      b.classList.add('sel');
      S.me.gridStar = s.n;
      S.me.star = s.n;
      setElement(s.g);
      $('btnStar').disabled = false;
      $('btnStar').setAttribute('aria-disabled', 'false');
      haptic(8);
    };
    grid.appendChild(b);
  });
})();

let modeStar = 'star';
let byBirthOk = false;

function setMode(m){
  modeStar = m;
  $('tabStar').classList.toggle('sel', m === 'star');
  $('tabBirth').classList.toggle('sel', m === 'birth');
  $('tabStar').setAttribute('aria-pressed', String(m === 'star'));
  $('tabBirth').setAttribute('aria-pressed', String(m === 'birth'));
  $('starPanel').style.display = m === 'star' ? 'block' : 'none';
  $('birthPanel').style.display = m === 'birth' ? 'block' : 'none';
  S.me.star = m === 'star' ? S.me.gridStar : S.me.birthStar;
  [...$('starGrid').children].forEach((cell, i) => cell.classList.toggle('sel', m === 'star' && STARS[i].n === S.me.gridStar));
  if(m === 'star') setElement(S.me.gridStar ? elOf(S.me.gridStar) : null);
  else if(S.me.birthStar) setElement(elOf(S.me.birthStar));
  const ready = m === 'star' ? !!S.me.gridStar : byBirthOk;
  $('btnStar').disabled = !ready;
  $('btnStar').setAttribute('aria-disabled', String(!ready));
}

(function buildBirth(){
  const ms = $('monthSel'), ds = $('daySel'), out = $('birthOut');
  let html = '<option value="0">月份</option>';
  for(let i = 1; i <= 12; i++) html += '<option value="' + i + '">' + i + ' 月</option>';
  ms.innerHTML = html;

  function fillDays(){
    const m = +ms.value;
    const md = [0,31,29,31,30,31,30,31,31,30,31,30,31];
    let h = '<option value="0">日期</option>';
    if(m > 0) for(let i = 1; i <= md[m]; i++) h += '<option value="' + i + '">' + i + ' 日</option>';
    ds.innerHTML = h;
  }
  fillDays();

  function judge(){
    const m = +ms.value, d = +ds.value;
    byBirthOk = false;
    out.classList.remove('on');
    $('btnStar').disabled = true;
    if(!m || !d) return;
    const s = STARS.find(x => {
      const p = x.d.split(' – ').map(t => t.split('.').map(Number));
      const sm = p[0][0], sd = p[0][1], em = p[1][0], ed = p[1][1];
      return (m === sm && d >= sd) || (m === em && d <= ed);
    });
    if(!s) return;
    S.me.birthStar = s.n;
    S.me.star = s.n;
    setElement(s.g);
    byBirthOk = true;
    out.innerHTML = '你是 <b>' + s.n + '</b>　' + s.d + '<br><span style="opacity:.7">如果不对，可能是生日在星座交界那天</span>';
    out.classList.add('on');
    $('btnStar').disabled = false;
    haptic(8);
  }

  ms.onchange = () => { fillDays(); judge(); };
  ds.onchange = judge;
})();

/* ---------------- MBTI ---------------- */
(function buildMbti(){
  const grid = $('mbtiGrid');
  MBTIS.forEach(([code, name]) => {
    const b = document.createElement('button');
    b.className = 'cell';
    b.type = 'button';
    b.innerHTML = '<b>' + code + '</b><s>' + name + '</s>';
    b.onclick = () => {
      [...grid.children].forEach(c => c.classList.remove('sel'));
      b.classList.add('sel');
      S.me.mbti = code;
      [...grid.children].forEach((cell, i) => cell.setAttribute('aria-pressed', String(MBTIS[i][0] === code)));
      $('mbtiSource').textContent = '已手动选择 ' + code + '，用于本次游戏角色。';
      $('btnMbti').disabled = false;
      $('btnMbti').setAttribute('aria-disabled', 'false');
      haptic(8);
    };
    grid.appendChild(b);
  });
})();

let mqIdx = 0, mqAns = [], mqResult = null, mqTies = {};

function openMq(){
  if(mqResult){ finishMq(); return; }
  if(mqAns.length){ goto('s-mq'); renderMq(); return; }
  goto('s-mq-intro');
}
function startMq(){
  mqIdx = 0; mqAns = new Array(MQ.length).fill(null);
  mqResult = null; mqTies = {};
  goto('s-mq'); renderMq();
}
function renderMq(){
  const q = MQ[mqIdx];
  $('mqIdx').textContent = (mqIdx + 1) + ' / ' + MQ.length;
  const answered = mqAns.filter(v => Number.isInteger(v)).length;
  $('mqCount').textContent = '已答 ' + answered + ' 题';
  $('mqProgress').max = MQ.length;
  $('mqProgress').value = answered;
  $('mqTitle').textContent = q.q;
  const box = $('mqOpts');
  box.textContent = '';
  MQ_OPTIONS.forEach(o => {
    const b = document.createElement('button');
    b.className = 'opt mq-option'; b.type = 'button'; b.textContent = o.label;
    b.setAttribute('aria-pressed', String(mqAns[mqIdx] === o.value));
    const index = mqIdx;
    b.onclick = () => {
      if(index !== mqIdx || !$('s-mq').classList.contains('on')) return;
      if(mqAns[index] !== o.value){ mqResult = null; mqTies = {}; }
      mqAns[index] = o.value;
      [...box.children].forEach((el, i) => el.setAttribute('aria-pressed', String(MQ_OPTIONS[i].value === o.value)));
      $('btnMqNext').disabled = false;
      $('mqCount').textContent = '已答 ' + mqAns.filter(Number.isInteger).length + ' 题';
      $('mqProgress').value = mqAns.filter(Number.isInteger).length;
      haptic(6);
    };
    box.appendChild(b);
  });
  $('btnMqPrev').disabled = mqIdx === 0;
  $('btnMqNext').disabled = !Number.isInteger(mqAns[mqIdx]);
  $('btnMqNext').textContent = mqIdx === MQ.length - 1 ? '查看结果' : '下一题';
  // 每次导航绑定当前题号，旧按钮事件不能推进新的题目。
  const index = mqIdx;
  $('btnMqNext').onclick = e => {
    if(e && e.detail > 1) return;
    if(index !== mqIdx || !Number.isInteger(mqAns[index]) || !$('s-mq').classList.contains('on')) return;
    if(mqIdx === MQ.length - 1) finishMq();
    else { mqIdx++; renderMq(); }
  };
  $('btnMqPrev').onclick = e => {
    if(e && e.detail > 1) return;
    if(index !== mqIdx || mqIdx === 0) return;
    mqIdx--; renderMq();
  };
  $('s-mq').scrollTop = 0;
  $('mqTitle').focus({ preventScroll:true });
}
function mqChosenCode(){
  return mqResult ? mqResult.dims.map(d => d.letter === 'X' ? (mqTies[d.key] || 'X') : d.letter).join('') : '';
}
function updateMqUse(){
  const code = mqChosenCode();
  const valid = MBTIS.some(m => m[0] === code);
  $('btnMqUse').disabled = !valid;
  $('btnMqUse').textContent = valid ? '确认以 ' + code + ' 进入游戏' : '请先确认平分维度，或返回自选';
}
function finishMq(){
  mqResult = scoreMq(mqAns);
  if(!mqResult){
    mqIdx = MQ.findIndex((q, i) => !Number.isInteger(mqAns[i]));
    if(mqIdx < 0) mqIdx = 0;
    goto('s-mq'); renderMq(); toast('还有未完成的题目'); return;
  }
  const close = mqResult.dims.filter(d => d.close);
  $('mqCode').textContent = mqResult.code;
  $('mqSummary').textContent = close.length
    ? close.map(d => d.key[0] + '/' + d.key[1]).join('、') + ' 两端比较接近，不宜把这次结果当成固定标签。'
    : '本次回答在四个维度上呈现了方向偏好；换一个情境或时间，结果仍可能变化。';
  $('mqDimensions').textContent = '';
  mqResult.dims.forEach(d => {
    const row = document.createElement('div'); row.className = 'mq-dimension';
    const title = document.createElement('p');
    title.textContent = d.name + ' · ' + (d.net === 0 ? '平分 / 待确认' : (d.close ? '接近，略偏 ' : '本次偏向 ') + d.letter);
    const labels = document.createElement('div'); labels.className = 'mq-endpoints';
    [d.left, d.right].forEach(text => { const el = document.createElement('span'); el.textContent = text; labels.appendChild(el); });
    const bar = document.createElement('div'); bar.className = 'mq-track'; bar.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('i'); fill.style.width = d.leftPercent + '%'; bar.appendChild(fill);
    const note = document.createElement('small');
    note.textContent = '方向净分 ' + (d.net > 0 ? '+' : '') + d.net + '（+' + d.max + ' 为 ' + d.key[0] + '，−' + d.max + ' 为 ' + d.key[1] + '）';
    row.append(title, labels, bar, note); $('mqDimensions').appendChild(row);
  });
  $('mqResultNote').textContent = (mqResult.neutral >= MQ.length / 2 ? '你有较多回答选择了居中，区分信息有限。' : '') +
    'X 表示平分，无法从这些回答判断方向。以下确认仅用于游戏角色；本测评非官方量表，未做信效度验证。';
  $('mqTieChoices').textContent = '';
  mqResult.dims.filter(d => d.letter === 'X').forEach(d => {
    const field = document.createElement('fieldset'); field.className = 'mq-tie';
    const legend = document.createElement('legend'); legend.textContent = d.name + '平分，你想以哪一侧体验游戏？'; field.appendChild(legend);
    [d.left, d.right].forEach((text, i) => {
      const label = document.createElement('label'), radio = document.createElement('input');
      radio.type = 'radio'; radio.name = 'mq-' + d.key; radio.value = d.key[i];
      radio.checked = mqTies[d.key] === radio.value;
      radio.onchange = () => { mqTies[d.key] = radio.value; updateMqUse(); };
      label.append(radio, document.createTextNode(text)); field.appendChild(label);
    });
    $('mqTieChoices').appendChild(field);
  });
  updateMqUse(); goto('s-mq-result');
}
function useMqResult(){
  const code = mqChosenCode();
  if(!mqResult || !MBTIS.some(m => m[0] === code)) return;
  S.me.mbti = code;
  [...$('mbtiGrid').children].forEach((c, i) => {
    c.classList.toggle('sel', MBTIS[i][0] === code);
    c.setAttribute('aria-pressed', String(MBTIS[i][0] === code));
  });
  $('btnMbti').disabled = false; $('btnMbti').setAttribute('aria-disabled', 'false');
  $('mbtiSource').textContent = '已确认：' + code + ' · 32 题游戏自评' +
    (mqResult.code.includes('X') ? '，含你自行确认的平分维度。' : '，仅作为本次角色参考。');
  goto('s-mbti');
}

/* ---------------- 依恋 ---------------- */
let quizIdx = 0, score = { anx: 0, avoid: 0, secure: 0 };

function startQuiz(){ quizIdx = 0; score = { anx:0, avoid:0, secure:0 }; renderQuiz(); goto('s-quiz'); }

function renderQuiz(){
  const q = QUIZ[quizIdx];
  $('quizIdx').textContent = (quizIdx + 1) + ' / ' + QUIZ.length;
  $('quizTitle').textContent = q.q;
  const box = $('quizOpts');
  box.innerHTML = '';
  q.o.forEach(o => {
    const b = document.createElement('button');
    b.className = 'opt';
    b.type = 'button';
    b.textContent = o.t;
    b.onclick = () => {
      haptic(6);
      for(const k in o.a) score[k] += o.a[k];
      quizIdx++;
      if(quizIdx < QUIZ.length) renderQuiz(); else finishQuiz();
    };
    box.appendChild(b);
  });
}

function finishQuiz(){
  let att = 'secure';
  const hiA = score.anx >= 3, hiV = score.avoid >= 3;
  if(hiA && hiV) att = 'fearful';
  else if(hiA) att = 'anxious';
  else if(hiV) att = 'avoidant';
  S.me.att = att;
  showCard();
}

function showCard(){
  const t = titleOf(S.me.el, S.me.att);
  $('cTitle').textContent = t.t;
  $('cSub').textContent = t.s;
  $('cStar').textContent = S.me.star || '—';
  $('cMbti').textContent = S.me.mbti || '—';
  $('cAtt').textContent = ATT[S.me.att].n;
  $('cNote').innerHTML = ATT[S.me.att].desc + '　<em>这是最不容易被自己看见的一层。</em>';

  const go = $('btnGo');
  if(S.mode === 'duo'){
    go.textContent = '去撞 ' + (S.other.name || 'TA');
  } else {
    go.textContent = '去撞一个';
  }
  goto('s-card');
}

/* ---------------- 主循环 ---------------- */
function startGame(){
  if(!S.me.star || !S.me.mbti || !S.me.att){
    toast('先完成你的三层，再开始碰撞');
    goto('s-star');
    return;
  }
  if(S.mode === 'duo' && S.other){
    S.npc = {
      name: S.other.name || '你的朋友',
      star: S.other.star,
      mbti: S.other.mbti,
      att: S.other.att,
      line: '',
      isOther: true
    };
  } else {
    const pool = NPCS.filter(n => n.name !== S.lastNpc);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    S.lastNpc = pick.name;
    S.npc = pick;
    markAtlas(pick.name);
  }

  S.temp = 50;
  S.round = 0;
  S.lock = false;
  S.safe = 0;
  S.hist = [];
  S.worst = null;
  S.best = null;

  $('npcGlyph').textContent = glyphOf(S.npc.star);
  $('npcName').textContent = '';
  const npcTitle = document.createElement('span');
  npcTitle.textContent = S.npc.name;
  const npcStar = document.createElement('s');
  npcStar.textContent = S.npc.star;
  $('npcName').appendChild(npcTitle);
  $('npcName').appendChild(npcStar);
  const tags = $('npcTags');
  tags.innerHTML = '';
  [S.npc.star, S.npc.mbti, ATT[S.npc.att].n].forEach((x, i) => {
    const s = document.createElement('span');
    s.className = 'nt' + (i === 2 ? ' att' : '');
    s.textContent = x;
    tags.appendChild(s);
  });

  $('goalTip').innerHTML = S.mode === 'duo'
    ? '别按你想的选 —— 按 <b>TA 会怎么读</b>来选。'
    : '别按你想的选 —— 按 <b>它会怎么读</b>来选。';

  goto('s-play');
  renderRound();
}

function renderRound(){
  $('roundLabel').textContent = '回合 ' + (S.round + 1) + ' / 5';
  $('sceneLabel').textContent = ROUNDS[S.round].scene;
  $('reactSlot').innerHTML = '';
  renderDots();
  updateGauge();

  const acts = $('acts');
  acts.innerHTML = '';
  acts.style.display = 'flex';
  $('goalTip').style.display = 'block';
  const askBtn = $('askOpen');
  if(askBtn) askBtn.style.display = 'flex';

  ACTS.forEach(a => {
    const b = document.createElement('button');
    b.className = 'act';
    b.type = 'button';
    b.innerHTML = '<span class="act-n">' + a.n + '</span><span class="act-d">' + a.d + '</span><span class="act-k">›</span>';
    b.onclick = () => play(a.k);
    acts.appendChild(b);
  });
}

function renderDots(){
  const box = $('dots');
  box.innerHTML = '';
  for(let i = 0; i < 5; i++){
    const it = document.createElement('i');
    if(i < S.hist.length) it.className = S.hist[i].safe ? 'safe' : 'bad';
    else if(i === S.round) it.className = 'done';
    box.appendChild(it);
  }
}

function play(k){
  if(S.lock || !S.npc || !ACT_KEYS.includes(k) || S.round >= 5) return;
  const nEl = elOf(S.npc.star);
  let d = BASE[S.npc.att][k] + STAR_MOD[nEl][k] + mbtiMod(S.npc.mbti, k) + ROUNDS[S.round].mod[k];
  d += Math.round((Math.random() - 0.5) * 4);
  const meta = ACTS.find(a => a.k === k);
  settle({ d: clamp(d, -25, 25), reply: REACT[S.npc.att][k], label: meta ? meta.n : '动作', actKey: k });
}

// 五个快捷动作和「自己说一句」共用同一套结算，保证温度、圆点、结果页口径一致。
function settle({ d, reply, label, actKey }){
  if(S.round >= 5) return;
  S.lock = true;
  haptic(12);
  const acts = $('acts');
  [...acts.children].forEach(b => b.disabled = true);
  acts.style.display = 'none';
  $('goalTip').style.display = 'none';
  const askBtn = $('askOpen');
  if(askBtn) askBtn.style.display = 'none';

  S.temp = clamp(S.temp + d, 0, 100);
  const safe = S.temp >= 35 && S.temp <= 70;
  if(safe) S.safe++;

  S.hist.push({ act: actKey, d: d, temp: S.temp, safe: safe });
  const before = S.temp - d;
  const distance = v => v < 35 ? 35 - v : (v > 70 ? v - 70 : 0);
  const move = { round:S.round + 1, act:actKey, label:label, reply:reply, d:d, temp:S.temp, before:before, distance:distance(S.temp) };
  // “最致命”按离安全区的距离判断，而不是简单比较正负增量。
  if(!S.worst || move.distance > S.worst.distance) S.worst = move;
  if(!S.best || move.distance < S.best.distance) S.best = move;

  const cls = d > 3 ? 'up' : (d < -3 ? 'down' : 'flat');
  const sign = d > 0 ? '+' : '';
  let warn = '';
  if(S.temp > 70) warn = '温度过高 —— 靠得太紧了，它在发烫。';
  else if(S.temp < 35) warn = '温度过低 —— 退太远，它已经感觉不到你了。';

  $('reactSlot').innerHTML =
    '<div class="card react">' +
      '<p class="rtag">它 读 成</p>' +
      '<p class="rtext">' + reply + '</p>' +
      '<p class="rdelta ' + cls + '"><span>关系温度</span><span class="num">' + sign + d + '</span><span>→ ' + S.temp + '</span></p>' +
      (warn ? '<p class="rwarn">' + warn + '</p>' : '') +
      '<button class="btn sm" id="btnNext" type="button">' + (S.round === 4 ? '看结果' : '继续') + '</button>' +
    '</div>';

  updateGauge();
  renderDots();

  $('btnNext').onclick = () => {
    if(!S.lock) return;
    S.lock = false;
    S.round++;
    if(S.round < 5) renderRound(); else finishGame();
  };
}

function updateGauge(){
  const num = $('tempNum');
  num.textContent = S.temp;
  $('gMark').style.left = S.temp + '%';
  $('gFill').style.width = S.temp + '%';
  $('tempProgress').setAttribute('aria-valuenow', String(S.temp));
  const st = (S.temp >= 35 && S.temp <= 70) ? 'safe' : (S.temp > 70 ? 'hot' : 'cold');
  $('gFill').className = 'g-fill ' + st;
  num.className = st;
  drawSpark($('spark'), S.hist);
}

/* ---------------- 结算 ---------------- */
function finishGame(){
  if(S.mode === 'duo' && S.other){ finishDuo(); return; }

  const alive = S.temp >= 35 && S.temp <= 70;
  let stars, title, body;
  if(alive && S.safe >= 5){
    stars = '★★★'; title = '你们没有把对方作死';
    body = '五个回合，一次都没错位。你既没有追到它窒息，也没有退到它感觉不到你。<em>这不是运气 —— 你读对了它的三层。</em>';
  } else if(alive){
    stars = '★★'; title = '接住了，但手在抖';
    body = '有 ' + S.safe + ' 个回合你停在安全区。剩下的回合里，你用自己习惯的方式去爱，它用自己习惯的方式受伤。<em>但它最后还在。</em>';
  } else if(S.safe >= 2){
    stars = '★'; title = '又一次追逃';
    body = '你在 ' + S.safe + ' 个回合里找对过位置，然后温度还是越界了。这就是追逃 —— <em>不是谁不够爱，是两个人的节奏互相推着跑。</em>';
  } else {
    stars = '☆'; title = '第一回合就崩了';
    body = '你几乎全程都站错了位置。别急着怪它 —— <em>你只是把「我以为的靠近」当成了「它接收到的靠近」。</em>';
  }

  const wa = S.worst ? ACTS.find(a => a.k === S.worst.act) : null;
  const worstName = S.worst ? (S.worst.label || (wa && wa.n) || '自己说了一句') : '';
  const worstRead = S.worst ? (S.worst.reply || (REACT[S.npc.att] && REACT[S.npc.att][S.worst.act]) || '') : '';
  const extra = S.worst
    ? '<div class="res-quote">最偏离安全区的一步在第 ' + S.worst.round + ' 回合：你用了「' + worstName + '」，温度变为 ' +
      S.worst.temp + '。它当时读成了 —— ' + worstRead + '</div>'
    : '';

  $('resStars').textContent = stars;
  $('resTitle').textContent = title;
  $('resKicker').textContent = '你 撞 的 是' + (S.npc.line ? ' · ' + S.npc.line : '');
  $('resBody').innerHTML = body + extra;
  $('resSafe').textContent = S.safe + '/5';
  $('resTemp').textContent = S.temp;

  const bestAct = S.best ? (S.best.label || (ACTS.find(a => a.k === S.best.act) || {}).n || '—') : '—';
  $('resBest').textContent = bestAct;

  // 图鉴进度
  const n = getAtlas().length;
  $('atlasBar').style.width = Math.round(n / 12 * 100) + '%';
  $('atlasTxt').textContent = '12 个对手已撞 ' + n + ' 个';

  S.shareText = '我是「' + titleOf(S.me.el, S.me.att).t + '」。\n' +
    S.me.star + ' · ' + S.me.mbti + ' · ' + ATT[S.me.att].n + '\n' +
    '撞出 ' + stars + ' ' + title + '（停在安全区 ' + S.safe + '/5）\n' +
    '你也来撞一下，看你是什么。';

  $('btnGo2').textContent = '再撞一个';
  goto('s-result');
}

/* ---------------- 双人 ---------------- */
function finishDuo(){
  const alive = S.temp >= 35 && S.temp <= 70;
  const bonus = pairBonus(S.me.att, S.other.att);
  const sc = clamp(Math.round(38 + S.safe * 9 + (alive ? 12 : 0) + bonus), 5, 99);

  let tier;
  if(sc >= 85) tier = '几乎不用翻译';
  else if(sc >= 70) tier = '能对上，但要慢一点';
  else if(sc >= 55) tier = '一半靠猜';
  else tier = '两种语言在相爱';

  const lines = [];
  lines.push(pairDesc(S.me.att, S.other.att));
  if(S.worst){
    const wa = ACTS.find(a => a.k === S.worst.act);
    lines.push('第 ' + S.worst.round + ' 回合你用了「' + (S.worst.label || (wa && wa.n) || '自己说了一句') + '」，温度走到 ' + S.worst.temp + '，这是离安全区最远的一次。');
  }
  if(S.best){
    const ba = ACTS.find(a => a.k === S.best.act);
    lines.push('但「' + (S.best.label || (ba && ba.n) || '那句话') + '」这一下你把温度带回了 ' + S.best.temp + ' —— 这是你们之间的直路。');
  }

  $('duoScore').textContent = sc;
  $('duoRing').style.background =
    'conic-gradient(' + (ELS[S.me.el] || ELS.air).c[1] + ' 0deg, ' + (ELS[S.me.el] || ELS.air).c[0] + ' ' +
    (sc * 3.6) + 'deg, rgba(255,255,255,.06) ' + (sc * 3.6) + 'deg)';
  $('duoTier').textContent = tier;
  $('duoPair').textContent = '';
  [
    '你 · ' + S.me.star,
    '×',
    (S.other.name || 'TA') + ' · ' + S.other.star
  ].forEach((text, i) => {
    const el = document.createElement('span');
    el.className = i === 1 ? 'vs' : 'p';
    el.textContent = text;
    $('duoPair').appendChild(el);
  });
  $('duoLines').innerHTML = lines.map(x => '<p>' + x + '</p>').join('');

  S.duo = { score: sc, tier: tier, lines: lines };
  S.shareText = '我和 ' + (S.other.name || 'TA') + ' 在「星座撞一下」撞出了 ' + sc + ' 分 —— 「' + tier + '」。\n' +
    S.me.star + '·' + S.me.mbti + '·' + ATT[S.me.att].n + ' × ' +
    S.other.star + '·' + S.other.mbti + '·' + ATT[S.other.att].n + '\n' +
    '你也来撞撞看。';

  goto('s-duo');
}

/* ---------------- 分享：文案 ---------------- */
function copyText(text, ok, fail){
  if(navigator.clipboard && navigator.clipboard.writeText && location.protocol !== 'file:'){
    navigator.clipboard.writeText(text).then(ok).catch(fallback);
  } else fallback();

  function fallback(){
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    try{ ta.setSelectionRange(0, ta.value.length); }catch(e){}
    let done = false;
    try{ done = document.execCommand('copy'); }catch(e){ done = false; }
    document.body.removeChild(ta);
    done ? ok() : fail();
  }
}

function buildInvite(){
  const payload = {
    n: S.me.name || '',
    s: S.me.star,
    m: S.me.mbti,
    a: S.me.att
  };
  const base = location.href.split('?')[0].split('#')[0];
  return base + '?p=' + b64e(JSON.stringify(payload));
}

/* ---------------- 分享：海报 ---------------- */
function makePoster(){
  let url;
  if(S.posterType === 'duo' && S.duo){
    url = posterDuo({
      el: S.me.el,
      score: S.duo.score,
      tier: S.duo.tier,
      me: { star: S.me.star, mbti: S.me.mbti, att: ATT[S.me.att].n, title: titleOf(S.me.el, S.me.att).t },
      other: { star: S.other.star, mbti: S.other.mbti, att: ATT[S.other.att].n, title: titleOf(elOf(S.other.star), S.other.att).t },
      lines: S.duo.lines
    });
  } else {
    const t = titleOf(S.me.el, S.me.att);
    url = posterMe({
      el: S.me.el,
      title: t.t,
      sub: t.s,
      star: S.me.star,
      mbti: S.me.mbti,
      att: ATT[S.me.att].n,
      stats: '停在安全区 ' + S.safe + '/5 · 最终温度 ' + S.temp,
      cta: '你也来撞一下'
    });
  }
  $('posterImg').src = url;
  $('btnPosterSave').href = url;
  lastFocus = document.activeElement;
  $('posterModal').classList.add('on');
  $('posterModal').setAttribute('aria-hidden', 'false');
  $('posterModal').setAttribute('aria-busy', 'false');
  document.body.classList.add('modal-open');
  $('btnPosterClose').focus();
}

/* ---------------- 分享面板 ---------------- */
let lastFocus = null;
function openSheet(){
  lastFocus = document.activeElement;
  const isDuo = S.posterType === 'duo';
  const body = $('sheetBody');
  body.innerHTML = '';

  const items = isDuo ? [
    { i:'▣', t:'生成双人海报', s:'一张图说清你们卡在哪', fn: makePoster },
    { i:'⧉', t:'复制结果文案', s:'直接粘贴到聊天框', fn: () => copyText(S.shareText, () => toast('已复制，去粘贴吧'), () => toast('复制失败，请长按选择')) },
    { i:'↗', t:'让 TA 也来撞一次', s:'生成你的邀请链接，闭环', fn: () => copyText(buildInvite(), () => toast('链接已复制，发给 TA'), () => toast('复制失败')) }
  ] : [
    { i:'▣', t:'生成长图海报', s:'带称号，适合发朋友圈', fn: makePoster },
    { i:'↗', t:'复制邀请链接', s:'朋友点开就能撞你', fn: () => copyText(buildInvite(), () => toast('链接已复制，发给 TA'), () => toast('复制失败')) },
    { i:'⧉', t:'只复制文字', s:'轻量一点，直接粘贴', fn: () => copyText(S.shareText, () => toast('已复制，去粘贴吧'), () => toast('复制失败，请长按选择')) }
  ];

  items.forEach(it => {
    const b = document.createElement('button');
    b.className = 'sheet-item';
    b.type = 'button';
    b.innerHTML = '<span class="ico" aria-hidden="true">' + it.i + '</span><span><b>' + it.t + '</b><s>' + it.s + '</s></span>';
    b.setAttribute('aria-label', it.t + '，' + it.s);
    b.onclick = () => { closeSheet(); setTimeout(it.fn, 120); haptic(8); };
    body.appendChild(b);
  });

  $('sheet').classList.add('on');
  $('sheetBackdrop').classList.add('on');
  $('sheet').setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  const first = $('sheet').querySelector('button');
  if(first) first.focus();
}
function closeSheet(){
  $('sheet').classList.remove('on');
  $('sheetBackdrop').classList.remove('on');
  $('sheet').setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  if(lastFocus && lastFocus.focus) lastFocus.focus();
}
function closePoster(){
  $('posterModal').classList.remove('on');
  $('posterModal').setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  if(lastFocus && lastFocus.focus) lastFocus.focus();
}

/* ---------------- 图鉴 ---------------- */
function getAtlas(){
  try{
    const raw = JSON.parse(localStorage.getItem('xz_atlas') || '[]');
    if(!Array.isArray(raw)) return [];
    const valid = new Set(NPCS.map(n => n.name));
    return [...new Set(raw.filter(x => typeof x === 'string' && valid.has(x)))].slice(0, NPCS.length);
  }catch(e){ return []; }
}
function markAtlas(name){
  const a = getAtlas();
  if(a.indexOf(name) < 0){
    a.push(name);
    try{ localStorage.setItem('xz_atlas', JSON.stringify(a.slice(0, NPCS.length))); }catch(e){}
  }
}
function renderAtlas(){
  const own = getAtlas();
  const grid = $('atlasGrid');
  grid.innerHTML = '';
  NPCS.forEach(n => {
    const has = own.indexOf(n.name) >= 0;
    const d = document.createElement('div');
    d.className = 'a-cell' + (has ? ' own' : ' locked');
    d.innerHTML = '<span class="g">' + glyphOf(n.star) + '</span>' +
      '<span class="n">' + (has ? n.name : '？？') + '</span>' +
      '<span class="m">' + (has ? n.star : '未撞见') + '</span>';
    grid.appendChild(d);
  });
  const rate = Math.round(own.length / 12 * 100);
  $('atlasPct').textContent = own.length + ' / 12　' + rate + '%';
  $('atlasBar2').style.width = rate + '%';
}

/* ---------------- 邀请 ---------------- */
function utf8Encode(str){
  if(window.TextEncoder) return new TextEncoder().encode(str);
  const bin = unescape(encodeURIComponent(str));
  const bytes = new Uint8Array(bin.length);
  for(let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function utf8Decode(bytes){
  let bin = '';
  for(let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  if(window.TextDecoder) return new TextDecoder().decode(bytes);
  return decodeURIComponent(escape(bin));
}
function b64e(str){
  const bytes = utf8Encode(str);
  let bin = '';
  bytes.forEach(b => bin += String.fromCharCode(b));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64d(s){
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while(s.length % 4) s += '=';
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for(let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return utf8Decode(bytes);
}

function tryInvite(){
  const p = new URLSearchParams(location.search).get('p');
  if(!p || p.length > 700) return false;
  let o;
  try{ o = JSON.parse(b64d(p)); }catch(e){ return false; }
  const stars = new Set(STARS.map(x => x.n));
  const mbtis = new Set(MBTIS.map(x => x[0]));
  const atts = new Set(Object.keys(ATT));
  if(!o || typeof o !== 'object' || Array.isArray(o)) return false;
  if(typeof o.s !== 'string' || !stars.has(o.s)) return false;
  if(typeof o.a !== 'string' || !atts.has(o.a)) return false;
  if(o.m != null && (typeof o.m !== 'string' || !mbtis.has(o.m))) return false;
  const name = typeof o.n === 'string' ? o.n.trim().slice(0, 8) : '';

  S.other = {
    name: name,
    star: o.s,
    mbti: o.m || 'INTJ',
    att: o.a,
    el: elOf(o.s)
  };
  S.mode = 'duo';
  setElement(S.other.el);

  $('invName').textContent = (name || '有个人') + ' 想和你撞一下';
  $('invTags').textContent = '';
  [[o.s, 'nt'], [o.m || 'INTJ', 'nt'], [ATT[o.a].n, 'nt att']].forEach(item => {
    const tag = document.createElement('span');
    tag.className = item[1];
    tag.textContent = item[0];
    $('invTags').appendChild(tag);
  });
  $('invTitle').textContent = titleOf(S.other.el, S.other.att).t;

  document.body.setAttribute('data-duo', '1');
  goto('s-invite');
  return true;
}

/* ---------------- 昵称 ---------------- */
function saveName(){
  const v = ($('nameInput').value || '').trim().slice(0, 8);
  S.me.name = v;
}

/* ---------------- 入口 ---------------- */
function resetAll(){
  S.lock = false;
  S.me = { star:null, el:null, mbti:null, att:null, name:'', gridStar:null, birthStar:null };
  S.mode = 'solo';
  S.other = null;
  S.posterType = 'me';
  byBirthOk = false;
  modeStar = 'star';
  document.documentElement.removeAttribute('data-el');
  document.body.removeAttribute('data-duo');
  $('inviteBanner').style.display = 'none';
  $('starPanel').style.display = 'block';
  $('birthPanel').style.display = 'none';
  $('tabStar').classList.add('sel'); $('tabBirth').classList.remove('sel');
  $('tabStar').setAttribute('aria-pressed', 'true'); $('tabBirth').setAttribute('aria-pressed', 'false');
  [...$('starGrid').children].forEach(c => c.classList.remove('sel'));
  [...$('mbtiGrid').children].forEach(c => c.classList.remove('sel'));
  $('btnStar').disabled = true; $('btnStar').setAttribute('aria-disabled', 'true');
  $('btnMbti').disabled = true; $('btnMbti').setAttribute('aria-disabled', 'true');
  $('monthSel').value = '0'; $('daySel').innerHTML = '<option value="0">日期</option>'; $('daySel').value = '0';
  $('birthOut').classList.remove('on'); $('birthOut').textContent = '';
  $('nameInput').value = '';
  mqIdx = 0; mqAns = []; mqResult = null; mqTies = {};
  $('mbtiSource').textContent = '';
  [...$('mbtiGrid').children].forEach(c => c.setAttribute('aria-pressed', 'false'));
}

function boot(){
  // 事件绑定
  // 这三个原来写成 HTML 内联 onclick，被 CSP 的 script-src 'self' 拦掉，点了没反应。
  $('introStart').onclick = () => goto('s-star');
  $('tabStar').onclick = () => setMode('star');
  $('tabBirth').onclick = () => setMode('birth');

  $('btnStar').onclick = () => { saveName(); goto('s-mbti'); };
  $('btnMbti').onclick = () => { startQuiz(); };
  $('btnMqLink').onclick = openMq;
  $('btnMqStart').onclick = startMq;
  ['btnMqIntroBack','btnMqExit','btnMqResultBack'].forEach(id => { $(id).onclick = () => goto('s-mbti'); });
  $('btnMqUse').onclick = useMqResult;
  $('btnMqReview').onclick = () => { mqIdx = 0; goto('s-mq'); renderMq(); };
  $('btnMqRetry').onclick = startMq;
  $('btnGo').onclick = () => { saveName(); S.posterType = 'me'; startGame(); };
  $('btnGo2').onclick = () => { S.posterType = 'me'; startGame(); };

  $('btnShare').onclick = () => openSheet();
  $('btnPosterClose').onclick = closePoster;
  $('posterModal').onclick = e => { if(e.target === $('posterModal')) closePoster(); };
  document.addEventListener('keydown', e => {
    if(e.key !== 'Escape') return;
    if($('posterModal').classList.contains('on')) closePoster();
    else if($('sheet').classList.contains('on')) closeSheet();
  });
  $('sheet').onclick = e => { if(e.target === $('sheet')) closeSheet(); };
  $('sheetBackdrop').onclick = closeSheet;

  $('btnRestart').onclick = () => { resetAll(); goto('s-star'); };
  $('btnAtlas').onclick = () => { renderAtlas(); goto('s-atlas'); };
  $('btnAtlasBack').onclick = () => goto(S.mode === 'duo' ? 's-duo' : 's-result');

  $('btnDuoPoster').onclick = () => { S.posterType = 'duo'; makePoster(); };
  $('btnDuoShare').onclick = () => { S.posterType = 'duo'; openSheet(); };
  $('btnDuoAgain').onclick = () => { S.posterType = 'duo'; startGame(); };

  $('btnInvGo').onclick = () => {
    if(S.other) setElement(S.other.el);
    goto('s-star');
    $('inviteBanner').style.display = 'flex';
    $('bannerName').textContent = (S.other.name || 'TA') + ' 的三层已就位，等你来撞';
    $('bannerMeta').textContent = S.other.star + ' · ' + S.other.mbti + ' · ' + ATT[S.other.att].n;
  };

  // 分享面板里的“保存”提示
  $('btnPosterSave').onclick = () => toast('长按图片可保存 / 转发');

  // 初始可访问状态
  setMode('star');
  $('btnStar').setAttribute('aria-disabled', 'true');
  $('btnMbti').setAttribute('aria-disabled', 'true');

  // 调试入口
  const demo = new URLSearchParams(location.search).get('demo');
  if(tryInvite()) return;
  const localDev = location.protocol === 'file:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if(demo && localDev) runDemo(demo);
}

function runDemo(d){
  S.me.star = '天蝎座'; S.me.mbti = 'INFJ'; S.me.att = 'avoidant';
  setElement('water');

  if(d === 'star'){ goto('s-star'); }
  else if(d === 'birth'){ goto('s-star'); setMode('birth'); }
  else if(d === 'mbti'){ goto('s-mbti'); }
  else if(d === 'mq'){ startMq(); }
  else if(d === 'quiz'){ startQuiz(); }
  else if(d === 'card'){ showCard(); }
  else if(d === 'play'){ startGame(); }
  else if(d === 'react'){ startGame(); play('closer'); }
  else if(d === 'atlas'){ renderAtlas(); goto('s-atlas'); }
  else if(d === 'result'){
    startGame();
    const script = ['closer','vulnerable','back','probe','closer'];
    script.forEach((k, i) => { S.round = i; S.lock = false; play(k); S.lock = false; });
    S.round = 4;
    finishGame();
  }
  else if(d === 'poster'){
    startGame();
    const script = ['closer','vulnerable','back','probe','closer'];
    script.forEach((k, i) => { S.round = i; S.lock = false; play(k); S.lock = false; });
    S.round = 4;
    finishGame();
    S.posterType = 'me';
    makePoster();
  }
  else if(d === 'duo'){
    S.other = { name:'小满', star:'双鱼座', mbti:'INFP', att:'anxious', el:'water' };
    S.mode = 'duo';
    startGame();
    ['back','probe','closer','vanish','back'].forEach((k, i) => { S.round = i; play(k); });
    S.round = 4;
    finishDuo();
  }
  else if(d === 'duoposter'){
    S.other = { name:'小满', star:'双鱼座', mbti:'INFP', att:'anxious', el:'water' };
    S.mode = 'duo';
    startGame();
    ['back','probe','closer','vanish','back'].forEach((k, i) => { S.round = i; play(k); });
    S.round = 4;
    finishDuo();
    S.posterType = 'duo';
    makePoster();
  }
}

document.addEventListener('DOMContentLoaded', boot);

/* ---------------- 给「自己说一句」用的桥 ----------------
   自由回应最终也走 settle()，所以温度、圆点、结果页、海报口径完全一致。 */
window.CollisionBridge = {
  ready(){ return !!S.npc && !S.lock && S.round < 5 && S.round < ROUNDS.length; },
  snapshot(){
    if(!S.npc) return null;
    const round = ROUNDS[S.round] || {};
    return { round: S.round + 1, temp: S.temp, star: S.npc.star, mbti: S.npc.mbti, att: S.npc.att, scene: round.scene || '' };
  },
  apply(delta, reply){
    if(!this.ready()) return false;
    settle({ d: clamp(Math.round(Number(delta) || 0), -12, 12), reply: String(reply || ''), label: '自己说了一句', actKey: 'custom' });
    return true;
  }
};
