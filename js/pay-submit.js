// 支付中转页：把服务端签好的支付宝 POST 表单提交出去。
// 支付宝返回的 HTML 自带 <script>document.forms[0].submit()</script>，但本站 CSP 只允许同源脚本，
// 内联脚本会被拦掉，于是页面会停在"参数已提交但没跳转"的状态。这一段负责真正触发提交。
(function () {
  const form = document.querySelector(
    'form[action^="https://openapi.alipay.com/"], form[action^="https://openapi-sandbox.dl.alipaydev.com/"]'
  );
  const go = document.getElementById('go');
  if (!form) {
    if (go) go.hidden = true;
    return;
  }
  // 自动跳转失败时（浏览器拦截、网络抖动），用户还能手动点一次。
  if (go) go.addEventListener('click', () => form.submit());
  form.submit();
})();
