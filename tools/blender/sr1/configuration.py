"""Prepare optional SR1 components in the export scene, in native vehicle coordinates."""

from math import pi, sin, cos
import bpy
from body import fascia
from geometry import group, solid, mesh, tube, patch, series


def prepare():
    objects = bpy.data.objects
    mats = bpy.data.materials
    alloy = mats["mat_trim_metal"]
    carbon = mats["mat_carbon_satin"]
    rim = mats["mat_wheel_finish"]
    dash = mats["mat_seat_upholstery"].copy()
    dash.name = "mat_dash_trim"
    objects["dash_cowl"].data.materials[0] = dash
    accent = alloy.copy()
    accent.name = "mat_wheel_accent"
    for key in ("lf", "rf", "lr", "rr"):
        wheel = objects["wheel_" + key]
        fork = group("fork_" + key, wheel)
        blade = group("blade_" + key, wheel)
        for ob in list(wheel.children):
            if ob.name.startswith(("diamond_cut_lip", "centre_lock", "nut_")):
                ob.data.materials[0] = accent
            if ob.name.startswith(("fork_", "fork_return_")) and ob.type == "MESH":
                for slot in ob.material_slots:
                    if slot.material == alloy:
                        slot.material = accent
                ob.parent = fork
        x, y, z = wheel.parent.location
        sign = 1 if x > 0 else -1
        edge, half = (0.267, 0.147) if key.endswith("r") else (0.254, 0.126)
        # Five dished directional blades share the original barrels and centre locks.
        for i in range(5):
            a = 2 * pi * i / 5
            vertices, faces = [], []
            for r, turn, w, d in [
                (0.049, -0.07, 0.35, 0.66),
                (0.094, -0.02, 0.38, 0.71),
                (0.147, 0.09, 0.30, 0.80),
                (0.196, 0.215, 0.197, 0.88),
                (edge - 0.028, 0.301, 0.145, 0.95),
                (edge - 0.008, 0.306, 0.136, 0.97),
            ]:
                for shift, depth in [
                    (-1, -0.005),
                    (-0.69, 0.002),
                    (0.37, 0.006),
                    (1, -0.006),
                    (0.98, -0.018),
                    (-0.94, -0.022),
                ]:
                    angle = a + turn + w * shift
                    vertices.append(
                        (
                            x + sign * (half * d + depth),
                            y + r * cos(angle),
                            z + r * sin(angle),
                        )
                    )
            for j in range(5):
                for k in range(6):
                    u = 6 * j + k
                    v = 6 * j + (k + 1) % 6
                    faces.append((u, v, v + 6, u + 6))
            faces += [tuple(range(5, -1, -1)), tuple(range(30, 36))]
            vane = mesh(
                "turbine_%s_%d" % (key, i),
                vertices,
                [f[::-1] for f in faces] if sign > 0 else faces,
                rim,
                blade,
                smooth_faces=False,
            )
            vane.data.materials.append(accent)
            for f in vane.data.polygons[:-2]:
                if f.index % 6 == 0:
                    f.material_index = 1
    cabin = objects["cockpit"]
    touring = group("seat_touring", cabin)
    bucket = group("seat_club", cabin)
    for ob in list(cabin.children):
        if ob.name.startswith(("seat_shell_", "seat_welt_")):
            ob.parent = touring
            copy = ob.copy()
            copy.data = ob.data.copy()
            bpy.context.collection.objects.link(copy)
            copy.parent = bucket
    upholstery = mats["mat_seat_upholstery"]
    for parent, depth in [(touring, 0.034), (bucket, 0.068)]:
        for side in (-1, 1):
            center = side * 0.338

            def cushion(u, t):
                # Rounded waterfall nose, a shallow central dish and raised thigh bolsters.
                width = 0.178 + 0.012 * sin(pi * u)
                return (
                    center + t * width,
                    -0.32 + 0.50 * u + 0.028 * t * t,
                    0.386 + 0.022 * (1 - u) + depth * abs(t) ** 3 + 0.009 * sin(pi * u),
                )

            patch(
                "seat_pan",
                cushion,
                series(0, 1, 18),
                series(-1, 1, 24),
                upholstery,
                parent,
                (0, 0, 1),
                0.055,
            )
            solid(
                "seat_pedestal",
                [
                    (center - 0.14, -0.25, 0.34),
                    (center + 0.14, -0.25, 0.34),
                    (center + 0.14, 0.15, 0.34),
                    (center - 0.14, 0.15, 0.34),
                ],
                (0, 0, 0.037),
                carbon,
                parent,
                0.012,
            )
            for t in (-0.73, 0.73):
                tube(
                    "cushion_welt",
                    [[cushion(u, t) for u in series(0.04, 0.96, 12)]],
                    0.0023,
                    mats["mat_stitch"],
                    parent,
                    1,
                )
            if parent == bucket:
                for height in [0.52, 0.57, 0.62, 0.67]:
                    path = [
                        (
                            center + t * 0.115,
                            0.15 + (height - 0.49) * 0.3 - 0.032 * t * t - 0.007,
                            height - 0.012 * t * t,
                        )
                        for t in series(-1, 1, 14)
                    ]
                    tube(
                        "backrest_quilting",
                        [path],
                        0.0024,
                        mats["mat_stitch"],
                        parent,
                        1,
                    )
    for sign in (-1, 1):
        for side in (-1, 1):
            # Sculpted shoulder and thigh restraints distinguish the deeper track shell.
            x = sign * 0.338 + side * 0.15
            solid(
                "shoulder_bolster",
                [
                    (x, 0.10, 0.51),
                    (x, 0.13, 0.73),
                    (x, 0.19, 0.83),
                    (x, -0.015, 0.76),
                    (x, -0.055, 0.58),
                ],
                (0.042 * side, 0, 0),
                mats["mat_seat_upholstery"],
                bucket,
                0.018,
            )
            tube(
                "bolster_lacing",
                [[(x, -0.05, 0.59), (x, -0.012, 0.75), (x, 0.17, 0.82)]],
                0.003,
                mats["mat_stitch"],
                bucket,
            )
    aero = objects["aero"]
    wing = group("wing_circuit", aero)
    spoiler = group("spoiler_lip", aero)
    for target, width, y, z, chord in [
        (wing, 0.84, 1.91, 0.958, 0.23),
        (spoiler, 0.68, 2.05, 0.707, 0.108),
    ]:
        # Swept airfoil with a shallow crown, rounded leading edge and tapered tips.
        vertices = []
        for i in range(31):
            t = (i - 15) / 15
            for along, h in [
                (0, 0),
                (0.12, 0.013),
                (0.57, 0.018),
                (1, 0.026),
                (0.96, 0.010),
                (0.17, -0.013),
            ]:
                vertices.append(
                    (
                        width * t,
                        y + 0.08 * t * t + along * chord * (1 - 0.24 * t * t),
                        z + h - 0.027 * t * t,
                    )
                )
        faces = [(0, 1, 2, 3, 4, 5), tuple(reversed(range(180, 186)))]
        for i in range(30):
            for k in range(6):
                faces.append(
                    (
                        i * 6 + k,
                        (i + 1) * 6 + k,
                        (i + 1) * 6 + (k + 1) % 6,
                        i * 6 + (k + 1) % 6,
                    )
                )
        mesh("airfoil_" + target.name, vertices, faces, carbon, target, bevel=0.003)
        for s in (-1, 1):
            x = s * width * 0.53
            solid(
                "pylon",
                [
                    (x, y - 0.04, 0.63),
                    (x, y + 0.075, 0.63),
                    (x, y + chord * 0.7, z),
                    (x, y + 0.02, z),
                ],
                (s * 0.021, 0, 0),
                carbon,
                target,
                0.005,
            )
    planes = group("splitter_blades", aero)
    fins = group("diffuser_strakes", aero)
    for s in (-1, 1):

        def canard(t, chord):
            p = 0.59 + 0.395 * t
            base = fascia(False, p, 0.89 - 0.32 * t, s)
            width = 0.008 + 0.066 * sin(pi * t) ** 0.76
            base.x += s * (0.19 + 0.46 * t) * (width * chord - 0.004)
            base.y -= width * chord - 0.004
            base.z += 0.011 * chord * sin(pi * t)
            return base

        patch(
            "splitter_vane",
            canard,
            series(0, 1, 30),
            series(0, 1, 5),
            carbon,
            planes,
            (0, 0, 1),
            0.006,
        )
        for p in (0.26, 0.64):
            edge = fascia(True, p, 1, s)
            exit_z = 0.141 + 0.079 * sin(pi * p) ** 1.6 + 0.019 * p
            solid(
                "venturi_strake",
                [
                    (edge.x, edge.y - 0.033, exit_z),
                    (edge.x, edge.y + 0.003, 0.102),
                    (edge.x - s * 0.015, edge.y - 0.43, 0.107),
                    (edge.x - s * 0.014, edge.y - 0.39, 0.132),
                    (edge.x - s * 0.004, edge.y - 0.13, exit_z - 0.007),
                ],
                (s * 0.012, 0, 0),
                carbon,
                fins,
                0.003,
            )
