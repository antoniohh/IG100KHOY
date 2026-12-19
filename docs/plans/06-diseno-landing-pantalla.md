# 06 · Diseño de landing, pantalla y celebración

## Dirección visual

- Estética editorial nocturna: fondo casi negro (`#08080d`), crema (`#f7f2e8`), coral/magenta/violeta como acento, gradientes suaves y rejilla sutil.
- Tipografías locales: **Lora** para titulares y detalles editoriales, **Poppins** para interfaz y cifras.
- Icono propio `IG100K` con degradado coral-violeta; avatar local de HOY.
- Movimiento contenido: halos flotantes, barra de progreso, animación numérica y confeti solo en celebración. Todo respeta `prefers-reduced-motion`.

## Landing `/`

1. Cabecera con marca y CTA para seguir a `@hoy_extremadura`.
2. Hero en dos columnas (escritorio):
   - etiqueta de estado (`En directo` / `Actualizando datos`) y @handle;
   - titular «Camino a los 100.000» (o «Ya somos más de 100.000» tras el hito sin celebración);
   - número gigante con degradado, etiqueta «seguidores», barra de progreso y porcentaje;
   - CTA «Seguir» y «Compartir» (Web Share API o portapapeles).
   - Tarjeta de perfil: avatar local, nombre, handle, biografía, publicaciones, seguidores, siguiendo, verificación y última lectura.
3. «El pulso de la cuenta»: tarjetas de hoy, últimos 7 días (o desde el inicio), publicaciones y siguiendo.
4. Tarjeta de evolución con SVG propio; si solo hay un día, muestra «Primer dato registrado» en lugar de una línea vacía.
5. CTA final y pie con enlaces a `/pantalla`, `/admin` y zona horaria.
6. Estados:
   - Carga inicial: «Conectando con Instagram…» sin cifras falsas.
   - `delayed`: último valor con aviso ámbar.
   - `offline`: se oculta la cifra y los datos; «Reconectando con Instagram…» + último dato correcto y botón de reintento.

## Modo pantalla `/pantalla`

- Ocupa `100vw × 100vh`, `overflow: hidden`, sin cursor (`screen-mode`), pensado para 16:9.
- Número enorme, titular «Camino a los 100.000», barra de progreso, métricas de hoy/7 días/publicaciones, reloj en directo, estado y QR generado en cliente con `qrcode` para seguir a la cuenta.
- Mismo tratamiento de `delayed` y `offline`; en `offline` desaparece el contador y el QR.
- Celebración a pantalla completa con confeti, «100.000 gracias», contador real «Y seguimos sumando» y QR.

## Celebración

- Landing: avatar grande con aro degradado, «@hoy_extremadura · hito conseguido», «100.000» con degradado, «gracias» en Lora itálica, texto comunitario, contador actual y CTAs.
- Pantalla: composición 16:9 equivalente, sin scroll.
- Al desactivar la celebración, se vuelve al contador normal con encabezado de hito superado.

## Cifras: problema y solución

### Recorte superior

Los números gigantes usan `background-clip: text` con `leading` muy compacto (`0.78`). El fondo del degradado solo se pinta en la caja del texto; con un `line-height` menor que la caja de glifos, la parte superior de las cifras quedaba fuera del área pintada y se veía cortada.

**Solución:** clase `.gradient-number` en `assets/src/index.css`:

- `padding: 0.18em 0.14em; margin: -0.18em -0.14em;` → amplía la caja de pintado arriba, abajo, izquierda y derecha sin alterar el ritmo visual.
- `width: max-content; max-width: none; white-space: nowrap;` → la caja del degradado siempre cubre todo el ancho de las cifras.
- Se aplica al contador de landing, pantalla normal y números «100.000» de celebración.

### Tamaño y aire

- Se mantiene el tamaño original grande: landing `clamp(4.4rem, 16vw, 11.5rem)`; pantalla `17.5vw`; celebración landing `clamp(4rem, 15vw, 11.5rem)` y pantalla `15.5vw`.
- La fila superior (etiqueta + estado) se separa del número con `mt-5 sm:mt-6`.
- La etiqueta «seguidores» se separa con `gap-x-5` y más aire inferior.
- Comprobado con `98.820`, `98.815`, `100.000`, `100.123` y `100.999` en 390, 1024, 1100, 1200, 1280, 1366, 1440 y 1920 px, y en pantalla 1024×768, 1366×768 y 1920×1080: sin cortes ni solapamientos.

## Convenciones de implementación

- Tokens de color/fuente y clases custom en `assets/src/index.css`.
- `ProgressBar` admite `heightClass` para pantallas.
- `Sparkline` es SVG propio; no usa librería de gráficas.
- `useAnimatedNumber` debe llamarse antes de cualquier `return` condicional (en `ScreenPage` provoca error de hooks si se mueve).
- Los iconos de marca no existen en Lucide actual: `InstagramIcon` es propio en `components/icons.tsx`.
- El número se formatea con `formatNumber` manual (punto de millares) porque `Intl` en es-ES no agrupa números de 4 cifras.
