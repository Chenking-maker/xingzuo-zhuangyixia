(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const state = { config: null, user: null, csrf: '', entitlements: [], sessions: [], session: null, addons: [], report: null, mode: 'chat', busy: false, parsed: null, controller: null, generation: 0, paidCount: 0 };
  // 开通中心是独立页面；跳转时把云托管门禁要求的 sharecode 一起带过去。
  const shareCode = new URLSearchParams(location.search).get('sharecode') || '';
  function withShare(href) {
    if (!shareCode) return href;
    try { const url = new URL(href, location.origin); url.searchParams.set('sharecode', shareCode); return `${url.pathname}${url.search}`; }
    catch { return href; }
  }
  function goCenter(sessionId, addon) {
    const href = new URL(withShare('plans.html'), location.origin);
    if (sessionId) href.searchParams.set('session', sessionId);
    if (addon) href.searchParams.set('addon', addon);
    location.href = `${href.pathname}${href.search}`;
  }
  const modes = {
    chat: { title: '试着开始一段对话', description: '参考设定与已导入记录生成 AI 角色。它不是对方本人，也无法知道对方真实想法。', label: '想对 AI 角色说的话', placeholder: '例如：今晚想一起散步，你有空吗？', action: '发送', exampleTitle: 'AI 角色的可能回应', example: '示例输入：今晚想一起散步，你有空吗？\n示例回应：我今天有点累，想早一点休息。周末再一起走走，可以吗？\n\n这是虚构的 AI 对话示例，不是对方会如何回答的预测。' },
    analyze: { title: '把依据和猜测分开看', description: '结合原句，查看可能的情绪线索、不同解释与信息缺口。分析不等于读心，也不提供准确率。', label: '想了解的片段或问题', placeholder: '例如：对方说“今天想早点休息”，可能有哪些解释？', action: '分析', exampleTitle: '同一句话，可以有多种解释', example: '示例原句：“今天想早点休息。”\n可见依据：对方明确提到休息，没有直接表达对关系的评价。\n可能解释：身体疲惫；希望独处；暂时没有精力继续聊天。\n不确定性：缺少当日经历、语气和前后文，无法判断具体原因。\n可以询问：“听起来今天有点累，想让我陪你聊聊，还是明天再说？”' },
    rehearse: { title: '给回复多留一种选择', description: '输入准备发送的话，预演不同表达的可能感受。建议由你决定是否使用，AI 不会代你发送。', label: '准备发出的回复与沟通目标', placeholder: '例如：我想表达想念，但不希望让对方感到压力。原话是…', action: '预演', exampleTitle: '表达关心，也留出空间', example: '示例草稿：“怎么又不回我？”\n温和版本：“我有点想你。你忙完有空时，我们再聊一会儿？”\n直接版本：“我会在等回复时不安，想和你商量一个彼此舒服的聊天节奏。”\n可能感受：较少指责，更清楚地表达需要。但对方如何理解仍取决于情境，无法保证结果。' }
  };
  const timestamp = value => typeof value === 'number' ? value : Date.parse(value);
  const dateTime = value => Number.isFinite(timestamp(value)) ? new Date(timestamp(value)).toLocaleString('zh-CN', { hour12: false }) : '服务器未提供有效时间';
  const money = value => Number.isFinite(Number(value)) ? `¥${(Number(value) / 100).toFixed(2)}` : '金额待确认';
  const node = (tag, text, className) => { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (className) el.className = className; return el; };
  function option(select, value, label) { const item = node('option', label); item.value = value; select.append(item); }
  function notice(message) { $('status').textContent = message; $('status').hidden = !message; }
  function error(message) {
    let target = $('error');
    if ($('accountDialog').open) target = $('accountError');
    target.textContent = message; target.hidden = !message;
  }
  function clearErrors() { ['error', 'accountError'].forEach(id => { $(id).hidden = true; $(id).textContent = ''; }); }
  function clearKey() { $('apiKey').value = ''; }
  async function api(path, { method = 'GET', body, signal } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET') {
      if (!state.csrf && !/^\/auth\/(login|register)$/.test(path)) throw new Error('请先登录，再进行此操作。');
      if (state.csrf) headers['X-CSRF-Token'] = state.csrf;
    }
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) controller.abort(); else signal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(abort, path.endsWith('/chat') ? 90000 : 25000);
    try {
      const response = await fetch(`/api/lab${path}`, { method, credentials: 'same-origin', cache: 'no-store', headers, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal });
      if (!(response.headers.get('content-type') || '').includes('application/json')) throw new Error('后端未连接或返回了非 JSON 页面。GitHub Pages 只能展示静态页面，不能提供账户、AI 或支付服务。');
      let data;
      try { data = await response.json(); } catch { throw new Error('服务返回了无效 JSON，请稍后重新连接。'); }
      if (!response.ok) {
        if (response.status === 401 && !/^\/auth\/(login|register)$/.test(path)) clearAccount();
        if (response.status === 410 && path.startsWith('/sessions/')) clearSessionView();
        const failure = new Error(data.error?.message || `请求失败（${response.status}），请稍后重试。`);
        failure.code = data.error?.code; failure.status = response.status; throw failure;
      }
      if (!data || typeof data !== 'object') throw new Error('服务响应格式异常，请稍后重试。');
      return data;
    } catch (failure) {
      if (failure.name === 'AbortError') throw new Error('已停止等待或请求超时。服务器可能仍在处理；若已成功完成仍可能扣次，请刷新记录和权益确认，勿立即重复提交。');
      if (failure instanceof TypeError) throw new Error('无法连接后端，请检查网络后重试。页面没有生成回答或授予权益。');
      throw failure;
    } finally { clearTimeout(timeout); signal?.removeEventListener('abort', abort); }
  }
  async function run(action) {
    if (state.busy) return;
    state.busy = true; clearErrors(); updateControls();
    try { await action(); } catch (failure) { error(failure.message || '操作失败，请重试。'); }
    finally { state.busy = false; state.controller = null; updateControls(); }
  }
  function activeEntitlement(source) {
    return state.entitlements.find(item => item.source === source && Number(item.remaining) > 0 && timestamp(item.expiresAt) > Date.now());
  }
  function expired() { return state.session && !(timestamp(state.session.expiresAt) > Date.now()); }
  function updateControls() {
    const loggedIn = !!state.user;
    const sessionReady = !!state.config && !!state.session && !expired();
    $('accountButton').textContent = loggedIn ? '我的账户' : '登录 / 注册';
    $('signedOut').hidden = loggedIn; $('signedIn').hidden = !loggedIn;
    // 服务端没配 AGENT_LINK_SECRET 时不显示配对登录，避免给出一个永远失败的入口。
    $('tabWorkbuddy').hidden = !state.config?.login?.workbuddy;
    $('startLink').disabled = state.busy;
    $('accountName').textContent = loggedIn ? `当前账户：${state.user.username}` : '';
    $('profileFields').disabled = state.busy || !!state.session;
    $('createSession').disabled = state.busy || !loggedIn || !!state.session || !state.config;
    $('createSession').textContent = state.session ? '人物设定已固定' : '创建实验';
    ['login', 'register', 'logout', 'refreshSessions', 'reconnect', 'newSession'].forEach(id => { $(id).disabled = state.busy; });
    $('sessionList').disabled = state.busy || !loggedIn;
    $('deleteSession').disabled = state.busy || !state.session;
    $('importSubmit').disabled = state.busy || !sessionReady || !state.parsed || !$('importConsent').checked;
    $('sendMessage').disabled = state.busy || !sessionReady || !activeEntitlement(state.session?.source);
    $('sendMessage').textContent = state.busy && state.controller ? '正在生成…' : modes[state.mode].action;
    $('cancelRequest').hidden = !state.controller;
    $('chatForm').setAttribute('aria-busy', String(!!state.controller));
    $('profileForm').setAttribute('aria-busy', String(state.busy));
    const source = state.session?.source || $('source').value;
    $('keyGroup').hidden = source !== 'byok'; $('platformHelp').hidden = source !== 'platform';
    $('model').disabled = source === 'platform'; $('model').placeholder = source === 'platform' ? '由平台配置模型' : '填写已开通的模型名称';
    $('sourceLabel').textContent = source === 'byok' ? '自带 Key' : '平台 API';
    const entitlement = activeEntitlement(source);
    $('quota').textContent = !loggedIn ? '登录后查看可用权益' : entitlement ? `剩余 ${entitlement.remaining} 次，权益到期 ${dateTime(entitlement.expiresAt)}` : '当前来源暂无有效权益，去开通中心开通后即可开始。';
    document.querySelectorAll('[data-order]').forEach(button => { button.disabled = state.busy; });
    document.querySelectorAll('[data-mode]').forEach(button => { button.disabled = !!state.controller; });
  }
  function clearImport() {
    state.parsed = null; $('importText').value = ''; $('chatFile').value = ''; $('importConsent').checked = false;
    $('previewText').textContent = ''; $('previewSummary').textContent = ''; $('targetSpeaker').replaceChildren();
    $('startDate').value = ''; $('endDate').value = ''; $('importPreview').hidden = true;
  }
  function clearSessionView() {
    state.generation += 1; state.session = null; state.addons = []; clearKey(); clearImport();
    $('profileForm').reset(); $('message').value = ''; $('model').value = '';
    $('messages').replaceChildren(); $('example').hidden = true; $('emptyState').hidden = false;
    $('retention').hidden = true; $('expiresAt').textContent = ''; $('countdown').textContent = ''; $('importCount').textContent = '尚未导入'; $('sessionList').value = '';
  }
  function clearAccount() {
    state.user = null; state.csrf = ''; state.entitlements = []; state.sessions = [];
    clearSessionView(); $('authForm').reset(); $('sessionList').replaceChildren(); option($('sessionList'), '', '新建一份实验');
    renderEntitlementStrip(); updateControls();
  }
  async function refreshMe() {
    const data = await api('/auth/me');
    state.user = data.user || null; state.csrf = data.csrfToken || ''; state.entitlements = Array.isArray(data.entitlements) ? data.entitlements : [];
    if (!state.user) { clearAccount(); state.csrf = data.csrfToken || ''; }
    // 服务端在返回前会主动向支付宝对账；这里把「刚补上的订单」明确告诉用户，避免以为没到账。
    if (Array.isArray(data.settled) && data.settled.length) notice(`已确认 ${data.settled.length} 笔付款，权益已开通。`);
    renderEntitlementStrip(); updateControls();
  }
  async function loadSessions() {
    if (!state.user) return;
    const data = await api('/sessions'); state.sessions = Array.isArray(data.sessions) ? data.sessions : [];
    $('sessionList').replaceChildren(); option($('sessionList'), '', '新建一份实验');
    state.sessions.forEach(session => option($('sessionList'), session.id, `${session.title || '未命名实验'}${timestamp(session.expiresAt) <= Date.now() ? '（已到期）' : ''}`));
    $('sessionList').value = state.session?.id || '';
  }
  async function connect() {
    state.config = null;
    $('connection').textContent = '正在连接服务…';
    try {
      const config = await api('/config');
      if (!Array.isArray(config.plans) || !Array.isArray(config.providers)) throw new Error('服务配置不完整，暂不能创建实验或购买。');
      state.config = config;
      $('connection').textContent = config.paymentMode === 'sandbox' ? '服务已连接 · 支付宝沙箱测试环境，不是真实收款' : '服务已连接 · 实验记录从创建起固定保留 72 小时';
      try { await refreshMe(); if (state.user) await loadSessions(); } catch (failure) { if (failure.status !== 401) throw failure; }
    } catch (failure) {
      state.config = null; $('connection').textContent = '后端未连接：当前仅可浏览配置与静态示例，不能使用 AI 或购买。';
      throw failure;
    } finally { renderEntitlementStrip(); }
  }
  function renderSession(session, addons) {
    if (!session || !session.id || !Number.isFinite(timestamp(session.expiresAt))) throw new Error('实验数据缺少有效标识或到期时间，请刷新后重试。');
    clearSessionView(); state.session = session; state.addons = Array.isArray(addons) ? addons : [];
    for (const person of ['me', 'partner']) {
      $(person + 'Nickname').value = session[person]?.nickname || '';
      $(person + 'Star').value = session[person]?.star || '';
      $(person + 'Mbti').value = session[person]?.mbti || '';
    }
    $('relationship').value = session.relationship || '刚认识'; $('style').value = session.style || ''; $('source').value = session.source || 'byok';
    $('adult').checked = true; $('profileConsent').checked = true; $('sessionList').value = session.id;
    $('retention').hidden = false; $('expiresAt').textContent = `到期时间：${dateTime(session.expiresAt)}`;
    $('importCount').textContent = session.importCount ? `已导入 ${session.importCount} 次` : '尚未导入';
    renderMessages(); renderAddonPanel(); tick(); updateControls();
  }
  // 加购面板：未解锁先购买，已解锁则生成并展示结果。
  const addonNames = { score: '对话评分', summary: '关系复盘报告' };
  function renderAddonPanel() {
    $('addonPanel').hidden = !state.session;
    if (!state.session) { $('addonResult').hidden = true; $('addonResult').replaceChildren(); return; }
    const unlocked = key => (state.addons || []).includes(key);
    $('scoreButton').textContent = unlocked('score') ? (state.session.score ? '查看评分' : '生成评分') : '对话评分 · ¥2（去开通）';
    $('summaryButton').textContent = unlocked('summary') ? (state.session.summary ? '查看复盘' : '生成复盘') : '关系复盘报告 · ¥5.99（去开通）';
    $('addonResult').replaceChildren();
    let rendered = false;
    const { score, summary } = state.session;
    if (score && Number.isInteger(score.score)) {
      rendered = true;
      const head = node('div'); head.append(node('span', String(score.score), 'addon-score'), node('small', ` / 100 · ${score.label || ''}`));
      $('addonResult').append(head);
      (score.dimensions || []).forEach(item => {
        const row = node('div', undefined, 'addon-dim');
        row.append(node('b', `${item.name}${Number.isInteger(item.score) ? ` ${item.score}` : ''}`), node('span', item.basis || ''));
        $('addonResult').append(row);
      });
      if (score.strengths?.length) $('addonResult').append(node('h4', '做得好的地方'), node('p', score.strengths.join('；')));
      if (score.risks?.length) $('addonResult').append(node('h4', '可能被误解的地方'), node('p', score.risks.join('；')));
      if (score.nextStep) $('addonResult').append(node('h4', '下一步'), node('p', score.nextStep));
      if (score.caveat) $('addonResult').append(node('p', score.caveat, 'help'));
    }
    if (summary && typeof summary.text === 'string') {
      rendered = true;
      $('addonResult').append(node('h4', '关系复盘报告'));
      summary.text.split(/\n{2,}/).filter(Boolean).forEach(part => $('addonResult').append(node('p', part)));
    }
    $('addonResult').hidden = !rendered;
  }
  async function openAddon(kind) {
    if (!state.session) throw new Error('先创建或选中一份实验。');
    const unlocked = (state.addons || []).includes(kind);
    if (unlocked && state.session[kind]) { renderAddonPanel(); $('addonResult').scrollIntoView({ block: 'nearest' }); return; }
    // 付费统一在开通中心完成：这里只负责带着实验 ID 跳过去，不在聊天页里下单。
    if (!unlocked) { goCenter(state.session.id, kind); return; }
    const body = { regenerate: !!state.session[kind] };
    if (state.session.source === 'byok') {
      const model = $('model').value.trim(), apiKey = $('apiKey').value.trim();
      if (!model || !apiKey) throw new Error('自设 API 需要先在「模型连接」里填写模型名称和 Key。');
      body.model = model; body.apiKey = apiKey;
    }
    notice(`正在生成${addonNames[kind]}，通常需要十几秒。`);
    try {
      const data = await api(`/sessions/${encodeURIComponent(state.session.id)}/${kind}`, { method: 'POST', body });
      state.session[kind] = data[kind];
      notice(`${addonNames[kind]}已生成。它只是对这段练习对话的复盘，不代表对方真实想法。`);
    } finally { delete body.apiKey; clearKey(); }
    renderAddonPanel();
  }
  $('scoreButton').addEventListener('click', () => run(() => openAddon('score')));
  $('summaryButton').addEventListener('click', () => run(() => openAddon('summary')));
  function renderMessages() {
    $('messages').replaceChildren();
    const messages = (state.session?.messages || []).filter(message => (message.mode || 'chat') === state.mode);
    messages.forEach(message => {
      const item = node('article', undefined, `message ${message.role === 'user' ? 'user' : 'assistant'}`);
      item.append(node('strong', message.role === 'user' ? '我' : `AI ${state.mode === 'chat' ? '模拟角色（非本人）' : state.mode === 'analyze' ? '心情分析（仅供参考）' : '回复预演（仅供参考）'}`), node('p', String(message.content || '')));
      $('messages').append(item);
    });
    $('emptyState').hidden = messages.length > 0 || !$('example').hidden;
  }
  function tick() {
    if (state.session) {
      const left = timestamp(state.session.expiresAt) - Date.now();
      if (left <= 0) {
        const id = state.session.id;
        clearSessionView(); state.sessions = state.sessions.filter(session => session.id !== id);
        [...$('sessionList').options].find(item => item.value === id)?.remove();
        notice('实验已到期，页面中的原文、人物设定与报告已清空。服务端按固定 72 小时保留规则处理；日志和备份另行适用。');
      } else {
        const seconds = Math.floor(left / 1000); const hours = Math.floor(seconds / 3600); const minutes = Math.floor(seconds % 3600 / 60);
        $('countdown').textContent = `剩余 ${hours} 小时 ${String(minutes).padStart(2, '0')} 分 ${String(seconds % 60).padStart(2, '0')} 秒`;
      }
    }
    updateControls();
  }
  function setMode(mode) {
    if (!modes[mode] || state.controller) return;
    state.mode = mode;
    document.querySelectorAll('[data-mode]').forEach(button => { const selected = button.dataset.mode === mode; button.setAttribute('aria-selected', String(selected)); button.tabIndex = selected ? 0 : -1; });
    $('conversationBody').setAttribute('aria-labelledby', `tab-${mode}`);
    $('modeTitle').textContent = modes[mode].title; $('modeDescription').textContent = modes[mode].description;
    $('messageLabel').textContent = modes[mode].label; $('message').placeholder = modes[mode].placeholder;
    $('exampleTitle').textContent = modes[mode].exampleTitle; $('exampleText').textContent = modes[mode].example;
    renderMessages(); updateControls();
  }
  function validDate(date) { const time = Date.parse(`${date}T00:00:00Z`); return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date; }
  function parseImport(text) {
    if (!text.trim()) throw new Error('请先选择 TXT 文件或粘贴聊天记录。');
    if (text.length > 12000) throw new Error('记录不能超过 12,000 字，请缩小导入范围（部分特殊字符按两位计）。');
    const lines = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim().split('\n');
    if (lines.length > 500) throw new Error('记录不能超过 500 行。');
    const records = lines.map((line, index) => {
      const match = line.match(/^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d) ([^:：\r\n]{1,30})[:：]\s*(\S.*)$/);
      if (!match || !validDate(match[1])) throw new Error(`第 ${index + 1} 行格式或日期无效。请使用 YYYY-MM-DD HH:mm 昵称: 内容，每条消息一行。`);
      return { date: match[1], speaker: match[4].trim(), line };
    });
    const dates = [...new Set(records.map(record => record.date))].sort();
    if ((Date.parse(dates.at(-1)) - Date.parse(dates[0])) / 86400000 > 2) throw new Error('记录必须位于连续最多 3 个自然日内。例如 1 日至 3 日可导入，1 日至 4 日不可导入。');
    const speakers = [...new Set(records.map(record => record.speaker))];
    if (speakers.length > 2 || speakers.some(speaker => !speaker)) throw new Error('仅支持两个人的聊天，请检查昵称并排除群聊记录。');
    return { records, dates, speakers };
  }
  function selectedImport() {
    if (!state.parsed) throw new Error('请先检查并预览记录。');
    const startDate = $('startDate').value; const endDate = $('endDate').value;
    if (!validDate(startDate) || !validDate(endDate) || startDate > endDate || (Date.parse(endDate) - Date.parse(startDate)) / 86400000 > 2) throw new Error('请选择连续最多 3 个自然日的有效起止日期。');
    const records = state.parsed.records.filter(record => record.date >= startDate && record.date <= endDate);
    if (!records.length) throw new Error('所选日期没有聊天记录。');
    for (let day = Date.parse(startDate); day <= Date.parse(endDate); day += 86400000) {
      const date = new Date(day).toISOString().slice(0, 10);
      if (!records.some(record => record.date === date)) throw new Error(`所选日期缺少 ${date} 的记录，请缩小范围或补齐连续日期。`);
    }
    const targetSpeaker = $('targetSpeaker').value;
    if (!records.some(record => record.speaker === targetSpeaker)) throw new Error('所选日期中没有目标说话人的记录。');
    return { text: records.map(record => record.line).join('\n'), startDate, endDate, targetSpeaker, consent: true, count: records.length };
  }
  function renderImportPreview() {
    const selection = selectedImport(); $('previewText').textContent = selection.text;
    $('previewSummary').textContent = `${selection.count} 行 / ${[...selection.text].length} 字；${selection.startDate} 至 ${selection.endDate}；目标：${selection.targetSpeaker}。请逐行检查后确认。`;
    $('importConsent').checked = false; updateControls();
  }
  // 聊天页只显示“现在能不能用”，价目与付款都在开通中心。
  function renderEntitlementStrip() {
    const strip = $('entitlementStrip'), title = $('entitlementTitle'), text = $('entitlementText');
    $('centerLink').href = withShare('plans.html');
    if (!state.user) {
      strip.hidden = false; title.textContent = '还没有登录';
      text.textContent = '登录后可以查看剩余次数与到期时间；开通与付款都在「开通中心」。';
      return;
    }
    strip.hidden = false;
    if (!state.entitlements.length) {
      title.textContent = '当前没有可用权益';
      text.textContent = '选择一张周期卡或 72 小时体验包，开通后就能创建实验、开始对话。';
      return;
    }
    const parts = state.entitlements.map(item => `${item.source === 'byok' ? '自设 API' : '内置 AI'} 剩余 ${item.remaining} 次（${dateTime(item.expiresAt)} 到期）`);
    title.textContent = '当前权益';
    text.textContent = parts.join('；');
  }

  const stars = ['白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座', '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座'];
  const mbtis = ['未知', 'INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'];
  ['me', 'partner'].forEach(person => { option($(person + 'Star'), '', '请选择'); stars.forEach(star => option($(person + 'Star'), star, star)); mbtis.forEach(mbti => option($(person + 'Mbti'), mbti, mbti === '未知' ? '不确定' : mbti)); });
  try { const saved = localStorage.getItem('love-lab-theme'); if (saved === 'light' || saved === 'dark') $('theme').value = saved; } catch { /* 存储受限时用默认深色。 */ }
  function applyTheme() { document.documentElement.dataset.theme = $('theme').value === 'light' ? 'light' : 'dark'; }
  applyTheme(); $('theme').addEventListener('change', () => { applyTheme(); try { localStorage.setItem('love-lab-theme', $('theme').value); } catch { /* 外观偏好不影响使用。 */ } });
  if (matchMedia('(max-width: 767px)').matches) $('settingsDetails').open = false;
  $('accountButton').addEventListener('click', () => { clearErrors(); $('accountDialog').showModal(); });
  $('plansButton').href = withShare('plans.html');
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => $(button.dataset.close).close()));
  $('accountDialog').addEventListener('close', () => { $('password').value = ''; clearLink(); });
  // WorkBuddy 配对登录：浏览器出码 → 用户在 WorkBuddy 对话里发一句话 → 助手确认 → 本页轮询领取登录态。
  // 密码账号与配对账号共用同一个会话 cookie，登录后行为完全一致。
  function switchTab(which) {
    const isPassword = which !== 'workbuddy';
    $('tabPassword').setAttribute('aria-selected', String(isPassword));
    $('tabWorkbuddy').setAttribute('aria-selected', String(!isPassword));
    $('passwordPanel').hidden = !isPassword;
    $('workbuddyPanel').hidden = isPassword;
    if (!isPassword) clearLink();
  }
  let linkTimer = null, linkDeadline = 0;
  function clearLink() {
    clearInterval(linkTimer); linkTimer = null;
    $('linkBox').hidden = true; $('linkCode').textContent = '------'; $('linkCommand').textContent = '';
    $('linkState').textContent = '等待 WorkBuddy 确认…';
  }
  async function startLink() {
    if (!state.csrf) { const anonymous = await api('/auth/me'); state.csrf = anonymous.csrfToken || ''; }
    const data = await api('/auth/link/start', { method: 'POST', body: {} });
    if (!data.code || !data.pollToken) throw new Error('没有拿到配对码，请稍后再试。');
    $('linkBox').hidden = false;
    $('linkCode').textContent = data.code;
    $('linkCommand').textContent = data.command || `登录恋爱实验室：${data.code}`;
    $('linkState').textContent = '等待 WorkBuddy 确认…（10 分钟内有效）';
    linkDeadline = timestamp(data.expiresAt) || Date.now() + 600000;
    clearInterval(linkTimer);
    linkTimer = setInterval(async () => {
      if (Date.now() > linkDeadline) { clearInterval(linkTimer); $('linkState').textContent = '配对码已过期，请重新生成。'; return; }
      try {
        const result = await api('/auth/link/poll', { method: 'POST', body: { code: data.code, pollToken: data.pollToken } });
        if (!result.done) return;
        clearInterval(linkTimer);
        if (result.already) { $('linkState').textContent = '这个配对码已经被使用过，请重新生成。'; return; }
        clearLink(); $('accountDialog').close();
        await refreshMe(); await loadSessions(); renderEntitlementStrip(); updateControls();
        notice('已用 WorkBuddy 账号登录。');
      } catch { /* 单次轮询失败继续等下一轮。 */ }
    }, 2500);
  }
  $('tabPassword').addEventListener('click', () => switchTab('password'));
  $('tabWorkbuddy').addEventListener('click', () => switchTab('workbuddy'));
  $('startLink').addEventListener('click', () => run(startLink));
  $('cancelLink').addEventListener('click', () => clearLink());
  $('copyCommand').addEventListener('click', () => run(async () => {
    const value = $('linkCommand').textContent;
    try { await navigator.clipboard.writeText(value); notice('指令已复制，把它发给 WorkBuddy 助手即可。'); }
    catch { throw new Error(`无法访问剪贴板，请手动复制：${value}`); }
  }));
  $('authForm').addEventListener('submit', event => {
    event.preventDefault();
    const action = event.submitter?.value === 'register' ? 'register' : 'login';
    run(async () => {
      if (!state.csrf) { const anonymous = await api('/auth/me'); state.csrf = anonymous.csrfToken || ''; }
      const data = await api(`/auth/${action}`, { method: 'POST', body: { username: $('username').value.trim(), password: $('password').value } });
      clearAccount(); state.user = data.user; state.csrf = data.csrfToken || '';
      if (!state.user || !state.csrf) throw new Error('登录响应不完整，请重新登录。');
      $('accountDialog').close(); notice(action === 'register' ? '账户已创建并登录。请妥善保管密码，暂不提供找回。' : '已登录。');
      await refreshMe(); await loadSessions(); renderEntitlementStrip();
    });
  });
  $('logout').addEventListener('click', () => run(async () => {
    try { await api('/auth/logout', { method: 'POST', body: {} }); notice('已退出账户，并清空页面敏感内容。'); }
    catch (failure) { throw new Error(`页面内容已清空，但服务器退出状态未确认：${failure.message}请重新连接后重试退出。`); }
    finally { clearAccount(); $('accountDialog').close(); }
  }));
  $('reconnect').addEventListener('click', () => run(connect));
  $('refreshSessions').addEventListener('click', () => run(async () => {
    await refreshMe(); await loadSessions();
    if (state.session) { const data = await api(`/sessions/${encodeURIComponent(state.session.id)}`); renderSession(data.session, data.addons); }
    notice('已刷新服务器记录与权益。');
  }));
  $('newSession').addEventListener('click', () => { if (state.busy) return; clearSessionView(); updateControls(); notice('可以填写新的人物设定；原实验仍按创建时起 72 小时保留，可从列表重新打开。'); });
  $('source').addEventListener('change', () => { clearKey(); updateControls(); });
  $('sessionList').addEventListener('change', () => {
    const id = $('sessionList').value;
    if (!id) { clearSessionView(); updateControls(); return; }
    run(async () => { const data = await api(`/sessions/${encodeURIComponent(id)}`); renderSession(data.session, data.addons); });
  });
  $('profileForm').addEventListener('submit', event => {
    event.preventDefault(); run(async () => {
      if (!state.config || !state.user) throw new Error('请连接后端并登录后创建实验。');
      if (!$('adult').checked || !$('profileConsent').checked) throw new Error('请先确认成年、自愿及资料使用权限。');
      const source = $('source').value;
      if (source === 'platform' && !state.config.platformReady) throw new Error('平台模型尚未配置，请等待开放。');
      const body = { me: { nickname: $('meNickname').value.trim(), star: $('meStar').value, mbti: $('meMbti').value }, partner: { nickname: $('partnerNickname').value.trim(), star: $('partnerStar').value, mbti: $('partnerMbti').value }, relationship: $('relationship').value, style: $('style').value.trim(), source, consent: true, adult: true };
      if (!body.me.nickname || !body.partner.nickname) throw new Error('请填写双方昵称。');
      const data = await api('/sessions', { method: 'POST', body }); renderSession(data.session); await loadSessions(); notice('实验已创建。72 小时从现在开始，导入记录不会延长到期时间。');
    });
  });
  $('deleteSession').addEventListener('click', () => run(async () => {
    if (!state.session || !window.confirm('确认立即删除本实验？原文、画像、对话与报告将一起删除且无法恢复。平台与服务商的日志、备份另行适用，不能承诺全链路即时删除。')) return;
    await api(`/sessions/${encodeURIComponent(state.session.id)}`, { method: 'DELETE' }); clearSessionView(); await loadSessions(); notice('服务器已确认删除本实验，页面原文、画像与报告已清空。日志和备份保留规则另行适用。');
  }));
  $('chatFile').addEventListener('change', () => run(async () => {
    const file = $('chatFile').files[0]; if (!file) return;
    if (!/\.txt$/i.test(file.name)) throw new Error('只支持 TXT 文本，不支持图片或 OCR。');
    if (file.size > 65536) throw new Error('TXT 文件不能超过 64 KB。');
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()); } catch { throw new Error('文件不是有效 UTF-8，请转换编码后再导入。'); }
    parseImport(text); $('importText').value = text; state.parsed = null; $('importPreview').hidden = true; $('importConsent').checked = false;
    notice('文件已读入页面内存，尚未上传。请先脱敏，再检查并预览。');
  }));
  $('importText').addEventListener('input', () => { state.parsed = null; $('importPreview').hidden = true; $('previewText').textContent = ''; $('importConsent').checked = false; updateControls(); });
  $('redact').addEventListener('click', () => {
    $('importText').value = $('importText').value.replace(/\b1[3-9]\d{9}\b/g, '[手机号]').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[邮箱]').replace(/\b\d{17}[\dXx]\b/g, '[身份证号]');
    state.parsed = null; $('importPreview').hidden = true; $('previewText').textContent = ''; $('importConsent').checked = false; updateControls();
    notice('已辅助替换常见手机号、邮箱和身份证号。识别可能遗漏，请检查姓名、住址等，再重新预览。');
  });
  $('previewImport').addEventListener('click', () => run(async () => {
    state.parsed = parseImport($('importText').value);
    $('startDate').value = state.parsed.dates[0]; $('endDate').value = state.parsed.dates.at(-1);
    for (const id of ['startDate', 'endDate']) { $(id).min = state.parsed.dates[0]; $(id).max = state.parsed.dates.at(-1); }
    $('targetSpeaker').replaceChildren(); state.parsed.speakers.forEach(speaker => option($('targetSpeaker'), speaker, speaker));
    if (state.parsed.speakers.includes($('partnerNickname').value.trim())) $('targetSpeaker').value = $('partnerNickname').value.trim();
    renderImportPreview(); $('importPreview').hidden = false;
  }));
  ['startDate', 'endDate', 'targetSpeaker'].forEach(id => $(id).addEventListener('change', () => { clearErrors(); $('importConsent').checked = false; try { renderImportPreview(); } catch (failure) { $('previewText').textContent = ''; $('previewSummary').textContent = ''; error(failure.message); } updateControls(); }));
  $('importConsent').addEventListener('change', updateControls);
  $('importSubmit').addEventListener('click', () => run(async () => {
    if (!state.session || expired()) throw new Error('请先创建一份有效实验。');
    if (!$('importConsent').checked) throw new Error('请检查记录并确认使用权限。');
    const { count, ...body } = selectedImport();
    const data = await api(`/sessions/${encodeURIComponent(state.session.id)}/import`, { method: 'POST', body });
    state.session.importCount = data.importCount; $('importCount').textContent = `已导入 ${data.importCount} 次`; clearImport();
    notice('记录已导入。实验到期时间不变；原文、画像与报告将一起按时删除。');
  }));
  document.querySelectorAll('[data-mode]').forEach(button => {
    button.addEventListener('click', () => setMode(button.dataset.mode));
    button.addEventListener('keydown', event => {
      const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']; if (!keys.includes(event.key) || state.controller) return;
      event.preventDefault(); const tabs = [...document.querySelectorAll('[data-mode]')]; let index = tabs.indexOf(button);
      index = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[index].focus(); setMode(tabs[index].dataset.mode);
    });
  });
  $('exampleButton').addEventListener('click', () => { $('example').hidden = false; setMode(state.mode); });
  $('closeExample').addEventListener('click', () => { $('example').hidden = true; renderMessages(); });
  $('message').addEventListener('keydown', event => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !event.isComposing) { event.preventDefault(); if (!$('sendMessage').disabled) $('chatForm').requestSubmit(); } });
  $('cancelRequest').addEventListener('click', () => { state.controller?.abort(); });
  $('chatForm').addEventListener('submit', event => {
    event.preventDefault(); run(async () => {
      if (!state.session || expired()) throw new Error('请创建或选择一份未到期的实验。');
      if (!activeEntitlement(state.session.source)) throw new Error('当前来源没有有效权益，请购买对应套餐。');
      const message = $('message').value.trim(); const model = $('model').value.trim(); const mode = state.mode;
      if (!message || [...message].length > 4000) throw new Error('请输入 1 至 4,000 字的内容。');
      if (state.session.source === 'byok' && !model) { document.querySelector('.model-settings').open = true; $('model').focus(); throw new Error('请填写你的 DeepSeek 模型名称，不预设模型版本。'); }
      if (!state.config?.providers.some(provider => provider.id === 'deepseek')) throw new Error('服务端尚未开放 DeepSeek 官方模型。');
      const body = { message, mode, provider: 'deepseek', model };
      if (state.session.source === 'byok') {
        if (!$('apiKey').value.trim()) { document.querySelector('.model-settings').open = true; $('apiKey').focus(); throw new Error('请为本次请求填写 DeepSeek API Key。'); }
        body.apiKey = $('apiKey').value.trim();
      }
      const generation = state.generation; const id = state.session.id;
      state.controller = new AbortController(); $('example').hidden = true; updateControls();
      const busy = node('p', '正在等待 AI 返回。请勿重复提交。', 'busy-indicator'); busy.setAttribute('role', 'status'); $('messages').append(busy);
      clearKey();
      try {
        const request = api(`/sessions/${encodeURIComponent(id)}/chat`, { method: 'POST', body, signal: state.controller.signal });
        delete body.apiKey;
        const data = await request;
        if (generation !== state.generation || state.session?.id !== id) return;
        if (typeof data.reply !== 'string' || !data.reply.trim()) throw new Error('服务没有返回有效回答，请刷新记录和权益确认，不会用示例替代。');
        state.session.messages = [...(state.session.messages || []), { role: 'user', content: message, mode }, { role: 'assistant', content: data.reply, mode }];
        if ($('message').value.trim() === message) $('message').value = '';
        renderMessages(); $('conversationBody').scrollTop = $('conversationBody').scrollHeight;
        notice('已收到 AI 回答；不代表对方本人或真实意图。');
        await refreshMe();
      } finally { delete body.apiKey; clearKey(); busy.remove(); }
    });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearKey(); else tick(); });
  window.addEventListener('pagehide', () => { state.controller?.abort(); clearAccount(); clearErrors(); notice(''); });
  window.addEventListener('pageshow', event => { if (event.persisted) run(connect); });
  setMode('chat'); renderEntitlementStrip(); setInterval(tick, 1000); run(connect);
})();
