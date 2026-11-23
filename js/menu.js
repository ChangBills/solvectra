/* Solvectra · Menú para celular y tableta (≤ 900 px).
   El botón de tres rayas abre una hoja con las secciones numeradas; se cierra al tocar
   un enlace, el mismo botón, fuera de la hoja o con Esc. Mientras está abierta, arrastrar sobre ella no mueve la página.
   También marca en ambos menús la sección que estás leyendo. */
(function () {
  'use strict';
  const btn = document.getElementById('menu-btn');
  const hoja = document.getElementById('menu-movil');
  if (!btn || !hoja) return;
  const html = document.documentElement;

  function abre() {
    hoja.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => hoja.classList.add('abierta')));
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', 'Cerrar menú');
    html.classList.add('menu-abierto');
  }
  function cierra(enfoca) {
    if (btn.getAttribute('aria-expanded') !== 'true') return;
    hoja.classList.remove('abierta');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Abrir menú');
    html.classList.remove('menu-abierto');
    setTimeout(() => { if (!hoja.classList.contains('abierta')) hoja.hidden = true; }, 320);
    if (enfoca) btn.focus();
  }
  btn.addEventListener('click', () => (btn.getAttribute('aria-expanded') === 'true' ? cierra() : abre()));
  hoja.addEventListener('click', (e) => { if (e.target.closest('a')) cierra(); });
  document.addEventListener('click', (e) => {
    if (btn.getAttribute('aria-expanded') === 'true' && !hoja.contains(e.target) && !btn.contains(e.target)) cierra();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cierra(true); });
  /* la hoja cubre la pantalla bajo la barra: si su contenido no necesita scroll, el gesto no pasa a la página */
  const frena = (e) => { if (hoja.scrollHeight <= hoja.clientHeight + 1) e.preventDefault(); };
  hoja.addEventListener('touchmove', frena, { passive: false });
  hoja.addEventListener('wheel', frena, { passive: false });
  matchMedia('(min-width: 901px)').addEventListener('change', (m) => { if (m.matches) cierra(); });

  /* ---------- Sección activa ---------- */
  if (!('IntersectionObserver' in window)) return;
  const enlaces = [...document.querySelectorAll('.menu a, .menu-movil a[href^="#"]:not(.menu-movil-cta)')];
  const ids = [...new Set(enlaces.map((a) => a.getAttribute('href').slice(1)))];
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      enlaces.forEach((a) => a.classList.toggle('activo', a.getAttribute('href') === '#' + e.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ids.forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
})();
