# Siete 30 Salón Boutique · demo web

Demo por **Alessia Studio**. Sitio de una sola página para Siete 30 Salón Boutique (Lomas – Virreyes, CDMX y Mérida):
intro "El Corte", herramientas de salón en oro en 3D, servicios fijados al scroll, dos sucursales con mapa y una reserva
en 5 pasos que termina en el WhatsApp de la sucursal elegida, con el mensaje ya escrito.

## Cómo correrlo

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # producción en dist/
npm run preview      # sirve dist/
npm run build:preview  # todo en un solo archivo: dist-preview/index.html (se abre con doble clic)
```

Parámetros útiles: `?static` fuerza la versión sin movimiento (la misma que ve quien tiene activado "reducir movimiento")
y `?slow=4` reproduce la intro cuatro veces más lenta para revisarla.

## Publicar en Vercel

1. Importa el repositorio en Vercel.
2. En **Root Directory** elige `siete30`.
3. Lo demás ya está en `vercel.json` (Vite, `npm run build`, salida `dist`, caché larga para `/assets`).

Las etiquetas para compartir (Open Graph) apuntan a `https://siete30-alessiastudio.vercel.app/`. Si el dominio es otro,
cambia esa URL en `index.html` (canonical, `og:url` y `og:image`).

## Datos por confirmar (PENDIENTE)

Todo está en `src/data/content.js`. Los huecos `___` se ven en la web como una línea dorada punteada, a propósito.

- **Precios y duraciones** de cada servicio (`SERVICES` y `SHOWCASE`).
- **Horarios** de las dos sucursales (`LOCATIONS.*.hours`).
- **Dirección completa de Mérida**: local y calle dentro de City 32 (`LOCATIONS.merida.address`).
- **Coordenadas exactas** de los pines del mapa: ahora son aproximadas (calle Pedregal en Lomas – Virreyes y la plaza
  City 32 en Montebello, Mérida). El botón "Cómo llegar" usa la dirección en texto.
- **"Más de 5,000 looks"** y **"94K"** en Instagram: confirmar las cifras.
- **Logo original**: no se recibió `assets/logo.png`, así que el logo se redibujó en SVG (`src/ui/logo.js`): "30" en
  Bodoni de alto contraste, la barra diagonal que corta el cero, "SIETE" en oro y "SALÓN BOUTIQUE" en curva. Si llega el
  archivo original, conviene comparar proporciones.
- **Disponibilidad**: los horarios ocupados son de muestra (deterministas por sucursal, día y hora). La cita real se
  confirma por WhatsApp; el sitio no guarda ni envía datos.

## Estructura

```
index.html                 HTML de todas las secciones, metadatos y etiquetas para compartir
src/main.js                orquesta todo: Lenis + GSAP, sucursal elegida, navegación, reserva, 3D
src/styles.css             sistema visual completo (negro, oro champán, marfil; teal y blush por sucursal)
src/data/content.js        datos del salón (sucursales, servicios, reserva)
src/ui/intro.js            intro "El Corte" (≤ 2.5 s, se puede saltar con clic, Esc, Enter o rueda)
src/ui/logo.js             logo en SVG y su geometría (ángulo del corte: 62°)
src/ui/services.js         Servicios fijados: un servicio por pantalla, cortes dorados en diagonal entre ellos
src/ui/booking.js          reserva en 5 pasos → WhatsApp de la sucursal
src/ui/sedes.js, map.js    sucursales y mapa (MapLibre + OpenFreeMap, sin clave, se carga al acercarse)
src/ui/whatsapp.js         botón flotante (pregunta CDMX o Mérida si aún no elegiste)
src/ui/cursor.js           cursor de escritorio: anillo dorado que crece sobre botones
src/three/                 escena 3D: herramientas procedurales, materiales, coreografía y posproceso
dev/tools.html             visor de las herramientas 3D por separado (solo desarrollo)
scripts/                   generadores del mármol (marble.py) y del favicon (favicon.py)
```

## Rendimiento y móvil

- Un solo lienzo WebGL transparente; three.js va en un archivo aparte (la intro lo espera como máximo 3.5 s). Las herramientas son
  geometría procedural (sin modelos que descargar).
- Escritorio: profundidad de campo y bloom suave en el oro, calculados solo en los rectángulos donde hay herramientas.
  Si el equipo no llega a ~48 fps, primero se quita el desenfoque, después baja la resolución y por último el posproceso.
- Móvil: máximo 4 herramientas a la vez, sin posproceso, inclinación con el giroscopio, Servicios más corto y la reserva
  como hoja a pantalla completa.
- Todo lo animado usa `transform` y `opacity`. Con "reducir movimiento" la escena queda quieta, la intro es un fundido
  del logo y Servicios se muestra como lista.
- Fuentes propias (Bodoni Moda y Manrope, licencia OFL) incluidas en `src/fonts`, sin peticiones a Google Fonts.
