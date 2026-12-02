"""Evaluate the native prototype at rest and at its two mechanical interfaces."""

import hashlib
import math
import re
import bpy
import numpy as np
from mathutils import Vector


def inspect_vehicle(scene, root):
    graph = bpy.context.evaluated_depsgraph_get()
    records = []
    lower = np.full(3, np.inf)
    upper = -lower
    shell_min = lower.copy()
    shell_max = upper.copy()
    materials = set()
    for obj in sorted([root, *root.children_recursive], key=lambda o: o.name):
        assert obj["component_id"] == obj.name and re.fullmatch(
            r"[a-z][a-z_0-9]*", obj.name
        ), obj.name
        assert obj.matrix_world.to_3x3().determinant() > 0, obj.name
        entry = {
            "id": obj.name,
            "parent": obj.parent.name if obj.parent else None,
            "matrix": [round(x, 6) for row in obj.matrix_world for x in row],
        }
        if obj.type != "EMPTY":
            ev = obj.evaluated_get(graph)
            data = ev.to_mesh()
            try:
                assert data.vertices and data.polygons and len(data.materials), obj.name
                assert all(
                    mat and mat.name.startswith("mat_") for mat in data.materials
                ), obj.name
                ids = [mat.name for mat in data.materials]
                materials.update(ids)
                positions = np.empty(len(data.vertices) * 3, dtype=np.float32)
                data.vertices.foreach_get("co", positions)
                positions = positions.reshape(-1, 3)
                matrix = np.array(ev.matrix_world)
                world = positions @ matrix[:3, :3].T + matrix[:3, 3]
                assert np.isfinite(world).all(), obj.name
                lo, hi = world.min(axis=0), world.max(axis=0)
                lower, upper = np.minimum(lower, lo), np.maximum(upper, hi)
                if not obj.name.startswith("mirror_"):
                    shell_min, shell_max = (
                        np.minimum(shell_min, lo),
                        np.maximum(shell_max, hi),
                    )
                data.calc_loop_triangles()
                triangles = np.empty(3 * len(data.loop_triangles), dtype=np.int32)
                data.loop_triangles.foreach_get("vertices", triangles)
                slots = np.empty(len(data.polygons), dtype=np.int32)
                data.polygons.foreach_get("material_index", slots)
                digest = hashlib.sha256()
                for array in (
                    np.round(world, 6).astype("<f4"),
                    triangles.astype("<i4"),
                    slots.astype("<i4"),
                ):
                    digest.update(array.tobytes())
                entry.update(
                    materials=ids,
                    triangles=len(data.loop_triangles),
                    geometry=digest.hexdigest(),
                )
                if obj.name.startswith("tyre_"):
                    assert abs(lo[2]) < 0.0001
                    assert (
                        abs((lo[2] + hi[2]) / 2 - obj.parent.parent.location.z) < 0.0001
                    )
            finally:
                ev.to_mesh_clear()
        records.append(entry)

    doors = {}
    for side, sign in (("left", 1), ("right", -1)):
        pivot = bpy.data.objects["door_" + side]
        child = bpy.data.objects["door_skin_" + side]
        rest = child.matrix_world.copy()
        rear = max(child.data.vertices, key=lambda v: v.co.y).co
        before = rest @ rear
        scene.frame_set(48)
        after = child.matrix_world @ rear
        assert sign * (after.x - before.x) > 0.8
        assert (pivot.matrix_world.translation - rest.translation).length < 0.00001
        assert (
            abs(math.degrees(pivot.rotation_euler.z) - pivot["open_angle_deg"]) < 0.001
        )
        scene.frame_set(1)
        assert ((child.matrix_world @ rear) - before).length < 0.00001
        doors[side] = round(sign * (after.x - before.x), 4)

    for corner in ("lf", "rf", "lr", "rr"):
        socket = bpy.data.objects["wheel_socket_" + corner]
        caliper = bpy.data.objects["caliper_" + corner]
        tyre = bpy.data.objects["tyre_" + corner]
        rest = tyre.matrix_world.translation.copy()
        fixed = caliper.matrix_world.copy()
        socket.location.x += 0.25
        bpy.context.view_layer.update()
        assert (
            (tyre.matrix_world.translation - rest) - Vector((0.25, 0, 0))
        ).length < 0.00001
        assert caliper.matrix_world == fixed
        socket.location.x -= 0.25
        bpy.context.view_layer.update()
        assert (tyre.matrix_world.translation - rest).length < 0.00001

    assert (
        abs(
            bpy.data.objects["wheel_socket_lf"].location.y
            - bpy.data.objects["wheel_socket_lr"].location.y
            + 2.7
        )
        < 1e-5
    )
    return {
        "blender": bpy.app.version_string,
        "components": len(records),
        "triangles": sum(r.get("triangles", 0) for r in records),
        "materials": sorted(materials),
        "bounds_m": [lower.round(5).tolist(), upper.round(5).tolist()],
        "dimensions_excluding_mirrors_m": (shell_max - shell_min).round(5).tolist(),
        "door_trailing_edge_outward_travel_m": doors,
        "socket_translation_test_m": 0.25,
        "objects": records,
    }
