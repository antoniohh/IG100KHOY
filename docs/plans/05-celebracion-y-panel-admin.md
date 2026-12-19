# 05 · Celebración y panel de administración

## Modo celebración

- El objetivo es `GOAL` (100.000 por defecto).
- En cada snapshot correcto, si `followers >= GOAL`, `RefreshService` guarda `reached_100k_at` en `settings` si aún no existe. Es la única vez que se fija la fecha del hito.
- `celebration_override` en `settings` admite:
  - `auto` (por defecto): la celebración está activa si existe `reached_100k_at` o si los seguidores ya alcanzaron el objetivo.
  - `on`: fuerza la celebración (también sirve como vista previa antes de llegar).
  - `off`: desactiva la celebración aunque se haya alcanzado el hito.
- `/api/stats` expone `celebration.active`, `celebration.reachedAt` y `reached`.
- Landing y `/pantalla` reciben el estado en su polling de 30 s y cambian solos entre contador normal y celebración.
- Si se desactiva la celebración tras alcanzar el hito, la landing muestra el contador real con el encabezado «Ya somos más de 100.000» y sigue sumando; `/pantalla` muestra «100K SUPERADOS · seguimos creciendo».
- El estado persiste en SQLite y sobrevive a reinicios.

## Panel `/admin`

### Acceso

- URL: `/admin` (misma SPA; el backend sirve el HTML compilado).
- Clave única de redacción mediante `ADMIN_PASSWORD_HASH` (`password_hash`/`password_verify`).
- Sesión PHP `ig100khoy_admin` con cookie `HttpOnly`, `SameSite=Lax` y `secure` automático en HTTPS.
- `session_regenerate_id(true)` al iniciar sesión.
- Token CSRF por sesión en todas las acciones POST; el login no requiere CSRF.
- `AdminAuthMiddleware` protege `logout`, `status`, `refresh` y `celebration`.
- No hay usuarios, registro ni JWT: es una herramienta de redacción con una sola clave.

### Funciones

1. **Ver estado**: seguidores actuales, salud (`fresh`/`delayed`/`offline`), última lectura, celebración activa y modo, crecimiento de hoy, últimos 7 días y número de snapshots.
2. **Actualizar ahora**: `POST /api/admin/refresh` fuerza una lectura ignorando el debounce (mantiene el lock) y recarga el estado.
3. **Controlar celebración**: botones `Automático`, `Activar`, `Desactivar`; `POST /api/admin/celebration` con `{ mode }`.
4. **Ver últimas 20 lecturas**: fecha, estado OK/Error, duración, HTTP y detalle/error.
5. **Ver configuración activa**: cuenta, objetivo, intervalo mínimo, umbrales, si hay token de cron configurado y si la clave admin está configurada (nunca se muestran los secretos).
6. **Cerrar sesión**.
7. Enlaces directos a landing y pantalla.

### Respuestas

- `GET /api/admin/session`: `{ ok, authenticated, csrfToken }`.
- `POST /api/admin/login`: `{ ok, authenticated, csrfToken }` o error 400/401/503.
- `GET /api/admin/status`: `{ ok, data }`.
- `POST /api/admin/refresh`: `{ ok, result, data }`; si el scraping falla, `502` con `{ ok:false, error }`.
- `POST /api/admin/celebration`: `{ ok, mode, data }`.

## Pruebas realizadas

- Login incorrecto → `401`; login correcto → cookie de sesión + CSRF de 64 caracteres.
- Acceso a `/api/admin/status` sin sesión → `401`.
- Celebración sin CSRF → `403`.
- Modos `on` → activa, `off` → desactiva, `auto` → vuelve al automatismo.
- Forzar actualización desde admin → inserta snapshot y devuelve estado actualizado.
- Logout invalida la sesión.
- Panel probado en escritorio y móvil sin scroll horizontal.

## Decisiones descartadas

- Multiusuario/JWT como en Brody: innecesario para una única cuenta de redacción.
- Edición manual del número de seguidores: no se implementa; ante fallos se conserva el último dato y se avisa.
- Temporizador automático de fin de celebración: se prefirió activación automática y apagado manual desde el panel.
