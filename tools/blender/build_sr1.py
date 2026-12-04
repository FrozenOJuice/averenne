"""Build a clean native SR1 prototype, optionally rendering specified review views."""

import argparse
import math
from pathlib import Path
import sys
from types import SimpleNamespace
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE / "sr1"))
from body import (
    AXLES,
    build_canopy,
    build_ends,
    build_shell,
    lamps_and_valance,
    flank,
    upper,
    width,
)
from geometry import group, material, mesh, tube, series
from wheels import build_corner
import cabin
import configuration
import mechanics
from studio import VIEWS, setup, render_studies
from validation import inspect_vehicle
import json


def finishes():
    m = SimpleNamespace(
        paint=material("body_paint", (0.009, 0.072, 0.039), 0.61, 0.22, 0.78),
        glass=material("glass", (0.63, 0.72, 0.73), 0, 0.085, 0.05),
        backglass=material("engine_glass", (0.013, 0.022, 0.026), 0.04, 0.19, 0.08),
        dash=material("dash_trim", (0.0194, 0.0252, 0.0307), 0.015, 0.89),
        display=material("instrument_glass", (0.006, 0.010, 0.012), 0.09, 0.30),
        lum=material("dial_print", (0.77, 0.81, 0.74), 0.04, 0.44, 0, 0.60),
        felt=material("floor_felt", (0.009, 0.010, 0.012), 0, 0.93),
        rim_hide=material("wheel_hide", (0.024, 0.022, 0.020), 0.025, 0.51),
        interior=material("seat_upholstery", (0.418, 0.138, 0.0545), 0.02, 0.52),
        seat_seam=material("stitch", (0.19, 0.159, 0.097), 0.10, 0.46),
        projector=material("optic_projector", (0.085, 0.126, 0.150), 0.54, 0.17, 0.25),
        lens=material("lamp_lens", (0.007, 0.013, 0.017), 0.52, 0.15, 0.64),
        white=material("lamp_emitter", (0.79, 0.915, 1), 0.14, 0.20, 0.2, 2.8),
        red=material("tail_emitter", (0.67, 0.007, 0.012), 0.16, 0.19, 0.4, 2.1),
        carbon=material("carbon_satin", (0.015, 0.019, 0.020), 0.12, 0.43, 0.08),
        duct=material("intake_graphite", (0.010, 0.013, 0.015), 0.22, 0.38),
        tunnel=material("diffuser_composite", (0.007, 0.010, 0.012), 0.035, 0.69),
        grille=material("grille_fins", (0.046, 0.054, 0.055), 0.58, 0.34),
        seal=material("seal", (0.009, 0.011, 0.013), 0.02, 0.46),
        wheel=material("wheel_finish", (0.137, 0.146, 0.143), 0.84, 0.24, 0.2),
        alloy=material("trim_metal", (0.46, 0.457, 0.411), 0.87, 0.24, 0.1),
        rubber=material("tyre", (0.017, 0.018, 0.019), 0, 0.68),
        rotor=material("rotor", (0.22, 0.212, 0.19), 0.75, 0.31),
        caliper=material("brake_caliper", (0.32, 0.215, 0.097), 0.68, 0.28),
    )

    paint = next(n for n in m.paint.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    paint.inputs["Coat Roughness"].default_value = 0.085
    composite = next(n for n in m.tunnel.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    composite.inputs["IOR"].default_value = 1.32
    composite.inputs["Specular IOR Level"].default_value = 0.17
    # Thin smoked laminate. Transparent transmission preserves cockpit cues
    # under the softboxes without the refraction of a solid block of glass.
    tree = m.glass.node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (0.024, 0.041, 0.045, 1)
    shader.inputs["Metallic"].default_value = 0.0
    shader.inputs["IOR"].default_value = 1.46
    shader.inputs["Coat Weight"].default_value = 0.0
    transparent = tree.nodes.new("ShaderNodeBsdfTransparent")
    transparent.inputs[0].default_value = (0.71, 0.76, 0.76, 1)
    fresnel = tree.nodes.new("ShaderNodeLayerWeight")
    blend = tree.nodes.new("ShaderNodeMath")
    blend.operation = "MULTIPLY_ADD"
    tree.links.new(fresnel.outputs["Fresnel"], blend.inputs[0])
    blend.inputs[1].default_value = 0.44
    blend.inputs[2].default_value = 0.16
    mixer = tree.nodes.new("ShaderNodeMixShader")
    tree.links.new(blend.outputs[0], mixer.inputs[0])
    tree.links.new(transparent.outputs[0], mixer.inputs[1])
    tree.links.new(shader.outputs[0], mixer.inputs[2])
    tree.links.new(
        mixer.outputs[0],
        next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"],
    )
    m.glass.diffuse_color = (0.029, 0.054, 0.054, 1)
    return m


def mirrors_and_handles(asm, m):
    for s, key in ((1, "left"), (-1, "right")):
        parent = asm["door_" + key]

        mount_z = upper(-0.661, 0.777 / width(-0.661))[2] - 0.004

        def pt(t):
            return (
                s * (0.777 + 0.209 * t),
                -0.661 - 0.025 * t,
                mount_z + (0.787 - mount_z) * t,
            )

        tube(
            "mirror_stem_" + key,
            [[pt(t) for t in series(0, 1, 9)]],
            0.013,
            m.carbon,
            parent,
        )
        # Elliptic sections taper to the leading edge, then terminate in a mirror face.
        verts = []
        rings = [
            (-0.84, 0.006, 0.008),
            (-0.817, 0.042, 0.016),
            (-0.750, 0.081, 0.031),
            (-0.653, 0.097, 0.035),
            (-0.604, 0.086, 0.031),
        ]
        for y, rx, rz in rings:
            for a in series(0, 2 * math.pi, 40)[:-1]:
                verts.append(
                    (s * (0.991 + rx * math.cos(a)), y, 0.814 + rz * math.sin(a))
                )
        faces = [
            (
                i * 40 + j,
                i * 40 + (j + 1) % 40,
                (i + 1) * 40 + (j + 1) % 40,
                (i + 1) * 40 + j,
            )
            for i in range(len(rings) - 1)
            for j in range(40)
        ]
        faces += [tuple(range(39, -1, -1)), tuple(range(160, 200))]
        if s > 0:
            faces = [face[::-1] for face in faces]
        ob = mesh("mirror_housing_" + key, verts, faces, m.paint, parent)
        ob.data.materials.append(m.glass)
        ob.data.materials.append(m.carbon)
        for poly in ob.data.polygons[:-2]:
            if math.sin(2 * math.pi * ((poly.index % 40) + 0.5) / 40) < -0.32:
                poly.material_index = 2
        ob.data.polygons[-1].material_index = 1
        path = [
            Vector(flank(y, 0.21, s)) + Vector((s * 0.002, 0, 0))
            for y in series(0.184, 0.294, 16)
        ]
        tube("door_release_" + key, [path], 0.005, m.carbon, parent)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=ROOT / "assets/generated/sr1")
    parser.add_argument("--views", nargs="*", choices=VIEWS, default=[])
    parser.add_argument("--draft", action="store_true")
    parser.add_argument(
        "--metal",
        action="store_true",
        help="Use a local Cycles Metal GPU for review renders",
    )
    parser.add_argument(
        "--sweep",
        action="store_true",
        help="Render the moving reflection-strip sequence",
    )
    args = parser.parse_args(
        sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    )
    if not bpy.app.background or bpy.app.version != (5, 1, 1):
        raise RuntimeError("Run in a fresh background Blender 5.1.1 process")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    root = group("sr1")
    asm = {
        key: group(key, root)
        for key in ("body", "chassis", "wheels", "brakes", "aero", "cockpit")
    }
    m = finishes()
    build_shell(asm, m)
    build_canopy(asm, m)
    build_ends(asm, m)
    lamps_and_valance(asm, m)
    cabin.build(asm, m)
    mirrors_and_handles(asm, m)
    for s in (1, -1):
        for y in AXLES:
            build_corner(asm, m, s, y, y > 0)
    from seats import grade_inserts

    grade_inserts(root, m.interior)
    configuration.prepare()
    mechanics.prepare(root)
    for obj in root.children_recursive:
        obj.name = obj.name.replace(".", "_")
        obj["component_id"] = obj.name
    setup(scene)
    args.output.mkdir(parents=True, exist_ok=True)
    scene.frame_end = 48
    for side in ("left", "right"):
        door = asm["door_" + side]
        door.keyframe_insert(data_path="rotation_euler", index=2, frame=1)
        door.rotation_euler.z = math.radians(door["open_angle_deg"])
        door.keyframe_insert(data_path="rotation_euler", index=2, frame=48)
        door.animation_data.action.name = door.name + "_open"
    scene.frame_set(1)
    result = inspect_vehicle(scene, root)
    (args.output / "inventory.json").write_text(json.dumps(result, indent=2) + "\n")
    for name in (
        "seat_club",
        "wing_circuit",
        "spoiler_lip",
        "splitter_blades",
        "diffuser_strakes",
        "blade_lf",
        "blade_rf",
        "blade_lr",
        "blade_rr",
    ):
        for obj in bpy.data.objects[name].children_recursive:
            obj.hide_set(True)
            obj.hide_render = True
    bpy.context.preferences.filepaths.save_version = 0
    scene.render.filepath = "//front_three_quarter.jpg"
    bpy.context.view_layer.objects.active = root
    root.select_set(True)
    bpy.ops.wm.save_as_mainfile(
        filepath=str(args.output / "averenne_sr1.blend"), compress=True
    )
    if args.metal:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        devices = prefs.get_devices_for_type("METAL")
        if not any(d.type == "METAL" for d in devices):
            raise RuntimeError("No Metal render device available")
        for device in devices:
            device.use = device.type == "METAL"
        scene.cycles.device = "GPU"
    render_studies(scene, m, args.views, args.output, args.draft, args.sweep)


if __name__ == "__main__":
    main()
