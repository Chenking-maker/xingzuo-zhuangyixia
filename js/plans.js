(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const state = {
    config: null, user: null, csrf: '', entitlements: [], orders: [], sessions: [],
    sessionId: '', pendingAddon: '', focusPlan: '', order: null, busy: false, paidCount: 0
  };
  let poller = null, linkTimer = null, linkDeadline = 0;

  const shareCode = new URLSearchParams(location.search).get('sharecode') || '';
  // 云托管入口带 sharecode；页面跳转与接口请求都要透传，否则会被门禁挡成 403。
  function withShare(href) {
    if (!shareCode) return href;
    try { const url = new URL(href, location.origin); url.searchParams.set('sharecode', shareCode); return `${url.pathname}${url.search}`; }
    catch { return href; }
  }
  function goLab() { location.href = withShare('lab-app.html'); }
  // 开通中心的主出口就是回实验室：页头、首屏、权益卡、成功卡、移动端底栏都要能走，且都要带 sharecode。
  function bindLabLinks() {
    document.querySelectorAll('#backToLab, #heroLab, #goChat, #successLab, #stickyLab').forEach(link => {
      link.href = withShare('lab-app.html');
      link.addEventListener('click', event => { if (!shareCode) return; event.preventDefault(); goLab(); });
    });
  }

  const money = value => Number.isFinite(Number(value)) ? `¥${(Number(value) / 100).toFixed(2)}` : '金额待确认';
  const stamp = value => typeof value === 'number' ? value : Date.parse(value);
  const dateTime = value => Number.isFinite(stamp(value)) ? new Date(stamp(value)).toLocaleString('zh-CN', { hour12: false }) : '时间待确认';
  const node = (tag, text, className) => { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (className) el.className = className; return el; };
  function notice(message) { const el = $('status'); el.textContent = message; el.hidden = !message; }
  function error(message) {
    if ($('accountDialog').open) { const el = $('accountError'); el.textContent = message; el.hidden = !message; return; }
    const el = $('error'); el.textContent = message; el.hidden = !message;
  }
  function clearErrors() { ['error', 'accountError'].forEach(id => { $(id).hidden = true; $(id).textContent = ''; }); }

  async function api(path, { method = 'GET', body } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET' && state.csrf) headers['X-CSRF-Token'] = state.csrf;
    const response = await fetch(withShare(`/api/lab${path}`), { method, credentials: 'same-origin', cache: 'no-store', headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!(response.headers.get('content-type') || '').includes('application/json')) throw new Error('后端未连接或返回了非 JSON 页面，暂时不能开通。');
    let data;
    try { data = await response.json(); } catch { throw new Error('服务返回了无效数据，请稍后重试。'); }
    if (!response.ok) {
      const failure = new Error(data.error?.message || `请求失败（${response.status}），请稍后重试。`);
      failure.code = data.error?.code; failure.status = response.status;
      if (response.status === 401 && !/^\/auth\/(login|register)$/.test(path)) clearAccount();
      throw failure;
    }
    return data;
  }

  async function run(action) {
    // 静默返回会让用户以为按钮坏了，这里至少给一句提示。
    if (state.busy) { notice('上一个操作还在进行，请等一秒再点。'); return; }
    state.busy = true; clearErrors(); updateControls();
    try { await action(); } catch (failure) { error(failure.message || '操作失败，请重试。'); }
    finally { state.busy = false; updateControls(); }
  }

  function clearAccount() {
    state.user = null; state.csrf = ''; state.entitlements = []; state.orders = []; stopPoll();
    $('orders').replaceChildren(node('p', '登录后查看订单。', 'help'));
    $('entitlementList').replaceChildren(node('p', '登录后显示剩余次数与到期时间。', 'help'));
    $('checkoutBlock').hidden = true; $('checkoutLink').removeAttribute('href');
    renderAccount(); updateControls();
  }

  function renderAccount() {
    const user = state.user;
    $('accountButton').textContent = user ? '我的账户' : '登录 / 注册';
    $('signedOut').hidden = !!user; $('signedIn').hidden = !user;
    $('accountName').textContent = user ? `当前账户：${user.username}` : '';
    $('accountKind').textContent = user?.kind === 'workbuddy' ? '这是 WorkBuddy 配对账号，只能通过配对码登录，不能用密码登录。' : user ? '用邮箱或用户名登录，密码至少 10 位。' : '';
    $('accountLine').textContent = user ? `已登录：${user.username}` : '尚未登录。登录后才能开通并查看订单。';
    $('statusLogin').hidden = !!user; $('statusLogout').hidden = !user;
  }

  function updateControls() {
    const webbudy = !!state.config?.login?.workbuddy;
    $('tabWorkbuddy').hidden = !webbudy;
    $('startLink').disabled = state.busy;
    document.querySelectorAll('[data-buy]').forEach(button => { button.disabled = state.busy || button.dataset.enabled !== '1'; });
    document.querySelectorAll('[data-order]').forEach(button => { button.disabled = state.busy; });
    $('refreshOrders').disabled = state.busy;
  }

  function activeEntitlement(source) {
    return state.entitlements.find(item => item.source === source && Number(item.remaining) > 0 && stamp(item.expiresAt) > Date.now());
  }

  function renderEntitlements() {
    const list = $('entitlementList'); list.replaceChildren();
    const usable = state.entitlements.filter(item => Number(item.remaining) > 0 && stamp(item.expiresAt) > Date.now());
    const total = usable.reduce((sum, item) => sum + Number(item.remaining || 0), 0);
    const logged = !!state.user;
    // 主出口跟着状态变：有权益就先把人送回聊天，没权益才让他看价目。
    $('heroCtaLabel').textContent = logged && total > 0 ? `回到实验室，用这 ${total} 次开始聊天` : '回到实验室，开始聊天';
    $('heroHint').textContent = !logged
      ? '还没登录也能进实验室看界面和示例；要真正开始对话，先登录再选一张卡。'
      : total > 0
        ? `当前可用 ${total} 次，最近一笔到期 ${dateTime(Math.min(...usable.map(item => stamp(item.expiresAt))))}。权益还在，建议直接回去聊。`
        : '当前没有可用权益。选一张卡开通，付款确认后立刻生效，再点这个按钮回实验室。';
    $('stickyHint').textContent = !logged ? '登录后可开通权益' : total > 0 ? `可用 ${total} 次` : '开通后回实验室';
    $('entitlementActions').hidden = !(logged && total > 0);
    if (!logged) { list.append(node('p', '登录后显示剩余次数与到期时间。', 'help')); return; }
    if (!usable.length) {
      list.append(node('p', '当前没有可用权益。选一张卡开通后，回到实验室就能开始对话。', 'help'));
      return;
    }
    usable.forEach(item => {
      const row = node('div', undefined, 'entitlement-row');
      row.append(node('b', item.source === 'byok' ? '自设 API' : '内置 AI'), node('span', `剩余 ${item.remaining} 次`), node('span', `到期 ${dateTime(item.expiresAt)}`));
      list.append(row);
    });
  }

  // 付款确认后给一个明确的下一步，而不是只留一条灰色提示。
  function showSuccess(text) {
    $('successText').textContent = text || '现在可以回实验室创建实验、开始对话了。';
    $('successBlock').hidden = false;
    $('checkoutBlock').hidden = true;
    $('successBlock').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function sourceLabel(source) { return source === 'byok' ? '自设 API' : '内置 AI'; }
  function planMeta(plan) {
    if (plan.kind === 'voucher') return '1 次自由回应 · 有效期 1 年';
    if (plan.kind === 'addon') return plan.addon === 'summary' ? '绑定一份实验 · 不占对话次数' : '绑定一份实验 · 不占对话次数';
    const days = Math.round(plan.durationHours / 24);
    // 次数一律取服务端目录，别再写死：改价改额度时这里会自动跟上。
    return plan.kind === 'trial' ? `72 小时 · ${plan.maxCalls} 次对话 · 三种模式` : `${days} 天 · ${plan.maxCalls} 次对话`;
  }
  function planNote(plan) {
    if (plan.kind === 'voucher') return '星座撞一下里「自己说一句」用一次；每天前 3 句免费，用完后才会扣券。';
    if (plan.kind === 'addon') {
      return plan.addon === 'summary'
        ? '聊天结束后生成总结与建议：哪些表达有效、哪些可能被误解、下一步可以怎么做。'
        : '看这一轮对话的表达质量分与逐项依据。评的是表达，不是对方的好感。';
    }
    if (plan.kind === 'trial') return '建 1 份实验，可导入最多 3 个连续日历日的记录，三种模式都能用；实验从创建起 72 小时后失效。';
    return plan.source === 'byok' ? '含本站使用权益；模型费用由你向 DeepSeek 另行支付。' : '含平台模型调用额度，不用自备 Key。';
  }
  function canBuy(plan) {
    if (!state.user || !state.config?.paymentReady) return false;
    if (!Number.isInteger(plan.priceFen) || plan.priceFen <= 0) return false;
    if (plan.kind === 'addon') return !!state.sessionId;
    return plan.source !== 'platform' || !!state.config.platformReady;
  }
  // 未登录也允许点卡片：点了就弹登录框，比一个灰色按钮更容易理解。
  function clickable(plan) {
    if (!state.config?.paymentReady) return false;
    if (plan.source === 'platform' && !state.config.platformReady) return false;
    return true;
  }
  function buyLabel(plan) {
    if (!state.config?.paymentReady) return '付款暂未开放';
    if (!state.user) return '登录后开通';
    if (plan.kind === 'addon' && !state.sessionId) return '先选择一份实验';
    if (plan.source === 'platform' && !state.config.platformReady) return '平台通道待配置';
    return plan.kind === 'addon' ? '购买加购' : '去付款';
  }

  function providerLabel() { return state.config?.paymentLabel || '支付宝'; }

  function renderPlans() {
    const container = $('plans'); container.replaceChildren();
    if (!state.config) { container.append(node('p', '服务未连接，暂时无法开通。', 'help')); return; }
    const payLabel = state.config.paymentLabel || '支付宝';
    const methodLabel = providerLabel();
    if ($('payMethodLabel')) $('payMethodLabel').textContent = `${methodLabel}付款`;
    $('paymentState').textContent = !state.config.paymentReady
      ? '在线付款暂未开放：付款通道还没配置。可以直接用下方「兑换码开通」。'
      : state.config.paymentMode === 'sandbox'
        ? '沙箱测试环境：可以走完整流程，但不会真实收款。'
        : `${payLabel}付款：付款后由服务端向${payLabel}查单确认，再开通权益。也可以直接用兑换码开通。`;
    // 沙箱阶段：让来访者一眼知道「点卡片付不了真钱」，并把他们引到兑换码。
    const sandboxOnly = state.config.paymentMode === 'sandbox' || !state.config.paymentReady;
    if ($('payHint')) $('payHint').hidden = !sandboxOnly;
    if ($('redeemBadge')) $('redeemBadge').hidden = !sandboxOnly;
    const plans = Array.isArray(state.config.plans) ? state.config.plans : [];
    const groups = Array.isArray(state.config.planGroups) ? state.config.planGroups : [];
    groups.forEach(group => {
      const items = plans.filter(item => (item.group || 'platform') === group.id);
      if (!items.length) return;
      const section = node('section', undefined, 'plan-section');
      const heading = node('div', undefined, 'plan-section-head');
      heading.append(node('h3', group.label), group.note ? node('p', group.note, 'help') : node('span'));
      section.append(heading);
      // 只有真正绑定实验的加购才需要选实验；自由回应券跟账号走。
      if (group.id === 'addon' && items.some(item => item.kind === 'addon')) section.append(renderSessionPicker());
      const grid = node('div', undefined, 'price-grid');
      items.forEach(plan => grid.append(renderPlanCard(plan)));
      section.append(grid);
      container.append(section);
    });
    if (!plans.length) container.append(node('p', '价目表为空，请联系运营者。', 'help'));
    // 从营销页带着 ?plan= 进来时，把对应卡片标出来并滚到可见位置，但不自动下单。
    if (state.focusPlan) {
      const card = document.querySelector(`[data-buy="${state.focusPlan}"]`)?.closest('.price-item');
      if (card) { card.classList.add('focus'); card.scrollIntoView({ block: 'center' }); }
    }
  }

  function renderSessionPicker() {
    const wrap = node('div', undefined, 'session-picker center');
    const label = node('label', '加购绑定到哪一份实验');
    label.setAttribute('for', 'addonSession');
    const select = document.createElement('select');
    select.id = 'addonSession';
    const empty = node('option', state.sessions.length ? '请选择实验' : '还没有未到期的实验');
    empty.value = ''; select.append(empty);
    state.sessions.forEach(session => {
      const item = node('option', `${session.title || '未命名实验'} · 到期 ${dateTime(session.expiresAt)}`);
      item.value = session.id; select.append(item);
    });
    select.value = state.sessionId;
    select.addEventListener('change', () => { state.sessionId = select.value; renderPlans(); });
    wrap.append(label, select, node('p', '加购只对选中的这份实验生效，不占对话次数。也可以回到实验室，在左侧面板里直接加购。', 'help'));
    return wrap;
  }

  function renderPlanCard(plan) {
    const classes = ['price-item'];
    if (plan.id === 'ai_year' || plan.id === 'key_year') classes.push('featured');
    if (plan.kind === 'trial') classes.push('wide');
    const card = node('article', undefined, classes.join(' '));
    const top = node('div', undefined, 'pi-top');
    top.append(node('strong', plan.name.replace('内置 AI ', '').replace('自设 API ', '')), plan.originalFen ? node('span', '限时价', 'tag') : node('span', ''));
    const price = node('div', undefined, 'pi-price');
    if (plan.originalFen) price.append(node('s', money(plan.originalFen)));
    price.append(document.createTextNode(money(plan.priceFen)));
    card.append(top, price, node('p', planMeta(plan), 'pi-meta'), node('p', planNote(plan), 'help'));
    const button = node('button', buyLabel(plan), 'buy');
    button.type = 'button'; button.dataset.buy = plan.id; button.dataset.enabled = clickable(plan) ? '1' : '0';
    button.disabled = !clickable(plan) || state.busy;
    button.addEventListener('click', () => run(() => buy(plan)));
    card.append(button);
    return card;
  }

  async function buy(plan) {
    if (!state.user) { $('accountDialog').showModal(); throw new Error('请先登录，再回来开通。'); }
    if (!canBuy(plan)) throw new Error(plan.kind === 'addon' ? '请先在上方选择一份未到期的实验，再购买加购。' : '当前无法购买这张卡，请检查支付配置。');
    const scope = plan.kind === 'voucher'
      ? '用于「星座撞一下 · 自己说一句」，一次一句，有效期 1 年。'
      : plan.kind === 'addon'
      ? '只对选中的这份实验生效，不占对话次数。'
      : plan.kind === 'trial'
        ? '创建 1 份实验，72 小时后自动失效；记录仍按创建时间保留 72 小时。'
        : `${Math.round(plan.durationHours / 24)} 天有效，${plan.maxCalls} 次成功请求；每份实验的记录仍从创建起保留 72 小时。`;
    const confirmed = window.confirm(`${state.config.paymentMode === 'sandbox' ? '【沙箱测试，不是真实收款】\n' : ''}确认开通「${plan.name}」？\n金额 ${money(plan.priceFen)}。\n${scope}\n不自动续费。${plan.source === 'byok' ? '\n模型费用由你自行支付。' : ''}`);
    if (!confirmed) return;
    const data = await api('/orders', { method: 'POST', body: plan.kind === 'addon' ? { planId: plan.id, sessionId: state.sessionId } : { planId: plan.id } });
    if (!data.order?.id) throw new Error('服务没有返回有效订单，请到「我的订单」查看，不要重复下单。');
    if (data.order.amountFen !== plan.priceFen) throw new Error('服务器订单金额与页面金额不一致，已阻止付款。请刷新后核对。');
    let url;
    try { url = new URL(data.payPath, location.origin); } catch { throw new Error('订单已创建，但支付入口无效，请到「我的订单」查看。'); }
    const label = '支付宝';
    // 支付页必须是本站的中转页：它只对当前账号的待支付订单现场签出支付宝表单，
    // 外部地址一律拒绝，避免订单被带去别处。
    if (url.origin !== location.origin || url.pathname !== '/pay/checkout' || url.username || url.password) throw new Error('支付入口不是本站地址，已阻止跳转。');
    state.order = data.order;
    $('checkoutBlock').hidden = false;
    $('checkoutSummary').textContent = `订单 ${data.order.id} · ${plan.name} · 应付 ${money(data.order.amountFen)}${state.config.paymentMode === 'sandbox' ? '（沙箱测试）' : ''}`;
    $('checkoutLink').href = url.href;
    $('checkoutLink').textContent = `前往${label}付款`;
    $('checkoutState').textContent = `订单已创建。点击「前往${label}付款」在新标签页完成付款，然后回到本页等待自动核对。`;
    $('checkoutBlock').scrollIntoView({ behavior: 'smooth', block: 'start' });
    await loadOrders();
    startPoll();
    notice(`订单已创建。请点「前往${label}付款」在新标签页完成付款，然后回到本页等待自动核对。`);
  }

  function startPoll() {
    stopPoll();
    let rounds = 0;
    const trackId = state.order?.id || '';
    poller = setInterval(async () => {
      rounds += 1;
      if (rounds > 60 || !state.user) { stopPoll(); return; }
      try {
        await refreshMe(); await loadOrders();
        const target = trackId ? state.orders.find(order => order.id === trackId) : null;
        if (target?.status === 'paid') {
          stopPoll();
          notice('已确认到账，权益已开通。可以回到实验室开始或继续练习。');
          showSuccess(`已确认 ${money(target.amountFen)} 付款，权益已开通，可以在实验室里创建实验了。`);
          renderEntitlements();
          await loadOrders(true); // 强制重绘，把这张卡从「待支付」换成「已支付」
        }
      } catch { /* 网络抖动不打断，下一轮继续。 */ }
    }, 5000);
  }
  function stopPoll() { if (poller) { clearInterval(poller); poller = null; } }

  // 订单卡片的就地反馈：用户点「立即核对」时页面往往滚动在底部，
  // 顶部提示条看不见，所以结果必须写在按钮旁边，不能只丢给 notice()。
  const orderNotes = new Map();
  const ORDER_WINDOW_FALLBACK = 30 * 60000;
  // 有订单操作在跑时暂停列表重绘，避免轮询把用户正在点的卡片替换掉。
  let orderActionBusy = false;
  function orderDeadline(order) {
    const explicit = stamp(order.expiresAt);
    if (Number.isFinite(explicit)) return explicit;
    const created = stamp(order.createdAt);
    return Number.isFinite(created) ? created + ORDER_WINDOW_FALLBACK : NaN;
  }
  function clockText(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
  function paintCountdown(el) {
    const left = Number(el.dataset.countdown) - Date.now();
    el.textContent = left > 0 ? ` · 剩余 ${clockText(left)} 自动关闭` : ' · 已到付款时限，正在刷新…';
    // 到点自己拉一次列表：后端会把超时订单关掉，用户不用手动刷新才知道结果。
    if (left <= 0 && el.dataset.reload !== '1') {
      el.dataset.reload = '1';
      if (state.user) setTimeout(() => { loadOrders(true).catch(() => {}); }, 1500);
    }
  }
  let orderTicker = null;
  function startOrderTicker() {
    if (orderTicker) return;
    orderTicker = setInterval(() => { document.querySelectorAll('[data-countdown]').forEach(paintCountdown); }, 1000);
  }
  function orderStatusText(order) {
    if (order.status === 'paid') return `已支付，权益已开通（${dateTime(order.paidAt)}）`;
    if (order.status === 'expired') return '未开通 · 超过 30 分钟未付款，已自动关闭，没有扣款';
    if (order.status === 'cancelled') return '未开通 · 已取消，没有扣款';
    if (order.status === 'failed') return '未开通 · 下单失败，没有扣款';
    return '未开通 · 待支付';
  }

  async function loadOrders(force = false) {
    if (!state.user) return;
    const data = await api('/orders');
    state.orders = Array.isArray(data.orders) ? data.orders : [];
    state.paidCount = state.orders.filter(order => order.status === 'paid').length;
    // 用户正在核对或取消时不要重绘：5 秒一次的轮询会把卡片整个换掉，
    // 用户点的那个按钮连同结果提示一起消失，表现出来就是「点了没反应」。
    if (orderActionBusy && !force) return;
    const container = $('orders'); container.replaceChildren();
    if (!state.orders.length) { container.append(node('p', '暂无订单。', 'help')); return; }
    state.orders.forEach(order => container.append(orderCard(order)));
    startOrderTicker();
  }

  function orderCard(order) {
    const plan = (state.config?.plans || []).find(item => item.id === order.planId);
    const item = node('article', undefined, 'order-row');
    const head = node('div', undefined, 'order-head');
    head.append(node('strong', plan ? plan.name : order.planId), node('span', money(order.amountFen), 'order-amount'));
    item.append(head, node('p', `${order.id} · 下单 ${dateTime(order.createdAt)}`, 'help'));

    const line = node('p', undefined, order.status === 'paid' ? 'order-ok' : 'order-pending');
    line.append(document.createTextNode(orderStatusText(order)));
    if (order.status === 'pending') {
      const deadline = orderDeadline(order);
      const countdown = node('span', '', 'order-countdown');
      if (Number.isFinite(deadline)) { countdown.dataset.countdown = String(deadline); paintCountdown(countdown); }
      line.append(countdown);
    }
    item.append(line);

    // 只给「还能付钱」的订单留操作按钮；已关闭的订单不该再引导用户去付款。
    if (order.status !== 'pending') return item;

    const actions = node('div', undefined, 'order-actions');
    const check = node('button', '我已付款，立即核对');
    check.type = 'button'; check.dataset.order = order.id;
    const cancel = node('button', '取消订单', 'text-button');
    cancel.type = 'button'; cancel.dataset.cancel = order.id;
    const note = node('p', '', 'help order-note');
    const remembered = orderNotes.get(order.id);
    if (remembered) { note.textContent = remembered.text; note.className = `help order-note ${remembered.tone || ''}`; }

    check.addEventListener('click', async () => {
      if (check.disabled) return;
      orderActionBusy = true;
      check.disabled = true; cancel.disabled = true; check.textContent = '正在向支付宝核对…';
      note.textContent = '正在查询这笔订单，通常 1~3 秒。'; note.className = 'help order-note';
      try {
        const result = await api(`/orders/${encodeURIComponent(order.id)}/verify`, { method: 'POST', body: {} });
        const fresh = result.order || {};
        if (fresh.status === 'paid') {
          orderNotes.set(order.id, { text: `已确认收款 ${money(fresh.amountFen)}，权益已开通。`, tone: 'order-ok' });
          notice('支付宝已确认收款，权益已开通。');
          showSuccess(`已确认 ${money(fresh.amountFen)} 付款，权益已开通，可以在实验室里创建实验了。`);
        } else if (fresh.status === 'expired') {
          orderNotes.set(order.id, { text: verifyText(result.verify, fresh.status), tone: '' });
        } else {
          orderNotes.set(order.id, { text: `还没有查到付款成功：${verifyText(result.verify, fresh.status)}`, tone: '' });
        }
        orderActionBusy = false;
        await refreshMe(); renderPlans(); await loadOrders(true);
        return;
      } catch (failure) {
        note.textContent = `核对失败：${failure.message || '请稍后重试。'}`;
        note.className = 'help order-note';
      } finally {
        orderActionBusy = false;
        check.disabled = false; cancel.disabled = false; check.textContent = '我已付款，立即核对';
      }
    });

    cancel.addEventListener('click', async () => {
      if (cancel.disabled) return;
      if (!window.confirm('取消这笔订单？取消后这笔单不能再付款，需要重新下单。')) return;
      orderActionBusy = true;
      check.disabled = true; cancel.disabled = true; cancel.textContent = '取消中…';
      try {
        const result = await api(`/orders/${encodeURIComponent(order.id)}/cancel`, { method: 'POST', body: {} });
        const fresh = result.order || {};
        if (fresh.status === 'paid') {
          notice('这笔订单其实已经付款成功，不能取消，权益已开通。');
          showSuccess(`已确认 ${money(fresh.amountFen)} 付款，权益已开通。`);
        } else {
          orderNotes.delete(order.id);
          notice('订单已取消，没有扣款。');
        }
        orderActionBusy = false;
        await refreshMe(); renderPlans(); await loadOrders(true);
        return;
      } catch (failure) {
        note.textContent = `取消失败：${failure.message || '请稍后重试。'}`;
        note.className = 'help order-note';
      } finally {
        orderActionBusy = false;
        check.disabled = false; cancel.disabled = false; cancel.textContent = '取消订单';
      }
    });

    actions.append(check, cancel);
    item.append(actions, note);
    return item;
  }

  function verifyText(code, status) {
    if (status === 'paid') return '已完成';
    if (status === 'expired') return '这笔订单已超过 30 分钟付款时限，已自动关闭，没有扣款。需要的话重新下单。';
    if (status === 'cancelled') return '这笔订单已取消，没有扣款。';
    const map = {
      not_configured: '支付通道未配置，暂时无法自动核对。',
      no_response: '支付宝没有返回结果，请稍后再试。',
      query_failed: '查询支付宝失败，请稍后再试。',
      sign_error: '支付通道密钥配置有误（响应验签不通过），已阻止入账，请联系运营者。',
      order_mismatch: '支付宝返回的订单号与本地不一致，已拒绝入账。',
      amount_mismatch: '支付宝返回的金额与订单金额不一致，已拒绝入账。',
      trade_no_invalid: '支付宝返回的交易号格式异常，已拒绝入账。',
      trade_WAIT_BUYER_PAY: '支付宝显示「等待付款」，请先完成付款。',
      trade_TRADE_CLOSED: '这笔交易已关闭（超时或已取消），请重新下单。'
    };
    if (map[code]) return map[code];
    if (String(code || '').startsWith('gateway_ACQ.TRADE_NOT_EXIST')) return '支付宝查不到这笔交易，可能还没有真正付款。';
    if (String(code || '').startsWith('gateway_')) return `支付宝返回异常（${String(code).slice(8)}），请稍后再试。`;
    return '服务端尚未确认收款。付款结果以支付宝返回的订单状态为准。';
  }

  async function refreshMe() {
    const data = await api('/auth/me');
    if (!data.user) { state.csrf = data.csrfToken || ''; clearAccount(); return; }
    state.user = data.user; state.csrf = data.csrfToken || ''; state.entitlements = Array.isArray(data.entitlements) ? data.entitlements : [];
    if (Array.isArray(data.settled) && data.settled.length) notice(`已确认 ${data.settled.length} 笔付款，权益已开通。`);
    renderAccount(); renderEntitlements(); updateControls();
  }

  async function loadSessions() {
    if (!state.user) { state.sessions = []; return; }
    try {
      const data = await api('/sessions');
      state.sessions = (Array.isArray(data.sessions) ? data.sessions : []).filter(session => stamp(session.expiresAt) > Date.now());
    } catch { state.sessions = []; }
    if (state.sessionId && !state.sessions.some(session => session.id === state.sessionId)) {
      state.sessionId = '';
      notice('链接里指定的实验已到期或不存在，请重新选择要加购的实验。');
    }
  }

  async function connect() {
    try {
      const config = await api('/config');
      if (!Array.isArray(config.plans) || !Array.isArray(config.planGroups)) throw new Error('服务配置不完整，暂时不能开通。');
      state.config = config;
      await refreshMe();
      await loadSessions();
      if (!state.sessionId && state.sessions.length === 1 && state.pendingAddon) state.sessionId = state.sessions[0].id;
      renderPlans();
      if (state.user) { await loadOrders(); if (state.orders.some(order => order.status === 'pending')) startPoll(); }
    } catch (failure) {
      state.config = null;
      $('paymentState').textContent = '服务未连接。';
      renderPlans();
      throw failure;
    }
  }

  // —— 登录 ——
  function switchTab(which) {
    const isPassword = which !== 'workbuddy';
    $('tabPassword').setAttribute('aria-selected', String(isPassword));
    $('tabWorkbuddy').setAttribute('aria-selected', String(!isPassword));
    $('passwordPanel').hidden = !isPassword;
    $('workbuddyPanel').hidden = isPassword;
    if (!isPassword) clearLink();
  }

  async function startLink() {
    if (!state.csrf) { const anonymous = await api('/auth/me'); state.csrf = anonymous.csrfToken || ''; }
    const data = await api('/auth/link/start', { method: 'POST', body: {} });
    if (!data.code || !data.pollToken) throw new Error('没有拿到配对码，请稍后再试。');
    $('linkBox').hidden = false;
    $('linkCode').textContent = data.code;
    $('linkCommand').textContent = data.command || `登录恋爱实验室：${data.code}`;
    $('linkState').textContent = '等待 WorkBuddy 确认…（10 分钟内有效）';
    linkDeadline = stamp(data.expiresAt) || Date.now() + 600000;
    clearInterval(linkTimer);
    linkTimer = setInterval(async () => {
      if (Date.now() > linkDeadline) { clearInterval(linkTimer); $('linkState').textContent = '配对码已过期，请重新生成。'; return; }
      try {
        const result = await api('/auth/link/poll', { method: 'POST', body: { code: data.code, pollToken: data.pollToken } });
        if (result.done) {
          clearInterval(linkTimer);
          if (result.already) { $('linkState').textContent = '这个配对码已经被使用过，请重新生成。'; return; }
          clearLink(); $('accountDialog').close();
          await refreshMe(); await loadSessions(); renderPlans();
          if (state.user) { await loadOrders(); }
          notice('已用 WorkBuddy 账号登录。');
        }
      } catch { /* 轮询失败继续等下一轮。 */ }
    }, 2500);
  }
  function clearLink() { clearInterval(linkTimer); linkTimer = null; $('linkBox').hidden = true; $('linkCode').textContent = '------'; $('linkCommand').textContent = ''; $('linkState').textContent = '等待 WorkBuddy 确认…'; }

  // —— 绑定 ——
  try { const saved = localStorage.getItem('love-lab-theme'); if (saved === 'light' || saved === 'dark') $('theme').value = saved; } catch { /* 存储受限时用默认深色。 */ }
  function applyTheme() { document.documentElement.dataset.theme = $('theme').value === 'light' ? 'light' : 'dark'; }
  applyTheme();
  $('theme').addEventListener('change', () => { applyTheme(); try { localStorage.setItem('love-lab-theme', $('theme').value); } catch { /* 偏好不影响使用。 */ } });

  bindLabLinks();

  $('accountButton').addEventListener('click', () => { clearErrors(); renderAccount(); $('accountDialog').showModal(); });
  $('statusLogin').addEventListener('click', () => { clearErrors(); renderAccount(); $('accountDialog').showModal(); });
  $('statusLogout').addEventListener('click', () => run(async () => {
    try { await api('/auth/logout', { method: 'POST', body: {} }); } finally { clearAccount(); notice('已退出账户。'); }
  }));
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => $(button.dataset.close).close()));
  $('accountDialog').addEventListener('close', () => { $('password').value = ''; clearLink(); });
  ['tabPassword', 'tabWorkbuddy'].forEach(id => $(id).addEventListener('click', () => switchTab(id === 'tabWorkbuddy' ? 'workbuddy' : 'password')));
  $('startLink').addEventListener('click', () => run(startLink));
  $('cancelLink').addEventListener('click', () => { clearLink(); });
  $('copyCommand').addEventListener('click', () => run(async () => {
    const text = $('linkCommand').textContent;
    try { await navigator.clipboard.writeText(text); notice('指令已复制，把它发给 WorkBuddy 助手即可。'); }
    catch { throw new Error(`无法访问剪贴板，请手动复制：${text}`); }
  }));

  $('authForm').addEventListener('submit', event => {
    event.preventDefault();
    const action = event.submitter?.value === 'register' ? 'register' : 'login';
    run(async () => {
      if (!state.csrf) { const anonymous = await api('/auth/me'); state.csrf = anonymous.csrfToken || ''; }
      const data = await api(`/auth/${action}`, { method: 'POST', body: { username: $('username').value.trim(), password: $('password').value } });
      if (!data.user || !data.csrfToken) throw new Error('登录响应不完整，请重新登录。');
      state.user = data.user; state.csrf = data.csrfToken;
      $('accountDialog').close(); $('password').value = '';
      notice(action === 'register' ? '账户已创建并登录。暂不提供密码找回，请妥善保管密码。' : '已登录。');
      await refreshMe(); await loadSessions(); renderPlans(); await loadOrders();
    });
  });
  $('logout').addEventListener('click', () => run(async () => {
    try { await api('/auth/logout', { method: 'POST', body: {} }); } finally { clearAccount(); $('accountDialog').close(); notice('已退出账户。'); }
  }));

  $('redeemForm').addEventListener('submit', event => {
    event.preventDefault();
    run(async () => {
      if (!state.user) { $('accountDialog').showModal(); throw new Error('请先登录，再兑换。'); }
      const code = $('redeemCode').value.trim();
      if (!code) throw new Error('请先填写兑换码。');
      const data = await api('/redeem', { method: 'POST', body: { code } });
      $('redeemCode').value = '';
      const name = data.plan?.name || '权益';
      $('redeemState').textContent = `已开通「${name}」，共 ${data.plan?.maxCalls || 0} 次。`;
      await refreshMe(); await loadOrders(); renderPlans();
      if (typeof showSuccess === 'function') showSuccess(`兑换成功：「${name}」已生效，共 ${data.plan?.maxCalls || 0} 次。`);
      notice(`兑换成功：「${name}」已生效。`);
    });
  });

  $('refreshOrders').addEventListener('click', () => run(async () => { await refreshMe(); await loadOrders(); renderPlans(); notice('已刷新订单与权益。'); }));
  $('verifyNow').addEventListener('click', () => run(async () => {
    // 刷新过页面后 state.order 会丢，这里退回到列表里最新的待支付订单，
    // 不让「我已付款」点了没反应。
    const target = state.order || state.orders.find(order => order.status === 'pending');
    if (!target) { $('checkoutState').textContent = '没有待核对的订单。付款请先在上方选一张卡下单。'; return; }
    const button = $('verifyNow');
    const label = button.textContent;
    button.disabled = true; button.textContent = '正在向支付宝核对…';
    $('checkoutState').textContent = '正在查询这笔订单，通常 1~3 秒。';
    try {
      const result = await api(`/orders/${encodeURIComponent(target.id)}/verify`, { method: 'POST', body: {} });
      const fresh = result.order || {};
      if (fresh.status === 'paid') {
        notice('已确认收款，权益已开通。');
        $('checkoutState').textContent = `已确认收款 ${money(fresh.amountFen)}，权益已开通。`;
        showSuccess(`已确认 ${money(fresh.amountFen)} 付款，权益已开通。`);
      } else {
        $('checkoutState').textContent = `还没有查到付款成功：${verifyText(result.verify, fresh.status)}`;
      }
      await refreshMe(); await loadOrders(); renderPlans();
    } catch (failure) {
      $('checkoutState').textContent = `核对失败：${failure.message || '请稍后重试。'}`;
    } finally {
      button.disabled = false; button.textContent = label;
    }
  }));
  $('cancelCheckout').addEventListener('click', () => { $('checkoutBlock').hidden = true; stopPoll(); });

  window.addEventListener('pagehide', () => { stopPoll(); clearInterval(linkTimer); clearInterval(orderTicker); orderTicker = null; });

  const params = new URLSearchParams(location.search);
  state.sessionId = params.get('session') || '';
  state.pendingAddon = params.get('addon') || '';
  state.focusPlan = params.get('plan') || '';
  renderAccount(); renderPlans();
  run(connect);
})();
