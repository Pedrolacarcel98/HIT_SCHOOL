# SWDD — instancia de HitSchool

Las **convenciones del método** para este nivel están en `_convenciones.md` (materializado por Athlas; no editar a mano).

> Los agentes leen **los dos**: `_convenciones.md` para el *cómo*, y este `README.md` para la *instancia*.

## Estructura por módulo (`docs/software/swdd/{modulo}/`)

Cada módulo de `docs/system/sad/vision-general.md` organiza su diseño detallado en:
- `domain/` — tipos TypeScript, enums, DTOs y modelos Prisma.
- `services/` — lógica de negocio (`backend/src/services/*`) y utilidades/hooks React (`frontend/src/utils/*`, `hooks/*`).
- `handlers/` — endpoints Express (`backend/src/routes/*`) y páginas/modales React (`frontend/src/pages/*`, `components/*`).
- `_index.md` — generado automáticamente con `python scripts/gen_index.py`.

**Nota de calidad HitSchool:** todo diseño SWDD debe respetar TypeScript estricto (`noUnusedLocals: true`, cero `any`), `npm run schema:sync` para cambios Prisma y el Design System (`--primary: #4e9b75`).
