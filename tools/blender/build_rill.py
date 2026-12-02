"""Author the Rill single-seat club racer in metres and stage its semantic GLB."""

import bpy
import json
import math
import argparse
import sys
from mathutils import Vector
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument("--revision", choices=["1.0.0", "1.0.1"], default="1.0.1")
parser.add_argument(
    "--output-root", type=Path, default=ROOT, help="Separate root for a clean replay"
)
args = parser.parse_args(
    sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
)
revision = args.revision
ROOT = args.output_root.resolve()
stage = ROOT / "assets/generated/runtime"
stage.mkdir(parents=True, exist_ok=True)
if bpy.app.version != (5, 1, 1) or not bpy.app.background:
    raise RuntimeError("Use background Blender 5.1.1")
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, rgb, metal=0, rough=0.4):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    node = mat.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value = (*rgb, 1)
    node.inputs["Metallic"].default_value = metal
    node.inputs["Roughness"].default_value = rough
    return mat


paint = material("lacquer", (0.48, 0.106, 0.032), 0.58, 0.24)
hide = material("saddle", (0.085, 0.039, 0.019), 0, 0.59)
rubber = material("slick", (0.016, 0.018, 0.018), 0, 0.78)
alloy = material("brushed_alloy", (0.43, 0.45, 0.44), 0.83, 0.27)
coal = material("graphite", (0.029, 0.037, 0.039), 0.66, 0.33)
ivory = material("number_roundel", (0.86, 0.78, 0.61), 0.23, 0.31)


def group(name, parent=None, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = location
    obj["component_id"] = name
    return obj


def part(obj, parent, mat):
    obj.parent = parent
    obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def pod(parent, mat, loc, scale):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, location=loc)
    obj = bpy.context.object
    obj.scale = scale
    return part(obj, parent, mat)


def rod(parent, mat, a, b, radius):
    direction = Vector(b) - Vector(a)
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=24,
        radius=radius,
        depth=direction.length,
        location=(Vector(a) + Vector(b)) / 2,
    )
    obj = bpy.context.object
    obj.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()
    return part(obj, parent, mat)


def shell(parent, mat, rows, center=0):
    vertices, faces = [], []
    for y, width, bottom, top in rows:
        for i in range(48):
            a = i * math.tau / 48
            x, z = math.cos(a), math.sin(a)
            vertices.append(
                (
                    center + width * math.copysign(abs(x) ** 0.76, x),
                    y,
                    (bottom + top) / 2
                    + (top - bottom) / 2 * math.copysign(abs(z) ** 0.82, z),
                )
            )
    for row in range(len(rows) - 1):
        for j in range(48):
            a, b = row * 48 + j, row * 48 + (j + 1) % 48
            faces.append((a, a + 48, b + 48, b))
    faces += [
        tuple(range(48)),
        tuple(reversed(range(len(vertices) - 48, len(vertices)))),
    ]
    mesh = bpy.data.meshes.new("section_loft")
    mesh.from_pydata(vertices, [], faces)
    obj = bpy.data.objects.new("shell", mesh)
    bpy.context.collection.objects.link(obj)
    return part(obj, parent, mat)


root = group("rill")
tub = group("keel", root)
nose = group("bonnet", root)
tail = group("tailcone", root)
seat = group("bucket", tub)
hoop = group("safety_arch", tub)
axles = group("wishbones", root)
socket = group("nose_mount", root)
lip, foil = group("skid", socket), group("foil", socket)
shell(
    tub,
    coal,
    [
        (-1.55, 0.12, 0.11, 0.20),
        (-0.45, 0.39, 0.10, 0.27),
        (0.65, 0.43, 0.10, 0.27),
        (1.52, 0.26, 0.14, 0.36),
    ],
)
shell(
    nose,
    paint,
    [
        (-1.89, 0.065, 0.235, 0.29),
        (-1.80, 0.18, 0.21, 0.32),
        (-1.58, 0.232, 0.21, 0.40),
        (-1.14, 0.264, 0.22, 0.48),
        (-0.64, 0.34, 0.23, 0.59),
        (-0.30, 0.41, 0.23, 0.64),
        (-0.17, 0.39, 0.26, 0.63),
    ],
)
shell(
    tail,
    paint,
    [
        (0.62, 0.415, 0.20, 0.64),
        (0.77, 0.416, 0.17, 0.72),
        (1.05, 0.396, 0.19, 0.71),
        (1.38, 0.33, 0.24, 0.60),
        (1.64, 0.24, 0.30, 0.49),
        (1.79, 0.065, 0.35, 0.43),
    ],
)
for sign in [-1, 1]:
    shell(
        tub,
        paint,
        [
            (-0.57, 0.04, 0.22, 0.33),
            (-0.2, 0.092, 0.17, 0.51),
            (0.24, 0.11, 0.16, 0.49),
            (0.63, 0.095, 0.17, 0.61),
            (0.92, 0.045, 0.23, 0.58),
        ],
        sign * 0.367,
    )
    pod(tub, coal, (sign * 0.389, -0.21, 0.354), (0.064, 0.091, 0.081))
    pod(tail, coal, (sign * 0.19, 1.22, 0.635), (0.064, 0.25, 0.033))
    rod(hoop, alloy, (sign * 0.25, 0.66, 0.45), (sign * 0.18, 0.73, 0.99), 0.033)
    rod(hoop, coal, (sign * 0.17, 0.73, 0.94), (sign * 0.28, 1.22, 0.52), 0.026)
rod(hoop, alloy, (-0.18, 0.73, 0.99), (0.18, 0.73, 0.99), 0.033)
pod(nose, ivory, (0, -0.93, 0.502), (0.127, 0.255, 0.035)).rotation_euler.x = 0.22
pod(seat, hide, (0, 0.25, 0.31), (0.244, 0.30, 0.083))
pod(seat, hide, (0, 0.48, 0.477), (0.236, 0.073, 0.238)).rotation_euler.x = -0.20
pod(seat, coal, (0, 0.55, 0.714), (0.13, 0.084, 0.111))
pod(tub, coal, (0, -0.16, 0.56), (0.286, 0.098, 0.085))
bpy.ops.mesh.primitive_torus_add(
    major_radius=0.123,
    minor_radius=0.016,
    location=(0, 0.018, 0.539),
    rotation=(1.18, 0, 0),
)
part(bpy.context.object, tub, coal)
rod(tub, alloy, (-0.108, 0.02, 0.544), (0.108, 0.02, 0.544), 0.013)
pod(lip, coal, (0, -1.74, 0.175), (0.34, 0.132, 0.035))
pod(foil, ivory, (0, -1.73, 0.156), (0.71, 0.16, 0.029))
for s in [-1, 1]:
    pod(foil, coal, (s * 0.685, -1.73, 0.19), (0.02, 0.167, 0.077))
corners = []
for axle, y in [("bow", -1.09), ("stern", 1.12)]:
    for side, s in [("port", -1), ("starboard", 1)]:
        name = axle + "_" + side
        corners.append((name, s, y))
        hub = group(name, root, (s * 0.74, y, 0.313))
        for z in [0.205, 0.355]:
            for dy in [-0.23, 0.23]:
                rod(axles, coal, (s * 0.26, y + dy, z * 0.91), (s * 0.71, y, z), 0.018)
        for m, r, d, offset in [
            (rubber, 0.313, 0.154, 0),
            (alloy, 0.210, 0.158, 0),
            (coal, 0.183, 0.163, 0),
        ]:
            rod(hub, m, (-d / 2, 0, 0), (d / 2, 0, 0), r)
        # Rolled outer shoulder, hollow visual rim and separate five-spoke centre.
        for x, r, t, mat in [
            (s * 0.055, 0.258, 0.055, rubber),
            (s * 0.082, 0.199, 0.011, alloy),
        ]:
            bpy.ops.mesh.primitive_torus_add(
                major_segments=64,
                minor_segments=16,
                major_radius=r,
                minor_radius=t,
                location=(x, 0, 0),
                rotation=(0, math.pi / 2, 0),
            )
            part(bpy.context.object, hub, mat)
        for i in range(5):
            a = math.tau * i / 5
            rod(
                hub,
                alloy,
                (s * 0.098, 0.044 * math.cos(a), 0.044 * math.sin(a)),
                (s * 0.082, 0.19 * math.cos(a + 0.16), 0.19 * math.sin(a + 0.16)),
                0.017,
            )
        rod(hub, alloy, (s * 0.081, 0, 0), (s * 0.108, 0, 0), 0.046)

if revision == "1.0.1":
    for sign in [-1, 1]:
        for y in [-1.09, 1.12]:
            start = Vector((sign * 0.31, y, 0.45))
            end = Vector((sign * 0.67, y, 0.25))
            rod(axles, alloy, start, end, 0.019)
            rod(axles, coal, start.lerp(end, 0.17), start.lerp(end, 0.67), 0.036)
        rod(tail, alloy, (sign * 0.19, 1.36, 0.36), (sign * 0.19, 1.68, 0.33), 0.048)
        rod(tail, coal, (sign * 0.19, 1.68, 0.33), (sign * 0.19, 1.683, 0.33), 0.037)
        pod(nose, coal, (sign * 0.158, -1.67, 0.302), (0.054, 0.127, 0.032))
        pod(nose, ivory, (sign * 0.164, -1.68, 0.327), (0.039, 0.083, 0.015))
    for k in range(6):
        pod(tail, coal, (0, 0.95 + 0.074 * k, 0.702 - 0.018 * k), (0.113, 0.019, 0.022))

# Bake primitives into parent space in a fixed order. Blender's bulk join and
# implicit quad triangulation can order equivalent faces differently across runs.
bpy.context.view_layer.update()
for parent in [o for o in bpy.context.scene.objects if o.type == "EMPTY"]:
    parts = sorted(
        (o for o in parent.children if o.type == "MESH"), key=lambda o: o.name
    )
    if not parts:
        continue
    points, triangles, slots = [], [], []
    for obj in parts:
        offset = len(points)
        points.extend(tuple(obj.matrix_basis @ v.co) for v in obj.data.vertices)
        mat = obj.data.materials[0]
        if mat not in slots:
            slots.append(mat)
        for face in obj.data.polygons:
            loop = list(face.vertices)
            first = loop.index(min(loop))
            loop = loop[first:] + loop[:first]
            for k in range(1, len(loop) - 1):
                triangles.append(
                    (
                        slots.index(mat),
                        offset + loop[0],
                        offset + loop[k],
                        offset + loop[k + 1],
                    )
                )
        bpy.data.objects.remove(obj, do_unlink=True)
    triangles.sort()
    mesh = bpy.data.meshes.new("mesh_" + parent.name)
    mesh.from_pydata(points, [], [tri[1:] for tri in triangles])
    for mat in slots:
        mesh.materials.append(mat)
    for poly, tri in zip(mesh.polygons, triangles):
        poly.material_index = tri[0]
        poly.use_smooth = True
    obj = bpy.data.objects.new(parent.name + "_surface", mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj["component_id"] = obj.name

if revision == "1.0.1":
    # Production mesh labels and prepared IDs may change independently of saved IDs.
    nose.name = "Bonnet pressing"
    nose["component_id"] = "pressed_nose"
    seat.name = "Upholstered insert"
    seat["component_id"] = "pilot_insert"

bpy.context.view_layer.update()
coords = [
    o.matrix_world @ v.co
    for o in bpy.context.scene.objects
    if o.type == "MESH"
    for v in o.data.vertices
]
web = [(v.x, v.z, -v.y) for v in coords]
bounds = {
    key: [round(fn(v[i] for v in web), 5) for i in range(3)]
    for key, fn in [("min", min), ("max", max)]
}
(stage / "rill-bounds.json").write_text(json.dumps(bounds))
source = ROOT / "assets/source/rill" / revision / "rill.blend"
source.parent.mkdir(parents=True, exist_ok=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(source), compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(stage / "rill.glb"),
    export_extras=True,
    export_animations=False,
    export_texcoords=False,
)
