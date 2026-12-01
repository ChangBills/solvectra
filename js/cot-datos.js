/* Solvectra · Datos del cotizador 3D.
   Reglas: nada inventado. Cada dato lleva su fuente y su sello:
     oficial   = publicado por una fuente oficial o de referencia
     excel     = del archivo del proyecto CALCULOS_PROYECTO_CARGADOR_BWD.xlsx (dato del cliente)
     supuesto  = supuesto de diseño editable («Por confirmar»)
     nd        = dato no disponible
   Se guarda como JS (no JSON) para que funcione también abriendo el archivo sin servidor. */
window.SV_DATOS = {
  fuentes: {
    excel: 'CALCULOS_PROYECTO_CARGADOR_BWD.xlsx (archivo del proyecto, entregado el 24 nov 2026)',
    cfe: 'Tabla de consumos de aparatos de la CFE, reproducida por Conermex: conermex.com.mx/webinar/tabla-consumos-CFE.pdf (consultada el 24 nov 2026)',
    hsp: 'Promedio nacional de irradiación de 5.5 kWh/m²·día citado en «Estimación de recurso solar usando el software PVGIS», ANES 2022, repositorio CONAHCYT (consultado el 24 nov 2026)',
    epson: 'Epson PowerLite E20, manual del usuario, «Especificaciones eléctricas del proyector»: 345 W en modo Alta y 235 W en modo ECO a 100–120 V (files.support.epson.com, consultado el 1 dic 2026)',
    hp: 'HP LaserJet Pro M404dn (W1A53A), especificaciones del fabricante: 495 W imprimiendo y 5.5 W en espera (hp.com, consultado el 1 dic 2026)',
    imbera: 'Imbera VR17 Inverter, ficha técnica: consumo de 2.403 kWh cada 24 h y compresor de 255 W (consultado el 1 dic 2026). En el cotizador: 255 W × 9.42 h equivalentes = 2.403 kWh/día',
    tecnolite: 'Tecnolite T8-LED120/18W/40, ficha técnica: tubo LED T8 de 18 W y 120 cm (consultado el 1 dic 2026). Cada luminaria del dibujo lleva 2 tubos'
  },

  /* ---------- Catálogo (del Excel del proyecto) ---------- */
  catalogo: {
    inversor: {
      marca: 'Growatt', modelo: 'MIN10000TLX2',
      potencia_kW: 10, tension_V: 550,               // «Voltaje nominal (V)» en el Excel
      precio: 13801,
      proveedor: null, enlace: null, fecha: null,    // por confirmar
      no_disponible: ['Ventana MPPT', 'Tensión máxima de entrada', 'Corriente máxima por entrada', 'Número de MPPT']
    },
    panel: {
      marca: 'Leapton', modelo: 'LP210210M66NB 730 W',
      potencia_W: 730, tension_V: 49.4,               // «Voltaje nominal (V)» en el Excel
      precio: 79848.53 / 34,                          // precio de tarima de 34 piezas ÷ 34 (Excel)
      precio_nota: 'Tarima de 34 piezas: $79,848.53 ÷ 34',
      proveedor: null, enlace: null, fecha: null,
      no_disponible: ['Voc', 'Isc', 'Coeficiente de temperatura', 'Dimensiones (el dibujo 3D usa 2.38 × 1.30 m, por confirmar)']
    },
    bateria: {
      marca: 'Epcom Power Line by Ritar', modelo: 'RES39220K',
      energia_kWh: 20, tension_V: 51.2,
      precio: 53011.59,
      proveedor: null, enlace: null, fecha: null,
      no_disponible: ['Profundidad de descarga recomendada', 'Corriente máxima de descarga', 'Ciclos de vida']
    },
    cargador: {
      marca: 'BWD', modelo: 'Cargador de pared 7 kW',
      potencia_kW: 7, tension_V: 220,
      precio: 6800,
      proveedor: null, enlace: null, fecha: null,
      no_disponible: []
    },
    auto: { marca: 'BYD', modelo: 'Mini Dolphin', bateria_kWh: 30 }   // en el Excel aparece como «BYW Mini Dolphin»
  },

  /* ---------- Supuestos (editables) ---------- */
  supuestos: {
    instalacion: { v: 0.40, sello: 'excel', txt: 'Instalación y mano de obra = 40 % del equipo (Excel)' },
    iva:         { v: 0.16, sello: 'excel', txt: 'IVA 16 % (Excel)' },
    tarifa:      { v: 4.067, sello: 'excel', txt: 'Tarifa usada en el Excel para el costo de carga del auto; reemplázala por la de tu recibo' },
    hsp:         { v: 5.5, sello: 'oficial', txt: 'Promedio nacional (ANES 2022); usa el de tu ciudad si lo tienes' },
    pr:          { v: 0.80, sello: 'supuesto', txt: 'Rendimiento global del sistema (pérdidas por temperatura, cables, suciedad e inversor)' },
    dod:         { v: 0.90, sello: 'supuesto', txt: 'Fracción de la batería que se usa; confirmar con la ficha del fabricante' },
    vida:        { v: 25, sello: 'supuesto', txt: 'Años del horizonte de la gráfica de retorno (sin degradación ni cambios de tarifa)' },
    latitud:     { v: 23.2, sello: 'supuesto', txt: 'Latitud de Mazatlán, Sin.; cámbiala por la de tu ubicación' }
  },

  /* ---------- Aparatos por cuarto (potencia y uso típico de la tabla CFE) ----------
     h = horas al día; para usos semanales se convierte con las horas al mes de la tabla ÷ 30. */
  cuartos: [
    { id: 'sala', nombre: 'Sala' },
    { id: 'cocina', nombre: 'Cocina' },
    { id: 'recamara', nombre: 'Recámara' },
    { id: 'lavado', nombre: 'Cuarto de lavado' }
  ],
  aparatos: [
    { id: 'tv',       cuarto: 'sala',     nombre: 'TV color 32–43 pulg',            W: 250,  h: 6,     n: 1, on: true },
    { id: 'focos',    cuarto: 'sala',     nombre: 'Focos fluorescentes (8 de 15 W)', W: 120,  h: 5,     n: 1, on: true },
    { id: 'vtecho',   cuarto: 'sala',     nombre: 'Ventilador de techo',             W: 65,   h: 8,     n: 1, on: true },
    { id: 'refri',    cuarto: 'cocina',   nombre: 'Refrigerador 14–16 pies³',        W: 290,  h: 8,     n: 1, on: true },
    { id: 'micro',    cuarto: 'cocina',   nombre: 'Horno de microondas',             W: 1200, h: 0.25,  n: 1, on: true },
    { id: 'licua',    cuarto: 'cocina',   nombre: 'Licuadora mediana potencia',      W: 400,  h: 0.17,  n: 1, on: true },
    { id: 'cafe',     cuarto: 'cocina',   nombre: 'Cafetera',                        W: 750,  h: 1,     n: 1, on: false },
    { id: 'mini',     cuarto: 'recamara', nombre: 'Minisplit 1 ton',                 W: 1160, h: 8,     n: 1, on: true },
    { id: 'compu',    cuarto: 'recamara', nombre: 'Equipo de cómputo',               W: 300,  h: 4,     n: 1, on: true },
    { id: 'vpie',     cuarto: 'recamara', nombre: 'Ventilador de pedestal',          W: 70,   h: 8,     n: 1, on: false },
    { id: 'lavadora', cuarto: 'lavado',   nombre: 'Lavadora automática',             W: 400,  h: 32 / 30, n: 1, on: true },
    { id: 'plancha',  cuarto: 'lavado',   nombre: 'Plancha',                         W: 1000, h: 24 / 30, n: 1, on: true },
    { id: 'bomba',    cuarto: 'lavado',   nombre: 'Bomba de agua',                   W: 400,  h: 10 / 30, n: 1, on: true }
  ],

  /* ---------- Edificios (tipo de cliente) ----------
     La casa usa la tabla de la CFE con sus horas. En escuela, oficina y tienda las potencias vienen de la
     CFE o de la ficha del fabricante (campo f) y las horas de uso son un supuesto «Por confirmar». */
  edificios: {
    casa:    { nombre: 'Casa', tu: 'tu casa', la: 'la casa', horas: 'cfe' },
    escuela: {
      nombre: 'Escuela', tu: 'tu escuela', la: 'la escuela', horas: 'supuesto',
      cuartos: [
        { id: 'salon1', nombre: 'Salón 1' }, { id: 'salon2', nombre: 'Salón 2' },
        { id: 'lab', nombre: 'Laboratorio de cómputo' }, { id: 'direccion', nombre: 'Dirección' }, { id: 'coop', nombre: 'Cooperativa' }
      ],
      aparatos: [
        { id: 'lum1',  cuarto: 'salon1',    ico: 'lum',   f: 'tecnolite', nombre: 'Luminarias LED (8 tubos de 18 W)',   W: 144,  h: 7,    n: 1,  on: true },
        { id: 'proy1', cuarto: 'salon1',    ico: 'proy',  f: 'epson',     nombre: 'Proyector',                          W: 345,  h: 3,    n: 1,  on: true },
        { id: 'vent1', cuarto: 'salon1',    ico: 'vtecho', f: 'cfe',      nombre: 'Ventiladores de techo',              W: 65,   h: 6,    n: 2,  on: true },
        { id: 'lum2',  cuarto: 'salon2',    ico: 'lum',   f: 'tecnolite', nombre: 'Luminarias LED (8 tubos de 18 W)',   W: 144,  h: 7,    n: 1,  on: true },
        { id: 'proy2', cuarto: 'salon2',    ico: 'proy',  f: 'epson',     nombre: 'Proyector',                          W: 345,  h: 3,    n: 1,  on: true },
        { id: 'vent2', cuarto: 'salon2',    ico: 'vtecho', f: 'cfe',      nombre: 'Ventiladores de techo',              W: 65,   h: 6,    n: 2,  on: true },
        { id: 'lum3',  cuarto: 'lab',       ico: 'lum',   f: 'tecnolite', nombre: 'Luminarias LED (8 tubos de 18 W)',   W: 144,  h: 7,    n: 1,  on: true },
        { id: 'pcs',   cuarto: 'lab',       ico: 'compu', f: 'cfe',       nombre: 'Computadoras',                       W: 300,  h: 5,    n: 10, on: true },
        { id: 'mlab',  cuarto: 'lab',       ico: 'mini',  f: 'cfe',       nombre: 'Minisplits 1 ton',                   W: 1160, h: 6,    n: 2,  on: true },
        { id: 'lum4',  cuarto: 'direccion', ico: 'lum',   f: 'tecnolite', nombre: 'Luminarias LED (4 tubos de 18 W)',   W: 72,   h: 8,    n: 1,  on: true },
        { id: 'pcdir', cuarto: 'direccion', ico: 'compu', f: 'cfe',       nombre: 'Equipo de cómputo',                  W: 300,  h: 6,    n: 1,  on: true },
        { id: 'impr',  cuarto: 'direccion', ico: 'impr',  f: 'hp',        nombre: 'Impresora láser',                    W: 495,  h: 0.5,  n: 1,  on: true },
        { id: 'mdir',  cuarto: 'direccion', ico: 'mini',  f: 'cfe',       nombre: 'Minisplit 1 ton',                    W: 1160, h: 6,    n: 1,  on: true },
        { id: 'cafe',  cuarto: 'direccion', ico: 'cafe',  f: 'cfe',       nombre: 'Cafetera',                           W: 750,  h: 1,    n: 1,  on: false },
        { id: 'exh',   cuarto: 'coop',      ico: 'exh',   f: 'imbera',    nombre: 'Refrigerador de exhibición',         W: 255,  h: 9.42, n: 1,  on: true },
        { id: 'micro', cuarto: 'coop',      ico: 'micro', f: 'cfe',       nombre: 'Horno de microondas',                W: 1200, h: 0.5,  n: 1,  on: true }
      ],
      luces: ['lum1', 'lum2', 'lum3', 'lum4']
    },
    oficina: {
      nombre: 'Oficina', tu: 'tu oficina', la: 'la oficina', horas: 'supuesto',
      cuartos: [
        { id: 'trabajo', nombre: 'Área de trabajo' }, { id: 'juntas', nombre: 'Sala de juntas' },
        { id: 'recepcion', nombre: 'Recepción' }, { id: 'cocineta', nombre: 'Cocineta' }
      ],
      aparatos: [
        { id: 'lumt',  cuarto: 'trabajo',   ico: 'lum',   f: 'tecnolite', nombre: 'Luminarias LED (16 tubos de 18 W)',  W: 288,  h: 9,    n: 1, on: true },
        { id: 'pcs',   cuarto: 'trabajo',   ico: 'compu', f: 'cfe',       nombre: 'Computadoras',                       W: 300,  h: 8,    n: 8, on: true },
        { id: 'impr',  cuarto: 'trabajo',   ico: 'impr',  f: 'hp',        nombre: 'Impresora láser',                    W: 495,  h: 1,    n: 1, on: true },
        { id: 'mtrab', cuarto: 'trabajo',   ico: 'mini',  f: 'cfe',       nombre: 'Minisplits 1 ton',                   W: 1160, h: 8,    n: 2, on: true },
        { id: 'lumj',  cuarto: 'juntas',    ico: 'lum',   f: 'tecnolite', nombre: 'Luminarias LED (4 tubos de 18 W)',   W: 72,   h: 3,    n: 1, on: true },
        { id: 'proy',  cuarto: 'juntas',    ico: 'proy',  f: 'epson',     nombre: 'Proyector',                          W: 345,  h: 2,    n: 1, on: true },
        { id: 'mjun',  cuarto: 'juntas',    ico: 'mini',  f: 'cfe',       nombre: 'Minisplit 1 ton',                    W: 1160, h: 3,    n: 1, on: true },
        { id: 'lumr',  cuarto: 'recepcion', ico: 'lum',   f: 'tecnolite', nombre: 'Luminarias LED (4 tubos de 18 W)',   W: 72,   h: 9,    n: 1, on: true },
        { id: 'pcrec', cuarto: 'recepcion', ico: 'compu', f: 'cfe',       nombre: 'Equipo de cómputo',                  W: 300,  h: 8,    n: 1, on: true },
        { id: 'refri', cuarto: 'cocineta',  ico: 'refri', f: 'cfe',       nombre: 'Refrigerador 14–16 pies³',           W: 290,  h: 8,    n: 1, on: true },
        { id: 'micro', cuarto: 'cocineta',  ico: 'micro', f: 'cfe',       nombre: 'Horno de microondas',                W: 1200, h: 0.5,  n: 1, on: true },
        { id: 'cafe',  cuarto: 'cocineta',  ico: 'cafe',  f: 'cfe',       nombre: 'Cafetera',                           W: 750,  h: 2,    n: 1, on: true }
      ],
      luces: ['lumt', 'lumj', 'lumr']
    },
    tienda: {
      nombre: 'Tienda', tu: 'tu tienda', la: 'la tienda', horas: 'supuesto',
      cuartos: [
        { id: 'venta', nombre: 'Piso de venta' }, { id: 'caja', nombre: 'Caja' }, { id: 'bodega', nombre: 'Bodega' }
      ],
      aparatos: [
        { id: 'lumv',  cuarto: 'venta',  ico: 'lum',    f: 'tecnolite', nombre: 'Luminarias LED (12 tubos de 18 W)', W: 216,  h: 14,   n: 1, on: true },
        { id: 'exh',   cuarto: 'venta',  ico: 'exh',    f: 'imbera',    nombre: 'Refrigeradores de exhibición',       W: 255,  h: 9.42, n: 3, on: true },
        { id: 'vent',  cuarto: 'venta',  ico: 'vtecho', f: 'cfe',       nombre: 'Ventiladores de techo',              W: 65,   h: 10,   n: 2, on: true },
        { id: 'mven',  cuarto: 'venta',  ico: 'mini',   f: 'cfe',       nombre: 'Minisplit 1 ton',                    W: 1160, h: 8,    n: 1, on: false },
        { id: 'pccaja', cuarto: 'caja',  ico: 'compu',  f: 'cfe',       nombre: 'Equipo de cómputo de la caja',       W: 300,  h: 14,   n: 1, on: true },
        { id: 'lumb',  cuarto: 'bodega', ico: 'lum',    f: 'tecnolite', nombre: 'Luminarias LED (4 tubos de 18 W)',   W: 72,   h: 3,    n: 1, on: true },
        { id: 'bomba', cuarto: 'bodega', ico: 'bomba',  f: 'cfe',       nombre: 'Bomba de agua',                      W: 400,  h: 10 / 30, n: 1, on: true }
      ],
      luces: ['lumv', 'lumb']
    }
  }
};
