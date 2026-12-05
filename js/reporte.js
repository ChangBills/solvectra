/* Solvectra · Reporte técnico-comercial (PDF).
   Lee la «foto» de resultados que guarda el cotizador al presionar «Generar reporte PDF»
   (localStorage: solvectra-reporte) y arma la propuesta. No recalcula nada: los números
   son exactamente los del simulador. Se imprime o se guarda como PDF desde el navegador. */
(function () {
  'use strict';
  const ALUMNO = { nombre: 'Noel Isaac Chang Osuna', matricula: 'A01744124', grupo: '301', materia: 'TE1020 Análisis de Circuitos Eléctricos', escuela: 'Tecnológico de Monterrey' };
  const $ = (id) => document.getElementById(id);
  const raiz = $('reporte');
  const nf = (d) => new Intl.NumberFormat('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d });
  const f0 = nf(0), f1 = nf(1), f2 = nf(2);
  const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
  const mxn2 = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2 });
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let R = null;
  try { R = JSON.parse(localStorage.getItem('solvectra-reporte') || 'null'); } catch (e) { R = null; }
  if (!R || R.v !== 1) {
    raiz.innerHTML = `<section class="rp-vacio"><img src="assets/solvectra-horizontal.svg" alt="Solvectra" width="220" height="51">
      <h1>Primero arma tu sistema</h1>
      <p>El reporte se genera con los resultados del cotizador. Abre el cotizador, revisa los pasos y presiona <b>Generar reporte PDF</b> en el paso 7.</p>
      <a class="rp-boton" href="cotizador.html">Ir al cotizador</a></section>`;
    $('rp-imprimir').disabled = true;
    return;
  }

  const C = R.catalogo, P = C.panel, I = C.inversor, B = C.bateria, G = C.cargador;
  const ar = R.arreglo, pr = R.presupuesto, rt = R.retorno, cs = R.consumo, pn = R.paneles, bt = R.baterias, sol = R.sol;
  const fecha = new Date(R.fecha);
  const fechaTxt = fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  const folio = `SV-${fecha.getFullYear()}${String(fecha.getMonth() + 1).padStart(2, '0')}${String(fecha.getDate()).padStart(2, '0')}-${String(fecha.getHours()).padStart(2, '0')}${String(fecha.getMinutes()).padStart(2, '0')}`;
  const lugar = R.edificio.la, tuLugar = R.edificio.tu;
  const anios = rt.anios != null ? `${f1.format(rt.anios)} años` : 'No se recupera con estos datos';
  const cob = Math.min(999, pn.cob);
  const orient = sol.gamma === 0 ? 'al sur' : `${Math.abs(sol.gamma)}° al ${sol.gamma < 0 ? 'este' : 'oeste'} del sur`;
  const supuesto = R.edificio.horas !== 'cfe';
  document.title = `Propuesta ${folio} · ${R.edificio.nombre} · Solvectra`;

  const sello = (tipo, txt) => `<span class="sello ${tipo}">${txt}</span>`;
  const ok = (b, txt, nivel) => `<li class="${b ? 'ok' : nivel || 'mal'}">${txt}</li>`;
  const kpi = (k, v, nota) => `<div class="rp-kpi"><span>${k}</span><b>${v}</b>${nota ? `<small>${nota}</small>` : ''}</div>`;
  const enlace = (u) => (u ? `<a href="${esc(u)}">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/%20/g, ' '))}</a>` : '');

  /* ---------- Portada ---------- */
  /* símbolo «Amanecer en celdas»: celdas dentro de un círculo que van del azul al amarillo, como el logo */
  const simbolo = Array.from({ length: 121 }, (_, i) => {
    const c = i % 11, f = Math.floor(i / 11), t = (c + (10 - f)) / 20;
    const col = t > 0.78 ? '#FFC22E' : t > 0.62 ? '#F5A300' : t > 0.47 ? '#2F80ED' : t > 0.3 ? '#0F4DBC' : '#8EC5FF';
    return `<i style="background:${col}"></i>`;
  }).join('');
  const portada = `
  <section class="rp-portada">
    <div class="rp-p-simbolo" aria-hidden="true">${simbolo}</div>
    <header class="rp-p-cab">
      <img src="assets/solvectra-horizontal.svg" alt="Solvectra" width="236" height="55">
      <dl><div><dt>Folio</dt><dd>${folio}</dd></div><div><dt>Fecha</dt><dd>${fechaTxt}</dd></div></dl>
    </header>
    <div class="rp-p-centro">
      <p class="rp-p-tipo">Propuesta técnico-comercial</p>
      <h1>Sistema fotovoltaico para ${esc(lugar)}</h1>
      <p class="rp-p-sub">${pn.N} paneles solares de ${P.potencia_W} W (${f2.format(pn.pInst_kW)} kW) para cubrir el ${f0.format(cob)} % de la energía que se usa cada día.</p>
      <dl class="rp-p-cifras">
        <div><dt>Inversión total</dt><dd>${mxn.format(pr.total)}</dd><span>equipo, instalación e IVA</span></div>
        <div><dt>Ahorro por año</dt><dd>${rt.ahorro_anual > 0 ? mxn.format(rt.ahorro_anual) : '—'}</dd><span>${f0.format(rt.kWhAnio)} kWh que ya no se compran</span></div>
        <div><dt>Recuperación</dt><dd>${anios}</dd><span>retorno simple</span></div>
      </dl>
    </div>
    <footer class="rp-p-pie">
      <div class="rp-p-autor">
        <span>Elaborado por</span>
        <b>${ALUMNO.nombre}</b>
        <span>Matrícula ${ALUMNO.matricula} · Grupo ${ALUMNO.grupo}</span>
        <span>${ALUMNO.materia} · ${ALUMNO.escuela}</span>
      </div>
      <div class="rp-p-fecha"><span>Caso</span><b>${esc(R.edificio.nombre)}</b><span>${supuesto ? 'Caso de estudio' : 'Datos del cliente'}</span></div>
      <p class="rp-p-legal">Situación problema «De estudiante de ingeniería a consultor en energía solar», ambientada en Photon Labs S.A. de C.V., empresa simulada con fines académicos. Cotización preliminar: no es un proyecto ejecutivo autorizado para construcción.</p>
    </footer>
  </section>`;

  /* ---------- 1. Resumen ejecutivo ---------- */
  const resumen = `
  <section class="rp-sec rp-nueva">
    <p class="rp-num">1</p><h2>Resumen ejecutivo</h2>
    <p class="rp-lead">Proponemos instalar <b>${pn.N} paneles solares</b> en el techo de ${esc(lugar)}, conectados a ${R.inversor.q === 1 ? 'un inversor' : `${R.inversor.q} inversores`} de ${I.potencia_kW} kW. Juntos generarían alrededor de <b>${f1.format(pn.gen)} kWh al día</b>, frente a los ${f1.format(cs.eDia)} kWh que se usan hoy: el <b>${f0.format(cob)} %</b> del consumo.</p>
    <p>La inversión estimada, con equipo, instalación e IVA, es de <b>${mxn.format(pr.total)}</b>. Con una tarifa de ${mxn2.format(rt.tarifa)} por kWh, ${esc(lugar)} dejaría de comprar unos ${f0.format(rt.kWhAnio)} kWh al año, un ahorro de <b>${rt.ahorro_anual > 0 ? mxn.format(rt.ahorro_anual) : '—'}</b>, y la inversión se recuperaría en <b>${anios}</b>.</p>
    <div class="rp-kpis">
      ${kpi('Sistema', `${f2.format(pn.pInst_kW)} kW`, `${pn.N} × ${P.potencia_W} W`)}
      ${kpi('Inversión total', mxn.format(pr.total), 'equipo, instalación e IVA')}
      ${kpi('Ahorro por año', rt.ahorro_anual > 0 ? mxn.format(rt.ahorro_anual) : '—', `${f0.format(rt.kWhAnio)} kWh`)}
      ${kpi('Recuperación', anios, 'retorno simple')}
    </div>
    <div class="rp-dos">
      <div class="rp-caja">
        <h3>Qué incluye</h3>
        <ul class="rp-lista">
          <li>${pn.N} paneles ${esc(P.marca)} de ${P.potencia_W} W, en ${ar.Np} ${ar.Np === 1 ? 'cadena' : 'cadenas'} de ${ar.Ns} paneles.</li>
          <li>${R.inversor.q} inversor${R.inversor.q > 1 ? 'es' : ''} ${esc(I.marca)} ${esc(I.modelo)} de ${I.potencia_kW} kW.</li>
          ${bt.q ? `<li>${bt.q} batería${bt.q > 1 ? 's' : ''} ${esc(B.modelo)} de ${B.energia_kWh} kWh: ${f1.format(bt.horas)} h de respaldo con el consumo promedio.</li>` : '<li>Sin baterías: la energía solar se usa al momento y lo que sobre se entrega a la red.</li>'}
          ${R.auto ? `<li>Cargador ${esc(G.marca)} de ${G.potencia_kW} kW para un auto eléctrico.</li>` : ''}
          <li>Instalación y mano de obra (${f0.format(R.supuestos.instalacion * 100)} % del equipo).</li>
        </ul>
      </div>
      <div class="rp-caja rp-caja-aviso">
        <h3>Lo que conviene saber</h3>
        <ul class="rp-lista">
          <li>Es una estimación preliminar para decidir; antes de construir se necesita una visita técnica y un proyecto ejecutivo.</li>
          ${supuesto ? '<li>Las horas de uso y las cantidades de equipos son un caso de estudio típico: se cambian en el cotizador por las reales.</li>' : ''}
          ${bt.q && !I.acepta_bateria ? '<li>El inversor propuesto es de red y no admite baterías: para el respaldo se necesita un inversor híbrido (no incluido en el precio).</li>' : ''}
          <li>El ahorro supone una tarifa fija y no incluye cambios de precio de la luz ni el desgaste de los paneles.</li>
        </ul>
      </div>
    </div>
  </section>`;

  /* ---------- 2. Consumo ---------- */
  const espacios = R.cuartos.map((c) => ({ nombre: c.nombre, kWh: c.aparatos.reduce((s, a) => s + a.kWh, 0) }));
  if (R.auto) espacios.push({ nombre: 'Auto eléctrico', kWh: R.auto.kWh_dia });
  const filasCons = R.cuartos.map((c) => {
    const sub = c.aparatos.reduce((s, a) => s + a.kWh, 0);
    return `<tbody class="rp-grupo"><tr class="rp-g-cab"><th colspan="4">${esc(c.nombre)}</th><th>${f2.format(sub)}</th></tr>
      ${c.aparatos.map((a) => `<tr class="${a.on ? '' : 'apagado'}"><td>${esc(a.nombre)}${a.on ? '' : ' <em>(apagado)</em>'}</td><td>${a.n}</td><td>${f0.format(a.W)}</td><td>${f2.format(a.h)}</td><td>${a.on ? f2.format(a.kWh) : '—'}</td></tr>`).join('')}</tbody>`;
  }).join('');
  const fuentesUsadas = [...new Set(R.cuartos.flatMap((c) => c.aparatos.map((a) => a.f)))];
  const consumo = `
  <section class="rp-sec rp-nueva">
    <p class="rp-num">2</p><h2>Cuánta energía usa ${esc(lugar)}</h2>
    <p>Dos números describen el consumo. La <b>potencia</b> (kW) es cuánta electricidad piden los equipos en un momento: sirve para elegir el inversor. La <b>energía</b> (kWh) es lo que se acumula durante el día, potencia por horas: es lo que cobra la CFE y lo que deben producir los paneles.</p>
    <div class="rp-kpis rp-kpis-3">
      ${kpi('Energía por día', `${f1.format(cs.eDia)} kWh`, R.auto ? `incluye ${f1.format(R.auto.kWh_dia)} kWh del auto` : 'equipos encendidos')}
      ${kpi('Energía por mes', `${f0.format(cs.eDia * 30)} kWh`, '30 días')}
      ${kpi('Demanda máxima', `${f2.format(cs.demTot)} kW`, 'si todo se enciende a la vez')}
    </div>
    <figure class="rp-fig"><img id="g-espacios" alt="Gráfica de barras: energía diaria por espacio en kWh"><figcaption>Energía por día en cada espacio (kWh). Los espacios con más consumo son donde más rinde cualquier medida de ahorro.</figcaption></figure>
    <table class="rp-tabla rp-tabla-cons">
      <thead><tr><th>Equipo</th><th>Cant.</th><th>Potencia (W)</th><th>Horas/día</th><th>kWh/día</th></tr></thead>
      ${filasCons}
      ${R.auto ? `<tbody class="rp-grupo"><tr class="rp-g-cab"><th colspan="4">Auto eléctrico (${R.auto.cargas} cargas por semana)</th><th>${f2.format(R.auto.kWh_dia)}</th></tr></tbody>` : ''}
      <tfoot><tr><td colspan="4">Total por día</td><td>${f2.format(cs.eDia)}</td></tr></tfoot>
    </table>
    <p class="rp-nota">${sello('oficial', 'Dato oficial')} Potencias: ${fuentesUsadas.map((k) => (k === 'cfe' ? 'tabla de consumos de la CFE' : k === 'epson' ? 'ficha del proyector Epson PowerLite E20' : k === 'hp' ? 'ficha de la impresora HP LaserJet Pro M404dn' : k === 'imbera' ? 'ficha del refrigerador Imbera VR17' : k === 'tecnolite' ? 'ficha del tubo LED Tecnolite de 18 W' : k === 'tecnolite60' ? 'ficha del panel LED Tecnolite de 60 × 60 cm' : k === 'lgpaquete' ? 'folleto de la unidad paquete inverter LG de 36,000 BTU/h' : k === 'laptop' ? 'referencia típica de consumo de una laptop' : k)).join(', ')}.
    ${supuesto ? `${sello('confirmar', 'Por confirmar')} Horas de uso y cantidades: caso de estudio típico de ${esc(lugar)}.` : `${sello('oficial', 'Dato oficial')} Horas de uso iniciales de la misma tabla de la CFE.`} Energía = cantidad × potencia × horas.${R.edificio.nd ? ` ${sello('nd', 'Dato no disponible')} ${esc(R.edificio.nd)}` : ''}</p>
  </section>`;

  /* ---------- 3. Sistema recomendado ---------- */
  const okCompat = ar.okVmax && ar.okMppt && ar.okEntradas && ar.okIsc;
  const sistema = `
  <section class="rp-sec rp-nueva">
    <p class="rp-num">3</p><h2>El sistema que recomendamos</h2>
    <p>Los paneles convierten la luz del sol en corriente directa. El inversor la transforma en la corriente alterna de 220 V que usan los contactos y la entrega al tablero: lo que ${esc(lugar)} consume en ese momento sale del sol y lo que sobra se va a la red de la CFE. ${bt.q ? 'Las baterías guardan energía para usarla cuando no hay sol.' : ''}</p>
    <div class="rp-flujo" aria-hidden="true">
      <div><b>${pn.N} paneles</b><span>${f2.format(pn.pInst_kW)} kW · corriente directa</span></div><i></i>
      <div><b>${R.inversor.q} inversor${R.inversor.q > 1 ? 'es' : ''}</b><span>${f0.format(R.inversor.pInv_kW)} kW · 220 Vca</span></div><i></i>
      <div><b>Tablero y equipos</b><span>${f1.format(cs.eDia)} kWh/día</span></div><i></i>
      <div><b>Red de la CFE</b><span>recibe lo que sobra</span></div>
    </div>
    <div class="rp-dos rp-dos-fig">
      <table class="rp-tabla rp-tabla-sis">
        <tbody>
          <tr><th>Paneles</th><td>${pn.N} × ${P.potencia_W} W = ${f2.format(pn.pInst_kW)} kW${pn.N !== pn.sugeridos ? ` <small>(sugeridos para el consumo: ${pn.sugeridos})</small>` : ''}</td></tr>
          <tr><th>Orientación e inclinación</th><td>${orient}, ${sol.beta}° · factor × ${f2.format(sol.F)}</td></tr>
          <tr><th>Horas solares pico</th><td>${f2.format(sol.hsp)} h → ${f2.format(sol.hspEf)} h efectivas · PR ${f2.format(sol.pr)}</td></tr>
          <tr><th>Generación estimada</th><td>${f1.format(pn.gen)} kWh/día (${f0.format(cob)} % del consumo)</td></tr>
          <tr><th>Arreglo</th><td>${ar.Np} ${ar.Np === 1 ? 'cadena' : 'cadenas'} en paralelo de ${ar.Ns} paneles en serie${ar.completo ? '' : ' (cadenas desiguales)'}</td></tr>
          <tr><th>Voltaje por cadena</th><td>${f1.format(ar.Vmp_cadena)} V en operación · ${f1.format(ar.Voc_cadena)} V máximo (Voc)</td></tr>
          <tr><th>Corriente del arreglo</th><td>${f2.format(ar.I_arreglo)} A en operación (${ar.Np} × ${P.imp_A} A)</td></tr>
          <tr><th>Inversor</th><td>${R.inversor.q} × ${I.potencia_kW} kW · relación CD/CA ${f2.format(R.inversor.cdca)}</td></tr>
          <tr><th>Baterías</th><td>${bt.q ? `${bt.banco.enParalelo ? `${bt.q} en paralelo` : '1 batería'} · ${f1.format(bt.banco.V)} V · ${f0.format(bt.banco.Ah)} Ah · ${f1.format(bt.util_kWh)} kWh útiles · ${f1.format(bt.horas)} h de respaldo` : 'No incluidas'}</td></tr>
        </tbody>
      </table>
      <figure class="rp-fig rp-fig-chica"><img id="g-balance" alt="Gráfica de barras: consumo diario frente a generación solar diaria"><figcaption>Energía por día: lo que se usa frente a lo que producirían los paneles.</figcaption></figure>
    </div>
    <h3>Verificación eléctrica con las fichas técnicas</h3>
    <ul class="rp-checks">
      ${ok(ar.okVmax, `Voltaje máximo de cada cadena: ${f1.format(ar.Voc_cadena)} V (${ar.Ns} × ${P.voc_V} V) ${ar.okVmax ? '≤' : '>'} ${I.vmax_V} V que admite el inversor.`)}
      ${ok(ar.okMppt, `Voltaje de operación: ${f1.format(ar.Vmp_cadena)} V (${ar.Ns} × ${P.vmp_V} V), ${ar.okMppt ? 'dentro de' : 'fuera de'} la ventana MPPT de ${I.mppt_min_V}–${I.mppt_max_V} V.`)}
      ${ok(ar.okEntradas, `${ar.Np} ${ar.Np === 1 ? 'cadena' : 'cadenas'} para ${ar.entradas} entradas MPPT (${I.n_mppt} MPPT${I.cadenas_por_mppt > 1 ? ` con hasta ${I.cadenas_por_mppt} cadenas cada uno` : ', una cadena por entrada'}).`)}
      ${ok(ar.okIsc, `Corriente de cortocircuito por entrada: ${(ar.porMppt || 1) > 1 ? `${ar.porMppt} × ${P.isc_A} A = ` : ''}${f2.format(ar.Isc_mppt || P.isc_A)} A ${ar.okIsc ? '≤' : '>'} ${I.isc_mppt_A} A que soporta el inversor.`)}
      ${ok(ar.okImp, `Corriente de operación por entrada: ${(ar.porMppt || 1) > 1 ? `${ar.porMppt} × ${P.imp_A} A = ` : ''}${f2.format(ar.I_mppt || P.imp_A)} A ${ar.okImp ? '≤' : 'frente a'} ${I.imax_mppt_A} A que aprovecha el inversor.${ar.okImp ? '' : ` A pleno sol se recorta hasta ${f0.format(ar.recorteI * 100)} % de la corriente en esas horas; es un recorte pequeño y no daña el equipo.`}`, 'aviso')}
      ${ok(R.inversor.cubreDemanda, `Potencia: ${f0.format(R.inversor.pInv_kW)} kW de inversor ${R.inversor.cubreDemanda ? '≥' : '<'} ${f2.format(cs.demTot)} kW de demanda máxima.`)}
      ${ok(R.inversor.cdca <= 1, `Relación CD/CA de ${f2.format(R.inversor.cdca)}: ${R.inversor.cdca <= 1 ? 'los paneles no superan al inversor.' : 'los paneles superan al inversor y en las horas de más sol se recorta potencia.'}`, 'aviso')}
      ${bt.q && I.acepta_bateria ? ok(bt.banco.V >= I.bat_min_V && bt.banco.V <= I.bat_max_V, `Baterías: banco de ${f1.format(bt.banco.V)} V dentro del rango de ${I.bat_min_V}–${I.bat_max_V} V de la entrada de baterías del inversor híbrido ${esc(I.marca)} ${esc(I.modelo)}.`) : ''}
      ${bt.q && I.acepta_bateria ? ok(false, 'Comunicación entre el inversor y el BMS de la batería: por confirmar con el distribuidor (SYSCOM vende este inversor en kit con baterías Epcom de la misma línea RES).', 'aviso') : ''}
      ${bt.q && !I.acepta_bateria ? ok(I.acepta_bateria, `Baterías: el ${esc(I.marca)} ${esc(I.modelo)} es de interconexión a red y su ficha no tiene entrada de baterías. El banco de ${f1.format(bt.banco.V)} V necesita un inversor híbrido o un cargador de baterías.`, 'aviso') : ''}
      ${bt.q ? ok(bt.banco.ok, `Banco de baterías: ${bt.q} de máximo ${B.max_paralelo} en paralelo que permite su BMS.`) : ''}
    </ul>
    <p class="rp-nota">${okCompat ? 'El arreglo cumple los límites de voltaje y corriente de la ficha del inversor.' : 'Hay límites de la ficha que no se cumplen: el arreglo debe ajustarse en el cotizador.'} El voltaje en circuito abierto sube con el frío; como la ficha del panel disponible no trae su coeficiente de temperatura, conviene conservar margen bajo los ${I.vmax_V} V.</p>
  </section>`;

  /* ---------- 4. Componentes ---------- */
  const ficha = (titulo, eq, filas) => `
    <article class="rp-comp">
      <header><span>${titulo}</span><b>${esc(eq.marca)} ${esc(eq.modelo)}</b><small>${esc(eq.tipo || '')}</small></header>
      <dl>${filas.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <dl class="rp-comp-com">
        <div><dt>Precio unitario</dt><dd>${mxn2.format(eq.precio)} ${eq.precio_fuente === 'proveedor' ? sello('oficial', 'Proveedor') : sello('excel', 'Excel del proyecto')}${eq.precio_nota ? `<small>${esc(eq.precio_nota)}</small>` : ''}</dd></div>
        <div><dt>Proveedor</dt><dd>${eq.proveedor ? `${esc(eq.proveedor)} · consultado el ${esc(eq.fecha)}<small>${enlace(eq.enlace)}</small>` : sello('confirmar', 'Por confirmar')}</dd></div>
        ${eq.ficha ? `<div><dt>Ficha técnica</dt><dd><small>${enlace(eq.ficha)}</small></dd></div>` : ''}
      </dl>
      ${eq.no_disponible && eq.no_disponible.length ? `<p class="rp-nd">${sello('nd', 'Dato no disponible')} ${eq.no_disponible.map(esc).join(' · ')}</p>` : ''}
    </article>`;
  const componentes = `
  <section class="rp-sec rp-sigue">
    <p class="rp-num">4</p><h2>Componentes y especificaciones</h2>
    <p>Todos los equipos son modelos comerciales que se venden hoy en México. Las especificaciones vienen de la ficha técnica del fabricante o del distribuidor; cada precio indica de dónde salió.</p>
    <div class="rp-comps">
      ${ficha('Panel solar', P, [['Potencia', `${P.potencia_W} W`], ['Operación (Vmp · Imp)', `${P.vmp_V} V · ${P.imp_A} A`], ['Circuito abierto · cortocircuito', `${P.voc_V} V · ${P.isc_A} A`], ['Medidas · peso', `${P.medidas} · ${P.peso_kg} kg`], ['Garantía', P.garantia]])}
      ${ficha('Inversor', I, [['Potencia de salida', `${I.potencia_kW} kW · ${I.salida}`], ['Voltaje máximo de entrada', `${I.vmax_V} V`], ['Ventana MPPT', `${I.mppt_min_V}–${I.mppt_max_V} V (arranque ${I.arranque_V} V)`], ['Entradas', `${I.n_mppt} MPPT${I.cadenas_por_mppt > 1 ? ` · ${I.cadenas_por_mppt} cadenas c/u` : ''} · ${I.imax_mppt_A} A (cortocircuito ${I.isc_mppt_A} A)`], ['Baterías', I.acepta_bateria ? `${I.bat_min_V}–${I.bat_max_V} V · ${I.ibat_A} A de carga y descarga` : 'Sin entrada de baterías (inversor de red)'], ['Eficiencia máxima', `${f1.format(I.eficiencia)} %`]])}
      ${bt.q ? ficha('Batería', B, [['Energía', `${B.energia_kWh} kWh (ficha: ${B.energia_ficha_kWh} kWh)`], ['Voltaje · capacidad', `${B.tension_V} V · ${B.ah} Ah`], ['Conexión', `hasta ${B.max_paralelo} en paralelo`], ['Vida útil', B.ciclos], ['Garantía', B.garantia]]) : ''}
      ${R.auto ? ficha('Cargador de auto', G, [['Potencia', `${G.potencia_kW} kW`], ['Voltaje', `${G.tension_V} V`], ['Auto de referencia', `${esc(C.auto.marca)} ${esc(C.auto.modelo)} · ${C.auto.bateria_kWh} kWh`]]) : ''}
    </div>
  </section>`;

  /* ---------- 5. Presupuesto, ahorro y retorno ---------- */
  const presupuesto = `
  <section class="rp-sec rp-sigue">
    <p class="rp-num">5</p><h2>Presupuesto</h2>
    <table class="rp-tabla rp-tabla-pre">
      <thead><tr><th>Concepto</th><th>Cant.</th><th>Precio unitario</th><th>Importe</th></tr></thead>
      <tbody>${pr.lineas.map((l) => `<tr><td>${esc(l.concepto)}</td><td>${l.q}</td><td>${mxn2.format(l.precio)}</td><td>${mxn2.format(l.precio * l.q)}</td></tr>`).join('')}</tbody>
      <tbody class="rp-subt">
        <tr><td colspan="3">Equipo</td><td>${mxn2.format(pr.equipo)}</td></tr>
        <tr><td colspan="3">Instalación y mano de obra (${f0.format(R.supuestos.instalacion * 100)} % del equipo)</td><td>${mxn2.format(pr.inst)}</td></tr>
        <tr><td colspan="3">Subtotal</td><td>${mxn2.format(pr.sub)}</td></tr>
        <tr><td colspan="3">IVA (${f0.format(R.supuestos.iva * 100)} %)</td><td>${mxn2.format(pr.ivaMonto)}</td></tr>
      </tbody>
      <tfoot><tr><td colspan="3">Total</td><td>${mxn2.format(pr.total)}</td></tr></tfoot>
    </table>
    <p class="rp-nota">Precios en pesos mexicanos antes de IVA; el IVA se suma al final. ${bt.q && !I.acepta_bateria ? 'No incluye el inversor híbrido que necesitarían las baterías.' : ''} No incluye estructura de montaje, cableado ni trámites de interconexión por separado: se consideran dentro del ${f0.format(R.supuestos.instalacion * 100)} % de instalación.</p>

    <p class="rp-num rp-num-sig">6</p><h2>Ahorro y recuperación de la inversión</h2>
    <div class="rp-kpis rp-kpis-3">
      ${kpi('Energía que se deja de comprar', `${f0.format(rt.kWhAnio)} kWh/año`, `${f1.format(rt.cubierto)} kWh por día`)}
      ${kpi('Ahorro económico', rt.ahorro_anual > 0 ? `${mxn.format(rt.ahorro_anual)}/año` : '—', `con ${mxn2.format(rt.tarifa)} por kWh`)}
      ${kpi('Recuperación', anios, 'inversión ÷ ahorro anual')}
    </div>
    <figure class="rp-fig"><img id="g-flujo" alt="Gráfica de barras: dinero acumulado año con año; negativo mientras se paga la inversión y positivo después"><figcaption>Dinero acumulado en ${rt.vida} años. Las barras azules son la parte de la inversión que falta pagar con el ahorro; las amarillas, el ahorro neto una vez recuperada.</figcaption></figure>
    <p>Solo se cuenta como ahorro la energía solar que ${esc(lugar)} usa directamente (hasta ${f1.format(cs.eDia)} kWh al día); los excedentes que se entregan a la red no se suman. Si la tarifa sube, el ahorro y la recuperación mejoran.</p>
  </section>`;

  /* ---------- 7. Supuestos y limitaciones ---------- */
  const supuestos = `
  <section class="rp-sec rp-sigue">
    <p class="rp-num">7</p><h2>Supuestos y limitaciones</h2>
    <ul class="rp-sup">
      <li><b>Sol disponible.</b> ${f2.format(sol.hsp)} horas solares pico al día, promedio nacional (ANES 2022). Se ajustan por orientación e inclinación con un factor geométrico de cielo despejado (× ${f2.format(sol.F)} a ${sol.lat}° de latitud).</li>
      <li><b>Pérdidas.</b> Rendimiento global PR = ${f2.format(sol.pr)}: temperatura, cables, suciedad e inversor. Es un valor típico, no medido.</li>
      <li><b>Consumo.</b> ${supuesto ? 'Cantidades y horas de uso de un caso de estudio típico; deben confirmarse con un inventario en sitio.' : 'Horas de uso típicas de la tabla de la CFE.'} La demanda máxima supone todos los equipos encendidos a la vez.</li>
      <li><b>Ahorro.</b> Tarifa fija de ${mxn2.format(rt.tarifa)} por kWh; la tarifa real de la CFE es escalonada y cambia con el tiempo. No se consideran degradación de los paneles, mantenimiento ni inflación.</li>
      <li><b>Baterías.</b> Respaldo calculado con el consumo promedio por hora; equipos grandes encendidos de noche lo reducen. Profundidad de descarga del ${f0.format(bt.dod * 100)} % (ficha del fabricante).${bt.q && !I.acepta_bateria ? ' El inversor propuesto no admite baterías.' : ''}</li>
      <li><b>Precios.</b> Panel: SYSCOM, ${esc(P.fecha)}. Inversor: ${I.precio_fuente === 'proveedor' ? `${esc(I.proveedor)}, ${esc(I.fecha)}` : 'Excel del proyecto'}. Batería: Excel del proyecto${B.proveedor ? `, con producto verificado en ${esc(B.proveedor)}` : ''}. Precios de SYSCOM con IVA divididos entre 1.16. Pueden cambiar sin aviso.</li>
      <li><b>Instalación.</b> ${f0.format(R.supuestos.instalacion * 100)} % del costo del equipo, del Excel del proyecto; incluye estructura, cableado, protecciones y mano de obra.</li>
      <li><b>Alcance.</b> Dimensionamiento y cotización preliminares. No sustituyen la visita técnica, el cálculo estructural del techo, el diseño de protecciones ni el trámite de interconexión con la CFE.</li>
    </ul>
  </section>`;

  /* ---------- Anexos ---------- */
  const formula = (t, f, r) => `<tr><th>${t}</th><td><code>${f}</code></td><td>${r}</td></tr>`;
  const refs = [
    ['Tabla de consumos de aparatos de la CFE', R.fuentes.cfe],
    ['Horas solares pico', R.fuentes.hsp],
    ['Panel Leapton 730 W', R.fuentes.leapton],
    ...(I.acepta_bateria ? [['Inversor híbrido Hoymiles HYS-9.6LV-USG1', R.fuentes.hoymiles], ['Precio del inversor híbrido', R.fuentes.hoymilesprecio]] : [['Inversor Growatt MIN 10000TL-X2', R.fuentes.growatt]]),
    ['Batería Epcom RES39220K', R.fuentes.epcom],
    ['Distribuidor', R.fuentes.syscom],
    ...fuentesUsadas.filter((k) => k !== 'cfe' && R.fuentes[k]).map((k) => ['Equipo del caso de estudio', R.fuentes[k]]),
    ['Presupuesto base', R.fuentes.excel]
  ];
  const anexos = `
  <section class="rp-sec rp-sigue">
    <p class="rp-num">A</p><h2>Anexo A · Memoria de cálculo</h2>
    <p>Cada resultado del reporte sale de estas fórmulas, con los valores de esta propuesta. Sirven para comprobarlo a mano.</p>
    <table class="rp-tabla rp-tabla-form">
      <thead><tr><th>Resultado</th><th>Fórmula</th><th>Con los datos</th></tr></thead>
      <tbody>
        ${formula('Energía diaria', 'E = Σ n · P · h', `${f2.format(cs.eDia)} kWh`)}
        ${formula('Demanda máxima', 'D = Σ n · P', `${f2.format(cs.demTot)} kW`)}
        ${formula('HSP efectivas', 'HSP<sub>ef</sub> = HSP · F', `${f2.format(sol.hsp)} × ${f2.format(sol.F)} = ${f2.format(sol.hspEf)} h`)}
        ${formula('Potencia necesaria', 'P<sub>FV</sub> = E ÷ (HSP<sub>ef</sub> · PR)', `${f2.format(cs.eDia)} ÷ (${f2.format(sol.hspEf)} × ${f2.format(sol.pr)}) = ${f2.format(pn.pfv_kW)} kW`)}
        ${formula('Paneles sugeridos', 'N = ⌈P<sub>FV</sub> · 1000 ÷ P<sub>panel</sub>⌉', `⌈${f2.format(pn.pfv_kW * 1000)} ÷ ${P.potencia_W}⌉ = ${pn.sugeridos}`)}
        ${formula('Generación', 'E<sub>gen</sub> = N · P<sub>panel</sub> · HSP<sub>ef</sub> · PR', `${pn.N} × ${P.potencia_W} × ${f2.format(sol.hspEf)} × ${f2.format(sol.pr)} ÷ 1000 = ${f2.format(pn.gen)} kWh`)}
        ${formula('Voltaje de cadena', 'V = N<sub>s</sub> · V<sub>mp</sub> ; V<sub>oc</sub> = N<sub>s</sub> · V<sub>oc,panel</sub>', `${ar.Ns} × ${P.vmp_V} = ${f1.format(ar.Vmp_cadena)} V ; ${ar.Ns} × ${P.voc_V} = ${f1.format(ar.Voc_cadena)} V`)}
        ${formula('Corriente del arreglo', 'I = N<sub>p</sub> · I<sub>mp</sub>', `${ar.Np} × ${P.imp_A} = ${f2.format(ar.I_arreglo)} A`)}
        ${formula('Relación CD/CA', 'P<sub>FV</sub> ÷ P<sub>inversor</sub>', `${f2.format(pn.pInst_kW)} ÷ ${f0.format(R.inversor.pInv_kW)} = ${f2.format(R.inversor.cdca)}`)}
        ${bt.q ? formula('Energía útil de baterías', 'E<sub>útil</sub> = q · E<sub>bat</sub> · DoD', `${bt.q} × ${B.energia_kWh} × ${f2.format(bt.dod)} = ${f1.format(bt.util_kWh)} kWh`) : ''}
        ${bt.q ? formula('Respaldo', 't = E<sub>útil</sub> ÷ (E ÷ 24)', `${f1.format(bt.util_kWh)} ÷ (${f2.format(cs.eDia)} ÷ 24) = ${f1.format(bt.horas)} h`) : ''}
        ${formula('Total con IVA', 'T = (Equipo · 1.40) · 1.16', `(${mxn2.format(pr.equipo)} × 1.40) × 1.16 = ${mxn2.format(pr.total)}`)}
        ${formula('Ahorro anual', 'A = mín(E<sub>gen</sub>, E) · 365 · tarifa', `${f2.format(rt.cubierto)} × 365 × ${f2.format(rt.tarifa)} = ${mxn2.format(rt.ahorro_anual)}`)}
        ${formula('Recuperación', 'T ÷ A', rt.anios != null ? `${mxn.format(pr.total)} ÷ ${mxn.format(rt.ahorro_anual)} = ${f1.format(rt.anios)} años` : '—')}
      </tbody>
    </table>

    <p class="rp-num rp-num-sig">B</p><h2>Anexo B · Referencias técnicas</h2>
    <ol class="rp-refs">${refs.map(([t, d]) => `<li><b>${esc(t)}.</b> ${esc(d)}</li>`).join('')}
      <li><b>Fichas en línea.</b> ${[P.ficha, I.ficha, B.ficha].filter(Boolean).map(enlace).join(' · ')}</li>
    </ol>

    <p class="rp-num rp-num-sig">C</p><h2>Anexo C · Glosario</h2>
    <dl class="rp-glosario">
      <div><dt>kW y kWh</dt><dd>Potencia es la rapidez con que se usa la energía (kW); energía es la potencia acumulada en el tiempo (kWh). Un equipo de 1 kW encendido 1 hora usa 1 kWh.</dd></div>
      <div><dt>Horas solares pico (HSP)</dt><dd>Horas al día con una luz equivalente a 1000 W por metro cuadrado. Resumen cuánta energía solar llega en un lugar.</dd></div>
      <div><dt>Inversor</dt><dd>Equipo que convierte la corriente directa de los paneles en corriente alterna para los contactos.</dd></div>
      <div><dt>Serie y paralelo</dt><dd>En serie se suman los voltajes de los paneles; en paralelo se suman sus corrientes.</dd></div>
      <div><dt>MPPT</dt><dd>Entrada del inversor que busca el punto de máxima potencia de cada cadena de paneles.</dd></div>
      <div><dt>Voc, Isc, Vmp, Imp</dt><dd>Voltaje en circuito abierto, corriente de cortocircuito, y voltaje y corriente de operación a máxima potencia del panel.</dd></div>
      <div><dt>Profundidad de descarga (DoD)</dt><dd>Parte de la batería que se puede usar sin acortar su vida.</dd></div>
      <div><dt>Retorno simple</dt><dd>Años que tarda el ahorro en igualar lo invertido.</dd></div>
    </dl>
    <p class="rp-firma">Propuesta generada con el cotizador de Solvectra el ${fechaTxt} · Folio ${folio} · ${ALUMNO.nombre}, ${ALUMNO.matricula}.</p>
  </section>`;

  raiz.innerHTML = portada + resumen + consumo + sistema + componentes + presupuesto + supuestos + anexos;

  /* ---------- Gráficas: se dibujan en un lienzo fijo y se insertan como imagen (salen nítidas al imprimir) ---------- */
  function grafica(idImg, w, h, cfg) {
    const img = $(idImg); if (!img || !window.Chart) return;
    /* tamaño lógico = tamaño impreso aproximado (w/2 × h/2 px) y 3 px por punto para que salga nítida */
    const cv = document.createElement('canvas'); cv.width = w / 2; cv.height = h / 2;
    cv.style.cssText = `position:absolute;left:-9999px;width:${w / 2}px;height:${h / 2}px`;
    document.body.appendChild(cv);
    cfg.options = Object.assign({ responsive: false, animation: false, devicePixelRatio: 3 }, cfg.options || {});
    const ch = new Chart(cv.getContext('2d'), cfg);
    img.src = cv.toDataURL('image/png'); img.width = w / 2; img.height = h / 2;
    ch.destroy(); cv.remove();
  }
  if (window.Chart) {
    Chart.defaults.font.family = '"IBM Plex Sans", system-ui, sans-serif';
    Chart.defaults.font.size = 10; Chart.defaults.color = '#4A5A75';
    const ejes = (ytxt) => ({
      x: { grid: { display: false }, ticks: { color: '#4A5A75' } },
      y: { beginAtZero: true, grid: { color: '#E3ECF8' }, ticks: { color: '#4A5A75' }, title: { display: !!ytxt, text: ytxt, color: '#4A5A75' } }
    });
    const orden = espacios.slice().sort((a, b) => b.kWh - a.kWh);
    grafica('g-espacios', 1300, Math.max(220, 80 + orden.length * 46), {
      type: 'bar',
      data: { labels: orden.map((e) => e.nombre), datasets: [{ data: orden.map((e) => +e.kWh.toFixed(2)), backgroundColor: orden.map((_, i) => (i === 0 ? '#F5A300' : '#2F80ED')), borderRadius: 4, barThickness: 20 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, grid: { color: '#E3ECF8' }, title: { display: true, text: 'kWh por día' } }, y: { grid: { display: false } } } }
    });
    grafica('g-balance', 700, 560, {
      type: 'bar',
      data: { labels: ['Consumo', 'Generación solar'], datasets: [{ data: [+cs.eDia.toFixed(2), +pn.gen.toFixed(2)], backgroundColor: ['#0F4DBC', '#FFC22E'], borderRadius: 6, barThickness: 70 }] },
      options: { plugins: { legend: { display: false } }, scales: ejes('kWh por día') }
    });
    const flujo = rt.flujo.map((v) => Math.round(v));
    grafica('g-flujo', 1400, 520, {
      type: 'bar',
      data: { labels: flujo.map((_, i) => i), datasets: [{ data: flujo, backgroundColor: flujo.map((v) => (v < 0 ? '#2F80ED' : '#FFC22E')), borderRadius: 3 }] },
      options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, title: { display: true, text: 'Año' } }, y: { grid: { color: '#E3ECF8' }, ticks: { callback: (v) => mxn.format(v) } } } }
    });
  }

  $('rp-imprimir').addEventListener('click', () => window.print());
})();
