"""Build a three-wheel utility vehicle for an isolated Averenne audit checkout."""

import json
import math
import sys
from pathlib import Path

import bpy


root = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
if (root / ".git").exists() or not (root / "src/vehicles/catalog.json").is_file():
    raise RuntimeError("Pass an isolated Averenne source copy without a .git directory")
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metal=0, roughness=0.4):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = roughness
    return mat


def identify(obj, key, parent):
    obj.name = key
    obj["component_id"] = key
    obj.parent = parent
    return obj


def group(key, parent=None, location=(0, 0, 0)):
    obj = identify(bpy.data.objects.new(key, None), key, parent)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    return obj


def box(key, parent, mat, location, dimensions, radius=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = identify(bpy.context.object, key, parent)
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    bevel = obj.modifiers.new("Rolled edges", "BEVEL")
    bevel.width = radius
    bevel.segments = 3
    obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    return obj


def wheel(key, parent, location, radius, width):
    pivot = group(key, parent, location)
    for suffix, mat, r, depth in [("tyre", rubber, radius, width), ("hub", alloy, radius * 0.60, width * 1.05)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r, depth=depth, rotation=(0, math.pi / 2, 0))
        obj = identify(bpy.context.object, f"{key}_{suffix}", pivot)
        obj.data.materials.append(mat)
        for polygon in obj.data.polygons:
            polygon.use_smooth = len(polygon.vertices) == 4
    return pivot


enamel = material("utility_enamel", (0.08, 0.28, 0.34), 0.58, 0.29)
textile = material("loom_textile", (0.29, 0.15, 0.07), roughness=0.68)
rubber = material("rubber", (0.022, 0.025, 0.028), roughness=0.82)
alloy = material("alloy", (0.32, 0.38, 0.41), 0.72, 0.33)
dark = material("trim", (0.047, 0.053, 0.058), roughness=0.42)

vehicle = group("meridian")
frame = group("frame", vehicle)
box("platform", frame, dark, (0, 0.02, 0.43), (1.37, 2.81, 0.24), 0.11)
box("nose", frame, enamel, (0, -1.02, 0.64), (0.93, 0.94, 0.43), 0.14)
box("rear_bumper", frame, alloy, (0, 1.44, 0.48), (1.43, 0.15, 0.19))
box("windscreen", frame, dark, (0, -0.54, 1.04), (1.18, 0.085, 0.60))
box("roof", frame, enamel, (0, -0.08, 1.35), (1.24, 1.03, 0.11))
for side in (-1, 1):
    box(f"rear_post_{'left' if side > 0 else 'right'}", frame, enamel,
        (side * 0.59, 0.41, 0.96), (0.085, 0.09, 0.74), 0.022)
box("bench", frame, textile, (0, 0.14, 0.65), (1.03, 0.41, 0.15))
box("bench_back", frame, textile, (0, 0.28, 0.84), (1.03, 0.12, 0.32))
box("dash", frame, alloy, (0, -0.39, 0.84), (1.03, 0.14, 0.12))
wheel("pilot_wheel", frame, (0, -1.21, 0.30), 0.30, 0.22)
wheel("port_wheel", frame, (0.61, 0.96, 0.33), 0.33, 0.25)
wheel("starboard_wheel", frame, (-0.61, 0.96, 0.33), 0.33, 0.25)
bay = group("bay_socket", vehicle, (0, 0.94, 0.55))
box("flat_deck", bay, alloy, (0, 0.03, 0.08), (1.11, 0.84, 0.16))
lid = group("lid", bay, (0, 0.35, 0.29))
box("lid_cover", lid, enamel, (0, -0.35, 0), (1.12, 0.84, 0.18), 0.07)

bpy.context.view_layer.update()
points = [obj.matrix_world @ point.co for obj in bpy.context.scene.objects if obj.type == "MESH" for point in obj.data.vertices]
web = [(v.x, v.z, -v.y) for v in points]
bounds = {key: [round(fn(v[i] for v in web), 5) for i in range(3)]
          for key, fn in [("min", min), ("max", max)]}

def view(key, name, eye, target, focal, **extra):
    return dict(id=key, label=name, eye=eye, target=target, focalLength=focal, **extra)


labels = dict(frame="Platform", bay_socket="Cargo socket", flat_deck="Open deck", lid="Service lid",
              bench="Bench cushion", pilot_wheel="Pilot wheel", port_wheel="Port wheel", starboard_wheel="Starboard wheel")
definition = {
    "schemaVersion": 1, "id": "meridian", "label": "Meridian audit trike", "assetVersion": "1.0.0", "configurationVersion": 1,
    "resources": {"standard": "/models/meridian/1.0.0/standard.glb", "compact": "/models/meridian/1.0.0/compact.glb", "textures": []},
    "orientation": {"up": "+Y", "front": "+Z", "unit": "m"}, "bounds": bounds,
    "dimensions": [round(hi - lo, 5) for lo, hi in zip(bounds["min"], bounds["max"])],
    "components": {key: dict(node=key, label=label) for key, label in labels.items()},
    "cameras": [view("overview", "Utility overview", [3.5, 2.1, 4.4], [0, 0.65, 0], 46),
                view("bench_view", "Bench view", [0.18, 1.1, -0.04], [0.18, 0.92, 1.1], 27, firstPerson=True)],
    "materials": [dict(id="fleet", label="Fleet enamel", material="utility_enamel", properties=["color", "roughness"],
                       palette=[dict(label="Glacier", color="#417c87"), dict(label="Saffron", color="#cf8839")]),
                  dict(id="loom", label="Bench textile", material="loom_textile", properties=["color"],
                       palette=[dict(label="Umber", color="#946241"), dict(label="Moss", color="#566442")])],
    "motions": [],
    "variants": [dict(id="cargo", label="Cargo cover", socket="bay_socket", options=[
        dict(id="lid", label="Hinged cover", components=["lid"]), dict(id="deck", label="Open deck", components=["flat_deck"])])],
    "studio": {"views": [], "categories": [
        dict(id="fleet_spec", label="Fleet specification", view="overview", materials=["fleet"], variants=["cargo"]),
        dict(id="seating_spec", label="Seating specification", view="overview", materials=["loom"], variants=[])]},
    "inspection": [dict(id=key, component=key, label=labels[key], assembly=True) for key in ("frame", "lid", "flat_deck", "pilot_wheel", "port_wheel", "starboard_wheel")] +
    [dict(id="seat_sample", component="bench", label="Bench cushion", interior=True, category="seating_spec")],
    "assemblies": [dict(component=key, translation=offset) for key, offset in {
        "lid": [0, 0.75, -0.22], "flat_deck": [0, 0.63, -0.22], "pilot_wheel": [0, 0, 0.55],
        "port_wheel": [0.53, 0, 0], "starboard_wheel": [-0.53, 0, 0]}.items()],
    "guide": dict(views=[view("service", "Service overview", [3.9, 2.9, 4.7], [0, 0.7, 0], 42)], overview="service",
                  xray=["lid"], flow=[], actions=[dict(kind="turn", target="lid", parts=["lid"], axis=[1, 0, 0], amount=-0.95)]),
    "defaults": {"materials": {"fleet": {"color": "#417c87", "roughness": 0.29}, "loom": {"color": "#946241"}}, "variants": {"cargo": "lid"}},
    "capabilities": {"materials": True, "motion": False, "variants": True, "inspection": True, "explosion": True},
}
stage = root / "assets/generated/runtime"
native = root / "assets/source/meridian/1.0.0"
delivery = root / "public/models/meridian/1.0.0"
for directory in (stage, native, delivery):
    directory.mkdir(parents=True, exist_ok=True)
(delivery / "definition.json").write_text(json.dumps(definition, indent=2) + "\n")
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(native / "meridian.blend"), compress=True)
bpy.ops.export_scene.gltf(filepath=str(stage / "meridian.glb"), export_extras=True, export_animations=False, export_texcoords=False)

# Original tiles exercised as actual tier-specific network resources by the
# separate room provider. They are generated only inside the audit checkout.
tiles = root / "public/audit-fixture"
tiles.mkdir(exist_ok=True)
for version, colors in [(1, ((0.23, 0.31, 0.36), (0.33, 0.40, 0.45))),
                        (2, ((0.38, 0.23, 0.16), (0.58, 0.39, 0.25)))]:
    for tier, size in [("standard", 128), ("compact", 32)]:
        image = bpy.data.images.new(f"court-{version}-{tier}", size, size)
        image.pixels = [channel for y in range(size) for x in range(size)
                        for channel in (*colors[(x // (size // 4) + y // (size // 4)) % 2], 1)]
        image.filepath_raw = str(tiles / f"court-{version}-{tier}.png")
        image.file_format = "PNG"
        image.save()
