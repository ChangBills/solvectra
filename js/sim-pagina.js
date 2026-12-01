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

  /* Lectura en vivo (pantallas angostas): copia potencia, voltaje y corriente del simulador
     y aparece solo mientras los controles están a la vista y las lecturas originales no. */
  const barra = document.getElementById('sim-lectura');
  if (barra) {
    const copia = () => barra.querySelectorAll('[data-de]').forEach((b) => {
      const o = document.getElementById(b.dataset.de);
      if (o) b.innerHTML = o.innerHTML.replace(/<small>\s*/g, '<small>');
    });
    const mo = new MutationObserver(copia);
    ['o-p', 'o-v', 'o-i'].forEach((id) => { const o = document.getElementById(id); if (o) mo.observe(o, { childList: true, characterData: true, subtree: true }); });
    copia();
    if ('IntersectionObserver' in window) {
      const ctrl = document.getElementById('controles'), lect = document.querySelector('.sol-lecturas');
      let enCtrl = false, enLect = true;
      const pon = () => barra.classList.toggle('ver', enCtrl && !enLect);
      new IntersectionObserver((es) => { enCtrl = es[0].isIntersecting; pon(); }, { rootMargin: '-30% 0px -20% 0px' }).observe(ctrl);
      new IntersectionObserver((es) => { enLect = es[0].isIntersecting; pon(); }, { threshold: 0.15 }).observe(lect);
    }
  }
})();
