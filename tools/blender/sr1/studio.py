"""Fixed inspection cameras and geometric softboxes for the SR1 design study."""

from mathutils import Vector
import bpy
from math import pi, sin, cos

VIEWS = {
    "front_three_quarter": ((5.46, -6.65, 2.17), (0.0, -0.03, 0.52), 59, None),
    "rear_three_quarter": ((5.45, 6.62, 2.41), (0, 0.09, 0.54), 59, None),
    "side_profile": ((8.5, 0, 0.61), (0, 0, 0.61), 50, 5.28),
    "front_ortho": ((0, -8, 0.60), (0, 0, 0.60), 50, 3.1),
    "rear_ortho": ((0, 8, 0.60), (0, 0, 0.60), 50, 3.1),
    "top_down": ((0, 0, 8), (0, 0, 0), 50, 5.28),
    "neutral_front": ((4.8, -5.7, 3.55), (0, -0.05, 0.52), 54, None),
    "neutral_rear": ((4.5, 5.9, 3.45), (0, 0.03, 0.55), 54, None),
    "reflection_a": ((7.4, -3.95, 1.98), (0, 0, 0.55), 57, None),
    "hinge_study": ((5.8, -5.3, 3.15), (0, 0, 0.58), 49, None),
    "reflection_b": ((7.4, -3.95, 1.98), (0, 0, 0.55), 57, None),
}


def aim(obj, target):
    obj.rotation_euler = (
        (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()
    )


def setup(scene):
    studio = bpy.data.collections.new("Studio")
    scene.collection.children.link(studio)

    def add(name, data, loc):
        ob = bpy.data.objects.new(name, data)
        studio.objects.link(ob)
        ob.location = loc
        return ob

    for name, (loc, target, focal, ortho) in VIEWS.items():
        cam = add(name, bpy.data.cameras.new(name), loc)
        aim(cam, target)
        if name == "top_down":
            cam.rotation_euler = (0, 0, 1.57079632679)
        cam.data.lens = focal
        if ortho:
            cam.data.type = "ORTHO"
            cam.data.ortho_scale = ortho

    def light(name, loc, target, x, y, power, color):
        data = bpy.data.lights.new(name, "AREA")
        data.shape = "RECTANGLE"
        data.size, data.size_y, data.energy, data.color = x, y, power, color
        aim(add(name, data, loc), target)

    light("roof_softbox", (-1.85, 0.9, 5.1), (0, 0, 0), 4.2, 2.25, 320, (1, 0.97, 0.93))
    light(
        "shoulder_strip",
        (3.65, 0.3, 3.25),
        (0, 0, 0.50),
        0.84,
        5.6,
        235,
        (0.91, 0.95, 1),
    )
    light("cross_strip", (-3, 0.4, 2.1), (0, 0, 0.62), 0.70, 5.0, 260, (1, 1, 1))
    light("nose_fill", (0.1, -4.4, 2.0), (0, -0.7, 0.45), 3.3, 1.5, 95, (1, 1, 1))
    light("tail_fill", (-0.5, 4.4, 2.7), (0, 0.8, 0.5), 3.8, 0.85, 185, (1, 0.96, 0.88))
    # Circular infinity cove keeps the floor/background transition continuous
    # for each presentation camera. Shadow rays still see the environment.
    from geometry import material, series

    rings = [(0.01, -0.001), (10, -0.001)]
    rings += [
        (10 + 2.8 * sin(t), 2.799 - 2.8 * cos(t)) for t in series(0, pi / 2, 20)[1:]
    ]
    rings += [(12.8, 8)]
    count = 128
    verts = [
        (r * cos(a), r * sin(a), z)
        for r, z in rings
        for a in series(0, 2 * pi, count)[:-1]
    ]
    faces = [tuple(range(count))]
    for j in range(len(rings) - 1):
        for i in range(count):
            k = (i + 1) % count
            faces.append(
                (j * count + i, (j + 1) * count + i, (j + 1) * count + k, j * count + k)
            )
    me = bpy.data.meshes.new("studio_cove")
    me.from_pydata(verts, [], faces)
    for poly in me.polygons:
        poly.use_smooth = True
    floor = add("studio_cove", me, (0, 0, 0))
    floor.visible_shadow = False
    floor.visible_glossy = False
    floor_mat = material("studio_floor", (0.127, 0.139, 0.143), 0, 0.82)
    bs = next(n for n in floor_mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bs.inputs["Specular IOR Level"].default_value = 0.13
    floor.data.materials.append(floor_mat)
    scene.world = bpy.data.worlds.new("Soft grey surround")
    scene.world.use_nodes = True
    bg = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.42, 0.45, 0.46, 1)
    bg.inputs["Strength"].default_value = 0.32
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.cycles.seed = 11
    scene.render.resolution_x, scene.render.resolution_y = 1440, 900
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 95
    scene.render.image_settings.color_mode = "RGB"
    scene.camera = bpy.data.objects["front_three_quarter"]
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                sp = area.spaces.active
                sp.region_3d.view_rotation = scene.camera.rotation_euler.to_quaternion()
                sp.region_3d.view_distance = 5.85
                sp.region_3d.view_location = (0, 0, 0.53)
                sp.overlay.show_overlays = False
                sp.shading.color_type = "MATERIAL"
                sp.shading.light = "STUDIO"
                sp.shading.show_cavity = False
                sp.shading.type = "MATERIAL"
                sp.shading.studiolight_rotate_z = 0.6


def render_studies(scene, m, views, output, draft, sweep):
    shader = next(n for n in m.paint.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bg = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
    fill = bpy.data.lights["nose_fill"]
    strip = bpy.data.objects["shoulder_strip"]
    for view in views:
        scene.camera = bpy.data.objects[view]
        bpy.data.objects["studio_cove"].hide_render = view in (
            "side_profile",
            "front_ortho",
            "rear_ortho",
        )
        clay = view.startswith("neutral")
        shader.inputs["Base Color"].default_value = (
            (0.33, 0.33, 0.33, 1) if clay else m.paint.diffuse_color
        )
        shader.inputs["Metallic"].default_value = 0.15 if clay else m.paint.metallic
        shader.inputs["Roughness"].default_value = 0.31 if clay else m.paint.roughness
        bg.inputs["Strength"].default_value = 0.66 if clay else 0.32
        fill.energy = 230 if clay else 95
        fill.size = 5 if clay else 3.3
        strip.location.y = (
            -2.4 if view == "reflection_a" else 2.4 if view == "reflection_b" else 0.3
        )
        aim(strip, (0, 0, 0.5))
        scene.frame_set(48 if view == "hinge_study" else 1)
        scene.render.resolution_percentage = 50 if draft else 100
        scene.cycles.samples = 6 if draft else 48
        scene.render.filepath = str(output / (view + ".jpg"))
        bpy.ops.render.render(write_still=True)
    if sweep:
        render_studies(scene, m, ["reflection_a"], output, draft, False)
        scene.render.resolution_percentage = 50
        scene.cycles.samples = 14
        sequence = output / "sweep"
        sequence.mkdir(exist_ok=True)
        for frame in range(19):
            strip.location.y = -2.4 + 4.8 * frame / 18
            aim(strip, (0, 0, 0.50))
            scene.render.filepath = str(sequence / f"{frame:02d}.jpg")
            bpy.ops.render.render(write_still=True)
