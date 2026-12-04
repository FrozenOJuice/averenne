"""Stage two runtime candidates in a disposable Blender process. Never save source."""

import argparse
import sys
import math
from collections import defaultdict
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
STAGE = ROOT / "assets/generated/runtime"


def select(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def export(root, name):
    select([root, *root.children_recursive])
    bpy.ops.export_scene.gltf(
        filepath=str(STAGE / f"{name}.glb"),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_extras=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_merge_animation="NONE",
        export_force_sampling=True,
        export_normals=True,
        export_texcoords=False,
        export_tangents=False,
        export_all_vertex_colors=False,
        export_cameras=False,
        export_lights=False,
    )


def sr1(source):
    bpy.ops.wm.open_mainfile(filepath=str(source.resolve()))
    bpy.context.scene.frame_set(1)
    root = bpy.data.objects["sr1"]
    sys.path.insert(0, str(ROOT / "tools/blender/sr1"))
    from mechanics import batch_link_finishes

    # The editable master shows the default fitment. Export every socket option.
    for ob in root.children_recursive:
        ob.hide_set(False)
        ob.hide_render = False
    glass = bpy.data.materials["mat_glass"]
    tree = glass.node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    output = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
    tree.links.new(shader.outputs[0], output.inputs["Surface"])
    shader.inputs["Alpha"].default_value = 0.47
    shader.inputs["Roughness"].default_value = 0.066
    # Convert curves, lettering and stacks with their evaluated split normals intact.
    select([ob for ob in root.children_recursive if ob.type != "EMPTY"])
    bpy.ops.object.convert(target="MESH")
    batch_link_finishes(root)
    batches = defaultdict(list)
    for obj in root.children_recursive:
        if obj.type == "MESH":
            batches[obj.parent].append(obj)
    for pivot, pieces in batches.items():
        pieces.sort(key=lambda ob: ob.name)
        # Joining with an undyed sibling fills its missing colour layer with black.
        # glTF multiplies this into every material on the shared mesh, including
        # the door paint, glass and stitching. White preserves each authored PBR colour.
        if any("Leather" in ob.data.color_attributes for ob in pieces):
            for ob in pieces:
                if "Leather" not in ob.data.color_attributes:
                    neutral = ob.data.color_attributes.new(
                        name="Leather", type="BYTE_COLOR", domain="POINT"
                    )
                    for point in neutral.data:
                        point.color = (1, 1, 1, 1)
        select(pieces)
        if len(pieces) > 1:
            bpy.ops.object.join()
        piece = bpy.context.object
        piece.name = pivot.name + "_surfaces"
        piece["component_id"] = piece.name
    export(root, "sr1")


def fixture():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    def material(name, rgba):
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = (*rgba, 1)
        mat.use_nodes = True
        mat.node_tree.nodes.get("Principled BSDF").inputs[
            "Base Color"
        ].default_value = (*rgba, 1)
        return mat

    amber = material("enamel", (0.63, 0.21, 0.025))
    rubber = material("compound", (0.021, 0.025, 0.03))
    canopy = material("visor", (0.025, 0.05, 0.065))
    root = bpy.data.objects.new("carrier", None)
    bpy.context.collection.objects.link(root)
    root["component_id"] = root.name

    def attach(name, mat):
        ob = bpy.context.object
        ob.name = name
        ob.parent = root
        ob["component_id"] = name
        ob.data.materials.append(mat)
        return ob

    for name, loc, dims, mat in [
        ("hull", (0, 0, 0.40), (1.04, 1.8, 0.42), amber),
        ("capsule", (0, 0.08, 0.94), (0.86, 1.15, 0.8), canopy),
        ("cargo_lid", (0, 0.08, 0.70), (0.92, 1.2, 0.25), amber),
    ]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
        ob = attach(name, mat)
        ob.dimensions = dims
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bevel = ob.modifiers.new("Rounded corners", "BEVEL")
        bevel.width, bevel.segments = 0.11, 4
        bpy.ops.object.modifier_apply(modifier=bevel.name)
        ob.modifiers.new("Face normals", "WEIGHTED_NORMAL")
        bpy.ops.object.convert(target="MESH")
    for i, (x, y) in enumerate(
        [(-0.51, -0.59), (0.51, -0.59), (-0.51, 0.59), (0.51, 0.59)]
    ):
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=24,
            radius=0.24,
            depth=0.16,
            rotation=(0, math.pi / 2, 0),
            location=(x, y, 0.24),
        )
        attach(f"roller_{i}", rubber)
    export(root, "carrier")


if not bpy.app.background or bpy.app.version != (5, 1, 1):
    raise RuntimeError("Use background Blender 5.1.1")
STAGE.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument(
    "--sr1-source",
    type=Path,
    default=ROOT / "assets/source/sr1/1.6.0/averenne_sr1.blend",
)
args = parser.parse_args(
    sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
)
sr1(args.sr1_source)
fixture()
