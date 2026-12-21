# 10 · Pasos para producción (runbook)

Plan operativo independiente para publicar **IG100K HOY** en IONOS con el subdominio `ig100k.hoyextremadura.es` y raíz de documentos en `public/`.

> Decisión: **no** se usa una subcarpeta tipo `hoyextremadura.es/ig100k/public/`. Se mantiene el subdominio para tener los archivos privados fuera del webroot y evitar cambios de rutas.

## 0. Antes de tocar IONOS

- [ ] Confirmar que el subdominio `ig100k.hoyextremadura.es` apunta a una carpeta propia, por ejemplo `/ig100khoy`, y que su raíz de documentos es `/ig100khoy/public`.
- [ ] Confirmar PHP 8.4 en el subdominio con extensiones `pdo_sqlite`, `sqlite3`, `mbstring`, `curl` y `opcache`.
- [ ] Confirmar `mod_rewrite` activo y certificado HTTPS para el subdominio.
- [ ] Tener acceso al proyecto local `/home/antoniohh/Proyectos/IG100KHOY` y decidir si la subida será por FTP/gestor de archivos o por SSH.

## 1. Congelar y preparar el paquete local

```bash
cd /home/antoniohh/Proyectos/IG100KHOY

# Dependencias PHP sin dev y autoload optimizado; no ejecutar scripts npm aquí
composer install --no-dev --optimize-autoloader --no-scripts

# Comprobaciones
composer validate --no-check-publish
find src config public/index.php bin db -name '*.php' -print0 | xargs -0 -n1 php -l

# Compilar frontend -> public/build/
composer build:frontend
```

Comprobar que existe `public/build/index.html` y que las rutas del HTML apuntan a `/build/assets/...`.

### Qué se sube

```text
assets/                 (sin assets/node_modules)
bin/
config/
db/schema.sql
db/migrate.php
public/
  index.php
  .htaccess
  build/                (imprescindible)
src/
vendor/                 (imprescindible si no se ejecuta Composer en IONOS)
composer.json
composer.lock
.env.example
README.md
AGENTS.md
docs/
.env                    (se crea para producción)
```

### Qué NO se sube

- `assets/node_modules/`
- `.env` local
- `db/database.sqlite` local (con snapshots de prueba)
- `var/logs/*`, `var/locks/*`, `.vite/`, `.git/`

## 2. Crear el `.env` de producción

En la raíz del proyecto en IONOS (fuera de `public/`), con permisos restrictivos (`600` si se puede):

```env
APP_NAME="IG100K HOY"
APP_ENV=production
APP_DEBUG=false
APP_URL=https://ig100k.hoyextremadura.es

DB_PATH=db/database.sqlite
LOG_PATH=var/logs

IG_USERNAME=hoy_extremadura
GOAL=100000
FETCH_INTERVAL_MINUTES=8
STALE_AFTER_MINUTES=20
OFFLINE_AFTER_MINUTES=40

# Meta Graph API (necesario en IONOS porque Instagram bloquea la IP de hosting)
IG_ACCESS_TOKEN=<token permanente de página>
IG_ACCOUNT_ID=<id cuenta empresa Instagram>
IG_GRAPH_API_VERSION=v22.0

# Hash bcrypt entre comillas simples para que phpdotenv no interpole $
ADMIN_PASSWORD_HASH='<hash nuevo>'
CRON_TOKEN=<token nuevo>
```

Generar en local (no reutilizar los valores de pruebas):

```bash
php -r 'echo password_hash("CLAVE_SEGURA_DEL_PANEL", PASSWORD_DEFAULT), PHP_EOL;'
openssl rand -hex 32
php bin/meta-token.php <APP_ID> "<APP_SECRET>" "<SHORT_LIVED_USER_TOKEN>" <IG_ACCOUNT_ID>
```

- Pegar el hash entre comillas simples en `ADMIN_PASSWORD_HASH`.
- Pegar el resultado hexadecimal en `CRON_TOKEN`.
- Pegar el token permanente (`expires_at=0`) generado por `bin/meta-token.php` en `IG_ACCESS_TOKEN` y el ID de cuenta en `IG_ACCOUNT_ID` (ver detalles en [`11-meta-graph-api-e-investigacion-fuentes.md`](11-meta-graph-api-e-investigacion-fuentes.md)).
- No subir estos valores al repositorio ni compartirlos por chat.

## 3. Base de datos

Elegir una de las dos vías:

### Vía A · Hay SSH/terminal en IONOS

```bash
cd /ruta/a/ig100khoy
php db/migrate.php
```

Debe crear `db/database.sqlite` con las tablas `snapshots`, `fetch_log`, `settings` y el valor `celebration_override=auto`.

### Vía B · No hay SSH

1. Pedir/crear un `database.sqlite` limpio ya migrado (sin snapshots locales).
2. Subirlo a `db/database.sqlite`.
3. Verificar que existe y que PHP puede escribir en `db/`.

No subir la base local de pruebas salvo que se quiera conservar expresamente su histórico.

## 4. Permisos

- `db/`: escritura para el usuario de PHP (SQLite + ficheros `-wal`/`-shm`), por ejemplo `775`.
- `var/`: escritura para logs y lock; crear `var/logs` y `var/locks` si no existen.
- `public/build/`, `vendor/`, `config/`, `src/`: solo lectura.
- `.env`: lectura para PHP, sin permisos públicos.

## 5. Primera lectura y humo

1. Abrir `https://ig100k.hoyextremadura.es/admin`.
2. Iniciar sesión con la clave de producción.
3. Pulsar **Actualizar ahora**.
4. Comprobar que el panel muestra seguidores, perfil, salud y una fila en «Últimas lecturas».
5. Abrir `https://ig100k.hoyextremadura.es/api/health`; debe responder `200` con `ok: true`, `level: "fresh"`.
6. Abrir `https://ig100k.hoyextremadura.es/api/stats`; debe devolver `ok: true` y `data.profile`.
7. Abrir `/` y `/pantalla`; comprobar que cargan avatar, fuentes, QR y contador.

## 6. Configurar cron-job.org

Crear un cronjob:

| Campo | Valor |
|---|---|
| URL | `https://ig100k.hoyextremadura.es/api/refresh` |
| Método | `POST` |
| Body | Vacío |
| Cabecera | `X-Cron-Token: <CRON_TOKEN>` |
| Intervalo | Cada 15 minutos |
| Timeout | 30 s |
| Aviso por email si falla | Activado |

Notas:

- El cuerpo de la solicitud no se lee; no poner el token en el body.
- El endpoint también acepta `Authorization: Bearer <token>` o `?token=<token>`, pero se prefiere cabecera.
- Ejecutar una prueba manual desde cron-job.org: debe devolver `200` con `ok: true`. Si acaba de leerse un dato, puede devolver `skipped: true` con `reason: "recent"`, que es correcto.
- Un `403` indica token incorrecto; un `502`, fallo de scraping (mirar `fetch_log` y `var/logs/app.log`).

## 7. Verificación funcional en producción

- [ ] `https://ig100k.hoyextremadura.es/` carga en móvil y escritorio sin errores de consola.
- [ ] `https://ig100k.hoyextremadura.es/pantalla` ocupa toda la pantalla sin scroll.
- [ ] `/admin` rechaza clave incorrecta y permite entrar con la correcta.
- [ ] Panel: «Actualizar ahora», celebración `Activar`, `Desactivar` y volver a `Automático` (dejar en `auto`).
- [ ] El contador coincide con Instagram tras una lectura.
- [ ] `/api/health` responde `200` y `fresh` tras el cron.
- [ ] `POST /api/refresh` sin token responde `403`.
- [ ] `POST /api/refresh` con token responde `200`/`202`.
- [ ] `.env` no es accesible: `https://ig100k.hoyextremadura.es/.env` no debe devolver contenido.
- [ ] `db/`, `var/`, `vendor/`, `config/`, `src/` no son accesibles desde el navegador.
- [ ] Cron-job.org muestra ejecuciones correctas y el panel acumula snapshots.
- [ ] Pasados unos minutos, `/api/health` sigue `fresh` y la landing refleja la hora de actualización.

## 8. Operación durante el hito de 100.000

- Mantener cron-job.org activo cada 15 minutos.
- Si la cuenta está muy cerca, pulsar **Actualizar ahora** en `/admin` para no esperar hasta la siguiente ejecución.
- Al superar 100.000, el backend guarda `reached_100k_at` y la celebración se activa sola (`auto`); landing y `/pantalla` cambian en ≤ 30 s.
- Cuando Redacción quiera terminar la celebración, pulsar **Desactivar**; la landing seguirá mostrando «Ya somos más de 100.000» y el contador real.
- Si se quiere repetir la celebración, pulsar **Activar**; para dejar el comportamiento normal, **Automático**.

## 9. Cierre y mantenimiento

- [ ] Enlazar `https://ig100k.hoyextremadura.es/` desde las noticias cuando se decida.
- [ ] Etiquetar la release `v1.0.0` cuando esté validado en producción.
- [ ] Revisar semanalmente `var/logs/app.log`, el estado de cron-job.org y el panel `/admin`.
- [ ] Hacer copia periódica de `db/database.sqlite` (y `-wal`/`-shm` si existen; lo ideal es copiar con SQLite en reposo o usando `VACUUM INTO`).
- [ ] Si se cambia de servidor o de dominio, actualizar `APP_URL` y la URL de cron-job.org.

## 10. Resolución rápida de problemas

| Síntoma | Causa probable | Acción |
|---|---|---|
| 404 en `/pantalla` o `/admin` | `.htaccess` o `mod_rewrite` | Revisar `.htaccess` en `public/` y que la raíz de documentos sea `public/`. |
| 500 en la API | Permisos o `.env` | Revisar `db/`, `var/` y `var/logs/app.log`; validar `.env`. |
| `no such table` | Falta migración | Ejecutar `php db/migrate.php` o subir el SQLite migrado. |
| CSS/JS 404 | Build no subido o antiguo | Ejecutar `composer build:frontend` y subir `public/build/`. |
| `403` en cron | Token distinto | Comparar `CRON_TOKEN` de `.env` con el de cron-job.org. |
| `502` en cron | Scraping fallido | Ver historial del panel, `fetch_log` y `var/logs/app.log`. |
| La web muestra «Reconectando» | Último dato > 40 min | Revisar cron-job.org y lanzar «Actualizar ahora» en `/admin`. |
| No entra la clave del panel | Hash incorrecto o `.env` antiguo | Regenerar `ADMIN_PASSWORD_HASH`, pegarlo y guardar. |
| `/api/health` en 503 | Dato `delayed`/`offline` | Comprobar que el cron se ejecuta y que Instagram responde desde IONOS. |

## Checklist final de salida a producción

- [ ] Build local generado (`public/build/`).
- [ ] `vendor/` subido (o Composer ejecutado en el servidor).
- [ ] `.env` de producción con clave y token nuevos.
- [ ] `db/database.sqlite` migrado y accesible solo por PHP.
- [ ] Permisos de `db/` y `var/` correctos.
- [ ] Subdominio con docroot en `public/` y HTTPS activo.
- [ ] Primera lectura correcta desde `/admin`.
- [ ] Cron-job.org cada 15 min con `POST`, body vacío y cabecera `X-Cron-Token`.
- [ ] `/api/health` en 200 y landing/pantalla actualizadas.
- [ ] Archivos privados inaccesibles desde el navegador.
- [ ] Celebración probada y dejada en `auto`.
- [ ] Landing enlazada desde noticias y release `v1.0.0` preparada.
