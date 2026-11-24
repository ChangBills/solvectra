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
    hsp: 'Promedio nacional de irradiación de 5.5 kWh/m²·día citado en «Estimación de recurso solar usando el software PVGIS», ANES 2022, repositorio CONAHCYT (consultado el 24 nov 2026)'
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
  ]
};
