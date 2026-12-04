"""Measure physical cross-sections and render the authored quad flow of a native SR1."""

import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

out = Path(sys.argv[sys.argv.index("--") + 1])
out.mkdir(parents=True, exist_ok=True)
panels = [
    o
    for o in bpy.context.scene.objects
    if o.type == "MESH" and o.name.startswith(("nose_cap_", "bonnet_", "fender_crown_"))
]
trees = [
    BVHTree.FromPolygons(
        [p.matrix_world @ v.co for v in p.data.vertices],
        [tuple(f.vertices) for f in p.data.polygons],
    )
    for p in panels
]
sections = {}
for y in (-1.95, -1.75, -1.55, -1.35, -1.20):
    heights = []
    for i in range(101):
        x = max(0.00005, i / 100)
        hits = [tree.ray_cast((x, y, 2), (0, 0, -1))[0] for tree in trees]
        heights.append(
            round(max(p.z for p in hits if p is not None) * 1000, 3)
            if any(p is not None for p in hits)
            else None
        )
    sections[y] = dict(
        at_10mm_spacing=heights,
        crown_at_400mm=round(heights[0] - heights[40], 2),
        outer_peak_above_center_mm=round(max(h for h in heights if h) - heights[0], 2),
    )
(out / "sections.json").write_text(json.dumps(sections, indent=2) + "\n")

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 10
scene.cycles.use_denoising = True
if sys.platform == "darwin":
    pref = bpy.context.preferences.addons["cycles"].preferences
    pref.compute_device_type = "METAL"
    devices = pref.get_devices_for_type("METAL")
    if any(d.type == "METAL" for d in devices):
        for d in devices:
            d.use = d.type == "METAL"
        scene.cycles.device = "GPU"
scene.render.resolution_x, scene.render.resolution_y = 1184, 740
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "JPEG"
cam = scene.camera = bpy.data.objects["neutral_front"]
cam.location = (1.60, -4.07, 2.12)
cam.rotation_euler = (
    (Vector((0, -1.48, 0.62)) - cam.location).to_track_quat("-Z", "Y").to_euler()
)
cam.data.lens = 53
paint = panels[0].data.materials[0].node_tree.nodes.get("Principled BSDF")
paint.inputs["Base Color"].default_value = (0.38, 0.38, 0.38, 1)
paint.inputs["Metallic"].default_value = 0.12
paint.inputs["Roughness"].default_value = 0.33
scene.render.filepath = str((out / "hood.jpg").resolve())
bpy.ops.render.render(write_still=True)

ink = bpy.data.materials.new("Review grid")
ink.diffuse_color = (0.014, 0.022, 0.024, 1)
curves = bpy.data.curves.new("Section grid", "CURVE")
curves.dimensions = "3D"
curves.bevel_depth = 0.00066
curves.bevel_resolution = 1
curves.materials.append(ink)
wire = bpy.data.objects.new("Section grid", curves)
scene.collection.objects.link(wire)
for obj in panels:
    data = obj.data
    cols = sorted(data.polygons[0].vertices)[2]
    rows = len(data.vertices) // cols

    def line(indices):
        spline = curves.splines.new("POLY")
        spline.points.add(len(indices) - 1)
        for pt, index in zip(spline.points, indices):
            v = data.vertices[index]
            pt.co = (*(obj.matrix_world @ (v.co + 0.0011 * v.normal)), 1)

    for r in sorted(set(range(0, rows, 4)) | {rows - 1}):
        line([r * cols + c for c in range(cols)])
    for c in sorted(set(range(0, cols, 4)) | {cols - 1}):
        line([r * cols + c for r in range(rows)])
scene.render.filepath = str((out / "wire.jpg").resolve())
bpy.ops.render.render(write_still=True)
