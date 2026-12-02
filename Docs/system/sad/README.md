# SAD — instancia de HitSchool

Las **convenciones del método** para este nivel están en `_convenciones.md` (materializado por Athlas; no editar a mano). Este fichero resume la instancia arquitectónica de **HitSchool**.

> Los agentes leen **los dos**: `_convenciones.md` para el *cómo*, y este `README.md` para la *instancia*.

## Instancia de HitSchool

- **Fuente de verdad de taxonomía:** `docs/system/sad/vision-general.md` (define los 9 subsistemas canónicos: `auth-users`, `academics-courses`, `materials-exams`, `structured-tasks`, `grades-evaluation`, `billing-payments`, `chat-messaging`, `notifications-n8n`, `platform-shell`).
- **Modelo de despliegue y recursos:** `docs/system/sad/despliegue.md` (Docker Compose unificado en VM Debian GCP: `hit_school_db`, `hit_school_backend`, `hit_school_frontend`, `hit_school_n8n`, `hit_school_nginx`).
- **Decisiones arquitectónicas (ADRs):** todas las decisiones no triviales pasan por la skill `decision` y se registran en `docs/decisions/ADR-{NNN}-{slug}.md` antes de propagarse.
- **Convivencia con documentación heredada:** `GEMINI.md`, `STATUS.md`, `REQUIREMENTS.md` y `DOCUMENTACION_FLUJOS_ESQUEMAS.md` en la raíz sirven como fuentes de contexto e histórico; la verdad arquitectónica incremental se consolida en `docs/`.
