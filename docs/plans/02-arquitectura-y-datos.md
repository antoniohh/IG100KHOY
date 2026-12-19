# 02 · Arquitectura y datos

## Decisión final

Se replica el patrón de **Brody**:

- **Backend:** PHP 8.4 + **Slim 4** + **PHP-DI** + **Eloquent** sobre SQLite + Dotenv + Monolog.
- **Frontend:** Vite + React 19 + TypeScript + Tailwind CSS 4 + Lucide + `qrcode`, en `assets/`.
- **Servidor:** Apache/PHP de IONOS con raíz de documentos en `public/`.
- **Datos:** SQLite en `db/database.sqlite`, fuera de `public/`.

### Evolución de la decisión

1. Se partió de un contador con landing, pantalla y celebración; el hosting real es IONOS (donde ya corren Hooper y Brody) y no permite cron jobs.
2. Se eligió PHP + SQLite para el backend por encajar con IONOS y Brody, evitando Node en producción.
3. El backend inicial se escribió con clases propias, autoload casero y PDO directo, con el frontend en la raíz y un `npm run dev` que arrancaba Vite y PHP.
4. El usuario pidió replicar explícitamente **Brody con Slim 4**. Se migró a Composer + Slim 4 + PHP-DI + Eloquent + Dotenv + Monolog, frontend a `assets/`, `config/container.php`, `config/routes.php`, `db/migrate.php`, `composer start` y Vite independiente en el puerto 3000.

## Estructura final

```text
config/container.php      PHP-DI: Capsule, Logger, modelos, servicios, controladores y middleware
config/routes.php         Rutas Slim /api/* + fallback SPA
db/schema.sql             Tablas e índices
db/migrate.php            Aplica schema.sql (idempotente)
db/database.sqlite        SQLite (no versionado)
public/index.php          Front controller Slim 4
public/.htaccess          Rewrite a index.php salvo estáticos
public/build/             Frontend compilado por Vite
assets/                   Frontend React/Vite (src, public, package.json...)
src/Controller/           StatsController, RefreshController, AdminController, SpaController, BaseController
src/Middleware/           CorsMiddleware, AdminAuthMiddleware
src/Model/                Snapshot, FetchLog, Setting (Eloquent)
src/Service/              InstagramScraper, RefreshService, StatsService, AdminAuthService
bin/refresh.php           Lectura desde CLI
var/logs/                 app.log (Monolog)
var/locks/                refresh.lock
```

## Flujo de una petición

```text
POST /api/refresh (cron)
  public/index.php → Slim → routes.php → RefreshController
    → RefreshService
        ├─ flock + debounce
        ├─ InstagramScraper::fetch()
        ├─ Eloquent Snapshot::create()
        ├─ Eloquent Setting::setIfMissing('reached_100k_at')
        └─ Eloquent FetchLog::create()
    ← JSON { ok, skipped, followers, ... }

GET /api/stats (landing / pantalla / admin)
  StatsController → StatsService → Snapshot/Setting → JSON { ok, data }
```

## Modelo de datos

- **`snapshots`**: una fila por lectura correcta. Campos: `followers`, `following_count`, `posts`, `username`, `full_name`, `biography`, `profile_pic_url`, `is_verified`, `source`, `fetched_at` (UTC ISO).
- **`fetch_log`**: una fila por intento, con `started_at`, `finished_at`, `ok`, `source`, `http_status`, `error`, `duration_ms`.
- **`settings`**: clave/valor; `celebration_override` (`auto` por defecto) y `reached_100k_at`.

No se guarda una fila por visita ni HTML bruto. El histórico se construye con las lecturas del cron; a 15 minutos son ~96 filas/día, trivial para SQLite.

## API

| Método | Ruta | Acceso | Respuesta |
|---|---|---|---|
| GET | `/api/stats` | Pública | `{ ok, data }` con perfil, progreso, celebración, estadísticas y salud. |
| GET | `/api/health` | Pública | `200` si `fresh`; `503` si `delayed`/`offline` o sin datos. |
| POST | `/api/refresh` | Token de cron | Resultado del scraping; `502` si falla. |
| GET | `/api/admin/session` | Pública | `{ ok, authenticated, csrfToken }`. |
| POST | `/api/admin/login` | Pública | Inicia sesión y devuelve CSRF. |
| POST | `/api/admin/logout` | Sesión + CSRF | Cierra sesión. |
| GET | `/api/admin/status` | Sesión | Estado admin, configuración y últimas 20 lecturas. |
| POST | `/api/admin/refresh` | Sesión + CSRF | Fuerza lectura inmediata. |
| POST | `/api/admin/celebration` | Sesión + CSRF | Cambia `auto` / `on` / `off`. |

## Configuración

`.env` en la raíz: `APP_NAME`, `APP_ENV`, `APP_DEBUG`, `APP_URL`, `DB_PATH` (`db/database.sqlite`), `LOG_PATH` (`var/logs`), `IG_USERNAME`, `GOAL`, `FETCH_INTERVAL_MINUTES`, `STALE_AFTER_MINUTES`, `OFFLINE_AFTER_MINUTES`, `ADMIN_PASSWORD_HASH`, `CRON_TOKEN`.

## Decisiones descartadas

- **Node en producción:** el hosting real es IONOS con PHP/SQLite.
- **Backend casero con PDO y autoload manual:** sustituido por Slim 4 + Eloquent + PHP-DI por petición del usuario.
- **Base de datos en `storage/`:** movida a `db/database.sqlite`, como Brody.
- **Cron job propio en IONOS:** no está disponible en el plan.
- **GitHub Actions para actualizar:** descartado por retrasos de hasta 6 horas observados en otros proyectos (luz y gasolina).
- **Scraping desde el navegador:** descartado por CORS y para no exponer la lógica ni multiplicar peticiones.
