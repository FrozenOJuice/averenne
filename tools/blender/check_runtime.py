"""Reimport decoded shipping geometry in clean scenes and verify the metre envelope."""

import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
if not bpy.app.background or bpy.app.version != (5, 1, 1):
    raise RuntimeError("Use background Blender 5.1.1")
paths = [
    entry["definition"]
    for entry in json.loads((ROOT / "src/vehicles/catalog.json").read_text())
]
if "--" in sys.argv:
    paths = sys.argv[sys.argv.index("--") + 1 :]
    if not paths:
        raise ValueError("Pass a definition path after --")
for definition_path in paths:
    definition = json.loads((ROOT / "public" / definition_path.lstrip("/")).read_text())
    for tier in ("standard", "compact"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        source = (
            ROOT / "assets/generated/runtime" / f"{definition['id']}-{tier}-decoded.glb"
        )
        bpy.ops.import_scene.gltf(filepath=str(source))
        bpy.context.scene.frame_set(0)
        mesh_objects = [o for o in bpy.context.scene.objects if o.type == "MESH"]
        # A bounding box is local to each mesh. Use vertices for rotated fixture rollers.
        coords = [o.matrix_world @ v.co for o in mesh_objects for v in o.data.vertices]
        lo = [min(v[i] for v in coords) for i in range(3)]
        hi = [max(v[i] for v in coords) for i in range(3)]
        for value, key in [
            ((lo[0], lo[2], -hi[1]), "min"),
            ((hi[0], hi[2], -lo[1]), "max"),
        ]:
            assert (Vector(value) - Vector(definition["bounds"][key])).length < 0.01, (
                source
            )
        components = {o.get("component_id") for o in bpy.context.scene.objects}
        assert all(c["node"] in components for c in definition["components"].values())
        assert all(
            any(a.name.startswith(m["clip"]) for a in bpy.data.actions)
            for m in definition["motions"]
        )
        print(f"Round trip passed for {source.name}")
