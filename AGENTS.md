# AGENTS.md — IG100K HOY

Guía para agentes de IA y colaboradores. La app sigue el patrón de **Brody**: Slim 4 + PHP-DI + Eloquent/SQLite en el backend y Vite + React en `assets/`.

## Resumen

**IG100K HOY** es la landing y el contador en directo de los seguidores de `@hoy_extremadura` en Instagram camino de los 100.000. Se usa en la web (enlazada desde noticias), en pantallas 16:9 de la redacción y en un panel privado para controlar la celebración.

- **Backend:** PHP 8.4, Slim 4, PHP-DI, Eloquent (`illuminate/database`) sobre SQLite, Dotenv y Monolog. Sin Composer no arranca.
- **Frontend:** React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + Lucide + `qrcode`, en `assets/`.
- **Hosting real:** IONOS, subdominio `ig100k.hoyextremadura.es`, sin cron jobs nativos.
- **Actualización:** cron-job.org cada 15 min contra `POST /api/refresh`; nunca consulta Instagram desde el navegador. En producción usa **Meta Graph API oficial** (`IG_ACCESS_TOKEN` + `IG_ACCOUNT_ID`); en local sin token usa scraping HTML de respaldo.
- **Estado:** `v1.0.0` (en producción en `https://ig100k.hoyextremadura.es`).

## Comandos

```bash
composer install              # PHP + ejecuta post-install build:frontend
composer build:frontend       # cd assets && npm install && npm run build
composer db:migrate           # aplica db/schema.sql (idempotente)
composer refresh -- --force   # lectura real de Instagram desde CLI
composer start                # php -S localhost:8000 -t public (API + SPA)

# Desarrollo frontend con HMR (otro terminal)
cd assets && npm run dev      # http://localhost:3000, proxy /api -> localhost:8000
cd assets && npm run typecheck
```

Abre `http://localhost:8000` para la app servida por Slim; `http://localhost:3000` solo en desarrollo Vite.

## Estructura (patrón Brody)

```text
config/container.php       PHP-DI: Capsule SQLite, Logger, modelos, servicios, controladores, middleware
config/routes.php          Rutas Slim /api/* + fallback SPA
db/schema.sql              snapshots, fetch_log, settings
db/migrate.php             Aplica schema.sql con PDO directo (solo migración)
db/database.sqlite         SQLite (ignorado por Git)
public/index.php           Front controller Slim: autoload, Dotenv, contenedor, Capsule, middleware, rutas
public/.htaccess           Rewrite a index.php salvo estáticos
public/build/              Build Vite (ignorado por Git)
assets/                    Frontend completo (package.json, vite.config.ts, src/, public/)
src/Controller/            StatsController, RefreshController, AdminController, SpaController, BaseController
src/Middleware/            CorsMiddleware, AdminAuthMiddleware
src/Model/                 Snapshot, FetchLog, Setting (Eloquent)
src/Service/               InstagramScraper, RefreshService, StatsService, AdminAuthService, ScraperException
bin/refresh.php            Comando CLI de lectura
bin/meta-token.php         Asistente CLI local para obtener token permanente de Página de Meta
var/logs/app.log           Monolog (ignorado por Git)
var/locks/refresh.lock     Lock de scraping (ignorado por Git)
docs/plans/                Planes elaborados (producto, arquitectura, fuentes/Meta Graph API, cron, diseño, despliegue, refactor)
docs/sessions/             Sesiones de trabajo cerradas (bajo confirmación del usuario)
```

## Documentación y sesiones

- Los planes elaborados viven en `docs/plans/` (índice en `docs/plans/README.md`); el runbook de salida a producción es `docs/plans/10-pasos-produccion.md` y la integración de Meta Graph API e investigación de fuentes está en `docs/plans/11-meta-graph-api-e-investigacion-fuentes.md`. Si cambia una decisión relevante, actualizar el plan afectado y `docs/plans/09-hoja-de-ruta-y-estado.md`.
- Las sesiones de trabajo cerradas viven en `docs/sessions/`; ver convención en `docs/sessions/README.md`.
- **No crear un archivo de sesión nuevo sin confirmación del usuario.** Al terminar una tanda de trabajo, preguntar si se cierra la sesión; solo entonces escribir `docs/sessions/YYYY-MM-DD-tema.md` y actualizar su README. Las sesiones `2026-12-19-mvp-slim4-brody.md` y `2026-12-21-produccion-ionos-meta-graph-api.md` ya están cerradas.
- `docs/README.md` es el índice documental; mantenerlo enlazado desde README y AGENTS.

## Reglas críticas

1. **Slim 4 + PHP-DI + Eloquent.** No volver a un front controller casero ni a PDO directo en servicios/controladores (solo `db/migrate.php` usa PDO para aplicar el esquema). Las dependencias se registran en `config/container.php`; las rutas en `config/routes.php`.
2. **Frontend solo en `assets/`.** No crear React/CSS/TS en la raíz ni en `src/` (que es PHP). `public/` es solo la raíz de documentos y build generado.
3. **Meta Graph API en producción + respaldo HTML en local.** En IONOS el scraping directo sufre `429` (IPv6) y login wall (IPv4); por ello en producción se consulta la **Meta Graph API oficial** (`graph.facebook.com/v22.0/{IG_ACCOUNT_ID}` con `IG_ACCESS_TOKEN` permanente de Página, `source: instagram_graph_api`). Si `IG_ACCESS_TOKEN` o `IG_ACCOUNT_ID` están vacíos (local), `InstagramScraper` cae automáticamente al HTML público de `https://www.instagram.com/{username}/` sin login ni guardado de HTML bruto. Avatar local en `assets/public/avatar.jpg`.
4. **No scrapear desde el navegador ni en `/api/stats`.** Solo `POST /api/refresh` (token de cron) y `POST /api/admin/refresh` (sesión + CSRF).
5. **Sin cron en IONOS.** cron-job.org cada 15 min; `RefreshService` tiene lock de archivo y debounce (`FETCH_INTERVAL_MINUTES`, 8 min). Los fallos van a `fetch_log` y `var/logs/app.log`.
6. **Frescura:** `fresh` (<20 min), `delayed` (20–40 min, aviso visible), `offline` (>40 min, se oculta la cifra). Configurable con `STALE_AFTER_MINUTES` / `OFFLINE_AFTER_MINUTES`. `/api/health` devuelve 200 solo si `fresh`.
7. **Celebración:** al insertar un snapshot con `followers >= GOAL` se guarda `reached_100k_at`; con `celebration_override=auto` se activa sola. El admin puede poner `auto`, `on` u `off`; persiste en SQLite. El landing posterior a desactivarla muestra «Ya somos más de 100.000» y sigue contando.
8. **Seguridad del panel:** `AdminAuthService` con `password_hash` (`ADMIN_PASSWORD_HASH`), sesión PHP `ig100khoy_admin` (`HttpOnly`, `SameSite=Lax`, `secure` en HTTPS), CSRF obligatorio en POST y `AdminAuthMiddleware` en rutas protegidas. Token de cron con `hash_equals`; el endpoint `/api/refresh` solo acepta POST.
9. **SQLite fuera de `public/`.** Ruta `db/database.sqlite` (`DB_PATH`); logs en `var/logs` (`LOG_PATH`); locks en `var/locks`.
10. **No romper el frontend:** el modelo de respuesta se mantiene: `/api/stats` → `{ ok, data }`; admin login/session → `{ ok, authenticated, csrfToken }`; status/refresh/celebration usan `data`; errores `{ ok:false, error }`.
11. **Diseño:** mantener el tema oscuro editorial (negro/crema/coral-magenta-violeta). Los números grandes usan `.gradient-number` (padding + márgenes negativos) para que el `background-clip:text` no recorte arriba/abajo/derecha. No volver a `leading` sin esa clase.
12. **Hooks:** `useAnimatedNumber` debe ejecutarse siempre en el mismo orden; en `ScreenPage` va antes de los `return` condicionales.

## Flujo de datos

```text
cron-job.org ──POST /api/refresh (X-Cron-Token)──► public/index.php (Slim)
                                                       └─ RefreshController
                                                           └─ RefreshService
                                                               ├─ InstagramScraper
                                                               ├─ Snapshot (Eloquent)
                                                               ├─ FetchLog (Eloquent)
                                                               └─ Setting (Eloquent)

Landing /pantalla /admin ──GET /api/stats cada 30 s──► StatsController
                                                         └─ StatsService (Eloquent + Setting)
```

## Variables de entorno

`APP_NAME`, `APP_ENV`, `APP_DEBUG`, `APP_URL` (opcional), `DB_PATH` (`db/database.sqlite`), `LOG_PATH` (`var/logs`), `IG_USERNAME`, `GOAL`, `FETCH_INTERVAL_MINUTES`, `STALE_AFTER_MINUTES`, `OFFLINE_AFTER_MINUTES`, `IG_ACCESS_TOKEN`, `IG_ACCOUNT_ID`, `IG_GRAPH_API_VERSION` (`v22.0`), `ADMIN_PASSWORD_HASH` (envolver en comillas simples `'$2y$...'` para que `phpdotenv` no interpole `$`), `CRON_TOKEN`.

Generar hash/tokens:

```bash
php -r 'echo password_hash("MI_CLAVE", PASSWORD_DEFAULT), PHP_EOL;'
openssl rand -hex 32
php bin/meta-token.php <APP_ID> "<APP_SECRET>" "<SHORT_LIVED_USER_TOKEN>" <IG_ACCOUNT_ID>
```

## Convenciones

- PHP estricto (`declare(strict_types=1)`), namespace `App\`. Controladores extienden `BaseController` (`json`, `jsonSuccess`, `jsonError`, `jsonBody`). No usar `getParsedBody()` salvo que se añada BodyParsingMiddleware: los controladores leen JSON con `jsonBody($request)`.
- Modelos Eloquent con `$timestamps = false` (las fechas se guardan como ISO UTC en `fetched_at`, `started_at`, etc.). `Setting` tiene primary key string `key`.
- Servicios con dependencias inyectadas desde `config/container.php`; nada de `new PDO` fuera de `db/migrate.php`.
- Logging con Monolog (`var/logs/app.log`); errores de scraping dentro de `RefreshService`.
- Frontend: `assets/src/lib/api.ts` centraliza las llamadas; los hooks de polling están en `useStats.ts`; `formatNumber` formatea miles manualmente; el router mínimo de `App.tsx` sirve `/`, `/pantalla`, `/admin` (Slim hace el fallback a `public/build/index.html`).
- `assets/vite.config.ts`: `base` es `/` en dev y `/build/` en build; `outDir` es `../public/build`; proxy `/api` a `http://localhost:8000`; puerto 3000.
- `.env` no se versiona; no commitear `vendor/`, `assets/node_modules/`, `public/build/`, `db/*.sqlite*` ni `var/`.

## Cambios típicos

### Añadir una ruta API
1. Método en un controlador de `src/Controller/` (extendiendo `BaseController`).
2. Registrar ruta en `config/routes.php` (grupo `/api`; middleware `AdminAuthMiddleware` si es admin).
3. Si necesita servicio/modelo nuevo, registrarlo en `config/container.php`.
4. Actualizar frontend (`assets/src/lib/api.ts`) y README.

### Añadir campo al snapshot
1. `db/schema.sql` (columna) y migración/alter si la BD ya existe (SQLite no tiene `ADD COLUMN IF NOT EXISTS`).
2. `Snapshot::$fillable` y `$casts`.
3. `InstagramScraper` (extracción), `RefreshService` (mapeo al crear), `StatsService` (respuesta pública), frontend si se muestra.
4. `db/migrate.php` y documentación.

### Cambiar el diseño del contador
Mantener `.gradient-number` en `src/index.css` y las clases de tamaño; comprobar que no se recorta con 98.820, 100.000 y 100.999 en 390, 1024, 1280, 1440 y 1920 px, y en `/pantalla` 1024×768, 1366×768 y 1920×1080.

## Checklist antes de entregar

- [ ] `composer validate --no-check-publish` y `php -l` sin errores.
- [ ] `composer db:migrate` idempotente.
- [ ] `composer refresh -- --force` inserta snapshot y log.
- [ ] `composer start` sirve `/`, `/pantalla`, `/admin`, `/build/*` y `/api/*` en `localhost:8000`.
- [ ] `cd assets && npm run build` compila sin errores (o `composer build:frontend`).
- [ ] `POST /api/refresh` rechaza sin token / con token hace debounce; admin exige sesión + CSRF.
- [ ] Login admin, logout, actualizar ahora y modos `auto/on/off` funcionan; dejar `auto` al terminar.
- [ ] Sin scroll horizontal en 390, 1024, 1440 y 1920; cifras sin recortes arriba/derecha.
- [ ] `delayed` avisa y `offline` oculta la cifra.
- [ ] README/AGENTS actualizados si cambia arquitectura, comandos o API.
- [ ] Parar servidores de prueba al terminar.
