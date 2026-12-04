"""Measure the authored longitudinal panel rows and lighting normals in a native SR1 master."""
from collections import defaultdict
from itertools import combinations
import json
from math import degrees, isfinite
from pathlib import Path
import sys
import bpy

output = Path(sys.argv[sys.argv.index("--") + 1])
prefixes = ("nose_cap_", "bonnet_", "fender_crown_", "door_crown_", "quarter_crown_")
shared = defaultdict(dict)
reverse_edges = zero_faces = edge_count = 0
lowest_step = float("inf")
objects = []
angles = []
for obj in bpy.context.scene.objects:
    if obj.type != "MESH" or not obj.name.startswith(prefixes):
        continue
    mesh = obj.data
    # Each parametric quad grid was written row-major. Both windings give
    # the same sorted corners for the first quad.
    stride = sorted(mesh.polygons[0].vertices)[2]
    if stride < 2 or len(mesh.vertices) % stride:
        raise ValueError(f"Unexpected panel topology in {obj.name}")
    positions = [obj.matrix_world @ v.co for v in mesh.vertices]
    for i in range(len(positions) - stride):
        step = positions[i + stride].y - positions[i].y
        reverse_edges += step < -1e-6
        lowest_step = min(lowest_step, step)
        edge_count += 1
    zero_faces += sum(p.area < 1e-12 for p in mesh.polygons)
    normal_matrix = obj.matrix_world.to_3x3().inverted().transposed()
    for loop in mesh.loops:
        i = loop.vertex_index
        if i >= stride and i < len(positions) - stride and i % stride not in (0, stride - 1):
            continue
        normal = (normal_matrix @ mesh.corner_normals[loop.index].vector).normalized()
        if not all(isfinite(v) for v in normal) or normal.length < .99:
            raise ValueError(f"Invalid boundary normal in {obj.name}")
        key = tuple(round(v, 5) for v in positions[i])
        shared[key][obj.name] = normal
    objects.append(obj.name)
for normals in shared.values():
    for a, b in combinations(normals.values(), 2):
        angles.append(degrees(a.angle(b)))
angles.sort()
output.write_text(json.dumps(dict(
    panels=len(objects), longitudinal_edges=edge_count, reversed_edges=reverse_edges,
    minimum_forward_step_mm=round(lowest_step*1000, 4), collapsed_quads=zero_faces,
    matched_boundary_normals=len(angles),
    p95_boundary_angle_degrees=round(angles[int(.95*len(angles))], 4),
    maximum_boundary_angle_degrees=round(max(angles), 4),
), indent=2) + "\n")
