/* Solvectra · página de simuladores: tema claro/oscuro, logo y pausa de animaciones fuera de pantalla. */
(function () {
  'use strict';
  const raiz = document.documentElement;
  const logo = document.getElementById('sim-logo-img');
  const ponLogo = () => {
    if (logo) logo.src = raiz.dataset.tema === 'oscuro' ? 'assets/solvectra-horizontal-oscuro.svg' : 'assets/solvectra-horizontal.svg';
  };
  ponLogo();
  const btn = document.getElementById('sim-tema');
  if (btn) btn.addEventListener('click', () => {
    const t = raiz.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
    raiz.classList.add('cambia-tema');
    raiz.dataset.tema = t;
    try { localStorage.setItem('solvectra-tema', t); } catch (e) { /* sin almacenamiento */ }
    ponLogo();
    window.dispatchEvent(new CustomEvent('solvectra:tema', { detail: t }));
    setTimeout(() => raiz.classList.remove('cambia-tema'), 400);
  });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('en-pausa', !e.isIntersecting)), { threshold: 0 });
    document.querySelectorAll('[data-anim]').forEach((a) => io.observe(a));
  }
})();
