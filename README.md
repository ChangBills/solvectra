# Solvectra · Ingeniería fotovoltaica

Página de la empresa y cotizador solar para el proyecto final de TE1020 Análisis de Circuitos Eléctricos (Gpo 301), A01744124.
Situación problema: «De estudiante de ingeniería a consultor en energía solar» (escenario Photon Labs, empresa simulada).

- Sitio: https://changbills.github.io/solvectra/
- Sin base de datos: todo se calcula en el navegador.

## Estructura

- `index.html`: landing (quiénes somos, servicio en 7 módulos, proceso, estimador rápido, confianza, piloto en un aula, preguntas).
- `cotizador.html`: cotizador 3D (ver abajo).
- `css/solvectra.css`: identidad Solvectra, modo oscuro y animaciones.
- `js/tema.js`: modo claro/oscuro y animaciones de navegación (adaptado de ATLAS).
- `js/estimador.js`: estimador rápido de paneles. Las fórmulas están comentadas al inicio del archivo.
- `assets/`: logos de la marca.

## Cotizador 3D (`cotizador.html`)

Casa en 3D (Three.js r147, incluido en `js/vendor/`) donde el cliente ajusta su sistema:

1. **Consumo** por cuarto (potencias y horas iniciales de la tabla de consumos de la CFE); se encienden y apagan tocándolos en la casa.
2. **Sol y orientación**: hora, día, latitud, giro de la casa e inclinación del techo; factor geométrico de orientación.
3. **Paneles** sobre el techo (y la losa de la cochera), arreglo serie/paralelo dibujado.
4. **Inversor**, 5. **Baterías**, 6. **Auto eléctrico** (cargador de pared en la cochera).
7. **Presupuesto y retorno** con la estructura del Excel del proyecto (instalación 40 %, IVA 16 %).

- `js/cot-datos.js`: catálogo (del Excel `CALCULOS_PROYECTO_CARGADOR_BWD.xlsx`), aparatos y supuestos con su fuente.
- `js/cot-calculo.js`: todas las fórmulas, comentadas (`node -e "require('./js/cot-calculo.js')"` para probarlas).
- `js/cot-3d.js`: la escena. `js/cot-app.js`: controles y resultados.
- Pendiente: proveedor, enlace y fecha de consulta de cada precio; reporte PDF.

## Verlo en tu computadora

`python -m http.server` dentro de esta carpeta y abre http://localhost:8000
