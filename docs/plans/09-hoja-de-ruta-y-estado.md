# 09 · Hoja de ruta y estado

## Estado actual

**Versión:** `0.1.0` · **Fecha:** 19/12/2026 · **Estado:** primera subida a Git (`v0.1.0`, release inicial) con la versión completa en local; pendiente de ejecutar el runbook de producción (`10-pasos-produccion.md`) en IONOS y activar cron-job.org.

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
- [x] Documentación: README, AGENTS, `docs/plans/` (incluido runbook `10-pasos-produccion.md`) y sesión cerrada en `docs/sessions/2026-12-19-mvp-slim4-brody.md`.
- [x] Primera subida a Git en `https://github.com/antoniohh/IG100KHOY` con release inicial `v0.1.0` y control de versiones en el README.

### Pendiente de ejecución externa (IONOS / cron)

- [ ] Subir el proyecto a IONOS y apuntar `ig100k.hoyextremadura.es` a `public/` (seguir `10-pasos-produccion.md`; no usar subcarpeta `/ig100k/public/`).
- [ ] Crear `.env` de producción con clave y token nuevos.
- [ ] Ejecutar migración o subir SQLite migrado vacío; permisos en `db/` y `var/`.
- [ ] Configurar cron-job.org cada 15 minutos (`POST /api/refresh`, body vacío, cabecera `X-Cron-Token`).
- [ ] Verificar `/api/health`, primera lectura y modo celebración en producción.
- [ ] Enlazar la landing desde las noticias de HOY Extremadura.
- [ ] Tag/release `v1.0.0` cuando esté en producción.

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

## Ideas futuras (no comprometidas)

- Más hitos intermedios o animaciones al superar miles redondos.
- Imagen OG dinámica para compartir el hito.
- Gráfica de ritmo/estimación de llegada si se acumulan suficientes días.
- Exportación CSV del histórico desde el panel.
- Integración posterior en noticias si el CMS lo permite.
- Revisar si conviene un segundo pinger o monitor externo sobre `/api/health`.
