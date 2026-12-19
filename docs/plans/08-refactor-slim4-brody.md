# 08 · Refactor a Slim 4 (patrón Brody)

## Motivo

El primer backend funcionaba, pero el usuario no estaba cómodo con su estructura ni con la forma de trabajar: clases PHP propias con autoload manual, PDO directo, frontend en la raíz, proxy Node y scripts `npm run dev`. Pidió replicar explícitamente **Brody**, su plataforma editorial basada en Slim 4.

## Qué se ha replicado de Brody

| Pieza | Brody | IG100K HOY |
|---|---|---|
| Framework | Slim 4 | Slim 4 (`slim/slim`, `slim/psr7`) |
| Contenedor | PHP-DI + Slim Bridge | PHP-DI + Slim Bridge en `config/container.php` |
| Rutas | `config/routes.php` | `config/routes.php` |
| ORM | Eloquent sobre SQLite | Eloquent sobre SQLite (`snapshot`, `fetch_log`, `settings`) |
| Entorno | `vlucas/phpdotenv` | `vlucas/phpdotenv` |
| Logs | Monolog rotativo | Monolog en `var/logs/app.log` |
| Front controller | `public/index.php` Slim | `public/index.php` Slim |
| Frontend | `assets/` Vite React, proxy `/api` a 8000 | `assets/` Vite React, puerto 3000, proxy a 8000 |
| Backend PHP | `src/Controller`, `Middleware`, `Model`, `Service` | Misma organización, namespace `App\` |
| Base de datos | `db/schema.sql`, `db/migrate.php` | Igual, con `db/database.sqlite` |
| Comandos | `composer start`, `composer build:frontend`, `composer db:migrate` | Mismos scripts + `composer refresh` |
| Build | Vite a `public/build/` con `base: /build/` | Igual |

No se copiaron JWT, usuarios, Twig ni PHPStan porque IG100K no tiene login multiusuario ni plantillas Twig; el panel mantiene una clave única y sesión PHP con CSRF. Las rutas protegidas usan `AdminAuthMiddleware`, equivalente funcional al `AuthMiddleware` de Brody.

## Delimitación del refactor

- **Backend:** `server/` + `src/` PHP antiguos eliminados; nuevo backend en `src/Controller`, `src/Middleware`, `src/Model`, `src/Service`.
- **Frontend:** `src/`, `index.html`, `tsconfig.json`, `vite.config.ts`, `static/` y `package*.json` movidos a `assets/`; `static/` pasa a `assets/public/`. Sin cambios de diseño ni de lógica React.
- **Datos:** `storage/ig100khoy.sqlite` checkpoint y copia a `db/database.sqlite`; `storage/` eliminado.
- **Configuración:** `.env` actualizado con `DB_PATH=db/database.sqlite` y `LOG_PATH=var/logs`.
- **API:** mismas rutas y mismas formas de respuesta para no tocar el frontend.
  - `/api/stats` → `{ ok, data }`
  - `/api/health` → salud con `ok`
  - `/api/refresh` → resultado del refresh
  - admin session/login/status/refresh/celebration → mismas claves que antes
- **Frontend dev:** ya no existe `npm run dev` raíz; ahora `composer start` + `cd assets && npm run dev`, con Vite en `http://localhost:3000` y proxy `/api` a `http://localhost:8000`.

## Comportamiento que se conserva íntegro

- Scraping HTML de Instagram, campos extraídos y `CURLOPT_ENCODING => ''`.
- Lock y debounce, snapshots, `fetch_log`, `settings`, salud y celebración.
- Token de cron, login admin, CSRF, logout y modos `auto/on/off`.
- Los tres modos de visualización y todos los arreglos de diseño, incluido `.gradient-number`.
- La base de datos local existente y el histórico de snapshots.

## Verificación realizada tras el refactor

- `composer validate --no-check-publish` correcto.
- `php -l` sobre todos los PHP, sin errores.
- `composer db:migrate` idempotente sobre `db/database.sqlite`.
- `composer refresh -- --force` funcional con Slim/Eloquent (lectura real: 98.820 seguidores, 6.630 publicaciones en la prueba).
- `php -S localhost:8000 -t public` (equivalente a `composer start`): `/`, `/pantalla`, `/admin`, `/build/favicon.svg`, `/build/avatar.jpg`, `/api/stats` y `/api/health` responden.
- Flujo admin completo con Slim: login malo 401, login bueno 200 + CSRF, `status` sin sesión 401, celebración sin CSRF 403, `on/off/auto`, refresco forzado, token de cron con debounce y logout.
- Vite en `assets/` puerto 3000: `/`, `/pantalla`, `/admin` y proxy `/api` funcionan contra Slim en 8000.
- Navegador sobre `http://localhost:8000`: landing, `/pantalla` y `/admin` sin errores de consola ni scroll horizontal.

## Pendiente / notas

- `composer install` ejecuta `post-install-cmd` → `build:frontend`; si se instala en un entorno sin Node/npm, usar `--no-scripts` y subir `public/build/` ya compilado.
- En IONOS, subir `vendor/` y `public/build/` para no depender de Composer/Node en el hosting.
