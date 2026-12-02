"""Illustrative packaging for inspection. Native metres, front at negative Y."""

from math import cos, sin, pi, tau
import bpy
from mathutils import Vector
from geometry import group, solid, tube, material, series, mesh, loft, turned


def prepare(root):
    frame = bpy.data.objects["chassis"]
    drive = group("powertrain", root)
    suspension = group("suspension", root)
    alloy = material("cast_alloy", (0.27, 0.288, 0.29), 0.73, 0.39)
    dark = material("crinkle_coat", (0.020, 0.031, 0.027), 0.48, 0.42)
    copper = material("damper_bronze", (0.28, 0.145, 0.074), 0.72, 0.34)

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

    chassis(frame, alloy, dark)
    power_unit(drive, alloy, dark, copper)
    running_gear(suspension, alloy, dark, copper)
    wing = bpy.data.objects["wing_circuit"]
    slide = group("wing_slide", wing)
    for part in list(wing.children):
        if part != slide:
            part.parent = slide
    for sign in [-1, 1]:
        casting(
            "actuator_sleeve",
            (sign * 0.454, 1.952, 0.702),
            (0.049, 0.159, 0.174),
            dark,
            wing,
        )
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


def batch_link_finishes(root):
    """Batch fixed metallic finishes after evaluating geometry for the runtime."""
    finish = material("suspension_alloy", (1, 1, 1), 0.70, 0.33)
    tree = finish.node_tree
    colors = tree.nodes.new("ShaderNodeVertexColor")
    colors.layer_name = "Finish"
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    tree.links.new(colors.outputs["Color"], shader.inputs["Base Color"])
    # Keep the bronze pipes, cast alloy and oxide-dark rotor hats distinct by
    # tint. Coated engine covers and configurable calipers retain their own finish.
    for ob in root.children_recursive:
        if ob.type != "MESH":
            continue
        slots = ob.data.materials
        parent = ob.parent.name
        brake = parent.startswith("brake_")
        corner = parent.startswith("links_")
        eligible = {
            i
            for i, mat in enumerate(slots)
            if corner
            or (brake and mat.name in ("mat_rotor", "mat_intake_graphite"))
            or (
                parent == "powertrain"
                and mat.name in ("mat_cast_alloy", "mat_damper_bronze")
            )
        }
        if not eligible and parent != "powertrain" and not brake:
            continue
        attr = ob.data.color_attributes.new(
            name="Finish", type="BYTE_COLOR", domain="CORNER"
        )
        for poly in ob.data.polygons:
            tint = (
                slots[poly.material_index].diffuse_color
                if poly.material_index in eligible
                else (1, 1, 1, 1)
            )
            for index in poly.loop_indices:
                attr.data[index].color = tint
        for i in eligible:
            slots[i] = finish


def rail(name, stations, material, parent):
    """A boxed member with pressed corners, described by centre and half-section."""
    rings = []
    for x, y, z, w, h in stations:
        rings.append(
            [
                (x + w * a, y, z + h * b)
                for a, b in [
                    (-0.74, -1),
                    (0.7, -1),
                    (1, -0.61),
                    (1, 0.53),
                    (0.68, 1),
                    (-0.72, 1),
                    (-1, 0.55),
                    (-1, -0.51),
                ]
            ]
        )
    obj = loft(name, rings, material, parent, smooth_faces=False)
    if name in ("cam_carrier", "cylinder_head", "crankcase", "safety_cell_sill"):
        bevel = obj.modifiers.new("Casting fillet", "BEVEL")
        bevel.width = 0.003
        bevel.segments = 1
        obj.modifiers.new("Area-weighted casting normals", "WEIGHTED_NORMAL")
    return obj


def roll(name, points, radius, mat, parent):
    # Rounded bends with straight centre sections, shared between the manifold tubes.
    points = [Vector(p) for p in points]
    line = [points[0]]
    for i in range(1, len(points) - 1):
        a, b, c = points[i - 1 : i + 2]
        p = b.lerp(a, 0.27)
        q = b.lerp(c, 0.27)
        line.extend(
            [
                (1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q
                for t in series(0, 1, 5)
            ]
        )
    line.append(points[-1])
    return tube(name, [line], radius, mat, parent, 1)


def chassis(frame, alloy, dark):
    carbon = bpy.data.materials["mat_diffuser_composite"]
    for s in [-1, 1]:
        rail(
            "safety_cell_sill",
            [
                (s * x, y, z, w, h)
                for x, y, z, w, h in [
                    (0.37, -1.66, 0.245, 0.042, 0.036),
                    (0.45, -1.11, 0.252, 0.047, 0.044),
                    (0.595, -0.77, 0.267, 0.066, 0.083),
                    (0.60, 0.42, 0.266, 0.066, 0.083),
                    (0.55, 0.68, 0.279, 0.063, 0.070),
                    (0.416, 1.11, 0.286, 0.044, 0.045),
                    (0.37, 1.74, 0.309, 0.04, 0.043),
                ]
            ],
            carbon,
            frame,
        )
        for y, h in [(-1.35, 0.468), (1.35, 0.55)]:
            # Paired stamped webs converge at the damper clevis.
            rail(
                "damper_tower",
                [
                    (s * 0.40, y + dy, z, w, height)
                    for dy, z, w, height in [
                        (-0.20, 0.265, 0.057, 0.033),
                        (-0.08, h - 0.075, 0.051, 0.05),
                        (-0.036, h - 0.025, 0.044, 0.033),
                        (0.035, h - 0.025, 0.044, 0.033),
                        (0.09, h - 0.085, 0.050, 0.052),
                        (0.215, 0.270, 0.055, 0.031),
                    ]
                ],
                alloy,
                frame,
            )
            turned(
                "upper_mount",
                (s * 0.43, y, h - 0.022),
                (s * 0.43, y, h + 0.001),
                [(0, 0.040), (0.5, 0.046), (1, 0.037)],
                dark,
                frame,
                18,
            )
        rail(
            "rear_cradle_cheek",
            [
                (s * x, y, z, w, h)
                for x, y, z, w, h in [
                    (0.55, 0.58, 0.34, 0.04, 0.058),
                    (0.482, 0.71, 0.503, 0.046, 0.056),
                    (0.424, 0.82, 0.565, 0.041, 0.03),
                    (0.404, 1.30, 0.516, 0.035, 0.037),
                    (0.37, 1.74, 0.313, 0.045, 0.046),
                ]
            ],
            dark,
            frame,
        )
        roll(
            "rear_buttress",
            [(s * 0.55, 0.60, 0.265), (s * 0.42, 0.93, 0.478), (s * 0.40, 1.35, 0.498)],
            0.023,
            alloy,
            frame,
        )
    for y, w, z in [
        (-1.54, 0.44, 0.24),
        (-0.74, 0.57, 0.263),
        (0.49, 0.57, 0.26),
        (1.65, 0.37, 0.288),
    ]:
        rail(
            "crossbeam",
            [
                (0, y - 0.04, z, w * 0.95, 0.027),
                (0, y - 0.026, z, w, 0.035),
                (0, y + 0.028, z, w, 0.035),
                (0, y + 0.04, z, w * 0.95, 0.028),
            ],
            dark,
            frame,
        )
    for y, direction in [(-0.80, -1), (0.57, 1)]:
        for s in [-1, 1]:
            roll(
                "floor_brace",
                [
                    (s * 0.51, y, 0.238),
                    (s * 0.27, y + direction * 0.30, 0.245),
                    (s * 0.05, y + direction * 0.52, 0.239),
                ],
                0.020,
                alloy,
                frame,
            )

    # Flanged front and rear bulkheads tie the sills together; the large apertures
    # show the thickness of the pressing when viewed from either side.
    for y, width, height in [(-0.84, 0.563, 0.190), (0.57, 0.531, 0.221)]:
        for sign in (-1, 1):
            cx = sign * 0.264
            outer = [
                (cx + sign * x, y, z)
                for x, z in [
                    (-0.251, 0.223),
                    (0.231, 0.223),
                    (0.285, 0.292),
                    (0.274, 0.301 + height),
                    (0.168, 0.331 + height),
                    (-0.20, 0.318 + height),
                    (-0.254, 0.267 + height),
                ]
            ]
            cz = 0.267 + height * 0.48
            inner = [
                (cx + (x - cx) * 0.66, y, cz + (z - cz) * 0.54) for x, y, z in outer
            ]
            n = len(inner)
            loops = [
                outer,
                inner,
                [(x, y + 0.030, z) for x, y, z in inner],
                [(x, y + 0.030, z) for x, y, z in outer],
            ]
            verts = [v for row in loops for v in row]
            faces = [
                (
                    r * n + i,
                    r * n + (i + 1) % n,
                    ((r + 1) % 4) * n + (i + 1) % n,
                    ((r + 1) % 4) * n + i,
                )
                for r in range(4)
                for i in range(n)
            ]
            mesh(
                "bulkhead_pressing",
                verts,
                faces if sign < 0 else [f[::-1] for f in faces],
                carbon,
                frame,
                smooth_faces=False,
            )
    rail(
        "tunnel_backbone",
        [
            (0, y, z, w, h)
            for y, z, w, h in [
                (-0.88, 0.207, 0.095, 0.036),
                (-0.70, 0.222, 0.108, 0.046),
                (-0.29, 0.229, 0.079, 0.052),
                (0.25, 0.230, 0.079, 0.053),
                (0.59, 0.238, 0.105, 0.056),
            ]
        ],
        carbon,
        frame,
    )
    for s in (-1, 1):
        for y in [-0.28, 0.19]:
            rail(
                "seat_cross_tie",
                [
                    (s * 0.314, y + dy, 0.205, w, h)
                    for dy, w, h in [
                        (-0.032, 0.245, 0.017),
                        (-0.020, 0.265, 0.026),
                        (0.022, 0.265, 0.026),
                        (0.032, 0.245, 0.017),
                    ]
                ],
                dark,
                frame,
            )
            for x in [0.208, 0.45]:
                turned(
                    "seat_rail_boss",
                    (s * x, y, 0.230),
                    (s * x, y, 0.249),
                    [(0, 0.023), (0.32, 0.024), (0.52, 0.017), (1, 0.015)],
                    alloy,
                    frame,
                    12,
                )


def power_unit(parent, alloy, dark, bronze):
    # Longitudinal V casting, finned sump, stepped timing case and flared head covers.
    rail(
        "crankcase",
        [
            (0, y, z, w, h)
            for y, z, w, h in [
                (0.575, 0.40, 0.14, 0.092),
                (0.62, 0.408, 0.173, 0.127),
                (0.72, 0.411, 0.180, 0.132),
                (1.27, 0.411, 0.180, 0.132),
                (1.34, 0.403, 0.163, 0.119),
            ]
        ],
        alloy,
        parent,
    )
    rail(
        "oil_pan",
        [
            (0, y, 0.283, w, h)
            for y, w, h in [
                (0.625, 0.133, 0.034),
                (0.66, 0.164, 0.047),
                (0.705, 0.159, 0.063),
                (1.085, 0.160, 0.060),
                (1.25, 0.12, 0.036),
            ]
        ],
        dark,
        parent,
    )
    for y in [0.73, 0.82, 0.91, 1, 1.09]:
        rail(
            "sump_web",
            [
                (0, y + dy, 0.282, 0.160, h)
                for dy, h in [
                    (-0.008, 0.047),
                    (-0.004, 0.061),
                    (0.006, 0.061),
                    (0.011, 0.047),
                ]
            ],
            alloy,
            parent,
        )
    for s in [-1, 1]:
        for name, stations, finish in [
            (
                "cylinder_head",
                [
                    (0.603, 0.185, 0.531, 0.076, 0.075),
                    (0.638, 0.192, 0.546, 0.099, 0.089),
                    (0.70, 0.199, 0.553, 0.105, 0.095),
                    (1.27, 0.199, 0.553, 0.105, 0.095),
                    (1.367, 0.185, 0.541, 0.088, 0.083),
                ],
                alloy,
            ),
            (
                "cover_flange",
                [
                    (0.605, 0.216, 0.633, 0.076, 0.011),
                    (0.65, 0.217, 0.648, 0.107, 0.012),
                    (1.31, 0.217, 0.648, 0.107, 0.012),
                    (1.363, 0.213, 0.632, 0.083, 0.011),
                ],
                alloy,
            ),
            (
                "cam_carrier",
                [
                    (0.609, 0.217, 0.639, 0.071, 0.021),
                    (0.64, 0.224, 0.666, 0.095, 0.032),
                    (0.72, 0.225, 0.677, 0.096, 0.035),
                    (1.24, 0.225, 0.677, 0.096, 0.035),
                    (1.323, 0.218, 0.666, 0.089, 0.031),
                    (1.352, 0.215, 0.649, 0.07, 0.022),
                ],
                dark,
            ),
        ]:
            obj = rail(
                name,
                [(s * x, y, z, w, h) for y, x, z, w, h in stations],
                finish,
                parent,
            )
            # Bank faces cant down towards the valley, revealing the V in isolation.
            for vert in obj.data.vertices:
                vert.co.z += (s * vert.co.x - 0.21) * 0.35
        for offset in [0.0, 0.025]:
            roll(
                "cam_cover_bead",
                [
                    (s * (0.241 + offset), 0.70, 0.717 + offset * 0.35),
                    (s * (0.241 + offset), 0.78, 0.727 + offset * 0.35),
                    (s * (0.241 + offset), 1.23, 0.727 + offset * 0.35),
                    (s * (0.236 + offset), 1.29, 0.711 + offset * 0.35),
                ],
                0.0034,
                alloy,
                parent,
            )
        for j, y in enumerate([0.705, 0.875, 1.045, 1.215]):
            for x in [0.145, 0.300]:
                z = 0.685 + (x - 0.21) * 0.35
                turned(
                    "head_bolt",
                    (s * x, y, z),
                    (s * x, y, z + 0.012),
                    [(0, 0.012), (0.35, 0.014), (0.41, 0.010), (1, 0.010)],
                    alloy,
                    parent,
                    6,
                )
            roll(
                "induction_runner",
                [
                    (s * 0.169, y, 0.652),
                    (s * 0.145, y - 0.008, 0.715),
                    (s * 0.109, y + 0.019, 0.744),
                    (s * 0.058, y + 0.035, 0.724),
                ],
                0.034,
                alloy,
                parent,
            )
            turned(
                "runner_collar",
                (s * 0.160, y, 0.667),
                (s * 0.150, y - 0.005, 0.688),
                [(0, 0.036), (0.2, 0.04), (0.8, 0.04), (1, 0.036)],
                dark,
                parent,
            )
            # Individual primary pipes converge inside the collector, behind the head.
            swing = 0.325 + 0.019 * (3 - j)
            roll(
                "manifold_primary",
                [
                    (s * 0.278, y, 0.556),
                    (s * swing, y - 0.012, 0.545),
                    (s * (swing + 0.045), y + 0.042, 0.452),
                    (s * (swing + 0.027), y + 0.136, 0.37),
                    (s * (0.334 + 0.013 * j), 1.44, 0.354 + 0.012 * j),
                ],
                0.023,
                bronze,
                parent,
            )
        roll(
            "collector",
            [
                (s * 0.361, 1.395, 0.373),
                (s * 0.369, 1.48, 0.365),
                (s * 0.356, 1.56, 0.374),
                (s * 0.337, 1.66, 0.400),
            ],
            0.049,
            bronze,
            parent,
        )
        turned(
            "collector_clamp",
            (s * 0.341, 1.627, 0.392),
            (s * 0.337, 1.658, 0.399),
            [(0, 0.051), (0.19, 0.057), (0.78, 0.057), (1, 0.051)],
            alloy,
            parent,
            20,
        )
        # The drive boots are spun bellows, with collars that grip the axle.
        a = (s * 0.108, 1.39, 0.356)
        b = (s * 0.794, 1.35, 0.360)
        turned(
            "drive_shaft",
            a,
            b,
            [
                (0, 0.071),
                (0.13, 0.076),
                (0.17, 0.046),
                (0.28, 0.029),
                (0.72, 0.023),
                (0.85, 0.034),
                (0.94, 0.046),
                (1, 0.039),
            ],
            alloy,
            parent,
        )
        for t, d, length in [(0.12, 1, 0.153), (0.94, -1, 0.146)]:
            start = Vector(a).lerp(Vector(b), t)
            end = start + Vector((s * d * length, 0, 0))
            stations = [(0, 0.048), (0.06, 0.055)]
            for j in range(4):
                u = 0.10 + j * 0.19
                r = 0.052 - 0.004 * j
                stations.extend(
                    [
                        (u, r - 0.004),
                        (u + 0.04, r + 0.008),
                        (u + 0.095, r + 0.007),
                        (u + 0.15, r - 0.008),
                    ]
                )
            stations.extend([(0.91, 0.029), (1, 0.028)])
            turned("cv_gaiter", start, end, stations, dark, parent, 16)
    rail(
        "inlet_plenum",
        [
            (0, y, z, w, h)
            for y, z, w, h in [
                (0.575, 0.694, 0.043, 0.028),
                (0.64, 0.716, 0.064, 0.038),
                (0.79, 0.728, 0.072, 0.043),
                (1.15, 0.727, 0.070, 0.044),
                (1.30, 0.709, 0.062, 0.031),
                (1.353, 0.682, 0.04, 0.023),
            ]
        ],
        dark,
        parent,
    )
    turned(
        "intake_neck",
        (0, 0.493, 0.683),
        (0, 0.651, 0.699),
        [
            (0, 0.040),
            (0.10, 0.050),
            (0.26, 0.051),
            (0.31, 0.047),
            (0.71, 0.047),
            (0.8, 0.053),
            (1, 0.053),
        ],
        alloy,
        parent,
    )
    for x in [-0.075, 0.075]:
        turned(
            "timing_boss",
            (x, 0.574, 0.409),
            (x, 0.625, 0.409),
            [(0, 0.072), (0.11, 0.083), (0.39, 0.083), (0.49, 0.075), (1, 0.077)],
            dark,
            parent,
            24,
        )
    start = Vector((0, 1.277, 0.368))
    end = Vector((0, 1.876, 0.366))
    gearbox = [
        (0, 0.155),
        (0.06, 0.193),
        (0.13, 0.217),
        (0.19, 0.217),
        (0.20, 0.205),
        (0.32, 0.197),
        (0.53, 0.148),
        (0.56, 0.154),
        (0.61, 0.154),
        (0.62, 0.14),
        (0.85, 0.108),
        (0.90, 0.101),
        (0.96, 0.084),
        (1, 0.052),
    ]
    turned("transaxle_casting", start, end, gearbox, alloy, parent, 32)
    for j in range(12):
        a = tau * j / 12
        d = Vector((cos(a), 0, sin(a)))
        roll(
            "bell_web",
            [
                start.lerp(end, t) + d * r
                for t, r in [(0.17, 0.218), (0.32, 0.202), (0.51, 0.154), (0.55, 0.152)]
            ],
            0.006,
            alloy,
            parent,
        )
        pos = start.lerp(end, 0.17) + d * 0.207
        turned(
            "bell_bolt",
            pos,
            pos + Vector((0, 0.025, 0)),
            [(0, 0.012), (0.4, 0.014), (1, 0.012)],
            dark,
            parent,
            6,
        )
    for j in range(8):
        a = tau * j / 8
        d = Vector((cos(a), 0, sin(a)))
        side = Vector((-sin(a), 0, cos(a))) * 0.007
        poly = [
            start.lerp(end, t) + d * r - side
            for t, r in [
                (0.21, 0.195),
                (0.21, 0.216),
                (0.54, 0.162),
                (0.82, 0.112),
                (0.63, 0.131),
            ]
        ]
        solid("case_gusset", poly, side * 2, alloy, parent, 0.0014)
    turned(
        "end_cover",
        end - Vector((0, 0.022, 0)),
        end + Vector((0, 0.018, 0)),
        [(0, 0.084), (0.52, 0.086), (0.62, 0.078), (1, 0.067)],
        dark,
        parent,
        28,
    )
    for j in range(5):
        a = tau * j / 5
        p = end + Vector((0.062 * cos(a), 0.017, 0.062 * sin(a)))
        turned(
            "end_cover_bolt",
            p,
            p + Vector((0, 0.009, 0)),
            [(0, 0.009), (1, 0.008)],
            alloy,
            parent,
            6,
        )
    # Service panels and their captive bolts are readable from the inspection camera.
    for s in (-1, 1):
        for y in [0.73, 0.86, 0.99, 1.12, 1.25]:
            x = s * 0.277
            p = Vector((x, y, 0.732))
            turned(
                "cam_cover_washer",
                p - Vector((0, 0, 0.006)),
                p,
                [(0, 0.010), (1, 0.010)],
                alloy,
                parent,
                10,
            )
            turned(
                "cam_cover_cap",
                p,
                p + Vector((0, 0, 0.005)),
                [(0, 0.006), (1, 0.006)],
                dark,
                parent,
                6,
            )
    from cabin import lettering

    inscription = lettering(
        "plenum_wordmark", "A V E R E N N E", 0, 0.991, 0.774, 0.028, alloy, parent
    )
    inscription.rotation_euler = (0, 0, pi / 2)
    for s in [-1, 1]:
        # Recessed collector outlet with a rolled rim and a soot-dark inner wall.
        loops = []
        for y, r in [
            (1.644, 0.048),
            (1.69, 0.047),
            (1.705, 0.048),
            (1.709, 0.045),
            (1.705, 0.040),
            (1.666, 0.038),
        ]:
            loops.append(
                [
                    (s * 0.337 + r * cos(a), y, 0.400 + r * sin(a))
                    for a in series(0, tau, 24)[:-1]
                ]
            )
        verts = [p for row in loops for p in row]
        n = len(loops[0])
        faces = [
            (i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n)
            for i in range(len(loops) - 1)
            for j in range(n)
        ]
        outlet = mesh(
            "collector_outlet",
            verts,
            faces + [tuple(reversed(range(5 * n, 6 * n)))],
            bronze,
            parent,
        )
        outlet.data.materials.append(dark)
        for face in outlet.data.polygons[4 * n :]:
            face.material_index = 1
        rail(
            "engine_mount",
            [
                (s * x, y, z, w, h)
                for x, y, z, w, h in [
                    (0.168, 0.79, 0.38, 0.025, 0.03),
                    (0.27, 0.806, 0.348, 0.058, 0.020),
                    (0.30, 0.85, 0.344, 0.056, 0.018),
                    (0.198, 0.89, 0.378, 0.032, 0.022),
                ]
            ],
            alloy,
            parent,
        )


def running_gear(parent, alloy, dark, bronze):
    for s, side in [(1, "l"), (-1, "r")]:
        for key in ["f", "r"]:
            _, y, z = bpy.data.objects["wheel_socket_" + side + key].location
            links = group("links_" + side + key, parent)
            for h, outer in [(0.23, 0.77), (0.45, 0.75)]:
                top = z + h - 0.33
                for sign in [-1, 1]:
                    p = (s * 0.405, y + sign * 0.18, h)
                    q = (s * outer, y + sign * 0.016, top)
                    turned(
                        "wishbone_leg",
                        p,
                        q,
                        [
                            (0, 0.016),
                            (0.12, 0.021),
                            (0.24, 0.017),
                            (0.79, 0.014),
                            (1, 0.023),
                        ],
                        alloy,
                        links,
                        8,
                    )
                    turned(
                        "rubber_bush",
                        (p[0], p[1] - 0.030, h),
                        (p[0], p[1] + 0.030, h),
                        [
                            (0, 0.018),
                            (0.09, 0.024),
                            (0.20, 0.021),
                            (0.80, 0.021),
                            (0.91, 0.024),
                            (1, 0.018),
                        ],
                        dark,
                        links,
                        10,
                    )
                    turned(
                        "pivot_pin",
                        (p[0], p[1] - 0.034, h),
                        (p[0], p[1] + 0.034, h),
                        [(0, 0.011), (1, 0.011)],
                        alloy,
                        links,
                        8,
                    )
            # Tie both wishbone legs to the upright through their outboard joint.
            for ex, h in [(0.77, 0.23), (0.75, 0.45)]:
                top = z + h - 0.33
                inner = z + (0.080 if h > 0.3 else -0.076)
                turned(
                    "ball_joint",
                    (s * 0.754, y, inner),
                    (s * ex, y, top),
                    [
                        (0, 0.025),
                        (0.32, 0.027),
                        (0.47, 0.021),
                        (0.82, 0.020),
                        (1, 0.022),
                    ],
                    dark,
                    links,
                    12,
                )
            turned(
                "lower_damper_clevis",
                (s * 0.668, y, 0.247),
                (s * 0.69, y, 0.244),
                [(0, 0.018), (0.35, 0.019), (1, 0.014)],
                alloy,
                links,
                10,
            )
            a = Vector((s * 0.668, y, 0.249))
            b = Vector((s * 0.43, y, 0.478 if key == "f" else 0.57))
            turned(
                "damper_body",
                a,
                b,
                [
                    (0, 0.021),
                    (0.09, 0.027),
                    (0.17, 0.026),
                    (0.21, 0.038),
                    (0.25, 0.041),
                    (0.28, 0.027),
                    (0.64, 0.024),
                    (0.67, 0.017),
                    (0.88, 0.017),
                    (0.93, 0.035),
                    (1, 0.029),
                ],
                dark,
                links,
            )
            turned(
                "damper_rod",
                a.lerp(b, 0.62),
                a.lerp(b, 0.92),
                [(0, 0.014), (1, 0.014)],
                alloy,
                links,
                14,
            )
            normal = (b - a).normalized().cross(Vector((0, 1, 0)))
            coil = [
                a.lerp(b, t)
                + 0.038
                * (normal * cos(11 * pi * t) + Vector((0, 1, 0)) * sin(11 * pi * t))
                for t in series(0.24, 0.92, 47)
            ]
            tube("coil_spring", [coil], 0.006, bronze, links, 0)
            rail(
                "upright",
                [
                    (s * 0.756, y + dy, z + dz, w, h)
                    for dy, dz, w, h in [
                        (-0.044, 0, 0.019, 0.071),
                        (-0.021, 0, 0.033, 0.096),
                        (0.023, 0, 0.033, 0.091),
                        (0.054, -0.014, 0.018, 0.069),
                    ]
                ],
                alloy,
                links,
            )
            turned(
                "bearing_carrier",
                (s * 0.723, y, z),
                (s * 0.795, y, z),
                [(0, 0.052), (0.25, 0.061), (0.63, 0.063), (0.70, 0.053), (1, 0.05)],
                dark,
                links,
                20,
            )
