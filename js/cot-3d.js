/* Solvectra · Casa en 3D del cotizador (Three.js r147, incluido en js/vendor).
   Ejes de la escena: +x = este, +y = arriba, +z = sur. Unidades en metros.
   La casa gira completa con la orientación; el sol se calcula en coordenadas del mundo.
   API: window.Casa3D (ver al final). */
(function () {
  'use strict';
  const T = window.THREE;
  const RAD = Math.PI / 180;
  const C = window.SVCalc;

  /* ---------- Colores ---------- */
  const COL = {
    pasto: 0xA9C48F, banqueta: 0xD9DDE3, muro: 0xF4F1EA, muroInt: 0xEDE7DC, piso: [0xE9DCC6, 0xDDE7F0, 0xE6E1EF, 0xDCEBE3],
    techo: 0x8A5A44, techoBorde: 0x6E4535, marcoPanel: 0xC9D3DE, ventana: 0x9FC7EE, puerta: 0x6E4B36,
    blanco: 0xF6F7F9, negro: 0x1D2330, gris: 0x8E99A8, azul: 0x0F4DBC, amarillo: 0xFFC22E, ambar: 0xF5A300, cian: 0x19C3E6
  };

  let renderer, escena, camara, controles, contenedor, etiquetasDiv;
  let casa, techoG, techoSurG, techoCochG, aparatosG, cocheraG, autoG, flujoG, solG, camino;
  let luzSol, luzHemi, luzFocos;
  const aparatos = {};                 // id → { g, brillo: [materiales], gira: [mallas], encendido }
  const etiquetas = [];                // { el, pos: Vector3, modo }
  let estado = { N: 0, beta: 20, gamma: 0, lat: 23.2, dia: 79, hora: 11, interior: false, auto: false, inv: 1, bat: 1, flujo_kW: 0 };
  let capacidadSur = 0, capacidadCoch = 0, slots = [];
  let anim = [], alAparato = null, activo = true, t0 = performance.now();
  let vuelo = null, techoAlto = 0, techoAltoMeta = 0;

  /* ---------- Utilidades ---------- */
  const mat = (color, o = {}) => new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0.02 }, o));
  function caja(w, h, d, m, x = 0, y = 0, z = 0, padre) {
    const me = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true;
    if (padre) padre.add(me);
    return me;
  }
  function cilindro(r, h, m, x, y, z, padre, seg = 20) {
    const me = new T.Mesh(new T.CylinderGeometry(r, r, h, seg), m);
    me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true;
    if (padre) padre.add(me);
    return me;
  }
  function texturaPanel() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 140;
    const x = c.getContext('2d');
    x.fillStyle = '#C9D3DE'; x.fillRect(0, 0, 256, 140);
    const g = x.createLinearGradient(0, 0, 256, 140); g.addColorStop(0, '#163C86'); g.addColorStop(1, '#0B2A5B');
    x.fillStyle = g; x.fillRect(5, 5, 246, 130);
    x.strokeStyle = 'rgba(190,215,255,.35)'; x.lineWidth = 1.2;
    for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(5 + i * 246 / 12, 5); x.lineTo(5 + i * 246 / 12, 135); x.stroke(); }
    for (let j = 1; j < 6; j++) { x.beginPath(); x.moveTo(5, 5 + j * 130 / 6); x.lineTo(251, 5 + j * 130 / 6); x.stroke(); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    return t;
  }
  function sprite(texto, colorFondo = '#0B2A5B', colorTexto = '#FFFFFF') {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = colorFondo; x.beginPath(); x.arc(64, 64, 54, 0, 6.283); x.fill();
    x.fillStyle = colorTexto; x.font = '700 64px Poppins, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(texto, 64, 68);
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthWrite: false }));
    s.scale.set(1.3, 1.3, 1.3);
    return s;
  }
  function brillo() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.25, 'rgba(255,200,60,.55)'); g.addColorStop(1, 'rgba(255,194,46,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ======================================================================
     Construcción
     ====================================================================== */
  function construyeSuelo() {
    const suelo = new T.Mesh(new T.CircleGeometry(70, 64), mat(COL.pasto, { roughness: 1 }));
    suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; escena.add(suelo);
    /* rosa de los vientos (fija al mundo) */
    const rosa = new T.Group();
    const anillo = new T.Mesh(new T.RingGeometry(15.6, 15.8, 96), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
    anillo.rotation.x = -Math.PI / 2; anillo.position.y = 0.02; rosa.add(anillo);
    [['N', 0, -16.8, '#0B2A5B'], ['S', 0, 16.8, '#F5A300'], ['E', 16.8, 0, '#0B2A5B'], ['O', -16.8, 0, '#0B2A5B']].forEach(([l, x, z, c]) => {
      const s = sprite(l, c); s.position.set(x, 0.9, z); rosa.add(s);
    });
    escena.add(rosa);
  }

  function construyeCasa() {
    casa = new T.Group(); escena.add(casa);
    const mMuro = mat(COL.muro), mMuroI = mat(COL.muroInt), mVent = mat(COL.ventana, { roughness: 0.2, metalness: 0.1, emissive: 0x0a1a33, emissiveIntensity: 0.3 });
    const H = 3, e = 0.2;
    /* banqueta y cochera */
    caja(15.4, 0.12, 11.4, mat(COL.banqueta), 0, 0.06, 0, casa);
    caja(5, 0.1, 9, mat(0xC7CCD3), 9.25, 0.05, 2.5, casa);
    /* pisos por cuarto */
    [[-3.5, 2.5], [3.5, 2.5], [-3.5, -2.5], [3.5, -2.5]].forEach(([x, z], i) => caja(6.9, 0.04, 4.9, mat(COL.piso[i], { roughness: 0.7 }), x, 0.14, z, casa));
    /* muros exteriores */
    caja(14, H, e, mMuro, 0, H / 2, 5, casa);               // frente (sur)
    caja(14, H, e, mMuro, 0, H / 2, -5, casa);              // fondo (norte)
    caja(e, H, 10, mMuro, -7, H / 2, 0, casa);              // oeste
    caja(e, H, 10, mMuro, 7, H / 2, 0, casa);               // este
    /* muros interiores (más bajos para ver desde arriba) */
    caja(e, H * 0.92, 10, mMuroI, 0, H * 0.46, 0, casa);
    caja(14, H * 0.92, e, mMuroI, 0, H * 0.46, 0, casa);
    /* puerta y ventanas */
    caja(1.1, 2.2, 0.06, mat(COL.puerta), -1.4, 1.1, 5.12, casa);
    [[-5, 5.12], [3.8, 5.12], [5.8, 5.12]].forEach(([x, z]) => caja(1.5, 1.1, 0.06, mVent, x, 1.7, z, casa));
    [[-4, -5.12], [4, -5.12]].forEach(([x, z]) => caja(1.5, 1.1, 0.06, mVent, x, 1.7, z, casa));
    caja(0.06, 1.1, 1.6, mVent, -7.12, 1.7, 2.5, casa);
    /* cochera: tres muros, frente abierto */
    cocheraG = new T.Group(); casa.add(cocheraG);
    caja(e, 2.8, 6, mMuro, 11.5, 1.4, 2, cocheraG);
    caja(4.5, 2.8, e, mMuro, 9.25, 1.4, -1, cocheraG);
    caja(4.5, 0.35, 0.25, mMuro, 9.25, 2.65, 5, cocheraG);   // dintel
    construyeTecho(20);
  }

  /* Techo a dos aguas (cumbrera este-oeste: un faldón mira al sur) + losa plana de la cochera */
  function construyeTecho(betaGrados) {
    if (techoG) { casa.remove(techoG); techoG.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    techoG = new T.Group(); casa.add(techoG);
    const b = betaGrados * RAD, vuelo = 0.45, run = 5 + vuelo, rise = run * Math.tan(b), slant = run / Math.cos(b), largo = 14 + 2 * vuelo;
    const mT = mat(COL.techo, { roughness: 0.9, transparent: true, opacity: 1 });
    const mB = mat(COL.techoBorde, { transparent: true, opacity: 1 });
    const y0 = 3 - vuelo * Math.tan(b);
    /* faldón sur */
    techoSurG = new T.Group();
    techoSurG.position.set(0, y0 + rise / 2, run / 2); techoSurG.rotation.x = b;
    caja(largo, 0.16, slant, mT, 0, 0, 0, techoSurG);
    techoG.add(techoSurG);
    /* faldón norte */
    const norte = new T.Group();
    norte.position.set(0, y0 + rise / 2, -run / 2); norte.rotation.x = -b;
    caja(largo, 0.16, slant, mT, 0, 0, 0, norte);
    techoG.add(norte);
    /* hastiales (triángulos de los extremos) */
    const hx = new T.Shape(); hx.moveTo(-5, 0); hx.lineTo(5, 0); hx.lineTo(0, 5 * Math.tan(b)); hx.lineTo(-5, 0);
    [-7, 7].forEach((x) => {
      const m = new T.Mesh(new T.ShapeGeometry(hx), mat(COL.muro, { side: T.DoubleSide, transparent: true, opacity: 1 }));
      m.rotation.y = Math.PI / 2; m.position.set(x, 3, 0); m.castShadow = true; techoG.add(m);
    });
    caja(largo, 0.22, 0.22, mB, 0, y0 + rise + 0.05, 0, techoG);   // cumbrera
    /* losa de la cochera */
    techoCochG = new T.Group(); techoCochG.position.set(9.25, 2.95, 2);
    caja(4.9, 0.18, 6.4, mat(0xB8BEC7, { transparent: true, opacity: 1 }), 0, 0, 0, techoCochG);
    techoG.add(techoCochG);
    estado.beta = betaGrados;
    calculaSlots(slant, largo);
    techoG.position.y = techoAlto;
    if (estado.interior) techoG.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    dibujaPaneles(estado.N, true);
  }

  /* Lugares para paneles: primero el faldón sur (horizontal), luego racks en la losa de la cochera (vertical) */
  function calculaSlots(slant, largo) {
    slots = [];
    const pw = 2.38, ph = 1.30, g = 0.07, b = estado.beta * RAD;
    const cols = Math.floor((largo - 0.8) / (pw + g)), filas = Math.floor((slant - 0.5) / (ph + g));
    const x0 = -((cols * (pw + g)) - g) / 2 + pw / 2;
    for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
      slots.push({ padre: 'sur', x: x0 + c * (pw + g), z: slant / 2 - 0.35 - ph / 2 - f * (ph + g), w: pw, d: ph, rot: 0 });
    }
    capacidadSur = slots.length;
    /* cochera: racks inclinados β mirando al sur, en vertical (1.30 de ancho) */
    const fil = 2, col = 3;
    for (let f = 0; f < fil; f++) for (let c = 0; c < col; c++) {
      slots.push({ padre: 'coch', x: -1.45 + c * 1.45, z: 1.4 - f * 2.9, w: 1.30, d: 2.38, rot: b });
    }
    capacidadCoch = fil * col;
  }

  let texPanel, matPanel, matMarco, listaPaneles = [];
  function popIn(obj, retraso) {
    obj.scale.setScalar(0.001);
    const ini = performance.now() + retraso;
    anim.push((t) => { const u = Math.min(1, Math.max(0, (t - ini) / 420)); obj.scale.setScalar(u <= 0 ? 0.001 : 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2)); return u < 1; });
  }
  function dibujaPaneles(N, sinAnimar, desde = 0) {
    if (!texPanel) {
      texPanel = texturaPanel();
      matPanel = mat(0xffffff, { map: texPanel, roughness: 0.35, metalness: 0.35, emissive: 0x2F80ED, emissiveIntensity: 0, transparent: true, opacity: 1 });
      matMarco = mat(COL.marcoPanel, { metalness: 0.5, roughness: 0.4, transparent: true, opacity: 1 });
    }
    listaPaneles.forEach((o) => { if (o.parent) o.parent.remove(o); });
    listaPaneles = [];
    const n = Math.min(N, slots.length);
    for (let i = 0; i < n; i++) {
      const s = slots[i], p = new T.Group();
      const placa = caja(s.w, 0.05, s.d, matPanel, 0, 0, 0, p);
      placa.material = [matMarco, matMarco, matPanel, matMarco, matMarco, matMarco];
      if (s.padre === 'sur') {
        p.position.set(s.x, 0.14, s.z); techoSurG.add(p);
      } else {
        const alto = Math.sin(s.rot) * s.d;
        p.position.set(s.x, 0.15 + alto / 2, s.z); p.rotation.x = s.rot; techoCochG.add(p);
        const pata = caja(0.06, alto, 0.06, matMarco, s.x, 0.09 + alto / 2, s.z - Math.cos(s.rot) * s.d / 2 + 0.06, techoCochG);
        listaPaneles.push(pata);
      }
      listaPaneles.push(p);
      if (!sinAnimar && i >= desde) popIn(p, (i - desde) * 45);
    }
    estado.N = N;
  }

  /* ---------- Aparatos ---------- */
  function registra(id, g, brillos = [], gira = []) { g.traverse((o) => { if (o.isMesh) o.userData.aparato = id; }); aparatos[id] = { g, brillos, gira, encendido: false }; aparatosG.add(g); }
  function matBrillo(color) { return mat(color, { emissive: color, emissiveIntensity: 0 }); }

  function construyeAparatos() {
    aparatosG = new T.Group(); casa.add(aparatosG);
    const mB = mat(COL.blanco, { roughness: 0.5 }), mN = mat(COL.negro, { roughness: 0.4 }), mG = mat(COL.gris), mMad = mat(0xB98B62), mTela = mat(0x5D7FB3);
    /* --- Sala (frente-oeste) --- */
    caja(2.4, 0.5, 0.9, mTela, -4, 0.4, 3.9, casa); caja(2.4, 0.5, 0.25, mTela, -4, 0.8, 4.3, casa);     // sofá
    caja(1.6, 0.45, 0.45, mMad, -4, 0.38, 0.6, casa);                                                     // mueble TV
    let g = new T.Group(); const pantalla = matBrillo(0x2F80ED);
    caja(1.5, 0.86, 0.06, mN, 0, 0, 0, g); caja(1.38, 0.74, 0.02, pantalla, 0, 0, 0.035, g);
    g.position.set(-4, 1.08, 0.62); registra('tv', g, [pantalla]);
    g = new T.Group(); const fb = matBrillo(0xFFE6A0);
    [[-5.4, 3.6], [-2.2, 3.6], [-5.4, 1.4], [-2.2, 1.4], [2.2, 3.6], [5, 1.4], [-3.5, -2.5], [3.5, -2.5]].forEach(([x, z]) => {
      const f = new T.Mesh(new T.SphereGeometry(0.13, 16, 12), fb); f.position.set(x, 2.72, z); g.add(f);
    });
    registra('focos', g, [fb]);
    g = new T.Group(); const aspa = new T.Group(); const mA = mat(0xEDEDED);
    cilindro(0.1, 0.25, mG, 0, 0.12, 0, g);
    for (let i = 0; i < 4; i++) { const a = caja(0.9, 0.02, 0.16, mA, 0.5, 0, 0, null); const piv = new T.Group(); piv.rotation.y = (i * Math.PI) / 2; piv.add(a); aspa.add(piv); }
    g.add(aspa); g.position.set(-3.6, 2.6, 2.6); registra('vtecho', g, [], [aspa]);
    /* --- Cocina (frente-este) --- */
    caja(4.2, 0.9, 0.62, mat(0xDCD3C4), 4.2, 0.6, 4.55, casa);                                         // barra
    g = new T.Group(); const led = matBrillo(0x19C3E6);
    caja(0.82, 1.85, 0.72, mB, 0, 0, 0, g); caja(0.05, 0.6, 0.04, mG, 0.32, 0.3, 0.38, g); caja(0.12, 0.05, 0.02, led, -0.25, 0.65, 0.37, g);
    g.position.set(6.3, 1.07, 3.1); g.rotation.y = -Math.PI / 2; registra('refri', g, [led]);
    g = new T.Group(); const ven = matBrillo(0xFFC22E);
    caja(0.55, 0.32, 0.38, mB, 0, 0, 0, g); caja(0.32, 0.22, 0.02, ven, -0.07, 0, -0.2, g);
    g.position.set(3, 1.21, 4.5); registra('micro', g, [ven]);
    g = new T.Group(); const lv = matBrillo(0x19C3E6);
    cilindro(0.12, 0.08, mN, 0, 0, 0, g); cilindro(0.1, 0.32, lv, 0, 0.2, 0, g);
    g.position.set(4.3, 1.11, 4.45); registra('licua', g, [lv]);
    g = new T.Group(); const cf = matBrillo(0xF5A300);
    caja(0.26, 0.36, 0.28, mN, 0, 0, 0, g); cilindro(0.08, 0.14, cf, 0, -0.06, -0.12, g);
    g.position.set(5.3, 1.23, 4.5); registra('cafe', g, [cf]);
    /* --- Recámara (fondo-oeste) --- */
    caja(2.1, 0.5, 2.3, mat(0xE8EEF7), -4.6, 0.4, -3.3, casa); caja(2.1, 0.8, 0.12, mMad, -4.6, 0.7, -4.45, casa);   // cama
    g = new T.Group(); const fr = matBrillo(0x8EC5FF);
    caja(1, 0.3, 0.24, mB, 0, 0, 0, g); caja(0.8, 0.03, 0.02, fr, 0, -0.1, 0.125, g);
    g.position.set(-3.5, 2.45, -4.8); registra('mini', g, [fr]);
    caja(1.3, 0.75, 0.6, mMad, -1.3, 0.52, -4.4, casa);                                                     // escritorio
    g = new T.Group(); const mon = matBrillo(0x2F80ED);
    caja(0.7, 0.42, 0.04, mN, 0, 0, 0, g); caja(0.64, 0.36, 0.01, mon, 0, 0, 0.025, g); caja(0.08, 0.2, 0.08, mN, 0, -0.3, -0.02, g);
    g.position.set(-1.3, 1.22, -4.5); registra('compu', g, [mon]);
    g = new T.Group(); const ap = new T.Group();
    cilindro(0.18, 0.04, mG, 0, 0, 0, g); cilindro(0.03, 1.1, mG, 0, 0.55, 0, g);
    const disco = new T.Mesh(new T.CircleGeometry(0.3, 24), mat(0xE5E9EF, { side: T.DoubleSide })); ap.add(disco);
    for (let i = 0; i < 3; i++) { const piv = new T.Group(); piv.rotation.z = (i * 2 * Math.PI) / 3; caja(0.06, 0.24, 0.01, mat(0x9DB2CF), 0, 0.13, 0.01, piv); ap.add(piv); }
    ap.position.set(0, 1.15, 0.05); g.add(ap); g.position.set(-6.2, 0.16, -1.2); g.rotation.y = Math.PI / 4; registra('vpie', g, [], [ap]);
    /* --- Cuarto de lavado (fondo-este) --- */
    g = new T.Group(); const pl = matBrillo(0x19C3E6);
    caja(0.65, 0.88, 0.62, mB, 0, 0, 0, g);
    const ojo = new T.Mesh(new T.CircleGeometry(0.2, 24), pl); ojo.position.set(0, 0.05, 0.315); g.add(ojo);
    g.position.set(5.9, 0.6, -4.3); registra('lavadora', g, [pl]);
    caja(1.2, 0.04, 0.38, mat(0xCFD6E0), 3.6, 0.9, -3.8, casa);                                              // burro de planchar
    g = new T.Group(); const pp = matBrillo(0xF5A300);
    caja(0.26, 0.1, 0.13, pp, 0, 0, 0, g); g.position.set(3.4, 0.97, -3.8); registra('plancha', g, [pp]);
    g = new T.Group(); const bb = matBrillo(0x19C3E6);
    cilindro(0.2, 0.42, mat(0x2F6FD6), 0, 0, 0, g); cilindro(0.08, 0.1, bb, 0, 0.26, 0, g);
    g.position.set(6.4, 0.35, -5.7); registra('bomba', g, [bb]);
    luzFocos = new T.PointLight(0xFFE2A8, 0, 9, 1.6); luzFocos.position.set(-3, 2.5, 2.5); casa.add(luzFocos);
  }

  /* ---------- Cochera: inversor, baterías, cargador y auto ---------- */
  let invG, batG, cargG, pantInv;
  function construyeCochera() {
    invG = new T.Group(); cocheraG.add(invG);
    pantInv = matBrillo(0x19C3E6);
    batG = new T.Group(); cocheraG.add(batG);
    cargG = new T.Group(); cocheraG.add(cargG);
    const cg = matBrillo(0x2ECC71);
    caja(0.32, 0.45, 0.14, mat(0x2B2F36), 0, 0, 0, cargG); caja(0.18, 0.04, 0.02, cg, 0, 0.12, 0.075, cargG);
    cargG.position.set(11.3, 1.3, 3.6); cargG.rotation.y = -Math.PI / 2; cargG.userData.brillo = cg;
    autoG = new T.Group(); cocheraG.add(autoG);
    const carro = mat(0x2F80ED, { roughness: 0.35, metalness: 0.3 }), vidrio = mat(0x1C2A44, { roughness: 0.1, metalness: 0.4 }), llanta = mat(0x1D2330);
    caja(1.7, 0.55, 3.6, carro, 0, 0.6, 0, autoG); caja(1.5, 0.48, 1.9, vidrio, 0, 1.1, -0.15, autoG);
    [[-0.82, 1.15], [0.82, 1.15], [-0.82, -1.15], [0.82, -1.15]].forEach(([x, z]) => { const r = cilindro(0.33, 0.24, llanta, x, 0.33, z, autoG); r.rotation.z = Math.PI / 2; });
    const faro = matBrillo(0xFFF4D1); caja(0.4, 0.1, 0.04, faro, -0.5, 0.7, 1.81, autoG); caja(0.4, 0.1, 0.04, faro, 0.5, 0.7, 1.81, autoG);
    autoG.position.set(9.1, 0.1, 2.4); autoG.userData.faro = faro;
    [autoG, cargG].forEach((g) => g.traverse((o) => { if (o.isMesh) o.userData.aparato = 'auto'; }));
    dibujaInvBat();
  }
  function dibujaInvBat() {
    invG.clear(); batG.clear();
    for (let i = 0; i < estado.inv; i++) {
      const g = new T.Group();
      caja(0.48, 0.62, 0.2, mat(0xF6F7F9, { roughness: 0.4 }), 0, 0, 0, g); caja(0.2, 0.08, 0.02, pantInv, 0, 0.14, 0.11, g); caja(0.36, 0.03, 0.02, mat(0xFFC22E), 0, -0.2, 0.11, g);
      g.position.set(8.0 + i * 0.62, 1.75, -0.78); invG.add(g);
    }
    for (let i = 0; i < estado.bat; i++) {
      const g = new T.Group(); const lb = matBrillo(0x2ECC71);
      caja(0.62, 1.05, 0.32, mat(0x6B7686, { roughness: 0.5 }), 0, 0, 0, g); caja(0.4, 0.04, 0.02, lb, 0, 0.36, 0.165, g);
      g.position.set(10.0 + i * 0.7, 0.66, -0.7); g.userData.brillo = lb; batG.add(g);
    }
    invG.traverse((o) => { if (o.isMesh) o.userData.aparato = 'inversor'; });
    batG.traverse((o) => { if (o.isMesh) o.userData.aparato = 'baterias'; });
  }

  /* ---------- Sol, cielo y trayectoria ---------- */
  function construyeSol() {
    luzHemi = new T.HemisphereLight(0xCFE5FF, 0x6D7F5A, 0.55); escena.add(luzHemi);
    luzSol = new T.DirectionalLight(0xFFF1D6, 1.6); luzSol.castShadow = true;
    luzSol.shadow.mapSize.set(2048, 2048); luzSol.shadow.bias = -0.0004; luzSol.shadow.normalBias = 0.03;
    const sc = luzSol.shadow.camera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 120;
    escena.add(luzSol); escena.add(luzSol.target);
    solG = new T.Group();
    const esfera = new T.Mesh(new T.SphereGeometry(2.2, 32, 16), new T.MeshBasicMaterial({ color: 0xFFD45E, fog: false }));
    const halo = new T.Sprite(new T.SpriteMaterial({ map: brillo(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    halo.scale.set(16, 16, 1); solG.add(esfera); solG.add(halo); escena.add(solG);
  }
  function actualizaSol() {
    const s = C.sol(estado.lat, estado.dia, estado.hora), v = C.vectorSol(s);
    const dir = new T.Vector3(v.x, v.y, v.z);
    solG.position.copy(dir).multiplyScalar(62); solG.visible = s.alt > -0.05;
    luzSol.position.copy(dir).multiplyScalar(40); luzSol.target.position.set(2, 0, 0);
    const a = Math.max(0, Math.sin(s.alt));
    luzSol.intensity = s.alt > 0 ? 0.4 + 1.5 * Math.min(1, a * 1.6) : 0;
    luzHemi.intensity = 0.18 + 0.5 * Math.min(1, a * 2.2);
    /* color del cielo: noche → amanecer → día */
    const noche = new T.Color(0x0B1630), aurora = new T.Color(0xF2A65A), dia = new T.Color(0x9CC8F2);
    const c = new T.Color();
    if (s.alt <= 0) c.copy(noche).lerp(aurora, Math.max(0, 1 + s.alt / 0.12) * 0.35);
    else if (a < 0.25) c.copy(aurora).lerp(dia, a / 0.25);
    else c.copy(dia);
    escena.background = c; escena.fog.color.copy(c);
    luzSol.color.set(a < 0.3 ? 0xFFC98A : 0xFFF1D6);
    /* brillo de los paneles según el ángulo de incidencia (orientación real del techo) */
    const ci = C.cosIncidencia(s, estado.beta * RAD, estado.gamma * RAD);
    if (matPanel) matPanel.emissiveIntensity = 0.04 + 0.32 * ci;
    estado.cosNow = ci;
    estado.sol = s;
  }
  function dibujaCamino() {
    if (camino) { escena.remove(camino); camino.geometry.dispose(); }
    const pts = [];
    for (let h = 4; h <= 20; h += 0.1) { const s = C.sol(estado.lat, estado.dia, h); if (s.alt > 0) { const v = C.vectorSol(s); pts.push(new T.Vector3(v.x, v.y, v.z).multiplyScalar(62)); } }
    if (pts.length < 2) return;
    camino = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({ color: 0xFFC22E, dashSize: 1.4, gapSize: 1.1, transparent: true, opacity: 0.7 }));
    camino.computeLineDistances(); escena.add(camino);
  }

  /* ---------- Flujo de energía (partículas del techo al inversor y a la casa) ---------- */
  let ruta, particulas = [];
  function construyeFlujo() {
    flujoG = new T.Group(); casa.add(flujoG);
    const p = [[3, 4.3, 2.6], [7.6, 3.2, 2.4], [8, 3.0, -0.6], [8, 1.8, -0.6], [10.4, 1.2, -0.6], [8, 1.2, -0.6], [7.2, 1.2, -0.6], [6.6, 1.2, -3.6]];
    ruta = new T.CatmullRomCurve3(p.map((a) => new T.Vector3(...a)), false, 'catmullrom', 0.1);
    const mp = new T.MeshBasicMaterial({ color: 0xFFC22E, transparent: true, opacity: 0.95 });
    for (let i = 0; i < 26; i++) { const s = new T.Mesh(new T.SphereGeometry(0.075, 10, 8), mp); s.userData.u = i / 26; flujoG.add(s); particulas.push(s); }
    const tubo = new T.Mesh(new T.TubeGeometry(ruta, 120, 0.025, 6, false), new T.MeshBasicMaterial({ color: 0xF5A300, transparent: true, opacity: 0.35 }));
    flujoG.add(tubo);
  }

  /* ======================================================================
     Cámara, etiquetas y bucle
     ====================================================================== */
  const VISTAS = {
    general:  { pos: [19, 14, 24], mira: [2, 1.5, 0] },
    interior: { pos: [2, 21, 13], mira: [1, 0, 0.5] },
    techo:    { pos: [-6, 13, 19], mira: [2, 3.5, 1.5] },
    cochera:  { pos: [15, 4.6, 11], mira: [9.6, 1.3, 0.5] },
    sol:      { pos: [30, 20, 34], mira: [0, 4, 0] },
    auto:     { pos: [16, 3.8, 9], mira: [9.2, 0.9, 2.2] }
  };
  function vista(nombre) {
    const v = VISTAS[nombre] || VISTAS.general;
    /* las posiciones son relativas a la casa: se rotan con ella */
    const rot = (a) => new T.Vector3(...a).applyAxisAngle(new T.Vector3(0, 1, 0), casa.rotation.y);
    /* en pantallas angostas (celular) la cámara se aleja para que quepa la escena */
    const m1 = rot(v.mira), p1 = rot(v.pos), k = camara.aspect < 1 ? 1 + (1 - camara.aspect) * 0.9 : 1;
    p1.sub(m1).multiplyScalar(k).add(m1);
    vuelo = { t: performance.now(), dur: 1100, p0: camara.position.clone(), p1, m0: controles.target.clone(), m1 };
  }
  function etiqueta(texto, pos, modo) {
    const el = document.createElement('span'); el.className = 'et3d'; el.textContent = texto;
    etiquetasDiv.appendChild(el); etiquetas.push({ el, pos: new T.Vector3(...pos), modo });
  }
  function actualizaEtiquetas() {
    const w = contenedor.clientWidth, h = contenedor.clientHeight, v = new T.Vector3();
    etiquetas.forEach((e) => {
      const ver = e.modo === 'interior' ? estado.interior : e.modo === 'auto' ? estado.auto : e.modo === 'bat' ? estado.bat > 0 : true;
      v.copy(e.pos); casa.localToWorld(v); v.project(camara);
      const fuera = v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1;
      e.el.style.opacity = ver && !fuera ? '1' : '0';
      e.el.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    });
  }

  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    if (!activo) return;
    const dt = Math.max(0, Math.min(0.05, (ahora - t0) / 1000)); t0 = ahora;   // el primer cuadro puede llegar con marca de tiempo anterior
    anim = anim.filter((f) => f(ahora));
    if (vuelo) {
      const u = Math.min(1, (ahora - vuelo.t) / vuelo.dur), e = ease(u);
      camara.position.lerpVectors(vuelo.p0, vuelo.p1, e); controles.target.lerpVectors(vuelo.m0, vuelo.m1, e);
      if (u >= 1) vuelo = null;
    }
    /* techo que sube (vista interior) */
    techoAlto += (techoAltoMeta - techoAlto) * Math.min(1, dt * 6);
    if (techoG) {
      techoG.position.y = techoAlto;
      const op = 1 - Math.min(1, techoAlto / 5) * 0.82;
      techoG.traverse((o) => { if (!o.isMesh) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.transparent) m.opacity = op; }); });
    }
    /* aparatos encendidos: ventiladores giran */
    Object.values(aparatos).forEach((a) => { if (a.encendido) a.gira.forEach((m) => { if (m.parent && m.parent.rotation.y === Math.PI / 4) m.rotation.z += dt * 9; else m.rotation.y += dt * 9; }); });
    /* flujo de energía */
    const vel = Math.min(0.5, 0.06 + estado.flujo_kW * 0.035);
    flujoG.visible = estado.flujo_kW > 0.01 && estado.N > 0;
    particulas.forEach((s) => { const u = (s.userData.u + dt * vel) % 1; s.userData.u = u < 0 || !Number.isFinite(u) ? 0 : u; s.position.copy(ruta.getPointAt(s.userData.u)); });
    if (pantInv) pantInv.emissiveIntensity = estado.flujo_kW > 0.01 ? 0.9 + 0.3 * Math.sin(ahora / 300) : 0.15;
    controles.update();
    renderer.render(escena, camara);
    actualizaEtiquetas();
  }

  /* ======================================================================
     API
     ====================================================================== */
  function init(el) {
    contenedor = el;
    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    el.appendChild(renderer.domElement);
    etiquetasDiv = document.createElement('div'); etiquetasDiv.className = 'et3d-capa'; el.appendChild(etiquetasDiv);
    escena = new T.Scene(); escena.fog = new T.Fog(0x9CC8F2, 70, 150);
    camara = new T.PerspectiveCamera(42, 1, 0.5, 400);
    camara.position.set(26, 18, 32);
    controles = new T.OrbitControls(camara, renderer.domElement);
    controles.enableDamping = true; controles.dampingFactor = 0.08; controles.maxPolarAngle = Math.PI * 0.48; controles.minDistance = 6; controles.maxDistance = 70;
    controles.target.set(2, 1.5, 0);
    controles.addEventListener('start', () => { vuelo = null; });
    construyeSuelo(); construyeSol(); construyeCasa(); construyeAparatos(); construyeCochera(); construyeFlujo();
    [['Sala', [-3.5, 1.4, 2.6], 'interior'], ['Cocina', [3.5, 1.9, 2.6], 'interior'], ['Recámara', [-3.5, 1.6, -2.4], 'interior'], ['Lavado', [3.5, 1.6, -2.4], 'interior'],
     ['Inversor', [8.3, 2.4, -0.7], 'siempre'], ['Baterías', [10.3, 1.6, -0.6], 'bat'], ['Cargador', [11.2, 1.9, 3.6], 'auto']].forEach(([t, p, m]) => etiqueta(t, p, m));
    actualizaSol(); dibujaCamino();
    /* clic en un aparato (sin arrastrar) */
    const ray = new T.Raycaster(), ptr = new T.Vector2(); let abajo = null;
    renderer.domElement.addEventListener('pointerdown', (e) => { abajo = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener('pointerup', (e) => {
      if (!abajo || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 6) return;
      const r = renderer.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camara);
      const hit = ray.intersectObjects([aparatosG, invG, batG, cargG, autoG], true).find((h) => h.object.userData.aparato || h.object.parent);
      const id = hit && (hit.object.userData.aparato || (hit.object.parent && hit.object.parent.userData.aparato));
      if (id && alAparato) alAparato(id);
    });
    renderer.domElement.addEventListener('pointermove', (e) => {
      const r = renderer.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camara);
      const hit = ray.intersectObjects([aparatosG], true)[0];
      renderer.domElement.style.cursor = hit ? 'pointer' : '';
    });
    const ajusta = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix(); };
    new ResizeObserver(ajusta).observe(el); ajusta();
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { activo = es[0].isIntersecting; }, { threshold: 0.01 }).observe(el);
    requestAnimationFrame(cuadro);
    vista('general');
  }

  window.Casa3D = {
    init,
    capacidad: () => ({ sur: capacidadSur, cochera: capacidadCoch, total: slots.length }),
    setPaneles(n) { const ant = estado.N; if (n === ant) return; dibujaPaneles(n, n < ant, Math.min(ant, slots.length)); },
    setInclinacion(b) { if (Math.abs(b - estado.beta) < 0.01) return; construyeTecho(b); actualizaSol(); },
    setOrientacion(g) { estado.gamma = g; casa.rotation.y = -g * RAD; actualizaSol(); },
    setSol(o) { const nuevoCamino = o.lat !== undefined && o.lat !== estado.lat || o.dia !== undefined && o.dia !== estado.dia; Object.assign(estado, o); actualizaSol(); if (nuevoCamino) dibujaCamino(); },
    estadoSol: () => ({ alt: estado.sol.alt, cos: estado.cosNow }),
    setAparato(id, on) {
      const a = aparatos[id]; if (!a) return; a.encendido = on;
      a.brillos.forEach((m) => { m.emissiveIntensity = on ? (id === 'focos' ? 1.4 : 0.95) : 0; });
      if (id === 'focos') luzFocos.intensity = on ? 0.9 : 0;
      if (on) { const g = a.g, s0 = g.scale.x || 1; const ini = performance.now(); anim.push((t) => { const u = Math.min(1, (t - ini) / 380); g.scale.setScalar(s0 * (1 + 0.18 * Math.sin(u * Math.PI))); return u < 1; }); }
    },
    setInversores(q) { estado.inv = q; dibujaInvBat(); },
    setBaterias(q) { estado.bat = q; dibujaInvBat(); },
    setAuto(on) { estado.auto = on; autoG.visible = on; cargG.visible = on; cargG.userData.brillo.emissiveIntensity = on ? 1 : 0; autoG.userData.faro.emissiveIntensity = on ? 0.6 : 0; },
    setFlujo(kW) { estado.flujo_kW = kW; },
    setInterior(on) { estado.interior = on; techoAltoMeta = on ? 6 : 0; techoG.traverse((o) => { if (o.isMesh) o.castShadow = !on; }); },
    vista,
    onAparato(cb) { alAparato = cb; }
  };
})();
