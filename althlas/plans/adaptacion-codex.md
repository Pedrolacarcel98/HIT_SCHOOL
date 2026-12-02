# Plan — Adaptación del sistema de IA a Codex

> Documento de seguimiento. Rama: `feature/codex-adapter` (submódulo `.ai`).
> Objetivo: que el mismo método (agentes, comandos, convenciones) funcione en
> **Claude Code y Codex** desde una única fuente de verdad (este submódulo),
> con **selección de modelo** por tier, por persona y por sesión.

Leyenda: `[ ]` pendiente · `[~]` en curso · `[x]` hecho · `[!]` bloqueado/decisión

---

## Principio de diseño

El submódulo sigue siendo la **única fuente de verdad**. `sync.py` deja de ser
un "copiador para Claude" y pasa a ser un **generador multi-target**: lee los
fuentes una vez y materializa lo que cada harness espera. Las traducciones de
texto (rutas, `$ARGUMENTS`, "herramienta Agent") viven en el generador, nunca a
mano en los ficheros generados.

## Mapa de equivalencias

| Claude Code | Codex | Conversión |
|---|---|---|
| `CLAUDE.md` + `@.ai/CLAUDE.md` | `AGENTS.md` | Codex no soporta `@import` → generar. **Límite ~32 KiB** (ver F0) |
| `.claude/agents/*.md` | `.codex/agents/*.toml` | `name`, `description`, `developer_instructions`, `model`, `model_reasoning_effort`, `sandbox_mode` |
| `model: opus/sonnet` | `model` + `model_reasoning_effort` | Vía tabla de tiers (`models.toml`) |
| `tools: Read, Grep, Glob` | `sandbox_mode = "read-only"` | Resto → `workspace-write` |
| `.claude/commands/*.md` | `.agents/skills/<n>/SKILL.md` | Custom prompts de Codex están deprecados |
| Hook `SessionStart` → `sync.py` | Hook `SessionStart` de Codex | `features.hooks` es estable y activo |

---

## F0 — Spike de verificación

Probado con `codex-cli 0.164.0-alpha.11.1` (binario de la extensión VS Code),
usando `codex debug prompt-input` (renderiza el prompt sin gastar tokens).

- [x] **Límite de `AGENTS.md`**: CONFIRMADO. Un `AGENTS.md` con el `.ai/CLAUDE.md`
      actual (54 KB) se **trunca en silencio**: se pierden *Flujo de investigación*,
      *Reconciliación*, *Generación de documentación formal*, *Agentes* y *Estado
      del proyecto*.
- [x] `project_doc_max_bytes` funciona como override (`-c project_doc_max_bytes=131072`
      → `AGENTS.md` entero).
- [!] `.codex/config.toml` **de proyecto** no se aplicó en `debug prompt-input`
      (ni forzando `trust_level`). Pendiente verificar en sesión interactiva con
      proyecto marcado como trusted. **No depender de él** para el límite.
- [x] **Skills de repo**: `.agents/skills/<n>/SKILL.md` se descubren y se listan al modelo.
- [~] **Agentes de proyecto** `.codex/agents/*.toml`: no aparecen en `prompt-input`
      (se exponen vía la herramienta de spawn). Verificar en sesión real que se
      lanzan y que respetan `model` / `sandbox_mode`.
- [x] **Profiles**: formato v2 → `$CODEX_HOME/<nombre>.config.toml`, `codex -p <nombre>`.
- [x] **Feature flags**: `hooks` = stable/on, `multi_agent` = stable/on (no hace falta activarlos).
- [x] **Catálogo de modelos** disponible (`codex debug models`): `gpt-6.1-sol`,
      `gpt-6-sol`, `gpt-6-astra`, `gpt-6-luna`, `gpt-5.6-sol`, `gpt-5.6-terra`,
      `gpt-5.6-luna`, `gpt-5.5`. Efforts: `low…xhigh`, más `max`/`ultra` según modelo.
- [x] Hooks de Codex: `.codex/hooks.json` (mismo esquema que Claude). Los hooks de
      proyecto solo corren si el proyecto es **trusted** y cada persona los aprueba
      una vez con `/hooks` (se re-aprueban si cambia el comando).
- [ ] Verificar en sesión real que el hook `SessionStart` corre (pendiente piloto).

## F1 — Generador multi-target (`sync.py --target`)

- [x] **Decisión (2026-11-10):** núcleo < 30 KiB en `AGENTS.md` + flujos largos en
      `.codex/method/*.md` con punteros. La fuente sigue siendo `CLAUDE.md` (no se
      reestructura); qué se externaliza lo fija `EXTERNAL_SECTIONS` en `codex_target.py`.
- [x] ~~`--target`~~ → **descartado**: `sync.py` materializa SIEMPRE ambos harness
      (≈55 ficheros gitignored). Manifiesto único y poda trivial.
- [x] `scripts/codex_target.py` (system-only, no se copia ni se registra).
- [x] `AGENTS.md` = CLAUDE.md del proyecto con el `@import` sustituido por el núcleo
      del método → **28 763 bytes**. Assert de tamaño: si supera 30 KiB, el sync falla
      y conserva los ficheros Codex previos.
- [x] `.codex/agents/*.toml` (21): `tools` sin escritura → `read-only`; resto → `workspace-write`.
- [x] `.agents/skills/*/SKILL.md` (25) con nota de argumento.
- [x] Reescrituras: `.claude/agents/x.md`→`.codex/agents/x.toml`, `$ARGUMENTS`,
      "herramienta Agent"→subagente, `/comando`→`$comando`, `CLAUDE.md`→`AGENTS.md`.
- [x] `AGENTS.md` propio del proyecto (no gestionado) → no se sobrescribe, se avisa.
- [x] `attach.py`: bloque `.gitignore` con destinos Codex + `.ai-models.local.toml`.
- [x] `--check` / `--dry-run` cubren Codex (`--check` falla si la generación falla).
- [x] Verificado con `codex debug prompt-input`: AGENTS.md entero (incluye sección de
      proyecto) y las 25 skills listadas.
- [ ] Regla de commits sin firma de IA: es personal (`~/CLAUDE.md`), no del método →
      cada persona la pone en `~/.codex/AGENTS.md` si la quiere. Documentar en F3.

## F2 — Selección de modelo

- [~] Agentes: el generador ya acepta `tier:` y traduce `model: opus|sonnet|haiku` vía
      `[legacy]`. Pendiente migrar el frontmatter de los fuentes a `tier:` (requiere que
      Claude Code siga recibiendo `model:` → el target Claude también tendría que generar).
- [x] **Decisión (2026-11-10):** `models.toml` con el mapeo de abajo.
- [x] Override personal `.ai-models.local.toml` (gitignored), incl. por agente — probado.
- [x] Mismo mecanismo para Claude Code: `sync.py` reescribe el `model:` de
      `.claude/agents/*.md` según tier + preset (`[claude]` en `models.toml`).
- [x] **Presets** `estandar` (defecto) · `economico` · `maximo` en `models.toml`. Selección:
      `preset = "..."` en `.ai-models.local.toml` o `AI_MODELS_PRESET=<p>` puntual.
      Preset inexistente → error claro y `--check` con rc=1. Probado en ambos harness.
- [x] El manifiesto registra `models_preset`; los mensajes de sync muestran el preset activo.
- [x] ~~Profiles de Codex por preset~~ → **descartado**: un profile solo cambia el hilo
      principal; los agentes con `model` fijo lo ignoran. El preset se aplica al generar.
      Para el hilo principal basta `codex -m <modelo>` (o un profile personal).
- [x] Tier `inherit` / agente sin `model:` → no se fija modelo (manda la sesión).

Mapeo Codex vigente (`models.toml`):

| Tier | Agentes | Modelo | Effort |
|---|---|---|---|
| reasoning | decision, design, capture, assessment, research, task-planner | `gpt-6.1-sol` | `high` |
| balanced | expert-*, intake, proposal*, validation, task-generator | `gpt-6.1-sol` | `medium` |
| fast | (ninguno aún) | `gpt-6-luna` | `low` |
| inherit | code-inventory, doc-generator, pdf-extraction (sin `model:`) | modelo de la sesión | — |

## F3 — Onboarding

- [x] `attach.py` cablea también `.codex/hooks.json` (versionado en el proyecto).
- [x] ~~`setup-project.py`~~ → el onboarding es `attach.py` (idempotente, ya sincroniza).
      Al final imprime los pasos de Codex: binario detectado (PATH o extensión VS Code),
      trust + `/hooks`, invocación `$skill` y dónde elegir modelo.
- [x] Aviso de Python < 3.11 (el target Codex usa `tomllib`); fallback a `tomli` si está instalado.
- [x] README: "Usar con Codex" (primera vez, por qué `AGENTS.md` es un núcleo), "Elegir modelo"
      (tiers, presets, overrides), regla de commits personal, estructura y requisitos.
- [x] Documentado que el modo vendored no genera el target Codex.

## F4 — Paridad y validación

- [x] Test de paridad `tests/test_codex_parity.py` (stdlib, 13 casos): gemelos agente/comando sin sobrantes,
      TOML válido con sandbox/modelo coherentes, sin restos (`.claude/`, `$ARGUMENTS`, `herramienta Agent`,
      `/comando`), todas las secciones del método presentes (las externalizadas como puntero a fichero
      existente), cobertura por `CODEX_PREFIXES` y por el bloque `.gitignore`, y los dos modos de fallo.
- [x] `AGENTS.md` generado < límite (assert en el generador + test).
- [x] **Bug encontrado por el test:** las `description` del frontmatter no pasaban por el reescritor →
      7 ficheros decían `/decision`, `/propose`… en vez de `$…`. Corregido en `build_agent`/`build_skill`.
- [ ] Smoke test real de los 25 flujos en Codex → guía [`smoke-test-codex.md`](smoke-test-codex.md)
      (plataforma P1–P8 + flujos A–D, en rama desechable).

## F5 — Rollout

- [ ] Piloto con 1–2 compañeros en `gsptoolset-ai-docs`.
- [ ] Merge en `athlas`, tag de versión y `git submodule update --remote` en proyectos.

---

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Truncado silencioso de `AGENTS.md` | Estrategia F1 + assert de tamaño en el generador |
| Codex solo lanza subagentes si se le pide explícitamente | Skills con instrucciones imperativas ("lanza en paralelo X e Y") |
| Retirada de modelos rompe configs guardados | Mapeo centralizado en `models.toml`, un solo sitio que tocar |
| Config de proyecto ignorada si el proyecto no es trusted | No depender de `.codex/config.toml` de proyecto para nada crítico |

## Bitácora

- **2026-11-10** — F4 (parte automática): test de paridad + fix de `description` sin reescribir.
- **2026-11-10** — F3 implementada: onboarding en `attach.py` + README.
- **2026-11-10** — F2 implementada: presets de modelos para ambos harness + hook de Codex en `attach.py`.
- **2026-11-10** — F1 pusheada (`0210dee`).
- **2026-11-10** — F1 implementada en `feature/codex-adapter` (sin commit). Fallo de límite y override personal probados.
- **2026-11-10** — Plan creado. F0 ejecutada con `codex-cli 0.164.0-alpha.11.1`: truncado de `AGENTS.md` confirmado, skills OK, profiles v2, hooks y multi_agent activos por defecto.
