/* Solvectra · Casa en 3D del cotizador (Three.js r147, incluido en js/vendor).
   Ejes de la escena: +x = este, +y = arriba, +z = sur. Unidades en metros.
   La casa gira completa con la orientación; el sol se calcula en coordenadas del mundo.
   El edificio (casa, escuela, oficina o tienda) es intercambiable: cada uno se describe en EDIF
   (muros, techo, aparatos, equipo eléctrico, entorno, flujo, etiquetas y vistas). Lo común
   (suelo, cielo, sol, paneles, inversor, baterías y flujo de energía) se reutiliza.
   API: window.Casa3D (ver al final). */
(function () {
  'use strict';
  const T = window.THREE;
  const RAD = Math.PI / 180;
  const C = window.SVCalc;

  /* ---------- Colores ---------- */
  const COL = {
    pasto: 0x7DBF5A, banqueta: 0xE4DED2, muro: 0xFFF1DC, muroInt: 0xF6EBDD, piso: [0xC99A68, 0xE9EEF2, 0xD9C7E8, 0xCFEDE3],
    techo: 0xC8553D, techoBorde: 0x9E3F2C, marcoPanel: 0xC9D3DE, ventana: 0x9FD2F5, puerta: 0x0F4DBC,
    blanco: 0xF6F7F9, negro: 0x1D2330, gris: 0x8E99A8, azul: 0x0F4DBC, amarillo: 0xFFC22E, ambar: 0xF5A300, cian: 0x19C3E6
  };

  let renderer, escena, camara, controles, contenedor, etiquetasDiv, rosa;
  let matVentana, matFarol, luzFarol, cielo, estrellas, nubes = [], arboles = [], agua, tAgua;
  let casa, techoG, techoSurG, techoCochG, aparatosG, cocheraG, autoG, flujoG, solG, camino;
  let DEF = null;                      // definición del edificio actual (EDIF[tipo])
  let luzSol, luzHemi, luzFocos;
  const aparatos = {};                 // id → { g, brillo: [materiales], gira: [mallas], encendido }
  const etiquetas = [];                // { el, pos: Vector3, modo }
  let estado = { edificio: 'casa', N: 0, beta: 20, gamma: 0, lat: 23.2, dia: 79, hora: 11, interior: false, auto: false, inv: 1, bat: 1, flujo_kW: 0 };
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
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g2 = cv.getContext('2d');
    g2.fillStyle = '#6AB04A'; g2.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = Math.random(); g2.fillStyle = v < 0.5 ? 'rgba(98,170,70,.55)' : v < 0.85 ? 'rgba(150,205,105,.5)' : 'rgba(70,140,60,.5)'; g2.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 3); }
    const texPasto = new T.CanvasTexture(cv); texPasto.wrapS = texPasto.wrapT = T.RepeatWrapping; texPasto.repeat.set(26, 26); texPasto.encoding = T.sRGBEncoding;
    const suelo = new T.Mesh(new T.CircleGeometry(70, 64), mat(0xffffff, { map: texPasto, roughness: 1 }));
    suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; escena.add(suelo);
    /* rosa de los vientos (fija al mundo) */
    rosa = new T.Group();
    const anillo = new T.Mesh(new T.RingGeometry(15.6, 15.8, 96), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
    anillo.rotation.x = -Math.PI / 2; anillo.position.y = 0.02; rosa.add(anillo);
    [['N', 0, -16.8, '#0B2A5B'], ['S', 0, 16.8, '#F5A300'], ['E', 16.8, 0, '#0B2A5B'], ['O', -16.8, 0, '#0B2A5B']].forEach(([l, x, z, c]) => {
      const s = sprite(l, c); s.position.set(x, 0.9, z); rosa.add(s);
    });
    escena.add(rosa);
  }

  function construyeCasa() {
    const mMuro = mat(COL.muro), mMuroI = mat(COL.muroInt), mVent = matVentana = mat(COL.ventana, { roughness: 0.15, metalness: 0.2, emissive: 0xFFB54A, emissiveIntensity: 0 });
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
    /* zócalo de color, marcos de ventana, toldo y jardineras */
    const zoc = mat(0xC8553D, { roughness: 0.8 });
    caja(14.1, 0.45, 0.24, zoc, 0, 0.35, 5.02, casa); caja(14.1, 0.45, 0.24, zoc, 0, 0.35, -5.02, casa);
    caja(0.24, 0.45, 10.1, zoc, -7.02, 0.35, 0, casa); caja(0.24, 0.45, 10.1, zoc, 7.02, 0.35, 0, casa);
    const marco = mat(0xFFFFFF, { roughness: 0.5 });
    [[-5, 5.14], [3.8, 5.14], [5.8, 5.14]].forEach(([x, z]) => { caja(1.7, 0.1, 0.1, marco, x, 2.3, z, casa); caja(1.7, 0.1, 0.1, marco, x, 1.1, z, casa); });
    const toldo = new T.Mesh(new T.BoxGeometry(2.2, 0.08, 0.9), mat(0xFFC22E, { roughness: 0.6 }));
    toldo.position.set(-5, 2.55, 5.45); toldo.rotation.x = 0.35; toldo.castShadow = true; casa.add(toldo);
    caja(1.6, 0.12, 0.7, mat(0xF5A300), -1.4, 2.35, 5.35, casa);                          // marquesina sobre la puerta
    caja(0.12, 0.12, 0.12, mat(0xFFE9A8, { emissive: 0xFFC22E, emissiveIntensity: 0.6 }), -0.65, 2.0, 5.16, casa);   // lámpara de la entrada
    /* cochera: tres muros, frente abierto */
    cocheraG = new T.Group(); casa.add(cocheraG);
    caja(e, 2.8, 6, mMuro, 11.5, 1.4, 2, cocheraG);
    caja(4.5, 2.8, e, mMuro, 9.25, 1.4, -1, cocheraG);
    caja(4.5, 0.35, 0.25, mMuro, 9.25, 2.65, 5, cocheraG);   // dintel
  }

  /* Techo genérico: quita el anterior, deja que el edificio arme el suyo y vuelve a poner los paneles */
  function construyeTecho(betaGrados) {
    if (techoG) { casa.remove(techoG); techoG.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    techoG = new T.Group(); casa.add(techoG);
    techoSurG = null; techoCochG = null; slots = [];
    estado.beta = betaGrados;
    DEF.techo(betaGrados);
    techoG.position.y = techoAlto;
    if (estado.interior) techoG.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    dibujaPaneles(estado.N, true);
  }

  /* Casa: techo a dos aguas (cumbrera este-oeste: un faldón mira al sur) + losa plana de la cochera */
  function techoCasa(betaGrados) {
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
    calculaSlots(slant, largo);
  }

  /* Edificios de losa plana: pretil bajo y racks inclinados β que miran al sur, en filas separadas
     para que una fila no le haga sombra a la siguiente. */
  function techoPlano(o) {
    return function (betaGrados) {
      const b = betaGrados * RAD, w = o.x1 - o.x0, d = o.z1 - o.z0;
      techoCochG = new T.Group(); techoCochG.position.set((o.x0 + o.x1) / 2, o.H + 0.09, (o.z0 + o.z1) / 2);
      const mL = mat(o.losa || 0xC9CFD6, { roughness: 0.95, transparent: true, opacity: 1 }), mP = mat(o.pretil || 0xE9EDF2, { transparent: true, opacity: 1 });
      caja(w + 0.3, 0.18, d + 0.3, mL, 0, 0, 0, techoCochG);
      caja(w + 0.3, 0.35, 0.15, mP, 0, 0.26, d / 2 + 0.075, techoCochG); caja(w + 0.3, 0.35, 0.15, mP, 0, 0.26, -d / 2 - 0.075, techoCochG);
      caja(0.15, 0.35, d + 0.3, mP, w / 2 + 0.075, 0.26, 0, techoCochG); caja(0.15, 0.35, d + 0.3, mP, -w / 2 - 0.075, 0.26, 0, techoCochG);
      techoG.add(techoCochG);
      if (o.extra) o.extra(techoG);
      const pw = 1.30, pd = 2.38, gx = 0.12, pie = pd * Math.cos(b), alto = pd * Math.sin(b);
      const paso = pie + Math.max(0.7, alto * 1.5);
      const cols = Math.floor((w - 1.0 + gx) / (pw + gx)), x0 = -((cols * (pw + gx)) - gx) / 2 + pw / 2;
      for (let zc = d / 2 - 0.5 - pie / 2; zc - pie / 2 >= -d / 2 + 0.4; zc -= paso) {
        for (let c = 0; c < cols; c++) slots.push({ padre: 'coch', x: x0 + c * (pw + gx), z: zc, w: pw, d: pd, rot: b });
      }
      capacidadSur = slots.length; capacidadCoch = 0;
    };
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
  /* gira: [{ o: malla, eje: 'y' | 'z' }] — lo que da vueltas cuando el aparato está encendido */
  function registra(id, g, brillos = [], gira = []) { g.traverse((o) => { if (o.isMesh) o.userData.aparato = id; }); aparatos[id] = { g, brillos, gira, encendido: false }; aparatosG.add(g); }
  function matBrillo(color) { return mat(color, { emissive: color, emissiveIntensity: 0 }); }

  function construyeAparatos() {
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
    g.add(aspa); g.position.set(-3.6, 2.6, 2.6); registra('vtecho', g, [], [{ o: aspa, eje: 'y' }]);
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
    ap.position.set(0, 1.15, 0.05); g.add(ap); g.position.set(-6.2, 0.16, -1.2); g.rotation.y = Math.PI / 4; registra('vpie', g, [], [{ o: ap, eje: 'z' }]);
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
  }

  /* ---------- Equipo eléctrico: inversor, baterías, cargador y auto (posiciones en DEF.equipo) ---------- */
  let invG, batG, cargG, pantInv;
  function construyeEquipo() {
    const E = DEF.equipo, eq = new T.Group(); casa.add(eq);
    invG = new T.Group(); eq.add(invG);
    pantInv = matBrillo(0x19C3E6);
    batG = new T.Group(); eq.add(batG);
    cargG = new T.Group(); eq.add(cargG);
    const cg = matBrillo(0x2ECC71);
    caja(0.32, 0.45, 0.14, mat(0x2B2F36), 0, 0, 0, cargG); caja(0.18, 0.04, 0.02, cg, 0, 0.12, 0.075, cargG);
    cargG.position.set(...E.carg.p); cargG.rotation.y = E.carg.rot || 0; cargG.userData.brillo = cg;
    if (E.carg.poste) {   // pedestal en el estacionamiento
      const ps = caja(0.22, E.carg.p[1] - 0.05, 0.22, mat(0x5B6472), 0, 0, 0, null);
      ps.position.set(E.carg.p[0], (E.carg.p[1] - 0.05) / 2, E.carg.p[2]); eq.add(ps); ps.userData.aparato = 'auto';
      cargG.userData.poste = ps;
    }
    autoG = new T.Group(); eq.add(autoG);
    const carro = mat(0x2F80ED, { roughness: 0.35, metalness: 0.3 }), vidrio = mat(0x1C2A44, { roughness: 0.1, metalness: 0.4 }), llanta = mat(0x1D2330);
    caja(1.7, 0.55, 3.6, carro, 0, 0.6, 0, autoG); caja(1.5, 0.48, 1.9, vidrio, 0, 1.1, -0.15, autoG);
    [[-0.82, 1.15], [0.82, 1.15], [-0.82, -1.15], [0.82, -1.15]].forEach(([x, z]) => { const r = cilindro(0.33, 0.24, llanta, x, 0.33, z, autoG); r.rotation.z = Math.PI / 2; });
    const faro = matBrillo(0xFFF4D1); caja(0.4, 0.1, 0.04, faro, -0.5, 0.7, 1.81, autoG); caja(0.4, 0.1, 0.04, faro, 0.5, 0.7, 1.81, autoG);
    autoG.position.set(...E.auto.p); autoG.rotation.y = E.auto.rot || 0; autoG.userData.faro = faro;
    [autoG, cargG].forEach((g) => g.traverse((o) => { if (o.isMesh) o.userData.aparato = 'auto'; }));
    dibujaInvBat();
  }
  function dibujaInvBat() {
    if (!invG) return;
    const E = DEF.equipo;
    invG.clear(); batG.clear();
    for (let i = 0; i < estado.inv; i++) {
      const g = new T.Group();
      caja(0.48, 0.62, 0.2, mat(0xF6F7F9, { roughness: 0.4 }), 0, 0, 0, g); caja(0.2, 0.08, 0.02, pantInv, 0, 0.14, 0.11, g); caja(0.36, 0.03, 0.02, mat(0xFFC22E), 0, -0.2, 0.11, g);
      g.position.set(E.inv.p[0] + i * (E.inv.dx || 0.62), E.inv.p[1], E.inv.p[2]); invG.add(g);
    }
    for (let i = 0; i < estado.bat; i++) {
      const g = new T.Group(); const lb = matBrillo(0x2ECC71);
      caja(0.62, 1.05, 0.32, mat(0x6B7686, { roughness: 0.5 }), 0, 0, 0, g); caja(0.4, 0.04, 0.02, lb, 0, 0.36, 0.165, g);
      g.position.set(E.bat.p[0] + i * (E.bat.dx || 0.7), E.bat.p[1], E.bat.p[2]); g.userData.brillo = lb; batG.add(g);
    }
    invG.traverse((o) => { if (o.isMesh) o.userData.aparato = 'inversor'; });
    batG.traverse((o) => { if (o.isMesh) o.userData.aparato = 'baterias'; });
  }
  function aplicaAuto() {
    if (!autoG) return;
    const on = estado.auto;
    autoG.visible = on; cargG.visible = on; if (cargG.userData.poste) cargG.userData.poste.visible = on;
    cargG.userData.brillo.emissiveIntensity = on ? 1 : 0; autoG.userData.faro.emissiveIntensity = on ? 0.6 : 0;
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
    luzSol.intensity = s.alt > 0 ? 0.35 + 0.72 * Math.min(1, a * 1.6) : 0;
    luzHemi.intensity = 0.1 + 0.3 * Math.min(1, a * 2.2);
    /* color del cielo: noche → amanecer → día */
    const noche = new T.Color(0x0B1630), aurora = new T.Color(0xF2A65A), dia = new T.Color(0x9CC8F2);
    const c = new T.Color();
    if (s.alt <= 0) c.copy(noche).lerp(aurora, Math.max(0, 1 + s.alt / 0.12) * 0.35);
    else if (a < 0.25) c.copy(aurora).lerp(dia, a / 0.25);
    else c.copy(dia);
    escena.background = c; escena.fog.color.copy(c);
    /* noche: 0 de día, 1 de noche cerrada */
    const n = Math.min(1, Math.max(0, 1 - (s.alt + 0.05) / 0.2));
    const amanecer = s.alt > -0.05 && a < 0.3 ? 1 - Math.abs(a - 0.08) / 0.22 : 0;
    if (cielo) {
      const arr = new T.Color(0x3E8EE0).lerp(new T.Color(0x5A6FB0), Math.max(0, amanecer)).lerp(new T.Color(0x050B1E), n);
      const hor = new T.Color(0xBFE3FF).lerp(new T.Color(0xFFB070), Math.max(0, amanecer)).lerp(new T.Color(0x1A2B55), n);
      cielo.material.uniforms.arriba.value.copy(arr).convertSRGBToLinear();
      cielo.material.uniforms.horizonte.value.copy(hor).convertSRGBToLinear();
      escena.fog.color.copy(hor);
      estrellas.material.opacity = n * 0.9;
      nubes.mat.color.set(0xFFFFFF).lerp(new T.Color(0xFFC9A0), Math.max(0, amanecer) * 0.7).lerp(new T.Color(0x2A3A66), n);
    }
    const focosOn = DEF && DEF.luces.some((id) => aparatos[id] && aparatos[id].encendido);
    if (matVentana) matVentana.emissiveIntensity = n * (focosOn ? 1.1 : 0.3);
    if (matFarol) { matFarol.emissiveIntensity = 0.05 + n * 1.8; luzFarol.intensity = n * 2.4; }
    luzHemi.color.set(0xCFE5FF).lerp(new T.Color(0x5D73B8), n); luzHemi.groundColor.set(0x6D7F5A).lerp(new T.Color(0x1B2440), n);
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
    particulas = [];
    const p = DEF.flujo;
    ruta = new T.CatmullRomCurve3(p.map((a) => new T.Vector3(...a)), false, 'catmullrom', 0.1);
    const mp = new T.MeshBasicMaterial({ color: 0xFFC22E, transparent: true, opacity: 0.95 });
    for (let i = 0; i < 26; i++) { const s = new T.Mesh(new T.SphereGeometry(0.075, 10, 8), mp); s.userData.u = i / 26; flujoG.add(s); particulas.push(s); }
    const tubo = new T.Mesh(new T.TubeGeometry(ruta, 120, 0.025, 6, false), new T.MeshBasicMaterial({ color: 0xF5A300, transparent: true, opacity: 0.35 }));
    flujoG.add(tubo);
  }


  /* ======================================================================
     Vida: jardín, calle, alberca, árboles, nubes, cielo y estrellas
     ====================================================================== */
  function arbol(x, z, esc, padre) {
    const g = new T.Group(), tronco = mat(0x7A4E2D, { roughness: 0.9 });
    const verdes = [0x3FA34D, 0x5CBF60, 0x2E8B3E, 0x7BCB5B];
    cilindro(0.18 * esc, 1.6 * esc, tronco, 0, 0.8 * esc, 0, g, 8);
    const copa = new T.Group(); copa.position.y = 1.6 * esc;
    [[0, 0.9, 0, 1.15], [0.55, 0.55, 0.2, 0.8], [-0.5, 0.6, -0.15, 0.85], [0.1, 1.55, 0.05, 0.75]].forEach(([a, b, c, r], i) => {
      const m = new T.Mesh(new T.IcosahedronGeometry(r * esc, 1), mat(verdes[(i + Math.round(x)) & 3], { flatShading: true, roughness: 0.85 }));
      m.position.set(a * esc, b * esc, c * esc); m.castShadow = true; m.receiveShadow = true; copa.add(m);
    });
    g.add(copa); g.position.set(x, 0, z); g.userData.fase = Math.random() * 6.28; padre.add(g);
    arboles.push(copa);
    return g;
  }
  function construyeEntorno() {
    const ent = new T.Group(); casa.add(ent);
    /* calle, banqueta, cochera y andador */
    caja(90, 0.04, 6, mat(0x4A505B, { roughness: 0.95 }), 0, 0.02, 13.5, ent);
    caja(90, 0.1, 1.8, mat(0xE4DED2), 0, 0.05, 9.7, ent);
    const raya = mat(0xFFD34E, { roughness: 0.6 });
    for (let x = -42; x <= 42; x += 4) caja(2, 0.02, 0.18, raya, x, 0.05, 13.5, ent);
    caja(5, 0.1, 2, mat(0xC7CCD3), 9.25, 0.05, 7.9, ent);
    [6, 7.1, 8.2].forEach((z) => caja(1.1, 0.08, 0.7, mat(0xD8C7A8), -1.4, 0.06, z, ent));
    /* arbustos y flores al frente */
    const arb = [0x3FA34D, 0x2E8B3E, 0x5CBF60], flores = [0xFF6B9A, 0xFFC22E, 0xB57BFF, 0xFF7A45, 0xFFFFFF, 0x19C3E6];
    [-6.3, -3.4, 0.6, 2.4, 4.8, 6.4].forEach((x, i) => {
      const b = new T.Mesh(new T.IcosahedronGeometry(0.5, 1), mat(arb[i % 3], { flatShading: true }));
      b.position.set(x, 0.42, 5.75); b.scale.set(1.2, 0.85, 1); b.castShadow = true; ent.add(b);
      for (let k = 0; k < 6; k++) {
        const f = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), mat(flores[(i + k) % flores.length], { roughness: 0.6 }));
        f.position.set(x - 0.6 + Math.random() * 1.2, 0.2 + Math.random() * 0.15, 6.35 + Math.random() * 0.45); ent.add(f);
      }
    });
    /* buzón y farol de la calle */
    cilindro(0.05, 1, mat(0x5B6472), 0.4, 0.5, 8.5, ent, 8); caja(0.4, 0.3, 0.55, mat(0xE5484D, { roughness: 0.5 }), 0.4, 1.1, 8.5, ent);
    cilindro(0.08, 4.4, mat(0x2B2F36), -4.5, 2.2, 9.9, ent, 10);
    caja(0.9, 0.08, 0.08, mat(0x2B2F36), -4.1, 4.35, 9.9, ent);
    matFarol = mat(0xFFF1C9, { emissive: 0xFFC56B, emissiveIntensity: 0.05 });
    caja(0.42, 0.16, 0.3, matFarol, -3.7, 4.25, 9.9, ent);
    luzFarol = new T.PointLight(0xFFCB80, 0, 16, 1.6); luzFarol.position.set(-3.7, 4, 9.9); ent.add(luzFarol);
    /* alberca en el patio de atrás */
    caja(7, 0.3, 4.4, mat(0xEDE6D8), -2.2, 0.15, -9.6, ent);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
    x.fillStyle = '#3EC5E8'; x.fillRect(0, 0, 128, 128); x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 2;
    for (let i = 0; i < 9; i++) { x.beginPath(); for (let u = 0; u <= 128; u += 8) x.lineTo(u, 8 + i * 14 + Math.sin(u / 11 + i) * 4); x.stroke(); }
    tAgua = new T.CanvasTexture(cv); tAgua.wrapS = tAgua.wrapT = T.RepeatWrapping; tAgua.repeat.set(2, 1.3); tAgua.encoding = T.sRGBEncoding;
    agua = new T.Mesh(new T.PlaneGeometry(6.2, 3.6), mat(0xffffff, { map: tAgua, roughness: 0.08, metalness: 0.1, emissive: 0x19C3E6, emissiveIntensity: 0.12 }));
    agua.rotation.x = -Math.PI / 2; agua.position.set(-2.2, 0.31, -9.6); agua.receiveShadow = true; ent.add(agua);
    caja(1.1, 0.12, 1.9, mat(0xFFC22E), 2.4, 0.4, -9.4, ent);           // camastro
    /* seto al fondo y árboles */
    caja(36, 0.9, 0.8, mat(0x2E8B3E, { roughness: 0.9 }), 0, 0.45, -14.5, ent);
    [[-11.5, -3, 1.1], [-12.5, 4.5, 1.25], [-9.5, -11, 1.3], [5.5, -11.5, 1.05], [13.5, -6.5, 1.2], [15.5, 1.5, 1.0], [-14, 9.5, 1.15], [16, 7.5, 0.9]]
      .forEach(([ax, az, e]) => arbol(ax, az, e, ent));
    /* detalles de interior: tapete, cojines, colcha, planta */
    caja(2.8, 0.02, 1.9, mat(0xFFD166, { roughness: 1 }), -4, 0.17, 2.3, casa);
    caja(0.5, 0.35, 0.18, mat(0xFFC22E), -4.7, 0.82, 4.1, casa); caja(0.5, 0.35, 0.18, mat(0x19C3E6), -3.3, 0.82, 4.1, casa);
    caja(2.15, 0.08, 1.9, mat(0x8EC5FF), -4.6, 0.68, -3.1, casa); caja(1.6, 0.14, 0.45, mat(0xFFFFFF), -4.6, 0.72, -4.1, casa);
    cilindro(0.22, 0.4, mat(0xC8553D), -6.4, 0.36, 4.4, casa, 12);
    const hoja = new T.Mesh(new T.IcosahedronGeometry(0.42, 1), mat(0x3FA34D, { flatShading: true })); hoja.position.set(-6.4, 0.85, 4.4); hoja.castShadow = true; casa.add(hoja);
    caja(0.9, 0.04, 0.9, mat(0xF2F6F9), 4, 0.17, 2.6, casa);                       // tapete de cocina
  }

  function construyeCielo() {
    cielo = new T.Mesh(new T.SphereGeometry(170, 32, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { arriba: { value: new T.Color(0x3E8EE0) }, horizonte: { value: new T.Color(0xBFE3FF) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 arriba; uniform vec3 horizonte; varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); gl_FragColor = linearToOutputTexel(vec4(mix(horizonte, arriba, pow(h, 0.55)), 1.0)); }'
    }));
    escena.add(cielo);
    /* estrellas (solo se ven de noche) */
    const pts = [];
    for (let i = 0; i < 500; i++) { const a = Math.random() * 6.283, b = Math.acos(Math.random() * 0.95); pts.push(150 * Math.sin(b) * Math.cos(a), 150 * Math.cos(b), 150 * Math.sin(b) * Math.sin(a)); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    estrellas = new T.Points(geo, new T.PointsMaterial({ color: 0xFFFFFF, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    escena.add(estrellas);
    /* nubes que pasan */
    const mn = new T.MeshLambertMaterial({ color: 0xFFFFFF, flatShading: true, transparent: true, opacity: 0.95, fog: false });
    for (let i = 0; i < 8; i++) {
      const n = new T.Group();
      const k = 4 + (i % 3);
      for (let j = 0; j < k; j++) { const m = new T.Mesh(new T.IcosahedronGeometry(2 + Math.random() * 1.6, 1), mn); m.position.set(j * 2.4 - k * 1.2, Math.random() * 1.2, (Math.random() - 0.5) * 2.4); m.scale.y = 0.7; n.add(m); }
      n.position.set(-90 + i * 24 + Math.random() * 10, 26 + Math.random() * 10, -55 + Math.random() * 80);
      n.userData.v = 0.8 + Math.random() * 1.1; escena.add(n); nubes.push(n);
    }
    nubes.mat = mn;
  }

  /* ======================================================================
     Edificios: piezas reutilizables
     ====================================================================== */
  function luminarias(pts, y) {
    const g = new T.Group(), luz = matBrillo(0xFFF4D1), marco = mat(0xE9EDF2);
    pts.forEach(([x, z]) => { caja(1.3, 0.05, 0.36, marco, x, y + 0.03, z, g); caja(1.2, 0.02, 0.26, luz, x, y, z, g); });
    return { g, brillos: [luz] };
  }
  function ventiladores(pts, y) {
    const g = new T.Group(), gira = [], mG = mat(COL.gris), mA = mat(0xEDEDED);
    pts.forEach(([x, z]) => {
      const f = new T.Group(), aspa = new T.Group();
      cilindro(0.1, 0.25, mG, 0, 0.12, 0, f);
      for (let i = 0; i < 4; i++) { const a = caja(0.9, 0.02, 0.16, mA, 0.5, 0, 0, null); const piv = new T.Group(); piv.rotation.y = (i * Math.PI) / 2; piv.add(a); aspa.add(piv); }
      f.add(aspa); f.position.set(x, y, z); g.add(f); gira.push({ o: aspa, eje: 'y' });
    });
    return { g, gira };
  }
  function minisplits(pts) {
    const g = new T.Group(), fr = matBrillo(0x8EC5FF), mB = mat(COL.blanco, { roughness: 0.5 });
    pts.forEach(([x, y, z, r]) => { const u = new T.Group(); caja(1, 0.3, 0.24, mB, 0, 0, 0, u); caja(0.8, 0.03, 0.02, fr, 0, -0.1, 0.125, u); u.position.set(x, y, z); u.rotation.y = r || 0; g.add(u); });
    return { g, brillos: [fr] };
  }
  function monitores(pts) {
    const g = new T.Group(), mon = matBrillo(0x2F80ED), mN = mat(COL.negro, { roughness: 0.4 });
    pts.forEach(([x, y, z, r]) => { const u = new T.Group(); caja(0.62, 0.38, 0.04, mN, 0, 0, 0, u); caja(0.56, 0.32, 0.01, mon, 0, 0, 0.025, u); caja(0.08, 0.18, 0.08, mN, 0, -0.27, -0.02, u); u.position.set(x, y, z); u.rotation.y = r || 0; g.add(u); });
    return { g, brillos: [mon] };
  }
  /* Proyector colgado del techo y la superficie donde proyecta (se ilumina al encenderlo) */
  function proyector(p, rot, pan) {
    const g = new T.Group(), lente = matBrillo(0xCFE8FF), luzPan = matBrillo(0xEAF3FF), mB = mat(COL.blanco, { roughness: 0.5 });
    const c = new T.Group(); caja(0.42, 0.14, 0.34, mB, 0, 0, 0, c); cilindro(0.025, 0.3, mat(COL.gris), 0, 0.22, 0, c);
    const l = cilindro(0.06, 0.05, lente, 0.08, 0, 0.18, c); l.rotation.x = Math.PI / 2;
    c.position.set(...p); c.rotation.y = rot; g.add(c);
    const s = new T.Mesh(new T.PlaneGeometry(pan.w, pan.h), luzPan); s.position.set(...pan.p); s.rotation.y = pan.rot || 0; g.add(s);
    return { g, brillos: [lente, luzPan] };
  }
  function impresora(p) {
    const g = new T.Group(), led = matBrillo(0x19C3E6);
    caja(0.42, 0.26, 0.4, mat(0xDDE2E8, { roughness: 0.5 }), 0, 0, 0, g); caja(0.3, 0.02, 0.22, mat(COL.negro), 0, 0.14, -0.04, g); caja(0.1, 0.03, 0.02, led, 0.12, 0.06, 0.205, g);
    g.position.set(...p);
    return { g, brillos: [led] };
  }
  /* Refrigerador de exhibición (medidas de la ficha Imbera VR17: 0.72 × 1.89 × 0.67 m) con botellas detrás del cristal */
  function exhibidores(pts) {
    const g = new T.Group(), vidrio = mat(0xBFE9FF, { roughness: 0.1, transparent: true, opacity: 0.35, emissive: 0xBFE9FF, emissiveIntensity: 0 });
    const cuerpo = mat(0x2B2F36, { roughness: 0.5 }), copete = mat(0xF5A300), colores = [0xE5484D, 0x2F80ED, 0xFFC22E, 0x2ECC71, 0xFF7A45, 0x19C3E6];
    pts.forEach(([x, y, z, r]) => {
      const u = new T.Group();
      caja(0.72, 1.89, 0.05, cuerpo, 0, 0, -0.31, u); caja(0.05, 1.89, 0.67, cuerpo, -0.335, 0, 0, u); caja(0.05, 1.89, 0.67, cuerpo, 0.335, 0, 0, u);
      caja(0.72, 0.22, 0.67, cuerpo, 0, -0.835, 0, u); caja(0.72, 0.22, 0.67, copete, 0, 0.835, 0, u);
      [-0.45, 0, 0.45].forEach((yy, k) => { caja(0.62, 0.02, 0.55, mat(0xC9D3DE), 0, yy - 0.12, 0, u); for (let i = 0; i < 4; i++) cilindro(0.045, 0.2, mat(colores[(((i + k + Math.round(x)) % colores.length) + colores.length) % colores.length], { roughness: 0.3 }), -0.22 + i * 0.15, yy, 0.05, u, 10); });
      caja(0.64, 1.42, 0.02, vidrio, 0, 0.02, 0.33, u);
      u.position.set(x, y, z); u.rotation.y = r || 0; g.add(u);
    });
    return { g, brillos: [vidrio] };
  }
  function refrigerador(p, r) {
    const g = new T.Group(), led = matBrillo(0x19C3E6), mB = mat(COL.blanco, { roughness: 0.5 });
    caja(0.82, 1.85, 0.72, mB, 0, 0, 0, g); caja(0.05, 0.6, 0.04, mat(COL.gris), 0.32, 0.3, 0.38, g); caja(0.12, 0.05, 0.02, led, -0.25, 0.65, 0.37, g);
    g.position.set(...p); g.rotation.y = r || 0;
    return { g, brillos: [led] };
  }
  function microondas(p, r) {
    const g = new T.Group(), ven = matBrillo(0xFFC22E);
    caja(0.55, 0.32, 0.38, mat(COL.blanco, { roughness: 0.5 }), 0, 0, 0, g); caja(0.32, 0.22, 0.02, ven, -0.07, 0, -0.2, g);
    g.position.set(...p); g.rotation.y = r || 0;
    return { g, brillos: [ven] };
  }
  function cafetera(p, r) {
    const g = new T.Group(), cf = matBrillo(0xF5A300);
    caja(0.26, 0.36, 0.28, mat(COL.negro, { roughness: 0.4 }), 0, 0, 0, g); cilindro(0.08, 0.14, cf, 0, -0.06, -0.12, g);
    g.position.set(...p); g.rotation.y = r || 0;
    return { g, brillos: [cf] };
  }
  function bomba(p) {
    const g = new T.Group(), bb = matBrillo(0x19C3E6);
    cilindro(0.2, 0.42, mat(0x2F6FD6), 0, 0, 0, g); cilindro(0.08, 0.1, bb, 0, 0.26, 0, g);
    g.position.set(...p);
    return { g, brillos: [bb] };
  }
  const pon3 = (id, o) => registra(id, o.g, o.brillos || [], o.gira || []);

  /* Muros, pisos, puertas y ventanas de un edificio rectangular (los muros interiores van más bajos para ver desde arriba) */
  function muros(o) {
    const e = 0.2, H = o.H, w = o.x1 - o.x0, d = o.z1 - o.z0, cx = (o.x0 + o.x1) / 2, cz = (o.z0 + o.z1) / 2;
    const mM = mat(o.muro), mI = mat(o.muroInt || COL.muroInt);
    matVentana = mat(COL.ventana, { roughness: 0.15, metalness: 0.2, emissive: 0xFFB54A, emissiveIntensity: 0 });
    caja(w + 1.4, 0.12, d + 1.4, mat(COL.banqueta), cx, 0.06, cz, casa);
    (o.pisos || []).forEach(([a, b, c, dd, col]) => caja(c - a - 0.1, 0.04, dd - b - 0.1, mat(col, { roughness: 0.7 }), (a + c) / 2, 0.14, (b + dd) / 2, casa));
    if (!o.sinSur) caja(w, H, e, mM, cx, H / 2, o.z1, casa);
    caja(w, H, e, mM, cx, H / 2, o.z0, casa); caja(e, H, d, mM, o.x0, H / 2, cz, casa); caja(e, H, d, mM, o.x1, H / 2, cz, casa);
    (o.interiores || []).forEach(([a, b, c, dd]) => {
      const horiz = Math.abs(dd - b) < 0.01;
      caja(horiz ? Math.abs(c - a) : e, H * 0.92, horiz ? e : Math.abs(dd - b), mI, (a + c) / 2, H * 0.46, (b + dd) / 2, casa);
    });
    if (o.zoc) {
      const z = mat(o.zoc, { roughness: 0.8 });
      if (!o.sinSur) caja(w + 0.1, 0.45, 0.24, z, cx, 0.35, o.z1 + 0.02, casa);
      caja(w + 0.1, 0.45, 0.24, z, cx, 0.35, o.z0 - 0.02, casa); caja(0.24, 0.45, d + 0.1, z, o.x0 - 0.02, 0.35, cz, casa); caja(0.24, 0.45, d + 0.1, z, o.x1 + 0.02, 0.35, cz, casa);
    }
    const marco = mat(0xFFFFFF, { roughness: 0.5 });
    const hueco = (x, z, lado, ancho, alto, y, m) => {
      const fuera = 0.12, ns = lado === 's' || lado === 'n';
      const px = lado === 'e' ? o.x1 + fuera : lado === 'o' ? o.x0 - fuera : x, pz = lado === 's' ? o.z1 + fuera : lado === 'n' ? o.z0 - fuera : z;
      caja(ns ? ancho : 0.06, alto, ns ? 0.06 : ancho, m, px, y, pz, casa);
      return { px, pz, ns };
    };
    (o.ventanas || []).forEach(([x, z, lado, an]) => {
      const a = an || 1.5, h = hueco(x, z, lado, a, 1.1, 1.75, matVentana);
      [2.35, 1.15].forEach((yy) => caja(h.ns ? a + 0.2 : 0.1, 0.1, h.ns ? 0.1 : a + 0.2, marco, h.px, yy, h.pz, casa));
    });
    (o.puertas || []).forEach(([x, z, lado]) => hueco(x, z, lado, 1.1, 2.2, 1.1, mat(o.puerta || COL.puerta)));
    return { mM, e };
  }
  /* Cuarto eléctrico abierto al sur (inversor y baterías en el muro del fondo) */
  function cuartoElectrico(x0, x1, z0, z1, mM) {
    const e = 0.2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    caja(x1 - x0, 0.1, z1 - z0, mat(0xC7CCD3), cx, 0.05, cz, casa);
    caja(x1 - x0, 2.8, e, mM, cx, 1.4, z0, casa); caja(e, 2.8, z1 - z0, mM, x1, 1.4, cz, casa);
    caja(x1 - x0 + 0.3, 0.15, z1 - z0 + 0.3, mat(0xB8BEC7), cx + 0.1, 2.88, cz, casa);
  }
  function calle(ent, zc, xFarol) {
    caja(90, 0.04, 6, mat(0x4A505B, { roughness: 0.95 }), 0, 0.02, zc, ent);
    caja(90, 0.1, 1.8, mat(COL.banqueta), 0, 0.05, zc - 3.8, ent);
    const raya = mat(0xFFD34E, { roughness: 0.6 });
    for (let x = -42; x <= 42; x += 4) caja(2, 0.02, 0.18, raya, x, 0.05, zc, ent);
    const zf = zc - 3.6;
    cilindro(0.08, 4.4, mat(0x2B2F36), xFarol, 2.2, zf, ent, 10);
    caja(0.9, 0.08, 0.08, mat(0x2B2F36), xFarol + 0.4, 4.35, zf, ent);
    matFarol = mat(0xFFF1C9, { emissive: 0xFFC56B, emissiveIntensity: 0.05 });
    caja(0.42, 0.16, 0.3, matFarol, xFarol + 0.8, 4.25, zf, ent);
    luzFarol = new T.PointLight(0xFFCB80, 0, 16, 1.6); luzFarol.position.set(xFarol + 0.8, 4, zf); ent.add(luzFarol);
  }
  function estacionamiento(ent, x0, x1, z0, z1, rayas) {
    caja(x1 - x0, 0.05, z1 - z0, mat(0x4A505B, { roughness: 0.95 }), (x0 + x1) / 2, 0.03, (z0 + z1) / 2, ent);
    const b = mat(0xF6F7F9);
    rayas.forEach(([x, za, zb]) => caja(0.08, 0.02, zb - za, b, x, 0.065, (za + zb) / 2, ent));
  }
  function arbustos(ent, xs, z) {
    const arb = [0x3FA34D, 0x2E8B3E, 0x5CBF60];
    xs.forEach((x, i) => { const m = new T.Mesh(new T.IcosahedronGeometry(0.5, 1), mat(arb[i % 3], { flatShading: true })); m.position.set(x, 0.42, z); m.scale.set(1.2, 0.85, 1); m.castShadow = true; ent.add(m); });
  }
  function silla(x, z, r, m) { const g = new T.Group(); caja(0.42, 0.05, 0.42, m, 0, 0.46, 0, g); caja(0.42, 0.42, 0.05, m, 0, 0.68, 0.2, g); caja(0.05, 0.44, 0.05, mat(COL.gris), 0, 0.22, 0, g); g.position.set(x, 0.14, z); g.rotation.y = r || 0; casa.add(g); }


  /* ---------------- Aula: un salón con aire por ductos, dos proyectores y tres lámparas cuadradas ---------------- */
  function construyeAula() {
    const H = 3.0;
    const { mM } = muros({
      x0: -5.5, x1: 5.5, z0: -4, z1: 4, H, muro: 0xEEF1F5, zoc: 0x0F4DBC,
      pisos: [[-5.5, -4, 5.5, 4, 0xE6EBF1]],
      puertas: [[4.2, 4, 's']], ventanas: [[-3.6, 4, 's'], [-0.8, 4, 's'], [0, -1.6, 'o'], [0, 1.6, 'o']]
    });
    caja(12.4, 0.12, 2.2, mat(COL.banqueta), 0, 0.06, 5.6, casa);
    cuartoElectrico(5.5, 9.5, -4, -0.6, mM);
    const mMesa = mat(0xF4F6F8, { roughness: 0.5 }), mG = mat(COL.gris), mSilla = mat(0x2F80ED, { roughness: 0.6 }), mMad = mat(0xB98B62);
    /* mesas en filas mirando al frente (norte) */
    [-3.0, -1.0, 1.0, 3.0].forEach((x) => [-1.3, 0.25, 1.8].forEach((z) => {
      caja(1.5, 0.05, 0.55, mMesa, x, 0.78, z, casa); caja(0.05, 0.62, 0.5, mG, x - 0.7, 0.47, z, casa); caja(0.05, 0.62, 0.5, mG, x + 0.7, 0.47, z, casa);
      silla(x - 0.38, z + 0.55, 0, mSilla); silla(x + 0.38, z + 0.55, 0, mSilla);
    }));
    /* pizarrón al frente y escritorio del profesor */
    caja(4.0, 1.35, 0.06, mat(0xC9D3DE), 0, 1.65, -3.86, casa);
    caja(1.6, 0.75, 0.7, mMad, -3.6, 0.52, -2.7, casa); silla(-3.6, -3.25, Math.PI, mat(0x2B2F36));
    /* bocinas en el muro del frente (sin dato de consumo) */
    [-2.4, 2.4].forEach((x) => { caja(0.26, 0.4, 0.2, mat(COL.negro, { roughness: 0.4 }), x, 2.45, -3.8, casa); cilindro(0.07, 0.02, mat(0x5B6472), x, 2.4, -3.69, casa).rotation.x = Math.PI / 2; });
    /* proyectores: uno hacia el pizarrón (frente) y otro hacia la pantalla del fondo */
    const p1 = proyector([0, 2.72, -0.6], Math.PI, { p: [0, 1.65, -3.82], w: 3.4, h: 1.15 });
    caja(2.8, 1.25, 0.04, mat(0xDDE3EA), 1.6, 1.75, 3.88, casa);
    const p2 = proyector([1.6, 2.72, 1.2], 0, { p: [1.6, 1.75, 3.85], w: 2.6, h: 1.1, rot: Math.PI });
    const gp = new T.Group(); gp.add(p1.g); gp.add(p2.g); pon3('proy', { g: gp, brillos: [...p1.brillos, ...p2.brillos] });
    /* tres lámparas cuadradas de 60 × 60 cm en el techo */
    { const g = new T.Group(), luz = matBrillo(0xFFF4D1), marco = mat(0xE9EDF2);
      [[-3, 0.2], [0, 0.2], [3, 0.2]].forEach(([x, z]) => { caja(0.66, 0.05, 0.66, marco, x, H - 0.06, z, g); caja(0.58, 0.02, 0.58, luz, x, H - 0.09, z, g); });
      pon3('lum', { g, brillos: [luz] }); }
    /* laptop del profesor y panel de control con botones iluminados */
    { const g = new T.Group(), pant = matBrillo(0x2F80ED), boton = matBrillo(0xFFC22E);
      caja(0.36, 0.02, 0.25, mat(0x5B6472), -3.85, 0.91, -2.65, g);
      const tapa = caja(0.36, 0.24, 0.015, mat(0x2B2F36), -3.85, 1.03, -2.79, g); tapa.rotation.x = -0.25;
      const scr = caja(0.32, 0.2, 0.005, pant, -3.85, 1.03, -2.78, g); scr.rotation.x = -0.25;
      caja(0.34, 0.08, 0.22, mat(0xE9EDF2), -3.2, 0.94, -2.6, g);
      [-0.1, 0, 0.1].forEach((dx) => caja(0.06, 0.02, 0.06, boton, -3.2 + dx, 0.99, -2.6, g));
      pon3('laptop', { g, brillos: [pant, boton] }); }
    /* aire por ductos: rejillas en el techo, ducto por el muro oeste y unidad paquete afuera */
    { const g = new T.Group(), rej = matBrillo(0x8EC5FF), mR = mat(0xDDE2E8), gira = [];
      [[-3, -2], [3, -2], [-3, 2.4], [3, 2.4]].forEach(([x, z]) => { caja(0.55, 0.04, 0.55, mR, x, H - 0.06, z, g); for (let k = -1; k <= 1; k++) caja(0.42, 0.015, 0.05, rej, x, H - 0.09, z + k * 0.13, g); });
      caja(1.6, 0.4, 0.5, mat(0xB8C2CF, { roughness: 0.6 }), -6.2, 2.55, -1, g);
      caja(1.3, 1.05, 1.5, mat(0xC9D0D9, { roughness: 0.5 }), -7.6, 0.66, -1, g);
      caja(1.3, 0.08, 1.5, mat(0x9AA6B5), -7.6, 0.08, -1, g);
      cilindro(0.48, 0.06, mat(0x2B2F36), -7.6, 1.2, -1, g, 20);
      const aspa = new T.Group(); for (let i = 0; i < 3; i++) { const piv = new T.Group(); piv.rotation.y = (i * 2 * Math.PI) / 3; piv.add(caja(0.42, 0.02, 0.12, mat(0x8A96A6), 0.22, 0, 0, null)); aspa.add(piv); }
      aspa.position.set(-7.6, 1.25, -1); g.add(aspa); gira.push({ o: aspa, eje: 'y' });
      pon3('aire', { g, brillos: [rej], gira }); }
    /* exterior */
    const ent = new T.Group(); casa.add(ent);
    estacionamiento(ent, 6, 12.4, 1, 9.4, [[8.2, 3, 8.6], [10.8, 3, 8.6]]);
    calle(ent, 14.2, -4);
    caja(34, 0.9, 0.8, mat(0x2E8B3E, { roughness: 0.9 }), 0, 0.45, -9.5, ent);
    arbustos(ent, [-4.6, -2.4, 1.2], 7.2);
    [[-10.5, -3, 1.2], [-11, 6, 1.1], [-4, -8, 1.25], [5, -8, 1.1], [14.5, -4, 1.2], [15, 5.5, 1.05], [-13, 11, 1.0]].forEach(([x, z, k]) => arbol(x, z, k, ent));
  }

  /* ---------------- Escuela: cuatro aulas en fila, pasillo techado, cancha y cooperativa ---------------- */
  function construyeEscuela() {
    const H = 3.2;
    const { mM } = muros({
      x0: -13, x1: 13, z0: -4, z1: 4, H, muro: 0xF6EEDF, zoc: 0x0F4DBC,
      pisos: [[-13, -4, -7, 4, 0xE9EEF2], [-7, -4, 0, 4, 0xF2E6D3], [0, -4, 7, 4, 0xF2E6D3], [7, -4, 13, 4, 0xDCE9F7]],
      interiores: [[-7, -4, -7, 4], [0, -4, 0, 4], [7, -4, 7, 4]],
      puertas: [[-8, 4, 's'], [-1.2, 4, 's'], [5.8, 4, 's'], [11.9, 4, 's']],
      ventanas: [[-11, 4, 's'], [-5.2, 4, 's'], [-3, 4, 's'], [1.8, 4, 's'], [4, 4, 's'], [9, 4, 's'], [-10.5, -4, 'n'], [9, -4, 'n'], [11.4, -4, 'n'], [0, 0, 'o'], [0, 1.8, 'e']]
    });
    /* pasillo techado (la losa del pasillo sube con el techo en la vista interior) */
    caja(27.4, 0.12, 2.6, mat(COL.banqueta), 0, 0.06, 5.3, casa);
    [-12.6, -8.4, -4.2, 0, 4.2, 8.4, 12.6].forEach((x) => caja(0.25, 3.0, 0.25, mat(0xF6EEDF), x, 1.5, 6.4, casa));
    cuartoElectrico(13, 17, -4, -0.6, mM);
    const mMad = mat(0xB98B62), mG = mat(COL.gris), mSilla = mat(0x2F80ED, { roughness: 0.6 }), mB = mat(COL.blanco, { roughness: 0.5 });
    /* dos salones iguales */
    [[-3.5, 'lum1', 'proy1', 'vent1'], [3.5, 'lum2', 'proy2', 'vent2']].forEach(([cx, lum, proy, vent]) => {
      [-2.1, -0.7, 0.7, 2.1].forEach((c) => [-0.4, 1.0, 2.4].forEach((r) => {
        caja(0.6, 0.04, 0.42, mMad, cx + c, 0.74, r, casa); caja(0.5, 0.6, 0.04, mG, cx + c, 0.44, r - 0.18, casa);
        silla(cx + c, r + 0.5, 0, mSilla);
      }));
      caja(1.2, 0.75, 0.6, mMad, cx - 1.8, 0.52, -2.7, casa);
      caja(3.4, 1.4, 0.06, mat(0xC9D3DE), cx, 1.75, -3.86, casa);
      pon3(proy, proyector([cx, 2.8, -0.2], Math.PI, { p: [cx, 1.75, -3.82], w: 3.1, h: 1.2 }));
      pon3(lum, luminarias([[cx - 1.7, -1.9], [cx + 1.7, -1.9], [cx - 1.7, 1.9], [cx + 1.7, 1.9]], 3.08));
      pon3(vent, ventiladores([[cx - 1.8, 0.4], [cx + 1.8, 0.4]], 2.85));
    });
    /* laboratorio de cómputo */
    [-2.0, 1.2].forEach((z) => { caja(4.8, 0.05, 0.75, mB, 10, 0.76, z, casa); caja(4.6, 0.7, 0.05, mG, 10, 0.4, z - 0.3, casa); [8.2, 9.1, 10, 10.9, 11.8].forEach((x) => silla(x, z + 0.75, 0, mSilla)); });
    pon3('pcs', monitores([8.2, 9.1, 10, 10.9, 11.8].flatMap((x) => [[x, 1.12, -2.15, 0], [x, 1.12, 1.05, 0]])));
    pon3('mlab', minisplits([[8.6, 2.6, -3.85, 0], [11.4, 2.6, -3.85, 0]]));
    pon3('lum3', luminarias([[8.5, -1.9], [11.5, -1.9], [8.5, 1.9], [11.5, 1.9]], 3.08));
    /* dirección */
    caja(1.5, 0.75, 0.7, mMad, -10, 0.52, -2.4, casa); silla(-10, -1.7, 0, mat(0x2B2F36));
    silla(-10.5, -0.2, Math.PI, mSilla); silla(-9.5, -0.2, Math.PI, mSilla);
    pon3('pcdir', monitores([[-10, 1.22, -2.55, 0]]));
    caja(0.7, 0.75, 0.5, mG, -12.4, 0.52, -3.3, casa); pon3('impr', impresora([-12.4, 1.03, -3.3]));
    pon3('mdir', minisplits([[-8.2, 2.6, -3.85, 0]]));
    caja(0.5, 0.8, 1.6, mMad, -12.6, 0.54, 1.4, casa); pon3('cafe', cafetera([-12.6, 1.12, 1.0], Math.PI / 2));
    pon3('lum4', luminarias([[-11.5, 0], [-8.5, 0]], 3.08));
    /* patio: cancha, asta bandera y cooperativa */
    const ent = new T.Group(); casa.add(ent);
    caja(12, 0.06, 5.6, mat(0x3C7FC9, { roughness: 0.8 }), 2, 0.05, 9.6, ent);
    const linea = mat(0xF6F7F9);
    caja(12, 0.02, 0.08, linea, 2, 0.09, 6.84, ent); caja(12, 0.02, 0.08, linea, 2, 0.09, 12.36, ent); caja(0.08, 0.02, 5.6, linea, 2, 0.09, 9.6, ent);
    caja(0.08, 0.02, 5.6, linea, -3.96, 0.09, 9.6, ent); caja(0.08, 0.02, 5.6, linea, 7.96, 0.09, 9.6, ent);
    [[-3.6, 1], [7.6, -1]].forEach(([x, s]) => { cilindro(0.07, 3.1, mG, x, 1.55, 9.6, ent, 8); caja(0.06, 0.9, 1.3, mB, x + s * 0.25, 3.0, 9.6, ent); caja(0.5, 0.03, 0.03, mat(0xFF7A45), x + s * 0.5, 2.7, 9.6, ent); });
    cilindro(0.05, 6.5, mat(0xC9D3DE), -5.6, 3.25, 7.6, ent, 8);
    [[0x2E8B57, 0], [0xFFFFFF, 0.42], [0xC8102E, 0.84]].forEach(([c, dx]) => caja(0.42, 0.85, 0.03, mat(c, { side: T.DoubleSide }), -5.35 + dx, 6.0, 7.6, ent));
    const mK = mat(0xFFF4D1);
    caja(3.2, 0.1, 2.6, mat(COL.banqueta), -9.5, 0.05, 9.6, ent);
    caja(3.2, 2.6, 0.15, mK, -9.5, 1.3, 8.3, ent); caja(0.15, 2.6, 2.6, mK, -11.1, 1.3, 9.6, ent); caja(0.15, 2.6, 2.6, mK, -7.9, 1.3, 9.6, ent);
    caja(3.6, 0.14, 3.0, mat(0xF5A300), -9.5, 2.67, 9.7, ent); caja(3.2, 1.0, 0.45, mat(0x0F4DBC), -9.5, 0.5, 10.75, ent);
    pon3('exh', exhibidores([[-10.5, 1.07, 8.75, 0]]));
    pon3('micro', microondas([-8.7, 1.16, 10.7], Math.PI));
    estacionamiento(ent, 14, 20.4, 0.9, 9.6, [[15.2, 3, 8], [17.8, 3, 8], [20.3, 3, 8]]);
    calle(ent, 17.2, -4.5);
    caja(44, 0.9, 0.8, mat(0x2E8B3E, { roughness: 0.9 }), 0, 0.45, -10.5, ent);
    arbustos(ent, [-12, -10.6, 12.2], 5.4);
    [[-17, -5, 1.2], [-17.5, 6, 1.1], [-11, -8.5, 1.25], [3, -8.5, 1.1], [13, -8, 1.2], [20, -6, 1.05], [23.5, 4, 1.15], [-18, 12.5, 1.0]].forEach(([x, z, k]) => arbol(x, z, k, ent));
  }

  /* ---------------- Oficina: fachada de vidrio, área abierta, sala de juntas y estacionamiento ---------------- */
  function construyeOficina() {
    const H = 3.4;
    const { mM } = muros({
      x0: -9, x1: 9, z0: -6, z1: 6, H, muro: 0xE9EDF2, muroInt: 0xF4F6F8, zoc: 0x5B6472, sinSur: true,
      pisos: [[-3, -6, 5, 6, 0xE3E8EE], [5, -2, 9, 6, 0xE3E8EE], [5, -6, 9, -2, 0xF2E6D3], [-9, 1, -3, 6, 0xEDE3D6], [-9, -6, -3, 1, 0xDCE9F7]],
      interiores: [[-3, -6, -3, 6], [-9, 1, -3, 1], [5, -6, 5, -2], [5, -2, 9, -2]],
      ventanas: [[-6, -6, 'n'], [0, -6, 'n'], [2.6, -6, 'n'], [7, -6, 'n'], [0, -3, 'o'], [0, 3.5, 'o'], [0, 2, 'e']]
    });
    /* fachada sur de vidrio */
    caja(18, 0.5, 0.2, mat(0x5B6472), 0, 0.25, 6, casa);
    caja(18.2, 0.6, 0.25, mat(0x0B2A5B), 0, H - 0.3, 6, casa);
    caja(17.8, H - 1.1, 0.08, matVentana, 0, 0.5 + (H - 1.1) / 2, 6, casa);
    for (let x = -9; x <= 9.01; x += 2) caja(0.08, H - 1.1, 0.14, mat(0x2B2F36), x, 0.5 + (H - 1.1) / 2, 6.02, casa);
    caja(1.6, 2.4, 0.1, mat(0x0B2A5B, { roughness: 0.3 }), -6, 1.32, 6.08, casa);
    caja(3, 0.12, 1.4, mat(0x0B2A5B), -6, 2.75, 6.8, casa);
    cuartoElectrico(9, 13, -6, -2.6, mM);
    const mMad = mat(0xB98B62), mG = mat(COL.gris), mBl = mat(0xF4F6F8, { roughness: 0.5 }), mSilla = mat(0x2B2F36);
    /* área de trabajo */
    const xs = [-1.6, 1.0, 3.6, 6.4], zs = [0.4, 3.4];
    xs.forEach((x) => zs.forEach((z) => { caja(1.4, 0.05, 0.7, mBl, x, 0.78, z, casa); caja(0.05, 0.64, 0.6, mG, x - 0.65, 0.46, z, casa); caja(0.05, 0.64, 0.6, mG, x + 0.65, 0.46, z, casa); silla(x, z + 0.75, 0, mSilla); }));
    pon3('pcs', monitores(xs.flatMap((x) => zs.map((z) => [x, 1.14, z - 0.15, 0]))));
    caja(0.9, 0.75, 0.6, mG, -2.3, 0.52, -5.5, casa); pon3('impr', impresora([-2.3, 1.03, -5.5]));
    caja(2, 0.45, 0.8, mat(0x5D7FB3), 1.6, 0.36, -5.3, casa); caja(2, 0.45, 0.2, mat(0x5D7FB3), 1.6, 0.7, -5.65, casa);
    pon3('mtrab', minisplits([[0.2, 2.85, -5.85, 0], [3.4, 2.85, -5.85, 0]]));
    pon3('lumt', luminarias(xs.flatMap((x) => [[x, 0.6], [x, 3.6]]), H - 0.12));
    /* sala de juntas */
    caja(3.4, 0.06, 1.4, mMad, -6, 0.79, -2.6, casa); caja(2.6, 0.62, 0.5, mG, -6, 0.45, -2.6, casa);
    [-7.1, -6, -4.9].forEach((x) => { silla(x, -3.65, Math.PI, mSilla); silla(x, -1.55, 0, mSilla); });
    pon3('proy', proyector([-6, 3.1, -2.6], -Math.PI / 2, { p: [-8.86, 1.85, -2.6], w: 2.4, h: 1.35, rot: Math.PI / 2 }));
    pon3('mjun', minisplits([[-6, 2.85, -5.85, 0]]));
    pon3('lumj', luminarias([[-6, -4.2], [-6, -1.0]], H - 0.12));
    /* recepción */
    caja(2.6, 1.05, 0.6, mBl, -6, 0.66, 2.4, casa); caja(2.7, 0.06, 0.7, mat(0x0B2A5B), -6, 1.2, 2.4, casa);
    pon3('pcrec', monitores([[-6.5, 1.56, 2.3, Math.PI]]));
    caja(2, 0.45, 0.8, mat(0x8EC5FF), -6.4, 0.36, 5.1, casa); caja(2, 0.45, 0.2, mat(0x8EC5FF), -6.4, 0.7, 5.45, casa);
    pon3('lumr', luminarias([[-6, 2.6], [-6, 4.8]], H - 0.12));
    /* cocineta */
    caja(3.6, 0.9, 0.6, mat(0xDCD3C4), 7, 0.59, -5.55, casa);
    pon3('refri', refrigerador([8.45, 1.07, -2.9], -Math.PI / 2));
    pon3('micro', microondas([5.9, 1.2, -5.55], Math.PI));
    pon3('cafe', cafetera([6.9, 1.22, -5.5], Math.PI));
    caja(1, 0.75, 1, mMad, 6.6, 0.52, -3.7, casa);
    /* exterior: plaza, jardineras, señal, estacionamiento y calle */
    const ent = new T.Group(); casa.add(ent);
    caja(18.4, 0.08, 4.2, mat(COL.banqueta), 0, 0.05, 8.3, ent);
    [-2.4, 2.2, 6.4].forEach((x) => { caja(2.4, 0.5, 0.9, mat(0xC9CFD6), x, 0.25, 9.0, ent); arbustos(ent, [x - 0.6, x + 0.6], 9.0); });
    caja(0.5, 2.4, 1.4, mat(0x0B2A5B), -7.8, 1.2, 9.2, ent); caja(0.52, 0.18, 1.42, mat(0xFFC22E), -7.8, 1.9, 9.2, ent);
    estacionamiento(ent, 10, 18.4, -1.6, 9.4, [[12.8, 0, 8], [15.6, 0, 8], [18.3, 0, 8]]);
    calle(ent, 15.6, 3.5);
    caja(40, 0.9, 0.8, mat(0x2E8B3E, { roughness: 0.9 }), 0, 0.45, -11.5, ent);
    [[-13.5, -4, 1.2], [-13.5, 6, 1.1], [-6, -10, 1.25], [4, -10, 1.1], [15, -9.5, 1.2], [21, -3, 1.05], [22, 8, 1.15], [-14, 11.5, 1.0]].forEach(([x, z, k]) => arbol(x, z, k, ent));
  }

  /* ---------------- Tienda: aparador al frente, anaqueles, refrigeradores de exhibición y bodega ---------------- */
  function construyeTienda() {
    const H = 3.8;
    const { mM } = muros({
      x0: -6, x1: 6, z0: -5, z1: 5, H, muro: 0xF7EBD3, zoc: 0xC8553D, sinSur: true,
      pisos: [[-6, -1.5, 6, 5, 0xF2F4F7], [-6, -5, 6, -1.5, 0xD9CFC2]],
      interiores: [[-6, -1.5, 3, -1.5], [4.2, -1.5, 6, -1.5]],
      puertas: [[0, -5, 'n']], ventanas: [[0, 2, 'o'], [0, -3.2, 'e']]
    });
    /* aparador, letrero y toldo */
    caja(12, 0.45, 0.2, mat(0xC8553D), 0, 0.23, 5, casa);
    caja(11.8, 2.45, 0.08, matVentana, 0, 0.45 + 1.225, 5, casa);
    for (let x = -6; x <= 6.01; x += 2) caja(0.08, 2.45, 0.14, mat(0x2B2F36), x, 1.68, 5.02, casa);
    caja(12, H - 2.9, 0.2, mM, 0, 2.9 + (H - 2.9) / 2, 5, casa);
    caja(12.4, 0.8, 0.12, mat(0xF5A300), 0, 3.35, 5.18, casa); caja(12.4, 0.12, 0.13, mat(0x0F4DBC), 0, 2.97, 5.19, casa);
    caja(1.8, 2.4, 0.1, mat(0x0B2A5B, { roughness: 0.3 }), 2.4, 1.32, 5.08, casa);
    for (let i = 0; i < 6; i++) { const t = new T.Mesh(new T.BoxGeometry(2.07, 0.06, 1.3), mat(i % 2 ? 0xFFFFFF : 0x0F4DBC, { roughness: 0.6 })); t.position.set(-5.17 + i * 2.07, 2.72, 5.7); t.rotation.x = 0.35; t.castShadow = true; casa.add(t); }
    cuartoElectrico(6, 10, -5, -1.6, mM);
    const mG = mat(COL.gris), colores = [0xE5484D, 0x2F80ED, 0xFFC22E, 0x2ECC71, 0xFF7A45, 0xB57BFF, 0x19C3E6];
    /* anaqueles con productos */
    [-2.4, 0.6].forEach((x, u) => {
      caja(0.55, 1.7, 4.2, mat(0xDCE3EA), x, 0.99, 1.6, casa);
      [-1, 1].forEach((sd) => [0.55, 1.05, 1.55].forEach((y, k) => { for (let i = 0; i < 7; i++) caja(0.18, 0.3, 0.46, mat(colores[(i + k * 2 + u * 3 + (sd > 0 ? 1 : 0)) % colores.length], { roughness: 0.6 }), x + sd * 0.36, y + 0.14, -0.2 + i * 0.6, casa); }));
    });
    pon3('exh', exhibidores([[5.55, 1.1, 0.0, -Math.PI / 2], [5.55, 1.1, 0.8, -Math.PI / 2], [5.55, 1.1, 1.6, -Math.PI / 2]]));
    /* caja */
    caja(2, 1.0, 0.7, mat(0xF4F6F8, { roughness: 0.5 }), -4.4, 0.64, 3.0, casa); caja(2.1, 0.06, 0.8, mat(0x0F4DBC), -4.4, 1.17, 3.0, casa);
    pon3('pccaja', monitores([[-4.8, 1.53, 2.85, Math.PI]]));
    pon3('vent', ventiladores([[-1, 0.8], [2.4, 2.8]], 3.5));
    pon3('mven', minisplits([[-4.2, 3.0, -1.36, 0]]));
    pon3('lumv', luminarias([[-3.8, 0.4], [-0.9, 0.4], [2.2, 0.4], [-3.8, 3.6], [-0.9, 3.6], [2.2, 3.6]], H - 0.12));
    /* bodega */
    pon3('lumb', luminarias([[-3, -3.3], [2, -3.3]], H - 0.12));
    const carton = mat(0xC9A36B, { roughness: 0.9 });
    [[-5, -4.3], [-4.2, -4.3], [-3.4, -4.3], [-5, -3.5], [-4.2, -3.5]].forEach(([x, z], i) => { caja(0.7, 0.6, 0.7, carton, x, 0.44, z, casa); if (i < 3) caja(0.7, 0.6, 0.7, carton, x, 1.05, z, casa); });
    pon3('bomba', bomba([5.3, 0.35, -4.4]));
    /* exterior */
    const ent = new T.Group(); casa.add(ent);
    estacionamiento(ent, -6, 12, 6.4, 11.6, [[-3, 7, 11.2], [0, 7, 11.2], [3, 7, 11.2], [6, 7, 11.2], [9, 7, 11.2], [12, 7, 11.2]]);
    calle(ent, 16, -8.5);
    caja(36, 0.9, 0.8, mat(0x2E8B3E, { roughness: 0.9 }), 0, 0.45, -10.5, ent);
    arbustos(ent, [-7.2, -7.4], -2);
    [[-10.5, -3, 1.2], [-11, 6.5, 1.1], [-4, -8.5, 1.25], [6, -8.5, 1.1], [14.5, -5, 1.2], [16, 4, 1.05], [-13, 12, 1.0]].forEach(([x, z, k]) => arbol(x, z, k, ent));
  }

  /* ======================================================================
     Cámara, etiquetas y bucle
     ====================================================================== */
  const VISTAS_CASA = {
    general:  { pos: [19, 14, 24], mira: [2, 1.5, 0] },
    interior: { pos: [2, 21, 13], mira: [1, 0, 0.5] },
    techo:    { pos: [-6, 13, 19], mira: [2, 3.5, 1.5] },
    cochera:  { pos: [9.6, 3.4, 12.5], mira: [9.4, 1.2, -0.4] },   // de frente a la cochera: se ven el inversor y las baterías
    sol:      { pos: [30, 20, 34], mira: [0, 4, 0] },
    auto:     { pos: [16, 3.8, 9], mira: [9.2, 0.9, 2.2] }
  };
  function vista(nombre) {
    const V = DEF.vistas, v = V[nombre] || V.general;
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
    /* zonas ocupadas por los controles de la escena: arriba (producción y botones) y abajo (barra de la hora) */
    const limArriba = w < 600 ? 116 : 60, limAbajo = h - (h < 500 ? 96 : 104);
    etiquetas.forEach((e) => {
      const ver = e.modo === 'interior' ? estado.interior : e.modo === 'auto' ? estado.auto : e.modo === 'bat' ? estado.bat > 0 : true;
      v.copy(e.pos); casa.localToWorld(v); v.project(camara);
      e.x = ((v.x + 1) / 2) * w; e.y = ((1 - v.y) / 2) * h;
      e.ok = ver && !(v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1);
    });
    /* si dos etiquetas se enciman, la de abajo se recorre hacia abajo */
    const puestas = [];
    etiquetas.filter((e) => e.ok).sort((a, b) => a.y - b.y).forEach((e) => {
      const ew = e.el.offsetWidth || 60, eh = e.el.offsetHeight || 22;
      for (let k = 0; k < 4; k++) {
        const choca = puestas.find((p) => Math.abs(p.x - e.x) < (p.w + ew) / 2 + 4 && Math.abs(p.y - e.y) < eh + 3);
        if (!choca) break;
        e.y = choca.y + eh + 3;
      }
      puestas.push({ x: e.x, y: e.y, w: ew });
      if (e.y - eh < limArriba || e.y > limAbajo) e.ok = false;
    });
    etiquetas.forEach((e) => {
      e.el.style.opacity = e.ok ? '1' : '0';
      e.el.style.transform = `translate(-50%,-100%) translate(${e.x}px, ${e.y}px)`;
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
      const op = 1 - Math.min(1, techoAlto / 5) * 0.93;
      techoG.traverse((o) => { if (!o.isMesh) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.transparent) m.opacity = op; }); });
    }
    /* aparatos encendidos: ventiladores giran */
    Object.values(aparatos).forEach((a) => { if (a.encendido) a.gira.forEach((r) => { r.o.rotation[r.eje] += dt * 9; }); });
    /* flujo de energía */
    const vel = Math.min(0.5, 0.06 + estado.flujo_kW * 0.035);
    if (flujoG) flujoG.visible = estado.flujo_kW > 0.01 && estado.N > 0;
    particulas.forEach((s) => { const u = (s.userData.u + dt * vel) % 1; s.userData.u = u < 0 || !Number.isFinite(u) ? 0 : u; s.position.copy(ruta.getPointAt(s.userData.u)); });
    if (pantInv) pantInv.emissiveIntensity = estado.flujo_kW > 0.01 ? 0.9 + 0.3 * Math.sin(ahora / 300) : 0.15;
    const tt = ahora / 1000;
    arboles.forEach((c) => { const f = c.parent.userData.fase; c.rotation.z = Math.sin(tt * 0.9 + f) * 0.035; c.rotation.x = Math.cos(tt * 0.7 + f) * 0.02; });
    nubes.forEach((nb) => { nb.position.x += dt * nb.userData.v; if (nb.position.x > 100) nb.position.x = -100; });
    if (tAgua && agua) { tAgua.offset.x = (tt * 0.03) % 1; tAgua.offset.y = Math.sin(tt * 0.6) * 0.02; agua.material.emissiveIntensity = 0.1 + 0.05 * Math.sin(tt * 2); }
    controles.update();
    renderer.render(escena, camara);
    actualizaEtiquetas();
  }

  /* ======================================================================
     Catálogo de edificios
     ====================================================================== */
  const EDIF = {
    casa: {
      construye() { construyeCasa(); construyeEntorno(); construyeAparatos(); },
      techo: techoCasa, luces: ['focos'], luz: { p: [-3, 2.5, 2.5], d: 9 }, luzFocos: 0.9, sombra: 20, rosa: 1,
      equipo: { inv: { p: [8.0, 1.75, -0.78], dx: 0.62 }, bat: { p: [10.0, 0.66, -0.7], dx: 0.7 }, carg: { p: [11.3, 1.3, 3.6], rot: -Math.PI / 2 }, auto: { p: [9.1, 0.1, 2.4] } },
      flujo: [[3, 4.3, 2.6], [7.6, 3.2, 2.4], [8, 3.0, -0.6], [8, 1.8, -0.6], [10.4, 1.2, -0.6], [8, 1.2, -0.6], [7.2, 1.2, -0.6], [6.6, 1.2, -3.6]],
      etiquetas: [['Sala', [-3.5, 1.4, 2.6], 'interior'], ['Cocina', [3.5, 1.9, 2.6], 'interior'], ['Recámara', [-3.5, 1.6, -2.4], 'interior'], ['Lavado', [3.5, 1.6, -2.4], 'interior'],
        ['Inversor', [8.3, 2.4, -0.7], 'siempre'], ['Baterías', [10.3, 1.6, -0.6], 'bat'], ['Cargador', [11.2, 1.9, 3.6], 'auto']],
      vistas: VISTAS_CASA
    },
    aula: {
      construye: construyeAula,
      techo: techoPlano({ x0: -5.5, x1: 5.5, z0: -4, z1: 4, H: 3.0 }),
      luces: ['lum'], luz: { p: [0, 2.5, 0], d: 12 }, luzFocos: 1.1, sombra: 20, rosa: 1,
      equipo: { inv: { p: [6.0, 1.75, -3.78], dx: 0.62 }, bat: { p: [7.7, 0.66, -3.7], dx: 0.62 }, carg: { p: [7.0, 1.2, 2.4], rot: Math.PI / 2, poste: true }, auto: { p: [9.5, 0.1, 5.6] } },
      flujo: [[0, 4.4, 0], [4.5, 4.0, -2], [6.3, 2.6, -3.6], [6.3, 1.8, -3.6], [8.0, 1.2, -3.6], [6.3, 1.2, -3.6], [5.6, 1.2, -3.2], [3.5, 1.2, -2]],
      etiquetas: [['Aula', [0, 1.9, 0.9], 'interior'], ['Aire acondicionado', [-7.6, 2.1, -1], 'interior'],
        ['Inversor', [6.5, 2.4, -3.6], 'siempre'], ['Baterías', [8.3, 1.6, -3.6], 'bat'], ['Cargador', [7.0, 1.9, 2.4], 'auto']],
      vistas: { general: { pos: [19, 13, 24], mira: [0, 1.5, 0.5] }, interior: { pos: [0.5, 19, 11.5], mira: [0, 0, 0.4] }, techo: { pos: [-8, 12, 17], mira: [0, 3.2, 0] },
        cochera: { pos: [12, 4.4, 6.5], mira: [7.2, 1.3, -3] }, sol: { pos: [30, 20, 34], mira: [0, 4, 0] }, auto: { pos: [16, 4.2, 13], mira: [9.5, 0.9, 5.6] } }
    },
    escuela: {
      construye: construyeEscuela,
      techo: techoPlano({ x0: -13, x1: 13, z0: -4, z1: 4, H: 3.2, extra: (tg) => caja(26.8, 0.16, 2.7, mat(0xC9CFD6, { transparent: true, opacity: 1 }), 0, 3.08, 5.3, tg) }),
      luces: ['lum1', 'lum2', 'lum3', 'lum4'], luz: { p: [0, 2.6, 0], d: 22 }, luzFocos: 1.3, sombra: 30, rosa: 1.55,
      equipo: { inv: { p: [13.5, 1.75, -3.78], dx: 0.62 }, bat: { p: [15.2, 0.66, -3.7], dx: 0.66 }, carg: { p: [14.5, 1.2, 3.0], rot: Math.PI / 2, poste: true }, auto: { p: [16.5, 0.1, 5.6] } },
      flujo: [[0, 4.6, 0], [11, 4.2, -2], [13.8, 2.6, -3.5], [13.8, 1.8, -3.5], [15.8, 1.2, -3.5], [13.8, 1.2, -3.5], [12.8, 1.2, -3.2], [10, 1.2, -2.5]],
      etiquetas: [['Dirección', [-10, 1.6, 0], 'interior'], ['Salón 1', [-3.5, 1.6, 0.3], 'interior'], ['Salón 2', [3.5, 1.6, 0.3], 'interior'], ['Laboratorio', [10, 1.7, -0.4], 'interior'], ['Cooperativa', [-9.5, 3.3, 9.6], 'interior'],
        ['Inversor', [14.1, 2.4, -3.6], 'siempre'], ['Baterías', [15.9, 1.6, -3.5], 'bat'], ['Cargador', [14.5, 1.9, 3.0], 'auto']],
      vistas: { general: { pos: [30, 21, 37], mira: [2, 1.5, 2] }, interior: { pos: [0, 31, 15], mira: [0, 0, 0.5] }, techo: { pos: [-14, 17, 25], mira: [0, 3.5, 0] },
        cochera: { pos: [22, 4.8, 8], mira: [15, 1.4, -2.5] }, sol: { pos: [42, 28, 46], mira: [0, 4, 0] }, auto: { pos: [23.5, 4.4, 13.5], mira: [16.3, 0.9, 5] } }
    },
    oficina: {
      construye: construyeOficina,
      techo: techoPlano({ x0: -9, x1: 9, z0: -6, z1: 6, H: 3.4, pretil: 0x0B2A5B }),
      luces: ['lumt', 'lumj', 'lumr'], luz: { p: [0, 2.8, 0], d: 18 }, luzFocos: 1.2, sombra: 26, rosa: 1.3,
      equipo: { inv: { p: [9.5, 1.75, -5.78], dx: 0.62 }, bat: { p: [11.2, 0.66, -5.7], dx: 0.66 }, carg: { p: [11.0, 1.2, 1.0], rot: Math.PI / 2, poste: true }, auto: { p: [14.2, 0.1, 4.2] } },
      flujo: [[0, 4.8, 0], [8, 4.3, -3.5], [9.8, 2.6, -5.5], [9.8, 1.8, -5.5], [11.8, 1.2, -5.5], [9.8, 1.2, -5.5], [8.8, 1.2, -5.0], [6, 1.2, -3]],
      etiquetas: [['Área de trabajo', [2.5, 1.7, 2], 'interior'], ['Sala de juntas', [-6, 1.6, -2.6], 'interior'], ['Recepción', [-6, 1.8, 3.8], 'interior'], ['Cocineta', [7, 1.7, -4], 'interior'],
        ['Inversor', [10.1, 2.4, -5.6], 'siempre'], ['Baterías', [11.9, 1.6, -5.5], 'bat'], ['Cargador', [11.0, 1.9, 1.0], 'auto']],
      vistas: { general: { pos: [26, 18, 32], mira: [2, 1.5, 1] }, interior: { pos: [1, 27, 15], mira: [0.5, 0, 0.5] }, techo: { pos: [-10, 15, 22], mira: [0, 3.8, 0] },
        cochera: { pos: [18, 4.8, 4], mira: [11, 1.4, -4.5] }, sol: { pos: [38, 24, 42], mira: [0, 4, 0] }, auto: { pos: [21.5, 4.4, 12], mira: [14.2, 0.9, 4.2] } }
    },
    tienda: {
      construye: construyeTienda,
      techo: techoPlano({ x0: -6, x1: 6, z0: -5, z1: 5, H: 3.8 }),
      luces: ['lumv', 'lumb'], luz: { p: [0, 3.2, 1], d: 13 }, luzFocos: 1.1, sombra: 20, rosa: 1,
      equipo: { inv: { p: [6.5, 1.75, -4.78], dx: 0.62 }, bat: { p: [8.2, 0.66, -4.7], dx: 0.62 }, carg: { p: [10.5, 1.2, 7.0], rot: 0, poste: true }, auto: { p: [10.5, 0.1, 9.4], rot: Math.PI } },
      flujo: [[0, 5.0, 0], [5, 4.6, -2.5], [6.8, 2.6, -4.6], [6.8, 1.8, -4.6], [8.6, 1.2, -4.6], [6.8, 1.2, -4.6], [6.0, 1.2, -4.0], [4, 1.2, -2]],
      etiquetas: [['Piso de venta', [0.6, 2.0, 1.4], 'interior'], ['Caja', [-4.4, 2.1, 3.0], 'interior'], ['Bodega', [0, 1.8, -3.3], 'interior'],
        ['Inversor', [6.9, 2.4, -4.6], 'siempre'], ['Baterías', [8.8, 1.6, -4.6], 'bat'], ['Cargador', [10.5, 1.9, 7.0], 'auto']],
      vistas: { general: { pos: [20, 14, 26], mira: [2, 1.5, 1] }, interior: { pos: [1, 21, 12], mira: [0.5, 0, 0.6] }, techo: { pos: [-8, 13, 18], mira: [0, 4, 0] },
        cochera: { pos: [13, 4.6, 6], mira: [8, 1.3, -3.5] }, sol: { pos: [30, 20, 34], mira: [0, 4, 0] }, auto: { pos: [18, 4.4, 15.5], mira: [10.5, 0.9, 8.6] } }
    }
  };

  function limpiaEdificio() {
    if (!casa) return;
    escena.remove(casa);
    casa.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      ms.forEach((m) => { if (m === matPanel || m === matMarco) return; if (m.map && m.map !== texPanel) m.map.dispose(); m.dispose(); });
    });
    etiquetas.forEach((e) => e.el.remove()); etiquetas.length = 0;
    Object.keys(aparatos).forEach((k) => delete aparatos[k]);
    arboles = []; particulas = []; listaPaneles = []; slots = [];
    agua = null; tAgua = null; matFarol = null; luzFarol = null; matVentana = null; luzFocos = null;
    techoG = null; techoSurG = null; techoCochG = null; invG = null; batG = null; cargG = null; autoG = null; cocheraG = null; flujoG = null; ruta = null;
  }
  function construyeEdificio(tipo) {
    limpiaEdificio();
    estado.edificio = EDIF[tipo] ? tipo : 'casa'; DEF = EDIF[estado.edificio];
    casa = new T.Group(); casa.rotation.y = -estado.gamma * RAD; escena.add(casa);
    aparatosG = new T.Group(); casa.add(aparatosG);
    DEF.construye();
    luzFocos = new T.PointLight(0xFFE2A8, 0, DEF.luz.d, 1.6); luzFocos.position.set(...DEF.luz.p); casa.add(luzFocos);
    construyeTecho(estado.beta);
    construyeEquipo(); aplicaAuto();
    construyeFlujo();
    DEF.etiquetas.forEach(([t, p, m]) => etiqueta(t, p, m));
    if (rosa) rosa.scale.setScalar(DEF.rosa || 1);
    const sc = luzSol.shadow.camera, r = DEF.sombra || 20; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.updateProjectionMatrix();
    actualizaSol();
  }

  /* ======================================================================
     API
     ====================================================================== */
  function init(el, tipo) {
    contenedor = el;
    if (tipo) estado.edificio = tipo;
    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
    el.appendChild(renderer.domElement);
    etiquetasDiv = document.createElement('div'); etiquetasDiv.className = 'et3d-capa'; el.appendChild(etiquetasDiv);
    escena = new T.Scene(); escena.fog = new T.Fog(0x9CC8F2, 70, 150);
    camara = new T.PerspectiveCamera(42, 1, 0.5, 400);
    camara.position.set(26, 18, 32);
    controles = new T.OrbitControls(camara, renderer.domElement);
    controles.enableDamping = true; controles.dampingFactor = 0.08; controles.maxPolarAngle = Math.PI * 0.48; controles.minDistance = 6; controles.maxDistance = 70;
    controles.target.set(2, 1.5, 0);
    controles.addEventListener('start', () => { vuelo = null; });
    construyeSuelo(); construyeCielo(); construyeSol();
    construyeEdificio(estado.edificio);
    dibujaCamino();
    /* clic en un aparato (sin arrastrar) */
    const ray = new T.Raycaster(), ptr = new T.Vector2(); let abajo = null;
    renderer.domElement.addEventListener('pointerdown', (e) => { abajo = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener('pointerup', (e) => {
      if (!abajo || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 6) return;
      const r = renderer.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camara);
      const hit = ray.intersectObjects([aparatosG, invG, batG, cargG, autoG].filter(Boolean), true).find((h) => h.object.userData.aparato || h.object.parent);
      const id = hit && (hit.object.userData.aparato || (hit.object.parent && hit.object.parent.userData.aparato));
      if (id && alAparato) alAparato(id);
    });
    renderer.domElement.addEventListener('pointermove', (e) => {
      const r = renderer.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camara);
      const hit = aparatosG ? ray.intersectObjects([aparatosG], true)[0] : null;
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
    setOrientacion(g) { estado.gamma = g; if (casa) casa.rotation.y = -g * RAD; actualizaSol(); },
    setSol(o) { const nuevoCamino = o.lat !== undefined && o.lat !== estado.lat || o.dia !== undefined && o.dia !== estado.dia; Object.assign(estado, o); actualizaSol(); if (nuevoCamino) dibujaCamino(); },
    estadoSol: () => ({ alt: estado.sol.alt, cos: estado.cosNow }),
    setEdificio(tipo) { if (tipo === estado.edificio && DEF) return; construyeEdificio(tipo); },
    setAparato(id, on) {
      const a = aparatos[id]; if (!a) return; a.encendido = on;
      const esLuz = DEF.luces.includes(id);
      a.brillos.forEach((m) => { m.emissiveIntensity = on ? (esLuz ? 1.4 : 0.95) : 0; });
      if (esLuz) { const alguna = DEF.luces.some((k) => aparatos[k] && aparatos[k].encendido); if (luzFocos) luzFocos.intensity = alguna ? (DEF.luzFocos || 0.9) : 0; actualizaSol(); }
      if (on) { const g = a.g, s0 = g.scale.x || 1; const ini = performance.now(); anim.push((t) => { const u = Math.min(1, (t - ini) / 380); g.scale.setScalar(s0 * (1 + 0.18 * Math.sin(u * Math.PI))); return u < 1; }); }
    },
    setInversores(q) { estado.inv = q; dibujaInvBat(); },
    setBaterias(q) { estado.bat = q; dibujaInvBat(); },
    setAuto(on) { estado.auto = on; aplicaAuto(); },
    setFlujo(kW) { estado.flujo_kW = kW; },
    setInterior(on) { estado.interior = on; techoAltoMeta = on ? 6 : 0; techoG.traverse((o) => { if (o.isMesh) o.castShadow = !on; }); },
    vista,
    onAparato(cb) { alAparato = cb; }
  };
})();
