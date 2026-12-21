# 09 · Hoja de ruta y estado

## Estado actual

**Versión:** `1.0.0` · **Fecha:** 21/12/2026 · **Estado:** **en producción** en `https://ig100k.hoyextremadura.es` sobre IONOS, conectado a la **Meta Graph API oficial** (`instagram_graph_api`) y actualizándose cada 15 minutos con **cron-job.org** (`/api/health` en `200 OK` / `fresh`).

### Completado

- [x] Definición de producto, alcance y nombre **IG100K HOY**.
- [x] Prueba manual de scraping del perfil público y extracción de campos.
- [x] Backend PHP + SQLite (primera versión) y después refactor completo a **Slim 4 + PHP-DI + Eloquent + Monolog + Dotenv** (patrón Brody).
- [x] Base de datos migrada a `db/database.sqlite` con modelos Eloquent `Snapshot`, `FetchLog` y `Setting`.
- [x] Endpoints `/api/stats`, `/api/health`, `/api/refresh`, admin session/login/logout/status/refresh/celebration.
- [x] Lock, debounce, token de cron, logs y manejo de errores de scraping.
- [x] Modo celebración automático al alcanzar 100.000 y control `auto/on/off` desde `/admin`.
- [x] Landing pública responsive, modo `/pantalla` 16:9 y celebración.
- [x] Política de frescura `fresh` / `delayed` / `offline` y pantallas de reconexión.
- [x] Avatar local, icono propio, tipografías locales y correcciones visuales (cifras sin recortes, más aire).
- [x] Frontend movido a `assets/` con Vite en 3000 y build a `public/build/`.
- [x] Primera subida a Git en `https://github.com/antoniohh/IG100KHOY` con release inicial `v0.1.0`.
- [x] Despliegue en IONOS en `ig100k.hoyextremadura.es` con docroot en `public/`, `.env` de producción, SQLite y permisos.
- [x] Diagnóstico del bloqueo de IONOS (`429` IPv6 / login wall IPv4), investigación de fuentes alternativas (`11-meta-graph-api-e-investigacion-fuentes.md`) e integración de **Meta Graph API oficial** con token permanente de Página (`bin/meta-token.php`) y respaldo HTML mejorado.
- [x] Configuración y verificación de **cron-job.org** cada 15 minutos contra `POST /api/refresh` y `/api/health` en `200 OK` (`fresh`).
- [x] Documentación actualizada y sesiones cerradas (`2026-12-19` y `2026-12-21`) + release **`v1.0.0`**.

### Pendiente de operación editorial

- [ ] Enlazar la landing desde las noticias de HOY Extremadura y fijar `/pantalla` en la redacción.
- [ ] Acompañar el hito de los 100.000 y gestionar la celebración desde `/admin`.
- [ ] Revisar `data_access_expires_at` del token de Meta antes de cumplir 90 días (marzo de 2027) si la app continúa activa.

## Fases del proyecto

1. **Ideación:** contador para pantallas y web, sin tocar hoy.es; PHP/SQLite en IONOS; scraping o servicio gratuito; diseño ambicioso.
2. **Prueba de fuente:** confirmar HTML público, campos exactos y posts en `og:description`; avatar local.
3. **Diseño técnico:** cron externo (cron-job.org), SQLite con snapshots, frescura, celebración automática y control admin.
4. **MVP local:** backend, landing, `/pantalla`, `/admin`, celebración, pruebas con datos reales y simulados a 100.123.
5. **Ajustes de diseño:** corrección de recortes de cifras, aire, responsive y build.
6. **Refactor Slim 4:** replicar Brody; mover frontend a `assets/`, backend a Slim + Eloquent, base a `db/`, scripts Composer.
7. **Cierre documental:** planes en `docs/plans/` y sesión de trabajo guardada en `docs/sessions/2026-12-19-mvp-slim4-brody.md`.
8. **Despliegue:** IONOS + cron-job.org + release.

## Decisiones registradas

| Fecha | Decisión | Motivo |
|---|---|---|
| 18/12/2026 | Nombre `IG100K HOY` / proyecto `ig100khoy` | El usuario lo elige entre opciones explícitas. |
| 18/12/2026 | Landing independiente, sin CMS | No se toca hoy.es ni Méthode en esta fase. |
| 18/12/2026 | PHP + SQLite en IONOS | Hosting real y experiencia con Brody. |
| 18/12/2026 | Scraping del HTML público | Sin app de Meta; sin login. |
| 18/12/2026 | Descartar GitHub Actions y actualización por visitas | Retrasos de hasta 6 h y huecos sin datos. |
| 18/12/2026 | cron-job.org cada 15 min | Planificador externo fiable sin cron en IONOS. |
| 18/12/2026 | Umbrales 20/40 min; opcional 25/50 | Frescura razonable con lecturas cada 15 min. |
| 18/12/2026 | Celebración automática + `auto/on/off` | Control editorial sin perder el automatismo. |
| 19/12/2026 | Backend Slim 4 + Eloquent + PHP-DI, patrón Brody | Petición expresa del usuario. |
| 19/12/2026 | Frontend en `assets/`, base en `db/database.sqlite` | Alinear con Brody y aclarar separación. |
| 19/12/2026 | Clase `.gradient-number` | Evitar recortes de cifras en degradado. |
| 19/12/2026 | Descartar despliegue en subcarpeta `/ig100k/public/` | Se mantiene subdominio con docroot en `public/`; evita cambios de rutas y expone menos archivos privados. |
| 21/12/2026 | Adoptar Meta Graph API oficial (`graph.facebook.com/v22.0`) en producción | IONOS sufre `HTTP 429` (IPv6) y login wall (IPv4) al scrapear Instagram; Graph API responde en ~200 ms sin App Review con token permanente de Página (`bin/meta-token.php`). |
| 21/12/2026 | Mantener scraping HTML mejorado como respaldo local | Permite desarrollo y pruebas sin token de Meta; se añade detección de `/accounts/login`, parser lineal con `stripos` y `httpStatus` en `fetch_log`. |
| 21/12/2026 | Descartar alternativas sin Meta (Apify, proxies, ingest local, Metricool Free, Marfeel bio) | Cuotas/costes externos, pérdida nocturna de datos o ausencia de API/dato de seguidores (ver plan 11). |
| 21/12/2026 | Envolver `ADMIN_PASSWORD_HASH` entre comillas simples en `.env` | Evita que `vlucas/phpdotenv` interpole `$` del hash bcrypt. |

## Ideas futuras (no comprometidas)

- Más hitos intermedios o animaciones al superar miles redondos.
- Imagen OG dinámica para compartir el hito.
- Gráfica de ritmo/estimación de llegada si se acumulan suficientes días.
- Exportación CSV del histórico desde el panel.
- Integración posterior en noticias si el CMS lo permite.
- Revisar si conviene un segundo pinger o monitor externo sobre `/api/health`.
