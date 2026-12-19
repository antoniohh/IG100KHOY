# 04 · Actualización, cron y frescura

## Problema

IONOS no permite cron jobs. Las alternativas planteadas y descartadas:

- **GitHub Actions:** descartado; el usuario observa retrasos de hasta 6 horas en otros proyectos (luz y gasolina).
- **Actualización al entrar un usuario:** descartada; si no entra nadie no se guardan datos y se depende del tráfico.
- **Depender de una pantalla abierta:** descartada por el mismo motivo.
- **API de Facebook/Meta:** no hay app ni resuelve la falta de planificador; el problema es cuándo consultar.
- **Cron nativo en IONOS:** no disponible.

## Decisión

Usar **cron-job.org** como planificador externo, que llama cada **15 minutos** a un endpoint protegido del backend. El backend consulta Instagram y guarda el snapshot en SQLite; el frontal no scrapea nunca, solo lee `/api/stats`.

```text
cron-job.org (cada 15 min)
   │ POST /api/refresh   body vacío   cabecera X-Cron-Token
   ▼
Slim → RefreshController → RefreshService → Instagram → SQLite
                                                   ▲
Landing / /pantalla / /admin ─GET /api/stats cada 30 s┘
```

## Configuración en cron-job.org

- URL: `https://ig100k.hoyextremadura.es/api/refresh`
- Método: `POST`
- Body: **vacío** (el endpoint no lee el cuerpo; si obliga, `{}` es inocuo)
- Cabecera: `X-Cron-Token: <CRON_TOKEN>` (alternativas: `Authorization: Bearer <token>` o `?token=`)
- Intervalo: cada **15 minutos**
- Timeout: 30 s
- Aviso por email si falla

## Comportamiento del endpoint

- Solo `POST`; token comparado con `hash_equals`. Sin token o incorrecto → `403`; no configurado → `503`.
- Lock de archivo `var/locks/refresh.lock` con `flock(LOCK_EX | LOCK_NB)` para que no haya dos scrapings a la vez. Si está ocupado → `202` con `skipped: true`, `reason: locked`.
- **Debounce** de 8 minutos (`FETCH_INTERVAL_MINUTES`). Si el último snapshot tiene menos de 8 minutos → `200` con `skipped: true`, `reason: recent`. Como el cron es de 15 minutos, cada ejecución normal sí scrapea.
- Éxito → inserta `snapshots`, actualiza `reached_100k_at` si procede, inserta `fetch_log` OK y responde `200` con `ok: true`.
- Fallo de scraping → inserta `fetch_log` con error, escribe en `var/logs/app.log`, conserva el último snapshot y responde `502` para que cron-job.org lo marque como fallo.
- **No hay scraping perezoso en `/api/stats`**: así el histórico no depende de visitas.

## Frescura y qué se muestra

El frontend consulta `/api/stats` cada 30 s y recalcula la antigüedad en cliente sumando el tiempo transcurrido desde la respuesta.

| Nivel | Antigüedad | Comportamiento |
|---|---|---|
| `fresh` | ≤ 20 min | Contador normal, indicador «En directo». |
| `delayed` | 20–40 min | Último dato con aviso visible de actualización. |
| `offline` | > 40 min | No se muestra la cifra: «Reconectando con Instagram…» y hora del último dato correcto. |

Umbrales configurables con `STALE_AFTER_MINUTES` y `OFFLINE_AFTER_MINUTES`.

## Salud y supervisión

- `GET /api/health` → `200` solo si `fresh`; `503` si `delayed`, `offline` o sin datos. Sirve para un monitor externo o para cron-job.org.
- El panel `/admin` muestra las últimas 20 lecturas, con estado, duración, HTTP y error.
- Opcional: un segundo pinger o un monitor sobre `/api/health`; el lock y el debounce hacen el endpoint idempotente ante llamadas repetidas.

## Notas operativas

- Con cron cada 15 min, el salto a 100.000 se detecta en la siguiente lectura (hasta ~15 min). Si la cuenta está muy cerca del hito, se puede pulsar **Actualizar ahora** en `/admin` para activar la celebración al instante.
- Si se quiere más margen ante un fallo puntual, se pueden subir los umbrales a `STALE_AFTER_MINUTES=25` y `OFFLINE_AFTER_MINUTES=50`; los valores por defecto 20/40 son válidos.
- El panel `/admin` también permite forzar lectura (`POST /api/admin/refresh`, con sesión + CSRF) independientemente del cron.
