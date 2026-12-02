#!/usr/bin/env python3
"""Paridad Claude Code ↔ Codex del sistema de IA.

Genera el target Codex contra las fuentes REALES del submódulo (en un proyecto
temporal) y comprueba que la materialización es completa y limpia:

  · cada agente y cada comando tiene su gemelo Codex, y no sobra ninguno;
  · los .toml de agentes son válidos y su sandbox/modelo es coherente;
  · no quedan restos de Claude Code ($ARGUMENTS, rutas .claude/, "herramienta
    Agent", /comando);
  · AGENTS.md cabe bajo el límite y conserva todas las secciones del método
    (las externalizadas, como puntero a un fichero que existe);
  · lo generado está cubierto por CODEX_PREFIXES (sync.py) y por el bloque
    .gitignore (attach.py);
  · los modos de fallo (sección desaparecida, AGENTS.md demasiado grande)
    fallan de verdad.

Solo stdlib. Ejecutar desde la raíz del submódulo:

    python -m unittest discover -s tests -v
"""

import os
import re
import shutil
import sys
import tempfile
import unittest
from unittest import mock

SYSTEM_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(SYSTEM_ROOT, "scripts"))

import attach  # noqa: E402
import codex_target as ct  # noqa: E402
import sync  # noqa: E402

AGENTS_SRC = os.path.join(SYSTEM_ROOT, ".claude", "agents")
CMDS_SRC = os.path.join(SYSTEM_ROOT, ".claude", "commands")


def _md_files(path):
    return sorted(f for f in os.listdir(path) if f.endswith(".md")) if os.path.isdir(path) else []


def _frontmatter(path):
    meta, _ = ct.split_frontmatter(ct.read(path))
    return meta


class CodexParityTest(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        if ct.tomllib is None:
            raise unittest.SkipTest("sin tomllib/tomli (Python < 3.11 sin backport)")
        # Proyecto temporal que importa el método como lo hace un proyecto real.
        cls.tmp = tempfile.mkdtemp(prefix="codex-parity-")
        cls.sub_rel = os.path.relpath(SYSTEM_ROOT, cls.tmp).replace(os.sep, "/")
        with open(os.path.join(cls.tmp, "CLAUDE.md"), "w", encoding="utf-8") as f:
            f.write("# Instrucciones del proyecto\n\n"
                    f"@{cls.sub_rel}/CLAUDE.md\n\n---\n\n"
                    "## Específico de este proyecto\n\nMARCA-PROYECTO\n")
        # Aísla del entorno de quien ejecuta el test: modelos = models.toml base.
        cls._env = mock.patch.dict(os.environ, {}, clear=False)
        cls._env.start()
        os.environ.pop(ct.PRESET_ENV, None)
        cls.out = ct.generate(SYSTEM_ROOT, cls.tmp)
        cls.models = ct.load_models(SYSTEM_ROOT, cls.tmp)
        cls.agent_names = {_frontmatter(os.path.join(AGENTS_SRC, f))["name"]: f
                           for f in _md_files(AGENTS_SRC)}
        cls.cmd_names = [f[:-3] for f in _md_files(CMDS_SRC)]
        cls.rewrite = staticmethod(ct.make_rewriter(cls.cmd_names))

    @classmethod
    def tearDownClass(cls):
        cls._env.stop()
        shutil.rmtree(cls.tmp, ignore_errors=True)

    # ── gemelos ──────────────────────────────────────────────────────

    def test_cada_agente_tiene_su_toml_y_no_sobra_ninguno(self):
        generated = {p[len(".codex/agents/"):-len(".toml")]
                     for p in self.out if p.startswith(".codex/agents/")}
        self.assertTrue(self.agent_names, "no hay agentes fuente")
        self.assertEqual(generated, set(self.agent_names))

    def test_cada_comando_tiene_su_skill_y_no_sobra_ninguna(self):
        generated = {p.split("/")[2] for p in self.out if p.startswith(".agents/skills/")}
        self.assertTrue(self.cmd_names, "no hay comandos fuente")
        self.assertEqual(generated, set(self.cmd_names))
        for name in self.cmd_names:
            self.assertIn(f".agents/skills/{name}/SKILL.md", self.out)

    # ── contenido de agentes ─────────────────────────────────────────

    def test_toml_de_agentes_valido_y_coherente(self):
        for name, fn in self.agent_names.items():
            with self.subTest(agente=name):
                meta = _frontmatter(os.path.join(AGENTS_SRC, fn))
                data = ct.tomllib.loads(self.out[f".codex/agents/{name}.toml"])
                self.assertEqual(data["name"], name)
                self.assertEqual(data["description"], self.rewrite(meta["description"]))
                self.assertTrue(data["developer_instructions"].strip())

                tools = {t.strip().lower() for t in meta.get("tools", "").split(",") if t.strip()}
                expected = ("read-only" if tools and not (tools & ct.WRITE_TOOLS)
                            else "workspace-write")
                self.assertEqual(data["sandbox_mode"], expected)

                model, effort = ct.resolve_codex_model(meta, name, self.models)
                self.assertEqual(data.get("model"), model)
                self.assertEqual(data.get("model_reasoning_effort"), effort)
                if not (meta.get("tier") or meta.get("model")):
                    self.assertNotIn("model", data, "agente sin modelo debe heredar la sesión")

    def test_skills_con_frontmatter_de_codex(self):
        for name in self.cmd_names:
            with self.subTest(skill=name):
                text = self.out[f".agents/skills/{name}/SKILL.md"]
                meta, body = ct.split_frontmatter(text)
                self.assertEqual(meta.get("name"), name)
                self.assertTrue(meta.get("description"))
                self.assertTrue(body.strip())

    # ── sin restos de Claude Code ────────────────────────────────────

    def test_sin_restos_de_claude_code(self):
        slash = re.compile(r"(?<![\w/.\-])/(" + "|".join(
            map(re.escape, sorted(self.cmd_names, key=len, reverse=True))) + r")(?![\w\-])")
        for rel, text in self.out.items():
            # La cabecera de los .toml cita la fuente a propósito.
            body = "\n".join(l for l in text.splitlines() if not l.startswith("# GENERADO"))
            with self.subTest(fichero=rel):
                self.assertNotIn("$ARGUMENTS", body)
                self.assertNotIn(".claude/agents/", body)
                self.assertNotIn(".claude/commands/", body)
                self.assertNotIn("herramienta Agent", body)
                self.assertIsNone(slash.search(body),
                                  f"invocación /comando sin traducir: {slash.search(body)}")

    # ── AGENTS.md ────────────────────────────────────────────────────

    def test_agents_md_bajo_el_limite(self):
        size = len(self.out["AGENTS.md"].encode("utf-8"))
        self.assertLessEqual(size, ct.AGENTS_MD_LIMIT)

    def test_agents_md_conserva_todas_las_secciones(self):
        agents_md = self.out["AGENTS.md"]
        method = ct.read(os.path.join(SYSTEM_ROOT, "CLAUDE.md"))
        for lvl, title, _ in ct.split_sections(method):
            if not lvl:
                continue
            with self.subTest(seccion=title):
                self.assertIn(f"{'#' * lvl} {title}\n", agents_md)
                if title in ct.EXTERNAL_SECTIONS:
                    rel = f".codex/method/{ct.slugify(title)}.md"
                    self.assertIn(rel, self.out)
                    self.assertIn(f"`{rel}`", agents_md)

    def test_agents_md_incluye_lo_del_proyecto_y_no_el_import(self):
        agents_md = self.out["AGENTS.md"]
        self.assertIn("MARCA-PROYECTO", agents_md)
        self.assertNotIn(f"@{self.sub_rel}/CLAUDE.md", agents_md)

    def test_ficheros_de_metodo_solo_los_declarados(self):
        method_files = {p for p in self.out if p.startswith(".codex/method/")}
        self.assertEqual(method_files,
                         {f".codex/method/{ct.slugify(t)}.md" for t in ct.EXTERNAL_SECTIONS})

    # ── cableado sync/attach ─────────────────────────────────────────

    def test_todo_lo_generado_esta_en_codex_prefixes(self):
        for rel in self.out:
            self.assertTrue(rel.startswith(sync.CODEX_PREFIXES), rel)

    def test_todo_lo_generado_esta_gitignored(self):
        patterns = [l.strip() for l in attach.GITIGNORE_BODY.splitlines()
                    if l.strip().startswith("/")]
        for rel in self.out:
            covered = any(("/" + rel) == p or ("/" + rel).startswith(p)
                          for p in patterns if p.endswith("/") or p == "/" + rel)
            self.assertTrue(covered, f"{rel} no está cubierto por el bloque .gitignore")

    # ── modos de fallo ───────────────────────────────────────────────

    def test_falla_si_desaparece_una_seccion_externalizada(self):
        with mock.patch.object(ct, "EXTERNAL_SECTIONS",
                               ct.EXTERNAL_SECTIONS + ["Sección que no existe"]):
            with self.assertRaises(ct.GenerationError):
                ct.generate(SYSTEM_ROOT, self.tmp)

    def test_falla_si_agents_md_supera_el_limite(self):
        with mock.patch.object(ct, "AGENTS_MD_LIMIT", 1024):
            with self.assertRaises(ct.GenerationError):
                ct.generate(SYSTEM_ROOT, self.tmp)


if __name__ == "__main__":
    unittest.main(verbosity=2)
