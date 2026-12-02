#!/usr/bin/env python3
"""Genera la materialización del sistema de IA (Athlas) para Antigravity (Gemini).

Lo invoca `sync.py`; no se ejecuta suelto ni se copia a los proyectos. Lee las
MISMAS fuentes que el target de Claude Code y produce lo que Antigravity descubre
de forma nativa:

  fuente (althlas/)                       Antigravity (proyecto, gitignored)
  ─────────────────                       ──────────────────────────────────
  CLAUDE.md (método)                 ──►  AGENTS.md              (núcleo < 23 KiB)
                                          .agents/method/*.md    (flujos largos)
  .claude/agents/*.md                ──►  .agents/agents/*.md    (prompts + config subagente)
  .claude/commands/*.md              ──►  .agents/skills/<n>/SKILL.md
  models.toml (+ .ai-models.local.toml) → model (pro|inherit|flash|flash_lite) por agente

Por qué el núcleo < 23 KiB: Antigravity aplica un límite de 24.000 bytes por fichero
de regla (`AGENTS.md` / `GEMINI.md`). Sacando los flujos largos a `.agents/method/*.md`
con punteros en `AGENTS.md`, el núcleo siempre entra entero sin truncarse y convive
con el `GEMINI.md` propio del proyecto.
"""

import os
import re
import sys

from codex_target import (
    GenerationError,
    WRITE_TOOLS,
    load_models,
    read,
    resolve_tier,
    slugify,
    split_frontmatter,
    split_sections,
    toml_str,
)

#: Límite seguro bajo los 24.000 bytes por fichero de regla de Antigravity.
AGENTS_MD_LIMIT = 23000

#: Secciones del método que se externalizan a `.agents/method/*.md`.
EXTERNAL_SECTIONS = [
    "Estructura de ficheros",
    "Formato de requisito",
    "Fase 1 — Inventario y extracción",
    "Fase 2 — Generación de documentación",
    "Modo evaluación de alternativas (gate de decisión)",
    "Registro de decisión (ADR)",
    "Flujo de propuesta a cliente",
    "Flujo de evaluación de propuesta entrante (cliente propone)",
    "Flujo de investigación previa a la decisión (research)",
    "Reconciliación código → documentación",
    "Generación de documentación formal",
    "Flujo principal",
]

GENERATED_NOTE = (
    "<!-- GENERADO por althlas/scripts/sync.py (target Antigravity/Gemini) desde las "
    "fuentes del sistema. No editar: los cambios van en althlas/. -->\n"
)

ANTIGRAVITY_HEADER = """# Método Athlas — Sistema de Conocimiento Técnico (Antigravity / Gemini)

> **Convivencia con `GEMINI.md`:** `GEMINI.md` guarda la memoria técnica y auditoría específica del proyecto; este fichero (`AGENTS.md`) define el **método Athlas** de producción y trazabilidad de conocimiento.
> **Skills nativas:** Cada flujo de Athlas está disponible como skill en `.agents/skills/<nombre>/SKILL.md` (carga progresiva automática).
> **Subagentes nativos:** Los agentes del sistema viven en `.agents/agents/<nombre>.md`. Para delegar en uno:
> 1. Lee su definición con `read_file` en `.agents/agents/<nombre>.md`.
> 2. Regístralo con `define_subagent` usando su `name`, `description`, el cuerpo como `SystemPrompt`, y `EnableWriteTools` según indique su cabecera (`false` para agentes solo-lectura como `expert-*` y `validation-agent`, `true` para agentes de escritura).
> 3. Lánzalo con `invoke_subagent` usando el `Model` indicado en su cabecera (`pro`, `inherit`, `flash`, `flash_lite`). Para el panel de expertos (`expert-*`), lánzalos **en paralelo**.

"""


def make_gemini_rewriter(command_names):
    """Traduce referencias de Claude Code a su equivalente nativo en Antigravity."""
    names = sorted(command_names, key=len, reverse=True)
    cmd_re = (
        re.compile(r"(?<![\w/.\-])/(" + "|".join(map(re.escape, names)) + r")(?![\w\-])")
        if names
        else None
    )

    def rewrite(text):
        text = re.sub(
            r"\.claude/agents/([A-Za-z0-9_-]+)\.md",
            r".agents/agents/\1.md",
            text,
        )
        text = text.replace(".claude/agents/", ".agents/agents/")
        text = text.replace(".claude/commands/", ".agents/skills/")
        text = text.replace(
            "vía la herramienta Agent",
            "como subagentes (`define_subagent` + `invoke_subagent` leyendo `.agents/agents/<nombre>.md`)",
        )
        text = text.replace(
            "(herramienta Agent)",
            "(lánzalo con `define_subagent` + `invoke_subagent` desde `.agents/agents/`)",
        )
        text = text.replace("herramienta Agent", "subagentes (`invoke_subagent`)")
        text = text.replace("`CLAUDE.md`", "`AGENTS.md`")
        text = text.replace("del CLAUDE.md", "del AGENTS.md")
        if cmd_re:
            text = cmd_re.sub(r"skill `\1`", text)
        return text

    return rewrite


def resolve_gemini_model(meta, name, models):
    """Devuelve el modelo de Antigravity (`pro` | `inherit` | `flash` | `flash_lite`)."""
    tier = resolve_tier(meta, models)
    gemini = models.get("gemini", {})
    override = gemini.get("agents", {}).get(name)
    if override:
        return override
    if not tier or tier == "inherit":
        return "inherit"
    return gemini.get(tier, "inherit")


def build_agents_md(method_text, rewrite):
    """Devuelve {rel: contenido} con AGENTS.md (< 23 KB) y .agents/method/*.md."""
    out = {}
    sections = split_sections(method_text)
    titles = {t for _, t, _ in sections}

    core = []
    for lvl, title, body in sections:
        if title in EXTERNAL_SECTIONS:
            rel = f".agents/method/{slugify(title)}.md"
            out[rel] = GENERATED_NOTE + rewrite(body)
            core.append(
                f"{'#' * lvl} {title}\n\n"
                f"→ **Detalle en `{rel}`.** Léelo con `read_file` antes de aplicar o "
                f"ejecutar lo que describe esta sección.\n\n"
            )
        else:
            core.append(body)

    # Quitar el H1 original porque ANTIGRAVITY_HEADER ya aporta el H1
    method_core = rewrite("".join(core)).lstrip()
    method_core = re.sub(r"^# [^\n]+\n+", "", method_core, count=1)

    doc = GENERATED_NOTE + ANTIGRAVITY_HEADER + method_core.rstrip() + "\n"
    size = len(doc.encode("utf-8"))
    if size > AGENTS_MD_LIMIT:
        raise GenerationError(
            f"AGENTS.md generado para Antigravity ocupa {size} bytes (> {AGENTS_MD_LIMIT}). "
            f"Antigravity trunca reglas > 24.000 bytes. Externaliza más secciones en EXTERNAL_SECTIONS."
        )
    out["AGENTS.md"] = doc
    return out


def build_gemini_agent(src_text, models, rewrite):
    """Genera `.agents/agents/<name>.md` con metadatos para define_subagent/invoke_subagent."""
    meta, body = split_frontmatter(src_text)
    name, desc = meta.get("name"), meta.get("description")
    if not name or not desc:
        raise GenerationError("agente sin name/description en el frontmatter")
    desc = rewrite(desc)
    tools = {t.strip().lower() for t in meta.get("tools", "").split(",") if t.strip()}
    # Si declara tools y ninguna es de escritura -> solo lectura; si no declara tools -> escritura
    read_only = bool(tools) and not bool(tools & WRITE_TOOLS)
    enable_write = "false" if read_only else "true"
    model = resolve_gemini_model(meta, name, models)

    front = (
        f"---\n"
        f"name: {name}\n"
        f"description: {toml_str(desc)}\n"
        f"model: {model}\n"
        f"enable_write_tools: {enable_write}\n"
        f"read_only: {'true' if read_only else 'false'}\n"
        f"---\n"
    )
    runtime_note = (
        f"> **Configuración Antigravity:** `define_subagent(Name=\"{name}\", "
        f"EnableWriteTools={enable_write.capitalize()})` · `invoke_subagent(Model=\"{model}\")`\n\n"
    )
    return name, front + GENERATED_NOTE + "\n" + runtime_note + rewrite(body).lstrip()


def build_gemini_skill(name, src_text, rewrite):
    """Genera `.agents/skills/<name>/SKILL.md` compatible con carga progresiva de Antigravity."""
    meta, body = split_frontmatter(src_text)
    desc = meta.get("description")
    if not desc:
        raise GenerationError(f"comando {name} sin description en el frontmatter")
    desc = rewrite(desc)
    hint = meta.get("argument-hint", "")
    arg_note = (
        f"> **Argumento esperado:** `{hint}`.\n"
        f"> Si el usuario no lo proporcionó en su mensaje, pídeselo antes de empezar.\n\n"
        if hint
        else ""
    )
    body = body.replace("$ARGUMENTS", "{argumento del usuario}")
    front = f"---\nname: {name}\ndescription: {toml_str(desc)}\n---\n"
    return front + GENERATED_NOTE + "\n" + arg_note + rewrite(body).lstrip()


def generate(system_root, project_root):
    """Devuelve {rel_path_en_proyecto: contenido_str} para Antigravity (Gemini)."""
    agents_dir = os.path.join(system_root, ".claude", "agents")
    cmds_dir = os.path.join(system_root, ".claude", "commands")
    cmd_files = (
        sorted(f for f in os.listdir(cmds_dir) if f.endswith(".md"))
        if os.path.isdir(cmds_dir)
        else []
    )
    rewrite = make_gemini_rewriter([f[:-3] for f in cmd_files])
    models = load_models(system_root, project_root)
    out = {}

    if os.path.isdir(agents_dir):
        for fn in sorted(os.listdir(agents_dir)):
            if not fn.endswith(".md"):
                continue
            try:
                name, content = build_gemini_agent(
                    read(os.path.join(agents_dir, fn)), models, rewrite
                )
            except GenerationError as e:
                raise GenerationError(f"{fn}: {e}")
            out[f".agents/agents/{name}.md"] = content

    for fn in cmd_files:
        name = fn[:-3]
        out[f".agents/skills/{name}/SKILL.md"] = build_gemini_skill(
            name, read(os.path.join(cmds_dir, fn)), rewrite
        )

    out.update(build_agents_md(read(os.path.join(system_root, "CLAUDE.md")), rewrite))
    return out


if __name__ == "__main__":
    sys.exit("gemini_target.py lo invoca sync.py; no se ejecuta suelto.")
