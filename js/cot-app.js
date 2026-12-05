/* Solvectra · Cotizador 3D: estado, controles y resultados.
   Todo se calcula en el navegador (js/cot-calculo.js). El estado se recuerda en este navegador
   (localStorage) para que no pierdas tus ajustes al recargar; «Reiniciar» lo borra. */
(function () {
  'use strict';
  const D = window.SV_DATOS, K = window.SVCalc, CAT = D.catalogo, SUP = D.supuestos;
  const $ = (id) => document.getElementById(id);
  const nf = (d) => new Intl.NumberFormat('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d });
  const f0 = nf(0), f1 = nf(1), f2 = nf(2);
  const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
  const mxn2 = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fin = (v) => Number.isFinite(v);
  const CLAVE = 'solvectra-cot-v1';
  const ED = D.edificios;
  ED.casa.cuartos = D.cuartos; ED.casa.aparatos = D.aparatos; ED.casa.luces = ['focos'];
  const copiaAparatos = (t) => ED[t].aparatos.map((a) => Object.assign({}, a));

  /* ---------- Estado ---------- */
  function inicial() {
    return {
      edificio: 'aula',
      aparatos: copiaAparatos('aula'),
      hsp: SUP.hsp.v, pr: SUP.pr.v, lat: SUP.latitud.v, gamma: 0, beta: 20, dia: 79, hora: 11,
      N: null, Ns: null, inv: 1, bat: 1, dod: SUP.dod.v, auto: false, cargas: 2, tarifa: SUP.tarifa.v,
      paso: 'consumo', interior: false
    };
  }
  let S;
  try { S = Object.assign(inicial(), JSON.parse(localStorage.getItem(CLAVE) || 'null') || {}); } catch (e) { S = inicial(); }
  if (!ED[S.edificio]) S.edificio = 'casa';
  const mismos = (t, lst) => Array.isArray(lst) && lst.length === ED[t].aparatos.length && lst.every((a, i) => a && a.id === ED[t].aparatos[i].id);
  if (!mismos(S.edificio, S.aparatos)) S.aparatos = copiaAparatos(S.edificio);
  const guarda = () => { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch (e) { /* sin almacenamiento: no pasa nada */ } };

  /* ---------- Escena ---------- */
  const casa = window.Casa3D;
  let hay3D = true;
  try { casa.init($('escena'), S.edificio); } catch (e) { hay3D = false; $('cot-cargando').innerHTML = 'Tu navegador no pudo mostrar la casa en 3D. Los cálculos siguen funcionando.'; }
  let cap = hay3D ? casa.capacidad() : { total: 21, sur: 15, cochera: 6 };
  if (hay3D) setTimeout(() => $('cot-cargando').classList.add('listo'), 350);

  /* ---------- Tarjetas de equipo (catálogo) ---------- */
  function tarjetaEquipo(el, eq, filas) {
    const pend = '<span class="sello confirmar">Por confirmar</span>';
    const prov = eq.proveedor ? `${eq.proveedor} · <a href="${eq.enlace}" target="_blank" rel="noopener">ver producto</a>${eq.ficha && eq.ficha !== eq.enlace ? ` · <a href="${eq.ficha}" target="_blank" rel="noopener">ficha</a>` : ''}<small>Consultado el ${eq.fecha}</small>` : pend;
    const sello = eq.precio_fuente === 'proveedor' ? '<span class="sello oficial">Precio del proveedor</span>' : '<span class="sello excel-sello">Precio del Excel</span>';
    el.innerHTML = `
      <div class="ce-cab"><div><span class="ce-marca">${eq.marca}</span><b>${eq.modelo}</b></div>${sello}</div>
      <dl>${filas.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}
        <div><dt>Precio</dt><dd>${mxn2.format(eq.precio)}${eq.precio_nota ? `<small>${eq.precio_nota}</small>` : ''}</dd></div>
        <div><dt>Proveedor · enlace · fecha</dt><dd>${prov}</dd></div>
      </dl>
      ${eq.no_disponible && eq.no_disponible.length ? `<p class="ce-nd"><span class="sello nd">Dato no disponible</span> ${eq.no_disponible.join(' · ')}</p>` : ''}`;
  }
  const P = CAT.panel, B = CAT.bateria;
  /* Inversor según el sistema: con baterías el híbrido (tiene entrada de 48 V); sin baterías el de red */
  const invDe = (bat) => (bat > 0 ? CAT.inversor_hibrido : CAT.inversor);
  let I = invDe(S.bat), invPintado = null;
  const cuantosInv = (inv) => Math.min(3, Math.max(1, Math.ceil(S.aparatos.filter((a) => a.on).reduce((t, a) => t + a.n * a.W, 0) / 1000 / inv.potencia_kW - 1e-9)));
  function pintaInversor() {
    if (invPintado === I) return;
    invPintado = I;
    tarjetaEquipo($('eq-inversor'), I, [['Tipo', I.tipo], ['Potencia', `${I.potencia_kW} kW · ${I.salida}`], ['Ventana MPPT · máximo', `${I.mppt_min_V}–${I.mppt_max_V} V · ${I.vmax_V} V`],
      ['Entradas', `${I.n_mppt} MPPT${I.cadenas_por_mppt > 1 ? ` (${I.cadenas_por_mppt} cadenas c/u)` : ''} de ${I.imax_mppt_A} A (Isc ${I.isc_mppt_A} A)`],
      ['Baterías', I.acepta_bateria ? `${I.bat_min_V}–${I.bat_max_V} V · hasta ${I.ibat_A} A de carga y descarga` : 'No tiene entrada (inversor de red)']]);
  }
  tarjetaEquipo($('eq-panel'), P, [['Potencia', `${P.potencia_W} W`], ['Operación (Vmp · Imp)', `${P.vmp_V} V · ${P.imp_A} A`], ['Circuito abierto · corto (Voc · Isc)', `${P.voc_V} V · ${P.isc_A} A`], ['Medidas', P.medidas]]);
  tarjetaEquipo($('eq-bateria'), B, [['Energía', `${B.energia_kWh} kWh (ficha: ${B.energia_ficha_kWh} kWh)`], ['Voltaje · capacidad', `${B.tension_V} V · ${B.ah} Ah`], ['En paralelo', `hasta ${B.max_paralelo} baterías`], ['Vida útil', B.ciclos]]);
  tarjetaEquipo($('eq-auto'), CAT.cargador, [['Potencia', `${CAT.cargador.potencia_kW} kW`], ['Voltaje', `${CAT.cargador.tension_V} V`], ['Auto de referencia', `${CAT.auto.marca} ${CAT.auto.modelo} · ${CAT.auto.bateria_kWh} kWh`]]);

  /* ---------- Lista de aparatos ---------- */
  const lista = $('lista-aparatos');
  const ICO = {
    tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
    focos: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.9V16h5v-.2c0-.8.4-1.5 1-1.9A6 6 0 0 0 12 3Z"/>',
    vtecho: '<circle cx="12" cy="12" r="1.6"/><path d="M12 10.4C11 6 13 3 16 4c-1 3-2 5-4 6.4ZM13.6 12c4.4-1 7.4 1 6.4 4-3-1-5-2-6.4-4ZM10.6 12.8C8 16.5 5 17.5 4 15c2.5-1.5 4.5-2.5 6.6-2.2Z"/>',
    refri: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M6 10h12M9 6v2M9 13v3"/>',
    micro: '<rect x="3" y="6" width="18" height="12" rx="2"/><rect x="6" y="9" width="9" height="6" rx="1"/><path d="M18 9v.01M18 12v.01"/>',
    licua: '<path d="M8 3h8l-1 11H9Z"/><path d="M7 21h10l-1-5H8Z"/>',
    cafe: '<path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4Z"/><path d="M16 11h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3"/>',
    mini: '<rect x="3" y="5" width="18" height="8" rx="2"/><path d="M7 17c0 1.5 1 2 1 3M12 17c0 1.5 1 2 1 3M17 17c0 1.5 1 2 1 3M7 10h10"/>',
    compu: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    vpie: '<circle cx="12" cy="9" r="6"/><path d="M12 15v6M8 21h8"/><circle cx="12" cy="9" r="1"/>',
    lavadora: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="4"/><path d="M8 6h.01M11 6h2"/>',
    plancha: '<path d="M3 17h18l-2-6a4 4 0 0 0-4-3H8"/><path d="M8 8V5h6"/>',
    bomba: '<path d="M12 3s5 6 5 10a5 5 0 0 1-10 0c0-4 5-10 5-10Z"/>',
    lum: '<path d="M3 7h18l-2 4H5Z"/><path d="M8 15l-1 3M12 15v4M16 15l1 3"/>',
    proy: '<rect x="3" y="8" width="18" height="9" rx="2"/><circle cx="15" cy="12.5" r="2.5"/><path d="M7 12h3M12 5v3"/>',
    impr: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7Z"/>',
    exh: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M5 6h14M9 10v3M12 10v3M15 10v3M9 16v2M12 16v2M15 16v2"/>'
  };
  const ICO_CUARTO = {
    sala: '<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3"/><path d="M3 11a2 2 0 0 1 2 2v2h14v-2a2 2 0 0 1 4 0v5H1v-5a2 2 0 0 1 2-2ZM5 18v2M19 18v2"/>',
    cocina: '<path d="M6 3v8a2 2 0 0 0 4 0V3M8 3v18M17 3c-2 0-3 3-3 6s1 4 3 4v8"/>',
    recamara: '<path d="M3 18V7M21 18v-5a3 3 0 0 0-3-3h-8v8M3 14h18M3 18h18"/><circle cx="7" cy="11" r="2"/>',
    lavado: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="4"/>',
    salon1: '<rect x="3" y="4" width="18" height="11" rx="1"/><path d="M8 20l2-5M16 20l-2-5M7 8h6M7 11h9"/>',
    salon2: '<rect x="3" y="4" width="18" height="11" rx="1"/><path d="M8 20l2-5M16 20l-2-5M7 8h6M7 11h9"/>',
    lab: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    direccion: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    coop: '<path d="M3 9l2-5h14l2 5"/><path d="M4 9v11h16V9M3 9h18M9 20v-6h6v6"/>',
    trabajo: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    juntas: '<rect x="4" y="9" width="16" height="6" rx="1"/><path d="M7 5v4M12 5v4M17 5v4M7 15v4M12 15v4M17 15v4"/>',
    recepcion: '<path d="M3 13h18v7H3Z"/><circle cx="12" cy="7" r="3"/>',
    cocineta: '<path d="M6 3v8a2 2 0 0 0 4 0V3M8 3v18M17 3c-2 0-3 3-3 6s1 4 3 4v8"/>',
    venta: '<path d="M3 9l2-5h14l2 5"/><path d="M4 9v11h16V9M3 9h18M9 20v-6h6v6"/>',
    caja: '<rect x="3" y="10" width="18" height="10" rx="2"/><path d="M7 10V5h8v5M7 14h4M15 14h2"/>',
    clima: '<path d="M12 3v18M5 7l14 10M19 7 5 17"/>',
    salon: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3Z"/>',
    profesor: '<rect x="4" y="5" width="16" height="10" rx="1"/><path d="M2 19h20"/>',
    bodega: '<path d="M3 9l9-5 9 5v11H3Z"/><path d="M8 20v-6h8v6M8 17h8"/>'
  };
  const ICO_EDIF = {
    casa: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>',
    aula: '<rect x="3" y="4" width="18" height="11" rx="1"/><path d="M8 20l2-5M16 20l-2-5M7 8h6M7 11h9"/>',
    escuela: '<path d="M2 10l10-6 10 6-10 6Z"/><path d="M6 12v5c3 2 9 2 12 0v-5M22 10v6"/>',
    oficina: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M11 21v-3h2v3"/>',
    tienda: '<path d="M3 9l2-5h14l2 5"/><path d="M4 9v11h16V9M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 20v-6h6v6"/>'
  };
  const svg = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const cuartos = () => ED[S.edificio].cuartos;
  const pintaLista = () => { lista.innerHTML = cuartos().map((c) => `
    <div class="ca-cuarto" data-cuarto="${c.id}">
      <div class="ca-cab"><span class="ca-cab-ico">${svg(ICO_CUARTO[c.id] || '')}</span><h3>${c.nombre}</h3><output class="ca-sub">—</output></div>
      ${S.aparatos.map((a, i) => a.cuarto !== c.id ? '' : `
        <div class="ca-fila${a.on ? '' : ' off'}" data-i="${i}" data-id="${a.id}">
          <span class="ca-ico">${svg(ICO[a.ico || a.id] || ICO.focos)}</span>
          <div class="ca-info"><span class="ca-nom">${a.n > 1 ? `${a.nombre} <span class="ca-n">× ${a.n}</span>` : a.nombre}</span><output class="ca-e">—</output></div>
          <label class="ca-on"><input type="checkbox" ${a.on ? 'checked' : ''} aria-label="Encender ${a.nombre}"><span></span></label>
          <div class="ca-ajustes">
            <label class="ca-num"><input type="number" min="1" max="20000" step="1" value="${a.W}" data-k="W" aria-label="Potencia de ${a.nombre} en watts"><span>W</span></label>
            <span class="ca-x" aria-hidden="true">×</span>
            <label class="ca-num"><input type="number" min="0" max="24" step="0.25" value="${+a.h.toFixed(2)}" data-k="h" aria-label="Horas al día de ${a.nombre}"><span>h/día</span></label>
          </div>
        </div>`).join('')}
    </div>`).join(''); };
  pintaLista();
  lista.addEventListener('change', (e) => {
    const fila = e.target.closest('.ca-fila'); if (!fila) return;
    const a = S.aparatos[+fila.dataset.i];
    if (e.target.type === 'checkbox') { a.on = e.target.checked; fila.classList.toggle('off', !a.on); if (hay3D) casa.setAparato(a.id, a.on); }
    else {
      const v = parseFloat(e.target.value), k = e.target.dataset.k;
      const ok = fin(v) && v >= (k === 'W' ? 1 : 0) && v <= (k === 'W' ? 20000 : 24);
      e.target.toggleAttribute('aria-invalid', !ok);
      if (ok) a[k] = v; else e.target.value = k === 'W' ? a.W : +a.h.toFixed(2);
      e.target.removeAttribute('aria-invalid');
    }
    calcula();
  });
  if (hay3D) {
    S.aparatos.forEach((a) => casa.setAparato(a.id, a.on));
    casa.onAparato((id) => {
      if (id === 'inversor') return irA('inversor');
      if (id === 'baterias') return irA('baterias');
      if (id === 'auto') return irA('auto');
      const i = S.aparatos.findIndex((a) => a.id === id); if (i < 0) return;
      const a = S.aparatos[i]; a.on = !a.on; casa.setAparato(id, a.on);
      const fila = lista.querySelector(`.ca-fila[data-id="${id}"]`);
      if (fila) { fila.querySelector('input[type=checkbox]').checked = a.on; fila.classList.toggle('off', !a.on); fila.classList.remove('destello'); void fila.offsetWidth; fila.classList.add('destello'); if (S.paso === 'consumo') fila.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      $('cot-pista').classList.add('oculta');
      calcula();
    });
  }

  /* ---------- Tipo de edificio ---------- */
  const selEd = $('cot-edif');
  selEd.innerHTML = Object.keys(ED).map((t) => `<button type="button" class="ce-op" data-ed="${t}" aria-pressed="${t === S.edificio}"><span class="ce-ico">${svg(ICO_EDIF[t])}</span>${ED[t].nombre}</button>`).join('');
  function textosEdificio() {
    const e = ED[S.edificio];
    pon('t-consumo', `¿Cuánta energía usa ${e.tu}?`);
    pon('ch-tit', `Consumo de ${e.tu}`);
    pon('ayuda-consumo', `Enciende o apaga aparatos aquí o tocándolos en ${e.la}. Ajusta potencia y horas con lo que diga su etiqueta.`);
    pon('ayuda-sol', `Gira ${e.la} y cambia la inclinación del techo: verás cómo cambia la energía que reciben los paneles.`);
    const usados = [...new Set(S.aparatos.map((a) => a.f || 'cfe'))];
    $('fuente-consumo').innerHTML = e.horas === 'cfe'
      ? '<p><span class="sello oficial">Dato oficial</span> Potencias y horas iniciales: tabla de consumos de la CFE (reproducida por Conermex), consultada el 24 nov 2026.</p>'
      : `<p><span class="sello oficial">Dato oficial</span> Potencias: ${usados.map((k) => (k === 'cfe' ? 'tabla de consumos de la CFE (reproducida por Conermex), consultada el 24 nov 2026' : D.fuentes[k])).join('. ')}.</p><p><span class="sello confirmar">Por confirmar</span> Horas de uso y cantidades: supuesto típico de ${e.la}; cámbialas por las reales.</p>${e.nd ? `<p><span class="sello nd">Dato no disponible</span> ${e.nd}</p>` : ''}`;
    selEd.querySelectorAll('.ce-op').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ed === S.edificio)));
  }
  selEd.addEventListener('click', (ev) => {
    const b = ev.target.closest('.ce-op'); if (!b || b.dataset.ed === S.edificio) return;
    S.edificio = b.dataset.ed; S.aparatos = copiaAparatos(S.edificio); S.N = null; S.Ns = null;
    /* punto de partida congruente: con baterías en la casa (Excel) y en el aula (el aire sigue después de la puesta de sol),
       con inversor híbrido; escuela, oficina y tienda sin baterías, con inversor de red; inversores suficientes para la demanda */
    S.bat = S.edificio === 'casa' || S.edificio === 'aula' ? 1 : 0;
    S.inv = cuantosInv(invDe(S.bat));
    if (hay3D) { casa.setInversores(S.inv); casa.setBaterias(S.bat); casa.setEdificio(S.edificio); cap = casa.capacidad(); S.aparatos.forEach((a) => casa.setAparato(a.id, a.on)); }
    pintaLista(); textosEdificio(); $('cot-pista').classList.remove('oculta');
    calcula();
    if (hay3D) { setInterior(S.paso === 'consumo'); casa.vista(VISTA_PASO[S.paso] || 'general'); }
  });

  /* ---------- Pasos ---------- */
  document.querySelectorAll('.cot-sec').forEach((sec, i, todas) => {
    const h = sec.querySelector('h2'); if (!h) return;
    const e = document.createElement('span'); e.className = 'cot-eyebrow'; e.textContent = `Paso ${i + 1} de ${todas.length}`;
    sec.prepend(e);
  });
  const VISTA_PASO = { consumo: 'interior', sol: 'sol', paneles: 'techo', inversor: 'cochera', baterias: 'cochera', auto: 'auto', precio: 'general' };
  function irA(paso, sinVista) {
    S.paso = paso;
    const orden = [...document.querySelectorAll('.cot-paso')].map((b) => b.dataset.paso), iAct = orden.indexOf(paso);
    document.querySelectorAll('.cot-paso').forEach((b, k) => { const on = b.dataset.paso === paso; b.classList.toggle('activo', on); b.classList.toggle('antes', k < iAct); b.setAttribute('aria-current', on ? 'step' : 'false'); });
    document.querySelector('.cot-pasos').style.setProperty('--avance', String(iAct / (orden.length - 1)));
    document.querySelectorAll('.cot-sec').forEach((s) => s.classList.toggle('activa', s.dataset.sec === paso));
    const btn = document.querySelector(`.cot-paso[data-paso="${paso}"]`);
    if (btn && btn.scrollIntoView && innerWidth <= 900) btn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    if (hay3D && !sinVista) {
      setInterior(paso === 'consumo');
      casa.vista(VISTA_PASO[paso]);
    }
    $('cot-pista').classList.toggle('fuera-paso', paso !== 'consumo');
    if (paso === 'precio') grafica();
    guarda();
  }
  document.querySelector('.cot-pasos').addEventListener('click', (e) => { const b = e.target.closest('.cot-paso'); if (b) irA(b.dataset.paso); });

  function setInterior(on) {
    S.interior = on;
    $('b-interior').setAttribute('aria-pressed', String(on));
    $('b-interior').querySelector('span').textContent = on ? 'Ver techo' : 'Ver interior';
    if (hay3D) casa.setInterior(on);
  }
  $('b-interior').addEventListener('click', () => { setInterior(!S.interior); if (hay3D) casa.vista(S.interior ? 'interior' : 'techo'); });
  $('b-general').addEventListener('click', () => { setInterior(false); if (hay3D) casa.vista('general'); });

  /* ---------- Controles ---------- */
  const enlaza = (id, k, fn) => { const el = $(id); el.value = S[k]; el.addEventListener('input', () => { const v = parseFloat(el.value); if (fin(v)) { S[k] = v; if (fn) fn(v); calcula(); } }); };
  enlaza('i-hsp', 'hsp'); enlaza('i-pr', 'pr'); enlaza('i-dod', 'dod'); enlaza('i-tarifa', 'tarifa');
  enlaza('i-lat', 'lat', (v) => hay3D && casa.setSol({ lat: v }));
  enlaza('i-gamma', 'gamma', (v) => hay3D && casa.setOrientacion(v));
  enlaza('i-beta', 'beta', (v) => hay3D && casa.setInclinacion(v));
  enlaza('i-n', 'N', (v) => { S.Ns = null; if (hay3D) casa.setPaneles(v); });
  enlaza('i-cargas', 'cargas');
  enlaza('i-hora', 'hora', (v) => hay3D && casa.setSol({ hora: v }));
  $('i-auto').checked = S.auto;
  $('i-auto').addEventListener('change', (e) => { S.auto = e.target.checked; if (hay3D) casa.setAuto(S.auto); calcula(); });
  document.querySelectorAll('#chips-dia button').forEach((b) => b.addEventListener('click', () => { S.dia = +b.dataset.dia; if (hay3D) casa.setSol({ dia: S.dia }); calcula(); }));
  document.querySelectorAll('.cot-paso-num button').forEach((b) => b.addEventListener('click', () => {
    const c = b.dataset.c, d = +b.dataset.d;
    if (c === 'ns') S.Ns = Math.max(1, Math.min(Math.max(1, S.N), (S.Ns || 1) + d));
    if (c === 'inv') { S.inv = Math.max(1, Math.min(3, S.inv + d)); if (hay3D) casa.setInversores(S.inv); }
    if (c === 'bat') {
      const antes = S.bat;
      S.bat = Math.max(0, Math.min(3, S.bat + d)); if (hay3D) casa.setBaterias(S.bat);
      /* al pasar de sin baterías a con baterías (o al revés) cambia el inversor: se rehacen cantidad y cadenas */
      if (!antes !== !S.bat) { S.inv = cuantosInv(invDe(S.bat)); S.Ns = null; if (hay3D) casa.setInversores(S.inv); }
    }
    calcula();
  }));
  $('b-sug').addEventListener('click', () => { S.N = Math.min(cap.total, Math.max(1, ultimo.sug)); $('i-n').value = S.N; if (hay3D) casa.setPaneles(S.N); S.Ns = null; calcula(); });
  $('cot-reinicia').addEventListener('click', () => { try { localStorage.removeItem(CLAVE); } catch (e) { /* nada */ } location.reload(); });

  /* reproducir el día */
  let jugando = false, ultimoT = 0;
  $('b-play').addEventListener('click', () => {
    jugando = !jugando; $('b-play').setAttribute('aria-pressed', String(jugando)); $('b-play').setAttribute('aria-label', jugando ? 'Pausar' : 'Reproducir el día');
    if (jugando) { if (S.hora >= 19.4) S.hora = 5; ultimoT = performance.now(); requestAnimationFrame(avanza); }
  });
  function avanza(t) {
    if (!jugando) return;
    const dt = Math.min(0.05, (t - ultimoT) / 1000); ultimoT = t;
    S.hora += dt * 1.4; if (S.hora > 19.5) S.hora = 5;
    $('i-hora').value = S.hora; if (hay3D) casa.setSol({ hora: S.hora });
    horaYProduccion();
    requestAnimationFrame(avanza);
  }

  /* tema */
  $('cot-tema').addEventListener('click', () => {
    const t = document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
    document.documentElement.dataset.tema = t;
    try { localStorage.setItem('solvectra-tema', t); } catch (e) { /* nada */ }
    logoTema(); grafica();
  });
  const logoTema = () => { $('cot-logo-img').src = document.documentElement.dataset.tema === 'oscuro' ? 'assets/solvectra-horizontal-oscuro.svg' : 'assets/solvectra-horizontal.svg'; };
  logoTema();

  /* ---------- Cálculo y pintado ---------- */
  let ultimo = {};
  const pon = (id, t) => { const el = $(id); if (el) el.textContent = t; };
  const kwh = (v, d = 1) => (fin(v) ? `${f1.format(v)} kWh` : '—');

  function horaYProduccion() {
    const h = Math.floor(S.hora), m = Math.round((S.hora - h) * 60) % 60;
    pon('o-hora', `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    if (!hay3D) return;
    const es = casa.estadoSol();
    /* producción idealizada: 1000 W/m² en incidencia normal con cielo despejado (supuesto) */
    const kW = ((S.N || 0) * CAT.panel.potencia_W * S.pr * es.cos) / 1000;
    const kWinv = Math.min(kW, I.potencia_kW * S.inv);
    casa.setFlujo(kWinv);
    pon('h-prod', `${f1.format(kWinv)} kW`);
    pon('h-sol', es.alt > 0 ? `Sol a ${f0.format(es.alt * 180 / Math.PI)}° de altura` : 'Noche: sin producción');
  }

  function calcula() {
    I = invDe(S.bat); pintaInversor();
    const c = K.consumo(S.aparatos);
    const ev = K.auto(CAT.auto.bateria_kWh, CAT.cargador.potencia_kW, S.auto ? S.cargas : 0, S.tarifa);
    const eDia = c.kWh_dia + (S.auto ? ev.kWh_dia : 0);
    const F = K.factorGeometrico(S.lat, S.beta, S.gamma), hspEf = S.hsp * F;
    const pn = K.paneles(eDia, hspEf, S.pr, CAT.panel.potencia_W);
    if (hay3D) cap = casa.capacidad();
    if (S.N === null) { S.N = Math.min(cap.total, Math.max(1, pn.sugeridos)); if (hay3D) casa.setPaneles(S.N); }
    S.N = Math.min(cap.total, Math.max(1, S.N));
    if (!S.Ns) S.Ns = K.nsInicial(S.N, P, I, S.inv);
    S.Ns = Math.min(S.Ns, S.N);
    const ar = K.arreglo(S.N, S.Ns, P, I, S.inv);
    const bc = K.banco(S.bat, B);
    const gen = K.generacion(S.N, CAT.panel.potencia_W, hspEf, S.pr);
    const inv = K.inversor(S.N, CAT.panel.potencia_W, I.potencia_kW, S.inv, c.demanda_kW + (S.auto ? CAT.cargador.potencia_kW : 0));
    const bt = K.baterias(S.bat, CAT.bateria.energia_kWh, S.dod, eDia);
    const lineas = [
      { concepto: `Panel ${CAT.panel.marca} ${CAT.panel.potencia_W} W`, precio: CAT.panel.precio, q: S.N },
      { concepto: `Inversor ${I.marca} ${I.modelo}`, precio: I.precio, q: S.inv },
      { concepto: `Batería ${CAT.bateria.modelo} ${CAT.bateria.energia_kWh} kWh`, precio: CAT.bateria.precio, q: S.bat }
    ];
    if (S.auto) lineas.push({ concepto: `Cargador ${CAT.cargador.marca} ${CAT.cargador.potencia_kW} kW`, precio: CAT.cargador.precio, q: 1 });
    const pr = K.presupuesto(lineas, SUP.instalacion.v, SUP.iva.v);
    const rt = K.retorno(pr.total, gen, eDia, S.tarifa, SUP.vida.v);
    ultimo = { sug: pn.sugeridos, rt, pr };
    const kWhAnio = rt.cubierto_kWh_dia * 365;

    /* 1. consumo */
    S.aparatos.forEach((a, i) => { const o = lista.querySelector(`.ca-fila[data-i="${i}"] .ca-e`); if (o) o.textContent = a.on ? `${f2.format((a.n * a.W * a.h) / 1000)} kWh/día` : 'Apagado'; });
    cuartos().forEach((cu) => {
      const t = S.aparatos.filter((a) => a.on && a.cuarto === cu.id).reduce((s, a) => s + (a.n * a.W * a.h) / 1000, 0);
      const o = lista.querySelector(`.ca-cuarto[data-cuarto="${cu.id}"] .ca-sub`); if (o) o.textContent = `${f1.format(t)} kWh/día`;
    });
    pon('o-kdia', kwh(c.kWh_dia)); pon('o-kmes', `${f0.format(c.kWh_mes)} kWh`); pon('o-dem', `${f2.format(c.demanda_kW)} kW`);
    /* 2. sol */
    const g = S.gamma;
    pon('o-gamma', g === 0 ? 'Sur' : `${Math.abs(g)}° al ${g < 0 ? 'este' : 'oeste'}`);
    pon('o-beta', `${S.beta}°`);
    pon('o-fgeo', `× ${f2.format(F)}`); pon('o-hspef', `${f2.format(hspEf)} h`);
    document.querySelectorAll('#chips-dia button').forEach((b) => b.classList.toggle('activo', +b.dataset.dia === S.dia));
    /* 3. paneles */
    const inp = $('i-n'); inp.max = cap.total; if (+inp.value !== S.N) inp.value = S.N;
    pon('o-n', `${S.N}${S.edificio === 'casa' && S.N > cap.sur ? ` · ${S.N - cap.sur} en la cochera` : ''}`);
    pon('o-sug', pn.sugeridos > cap.total ? `Sugerido: ${pn.sugeridos} (caben ${cap.total})` : `Sugerido para tu consumo: ${pn.sugeridos}`);
    $('b-sug').disabled = S.N === Math.min(cap.total, pn.sugeridos);
    const cob = eDia > 0 ? (100 * gen) / eDia : 0;
    pon('o-cob', `${f0.format(Math.min(999, cob))} %`);
    $('o-cob-barra').style.transform = `scaleX(${Math.min(1, cob / 100).toFixed(3)})`;
    $('o-cob-barra').classList.toggle('llena', cob >= 100);
    pon('o-pinst', `${f2.format(inv.pInst_kW)} kW`); pon('o-gen', `${f1.format(gen)} kWh/día`);
    pon('o-ns', String(ar.Ns));
    $('o-arreglo').innerHTML = Array.from({ length: ar.Np }, (_, r) => {
      const enEsta = Math.min(ar.Ns, S.N - r * ar.Ns);
      return `<div class="ar-cadena"><span class="ar-k">Cadena ${r + 1}</span>${Array.from({ length: ar.Ns }, (_, k) => `<i class="${k < enEsta ? '' : 'falta'}"></i>`).join('')}<span class="ar-v">${f1.format(enEsta * P.vmp_V)} V</span></div>`;
    }).join('');
    const chk = (ok, txt, nivel) => `<li class="${ok ? 'ok' : nivel || 'mal'}">${txt}</li>`;
    pon('o-vcad', `${f1.format(ar.Vmp_cadena)} V`); pon('o-iarr', `${f2.format(ar.I_arreglo)} A`);
    $('chk-arreglo').innerHTML = [
      chk(ar.completo, ar.completo ? `${ar.Np} cadena${ar.Np > 1 ? 's' : ''} de ${ar.Ns}: todas iguales.` : `Las cadenas quedan desiguales (${S.N} no se divide entre ${ar.Ns}). Ajusta paneles o paneles por cadena.`, 'aviso'),
      chk(ar.okVmax, `Voltaje máximo de cadena (Voc): ${f1.format(ar.Voc_cadena)} V ${ar.okVmax ? '≤' : '>'} ${I.vmax_V} V del inversor.${ar.okVmax ? '' : ` Usa como máximo ${ar.nsMax} paneles por cadena.`}`),
      chk(ar.okMppt, `Voltaje de operación (Vmp): ${f1.format(ar.Vmp_cadena)} V ${ar.okMppt ? 'dentro de' : 'fuera de'} la ventana MPPT de ${I.mppt_min_V}–${I.mppt_max_V} V.`),
      chk(ar.okEntradas, ar.okEntradas ? `${ar.Np} cadena${ar.Np > 1 ? 's' : ''} para ${ar.entradas} entradas MPPT del inversor.` : `${ar.Np} cadenas y solo hay ${ar.entradas} entradas MPPT: pon más paneles por cadena o agrega un inversor.`),
      chk(ar.okImp, `Corriente por entrada MPPT: ${ar.porMppt > 1 ? `${ar.porMppt} cadenas × ${P.imp_A} A = ` : ''}${f2.format(ar.I_mppt)} A ${ar.okImp ? '≤' : 'frente a'} ${I.imax_mppt_A} A. ${ar.okImp ? '' : `A pleno sol el inversor aprovecha hasta ${I.imax_mppt_A} A (recorte de hasta ${f0.format(ar.recorteI * 100)} % en esas horas).`}`, 'aviso'),
      chk(ar.okIsc, `Corriente de cortocircuito por entrada: ${f2.format(ar.Isc_mppt)} A ${ar.okIsc ? '≤' : '>'} ${I.isc_mppt_A} A que soporta.`)
    ].join('');
    /* 4. inversor */
    pon('o-inv', String(S.inv)); pon('o-pinv', `${f0.format(inv.pInv_kW)} kW`); pon('o-cdca', f2.format(inv.cdca));
    const demTot = c.demanda_kW + (S.auto ? CAT.cargador.potencia_kW : 0);
    $('chk-inv').innerHTML = [
      chk(inv.cubreDemanda, inv.cubreDemanda ? `Cubre la demanda si todo se enciende a la vez (${f2.format(demTot)} kW).` : `No cubre la demanda simultánea de ${f2.format(demTot)} kW: agrega un inversor o reduce cargas al mismo tiempo.`),
      chk(inv.cdca <= 1, inv.cdca <= 1 ? `Los paneles (${f2.format(inv.pInst_kW)} kW) no superan la potencia del inversor.` : `Los paneles (${f2.format(inv.pInst_kW)} kW) superan al inversor: en las horas de más sol se recorta la potencia.`, 'aviso'),
      chk(ar.okVmax && ar.okMppt && ar.okEntradas && ar.okIsc, ar.okVmax && ar.okMppt && ar.okEntradas && ar.okIsc ? `Compatible con el arreglo: voltajes, entradas y corriente de cortocircuito dentro de la ficha.` : `Revisa el arreglo en el paso de paneles: algún límite de la ficha no se cumple.`),
      chk(ar.okImp, `Corriente por entrada: ${f2.format(ar.I_mppt)} A del arreglo frente a ${I.imax_mppt_A} A del inversor.`, 'aviso'),
      chk(true, S.bat ? `Con baterías: se usa el inversor híbrido ${I.marca} ${I.modelo}, que tiene entrada de baterías de ${I.bat_min_V}–${I.bat_max_V} V.` : `Sin baterías: basta un inversor de red. Si agregas baterías, el cotizador cambia al inversor híbrido.`)
    ].join('');
    /* 5. baterías */
    pon('o-bat', String(S.bat)); pon('o-butil', `${f1.format(bt.util_kWh)} kWh`);
    $('chk-bat').innerHTML = S.bat ? [
      chk(true, `Banco: ${bc.enParalelo ? `${bc.q} baterías en paralelo` : '1 batería'} · ${f1.format(bc.V)} V · ${f0.format(bc.Ah)} Ah · ${f0.format(bc.kWh)} kWh. En paralelo se conserva el voltaje y se suman los Ah.`),
      chk(bc.ok, bc.ok ? `${bc.q} de máximo ${B.max_paralelo} en paralelo que permite su BMS.` : `Son más de ${B.max_paralelo} en paralelo: la ficha no lo permite.`),
      chk(bc.V >= I.bat_min_V && bc.V <= I.bat_max_V, `Voltaje del banco: ${f1.format(bc.V)} V dentro del rango de ${I.bat_min_V}–${I.bat_max_V} V del inversor ${I.marca} ${I.modelo}.`),
      chk(false, `Comunicación entre inversor y BMS de la batería: por confirmar con SYSCOM (lo vende en kit con baterías Epcom de la misma línea RES).`, 'aviso')
    ].join('') : `<li class="nd">Sin baterías: el sistema entrega la energía solar directo a tus aparatos y a la red.</li>`;
    pon('o-bhoras', S.bat ? `${f1.format(bt.horas)} h` : 'Sin baterías');
    /* 6. auto */
    pon('o-cargas', String(S.cargas)); $('i-cargas').disabled = !S.auto;
    document.querySelector('[data-sec="auto"]').classList.toggle('sin-auto', !S.auto);
    pon('o-tcarga', `${f2.format(ev.t_h)} h`); pon('o-kauto', S.auto ? `${f1.format(ev.kWh_dia)} kWh` : '0 kWh'); pon('o-ccarga', mxn2.format(ev.costo_carga));
    /* 7. presupuesto */
    $('tabla-precio').innerHTML = `
      <thead><tr><th>Concepto</th><th>Cant.</th><th>Importe</th></tr></thead>
      <tbody>${lineas.map((l) => `<tr><td>${l.concepto}<small>${mxn2.format(l.precio)} c/u</small></td><td>${l.q}</td><td>${mxn.format(l.precio * l.q)}</td></tr>`).join('')}
        <tr class="sub"><td>Equipo</td><td></td><td>${mxn.format(pr.equipo)}</td></tr>
        <tr><td>Instalación y mano de obra (40 %)</td><td></td><td>${mxn.format(pr.inst)}</td></tr>
        <tr><td>IVA (16 %)</td><td></td><td>${mxn.format(pr.ivaMonto)}</td></tr></tbody>
      <tfoot><tr><td>Total</td><td></td><td>${mxn.format(pr.total)}</td></tr></tfoot>`;
    pon('o-ahorro', rt.ahorro_anual > 0 ? mxn.format(rt.ahorro_anual) : '—');
    pon('o-ahkwh', `${f0.format(kWhAnio)} kWh`);
    /* foto de los resultados para el reporte PDF: los mismos números que se ven en pantalla */
    const E = ED[S.edificio];
    ultimo.rep = {
      v: 1, fecha: new Date().toISOString(),
      edificio: { tipo: S.edificio, nombre: E.nombre, tu: E.tu, la: E.la, horas: E.horas, nd: E.nd || '' },
      cuartos: cuartos().map((cu) => ({ nombre: cu.nombre, aparatos: S.aparatos.filter((a) => a.cuarto === cu.id).map((a) => ({ nombre: a.nombre, n: a.n, W: a.W, h: a.h, on: a.on, f: a.f || 'cfe', kWh: a.on ? (a.n * a.W * a.h) / 1000 : 0 })) })),
      consumo: { kWh_dia: c.kWh_dia, kWh_mes: c.kWh_mes, demanda_kW: c.demanda_kW, eDia, demTot: c.demanda_kW + (S.auto ? CAT.cargador.potencia_kW : 0) },
      auto: S.auto ? { cargas: S.cargas, kWh_dia: ev.kWh_dia, t_h: ev.t_h, costo_carga: ev.costo_carga } : null,
      sol: { hsp: S.hsp, F, hspEf, beta: S.beta, gamma: S.gamma, lat: S.lat, pr: S.pr },
      paneles: { N: S.N, sugeridos: pn.sugeridos, pfv_kW: pn.pfv_kW, pInst_kW: inv.pInst_kW, gen, cob, cap: cap.total },
      arreglo: ar,
      inversor: { q: S.inv, pInv_kW: inv.pInv_kW, cdca: inv.cdca, cubreDemanda: inv.cubreDemanda },
      baterias: { q: S.bat, dod: S.dod, util_kWh: bt.util_kWh, horas: bt.horas, banco: bc },
      presupuesto: Object.assign({ lineas }, pr),
      retorno: { ahorro_anual: rt.ahorro_anual, anios: fin(rt.anios) ? rt.anios : null, cubierto: rt.cubierto_kWh_dia, kWhAnio, flujo: rt.flujo, tarifa: S.tarifa, vida: SUP.vida.v },
      supuestos: { instalacion: SUP.instalacion.v, iva: SUP.iva.v },
      catalogo: Object.assign({}, CAT, { inversor: I }), fuentes: D.fuentes
    };
    pon('o-retorno', fin(rt.anios) ? `${f1.format(rt.anios)} años` : '—');
    /* resumen y valores de los pasos */
    pon('r-consumo', `${f1.format(eDia)} kWh/día`); pon('r-paneles', `${S.N} · ${(inv.pInst_kW >= 10 ? f1 : f2).format(inv.pInst_kW)} kW`);
    pon('r-total', mxn.format(pr.total)); pon('r-retorno', fin(rt.anios) ? `${f1.format(rt.anios)} años` : '—');
    pon('pv-consumo', `${f1.format(eDia)} kWh/día`); pon('pv-sol', `${f1.format(hspEf)} h`); pon('pv-paneles', `${S.N} × ${CAT.panel.potencia_W} W`);
    pon('pv-inversor', `${S.inv} × ${I.potencia_kW} kW`); pon('pv-baterias', S.bat ? `${S.bat} × ${CAT.bateria.energia_kWh} kWh` : 'Sin baterías');
    pon('pv-auto', S.auto ? `${S.cargas}/semana` : 'No'); pon('pv-precio', mxn.format(pr.total));
    horaYProduccion();
    if (S.paso === 'precio') grafica();
    guarda();
  }

  /* ---------- Reporte PDF ---------- */
  $('b-pdf').addEventListener('click', () => {
    calcula();
    try { localStorage.setItem('solvectra-reporte', JSON.stringify(ultimo.rep)); } catch (e) { /* sin almacenamiento: el reporte avisará */ }
    const w = window.open('reporte.html', '_blank');
    if (!w) location.href = 'reporte.html';
  });

  /* ---------- Gráfica de retorno ---------- */
  let chart = null;
  function grafica() {
    if (!window.Chart || !ultimo.rt) return;
    const css = getComputedStyle(document.documentElement);
    const txt = css.getPropertyValue('--c-suave').trim() || '#5B6B85', lin = css.getPropertyValue('--c-linea').trim() || '#D3E3FA';
    const datos = ultimo.rt.flujo.map((v) => Math.round(v));
    const colores = datos.map((v) => (v < 0 ? 'rgba(47,128,237,.75)' : 'rgba(255,194,46,.9)'));
    if (chart) { chart.data.labels = datos.map((_, i) => i); chart.data.datasets[0].data = datos; chart.data.datasets[0].backgroundColor = colores; chart.options.scales.x.ticks.color = txt; chart.options.scales.y.ticks.color = txt; chart.options.scales.y.grid.color = lin; chart.update('none'); return; }
    chart = new Chart($('g-retorno'), {
      type: 'bar',
      data: { labels: datos.map((_, i) => i), datasets: [{ data: datos, backgroundColor: colores, borderRadius: 3 }] },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 500 },
        plugins: { legend: { display: false }, tooltip: { callbacks: { title: (it) => `Año ${it[0].label}`, label: (it) => `Acumulado: ${mxn.format(it.raw)}` } } },
        scales: {
          x: { title: { display: true, text: 'Año', color: txt }, ticks: { color: txt, maxTicksLimit: 9 }, grid: { display: false } },
          y: { ticks: { color: txt, callback: (v) => mxn.format(v) }, grid: { color: lin } }
        }
      }
    });
  }

  /* ---------- Arranque ---------- */
  if (hay3D) {
    casa.setOrientacion(S.gamma); casa.setInclinacion(S.beta); casa.setSol({ lat: S.lat, dia: S.dia, hora: S.hora });
    casa.setInversores(S.inv); casa.setBaterias(S.bat); casa.setAuto(S.auto);
    if (S.N) casa.setPaneles(S.N);
  }
  $('i-hora').value = S.hora;
  textosEdificio();
  calcula();
  irA(S.paso || 'consumo');
})();
