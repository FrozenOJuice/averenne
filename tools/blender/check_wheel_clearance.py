"""Compare both installed wheel designs and their brakes to the evaluated SR1 body."""

import argparse
import json
import sys
from math import ceil, degrees, sin
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

parser = argparse.ArgumentParser()
parser.add_argument("definition", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("--baseline", action="store_true")
parser.add_argument(
    "--decoded", type=Path, help="Test a decoded shipping tier after batching."
)
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
contract = json.loads(args.definition.read_text())
if args.decoded:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(args.decoded.resolve()))
    bpy.context.scene.frame_set(0)
stage = bpy.context.evaluated_depsgraph_get()
root = bpy.data.objects["sr1"]
# Include hidden alternative geometry, with evaluated bevels and solid returns.
for obj in root.children_recursive:
    obj.hide_set(False)
bpy.context.view_layer.update()


def geometry(obj):
    evaluated = obj.evaluated_get(stage)
    data = evaluated.to_mesh()
    try:
        vertices = [evaluated.matrix_world @ v.co for v in data.vertices]
        faces = [tuple(p.vertices) for p in data.polygons]
        return vertices, faces
    finally:
        evaluated.to_mesh_clear()


def boxes_overlap(a, b):
    return all(min(a[1][i], b[1][i]) >= max(a[0][i], b[0][i]) for i in range(3))


def bounds(points):
    return tuple(tuple(f(p[i] for p in points) for i in range(3)) for f in (min, max))


def island_points(vertices, faces):
    # Surface overlap alone misses small disconnected objects wholly inside a wheel.
    parents = list(range(len(vertices)))

    def find(i):
        while i != parents[i]:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i

    for face in faces:
        base = find(face[0])
        for i in face[1:]:
            parents[find(i)] = base
    return [vertices[i] for i in {find(f[0]) for f in faces}]


report = {}
for key in ("lf", "rf", "lr", "rr"):
    socket = bpy.data.objects["wheel_socket_" + key]
    pivot = socket.matrix_world.translation
    brake = bpy.data.objects["brake_" + key]
    moving = [
        o
        for parent in (socket, brake)
        for o in parent.children_recursive
        if o.type in {"MESH", "CURVE"}
    ]
    # A closed convex envelope also rejects bodywork passing through the rim opening.
    # Hull each member first to keep the final hull operation inexpensive.
    points = []
    for obj in moving:
        vertices, _ = geometry(obj)
        bm = bmesh.new()
        for vert in vertices:
            bm.verts.new(vert - pivot)
        hull = bmesh.ops.convex_hull(bm, input=list(bm.verts))
        points.extend(
            v.co.copy() for v in hull["geom"] if isinstance(v, bmesh.types.BMVert)
        )
        bm.free()
    bm = bmesh.new()
    for pt in points:
        bm.verts.new(pt)
    hull = bmesh.ops.convex_hull(bm, input=list(bm.verts))
    faces = [f for f in hull["geom"] if isinstance(f, bmesh.types.BMFace)]
    verts = list({v for f in faces for v in f.verts})
    index = {v: i for i, v in enumerate(verts)}
    polygons = [tuple(index[v] for v in f.verts) for f in faces]
    hull_vertices = [v.co.copy() for v in verts]
    bm.normal_update()
    inradius = min(f.normal.dot(f.verts[0].co) for f in faces)
    assert inradius > 0.09
    bm.free()
    assert polygons and max(v.length for v in hull_vertices) > 0.34
    # Rotor/hat and hub/fastener mounting faces are intentional joints. Check
    # the free-running barrel and both sets of spokes against every brake part.
    brake_contacts = []
    checks = {}
    for obj in moving:
        vertices, faces = geometry(obj)
        checks[obj.name] = BVHTree.FromPolygons(vertices, faces)
    for part in brake.children_recursive if not args.decoded else []:
        if part.name not in checks:
            continue
        for member in socket.children_recursive:
            if member.name in checks and member.name.startswith(
                ("fork_", "turbine_", "rim_barrel", "tyre_")
            ):
                if checks[part.name].overlap(checks[member.name]):
                    brake_contacts.append((member.name, part.name))
    fixed = []
    sector = (pivot - Vector((0.5, 0.5, 0.5)), pivot + Vector((0.5, 0.5, 0.5)))
    for parent_name in ("body", "aero", "chassis", "cockpit"):
        for obj in bpy.data.objects[parent_name].children_recursive:
            if obj.type not in {"MESH", "CURVE"}:
                continue
            box = bounds([obj.matrix_world @ Vector(v) for v in obj.bound_box])
            if boxes_overlap(sector, box):
                vertices, faces = geometry(obj)
                if faces:
                    fixed.append(
                        (
                            obj.name,
                            box,
                            BVHTree.FromPolygons(vertices, faces),
                            island_points(vertices, faces),
                        )
                    )
    turns = contract["guide"]["actions"]
    ranges = [
        abs(b["amount"])
        for b in turns
        if b["kind"] == "turn" and socket.name in b["parts"]
    ]
    limit = max(ranges, default=0)
    assert bool(limit) == key.endswith("f")
    steps = ceil(degrees(limit) * 2)
    angles = [limit * n / steps for n in range(-steps, steps + 1)] if steps else [0]
    hits = {}
    # Every surface point between samples travels at most this chord to its
    # nearest sample. Scale the convex hull so every face moves outward by at
    # least that distance, plus 1 mm for quantization and measurement tolerance.
    radius = max(v.length for v in hull_vertices)
    padding = 0.001 + (2 * radius * sin(limit / (4 * steps)) if steps else 0)
    scale = 1 + padding / inradius
    for angle in angles:
        rot = Matrix.Rotation(angle, 3, "Z")
        vertices = [pivot + rot @ (scale * v) for v in hull_vertices]
        box = bounds(vertices)
        wheel = BVHTree.FromPolygons(vertices, polygons)
        for name, fixed_box, tree, seeds in fixed:
            if not boxes_overlap(box, fixed_box):
                continue
            hit = bool(wheel.overlap(tree))
            for point in seeds:
                if hit:
                    break
                if boxes_overlap(box, (point, point)):
                    nearest, normal, _, _ = wheel.find_nearest(point)
                    hit = (point - nearest).dot(normal) <= 0
            if hit:
                hits.setdefault(name, []).append(round(degrees(angle), 2))
    report[key] = dict(
        moving_meshes=len(moving),
        checked_obstacles=len(fixed),
        brake_contacts=None if args.decoded else brake_contacts,
        hull_padding_mm=round(1000 * padding, 3),
        samples=len(angles),
        lock_degrees=round(degrees(limit), 3),
        contacts=hits,
    )
args.output.write_text(json.dumps(report, indent=2) + "\n")
print({corner: list(data["contacts"]) for corner, data in report.items()})

if not args.baseline and any(
    r["contacts"] or r["brake_contacts"] for r in report.values()
):
    raise ValueError(f"Wheel packaging collision. See {args.output}")
