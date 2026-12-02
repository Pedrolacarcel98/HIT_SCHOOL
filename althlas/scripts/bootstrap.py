#!/usr/bin/env python3
"""
Instala el sistema de documentación asistida por IA en un proyecto.

Copia al destino:
  - CLAUDE.md              (el método)
  - .claude/               (agentes + comandos + settings)
  - scripts/               (atomizadores, RTM, índices, export a Jira/Excel, PDF)
  - template/*             (árbol docs/ con las convenciones de nivel, configs, .gitignore)

Y rellena los placeholders de las configuraciones con el nombre del proyecto.

Uso:
    python scripts/bootstrap.py <ruta-destino> --name "Mi Proyecto" [--typology web-backend]
    python scripts/bootstrap.py <ruta-destino> --name "Mi Proyecto" --dry-run

Nunca sobrescribe ficheros existentes salvo con --force. Solo stdlib.
"""

import argparse
import json
import os
import shutil
import sys
from datetime import date

SYSTEM_ITEMS = ["CLAUDE.md", ".claude", "scripts"]
SKIP_NAMES = {"__pycache__", ".pytest_cache", "bootstrap.py"}


def system_root():
    return os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def iter_files(root):
    """Yield (abs_path, rel_path) for every file under root, skipping caches."""
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_NAMES]
        for fn in filenames:
            if fn in SKIP_NAMES:
                continue
            src = os.path.join(dirpath, fn)
            yield src, os.path.relpath(src, root)


def plan_copy(src_root):
    """Build the list of (src, rel_dest) pairs to install."""
    plan = []
    for item in SYSTEM_ITEMS:
        path = os.path.join(src_root, item)
        if os.path.isfile(path):
            plan.append((path, item))
        elif os.path.isdir(path):
            for src, rel in iter_files(path):
                plan.append((src, os.path.join(item, rel)))
        else:
            print(f"  AVISO: no encontrado en el sistema: {item}", file=sys.stderr)

    template = os.path.join(src_root, "template")
    if os.path.isdir(template):
        for src, rel in iter_files(template):
            plan.append((src, rel))  # template/ se aplana sobre la raíz del destino
    return plan


def fill_placeholders(dest_root, name, typology, typology_display):
    """Substitute {{...}} placeholders in the copied config files."""
    subs = {
        "{{PROJECT_NAME}}": name,
        "{{TODAY}}": date.today().isoformat(),
        "{{TYPOLOGY}}": typology,
        "{{TYPOLOGY_DISPLAY_NAME}}": typology_display or typology,
    }
    touched = []
    for fn in ("project-status.json", ".babel-config.json"):
        path = os.path.join(dest_root, fn)
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8") as f:
            text = f.read()
        original = text
        for k, v in subs.items():
            text = text.replace(k, v)
        if text != original:
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)
            touched.append(fn)
        # Falla temprano si el JSON quedó inválido
        try:
            json.load(open(path, encoding="utf-8"))
        except ValueError as e:
            print(f"  ERROR: {fn} no es JSON válido tras sustituir: {e}", file=sys.stderr)
            return None
    return touched


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("dest", help="Ruta del proyecto donde instalar el sistema")
    ap.add_argument("--name", required=True, help="Nombre del proyecto (project_name)")
    ap.add_argument("--typology", default="generic",
                    help="Tipología del proyecto (p.ej. web-backend, mobile, desktop, firmware)")
    ap.add_argument("--typology-display", default=None,
                    help="Nombre legible de la tipología (por defecto, el valor de --typology)")
    ap.add_argument("--force", action="store_true",
                    help="Sobrescribir ficheros que ya existan en el destino")
    ap.add_argument("--dry-run", action="store_true",
                    help="Mostrar qué se haría, sin escribir nada")
    args = ap.parse_args()

    src_root = system_root()
    dest_root = os.path.abspath(args.dest)

    if os.path.abspath(src_root) == dest_root:
        print("ERROR: el destino no puede ser el propio repo del sistema.", file=sys.stderr)
        return 2

    plan = plan_copy(src_root)
    if not plan:
        print("ERROR: nada que instalar.", file=sys.stderr)
        return 2

    existing = [rel for _, rel in plan if os.path.exists(os.path.join(dest_root, rel))]
    if existing and not args.force and not args.dry_run:
        print(f"ERROR: {len(existing)} fichero(s) ya existen en el destino. "
              f"Revisa con --dry-run o fuerza con --force:", file=sys.stderr)
        for rel in existing[:20]:
            print(f"   {rel}", file=sys.stderr)
        if len(existing) > 20:
            print(f"   … y {len(existing) - 20} más", file=sys.stderr)
        return 1

    print(f"Sistema : {src_root}")
    print(f"Destino : {dest_root}")
    print(f"Proyecto: {args.name}  (tipología: {args.typology})")
    print(f"Ficheros: {len(plan)}" + (f"  ·  ya existen: {len(existing)}" if existing else ""))

    if args.dry_run:
        print("\n--- dry-run: no se escribe nada ---")
        for _, rel in sorted(plan, key=lambda p: p[1]):
            mark = "OVERWRITE" if os.path.exists(os.path.join(dest_root, rel)) else "create   "
            print(f"  {mark}  {rel}")
        return 0

    for src, rel in plan:
        dst = os.path.join(dest_root, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)

    touched = fill_placeholders(dest_root, args.name, args.typology, args.typology_display)
    if touched is None:
        return 1

    print(f"\nInstalado. Placeholders rellenados en: {', '.join(touched) or '(ninguno)'}")
    print("\nSiguientes pasos:")
    print("  1. Define la TAXONOMÍA de componentes en docs/system/sad/vision-general.md")
    print("     (es la fuente de verdad que organiza SSRS/SSD/SWDD).")
    print("  2. Ajusta el panel de expertos: renombra/crea las lentes de stack en")
    print("     .claude/agents/expert-*.md y regístralas en .babel-config.json.")
    print("  3. Sustituye docs/generated/_assets/logo.svg y rellena biblio.yaml.")
    print("  4. Si usas Jira: rellena config.jira en project-status.json y")
    print("     copia .jira.env.example a .jira.env (gitignored).")
    print("  5. Deja las fuentes en docs/inputs/ y arranca por /intake.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
