"""Prepare optional SR1 components in the export scene, in native vehicle coordinates."""

from math import pi, sin, cos
import bpy
from body import fascia
from geometry import group, solid, mesh, patch, series


def prepare():
    objects = bpy.data.objects
    mats = bpy.data.materials
    alloy = mats["mat_trim_metal"]
    carbon = mats["mat_carbon_satin"]
    rim = mats["mat_wheel_finish"]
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
