# 01 · Producto y alcance

## Contexto

La cuenta de Instagram **@hoy_extremadura** (HOY.es) está cerca de alcanzar los **100.000 seguidores**. La redacción quiere un contador público para las pantallas de la redacción y para enlazarlo desde las noticias, además de un modo especial de agradecimiento cuando se cruce el hito.

No se toca la web de `hoy.es` ni el CMS de Méthode: la landing es independiente y vivirá en `ig100k.hoyextremadura.es`. Si más adelante se quiere integrar en noticias, se hará a posteriori.

## Objetivo

Construir **IG100K HOY**, una app propia que:

1. Muestre en tiempo casi real los seguidores de `@hoy_extremadura`.
2. Guarde histórico diario para calcular crecimiento y estadísticas.
3. Tenga una landing excelente en escritorio y móvil.
4. Tenga un modo pantalla 16:9 para la redacción.
5. Active automáticamente una celebración al llegar a 100.000 y permita controlarla desde un panel privado.
6. Siga funcionando aunque Instagram falle puntualmente, sin enseñar datos viejos como si fueran actuales.

## Público y canales

| Canal | Uso | Ruta |
|---|---|---|
| Web / noticias | Lectura en móvil y escritorio; enlace desde noticias de HOY Extremadura | `/` |
| Pantallas de redacción | TVs o monitores en modo kiosco, formato 16:9 | `/pantalla` |
| Redacción | Control de celebración, estado y actualizaciones | `/admin` |
| Enlaces compartidos | Misma landing con botón de compartir | `/` |

## Datos de la cuenta que se muestran

- `username`: `hoy_extremadura`
- `full_name`: `HOY.es`
- `biography`
- `followers` exacto
- `following`
- `posts`
- `profile_pic_url` (se guarda como metadato; el avatar visible es local)
- `is_verified`

El avatar se descargó una vez y se sirve desde `assets/public/avatar.jpg`; no se enlaza la URL temporal de Instagram.

## Alcance

### Dentro

- Landing pública con contador grande, progreso hacia 100.000, perfil, crecimiento de hoy, últimos 7 días y gráfica histórica.
- Modo pantalla `/pantalla` sin scroll ni cursor, con QR a la cuenta.
- Modo celebración automático al alcanzar `GOAL`.
- Panel `/admin` con login, estado, log de lecturas, actualización forzada y control de celebración (`auto` / `on` / `off`).
- Backend PHP + SQLite en IONOS, sin depender de visitas para actualizar.
- Cron externo cada 15 minutos mediante cron-job.org.
- Protección frente a datos viejos (`fresh` / `delayed` / `offline`).

### Fuera de alcance

- Publicar nada dentro de `hoy.es` o del CMS de Méthode en esta fase.
- Usar la API oficial de Meta (no hay app de Facebook Developers para este proyecto).
- Login con redes, multiusuario, JWT o roles: solo hay un panel de redacción con clave.
- Guardar HTML bruto de Instagram o descargar el avatar en cada lectura.
- Histórico de audiencia más allá de los snapshots de seguidores.
- Depender de cron nativo de IONOS, GitHub Actions o visitas de usuarios.

## Criterios de éxito

- El contador coincide con el valor exacto de Instagram en cada lectura.
- Las pantallas y la landing se actualizan solas en menos de 30 s tras un snapshot nuevo.
- Si falla el scraping, la web no rompe: avisa y deja de mostrar la cifra cuando el dato es demasiado viejo.
- La celebración se activa sola al llegar a 100.000 y puede desactivarse o reactivarse desde el panel.
- El diseño es cuidado en 390, 1024, 1440 y 1920 px, sin scroll horizontal ni cifras recortadas.
- El proyecto sigue el patrón de trabajo de Brody y puede desplegarse en IONOS sin tocar el CMS.
