"""Render every SR1 wheel option, mirrored corners and both front steering stops."""

import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

definition, out = map(Path, sys.argv[sys.argv.index("--") + 1 :])
out.mkdir(parents=True, exist_ok=True)
contract = json.loads(definition.read_text())
scene = bpy.context.scene
cam = scene.camera = bpy.data.objects["neutral_front"]
cam.data.lens = 54
scene.render.resolution_x, scene.render.resolution_y = 640, 480
scene.render.resolution_percentage = 100
scene.cycles.samples = 10
scene.cycles.use_denoising = True
if sys.platform == "darwin":
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    devices = prefs.get_devices_for_type("METAL")
    if any(d.type == "METAL" for d in devices):
        for d in devices:
            d.use = d.type == "METAL"
        scene.cycles.device = "GPU"
for key in ("lf", "rf", "lr", "rr"):
    socket = bpy.data.objects["wheel_socket_" + key]
    brake = bpy.data.objects["brake_" + key]
    target = socket.matrix_world.translation
    sign = 1 if target.x > 0 else -1
    cam.location = target + Vector(
        (sign * 1.71, -0.50 if key.endswith("f") else 0.50, 0.27)
    )
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    angles = [("straight", 0)]
    for action in contract["guide"]["actions"]:
        if action["kind"] == "turn" and socket.name in action["parts"]:
            angles.extend(
                [
                    ("negative", -abs(action["amount"])),
                    ("positive", abs(action["amount"])),
                ]
            )
    for label, angle in angles:
        socket.rotation_euler.z = brake.rotation_euler.z = angle
        for design in ("fork", "blade"):
            for variant in ("fork", "blade"):
                for part in bpy.data.objects[variant + "_" + key].children_recursive:
                    part.hide_render = design != variant
            scene.render.filepath = str((out / f"{key}-{design}-{label}.jpg").resolve())
            bpy.ops.render.render(write_still=True)
    socket.rotation_euler.z = brake.rotation_euler.z = 0
