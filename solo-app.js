/* Diaframe · mostra solo l'app, senza l'interfaccia di Claude intorno.
   Si inietta nella pagina claude.ai/artifact/… sia dall'app per computer sia da quella Android.
   Se la pagina non contiene l'app (accesso, errori) o Claude mostra una richiesta di
   permesso, la pagina resta visibile così com'è. */
(function () {
  if (window.__diaframeSoloApp) return;
  window.__diaframeSoloApp = true;
  var CSS = 'html.dfx,html.dfx body{overflow:hidden!important;background:#000!important}' +
    'html.dfx iframe[data-dfx]{position:fixed!important;inset:0!important;left:0!important;top:0!important;' +
    'width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;' +
    'z-index:2147483000!important;border:0!important;border-radius:0!important;margin:0!important;' +
    'transform:none!important;box-shadow:none!important;visibility:visible!important;opacity:1!important}' +
    'html.dfx .dfx-anc{transform:none!important;filter:none!important;contain:none!important;will-change:auto!important;' +
    'perspective:none!important;backdrop-filter:none!important}';
  function addStyle() {
    if (document.getElementById('dfx-style') || !document.head) return;
    var s = document.createElement('style');
    s.id = 'dfx-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  function dialogOpen() {
    var d = document.querySelectorAll('[role="dialog"],[role="alertdialog"]');
    for (var i = 0; i < d.length; i++) {
      var r = d[i].getBoundingClientRect();
      if (r.width > 40 && r.height > 40 && !d[i].closest('iframe')) return true;
    }
    return false;
  }
  function apply() {
    addStyle();
    var root = document.documentElement;
    if (!/^\/artifact\//.test(location.pathname)) { root.classList.remove('dfx'); return; }
    var best = null, area = 0, fr = document.querySelectorAll('iframe');
    for (var i = 0; i < fr.length; i++) {
      var f = fr[i];
      var w = f.offsetWidth || f.getBoundingClientRect().width, h = f.offsetHeight || f.getBoundingClientRect().height;
      if (f.hasAttribute('data-dfx')) { w = Math.max(w, 300); h = Math.max(h, 300); }
      if (w * h > area && w > 200 && h > 200) { best = f; area = w * h; }
    }
    if (!best || dialogOpen()) { root.classList.remove('dfx'); return; }
    for (var j = 0; j < fr.length; j++) if (fr[j] !== best) fr[j].removeAttribute('data-dfx');
    best.setAttribute('data-dfx', '1');
    var a = best.parentElement;
    while (a && a !== document.body) { a.classList.add('dfx-anc'); a = a.parentElement; }
    root.classList.add('dfx');
  }
  var t = null;
  function soon() { clearTimeout(t); t = setTimeout(apply, 120); }
  new MutationObserver(soon).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'style', 'role'] });
  window.addEventListener('resize', soon);
  setInterval(apply, 1500);
  apply();
})();
