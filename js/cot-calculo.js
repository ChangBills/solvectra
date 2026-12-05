/* Solvectra · Cálculos del cotizador (funciones puras, sin DOM).
   Todas las fórmulas que se usan en la app están aquí, comentadas para poder defenderlas.
   Unidades: W, kW, kWh, V, h, MXN. */
(function (raiz) {
  'use strict';
  const RAD = Math.PI / 180;

  /* ---------- 1. Consumo ----------
     Energía de un aparato:  E = n · P · h        [Wh/día]
     Demanda simultánea:     D = Σ n · P          [W] (todos los encendidos a la vez: caso más exigente) */
  function consumo(aparatos) {
    let Wh = 0, W = 0;
    const filas = aparatos.filter((a) => a.on).map((a) => {
      const e = a.n * a.W * a.h; Wh += e; W += a.n * a.W;
      return { id: a.id, Wh: e };
    });
    return { kWh_dia: Wh / 1000, kWh_mes: (Wh * 30) / 1000, demanda_kW: W / 1000, filas };
  }

  /* ---------- 2. Auto eléctrico (Hoja1 del Excel) ----------
     Energía de una carga completa: E = capacidad de la batería [kWh]
     Tiempo de carga: t = E / P_cargador  [h]      (30 kWh / 7 kW = 4.29 h)
     Energía diaria promedio: E_día = cargas por semana · E / 7 */
  function auto(bateria_kWh, cargador_kW, cargasSemana, tarifa) {
    const t_h = bateria_kWh / cargador_kW;
    return { t_h, kWh_dia: (cargasSemana * bateria_kWh) / 7, costo_carga: bateria_kWh * tarifa };
  }

  /* ---------- 3. Posición del sol ----------
     Declinación (Cooper):  δ = 23.45° · sen(360° · (284 + n) / 365)
     Ángulo horario:        ω = 15° · (hora solar − 12)
     Altura:  sen α = sen φ sen δ + cos φ cos δ cos ω
     Acimut (desde el sur, + hacia el oeste): γ = atan2(sen ω, cos ω sen φ − tan δ cos φ) */
  function declinacion(diaAnio) { return 23.45 * Math.sin((360 * (284 + diaAnio) / 365) * RAD); }
  function sol(latitud, diaAnio, hora) {
    const f = latitud * RAD, d = declinacion(diaAnio) * RAD, w = 15 * (hora - 12) * RAD;
    const senA = Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(w);
    const alt = Math.asin(Math.max(-1, Math.min(1, senA)));
    const az = Math.atan2(Math.sin(w), Math.cos(w) * Math.sin(f) - Math.tan(d) * Math.cos(f));
    return { alt, az };                                   // radianes; az: 0 = sur, + = oeste
  }
  /* Vector unitario del sol en coordenadas de la escena: +x = este, +y = arriba, +z = sur */
  function vectorSol(s) {
    return { x: -Math.cos(s.alt) * Math.sin(s.az), y: Math.sin(s.alt), z: Math.cos(s.alt) * Math.cos(s.az) };
  }
  /* Normal de un plano inclinado β, que mira hacia el acimut γp (0 = sur, + = oeste) */
  function normalPlano(beta, gammaP) {
    return { x: -Math.sin(beta) * Math.sin(gammaP), y: Math.cos(beta), z: Math.sin(beta) * Math.cos(gammaP) };
  }
  /* cos θ (ángulo de incidencia) = producto punto entre el sol y la normal; 0 si el sol está detrás */
  function cosIncidencia(s, beta, gammaP) {
    if (s.alt <= 0) return 0;
    const v = vectorSol(s), n = normalPlano(beta, gammaP);
    return Math.max(0, v.x * n.x + v.y * n.y + v.z * n.z);
  }

  /* ---------- 4. Factor geométrico de orientación e inclinación ----------
     F = Σ cos θ_plano / Σ cos θ_horizontal, sumando cada 10 min el día 15 de cada mes.
     Solo considera la radiación directa con cielo despejado (supuesto); sirve para comparar
     orientaciones e inclinaciones, no para reemplazar un estudio de recurso solar. */
  function factorGeometrico(latitud, betaGrados, gammaGrados) {
    const beta = betaGrados * RAD, gp = gammaGrados * RAD;
    const dias = [15, 46, 74, 105, 135, 166, 196, 227, 258, 288, 319, 349];
    let sp = 0, sh = 0;
    for (const n of dias) for (let h = 4; h <= 20; h += 1 / 6) {
      const s = sol(latitud, n, h);
      if (s.alt <= 0) continue;
      sh += Math.sin(s.alt);
      sp += cosIncidencia(s, beta, gp);
    }
    return sh > 0 ? sp / sh : 0;
  }

  /* ---------- 5. Paneles ----------
     HSP efectivas: HSP_ef = HSP · F
     Potencia necesaria: P_FV = E_día / (HSP_ef · PR)         [kW]
     Paneles sugeridos:  N = ⌈P_FV · 1000 / P_panel⌉
     Generación:         E_gen = N · P_panel · HSP_ef · PR / 1000   [kWh/día] */
  function paneles(kWh_dia, hspEf, pr, panelW) {
    const pfv = hspEf > 0 && pr > 0 ? kWh_dia / (hspEf * pr) : 0;
    return { pfv_kW: pfv, sugeridos: pfv > 0 ? Math.ceil((pfv * 1000) / panelW - 1e-9) : 0 };
  }
  function generacion(N, panelW, hspEf, pr) { return (N * panelW * hspEf * pr) / 1000; }

  /* ---------- 6. Arreglo serie / paralelo ----------
     En serie se suman los voltajes:     V_mp,cadena = Ns · Vmp     V_oc,cadena = Ns · Voc
     En paralelo se suman las corrientes: I_arreglo = Np · Imp       Np = ⌈N / Ns⌉
     Revisiones contra la ficha del inversor (una cadena por MPPT):
       V_oc,cadena ≤ V_máx · V_mp,cadena dentro de la ventana MPPT · Np ≤ entradas · Imp ≤ I_máx por MPPT · Isc ≤ Isc por MPPT */
  function arreglo(N, Ns, panel, inv, qInv) {
    Ns = Math.max(1, Math.min(N || 1, Ns));
    const Np = N > 0 ? Math.ceil(N / Ns) : 0;
    const nm = (qInv || 1) * inv.n_mppt, entradas = nm * inv.cadenas_por_mppt;
    /* cadenas repartidas entre los MPPT: en la entrada más cargada quedan porMppt cadenas en paralelo (se suman sus corrientes) */
    const porMppt = Np > 0 ? Math.ceil(Np / nm) : 0, Impp = porMppt * panel.imp_A, Iscm = porMppt * panel.isc_A;
    const Vmp = Ns * panel.vmp_V, Voc = Ns * panel.voc_V;
    return {
      Ns, Np, completo: N % Ns === 0, Vmp_cadena: Vmp, Voc_cadena: Voc,
      I_arreglo: Np * panel.imp_A, Isc_arreglo: Np * panel.isc_A, entradas, porMppt, I_mppt: Impp, Isc_mppt: Iscm,
      okVmax: Voc <= inv.vmax_V, okMppt: Vmp >= inv.mppt_min_V && Vmp <= inv.mppt_max_V, okArranque: Vmp >= inv.arranque_V,
      okEntradas: Np <= entradas, okImp: Impp <= inv.imax_mppt_A, okIsc: Iscm <= inv.isc_mppt_A,
      recorteI: Impp > 0 ? Math.max(0, 1 - inv.imax_mppt_A / Impp) : 0,
      nsMax: Math.min(Math.floor(inv.vmax_V / panel.voc_V), Math.floor(inv.mppt_max_V / panel.vmp_V))
    };
  }
  /* Paneles por cadena iniciales: primero intenta una sola cadena por MPPT (sin sumar corrientes) y, si no alcanza,
     usa todas las entradas; dentro de cada intento prefiere un divisor de N para que las cadenas queden iguales */
  function nsInicial(N, panel, inv, qInv) {
    const nm = (qInv || 1) * inv.n_mppt, entradas = nm * inv.cadenas_por_mppt;
    const nsMax = Math.max(1, Math.min(Math.floor(inv.vmax_V / panel.voc_V), Math.floor(inv.mppt_max_V / panel.vmp_V)));
    const nsV = Math.ceil(Math.max(inv.arranque_V, inv.mppt_min_V) / panel.vmp_V);
    for (const salidas of [nm, entradas]) {
      const nsMin = Math.max(1, Math.ceil(N / salidas), nsV);
      for (let k = nsMin; k <= Math.min(N, nsMax); k++) if (N % k === 0) return k;
    }
    const nsMin = Math.max(1, Math.ceil(N / entradas), nsV);
    return Math.min(N, Math.max(1, Math.min(nsMin, nsMax)));
  }

  /* ---------- 7. Inversor ----------
     Relación CD/CA = P_FV instalada / P_inversor
     Cubre la demanda si P_inversor ≥ demanda simultánea */
  function inversor(N, panelW, invKW, q, demanda_kW) {
    const pInst = (N * panelW) / 1000, pInv = invKW * q;
    return { pInst_kW: pInst, pInv_kW: pInv, cdca: pInv > 0 ? pInst / pInv : 0, cubreDemanda: pInv >= demanda_kW };
  }

  /* ---------- 8. Baterías ----------
     Energía útil:  E_útil = q · E_bat · DoD
     Respaldo:      t = E_útil / (E_día / 24)  [h] con el consumo promedio por hora
     Banco: baterías iguales en paralelo → mismo voltaje (51.2 V), se suman los Ah: Ah_banco = q · Ah */
  function baterias(q, bat_kWh, dod, kWh_dia) {
    const util = q * bat_kWh * dod;
    return { util_kWh: util, horas: kWh_dia > 0 ? util / (kWh_dia / 24) : 0 };
  }
  function banco(q, bat) {
    return { q, V: bat.tension_V, Ah: q * bat.ah, kWh: q * bat.energia_kWh, enParalelo: q > 1, ok: q <= bat.max_paralelo };
  }

  /* ---------- 9. Presupuesto y retorno (estructura del Excel) ----------
     Equipo = Σ precio · cantidad
     Instalación = Equipo · 40 %   ·   Subtotal = Equipo + Instalación   ·   Total = Subtotal · 1.16
     Ahorro anual = mín(E_gen, E_consumo) · 365 · tarifa
     Retorno simple = Total / Ahorro anual  [años] */
  function presupuesto(lineas, instalacion, iva) {
    const equipo = lineas.reduce((s, l) => s + l.precio * l.q, 0);
    const inst = equipo * instalacion, sub = equipo + inst, total = sub * (1 + iva);
    return { equipo, inst, sub, ivaMonto: total - sub, total };
  }
  function retorno(total, kWhGen_dia, kWhCons_dia, tarifa, anios) {
    const cubierto = Math.min(kWhGen_dia, kWhCons_dia);
    const ahorro = cubierto * 365 * tarifa;
    const flujo = [];
    for (let a = 0; a <= anios; a++) flujo.push(-total + ahorro * a);
    return { cubierto_kWh_dia: cubierto, ahorro_anual: ahorro, anios: ahorro > 0 ? total / ahorro : Infinity, flujo };
  }

  raiz.SVCalc = { consumo, auto, declinacion, sol, vectorSol, cosIncidencia, factorGeometrico, paneles, generacion, arreglo, nsInicial, inversor, baterias, banco, presupuesto, retorno };
  if (typeof module !== 'undefined') module.exports = raiz.SVCalc;
})(typeof window !== 'undefined' ? window : globalThis);
