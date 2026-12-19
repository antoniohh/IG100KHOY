# IG100K HOY

Landing y contador en directo del camino de **HOY Extremadura (@hoy_extremadura)** hasta los **100.000 seguidores en Instagram**, con modo pantalla para la redacción, celebración automática y panel de control.

> Estado: **v0.1.0** · Primera subida a Git (19/12/2026) · **Pendiente de despliegue en producción** · Backend Slim 4 + Eloquent/SQLite + frontend Vite/React.

## Stack

- **Backend:** PHP 8.4, **Slim 4**, **PHP-DI** (contenedor de dependencias), **Eloquent** (`illuminate/database`) sobre SQLite, `vlucas/phpdotenv` y **Monolog** para logs. Sin JWT ni usuarios: el panel usa sesión PHP.
- **Frontend:** Vite + React 19 + TypeScript + Tailwind CSS 4 + Lucide + `qrcode`.
- **Datos:** SQLite en `db/database.sqlite` (fuera de `public/`).
- **Estructura:** patrón de **Brody**: `assets/` para el frontend, `src/` para el backend PHP (`App\`), `config/`, `db/`, `public/`, `bin/` y `var/`.

## Puesta en marcha

Requisitos: PHP 8.4 con `pdo_sqlite`, `sqlite3`, `mbstring`, `curl` y `opcache`; Composer 2; Node ≥ 20.19 / 22.12 y npm.

```bash
cd IG100KHOY
cp .env.example .env

# Genera y pega el hash de la clave del panel
php -r 'echo password_hash("TU_CLAVE", PASSWORD_DEFAULT), PHP_EOL;'

# Genera y pega el token para cron-job.org
openssl rand -hex 32

composer install          # instala PHP y ejecuta build:frontend
composer db:migrate       # crea tablas e índices en db/database.sqlite
composer start            # http://localhost:8000
```

`composer start` equivale a `php -S localhost:8000 -t public` y sirve la SPA compilada y la API desde el mismo origen.

### Desarrollo con Vite

Brody-style: dos terminales.

```bash
# Terminal 1 — backend Slim
composer start            # http://localhost:8000

# Terminal 2 — frontend con HMR
cd assets
npm run dev               # http://localhost:3000, proxy /api -> localhost:8000
```

Abre `http://localhost:3000`. El frontend de `assets/` se compila a `public/build/` con `composer build:frontend`.

### Composer scripts

| Script | Qué hace |
|---|---|
| `composer install` | Instala dependencias PHP y ejecuta `build:frontend` (post-install). |
| `composer build:frontend` | `cd assets && npm install && npm run build`; genera `public/build/`. |
| `composer start` | `php -S localhost:8000 -t public` (API + SPA + estáticos). |
| `composer db:migrate` | Aplica `db/schema.sql` de forma idempotente. |
| `composer refresh -- --force` | Lanza una lectura de Instagram desde CLI. |

Para el frontend: `cd assets && npm run build` o `npm run typecheck` si solo quieres comprobar tipos.

## Datos que se obtienen de Instagram

Fuente: HTML público `https://www.instagram.com/hoy_extremadura/` descargado con cURL desde el servidor. Sin API oficial de Meta, sin login y sin guardar HTML bruto.

Del HTML se extraen `username`, `full_name`, `biography`, `followers` (`follower_count` exacto del JSON embebido), `following`, `posts` (desde `og:description`), `profile_pic_url` y `is_verified`. El avatar visible es local (`assets/public/avatar.jpg`); no se enlaza la URL temporal de Instagram.

Si Instagram devuelve login, bloqueo o HTML inesperado: **no se inserta snapshot**, se registra el error en `fetch_log` y `var/logs/app.log`, y la web pasa a estado `delayed` u `offline` según la antigüedad del último dato bueno.

## SQLite y modelos Eloquent

- `db/schema.sql` + `db/migrate.php` (patrón Brody).
- `db/database.sqlite` (ignorado por Git; en producción se crea con `composer db:migrate`).
- Modelos en `src/Model/`: `Snapshot` (`snapshots`), `FetchLog` (`fetch_log`) y `Setting` (`settings`).
- No se guarda una fila por visita: una por lectura correcta. El frontend solo lee `/api/stats`.

## Actualización sin cron en IONOS

IONOS no permite cron jobs; se delega en **cron-job.org**:

1. URL: `https://ig100k.hoyextremadura.es/api/refresh`
2. Método: **POST**
3. Cabecera: `X-Cron-Token: <CRON_TOKEN>` (también vale `Authorization: Bearer <token>` o `?token=`).
4. Cada **15 minutos**.
5. Timeout 30 s y aviso por email si falla.

El endpoint tiene lock de archivo (`var/locks/refresh.lock`) y debounce de 8 minutos (`FETCH_INTERVAL_MINUTES`): si ya hay una lectura reciente devuelve `skipped: true`. Si falla responde `502`.

### Frescura

- `fresh` (< 20 min): contador normal.
- `delayed` (20–40 min): último valor con aviso visible.
- `offline` (> 40 min): se oculta la cifra y aparece «Reconectando con Instagram…».

`GET /api/health` responde `200` solo si está `fresh` y `503` en `delayed`/`offline` o sin datos. `GET /api/stats` siempre responde `200` y la salud viaja en `health`.

## Celebración y panel `/admin`

- Al detectar `followers >= GOAL` se guarda `reached_100k_at` y `celebration_override=auto` activa el modo celebración en landing y `/pantalla`.
- El panel `/admin` permite:
  - **Actualizar ahora** (lectura inmediata).
  - **Automático / Activar / Desactivar** la celebración.
  - Ver estado, salud, crecimiento, configuración y últimas 20 lecturas.
- Autenticación: clave con `password_hash` en `ADMIN_PASSWORD_HASH`, sesión PHP `ig100khoy_admin` (`HttpOnly`, `SameSite=Lax`), CSRF en todas las acciones y `AdminAuthMiddleware` para las rutas protegidas.
- El estado persiste en SQLite.

## API

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/stats` | Público | Último snapshot, perfil, progreso, estadísticas, celebración y salud. |
| `GET` | `/api/health` | Público | `200` si fresco; `503` si no. |
| `POST` | `/api/refresh` | Token de cron | Scraping + snapshot + log; debounce y lock. |
| `GET` | `/api/admin/session` | Público | Sesión y CSRF si está autenticado. |
| `POST` | `/api/admin/login` | Público | `{ "password": "..." }`. |
| `POST` | `/api/admin/logout` | Sesión + CSRF | Cierra sesión. |
| `GET` | `/api/admin/status` | Sesión | Estado completo, configuración y últimas lecturas. |
| `POST` | `/api/admin/refresh` | Sesión + CSRF | Fuerza lectura inmediata. |
| `POST` | `/api/admin/celebration` | Sesión + CSRF | `{ "mode": "auto" \| "on" \| "off" }`. |

Las rutas `/api/admin/logout`, `/api/admin/status`, `/api/admin/refresh` y `/api/admin/celebration` pasan por `AdminAuthMiddleware`. Las rutas API desconocidas responden JSON 404.

## Arquitectura

```text
public/index.php
  ├─ vendor/autoload + Dotenv
  ├─ PHP-DI ContainerBuilder + config/container.php
  ├─ Boot Eloquent Capsule (SQLite)
  ├─ Slim AppFactory + CorsMiddleware + Routing + ErrorMiddleware
  ├─ config/routes.php
  └─ app->run()

Petición /api/stats
  └─ src/Controller/StatsController
       └─ src/Service/StatsService
            └─ src/Model/Snapshot + Setting (Eloquent)
                 └─ db/database.sqlite
```

## Estructura

```text
IG100KHOY/
├── assets/                       Frontend (React + Vite)
│   ├── public/                   avatar.jpg, favicon.svg
│   ├── src/                      components, lib, pages, App.tsx, index.css
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts            proxy /api -> localhost:8000; build a ../public/build
├── bin/
│   └── refresh.php               Lectura desde CLI
├── config/
│   ├── container.php             PHP-DI: Eloquent, Logger, modelos, servicios, controladores
│   └── routes.php                Rutas Slim API + SPA fallback
├── db/
│   ├── schema.sql                snapshots, fetch_log, settings
│   ├── migrate.php               Aplica schema.sql (idempotente)
│   └── database.sqlite           Generado, ignorado por Git
├── public/                       Raíz de documentos en IONOS
│   ├── index.php                 Front controller Slim 4
│   ├── .htaccess                 Rewrite a index.php salvo estáticos
│   └── build/                    Frontend compilado (Vite, ignorado por Git)
├── src/                          Backend PHP (PSR-4 App\)
│   ├── Controller/               Stats, Refresh, Admin, Spa, Base
│   ├── Middleware/               CorsMiddleware, AdminAuthMiddleware
│   ├── Model/                    Snapshot, FetchLog, Setting (Eloquent)
│   └── Service/                  InstagramScraper, RefreshService, StatsService, AdminAuthService
├── var/                          logs/ y locks/ (generado, ignorado)
├── vendor/                       Dependencias Composer (ignorado)
├── docs/
│   ├── plans/                    Planes de producto, arquitectura, scraping, cron, diseño, despliegue y refactor
│   └── sessions/                 Registro de sesiones de trabajo (sesión 2026-12-19 guardada)
├── .env.example
├── composer.json
├── LICENSE
├── README.md
└── AGENTS.md
```

## Despliegue en IONOS

1. Subir el proyecto completo (o `composer install --no-dev` + `composer build:frontend` en el servidor) con `vendor/` y `public/build/`.
2. Apuntar el subdominio `ig100k.hoyextremadura.es` a `public/`.
3. Crear `.env` de producción con `DB_PATH=db/database.sqlite`, `LOG_PATH=var/logs`, `ADMIN_PASSWORD_HASH`, `CRON_TOKEN` y `GOAL=100000`.
4. Dar permisos de escritura a `db/` y `var/` para PHP.
5. Ejecutar `composer db:migrate` y una primera lectura desde `/admin` o `composer refresh -- --force`.
6. Configurar cron-job.org cada 15 minutos contra `POST /api/refresh`.
7. Abrir `/pantalla` en las pantallas de la redacción y enlazar la landing desde las noticias.

`db/`, `var/` y `.env` quedan fuera de `public/`.

## Documentación

- [`docs/README.md`](docs/README.md) — índice de la documentación.
- [`docs/plans/README.md`](docs/plans/README.md) — planes elaborados: producto, arquitectura, scraping, cron, celebración, diseño, despliegue, refactor Slim 4 y runbook de producción (`docs/plans/10-pasos-produccion.md`).
- [`docs/sessions/README.md`](docs/sessions/README.md) — sesiones de trabajo guardadas; incluye [2026-12-19-mvp-slim4-brody.md](docs/sessions/2026-12-19-mvp-slim4-brody.md).
- [`AGENTS.md`](AGENTS.md) — guía para agentes y colaboradores.

## Notas de diseño

- El número gigante con degradado usa la clase `.gradient-number` (padding vertical/horizontal compensado con márgenes negativos) para que el degradado no recorte las cifras ni arriba ni a la derecha.
- El frontend hace polling de `/api/stats` cada 30 s y recalcula la antigüedad del dato en cliente.
- `assets/src/lib/useAnimatedNumber.ts` debe llamarse siempre antes de cualquier `return` condicional (regla de hooks).
- `formatNumber` agrupa miles con punto manualmente para que `6.630` y `100.000` se vean bien en es-ES.

## Control de versiones

### v0.1.0 — 19 de diciembre de 2026 · Primera subida a Git (pendiente de producción)

**Tipo:** `Initial Release` · [Release v0.1.0 en GitHub](https://github.com/antoniohh/IG100KHOY/releases/tag/v0.1.0)

Primera subida del proyecto a Git. Aplicación completa y probada en local; **pendiente de despliegue en producción** en IONOS con cron-job.org (ver [`docs/plans/10-pasos-produccion.md`](docs/plans/10-pasos-produccion.md)).

- **Backend Slim 4 (patrón Brody):** PHP 8.4, Slim 4, PHP-DI, Eloquent sobre SQLite, Dotenv y Monolog; modelos `Snapshot`, `FetchLog` y `Setting`; migración idempotente en `db/migrate.php`.
- **Scraping de Instagram:** lectura del HTML público de `@hoy_extremadura` (sin API de Meta ni login), datos en SQLite y avatar local.
- **Actualización y frescura:** `POST /api/refresh` con token para cron-job.org cada 15 minutos, lock + debounce, estados `fresh` / `delayed` / `offline` y `/api/health`.
- **Celebración y panel `/admin`:** celebración automática al alcanzar 100.000 (`auto` / `on` / `off`), sesión PHP + CSRF y estado persistente.
- **Frontend React + Vite en `assets/`:** landing, modo `/pantalla` 16:9, panel `/admin`, tema editorial oscuro, responsive y build a `public/build/`.
- **Documentación:** planes en `docs/plans/` (incluido el runbook de producción) y sesión de trabajo en `docs/sessions/`.
- **Licencia Vocento:** archivo `LICENSE` y resumen en este README.

> Próximo hito: `v1.0.0` tras el despliegue en `ig100k.hoyextremadura.es`, la configuración de cron-job.org y la verificación en producción.

## Licencia

Copyright (c) 2026 Vocento. Todos los derechos reservados.

Este software es propiedad del Grupo Vocento y no se concede licencia alguna para su uso, copia, modificación, distribución o divulgación sin autorización expresa y por escrito. Consulta el texto completo en [`LICENSE`](LICENSE).
