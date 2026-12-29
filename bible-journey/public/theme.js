// Applies the saved theme and text direction before the page is painted.
(function () {
  try {
    var d = document.documentElement, t = localStorage.getItem('bj-theme') || 'system', l = localStorage.getItem('bj-lang');
    if (t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)) d.classList.add('dark');
    if (l) { d.lang = l; d.dir = l === 'ar' ? 'rtl' : 'ltr'; }
  } catch (e) { /* storage unavailable */ }
})();
