"""Surface and assembly tools. Dimensions and input coordinates are in metres."""

import bpy
from mathutils import Vector


def series(a, b, count):
    return [a + (b - a) * i / count for i in range(count + 1)]


def mix(a, b, t):
    return a + (b - a) * t


def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def profile(table, x):
    """Slope-limited cubic interpolation, with horizontal tangents at extrema."""
    if x <= table[0][0]:
        return table[0][1]
    for i, ((a, va), (b, vb)) in enumerate(zip(table, table[1:])):
        if x <= b:
            slope = (vb - va) / (b - a)

            def tangent(index):
                if index in (0, len(table) - 1):
                    return slope
                l, m, r = table[index - 1 : index + 2]
                u, v = (m[1] - l[1]) / (m[0] - l[0]), (r[1] - m[1]) / (r[0] - m[0])
                return 2 * u * v / (u + v) if u * v > 0 else 0

            t = (x - a) / (b - a)
            return mix(va, vb, t * t * (3 - 2 * t)) + (b - a) * t * (1 - t) * (
                (1 - t) * tangent(i) - t * tangent(i + 1)
            )
    return table[-1][1]


def material(name, color, metal=0, rough=0.35, coat=0, glow=0):
    m = bpy.data.materials.new("mat_" + name)
    m.diffuse_color = (*color, 1)
    m.metallic, m.roughness = metal, rough
    m.use_nodes = True
    bs = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    for key, val in {
        "Base Color": (*color, 1),
        "Metallic": metal,
        "Roughness": rough,
        "Coat Weight": coat,
        "Coat Roughness": 0.14,
        "Emission Color": (*color, 1),
        "Emission Strength": glow,
    }.items():
        bs.inputs[key].default_value = val
    return m


def attach(obj, parent):
    bpy.context.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    obj["component_id"] = obj.name
    return obj


def group(name, parent=None, location=(0, 0, 0)):
    obj = attach(bpy.data.objects.new(name, None), parent)
    obj.location = location
    obj.empty_display_size = 0.065
    return obj


def origin(parent):
    position = Vector((0, 0, 0))
    while parent:
        position += parent.location
        parent = parent.parent
    return position


def mesh(name, verts, faces, mat, parent, *, bevel=0, smooth_faces=True):
    data = bpy.data.meshes.new("mesh_" + name)
    offset = origin(parent)
    data.from_pydata([Vector(p) - offset for p in verts], [], faces)
    data.materials.append(mat)
    data.update()
    obj = attach(bpy.data.objects.new(name, data), parent)
    for f in data.polygons:
        f.use_smooth = smooth_faces
    if bevel:
        mod = obj.modifiers.new("Machined edge", "BEVEL")
        mod.width, mod.segments = bevel, 3
        obj.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    return obj


def patch(name, points, u, v, mat, parent, normal, thickness=0):
    verts = [points(a, b) for a in u for b in v]
    n = len(v)
    faces = [
        (i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1)
        for i in range(len(u) - 1)
        for j in range(n - 1)
    ]
    i = (len(u) // 2 - 1) * n + (n - 1) // 2
    if (Vector(verts[i + n]) - Vector(verts[i])).cross(
        Vector(verts[i + 1]) - Vector(verts[i])
    ).dot(Vector(normal)) < 0:
        faces = [f[::-1] for f in faces]
    obj = mesh(name, verts, faces, mat, parent)
    if thickness:
        mod = obj.modifiers.new("Return edge", "SOLIDIFY")
        mod.thickness = thickness
    return obj


def tube(name, lines, radius, mat, parent, resolution=3):
    data = bpy.data.curves.new("path_" + name, "CURVE")
    data.dimensions, data.bevel_depth, data.bevel_resolution = "3D", radius, resolution
    data.use_fill_caps = True
    off = origin(parent)
    for pts in lines:
        spline = data.splines.new("POLY")
        spline.points.add(len(pts) - 1)
        for p, co in zip(spline.points, pts):
            p.co = (*(Vector(co) - off), 1)
    data.materials.append(mat)
    return attach(bpy.data.objects.new(name, data), parent)


def solid(name, face, delta, mat, parent, bevel=0):
    n = len(face)
    verts = face + [Vector(p) + Vector(delta) for p in face]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    obj = mesh(name, verts, faces, mat, parent, bevel=bevel, smooth_faces=False)
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def loft(name, rings, mat, parent, smooth_faces=True):
    """Close a series of cross sections and orient their faces outwards."""
    import bmesh

    count = len(rings[0])
    vertices = [p for ring in rings for p in ring]
    faces = [
        (
            i * count + j,
            i * count + (j + 1) % count,
            (i + 1) * count + (j + 1) % count,
            (i + 1) * count + j,
        )
        for i in range(len(rings) - 1)
        for j in range(count)
    ]
    faces.extend(
        [
            tuple(reversed(range(count))),
            tuple(range(len(vertices) - count, len(vertices))),
        ]
    )
    obj = mesh(name, vertices, faces, mat, parent, smooth_faces=smooth_faces)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    for face in obj.data.polygons[-2:]:
        face.use_smooth = False
    return obj


def turned(name, a, b, stations, mat, parent, segments=16):
    """A turned profile between two centres. Stations are (fraction, radius)."""
    from math import cos, sin, tau

    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    u = axis.cross(
        Vector((0, 0, 1)) if abs(axis.z) < 0.9 else Vector((0, 1, 0))
    ).normalized()
    v = axis.cross(u)
    circle = [
        u * cos(tau * j / segments) + v * sin(tau * j / segments)
        for j in range(segments)
    ]
    return loft(
        name, [[a.lerp(b, t) + r * d for d in circle] for t, r in stations], mat, parent
    )
