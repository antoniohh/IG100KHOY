# Sesión · 2026-12-21 · Despliegue en IONOS, diagnóstico de bloqueo y migración a Meta Graph API

**Proyecto:** IG100K HOY (`ig100khoy`)  
**Fecha:** 21 de diciembre de 2026  
**Versión resultante:** `1.0.0`  
**Estado:** sesión cerrada. **En producción y funcionando 24/7** en `https://ig100k.hoyextremadura.es` con Meta Graph API oficial y cron-job.org cada 15 minutos.

---

## 1. Contexto y objetivo

La app `v0.1.0` ya estaba subida a IONOS (`ig100k.hoyextremadura.es`), pero la llamada automática de **cron-job.org** a `POST /api/refresh` fallaba con `HTTP 502` y el panel `/admin` mostraba un error `HTTP 429` al pulsar **Actualizar ahora**. El objetivo de la sesión fue diagnosticar la causa real, investigar fuentes viables 24/7 y dejar la actualización en producción funcionando de forma estable.

---

## 2. Diagnóstico y decisiones tomadas

### Diagnóstico de la conexión en IONOS
- Comprobación en producción: `/api/stats` devolvía `200 OK` (último dato del 18/12), `/api/health` devolvía `503 offline` y `POST /api/refresh` sin token devolvía `403` (confirmando que Apache, `.htaccess`, Slim 4 y `CRON_TOKEN` estaban operativos).
- Auditoría completa de la cadena (`public/.htaccess`, `public/index.php`, `config/routes.php`, `config/container.php`, `RefreshController`, `AdminController`, `RefreshService`, `InstagramScraper`, `CorsMiddleware`, modelos Eloquent y `bin/refresh.php`): sin fallos en el backend ni en cron-job.org.
- Pruebas contra Instagram:
  - En local (IP residencial): el scraper devolvía `200 OK` (~756 KB) y cifra exacta (`99.246–99.254` seguidores).
  - En IONOS por defecto (IPv6): Instagram devolvía **`HTTP 429`**.
  - En IONOS forzando IPv4 (`CURL_IPRESOLVE_V4`): dejó de devolver `429`, pero Instagram redirigía a **`/accounts/login/`** (detectado tras añadir comprobación de `CURLINFO_EFFECTIVE_URL`).

### Alternativas investigadas y descartadas
- **Endpoints alternativos de Instagram** (`/embed/`, `www.instagram.com/api/v1/users/web_profile_info/`, `i.instagram.com/api/v1/users/web_profile_info/`): probados; devuelven `404` o no contienen el contador.
- **Nubes gratuitas y proxies datacenter gratuitos** (Google Apps Script, GitHub Actions, Cloudflare, Webshare free): mismo bloqueo por IP de datacenter.
- **Servicios de terceros** (Apify free tier, SocialAPIs, proxy residencial pago por uso): descartados por dependencia de cuotas o intermediarios.
- **Empuje desde PC local (`POST /api/ingest`):** descartado porque se perderían datos durante la noche al apagarse los ordenadores.
- **Metricool:** la cuenta disponible es plan **Free** (sin acceso a la API REST `X-Mc-Auth`).
- **Marfeel Amplify (`marfeel.bio`):** el HTML público no incluye la cifra de seguidores (solo avatar y rejilla de posts), aunque la URL permitió confirmar el ID oficial de la cuenta profesional de Instagram.
- **Meta Developers vía *Instagram Login* / *Unified Login*:** descartada por complejidad de la interfaz (testers e invitaciones).

### Solución adoptada
- **Meta Graph API oficial (`graph.facebook.com/v22.0`)** mediante **Explorador de la API Graph** (`instagram_basic`, `pages_show_list`, `pages_read_engagement`) e intercambio a un **token permanente de Página (`expires_at=0`)**.
- Se mantiene el **scraping del HTML público mejorado como respaldo** cuando `IG_ACCESS_TOKEN` / `IG_ACCOUNT_ID` no estén definidos en `.env` (por ejemplo en pruebas locales).
- Se renovaron credenciales de producción (nueva clave de `/admin` y nuevo `CRON_TOKEN`, con `ADMIN_PASSWORD_HASH` entre comillas simples en `.env` para evitar interpolación de `$` por `phpdotenv`).

---

## 3. Trabajo realizado

### Código backend y herramientas CLI
- [`src/Service/ScraperException.php`](../../src/Service/ScraperException.php): soporte de código HTTP real (`httpStatus()`).
- [`src/Service/InstagramScraper.php`](../../src/Service/InstagramScraper.php):
  - Soporte principal para **Meta Graph API** (`fetchFromGraphApi`) enviando el token por cabecera `Authorization: Bearer`, leyendo `username`, `name`, `biography`, `followers_count`, `follows_count`, `media_count` y `profile_picture_url`, con `source = instagram_graph_api`.
  - Mejoras en el respaldo HTML: detección explícita de redirección a `/accounts/login`, recorrido lineal con `stripos` inmune a `pcre.backtrack_limit`, soporte de `edge_followed_by`/`edge_follow`/`edge_owner_to_timeline_media`, cabeceras `Sec-Ch-Ua*` y `CURLOPT_COOKIEFILE => ''`.
  - Se retiró `CURL_IPRESOLVE_V4` tras la prueba diagnóstica.
- [`src/Service/RefreshService.php`](../../src/Service/RefreshService.php): conservación del último valor conocido de `is_verified` cuando la fuente no lo devuelve, y registro preciso de `source` y `http_status` en `fetch_log` ante errores.
- [`config/container.php`](../../config/container.php): inyección de `IG_ACCESS_TOKEN`, `IG_ACCOUNT_ID` e `IG_GRAPH_API_VERSION` desde `.env` en `InstagramScraper`.
- [`bin/meta-token.php`](../../bin/meta-token.php): script CLI local para convertir un token temporal de usuario de Meta (1–2 h) en un **token de Página permanente (`expires_at=0`)**, resolviendo también páginas en *Business Portfolio* vía `debug_token.granular_scopes` cuando `me/accounts` llega vacío, y verificando la lectura real del perfil.
- [`.env.example`](../../.env.example): documentadas las variables `IG_ACCESS_TOKEN`, `IG_ACCOUNT_ID` e `IG_GRAPH_API_VERSION`.

### Documentación y release `v1.0.0`
- Nuevo plan [`docs/plans/11-meta-graph-api-e-investigacion-fuentes.md`](../plans/11-meta-graph-api-e-investigacion-fuentes.md) con toda la investigación, pruebas y procedimiento de obtención/renovación del token (sin secretos).
- Actualizados `docs/plans/03-scraping-instagram.md`, `docs/plans/07-despliegue-ionos.md`, `docs/plans/09-hoja-de-ruta-y-estado.md`, `docs/plans/10-pasos-produccion.md`, `docs/plans/README.md`, `docs/README.md`, `README.md` y `AGENTS.md`.
- Sesión registrada en `docs/sessions/2026-12-21-produccion-ionos-meta-graph-api.md` y enlazada en `docs/sessions/README.md`.

---

## 4. Verificación realizada

- **Sintaxis y configuración:** `php -l` sin errores en todos los archivos modificados y `bin/meta-token.php`; `composer validate --no-check-publish` válido.
- **Token permanente:** generado y verificado con `bin/meta-token.php` (`expires_at=0`, sin caducidad temporal; lectura real correcta de `@hoy_extremadura`).
- **Flujo completo en local:** `composer db:migrate` idempotente; `php bin/refresh.php --force` insertó snapshot real (`99.254` seguidores, `2` siguiendo, `6.661` publicaciones, `source: instagram_graph_api`).
- **Producción (`https://ig100k.hoyextremadura.es`):**
  - Subidos los archivos actualizados y el `.env` de producción (ignorado por Git).
  - Actualizado `X-Cron-Token` en cron-job.org (tras corregir un `403` inicial por el token antiguo).
  - Verificado `GET https://ig100k.hoyextremadura.es/api/health` → **`200 OK`**, `ok: true`, `level: "fresh"`, con ejecución automática confirmada de cron-job.org (`2026-12-21T11:15:12Z`).
- **Seguridad del repositorio:** comprobado que `.env`, contraseñas, hashes, App Secret y tokens no aparecen en ningún archivo versionado.

---

## 5. Estado al cerrar

- **Versión:** `v1.0.0` (release de producción).
- **Producción:** activa y fresca en `https://ig100k.hoyextremadura.es` (landing, `/pantalla`, `/admin`, `/api/stats`, `/api/health`, `/api/refresh`).
- **Actualización:** cron-job.org cada 15 minutos contra `POST /api/refresh` leyendo la API oficial de Meta Graph.

---

## 6. Pendientes / próximos pasos

1. Enlazar `https://ig100k.hoyextremadura.es/` desde las noticias de HOY Extremadura y abrir `/pantalla` en las pantallas de la redacción.
2. Vigilar el hito de los 100.000 seguidores (celebración automática con control `auto/on/off` en `/admin`).
3. Recordar revisar el acceso de datos de Meta antes de los 90 días (`data_access_expires_at`, marzo de 2027) si la app sigue activa después de la campaña.
