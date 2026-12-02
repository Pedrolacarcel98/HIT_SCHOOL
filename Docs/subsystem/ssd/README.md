# SSD — instancia de HitSchool

Las **convenciones del método** para este nivel están en `_convenciones.md` (materializado por Athlas; no editar a mano).

> Los agentes leen **los dos**: `_convenciones.md` para el *cómo*, y este `README.md` para la *instancia*.

## Estructura por subsistema (`docs/subsystem/ssd/{subsistema}/`)

Cada subsistema declarado en `docs/system/sad/vision-general.md` (`auth-users`, `academics-courses`, `materials-exams`, `structured-tasks`, `grades-evaluation`, `billing-payments`, `chat-messaging`, `notifications-n8n`, `platform-shell`) organiza sus átomos en:
- `components/` — componentes backend (routes/services) y vistas/componentes React.
- `data/` — entidades Prisma (`schema.prisma`), relaciones e índices.
- `interfaces/` — contratos REST (`/api/*`), payloads JSON y webhooks n8n.
- `_index.md` — generado automáticamente con `python scripts/gen_index.py`.
