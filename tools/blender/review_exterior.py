"""Render matched SR1 exterior views from the native file supplied on the command line."""

import sys
from pathlib import Path
import bpy
from mathutils import Vector

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
for name, eye, target, focal in [
    ("wheel", (2.62, -1.72, 0.64), (0.86, -1.35, 0.37), 55),
    ("front_fascia", (1.42, -4.40, 1.17), (0, -1.90, 0.42), 46),
    ("rear_diffuser", (1.08, 4.78, 0.88), (0, 1.98, 0.41), 48),
]:
    ob = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    scene.collection.objects.link(ob)
    ob.location = eye
    ob.rotation_euler = (
        (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()
    )
    ob.data.lens = focal
prefs = bpy.context.preferences.addons["cycles"].preferences
if sys.platform == "darwin":
    prefs.compute_device_type = "METAL"
    devices = prefs.get_devices_for_type("METAL")
    if any(d.type == "METAL" for d in devices):
        for d in devices:
            d.use = d.type == "METAL"
        scene.cycles.device = "GPU"
scene.render.resolution_x, scene.render.resolution_y = 1152, 720
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "JPEG"
scene.cycles.samples = 24
scene.cycles.use_denoising = True
for view in [
    "front_three_quarter",
    "rear_three_quarter",
    "side_profile",
    "top_down",
    "wheel",
    "front_fascia",
    "rear_diffuser",
]:
    scene.camera = bpy.data.objects[view]
    bpy.data.objects["studio_cove"].hide_render = view == "side_profile"
    scene.render.filepath = str(out / (view + ".jpg"))
    bpy.ops.render.render(write_still=True)
