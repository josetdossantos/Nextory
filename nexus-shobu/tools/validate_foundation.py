#!/usr/bin/env python3
"""Lightweight structural checks for the Nexus Shobu starter foundation."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit(f"FAIL: {message}")
    print(f"PASS: {message}")


def main() -> None:
    schema = json.loads((ROOT / "schemas/content-pack.schema.json").read_text(encoding="utf-8"))
    require(schema.get("$schema", "").endswith("2020-12/schema"), "content schema uses JSON Schema 2020-12")
    require(schema.get("additionalProperties") is False, "content manifest rejects unknown top-level fields")

    for dimension in ("godot-2d", "godot-3d"):
        project = ROOT / "templates" / dimension
        require((project / "project.godot").is_file(), f"{dimension} project configuration exists")
        require((project / "scenes/main.tscn").is_file(), f"{dimension} main scene exists")
        require((project / "scripts/main.gd").is_file(), f"{dimension} starter script exists")
        scene = (project / "scenes/main.tscn").read_text(encoding="utf-8")
        script = (project / "scripts/main.gd").read_text(encoding="utf-8")
        require('path="res://scripts/main.gd"' in scene, f"{dimension} scene references its starter script")
        require("extends " in script, f"{dimension} script declares a Godot base class")

    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    catalog = (ROOT / "catalog/GAME_CATALOG.md").read_text(encoding="utf-8")
    architecture = (ROOT / "architecture/PLATFORM_ARCHITECTURE.md").read_text(encoding="utf-8")
    require("Nexus Shobu" in readme and "Ninja Shobu" in readme, "platform identity and legacy project boundary are documented")
    require("NS-G001" in catalog and "NS-G009" in catalog, "initial game catalog contains the planned range")
    require("data-only" in architecture and "Permission Manager" in architecture, "content and privileged-operation safeguards are documented")


if __name__ == "__main__":
    main()
