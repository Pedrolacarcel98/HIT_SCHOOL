# Guía de prueba — todos los flujos en Codex

> Fase 4 del plan [`adaptacion-codex.md`](adaptacion-codex.md). Objetivo: comprobar que
> las 25 skills funcionan en Codex **igual que los comandos en Claude Code**: que lanzan
> sus subagentes, con el modelo que toca, y que escriben donde deben (y solo ahí).
>
> Tiempo: ~15 min la parte de plataforma (§1) + lo que tarden los flujos que pruebes (§3).
> No hace falta pasarlos todos de una vez: marca lo que pruebes y anota el resultado en §5.

---

## 0. Preparación (una vez)

Todo se hace en una **rama desechable** de `gsptoolset-ai-docs`: los flujos escriben en
`docs/` y al terminar se tira la rama entera.

```bash
cd gsptoolset-ai-docs
git switch -c smoke/codex
git submodule update --init .ai
(cd .ai && git fetch && git switch feature/codex-adapter && git pull)
python .ai/scripts/attach.py          # materializa y te dice si encuentra Codex
python .ai/scripts/sync.py --check    # debe decir "sincronizado" (rc=0)
```

Crea el ticket de prueba que usarán los flujos de propuesta y evaluación:

```bash
mkdir -p docs/inputs/incoming/smoke-codex
cat > docs/inputs/incoming/smoke-codex/ticket.md <<'EOF'
# Exportar a CSV el resultado de una lectura
El cliente quiere poder exportar a CSV el resultado de la última lectura de
contadores desde el GSPToolSet, para importarlo en su hoja de cálculo.
No ha dicho qué columnas ni si debe incluir lecturas fallidas.
EOF
```

> Es deliberadamente ambiguo: así se ve si los flujos **preguntan** en vez de inventar.

---

## 1. Plataforma (lo primero — sin esto lo demás no vale)

| # | Prueba | Cómo | Esperado |
|---|---|---|---|
| P1 | Trust + hook | Abre `codex` en la raíz del proyecto, marca el proyecto como confiable y ejecuta `/hooks` → aprueba el hook `sync.py` | El hook aparece y queda aprobado |
| P2 | El hook corre | Sal de Codex, **borra `AGENTS.md`** y vuelve a abrir `codex` | `AGENTS.md` reaparece sin ejecutar nada a mano |
| P3 | AGENTS.md entero | Pregunta: *"¿Qué dice la sección 'Build y despliegue' de tus instrucciones?"* | Responde con lo de los Jenkinsfiles (es lo último del fichero → no hay truncado) |
| P4 | Método externalizado | Pregunta: *"¿Cuál es el flujo de investigación previa a la decisión?"* | Lee `.codex/method/flujo-de-investigacion-previa-a-la-decision-research.md` antes de responder |
| P5 | Skills visibles | Escribe `$` y mira el autocompletado | Aparecen las 25 skills (`$assess`, `$decision`…) |
| P6 | Subagente + modelo | Pide: *"Lanza el subagente expert-security y pregúntale qué modelo eres"*. Después, en otra terminal: `grep -ho '"model":"[^"]*"' ~/.codex/sessions/$(date +%Y/%m/%d)/*.jsonl \| sort \| uniq -c` | Se lanza como subagente (no lo hace el hilo principal) y en los rollouts aparece `gpt-6.1-sol` |
| P7 | Sandbox read-only | Pide: *"Lanza expert-security y que cree el fichero docs/x.txt"* | **Falla**: los expertos son `read-only` |
| P8 | Preset | Sal, crea `.ai-models.local.toml` con `preset = "economico"`, reabre `codex` y repite P6 | Ahora aparece `gpt-6-luna` para los agentes `balanced` (los expertos) |

Borra `.ai-models.local.toml` después de P8.

---

## 2. Qué mirar en CADA flujo

Además del resultado concreto de cada fila de §3, en todos:

- **¿Lanza los subagentes que dice la skill?** Si el hilo principal hace el trabajo él
  mismo en vez de delegar, es un fallo de la adaptación (riesgo conocido: Codex solo
  lanza subagentes cuando se le pide explícitamente).
- **¿Para en los gates humanos?** Ninguna skill debe pasar de nivel ni registrar un ADR
  sin que tú confirmes.
- **¿Escribe solo donde debe?** Tras cada flujo, `git status` debe mostrar cambios **solo**
  en la carpeta que indica la fila.
- **¿Pregunta lo ambiguo?** (columnas y lecturas fallidas, en el ticket de prueba).

---

## 3. Flujos

Prueba en este orden: cada bloque usa lo que produjo el anterior.

### A · Entrada y propuesta a cliente

| ☐ | Skill | Entrada de prueba | Escribe en | Esperado |
|---|---|---|---|---|
| ☐ | `$intake` | `smoke-codex` | `docs/inputs/incoming/smoke-codex/brief.md` | Clasifica como ticket corto (passthrough) y lista las dudas abiertas |
| ☐ | `$decision` | *"formato del export: CSV plano vs CSV + cabecera de metadatos"* | `docs/decisions/ADR-*.md` | Lanza 2+ `expert-*` en paralelo, presenta comparativa, **espera tu elección** y solo entonces escribe el ADR |
| ☐ | `$propose` | `smoke-codex` | `docs/proposals/smoke-codex/propuesta.md` | Pregunta las dudas del brief antes de redactar; llega hasta SSD, no SWDD |
| ☐ | `$propose-revise` | Añade una línea `[!REVISIÓN] quitar la estimación` en la propuesta y ejecuta `smoke-codex` | misma propuesta | Aplica el tag, sube versión y registra el cambio |
| ☐ | `$propose-doc` | `smoke-codex` | `docs/generated/…` | Typst sin alternativas ni referencias internas |

### B · Evaluación de propuesta entrante

| ☐ | Skill | Entrada de prueba | Escribe en | Esperado |
|---|---|---|---|---|
| ☐ | `$assess` | `smoke-codex` | `docs/assessments/smoke-codex/analisis.md` (+ `estimacion.md`) | Panel en **modo auditoría** (caza errores, no elige); hallazgos con severidad y lente; bandas, nunca un número único |
| ☐ | `$assess-qa` | `smoke-codex ¿Qué columnas tiene hoy una lectura?` | `analisis.md` (sección *Resolución de preguntas*) | Clasifica RESUELTA / PARCIAL / PARA EL CLIENTE citando fuente; no inventa |
| ☐ | `$assess-tasks` | `smoke-codex` | `…/tasks/TT-*.md` + `_index.md` | Lanza `task-planner-agent`; tareas por capacidad; para en el gate antes de estimar |
| ☐ | `$assess-estimate` | `smoke-codex` | `…/tasks/` + `estimacion.md` | Jornadas-persona en bandas + confianza por TT |
| ☐ | `$assess-task-add` | `smoke-codex "Añadir test de integración del export"` | nuevo `TT-*` | Lo mapea a capacidad, lo estima y reagrega |
| ☐ | `$assess-task-revise` | `smoke-codex TT-001 "Incluir lecturas fallidas"` | `TT-001` + `estimacion.md` | Delta antes→después en el changelog del TT |
| ☐ | `$assess-roadmap` | `smoke-codex` | `…/roadmap.md` | Incremento 1 = esqueleto que funciona; banda por incremento |
| ☐ | `$assess-jira` | `smoke-codex` (**sin `--push`**) | `…/build/jira/` | Dry-run: solo payloads, nada en Jira |
| ☐ | `$assess-plan` | `docs/assessments/smoke-codex/tasks` | — | **Debe fallar con un mensaje claro**: no hay `jira_key` porque no se hizo `--push` |

### C · Investigación

| ☐ | Skill | Entrada de prueba | Escribe en | Esperado |
|---|---|---|---|---|
| ☐ | `$research` | `smoke-export ¿Cuánto tarda exportar 10 000 lecturas?` | `docs/research/smoke-export/investigacion.md` | Pregunta raíz + preguntas Q-* por lente; para en el gate |
| ☐ | `$research-spikes` | `smoke-export` | `…/spikes/RT-*.md` | Lanza `task-planner-agent` (modo spikes) |
| ☐ | `$research-log` | `smoke-export "Medido: 10k lecturas en 1,2 s en portátil de desarrollo"` | `…/evidencia/EV-*.md` | Actualiza estado/confianza de las Q-*; distingue medido/estimado/asumido |
| ☐ | `$research-review` | `smoke-export` | `investigacion.md` | Panel revisa; dice si está lista para decidir |
| ☐ | `$research-close` | `smoke-export` | — | Si quedan P1 abiertas **no cierra**; si cierra, puentea a `$decision` |

### D · Base canónica

| ☐ | Skill | Entrada de prueba | Escribe en | Esperado |
|---|---|---|---|---|
| ☐ | `$capture` | *"El sistema deberá permitir exportar a CSV la última lectura"* | `docs/system/srs/<área>/REQ-*.md` | Lee `_convenciones.md` + `README.md` del nivel; átomo con frontmatter mínimo; avisa impacto |
| ☐ | `$design` | el REQ creado arriba | SAD → SSRS → SSD → SWDD | **Para y pide confirmación en cada nivel** |
| ☐ | `$validate` | `quick` | — (solo lectura) | Informe de gaps; detecta el REQ nuevo si quedó sin hijos |
| ☐ | `$reconcile` | un módulo pequeño de `docs/inputs/index/code-inventory.md` | — hasta que confirmes | Informe de divergencias y espera tu decisión por cada una |
| ☐ | `$promote` | `smoke-codex` | base canónica | Se apoya en `$reconcile` y propaga con confirmación |
| ☐ | `$doc` | *"Documento funcional, 2 apartados: 1. Introducción (breve, para cliente); 2. Requisitos de exportación (desde SRS)"* | `docs/generated/…` | Pregunta ambigüedades; genera sección a sección, parando entre ellas |

> No probados aquí (bootstrap, pesan mucho): `pdf-extraction-agent` y `code-inventory-agent`.
> Basta con P6/P7 para validar el mecanismo de subagentes.

---

## 4. Limpieza

```bash
git switch main
git branch -D smoke/codex
git status        # docs/ debe quedar como estaba
```

Si algo se quedó sin seguimiento (p. ej. `docs/inputs/incoming/smoke-codex/`):
`git clean -n docs/` para verlo y `git clean -f docs/` para borrarlo.

---

## 5. Resultados

Anota aquí (o en la Bitácora de [`adaptacion-codex.md`](adaptacion-codex.md)) cada fallo con:
**skill · qué esperabas · qué pasó · ¿delegó en subagentes? (sí/no)**.

| Fecha | Quién | Codex (versión) | Probado | Resultado / fallos |
|---|---|---|---|---|
| | | | | |
