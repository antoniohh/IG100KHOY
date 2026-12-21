# 07 · Despliegue en IONOS

> Para la ejecución paso a paso y la checklist de salida a producción, usar el runbook independiente [`10-pasos-produccion.md`](10-pasos-produccion.md). Se mantiene el subdominio con raíz de documentos en `public/`; se descarta usar una subcarpeta `hoyextremadura.es/ig100k/public/`.

## Destino

- Subdominio: `ig100k.hoyextremadura.es`.
- Hosting: IONOS (donde ya corren Hooper y Brody). Sin cron jobs.
- Raíz de documentos: carpeta `public/` del proyecto.
- No se toca `hoy.es` ni el CMS de Méthode.

## Qué se sube

Proyecto completo a una carpeta fuera de la raíz pública, por ejemplo `/ig100khoy`:

```text
assets/                 (sin node_modules)
bin/
config/
db/schema.sql
db/migrate.php
public/                 ← raíz de documentos del subdominio
  index.php
  .htaccess
  build/                ← build del frontend, imprescindible
src/
vendor/                 ← dependencias PHP (si no se ejecuta Composer en IONOS)
composer.json
composer.lock
.env.example
README.md
AGENTS.md
docs/
.env                    ← creado para producción
```

### Qué NO se sube

- `assets/node_modules/`
- `.env` local de pruebas
- `db/database.sqlite` local (se recomienda base limpia)
- `var/logs/*` y `var/locks/*` (se crean en ejecución; las carpetas deben existir y tener permisos)
- `.vite/`, `.git/`, cachés

## Preparación local

```bash
cd /home/antoniohh/Proyectos/IG100KHOY
composer build:frontend
```

Genera `public/build/` con `base: /build/`. Subir también `vendor/` evita depender de Composer/Node en IONOS. Si se regeneran dependencias:

```bash
composer install --no-dev --optimize-autoloader --no-scripts
```

## `.env` de producción

En la raíz del proyecto, fuera de `public/`:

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

# Meta Graph API (recomendado en IONOS para evitar 429/login en scraping HTML)
IG_ACCESS_TOKEN=<token_permanente_de_pagina>
IG_ACCOUNT_ID=<id_cuenta_empresa_instagram>
IG_GRAPH_API_VERSION=v22.0

# Envolver el hash bcrypt entre comillas simples para evitar interpolación de $
ADMIN_PASSWORD_HASH='<hash nuevo>'
CRON_TOKEN=<token nuevo>
```

Generar en local:

```bash
php -r 'echo password_hash("TU_CLAVE_SEGURA", PASSWORD_DEFAULT), PHP_EOL;'
openssl rand -hex 32
php bin/meta-token.php <APP_ID> "<APP_SECRET>" "<SHORT_LIVED_USER_TOKEN>" <IG_ACCOUNT_ID>
```

No reutilizar la clave local de pruebas.

## Base de datos y permisos

- Si hay SSH/terminal en IONOS: `php db/migrate.php`.
- Si no hay SSH: subir un `db/database.sqlite` vacío ya migrado (pedirlo antes; no subir la BD local con snapshots de prueba).
- Escritura para PHP en `db/` (SQLite + WAL) y `var/` (logs y lock). `public/build/` y `vendor/` solo lectura.

## Primera lectura y cron

1. Abrir `https://ig100k.hoyextremadura.es/admin`, iniciar sesión con la clave.
2. Pulsar **Actualizar ahora** para crear el primer snapshot.
3. cron-job.org:
   - URL `https://ig100k.hoyextremadura.es/api/refresh`
   - Método `POST`
   - Body vacío
   - Cabecera `X-Cron-Token: <CRON_TOKEN>`
   - Cada 15 minutos
   - Timeout 30 s
   - Aviso por email si falla

## Verificación

- `/` → landing.
- `/pantalla` → modo pantalla.
- `/admin` → panel.
- `/build/favicon.svg` y `/build/avatar.jpg` → estáticos 200.
- `/api/health` → 200 si hay dato fresco.
- `/api/stats` → JSON con `profile`, `health`, `celebration`, etc.
- Un POST a `/api/refresh` sin token → 403; con token → 200/202 y nueva fila en `fetch_log`.
- No accesible desde el navegador: `/.env`, `/db/`, `/var/`, `/vendor/`, `/config/`, `/src/`.

## Resolución de problemas

- **500 en rutas:** revisar `mod_rewrite`/`.htaccess` y que la raíz de documentos sea `public/`.
- **500 en API:** permisos de `db/` y `var/`; revisar `var/logs/app.log`.
- **`no such table`:** falta ejecutar la migración o subir la BD migrada.
- **403 en cron:** token incorrecto o no coincide con `CRON_TOKEN`.
- **502 en cron:** fallo de scraping; revisar detalle en `/api/refresh` y `fetch_log`/log.
- **Dato con aviso o «Reconectando»:** comprobar cron-job.org y el historial del panel.
- **Frontend viejo:** volver a ejecutar `composer build:frontend` y subir `public/build/`.
