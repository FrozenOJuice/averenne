"""Light matching decoded SR1 geometry on a neutral floor, independently of the browser."""

import sys
from pathlib import Path
import bpy
from mathutils import Vector

source, output = map(lambda s: Path(s).resolve(), sys.argv[sys.argv.index("--") + 1 :])
output.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
scene = bpy.context.scene
scene.frame_set(0)
objects = list(scene.objects)


def aim(ob, target):
    ob.rotation_euler = (
        (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()
    )


def create(name, data, position):
    ob = bpy.data.objects.new(name, data)
    scene.collection.objects.link(ob)
    ob.location = position
    return ob


for name, position, power, width, length in [
    ("key", (-2.1, -1.7, 3.8), 310, 3.0, 1.8),
    ("rim", (1.3, 2.8, 3.0), 270, 1.4, 2.7),
    ("fill", (2.9, -0.7, 1.9), 150, 1.1, 2.2),
]:
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.energy = power
    data.size = width
    data.size_y = length
    aim(create(name, data, position), (0, 0.3, 0.45))
scene.world = bpy.data.worlds.new("Neutral surround")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (
    0.30,
    0.32,
    0.34,
    1,
)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.62
bpy.ops.mesh.primitive_plane_add(size=200)
floor = bpy.context.object
mat = bpy.data.materials.new("Studio basalt")
mat.diffuse_color = (0.078, 0.084, 0.082, 1)
floor.data.materials.append(mat)
cam = create("Review camera", bpy.data.cameras.new("Product lens"), (0, 0, 0))
scene.camera = cam
scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.cycles.use_denoising = True
if sys.platform == "darwin":
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    devices = prefs.get_devices_for_type("METAL")
    if any(d.type == "METAL" for d in devices):
        for d in devices:
            d.use = d.type == "METAL"
        scene.cycles.device = "GPU"
scene.render.resolution_x, scene.render.resolution_y = 1100, 740
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 94
for name, groups, eye, target, focal, ground in [
    (
        "seat_study",
        ["seat_touring"],
        (0.98, -1.48, 1.02),
        (0, -0.012, 0.637),
        47,
        0.318,
    ),
    (
        "instrument_study",
        ["dashboard", "helm"],
        (-0.19, 0.34, 0.918),
        (0.164, -0.665, 0.628),
        33,
        0.258,
    ),
    ("drive_study", ["powertrain"], (1.48, 2.80, 1.40), (0, 1.14, 0.477), 49, 0.191),
    ("chassis_study", ["chassis"], (2.45, 3.58, 2.29), (0, 0, 0.27), 43, 0.11),
]:
    included = {
        o for group in groups for o in bpy.data.objects[group].children_recursive
    }
    for ob in objects:
        if ob.type == "MESH":
            ob.hide_render = ob not in included
    floor.location.z = ground
    cam.location = eye
    aim(cam, target)
    cam.data.lens = focal
    scene.render.filepath = str(output / (name + ".jpg"))
    bpy.ops.render.render(write_still=True)
