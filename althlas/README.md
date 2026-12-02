# Sistema de documentación técnica asistida por IA

Un **método** para generar y mantener documentación técnica de ingeniería con agentes de IA, más los agentes, comandos y herramientas que lo ejecutan. Agnóstico de proyecto, de dominio y de stack.

No es un generador de documentación. Es un sistema de **producción de conocimiento**: separa capturar de diseñar, decidir de propagar, e investigar de decidir — y deja rastro de todo.

---

## La idea en cuatro reglas

1. **Código = verdad, docs = intención.** Cuando divergen, manda el código y la divergencia se documenta.
2. **Atomicidad.** Un requisito, un tipo, un componente = un fichero `.md` con frontmatter mínimo de navegación. Un modelo con poco contexto carga el `_index.md` (barato) y baja solo a los átomos que necesita. Nunca una carpeta entera.
3. **Sin ADR no hay propagación.** Toda elección entre alternativas se registra —con las descartadas y su porqué— antes de tocar los documentos de nivel.
4. **Sin evidencia no se decide.** Si una decisión depende de datos que no se tienen, se investiga primero. Lo no verificado es una pregunta abierta, no un supuesto.

## Jerarquía documental

```
SRS ──► SAD ──► SSRS ──► SSD ──► SWDD ──► CÓDIGO
 │                                           │
 └──────────── RTM (trazabilidad) ───────────┘
```

Del qué al cómo, nivel a nivel, con confirmación humana en cada salto. El RTM **se genera** recorriendo los `parent`/`children` de los átomos: nunca se mantiene a mano, y por eso delata los huecos.

El método completo está en [`CLAUDE.md`](CLAUDE.md) — es el fichero que los agentes leen como contrato.

---

## Los cinco modos de trabajo

| Modo | Cuándo | Escribe en | Comandos |
|---|---|---|---|
| **Documentar** | Hay fuentes (PDF, código, docs previos) | La base canónica | `/capture` `/design` `/reconcile` `/validate` `/doc` |
| **Proponer** | Hay que proponer algo al cliente antes de tocar la base | `docs/proposals/` (pre-canónico, vivo) | `/intake` `/propose` `/propose-revise` `/propose-doc` `/promote` |
| **Evaluar** | El **cliente** entrega una propuesta y hay que auditarla y estimarla | `docs/assessments/` (solo-lectura sobre la base) | `/assess` `/assess-qa` `/assess-tasks` `/assess-estimate` `/assess-task-add` `/assess-task-revise` `/assess-roadmap` `/assess-jira` `/assess-plan` |
| **Investigar** | La decisión depende de evidencia que hoy no se tiene | `docs/research/` (vivo, acumulativo, fechado) | `/research` `/research-spikes` `/research-log` `/research-review` `/research-close` |
| **Decidir** | Hay ≥2 caminos viables, en cualquier nivel | `docs/decisions/` (ADR) | `/decision` |

Los cuatro primeros **desembocan** en el quinto. El gate de decisión es el único puente hacia la base canónica.

### Cómo encajan

```
/intake ─┬─► /propose ──────────────────────────┐
         ├─► /assess → /assess-tasks → …        ├─► /decision (ADR) ─► /design ─► /promote
         └─► /research → /research-log* ────────┘
```

---

## Agentes

**Ingesta** — `pdf-extraction-agent`, `code-inventory-agent`, `intake-agent`
**Flujo principal** — `capture-agent` (SRS), `design-agent` (SAD/SSRS/SSD/SWDD), `proposal-agent`, `assessment-agent`, `task-planner-agent`, `research-agent`, `proposal-doc-generator`
**Decisión** — `decision-agent` + panel de lentes `expert-*`
**Salida** — `task-generator-agent`
**Soporte** — `validation-agent`, `doc-generator-agent`

### El panel de expertos

El `decision-agent` no opina solo: convoca **lentes independientes** y registra los disensos en vez de promediarlos. Todas son solo-lectura y navegan por átomos.

| Lente | Alcance |
|---|---|
| `expert-architecture` · `expert-security` · `expert-performance` · `expert-data` · `expert-platform` | **Transversal** — valen en cualquier proyecto |
| `expert-go` · `expert-grpc` | **De stack** — ejemplos para un proyecto Go/gRPC |

Las lentes *de stack* son **plantillas a sustituir**. En un proyecto Node/REST serían `expert-typescript` + `expert-rest`. El registro es extensible; si una perspectiva no tiene agente, el `decision-agent` la cubre él mismo y lo deja dicho en el ADR.

El conocimiento de **dominio** no es un experto: vive en los átomos, y cada lente técnica lo lee de ahí.

---

## Instalación en un proyecto

Dos modos. Elige por una sola pregunta: **¿quieres que el proyecto reciba mejoras del sistema?**

| | **Submódulo** (recomendado) | **Vendored** |
|---|---|---|
| Cómo llega | `git submodule` + `attach.py` | `bootstrap.py` copia todo |
| Actualizar | `git submodule update --remote` | volver a copiar a mano |
| Fuente de verdad | este repo | la copia del proyecto |
| Personalizar el método por proyecto | no (es compartido) | sí (es tuyo) |
| Para | varios proyectos con un método común | un proyecto que va a divergir |

### Modo submódulo

**Dos comandos, sirve igual para un proyecto ya en marcha que para uno vacío:**

```bash
cd /ruta/al/proyecto
git submodule add <url-de-este-repo> .ai
python .ai/scripts/attach.py --name "Mi Proyecto" --typology web-backend
```

Si el proyecto **no está instanciado** (le falta `project-status.json` o el árbol `docs/`), `attach.py` lo instancia desde `template/` sin sobrescribir nada de lo que ya haya. `--name` y `--typology` solo se usan en ese caso; en un proyecto ya en marcha se ignoran. Con `--no-init` se puede impedir la instanciación.

`attach.py` hace las cuatro cosas que hacen falta, de forma idempotente y **fusionando con lo que el proyecto ya tuviera**:

1. **`CLAUDE.md`** → añade `@.ai/CLAUDE.md`, el import nativo del harness. El contenido propio del proyecto se preserva debajo.
2. **`.claude/settings.json` y `.codex/hooks.json`** → hook `SessionStart` que ejecuta `sync.py` en cada arranque, en Claude Code y en Codex. Los permisos y hooks que ya hubiera se conservan.
3. **`.gitignore`** → ignora lo materializado.
4. **`sync.py`** → materializa el sistema.

Acepta `--dry-run` y `--url <git-url>` (para añadir el submódulo en la misma pasada).

#### Por qué hay un paso de materialización

Claude Code descubre agentes y comandos en **rutas fijas** de la raíz del proyecto: `.claude/agents/` y `.claude/commands/`. Un submódulo vive en su propia carpeta, así que hay que tender un puente. `sync.py` lo tiende:

```
  .ai/  (submódulo — fuente de verdad)      proyecto (materializado, gitignored)
  ──────────────────────────────────       ──────────────────────────────────
  .claude/agents/*.md               ──►    .claude/agents/*.md
  .claude/commands/*.md             ──►    .claude/commands/*.md
  scripts/*                         ──►    scripts/*
  conventions/**/_convenciones.md   ──►    docs/**/_convenciones.md
  ── target Codex (generado, ver "Usar con Codex") ──
  CLAUDE.md + CLAUDE.md del proyecto ──►   AGENTS.md + .codex/method/*.md
  .claude/agents/*.md               ──►    .codex/agents/*.toml
  .claude/commands/*.md             ──►    .agents/skills/<n>/SKILL.md
```

Los destinos van en `.gitignore`: **no se versionan, se regeneran.** El submódulo es la única fuente.

`scripts/` se materializa en vez de invocarse desde `.ai/scripts/` a propósito: hay 17 referencias a rutas `scripts/…` dentro de los agentes. Materializándolas siguen resolviendo, y el sistema no queda acoplado a la ruta en la que lo hayas montado. Puedes llamarlo `.ai/`, `ai-system/` o lo que quieras.

La alternativa nativa —empaquetar el sistema como **plugin**— se descartó: los plugins namespacean todo sin excepción (`/assess` pasaría a `/ai-doc-system:assess`) y habría que reescribir las 163 referencias cruzadas por nombre plano de agente que hay en 40 ficheros, quedando acopladas al nombre del plugin. Se cambia un acoplamiento de sitio, no se elimina.

#### Uso diario

```bash
git submodule update --remote .ai    # traer mejoras del sistema
python .ai/scripts/sync.py           # materializar (el hook ya lo hace solo)
python .ai/scripts/sync.py --check   # exit 1 si hay deriva — útil en CI
```

`sync.py` también regenera el registro de `.babel-config.json`, preservando los campos de instancia del proyecto y los `display_name` escritos a mano. Se salta con `--no-registry`.

Reglas de convivencia que `sync.py` respeta:

- **Nunca borra ficheros que no instaló.** Lleva registro en `.claude/.ai-sync.json`, así que tus agentes propios en `.claude/agents/` conviven sin riesgo.
- **Avisa si editaste una copia materializada**, porque el cambio se va a perder. Los cambios permanentes se hacen en el submódulo.
- **Silencioso por stdout**, porque el stdout de un hook `SessionStart` se inyecta en el contexto de Claude. Informa por stderr salvo `--verbose`.

> El método se edita **en el submódulo**, y se propaga con un commit allí más `git submodule update --remote` en cada proyecto. Editar las copias materializadas no sirve de nada: el siguiente sync las sobrescribe.

### Usar con Codex

El mismo sistema funciona en **Codex** (OpenAI) sin mantener nada aparte: `sync.py` genera, desde las mismas fuentes, lo que Codex espera. Los agentes, comandos y el método se siguen editando **solo** en `.claude/` y `CLAUDE.md` del submódulo.

| Claude Code | Codex | Cómo se invoca en Codex |
|---|---|---|
| `CLAUDE.md` (+ import) | `AGENTS.md` | se carga solo |
| `.claude/agents/*.md` | `.codex/agents/*.toml` | lo lanzan las skills como subagentes |
| `/comando` | skill `.agents/skills/<n>/` | `$intake <tarea>`, `$decision ...` |

**Primera vez en un proyecto** (cada persona, una sola vez):

```bash
git submodule update --init .ai
python .ai/scripts/attach.py   # idempotente: materializa y te dice los pasos de Codex
codex                          # marca el proyecto como confiable
/hooks                         # (dentro de Codex) aprueba el hook de sync
```

Hasta aprobar el hook, tras un `git submodule update --remote` hay que ejecutar `python .ai/scripts/sync.py` a mano.

**Por qué `AGENTS.md` no es el método entero:** Codex trunca `AGENTS.md` **en silencio** por encima de ~32 KiB, y el método no cabe. El generador deja en `AGENTS.md` el núcleo (principios, jerarquía, navegación, agentes) y saca los flujos largos a `.codex/method/*.md`, con un puntero en su sitio. Si el núcleo llega a superar 30 KiB, `sync.py` **falla** y conserva lo anterior en vez de generar un `AGENTS.md` que se truncaría. Qué se externaliza lo fija `EXTERNAL_SECTIONS` en `scripts/codex_target.py`.

Si el proyecto ya tenía un `AGENTS.md` propio, no se toca: `sync.py` avisa y no genera el suyo.

**Paridad garantizada por test:** al tocar agentes, comandos, `CLAUDE.md` o el generador, ejecuta `python -m unittest discover -s tests -v` desde la raíz del submódulo. Comprueba que cada agente y comando tiene su gemelo Codex, que no quedan restos de Claude Code (`$ARGUMENTS`, `.claude/`, `/comando`), que `AGENTS.md` cabe y conserva todas las secciones, y que lo generado está cubierto por el `.gitignore`.

### Elegir modelo

Los agentes se agrupan por **tier** (`reasoning`, `balanced`, `fast`; `model: opus|sonnet|haiku` en el frontmatter se traduce a tier). [`models.toml`](models.toml) dice qué modelo usa cada harness para cada tier, y trae tres **presets**:

| Preset | Para qué |
|---|---|
| `estandar` (defecto) | uso normal |
| `economico` | abarata el panel de expertos y el soporte |
| `maximo` | decisiones de alto impacto (ADRs, assessments grandes) |

Cada persona elige el suyo en `.ai-models.local.toml` (raíz del proyecto, **gitignored**), y puede afinar por tier o por agente:

```toml
preset = "economico"

[codex.agents.expert-security]   # override de un agente concreto
model = "gpt-6.1-sol"
effort = "xhigh"
```

Para un cambio puntual: `AI_MODELS_PRESET=maximo python .ai/scripts/sync.py`. El preset se aplica al **generar** los agentes (en Claude Code y en Codex), así que tras cambiarlo hay que sincronizar (o reabrir la sesión, que dispara el hook). El modelo de la conversación principal se elige como siempre: `claude --model ...` / `codex -m ...`.

> **Commits sin firma de IA:** si tu convención lo exige, ponlo en tu `~/.codex/AGENTS.md` personal; no forma parte del método.

### Modo vendored

```bash
python scripts/bootstrap.py /ruta/al/proyecto \
    --name "Mi Proyecto" \
    --typology web-backend \
    --typology-display "Backend Web"
```

Añade `--dry-run` para ver qué haría sin escribir nada, y `--force` para sobrescribir. Por defecto **se niega a pisar** ficheros existentes.

Copia `CLAUDE.md`, `.claude/`, `scripts/` y el contenido de `template/` (árbol `docs/` con las convenciones de nivel, configs, `.gitignore`), y rellena los placeholders. Solo stdlib de Python.

El modo vendored **no genera el target Codex** (lo hace `sync.py`, que es del modo submódulo).

### Cómo los scripts encuentran la raíz del proyecto

Los scripts **no** asumen que la raíz es la carpeta padre de `scripts/` — eso rompería en modo submódulo apuntando al submódulo, y el fallo sería silencioso: recorrer un árbol `docs/` vacío y reportar éxito con cero ficheros procesados.

`scripts/projectroot.py` la resuelve en tres saltos: la variable `AIDOC_PROJECT_ROOT` si está definida, subiendo desde el directorio de trabajo buscando `project-status.json`, y subiendo desde la ubicación del script. Si ninguno acierta, **aborta con un mensaje explícito**. Nunca devuelve una raíz a la esperanza.

### Después de instalar — los cinco ajustes que importan

1. **La taxonomía de componentes** → `docs/system/sad/vision-general.md`. Es la fuente de verdad que organiza SSRS/SSD/SWDD. **El método no la fija; el proyecto sí.** Sin esto, los agentes no saben dónde escribir.
2. **El panel de expertos** → renombra o crea las lentes de stack en `.claude/agents/expert-*.md` y regenera el registro con `python scripts/gen_registry.py`. No edites el registro a mano: se deriva del frontmatter.
3. **El modelo de despliegue** → `docs/system/sad/despliegue.md`. `expert-platform` y `expert-performance` lo leen para resolver plataforma y presupuesto de recursos. Si no está, avisan en vez de asumir.
4. **Branding de los entregables** → sustituye `docs/generated/_assets/logo.svg` y rellena `biblio.yaml`. Ver [`template/docs/generated/_assets/README.md`](template/docs/generated/_assets/README.md).
5. **Jira/Excel, si aplica** → `config.jira` y `config.plan` en `project-status.json`, y `cp .jira.env.example .jira.env` (gitignored, nunca se versiona).

Luego: fuentes en `docs/inputs/` y arranca por `/intake`.

---

## Estructura del repo

```
CLAUDE.md              ← EL MÉTODO. Contrato que leen los agentes.
.claude/
  agents/              ← 21 agentes
  commands/            ← 25 comandos (/slash)
  settings.json
scripts/
  attach.py            ← cablea un proyecto que consume el sistema como submódulo
  sync.py              ← materializa el sistema en las rutas que lee cada harness
  codex_target.py      ← genera AGENTS.md, agentes TOML y skills para Codex (lo usa sync.py)
  bootstrap.py         ← instala el sistema vendored (copia) en un proyecto
  projectroot.py       ← resuelve la raíz del proyecto (robusto ante submódulo)
  atomize_reqs.py      ← trocea SRS/SSRS en un átomo por requisito
  atomize_design.py    ← trocea SSD/SWDD en un átomo por sección
  gen_index.py         ← regenera los _index.md desde los frontmatter
  gen_registry.py      ← regenera el registro de .babel-config.json desde los ficheros
  gen_rtm.py           ← genera el RTM recorriendo parent/children
  apply_links.py       ← aplica un mapeo átomo→parents e invierte children
  assess_to_jira.py    ← exporta tareas técnicas a Jira Cloud (dry-run por defecto)
  plan_from_jira.py    ← bloque TSV para pegar en el Excel de planificación
  md2pdf.py · generate-pdf.sh · setup-pdf-tools.ps1 · setup-project.py
template/              ← lo que se instancia en cada proyecto
  .babel-config.json   ← tipología (a mano) + registro (GENERADO por gen_registry.py)
  project-status.json  ← estado y configuración de la instancia
  .gitignore · .jira.env.example
  docs/                ← árbol vacío + README.md fino por nivel (instancia del proyecto)
conventions/           ← convenciones del método por nivel (_convenciones.md), materializadas
models.toml            ← tier → modelo por harness, y presets (estandar/economico/maximo)
plans/                 ← planes de evolución del sistema (seguimiento)
tests/                 ← test de paridad Claude Code ↔ Codex (no se copia a los proyectos)
```

Los scripts son **solo stdlib** de Python — sin dependencias que instalar (la generación de PDF sí requiere toolchain externo: Typst, o Pandoc + mmdc).

### Configuración: qué se resuelve dónde

El método no hardcodea nada específico del proyecto. Cada cosa tiene su fuente de verdad:

| Qué | Dónde |
|---|---|
| Taxonomía de componentes | SAD → `vision-general.md` |
| Modelo de despliegue y restricciones de recursos | SAD → `despliegue.md` |
| Tipología, ejes, carpeta de docs | `.babel-config.json` — campos de instancia, a mano |
| Registro de agentes, comandos y scripts | `.babel-config.json` — secciones **generadas** por `gen_registry.py` |
| Nombre del proyecto, repo de código, Jira, Excel, progreso | `project-status.json` |
| Modelo por tier y presets | `models.toml` (sistema) + `.ai-models.local.toml` (personal, gitignored) |

Si una instrucción necesita un nombre concreto de módulo, ruta o clave, es señal de que debe sustituirse por una referencia a su fuente de verdad.

---

## Convenciones no negociables

- **Frontmatter mínimo y fijo.** Solo `id`, `summary`, `parent`, `children`, `related`, `origin`. Nada de YAML libre: es lo que hace navegable el grafo y generable el RTM.
- **Los `_index.md` se generan**, no se editan a mano (`gen_index.py`).
- **El RTM se genera**, no se mantiene (`gen_rtm.py`).
- **El registro de `.babel-config.json` se genera** (`gen_registry.py`): agentes y comandos desde su frontmatter, scripts desde su docstring. Lo que se mantiene a mano ahí es solo la instancia (tipología, ejes). Un agente sin `name`/`description` no lo registra el harness, así que el generador **falla** en vez de dejarlo pasar.
- **Cada nivel tiene dos ficheros de reglas**: `_convenciones.md` (del método, generado, no se edita) y `README.md` (del proyecto, con su taxonomía, se versiona). Todo agente lee **los dos** antes de generar contenido.
- **Los documentos vivos no se reescriben**: la evidencia y las revisiones se acumulan fechadas.
- **Se distingue medido / estimado / asumido.** Siempre.
- **Las estimaciones son bandas con confianza**, nunca un número único. Cada indefinición ensancha la banda: una propuesta poco definida da bandas anchas, y ese es un resultado honesto.

## Convención de IDs

| Nivel | Patrón | Ejemplo |
|---|---|---|
| Sistema | `REQ-SYS-{TIPO}-{AREA}-{NNN}` | `REQ-SYS-FUNC-STOR-001` |
| Subsistema | `REQ-SS-{SS}-{TIPO}-{NNN}` | `REQ-SS-STOR-FUNC-001` |
| Decisión | `ADR-{NNN}-{slug}` | `ADR-001-modelo-persistencia` |
| Tarea técnica | `TT-{NNN}-{slug}` | `TT-001-migracion-datos` |
| Spike | `RT-{NNN}-{slug}` | `RT-001-medir-latencia` |
| Evidencia | `EV-{NNN}-{slug}` | `EV-001-benchmark-escritura` |

---

## Requisitos

- **Python 3.8+** — solo stdlib. **3.11+** (o `pip install tomli`) para el target Codex y los presets de modelos
- **Claude Code** y/o **Codex** (CLI, app o extensión de VS Code)
- Opcional, para entregables: **Typst** (recomendado) o **Pandoc + mermaid-cli**
