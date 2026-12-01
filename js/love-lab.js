(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const state = { config: null, user: null, csrf: '', entitlements: [], sessions: [], session: null, addons: [], report: null, mode: 'chat', busy: false, parsed: null, controller: null, generation: 0, paidCount: 0 };
  let watcher = null;
  const modes = {
    chat: { title: '试着开始一段对话', description: '参考设定与已导入记录生成 AI 角色。它不是对方本人，也无法知道对方真实想法。', label: '想对 AI 角色说的话', placeholder: '例如：今晚想一起散步，你有空吗？', action: '发送', exampleTitle: 'AI 角色的可能回应', example: '示例输入：今晚想一起散步，你有空吗？\n示例回应：我今天有点累，想早一点休息。周末再一起走走，可以吗？\n\n这是虚构的 AI 对话示例，不是对方会如何回答的预测。' },
    analyze: { title: '把依据和猜测分开看', description: '结合原句，查看可能的情绪线索、不同解释与信息缺口。分析不等于读心，也不提供准确率。', label: '想了解的片段或问题', placeholder: '例如：对方说“今天想早点休息”，可能有哪些解释？', action: '分析', exampleTitle: '同一句话，可以有多种解释', example: '示例原句：“今天想早点休息。”\n可见依据：对方明确提到休息，没有直接表达对关系的评价。\n可能解释：身体疲惫；希望独处；暂时没有精力继续聊天。\n不确定性：缺少当日经历、语气和前后文，无法判断具体原因。\n可以询问：“听起来今天有点累，想让我陪你聊聊，还是明天再说？”' },
    rehearse: { title: '给回复多留一种选择', description: '输入准备发送的话，预演不同表达的可能感受。建议由你决定是否使用，AI 不会代你发送。', label: '准备发出的回复与沟通目标', placeholder: '例如：我想表达想念，但不希望让对方感到压力。原话是…', action: '预演', exampleTitle: '表达关心，也留出空间', example: '示例草稿：“怎么又不回我？”\n温和版本：“我有点想你。你忙完有空时，我们再聊一会儿？”\n直接版本：“我会在等回复时不安，想和你商量一个彼此舒服的聊天节奏。”\n可能感受：较少指责，更清楚地表达需要。但对方如何理解仍取决于情境，无法保证结果。' }
  };
  const previewPlans = [
    { id: 'ai_year', name: '内置 AI 年卡', group: 'platform', source: 'platform', period: 'year', priceFen: 19900, originalFen: 29900, durationHours: 8760, maxCalls: 10000 },
    { id: 'ai_quarter', name: '内置 AI 季卡', group: 'platform', source: 'platform', period: 'quarter', priceFen: 12900, originalFen: 19900, durationHours: 2190, maxCalls: 3000 },
    { id: 'ai_month', name: '内置 AI 月卡', group: 'platform', source: 'platform', period: 'month', priceFen: 5900, originalFen: 9900, durationHours: 720, maxCalls: 1200 },
    { id: 'ai_week', name: '内置 AI 周卡', group: 'platform', source: 'platform', period: 'week', priceFen: 1900, originalFen: 2900, durationHours: 168, maxCalls: 300 },
    { id: 'key_year', name: '自设 API 年卡', group: 'byok', source: 'byok', period: 'year', priceFen: 9900, originalFen: 19900, durationHours: 8760, maxCalls: 10000 },
    { id: 'key_quarter', name: '自设 API 季卡', group: 'byok', source: 'byok', period: 'quarter', priceFen: 4900, originalFen: 9900, durationHours: 2190, maxCalls: 3000 },
    { id: 'key_month', name: '自设 API 月卡', group: 'byok', source: 'byok', period: 'month', priceFen: 1990, originalFen: 9900, durationHours: 720, maxCalls: 1200 },
    { id: 'key_week', name: '自设 API 周卡', group: 'byok', source: 'byok', period: 'week', priceFen: 990, originalFen: 1900, durationHours: 168, maxCalls: 300 },
    { id: 'trial72', name: '72 小时畅聊体验包', group: 'platform', source: 'platform', kind: 'trial', priceFen: 799, durationHours: 72, maxCalls: 200 },
    { id: 'addon_summary', name: '关系复盘报告', group: 'addon', source: 'none', kind: 'addon', addon: 'summary', priceFen: 599 },
    { id: 'addon_score', name: '本轮对话评分', group: 'addon', source: 'none', kind: 'addon', addon: 'score', priceFen: 200 }
  ];
  const previewGroups = [{ id: 'platform', label: '内置 AI' }, { id: 'byok', label: '自设 API' }, { id: 'addon', label: '按次加购' }];
  const timestamp = value => typeof value === 'number' ? value : Date.parse(value);
  const dateTime = value => Number.isFinite(timestamp(value)) ? new Date(timestamp(value)).toLocaleString('zh-CN', { hour12: false }) : '服务器未提供有效时间';
  const money = value => Number.isFinite(Number(value)) ? `¥${(Number(value) / 100).toFixed(2)}` : '金额待确认';
  const node = (tag, text, className) => { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (className) el.className = className; return el; };
  function option(select, value, label) { const item = node('option', label); item.value = value; select.append(item); }
  function notice(message) { $('status').textContent = message; $('status').hidden = !message; }
  function error(message) {
    let target = $('error');
    if ($('accountDialog').open) target = $('accountError');
    if ($('plansDialog').open) target = $('plansError');
    target.textContent = message; target.hidden = !message;
  }
  function clearErrors() { ['error', 'accountError', 'plansError'].forEach(id => { $(id).hidden = true; $(id).textContent = ''; }); }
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
    $('accountName').textContent = loggedIn ? `当前账户：${state.user.username}` : '';
    $('profileFields').disabled = state.busy || !!state.session;
    $('createSession').disabled = state.busy || !loggedIn || !!state.session || !state.config;
    $('createSession').textContent = state.session ? '人物设定已固定' : '创建实验';
    ['login', 'register', 'logout', 'refreshSessions', 'refreshOrders', 'reconnect', 'newSession'].forEach(id => { $(id).disabled = state.busy; });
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
    $('quota').textContent = !loggedIn ? '登录后查看可用权益' : entitlement ? `剩余 ${entitlement.remaining} 次，权益到期 ${dateTime(entitlement.expiresAt)}` : '当前来源暂无有效权益，请查看套餐。';
    document.querySelectorAll('[data-buy]').forEach(button => { button.disabled = !canBuy(button.dataset.buy) || state.busy; });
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
    $('orders').replaceChildren(node('p', '登录后查看订单。', 'help')); $('entitlements').replaceChildren();
    $('checkout').hidden = true; $('checkoutLink').removeAttribute('href'); $('checkoutSummary').textContent = ''; updateControls();
  }
  async function refreshMe() {
    const data = await api('/auth/me');
    state.user = data.user || null; state.csrf = data.csrfToken || ''; state.entitlements = Array.isArray(data.entitlements) ? data.entitlements : [];
    if (!state.user) { clearAccount(); state.csrf = data.csrfToken || ''; }
    // 服务端在返回前会主动向支付宝对账；这里把「刚补上的订单」明确告诉用户，避免以为没到账。
    if (Array.isArray(data.settled) && data.settled.length) notice(`已确认 ${data.settled.length} 笔付款，权益已开通。`);
    renderEntitlements(); updateControls();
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
    } finally { renderPlans(); }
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
  const addonPlans = { score: 'addon_score', summary: 'addon_summary' };
  const addonNames = { score: '对话评分', summary: '关系复盘报告' };
  function renderAddonPanel() {
    $('addonPanel').hidden = !state.session;
    if (!state.session) { $('addonResult').hidden = true; $('addonResult').replaceChildren(); return; }
    const unlocked = key => (state.addons || []).includes(key);
    $('scoreButton').textContent = unlocked('score') ? (state.session.score ? '查看评分' : '生成评分') : '对话评分 · ¥2';
    $('summaryButton').textContent = unlocked('summary') ? (state.session.summary ? '查看复盘' : '生成复盘') : '关系复盘报告 · ¥5.99';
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
    if (!unlocked) {
      const plan = (state.config?.plans || previewPlans).find(item => item.id === addonPlans[kind]);
      if (!plan) throw new Error('价目表与服务端不一致，请刷新页面后重试。');
      await buyPlan(plan);
      return;
    }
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
  // 首页价目表也能直接下单，不必先打开套餐弹窗。
  document.querySelectorAll('.pricing .buy').forEach(button => {
    button.addEventListener('click', () => run(async () => {
      if (!state.user) { $('accountDialog').showModal(); notice('先登录，再回到价目表购买。'); return; }
      const plan = (state.config?.plans || previewPlans).find(item => item.id === button.dataset.plan);
      if (!plan) throw new Error('价目表与服务端不一致，请刷新页面后重试。');
      if (plan.kind === 'addon' && !state.session) throw new Error('加购要先创建或选中一份实验，在左侧「这份实验的加购」里购买。');
      await buyPlan(plan);
    }));
  });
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
  function renderEntitlements() {
    $('entitlements').replaceChildren();
    if (!state.user) { $('entitlements').append(node('p', '登录后可查看真实权益。')); return; }
    if (!state.entitlements.length) $('entitlements').append(node('p', '当前没有已开通权益。'));
    state.entitlements.forEach(item => $('entitlements').append(node('p', `${item.source === 'byok' ? '自带 Key' : '平台 API'}：剩余 ${item.remaining} 次，到期 ${dateTime(item.expiresAt)}${timestamp(item.expiresAt) <= Date.now() ? '（已过期）' : ''}`)));
  }
  function canBuy(planId) {
    const plan = state.config?.plans.find(item => item.id === planId);
    if (!state.user || !state.config?.paymentReady || !plan) return false;
    if (!Number.isInteger(plan.priceFen) || plan.priceFen <= 0) return false;
    // 加购项绑定当前实验，且同一份实验只能解锁一次。
    if (plan.kind === 'addon') return !!state.session?.id && !(state.addons || []).includes(plan.addon);
    return plan.source !== 'platform' || !!state.config.platformReady || state.config.sandboxDemo === true;
  }
  function planMeta(plan) {
    if (plan.kind === 'addon') return plan.addon === 'summary' ? '对当前这一份实验生效 · 不占对话次数' : '对当前这一份实验生效 · 不占对话次数';
    const days = Math.round(plan.durationHours / 24);
    return `${days} 天 · ${plan.maxCalls} 次对话`;
  }
  function renderPlans() {
    $('paymentNotice').textContent = !state.config ? '离线方案预览：以下为价目表，当前不可购买。' : !state.config.paymentReady ? '付款暂未开放：支付宝尚未配置，当前不可付款。' : state.config.paymentMode === 'sandbox' ? '支付宝沙箱测试：这是测试支付环境，不是真实收款。' : '支付宝支付已配置。付款前请核对下方套餐。';
    $('plans').replaceChildren();
    const plans = state.config?.plans || previewPlans;
    const groups = state.config?.planGroups || previewGroups;
    groups.forEach(group => {
      const items = plans.filter(item => (item.group || 'platform') === group.id);
      if (!items.length) return;
      $('plans').append(node('h3', group.label, 'plan-group'));
      const grid = node('div', undefined, 'plan-grid');
      items.forEach(plan => {
        const card = node('article', undefined, 'plan');
        const title = node('h4', plan.name); card.append(title);
        const priceLine = node('p', money(plan.priceFen), 'price');
        if (plan.originalFen) { const was = node('s', money(plan.originalFen)); priceLine.prepend(was); }
        card.append(priceLine, node('p', planMeta(plan), 'help'));
        card.append(node('p', plan.kind === 'addon'
          ? (plan.addon === 'summary' ? '基于这段对话写复盘：有效表达、可能被误解的地方、下一步建议。' : '看这轮对话的表达质量分和逐项依据，评的是表达，不是对方的好感。')
          : plan.source === 'byok' ? '含本站使用权益；模型费用由你向 DeepSeek 另行支付。' : '含平台模型调用额度，无需自带 Key。', 'help'));
        const label = !state.config ? '方案预览 · 不可购买'
          : plan.kind === 'addon' ? (!state.session ? '先选中实验' : canBuy(plan.id) ? '购买加购' : '已解锁')
          : plan.source === 'platform' && !state.config.platformReady && state.config.sandboxDemo !== true ? '平台通道待配置'
          : state.config.paymentReady ? '核对并购买' : '付款暂未开放';
        const button = node('button', label);
        button.type = 'button'; button.dataset.buy = plan.id; button.disabled = !canBuy(plan.id) || state.busy;
        button.addEventListener('click', () => run(() => buyPlan(plan))); card.append(button); grid.append(card);
      });
      $('plans').append(grid);
    });
    renderEntitlements();
  }
  async function buyPlan(plan) {
    if (!canBuy(plan.id)) throw new Error(plan.kind === 'addon' ? '加购需要先选中一份未到期的实验，且同一份实验不能重复购买。' : '当前无法购买此套餐，请检查登录、支付配置与平台状态。');
    const scope = plan.kind === 'addon'
      ? '只对当前这一份实验生效，不占对话次数。'
      : `${Math.round(plan.durationHours / 24)} 天有效，${plan.maxCalls} 次成功请求；实验记录仍从创建起保留 72 小时。`;
    const confirmed = window.confirm(`${state.config.paymentMode === 'sandbox' ? '【沙箱测试，非真实收款】\n' : ''}确认购买「${plan.name}」？\n金额 ${money(plan.priceFen)}。\n${scope}\n不自动续费，权益到期不可继续调用。${plan.source === 'byok' ? '\n模型费用由你自行支付。' : ''}`);
    if (!confirmed) return;
    $('checkout').hidden = true; $('checkoutLink').removeAttribute('href');
    const data = await api('/orders', { method: 'POST', body: plan.kind === 'addon' ? { planId: plan.id, sessionId: state.session.id } : { planId: plan.id } });
    if (!data.order?.id) throw new Error('服务没有返回有效订单，请刷新订单查看，勿重复下单。');
    if (data.order.amountFen !== plan.priceFen) throw new Error('服务器订单金额与确认金额不一致，已阻止付款。请刷新套餐和订单后核对。');
    let url;
    try { url = new URL(data.checkoutUrl); } catch { throw new Error('订单已创建，但支付地址无效。请刷新订单查看。'); }
    const allowed = ['openapi.alipay.com', 'openapi-sandbox.dl.alipaydev.com'];
    if (url.protocol !== 'https:' || !allowed.includes(url.hostname) || url.username || url.password || (url.port && url.port !== '443')) throw new Error('支付地址不属于允许的支付宝官方 HTTPS 网关，已阻止跳转。请联系网站运营者。');
    if ((state.config.paymentMode === 'sandbox') !== (url.hostname === 'openapi-sandbox.dl.alipaydev.com')) throw new Error('支付地址与当前正式/沙箱环境不一致，已阻止跳转。');
    if (!$('plansDialog').open) { renderPlans(); $('plansDialog').showModal(); }
    $('checkoutSummary').textContent = `订单 ${data.order.id}，金额 ${money(data.order.amountFen)}。${state.config.paymentMode === 'sandbox' ? '当前为沙箱测试。' : ''}`;
    $('checkoutLink').href = url.href; $('checkout').hidden = false;
    await loadOrders();
    // 支付标签页打开后就开始对账轮询：用户付完切回来，权益已经是最新的。
    watchPayment();
  }
  async function loadOrders() {
    if (!state.user) return;
    const data = await api('/orders'); $('orders').replaceChildren();
    const orders = Array.isArray(data.orders) ? data.orders : [];
    state.paidCount = orders.filter(order => order.status === 'paid').length;
    if (!orders.length) $('orders').append(node('p', '暂无订单。', 'help'));
    if (orders.some(order => order.status === 'pending')) watchPayment();
    orders.forEach(order => {
      const item = node('article'); const status = order.status === 'paid' ? '已支付（服务器确认）' : `未开通，订单状态：${order.status || '未知'}`;
      item.append(node('p', `${order.id} / ${money(order.amountFen)}`), node('p', status));
      if (order.status !== 'pending') { $('orders').append(item); return; }
      const check = node('button', '我已付款，立即核对'); check.type = 'button'; check.dataset.order = order.id;
      check.addEventListener('click', () => run(async () => {
        const result = await api(`/orders/${encodeURIComponent(order.id)}/verify`, { method: 'POST', body: {} });
        notice(result.order?.status === 'paid' ? '支付宝已确认收款，权益已开通。' : `还没有查到付款成功：${verifyText(result.verify, result.order?.status)}`);
        await refreshMe(); await loadOrders(); renderPlans();
      })); item.append(check); $('orders').append(item);
    });
  }
  // 支付宝同步回跳可能打不开（云托管门禁），所以由页面主动向服务端确认，直到权益入账为止。
  function watchPayment() {
    if (watcher || !state.user) return;
    let rounds = 0; const baseline = state.paidCount || 0;
    watcher = setInterval(async () => {
      rounds += 1;
      if (rounds > 50 || !state.user) { stopWatch(); return; }
      try {
        await refreshMe(); await loadOrders();
        if ((state.paidCount || 0) > baseline) { stopWatch(); notice('已确认到账，权益已开通，可以开始新实验了。'); renderPlans(); }
      } catch { /* 网络抖动不打断，下一轮继续。 */ }
    }, 6000);
    $('plansDialog').addEventListener('close', stopWatch, { once: true });
  }
  function stopWatch() { if (watcher) { clearInterval(watcher); watcher = null; } }
  function verifyText(code, status) {
    if (status === 'paid') return '已完成';
    const map = {
      not_configured: '支付通道未配置，暂时无法自动核对，请联系运营者。',
      no_response: '支付宝没有返回结果，请稍后再试。',
      query_failed: '查询支付宝失败，请稍后再试。',
      sign_error: '支付通道的密钥配置有误（响应验签不通过），已阻止入账，请联系运营者修复支付宝公钥。',
      order_mismatch: '支付宝返回的订单号与本地订单不一致，已拒绝入账。',
      amount_mismatch: '支付宝返回的金额与订单金额不一致，已拒绝入账。',
      trade_no_invalid: '支付宝返回的交易号格式异常，已拒绝入账。',
      trade_WAIT_BUYER_PAY: '支付宝那边显示「等待付款」，请先完成付款。',
      trade_TRADE_CLOSED: '这笔交易已关闭（超时或已取消），请重新下单。'
    };
    if (map[code]) return map[code];
    if (String(code || '').startsWith('gateway_ACQ.TRADE_NOT_EXIST')) return '支付宝查不到这笔交易，可能还没有真正付款。';
    if (String(code || '').startsWith('gateway_')) return `支付宝返回异常（${String(code).slice(8)}），请稍后再试。`;
    return '服务端尚未确认收款。付款结果以支付宝返回的订单状态为准。';
  }
  const stars = ['白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座', '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座'];
  const mbtis = ['未知', 'INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'];
  ['me', 'partner'].forEach(person => { option($(person + 'Star'), '', '请选择'); stars.forEach(star => option($(person + 'Star'), star, star)); mbtis.forEach(mbti => option($(person + 'Mbti'), mbti, mbti === '未知' ? '不确定' : mbti)); });
  try { const saved = localStorage.getItem('love-lab-theme'); if (['light', 'dark', 'system'].includes(saved)) $('theme').value = saved; } catch { /* 存储受限时继续使用系统主题。 */ }
  function applyTheme() { const theme = $('theme').value; if (theme === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme; }
  applyTheme(); $('theme').addEventListener('change', () => { applyTheme(); try { localStorage.setItem('love-lab-theme', $('theme').value); } catch { /* 外观偏好不影响使用。 */ } });
  if (matchMedia('(max-width: 767px)').matches) $('settingsDetails').open = false;
  $('accountButton').addEventListener('click', () => { clearErrors(); $('accountDialog').showModal(); });
  $('plansButton').addEventListener('click', () => { clearErrors(); renderPlans(); $('plansDialog').showModal(); if (state.user) run(loadOrders); });
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => $(button.dataset.close).close()));
  $('accountDialog').addEventListener('close', () => { $('password').value = ''; });
  $('authForm').addEventListener('submit', event => {
    event.preventDefault();
    const action = event.submitter?.value === 'register' ? 'register' : 'login';
    run(async () => {
      if (!state.csrf) { const anonymous = await api('/auth/me'); state.csrf = anonymous.csrfToken || ''; }
      const data = await api(`/auth/${action}`, { method: 'POST', body: { username: $('username').value.trim(), password: $('password').value } });
      clearAccount(); state.user = data.user; state.csrf = data.csrfToken || '';
      if (!state.user || !state.csrf) throw new Error('登录响应不完整，请重新登录。');
      $('accountDialog').close(); notice(action === 'register' ? '账户已创建并登录。请妥善保管密码，暂不提供找回。' : '已登录。');
      await refreshMe(); await loadSessions(); renderPlans();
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
  $('refreshOrders').addEventListener('click', () => run(async () => { await refreshMe(); await loadOrders(); renderPlans(); }));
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
  setMode('chat'); renderPlans(); setInterval(tick, 1000); run(connect);
})();
