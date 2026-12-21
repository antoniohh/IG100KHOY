# 11 · Meta Graph API e investigación de fuentes en producción

Documento técnico de la investigación realizada el **21 de diciembre de 2026** tras el despliegue en producción en IONOS (`ig100k.hoyextremadura.es`), donde el scraping directo del HTML público de Instagram dejó de funcionar por bloqueo de IP de datacenter.

---

## 1. Incidencia detectada en producción (IONOS)

Al activar `cron-job.org` contra `POST /api/refresh` y probar **Actualizar ahora** en `/admin` en IONOS:

1. **Síntoma inicial:** `cron-job.org` devolvía `502` y `/admin` mostraba `Instagram respondió HTTP 429.`
2. **Comprobación de la cadena completa:**
   - `GET /api/stats`, `GET /api/health`, `.htaccess`, Slim 4, `CRON_TOKEN`, lock (`var/locks/refresh.lock`) y SQLite funcionaban correctamente.
   - El mismo código `InstagramScraper` ejecutado en local (IP residencial) devolvía `HTTP 200`, ~756 KB de HTML y la cifra exacta (`99.246–99.254` seguidores).
3. **Prueba IPv4 en IONOS (`CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4`):**
   - Al forzar IPv4 desapareció el `429`, pero Instagram devolvió `HTTP 200` sin datos de perfil.
   - Al añadir comprobación de `CURLINFO_EFFECTIVE_URL`, se confirmó que **Instagram redirigía la IPv4 de IONOS a `/accounts/login/`** (`302` → login wall).

**Conclusión del diagnóstico:** Meta bloquea el rango de IPs compartidas de IONOS tanto en IPv6 (`429`) como en IPv4 (redirección a login). No había error de rutas, cron ni parser.

---

## 2. Mejoras incorporadas en `InstagramScraper` y `RefreshService`

Durante la auditoría del scraper se corrigieron puntos reales en el backend (manteniendo compatibilidad con el modo HTML local):

- **Detección explícita de login wall:** comprobación de `CURLINFO_EFFECTIVE_URL` para detectar redirecciones a `/accounts/login` en lugar de reportar un error genérico.
- **Parser HTML inmune a `pcre.backtrack_limit`:** sustitución de `preg_match_all(..., '(.*?)')` sobre ~750 KB por un recorrido lineal con `stripos` sobre etiquetas `<script type="application/json">`, admitiendo además `edge_followed_by` / `edge_follow` / `edge_owner_to_timeline_media`.
- **Cabeceras y cookies coherentes en modo HTML:** añadido `Sec-Ch-Ua`, `Sec-Ch-Ua-Mobile`, `Sec-Ch-Ua-Platform` y motor de cookies en memoria (`CURLOPT_COOKIEFILE => ''`).
- **Trazabilidad en `fetch_log`:** `ScraperException` guarda el código HTTP real (`httpStatus()`) y `RefreshService` registra tanto `source` (`instagram_graph_api` o `instagram_html`) como `http_status` en caso de error.

---

## 3. Alternativas investigadas y resultado

Antes de adoptar la API oficial de Meta se evaluaron y probaron todas las alternativas sin Meta:

| Alternativa | Resultado | Motivo de descarte / conclusión |
|---|---|---|
| `https://www.instagram.com/{user}/embed/` | Probada | No incluye el contador de seguidores en el HTML. |
| `www.instagram.com/api/v1/users/web_profile_info/` | Probada | Devuelve `HTTP 404` (endpoint retirado). |
| `i.instagram.com/api/v1/users/web_profile_info/` (UA móvil + `X-IG-App-ID`) | Probada | Devuelve `HTTP 404` (endpoint retirado). |
| `/?__a=1&__d=dis` | Ya probada | Bloqueada / cuerpo vacío. |
| Google Apps Script (`UrlFetchApp`), GitHub Actions, Cloudflare, proxies gratuitos de datacenter (Webshare free) | Evaluadas | IPs de datacenter/nube sujetas al mismo bloqueo `429`/login wall de Meta. |
| SocialAPIs (`socialapis.io`) | Evaluada | Plan gratuito limitado a 200 llamadas/mes (~6/día, insuficiente para contador en directo). |
| Apify (`apify/instagram-profile-scraper`) | Evaluada | $5/mes gratuitos renovables (~1.850 lecturas/mes, gratis cada 30 min), pero descartada por dependencia de cuota de terceros. |
| Proxy residencial / ISP de pago por uso (`SCRAPER_PROXY`) | Evaluada | Viable (24/7 desde IONOS), pero descartada por coste y dependencia de intermediario. |
| Empuje desde equipo local (`POST /api/ingest`) | Evaluada | Funciona en IP residencial, pero pierde actualizaciones por la noche al apagarse los equipos. |
| Metricool | Evaluada | La cuenta disponible es plan **Free** (la API REST `X-Mc-Auth` solo existe en planes *Advanced* y *Custom* y las métricas se sincronizan por lotes, no en tiempo real). |
| Marfeel Amplify (`marfeel.bio`) | Probada | La página pública link-in-bio no expone seguidores (solo avatar y rejilla de posts); la API de Marfeel (`api.newsroom.bi`) está orientada a tráfico editorial y requiere credenciales de organización. **Aporte útil:** la URL confirmó el ID oficial de la cuenta de empresa de Instagram (`IG_ACCOUNT_ID`). |
| Meta Developers vía *Instagram API with Instagram Login* / *Unified Login* | Probada | Interfaz compleja en el panel (configuraciones, roles de *Instagram Tester* e invitaciones dentro de la app de Instagram); descartada en favor del camino directo por Graph API Explorer. |

---

## 4. Solución elegida: Meta Graph API oficial (`graph.facebook.com`)

### Por qué funciona de forma estable
- `@hoy_extremadura` es una cuenta profesional vinculada a la Página de Facebook oficial de HOY.es.
- Al usar la API oficial (`https://graph.facebook.com/v22.0/{IG_ACCOUNT_ID}`), **IONOS nunca sufre bloqueos `429` ni muros de login**, responde en ~200 ms y entrega cifras exactas en tiempo real.
- La app de Meta permanece en **Modo Desarrollo** para un activo propio: **no requiere App Review**.

### Campos consultados
```http
GET https://graph.facebook.com/v22.0/{IG_ACCOUNT_ID}?fields=username,name,biography,followers_count,follows_count,media_count,profile_picture_url
Authorization: Bearer <IG_ACCESS_TOKEN>
```

Mapeo en `InstagramScraper`:
- `followers` ← `followers_count` (entero exacto)
- `following` ← `follows_count`
- `posts` ← `media_count`
- `username`, `full_name` (`name`), `biography`, `profile_pic_url` (`profile_picture_url`)
- `is_verified`: la Graph API no expone este campo; `RefreshService` conserva el último valor conocido en SQLite (o `true` por defecto si no existe histórico previo).
- `source`: `instagram_graph_api`.

### Obtención del token permanente de Página (`bin/meta-token.php`)

1. En **Meta for Developers** se crea una app con el caso de uso de páginas (*Administrar todo en tu página* / *Empresa*).
2. En el **Explorador de la API Graph** (`https://developers.facebook.com/tools/explorer/`) se solicita un token de usuario temporal (1–2 h) con permisos:
   - `instagram_basic`
   - `pages_show_list`
   - `pages_read_engagement`
3. Se ejecuta el asistente CLI local (sin subir secretos al repositorio):
   ```bash
   php bin/meta-token.php <APP_ID> "<APP_SECRET>" "<SHORT_LIVED_USER_TOKEN>" <IG_ACCOUNT_ID>
   ```
4. El script:
   - Intercambia el token temporal por un token de usuario de larga duración (60 días) mediante `oauth/access_token?grant_type=fb_exchange_token`.
   - Obtiene el **token de Página sin caducidad temporal (`expires_at=0`)**.
   - **Detalle clave descubierto:** cuando la página pertenece a un *Business Portfolio* sin el permiso `business_management`, `me/accounts` puede devolver `data: []`. `bin/meta-token.php` resuelve este caso consultando `debug_token` sobre el token largo, extrayendo los `target_ids` autorizados de `granular_scopes` (`pages_show_list` / `pages_read_engagement`) y pidiendo directamente `/{PAGE_ID}?fields=id,name,access_token,instagram_business_account`.
   - Verifica el token resultante con `debug_token` (`expires_at=0`) y una lectura real del perfil.

### Variables de entorno añadidas
```env
IG_ACCESS_TOKEN=<token_permanente_de_pagina>
IG_ACCOUNT_ID=<id_cuenta_empresa_instagram>
IG_GRAPH_API_VERSION=v22.0
```

Si `IG_ACCESS_TOKEN` o `IG_ACCOUNT_ID` se dejan vacíos (por ejemplo en desarrollo local), `InstagramScraper` usa automáticamente el scraping del HTML público como respaldo.

---

## 5. Operación y mantenimiento del token

- **Caducidad del token:** `expires_at=0` (no expira por tiempo).
- **Caducidad de acceso a datos (`data_access_expires_at`):** Meta asigna 90 días al acceso de datos de usuario; conviene revisar `/admin` y el aviso por email de cron-job.org al acercarse esa fecha (y reautorizar con el mismo flujo de 2 minutos si llega a expirar).
- **Revocación involuntaria:** el token de Página se invalidaría si el administrador que lo generó cambia su contraseña de Facebook o revoca permisos a la app. Si ocurriera, `/api/refresh` responderá `502` con el código de error `190` de Meta Graph API y cron-job.org enviará alerta por correo.
- **Alternativa futura aún más independiente:** si el equipo dispone de acceso administrador al *Business Portfolio* en `business.facebook.com`, el mismo endpoint acepta un token de **Usuario del sistema** (que tampoco depende de contraseñas personales), sin tocar una sola línea de código.
