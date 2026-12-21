# Planes de IG100K HOY

Índice de los planes elaborados durante el diseño y desarrollo de la app. Cada documento recoge las decisiones, alternativas descartadas y el estado de su área.

| Documento | Contenido |
|---|---|
| [01-producto-y-alcance.md](01-producto-y-alcance.md) | Objetivo, público, canales, alcance y criterios de éxito. |
| [02-arquitectura-y-datos.md](02-arquitectura-y-datos.md) | Arquitectura final Slim 4 + Eloquent + Vite, modelos y API. |
| [03-scraping-instagram.md](03-scraping-instagram.md) | Fuentes probadas, datos extraídos, extracción y fallos. |
| [04-actualizacion-cron-y-frescura.md](04-actualizacion-cron-y-frescura.md) | cron-job.org cada 15 min, lock, debounce, frescura y salud. |
| [05-celebracion-y-panel-admin.md](05-celebracion-y-panel-admin.md) | Modo celebración automático, control manual, login y CSRF. |
| [06-diseno-landing-pantalla.md](06-diseno-landing-pantalla.md) | Dirección visual, landing, `/pantalla`, celebración y cifras. |
| [07-despliegue-ionos.md](07-despliegue-ionos.md) | Qué subir a IONOS, `.env`, SQLite, permisos y cron. |
| [08-refactor-slim4-brody.md](08-refactor-slim4-brody.md) | Réplica del patrón Brody y migración del backend anterior. |
| [09-hoja-de-ruta-y-estado.md](09-hoja-de-ruta-y-estado.md) | Fases, estado actual, pendientes y registro de decisiones. |
| [10-pasos-produccion.md](10-pasos-produccion.md) | Runbook paso a paso para publicar en IONOS con el subdominio y cron-job.org. |
| [11-meta-graph-api-e-investigacion-fuentes.md](11-meta-graph-api-e-investigacion-fuentes.md) | Diagnóstico del bloqueo en IONOS, alternativas investigadas e integración de Meta Graph API. |

## Criterio de mantenimiento

- Los planes describen **qué se decidió y por qué**, no sustituyen al código ni al README operativo.
- Cuando cambie una decisión relevante (frecuencia de cron, fuente de datos, arquitectura o diseño), actualizar el plan afectado y anotarlo en `09-hoja-de-ruta-y-estado.md`.
- Las sesiones de trabajo cerradas viven en [`../sessions/`](../sessions/README.md).
