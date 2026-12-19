# Sesión · 2026-12-19 · MVP de IG100K HOY + refactor Slim 4 (patrón Brody)

**Proyecto:** IG100K HOY (`ig100khoy`)
**Periodo de trabajo:** 18–19 de diciembre de 2026
**Versión resultante:** `0.1.0`
**Estado:** sesión cerrada. App completa y probada en local; **pendiente el despliegue en producción** (ver `docs/plans/10-pasos-produccion.md`).

---

## 1. Contexto y objetivo

La cuenta de Instagram `@hoy_extremadura` (HOY.es) está próxima a los 100.000 seguidores. La redacción quiere una landing con contador para enlazar desde noticias, un modo pantalla para la redacción y una celebración especial al alcanzar el hito.

Restricciones fijadas por el usuario:

- No se toca `hoy.es` ni el CMS de Méthode en esta fase.
- Se aloja en IONOS, donde ya están Hooper y Brody. Sin cron jobs nativos.
- Datos en SQLite y estadísticas guardadas para ver crecimiento diario.
- Sin app de Facebook Developers: no hay API oficial de Meta; se acepta scraping o servicio gratuito.
- La landing debe verse en pantallas, escritorio y móvil.
- Dominio previsto: `ig100k.hoyextremadura.es`.

## 2. Decisiones tomadas en la sesión

### Producto y diseño

- Nombre elegido: **IG100K HOY**; carpeta del proyecto: `ig100khoy`.
- Landing con hero, contador, perfil, crecimiento, gráfica y CTA; `/pantalla` en 16:9; `/admin` para redacción.
- Estética editorial nocturna: negro, crema, coral/magenta/violeta, Lora + Poppins locales, Lucide; sin librerías pesadas.
- Avatar de Instagram descargado una sola vez y servido en local (`assets/public/avatar.jpg`).
- Se descartó integrar la app en una subcarpeta tipo `/ig100k/public/`: se mantiene subdominio con raíz de documentos en `public/`.

### Datos y scraping

- Fuente: HTML público `https://www.instagram.com/hoy_extremadura/` con cabeceras de navegador y `CURLOPT_ENCODING => ''`.
- Campos: `username`, `full_name`, `biography`, `followers` (entero exacto), `following`, `posts` (desde `og:description`), `profile_pic_url`, `is_verified`.
- No se guarda HTML bruto; solo datos limpios en SQLite.
- No se usa el «99K» redondeado de la meta descripción para el contador.

### Actualización y frescura

- Descartados GitHub Actions (retrasos de hasta 6 h en otros proyectos), la actualización por visitas y la dependencia de pantallas abiertas.
- Elegido **cron-job.org cada 15 minutos**: `POST /api/refresh`, body vacío, cabecera `X-Cron-Token`.
- Lock de archivo + debounce de 8 minutos; logs en `fetch_log` y `var/logs/app.log`.
- Umbrales: `fresh` ≤ 20 min, `delayed` 20–40 min, `offline` > 40 min; `/api/health` devuelve 503 si no está fresco.

### Celebración y admin

- Celebración automática al detectar `followers >= GOAL` (`reached_100k_at`), con control desde el panel: `auto`, `on`, `off`.
- El panel exige sesión PHP (`ig100khoy_admin`) y CSRF en todas las acciones; sin JWT ni multiusuario.
- Tras desactivar la celebración, la landing sigue mostrando el contador real con «Ya somos más de 100.000».

### Backend

- Se empezó con PHP + SQLite y frontend en la raíz, con scripts Node/PHP.
- A petición del usuario se replicó **Brody**: Slim 4 + PHP-DI + Eloquent + Dotenv + Monolog; frontend en `assets/`; base en `db/database.sqlite`; scripts Composer.

### Incidencias visuales corregidas

- Recorte superior de las cifras por `background-clip: text` con `line-height` compacto → clase `.gradient-number` con padding compensado con márgenes negativos.
- Posible recorte derecho con cifras de 6 dígitos → caja `width: max-content`, `white-space: nowrap` y padding horizontal.
- Exceso de rigidez arriba y a la derecha → más margen sobre el contador, `gap-x-5` con la etiqueta «seguidores» y tamaño original restaurado.

## 3. Trabajo realizado

### Backend Slim 4 (patrón Brody)

- `composer.json` con Slim 4, PHP-DI + Slim Bridge, Eloquent 10, Dotenv, Monolog y scripts `start`, `build:frontend`, `db:migrate`, `refresh`.
- `config/container.php`: Capsule SQLite, Logger, modelos, servicios, controladores y middleware.
- `config/routes.php`: rutas `/api/*`, fallback JSON 404 de API y fallback SPA.
- `public/index.php`: front controller Slim; `public/.htaccess` con rewrite a `index.php`.
- `src/Controller/`: `BaseController`, `StatsController`, `RefreshController`, `AdminController`, `SpaController`.
- `src/Middleware/`: `CorsMiddleware`, `AdminAuthMiddleware`.
- `src/Model/`: `Snapshot`, `FetchLog`, `Setting` (Eloquent).
- `src/Service/`: `InstagramScraper`, `ScraperException`, `RefreshService`, `StatsService`, `AdminAuthService`.
- `db/schema.sql`, `db/migrate.php`, `bin/refresh.php`, `var/logs`, `var/locks`.
- Endpoints: `/api/stats`, `/api/health`, `/api/refresh`, `/api/admin/session|login|logout|status|refresh|celebration`.

### Frontend

- Movido a `assets/` con su propio `package.json`, `vite.config.ts` (base `/build/` en build, puerto 3000 y proxy `/api` a `localhost:8000`), `tsconfig.json` y `public/`.
- Páginas: `LandingPage`, `ScreenPage`, `AdminPage`; componentes `Brand`, `Confetti`, `ProgressBar`, `Sparkline`, `QrCode`, `icons`; librerías de API, formato, hooks y assets.
- Build en `public/build/`.

### Documentación

- `README.md`, `AGENTS.md` y `docs/README.md` actualizados al patrón Slim/Brody.
- `docs/plans/` con 10 planes (producto, arquitectura, scraping, cron/frescura, celebración/admin, diseño, despliegue, refactor, hoja de ruta y runbook de producción).
- `docs/sessions/` estrenado con esta sesión.

## 4. Verificación realizada

- **Scraping real:** `98.820` seguidores, `2` siguiendo, `6.630` publicaciones en la última lectura de la sesión; avatar local correcto.
- **Backend Slim:** `/api/stats`, `/api/health`, `/api/refresh` con y sin token, login admin (401 malo / 200 bueno), sesión, CSRF (403 sin token), `status`, refresco forzado, `on/off/auto` y logout.
- **Frontend sobre Slim (`http://localhost:8000`):** `/`, `/pantalla`, `/admin`, `/build/favicon.svg`, `/build/avatar.jpg`, sin errores de consola.
- **Vite dev en `assets/` (`http://localhost:3000`):** `/`, `/pantalla`, `/admin` y proxy `/api` funcionando contra Slim en 8000.
- **Estados:** `delayed` con aviso y `offline` ocultando la cifra; celebración automática con datos simulados a `100.123`; landing posterior a celebración con «Ya somos más de 100.000».
- **Responsive:** 390, 1024, 1100, 1200, 1280, 1366, 1440, 1920; `/pantalla` 1024×768, 1366×768 y 1920×1080; sin scroll horizontal ni cifras recortadas.
- **Herramientas:** `composer validate --no-check-publish`, `php -l`, `composer db:migrate`, `composer build:frontend` y `assets npm run typecheck` correctos.
- **Servicios de prueba:** parados al cerrar la sesión; puertos 3000 y 8000 libres.

## 5. Estado al cerrar

- Repositorio local en `/home/antoniohh/Proyectos/ig100khoy`.
- Base local `db/database.sqlite` con 7 snapshots y `celebration_override=auto`.
- `celebration_override=auto`.
- `.env` local con clave de pruebas y token; **no se versiona**.
- Sin desplegar todavía en IONOS ni cron configurado.

## 6. Pendientes / próximos pasos

1. Seguir `docs/plans/10-pasos-produccion.md` para publicar en `ig100k.hoyextremadura.es`.
2. Crear `.env` de producción con clave y token nuevos.
3. Subir `vendor/` y `public/build/`, migrar la base y dar permisos a `db/` y `var/`.
4. Configurar cron-job.org cada 15 minutos contra `POST /api/refresh`.
5. Verificar `/api/health`, primera lectura, landing, `/pantalla` y `/admin` en producción.
6. Enlazar la landing desde noticias y, cuando esté en producción, preparar release `v1.0.0`.
