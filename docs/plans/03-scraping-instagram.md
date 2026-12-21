# 03 · Obtención de datos de Instagram (Meta Graph API + respaldo HTML)

> **Actualización de producción (21/12/2026):** en el servidor real de IONOS, Instagram devolvió `HTTP 429` en IPv6 y redirección a `/accounts/login/` en IPv4. Tras investigar alternativas (ver [`11-meta-graph-api-e-investigacion-fuentes.md`](11-meta-graph-api-e-investigacion-fuentes.md)), la fuente principal en producción pasa a ser la **Meta Graph API oficial (`graph.facebook.com/v22.0`)** mediante token permanente de Página (`IG_ACCESS_TOKEN` + `IG_ACCOUNT_ID`, `source: instagram_graph_api`). El scraping del HTML público se conserva y mejora como **respaldo automático** cuando esas variables no están configuradas (por ejemplo en desarrollo local).

## Restricción inicial (v0.1.0)

En la primera fase no había app de Facebook Developers creada, por lo que se diseñó la lectura del **HTML público del perfil** sin login. Al desplegar en IONOS se confirmó que Meta bloquea las IPs compartidas de datacenter, mientras que la cuenta profesional `@hoy_extremadura` sí permite usar la **Meta Graph API** sin App Review (en modo Desarrollo para activo propio).

## Pruebas realizadas (18/12/2026)

Se probaron varias vías desde el entorno local, sin login:

| Petición | Resultado |
|---|---|
| `GET https://www.instagram.com/hoy_extremadura/` con cabeceras de navegador | **HTTP 200**, ~756 KB de HTML |
| La misma petición con PHP cURL y `CURLOPT_ENCODING => ''` | **HTTP 200**, HTML completo descomprimido |
| `/api/v1/users/web_profile_info/?username=hoy_extremadura` | HTTP 404 |
| `?__a=1&__d=dis` | HTTP 201 con cuerpo vacío |

El usuario confirmó que IONOS también ha respondido sin problemas a consultas a Instagram en otras herramientas.

## Datos obtenidos

Del `<script type="application/json">` embebido se extrae el objeto de perfil `xig_user_by_username`:

| Campo extraído | Origen | Ejemplo en la prueba |
|---|---|---|
| `username` | JSON | `hoy_extremadura` |
| `full_name` | JSON | `HOY.es` |
| `biography` | JSON | «Cuenta oficial de HOY…» |
| `followers` | `follower_count` (exacto) | `98.806` |
| `following` | `following_count` | `2` |
| `profile_pic_url` | JSON (URL temporal con caducidad) | URL CDN |
| `is_verified` | JSON | `true` |
| `posts` | `og:description` | `6,629 publicaciones` → `6629` |

El `og:description` muestra «99K seguidores» redondeado; **no se usa para el contador**. Solo se usa para el número de publicaciones, normalizando separadores.

## Estrategia de extracción

1. Descargar el perfil con cURL, cabeceras de navegador real y `CURLOPT_ENCODING => ''` (sin descomprimir no aparece `follower_count`).
2. Recorrer los scripts `application/json` que contengan `follower_count` y buscar recursivamente el objeto con `username` igual al configurado.
3. Extraer los campos del perfil; de `og:description`, extraer `posts` con regex `publicaciones|posts`.
4. Validar usuario, rango razonable de seguidores y estructura antes de guardar.
5. No guardar HTML bruto ni descargar el avatar en cada lectura. El avatar se guardó una vez en `assets/public/avatar.jpg`.

## Manejo de fallos

- Login wall, bloqueo, HTTP distinto de 200, HTML inesperado o falta de `follower_count` lanzan `ScraperException`.
- `RefreshService` no inserta snapshot; registra el error en `fetch_log`, lo anota en `var/logs/app.log` y devuelve `ok: false`.
- La última lectura correcta se conserva y la web decide si mostrar aviso o pasar a «Reconectando» según la antigüedad (ver plan 04).

## Riesgos y mitigaciones

- **Instagram cambia el HTML o el nombre de campos:** el parser recorre el JSON y no depende de una ruta fija; hay que revisar pruebas si deja de encontrar el perfil.
- **Bloqueo temporal por IP:** se consulta solo cada 15 minutos desde el backend, con una sola petición por ejecución; si falla, no se martillea.
- **Compresión:** `CURLOPT_ENCODING => ''` es imprescindible.
- **Avatar:** la URL de CDN caduca; por eso el avatar es local.
- **Datos redondeados:** el contador usa el entero exacto y nunca el «99K» de la meta descripción.
- **Servicios gratuitos alternativos:** se valoraron mirrors/APIs públicas gratuitas como respaldo, pero no se eligió ninguna como fuente principal por fiabilidad y condiciones cambiantes. Si IONOS bloqueara Instagram en el futuro, la arquitectura permite añadir un adaptador de fuente en `InstagramScraper`.
