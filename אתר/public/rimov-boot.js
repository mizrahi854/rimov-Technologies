/* Runs before the first paint. Where an entrance animation is about to play, the ready-made HTML stays covered for the
   moment until the app starts, so it is not seen twice. Removed by the app (src/main.tsx), and by itself after 4 seconds
   if the app never starts. Visitors who prefer reduced motion get the content at once. */
(function () {
  try {
    var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { calm = calm || !!JSON.parse(localStorage.getItem('rimov_a11y') || '{}').calm; } catch (e) { }
    if (calm || /^\/(privacy|accessibility|demo)(\/|$)/.test(location.pathname)) return;
    var h = document.documentElement, home = location.pathname === '/';
    if (home || /^\/(websites|ecommerce|work)\/?$/.test(location.pathname)) h.style.setProperty('--boot', '#fff');
    if (home) h.classList.add('rv-boot--top'); // the opening screen comes over everything, the navbar included
    h.classList.add('rv-boot');
    setTimeout(function () { h.classList.remove('rv-boot', 'rv-boot--top'); }, 4000);
  } catch (e) { }
})();
