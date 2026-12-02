"""Illustrative packaging for inspection. Native metres, front at negative Y."""

from math import cos, sin, pi
import bpy
from mathutils import Vector
from geometry import group, solid, tube, material, series, mesh


def prepare(root):
    frame = bpy.data.objects["chassis"]
    drive = group("powertrain", root)
    suspension = group("suspension", root)
    alloy = material("cast_alloy", (0.37, 0.39, 0.4), 0.76, 0.32)
    dark = material("crinkle_coat", (0.052, 0.065, 0.057), 0.58, 0.41)
    copper = material("damper_bronze", (0.39, 0.24, 0.105), 0.71, 0.29)

    def casting(name, center, size, mat, parent, taper=0.04):
        x, y, z = center
        w, l, h = [v / 2 for v in size]
        c = min(w, l, taper)
        face = [
            (x + a, y + b, z - h)
            for a, b in [
                (-w + c, -l),
                (w - c, -l),
                (w, -l + c),
                (w, l - c),
                (w - c, l),
                (-w + c, l),
                (-w, l - c),
                (-w, -l + c),
            ]
        ]
        return solid(name, face, (0, 0, h * 2), mat, parent, min(0.012, c / 2))

    for sign in [-1, 1]:
        x = sign * 0.53
        tube(
            "sill_rail",
            [
                [
                    (sign * 0.31, -1.76, 0.25),
                    (x, -0.93, 0.23),
                    (x, 0.65, 0.23),
                    (sign * 0.38, 1.7, 0.32),
                ]
            ],
            0.047,
            dark,
            frame,
            2,
        )
        tube(
            "cradle_diagonal",
            [[(x, 0.58, 0.23), (sign * 0.37, 0.92, 0.58), (sign * 0.34, 1.61, 0.36)]],
            0.028,
            alloy,
            frame,
            2,
        )
    for y in [-1.42, -0.64, 0.55, 1.46]:
        tube(
            "crossmember", [[(-0.48, y, 0.24), (0.48, y, 0.24)]], 0.037, dark, frame, 2
        )
    casting("crankcase", (0, 1.02, 0.395), (0.43, 0.78, 0.27), alloy, drive)

    def housing(name, rings, parent, mat, steps=24):
        verts = [
            (r * cos(2 * pi * j / steps), y, 0.36 + r * sin(2 * pi * j / steps) * 0.84)
            for y, r in rings
            for j in range(steps)
        ]
        faces = [
            (
                i * steps + j,
                (i + 1) * steps + j,
                (i + 1) * steps + (j + 1) % steps,
                i * steps + (j + 1) % steps,
            )
            for i in range(len(rings) - 1)
            for j in range(steps)
        ]
        faces.extend(
            [
                tuple(range(steps)),
                tuple(reversed(range(len(verts) - steps, len(verts)))),
            ]
        )
        return mesh(name, verts, faces, mat, parent)

    housing(
        "bellhousing",
        [
            (1.28, 0.15),
            (1.33, 0.234),
            (1.39, 0.234),
            (1.52, 0.176),
            (1.68, 0.145),
            (1.79, 0.106),
            (1.82, 0.094),
        ],
        drive,
        alloy,
    )
    for i in range(10):
        t = 2 * pi * i / 10
        tube(
            "bellhousing_web",
            [
                [
                    (r * cos(t), y, 0.36 + r * sin(t) * 0.84)
                    for y, r in [(1.36, 0.237), (1.53, 0.182), (1.72, 0.14)]
                ]
            ],
            0.012,
            alloy,
            drive,
            1,
        )
    for s in [-1, 1]:
        for y in [0.72, 0.92, 1.13, 1.31]:
            for x in [0.134, 0.29]:
                casting(
                    "cover_fastener",
                    (s * x, y, 0.692),
                    (0.022, 0.022, 0.014),
                    alloy,
                    drive,
                    0.006,
                )
        for x in [0.225, 0.26, 0.68, 0.71]:
            tube(
                "cv_boot",
                [[(s * x, 1.39, 0.36), (s * (x + 0.03), 1.39, 0.36)]],
                0.052,
                dark,
                drive,
                2,
            )

    for s in [-1, 1]:
        casting("bank", (s * 0.212, 1.04, 0.54), (0.196, 0.72, 0.20), alloy, drive)
        casting(
            "cam_cover", (s * 0.212, 1.04, 0.655), (0.207, 0.76, 0.066), dark, drive
        )
        for x in [0.16, 0.20, 0.24]:
            tube(
                "cover_rib",
                [[(s * x, 0.74, 0.693), (s * x, 1.34, 0.693)]],
                0.005,
                alloy,
                drive,
                1,
            )
        for y in [0.78, 0.95, 1.12, 1.29]:
            tube(
                "exhaust_primary",
                [
                    [
                        (s * 0.28, y, 0.53),
                        (s * 0.36, y + 0.04, 0.49),
                        (s * 0.37, y + 0.11, 0.40),
                        (s * 0.33, 1.48, 0.34),
                    ]
                ],
                0.024,
                copper,
                drive,
                2,
            )
            tube(
                "inlet_runner",
                [[(s * 0.18, y, 0.64), (s * 0.13, y, 0.70), (s * 0.056, y, 0.70)]],
                0.033,
                alloy,
                drive,
                2,
            )
        tube(
            "halfshaft",
            [[(s * 0.16, 1.39, 0.35), (s * 0.78, 1.39, 0.36)]],
            0.024,
            alloy,
            drive,
            2,
        )
        for key in ["f", "r"]:
            socket = bpy.data.objects["wheel_socket_" + ("l" if s == 1 else "r") + key]
            _, y, z = socket.location
            parent = group("links_" + ("l" if s == 1 else "r") + key, suspension)
            for h, outer in [(0.23, 0.77), (0.45, 0.75)]:
                tube(
                    "wishbone",
                    [
                        [
                            (s * 0.37, y - 0.19, h),
                            (s * outer, y, z + h - 0.33),
                            (s * 0.37, y + 0.19, h),
                        ]
                    ],
                    0.019,
                    alloy,
                    parent,
                    2,
                )
            a = Vector((s * 0.67, y, 0.25))
            # Keep the front top mount and coil below the bonnet channel.
            b = Vector((s * 0.43, y, 0.478 if key == "f" else 0.57))
            tube("damper", [[a, b]], 0.031, dark, parent, 2)
            normal = (b - a).normalized().cross(Vector((0, 1, 0)))
            coil = [
                a.lerp(b, t)
                + 0.046
                * (normal * cos(t * 12 * pi) + Vector((0, 1, 0)) * sin(t * 12 * pi))
                for t in series(0.07, 0.95, 80)
            ]
            tube("coil_spring", [coil], 0.008, copper, parent, 1)
            casting("upright", (s * 0.754, y, z), (0.056, 0.081, 0.23), alloy, parent)
    casting("plenum", (0, 1.035, 0.71), (0.174, 0.69, 0.078), dark, drive)
    wing=bpy.data.objects["wing_circuit"]
    slide=group("wing_slide",wing)
    for part in list(wing.children):
        if part!=slide:part.parent=slide
    for sign in [-1,1]:
        casting("actuator_sleeve",(sign*.454,1.952,.702),(.049,.159,.174),dark,wing)
    # Move emitter strips into addressable rigid groups before batching.
    body = bpy.data.objects["body"]
    for name, mat in [
        ("headlights", "mat_lamp_emitter"),
        ("taillights", "mat_tail_emitter"),
    ]:
        target = group(name, body)
        for ob in list(body.children):
            if (
                ob.type in ("MESH", "CURVE")
                and ob.data.materials
                and ob.data.materials[0].name == mat
            ):
                ob.parent = target
    cockpit = bpy.data.objects["cockpit"]
    for name, prefixes in [("dashboard", ("dash_cowl",)), ("helm", ("steering_rim",))]:
        part = group(name, cockpit)
        for ob in list(cockpit.children):
            if ob.name.startswith(prefixes):
                ob.parent = part
    dash = bpy.data.objects["dashboard"]
    # Instrument binnacle, dial bezels and inset scales on the cockpit-facing side.
    casting("binnacle", (0.335, -0.677, 0.672), (0.309, 0.159, 0.123), dark, dash)
    for x, r in [(0.262, 0.049), (0.403, 0.052)]:
        ring = [
            (x + r * cos(t), -0.593, 0.681 + r * sin(t)) for t in series(0, 2 * pi, 36)
        ]
        solid("dial_face", ring, (0, -0.009, 0), dark, dash)
        tube("dial_bezel", [ring], 0.0035, alloy, dash, 1)
        ticks = []
        for t in series(-0.76, pi + 0.76, 13):
            ticks.append(
                [
                    (x + u * cos(t), -0.59, 0.681 + u * sin(t))
                    for u in [r * 0.79, r * 0.96]
                ]
            )
        tube("dial_marks", ticks, 0.0014, alloy, dash, 1)
        tube(
            "dial_pointer",
            [[(x, -0.588, 0.681), (x + 0.027, -0.588, 0.701)]],
            0.002,
            copper,
            dash,
            1,
        )
    casting("centre_spine", (0, -0.17, 0.417), (0.139, 0.79, 0.13), dark, cockpit)
    for x in [0.29, 0.403]:
        tube(
            "pedal_arm",
            [[(x, -0.82, 0.51), (x, -0.72, 0.375)]],
            0.009,
            alloy,
            cockpit,
            1,
        )
        casting("pedal_pad", (x, -0.704, 0.381), (0.055, 0.025, 0.062), dark, cockpit)
    # The three spokes and boss make steering rotation legible from the seat.
    part = bpy.data.objects["helm"]
    for angle in [0.25, pi - 0.25, 1.5 * pi]:
        tube(
            "wheel_spoke",
            [
                [
                    (0.338, -0.48, 0.628),
                    (
                        0.338 + 0.145 * cos(angle),
                        -0.48 + 0.026 * sin(angle),
                        0.628 + 0.133 * sin(angle),
                    ),
                ]
            ],
            0.012,
            dark,
            part,
            2,
        )
    casting("wheel_boss", (0.338, -0.48, 0.628), (0.085, 0.053, 0.06), dark, part)
    bpy.context.view_layer.update()
    part.location = (0.338, -0.48, 0.628)
    for ob in part.children:
        ob.location -= part.location


def batch_link_finishes(root):
    """Preserve the corner hardware colours in one draw per suspension corner."""
    finish = material("suspension_alloy", (1, 1, 1), .70, .33)
    tree=finish.node_tree
    colors=tree.nodes.new("ShaderNodeVertexColor")
    colors.layer_name="Finish"
    shader=next(n for n in tree.nodes if n.type=="BSDF_PRINCIPLED")
    tree.links.new(colors.outputs["Color"],shader.inputs["Base Color"])
    for ob in root.children_recursive:
        if ob.type!="MESH" or not ob.parent.name.startswith("links_"):
            continue
        slot=ob.data.materials
        tint=tuple(slot[0].diffuse_color)
        attribute=ob.data.color_attributes.new(name="Finish",type="BYTE_COLOR",domain="CORNER")
        for entry in attribute.data:entry.color=tint
        slot[0]=finish
