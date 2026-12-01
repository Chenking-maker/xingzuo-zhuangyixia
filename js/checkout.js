// 收银台按 ?plan= 显示对应商品。CSP 只允许同源脚本，因此不能写成内联脚本。
(function(){
  'use strict';


  // 按 ?plan= 显示对应商品；未带参数时默认展示体验包
  var PLANS = {
  "ai_year": {
    "mark": "年",
    "name": "内置 AI 年卡",
    "price": 199,
    "chips": [
      "365 天有效",
      "10000 次对话",
      "三种模式通用",
      "不自动续费"
    ],
    "desc": "一年内可反复创建实验，AI 由平台通道提供，不用自备 Key。"
  },
  "ai_quarter": {
    "mark": "季",
    "name": "内置 AI 季卡",
    "price": 129,
    "chips": [
      "90 天有效",
      "3000 次对话",
      "三种模式通用",
      "不自动续费"
    ],
    "desc": "90 天内可反复创建实验，AI 由平台通道提供，不用自备 Key。"
  },
  "ai_month": {
    "mark": "月",
    "name": "内置 AI 月卡",
    "price": 59,
    "chips": [
      "30 天有效",
      "1200 次对话",
      "三种模式通用",
      "不自动续费"
    ],
    "desc": "30 天内可反复创建实验，AI 由平台通道提供，不用自备 Key。"
  },
  "ai_week": {
    "mark": "周",
    "name": "内置 AI 周卡",
    "price": 19,
    "chips": [
      "7 天有效",
      "300 次对话",
      "三种模式通用",
      "不自动续费"
    ],
    "desc": "7 天内可反复创建实验，AI 由平台通道提供，不用自备 Key。"
  },
  "key_year": {
    "mark": "年",
    "name": "自设 API 年卡",
    "price": 99,
    "chips": [
      "365 天有效",
      "10000 次对话",
      "需自备 DeepSeek Key",
      "不自动续费"
    ],
    "desc": "一年内可反复创建实验，模型费用走你自己的 DeepSeek 账户。"
  },
  "key_quarter": {
    "mark": "季",
    "name": "自设 API 季卡",
    "price": 49,
    "chips": [
      "90 天有效",
      "3000 次对话",
      "需自备 DeepSeek Key",
      "不自动续费"
    ],
    "desc": "90 天内可反复创建实验，模型费用走你自己的 DeepSeek 账户。"
  },
  "key_month": {
    "mark": "月",
    "name": "自设 API 月卡",
    "price": 19.9,
    "chips": [
      "30 天有效",
      "1200 次对话",
      "需自备 DeepSeek Key",
      "不自动续费"
    ],
    "desc": "30 天内可反复创建实验，模型费用走你自己的 DeepSeek 账户。"
  },
  "key_week": {
    "mark": "周",
    "name": "自设 API 周卡",
    "price": 9.9,
    "chips": [
      "7 天有效",
      "300 次对话",
      "需自备 DeepSeek Key",
      "不自动续费"
    ],
    "desc": "7 天内可反复创建实验，模型费用走你自己的 DeepSeek 账户。"
  },
  "trial72": {
    "mark": "72H",
    "name": "72 小时畅聊体验包",
    "price": 7.99,
    "chips": [
      "1 份实验",
      "最多 3 个连续日历日",
      "三种模式通用",
      "72 小时后失效"
    ],
    "desc": "建一份实验，可导入最多 3 个连续日历日的聊天记录，三种模式都能用。"
  },
  "addon_summary": {
    "mark": "复盘",
    "name": "关系复盘报告",
    "price": 5.99,
    "chips": [
      "单份实验",
      "总结 + 建议",
      "不占对话次数",
      "到期随实验删除"
    ],
    "desc": "聊天结束后生成复盘：哪些表达有效、哪些可能被误解、下一步怎么做。"
  },
  "addon_score": {
    "mark": "评分",
    "name": "本轮对话评分",
    "price": 2,
    "chips": [
      "单份实验",
      "表达质量分",
      "逐项依据",
      "不占对话次数"
    ],
    "desc": "看这一轮对话的表达质量分与逐项依据，评的是表达，不是对方的好感。"
  }
};
  var key = new URLSearchParams(location.search).get('plan') || 'trial72';
  var plan = PLANS[key] || PLANS.trial72;
  var yuan = plan.price.toFixed(2);
  var set = function(id, text){ var el = document.getElementById(id); if (el) el.textContent = text; };
  set('itemMark', plan.mark);
  set('itemName', plan.name);
  set('itemDesc', plan.desc);
  set('itemPrice', '¥' + plan.price);
  set('sumPrice', '¥' + yuan);
  set('payTotal', yuan);
  var payBtnText = document.getElementById('payBtn');
  if (payBtnText) payBtnText.textContent = '立即支付 ¥' + yuan;
  var chips = document.getElementById('itemChips');
  if (chips) { chips.textContent = ''; plan.chips.forEach(function(text){ var li = document.createElement('li'); li.textContent = text; chips.appendChild(li); }); }
  if (key.indexOf('addon_') === 0) {
    set('termPeriod', '加购内容绑定单份实验，实验到期后一并不可访问。');
    set('termRenew', '同一份实验的同一项加购不会重复扣费。');
  }

  function pad(n){ return n < 10 ? '0' + n : '' + n; }

  // 订单号与下单时间按当前时间生成，避免截图里出现一个明显过期的时间
  var now = new Date();
  var datePart = '' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate());
  var rand = String(Math.floor(Math.random() * 900000) + 100000);
  document.getElementById('orderNo').textContent = 'LL' + datePart + rand;
  document.getElementById('orderTime').textContent =
    now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) +
    ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes());

  var modal = document.getElementById('payModal');
  var payBtn = document.getElementById('payBtn');
  var closeBtn = document.getElementById('modalClose');
  var lastFocus = null;

  function openModal(){
    lastFocus = document.activeElement;
    modal.setAttribute('open', '');
    closeBtn.focus();
  }
  function closeModal(){
    modal.removeAttribute('open');
    if(lastFocus && lastFocus.focus) lastFocus.focus();
  }

  payBtn.addEventListener('click', openModal);
  closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', function(e){ if(e.target === modal) closeModal(); });
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && modal.hasAttribute('open')) closeModal();
  });
})();
