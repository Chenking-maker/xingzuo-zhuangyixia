/* ==========================================================
   星座撞一下 · 自己说一句
   每天前 3 句免费，之后按句扣券（¥2/句，券跟账号走）。
   结算仍交给 app.js 的 settle()，所以温度和结果口径与快捷动作一致。
   ========================================================== */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const dialog = $('askDialog');
  if (!dialog) return;

  const shareCode = new URLSearchParams(location.search).get('sharecode') || '';
  function withShare(path) {
    if (!shareCode) return path;
    try { const url = new URL(path, location.origin); url.searchParams.set('sharecode', shareCode); return `${url.pathname}${url.search}`; }
    catch { return path; }
  }

  const state = { csrf: '', user: null, freeLeft: null, voucherLeft: null, busy: false, checked: false };

  function showError(message) {
    const box = $('askError');
    box.textContent = message || '';
    box.hidden = !message;
  }

  async function api(path, { method = 'GET', body } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET' && state.csrf) headers['X-CSRF-Token'] = state.csrf;
    const response = await fetch(withShare(`/api/lab${path}`), {
      method, credentials: 'same-origin', cache: 'no-store', headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    let data = null;
    try { data = await response.json(); } catch { data = null; }
    if (!response.ok) {
      const failure = new Error(data?.error?.message || `请求失败（${response.status}）`);
      failure.code = data?.error?.code;
      failure.status = response.status;
      throw failure;
    }
    return data;
  }

  function setBusy(busy) {
    state.busy = busy;
    ['askLogin', 'askRegister', 'askSend'].forEach(id => { const el = $(id); if (el) el.disabled = busy; });
    $('askSend').textContent = busy ? '等 TA 回应…' : '发出去';
  }

  function renderAuth() {
    const logged = !!state.user;
    $('askLoginBox').hidden = logged;
    $('askFormBox').hidden = !logged;
    if (!logged) return;
    const free = state.freeLeft === null ? 3 : state.freeLeft;
    const vouchers = state.voucherLeft || 0;
    const box = $('askQuota');
    if (free > 0 || vouchers > 0) {
      box.textContent = free > 0
        ? `今天还剩 ${free} 句免费${vouchers ? `，另有 ${vouchers} 张券` : ''}`
        : `今天的免费句数用完了，还有 ${vouchers} 张券`;
      box.className = 'ask-quota';
      return;
    }
    box.className = 'ask-quota empty';
    box.innerHTML = '今天的 3 句免费用完了，<a class="ask-buy" href="' + withShare('plans.html?plan=collision_ask') + '">去开通中心买一句 ¥2 →</a>';
  }

  async function refreshIdentity() {
    const me = await api('/auth/me');
    state.csrf = me.csrfToken || '';
    state.user = me.user || null;
    if (!state.user) { state.freeLeft = null; state.voucherLeft = null; renderAuth(); return; }
    try {
      const status = await api('/collision/status');
      state.freeLeft = status.freeLeft;
      state.voucherLeft = status.voucherLeft;
      if (status.ready === false) showError('自由回应通道暂时不可用，先用上面的快捷动作继续。');
    } catch { /* 状态拿不到时不阻塞，提交时再报错。 */ }
    renderAuth();
  }

  function askSnapshot() {
    const bridge = window.CollisionBridge;
    return bridge && bridge.ready() ? bridge.snapshot() : null;
  }

  async function open() {
    showError('');
    const snapshot = askSnapshot();
    if (!snapshot) {
      showError('这一回合已经结算过了，点「继续」进入下一回合再自己说。');
      dialog.showModal();
      return;
    }
    dialog.showModal();
    if (!state.checked) {
      state.checked = true;
      try { await refreshIdentity(); }
      catch (error) { showError(error.message); }
    } else {
      renderAuth();
    }
    setTimeout(() => { if (state.user) $('askText').focus(); else $('askUser').focus(); }, 60);
  }

  async function auth(action) {
    if (state.busy) return;
    setBusy(true); showError('');
    try {
      if (!state.csrf) { const me = await api('/auth/me'); state.csrf = me.csrfToken || ''; }
      const data = await api(`/auth/${action}`, {
        method: 'POST',
        body: { username: $('askUser').value.trim(), password: $('askPass').value }
      });
      state.user = data.user;
      state.csrf = data.csrfToken || state.csrf;
      $('askPass').value = '';
      await refreshIdentity();
      if (!state.user) throw new Error('登录状态没有保存，请检查浏览器 Cookie 设置');
      $('askText').focus();
    } catch (error) {
      showError(error.status === 401 ? '用户名或密码不正确。没有账号就点「注册并登录」。' : error.message);
    } finally { setBusy(false); }
  }

  async function send() {
    if (state.busy) return;
    const snapshot = askSnapshot();
    if (!snapshot) { showError('这一回合已经结算过了，点「继续」进入下一回合。'); return; }
    const message = $('askText').value.trim();
    if (message.length < 1) { showError('先写一句你想说的话。'); $('askText').focus(); return; }
    setBusy(true); showError('');
    try {
      const data = await api('/collision/ask', {
        method: 'POST',
        body: { message, scene: snapshot.scene, star: snapshot.star, mbti: snapshot.mbti, att: snapshot.att, temp: snapshot.temp }
      });
      state.freeLeft = data.freeLeft;
      state.voucherLeft = data.voucherLeft;
      $('askText').value = '';
      $('askCount').textContent = '0 / 200';
      dialog.close();
      window.CollisionBridge.apply(data.delta, data.reply);
    } catch (error) {
      if (error.code === 'NEED_VOUCHER') {
        showError('今天的 3 句免费用完了。去开通中心买一句 ¥2，就能继续用自己说的话。');
        const link = document.createElement('a');
        link.className = 'ask-buy';
        link.href = withShare('plans.html?plan=collision_ask');
        link.textContent = '去开通中心买一句 →';
        $('askError').append(' ', link);
      } else if (error.status === 401) {
        state.user = null; state.checked = true; renderAuth();
        showError('登录已过期，请重新登录。');
      } else {
        showError(error.message);
      }
    } finally { setBusy(false); }
  }

  $('askOpen').addEventListener('click', () => { open().catch(error => showError(error.message)); });
  $('askClose').addEventListener('click', () => dialog.close());
  $('askLogin').addEventListener('click', () => auth('login'));
  $('askRegister').addEventListener('click', () => auth('register'));
  $('askSend').addEventListener('click', send);
  $('askText').addEventListener('input', () => { $('askCount').textContent = `${$('askText').value.length} / 200`; });
  $('askPass').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); auth('login'); } });
  $('askText').addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); send(); }
  });
  dialog.addEventListener('close', () => showError(''));
  $('askToCenter').href = withShare('plans.html');
})();
