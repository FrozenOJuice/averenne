"""Trimmed seat shells in the two original seat sockets. All dimensions are metres."""

from math import cos, sin, pi, tau
from mathutils import Vector
from geometry import series, profile, loft, mesh


def signed(x, e):
    return (1 if x >= 0 else -1) * abs(x) ** e


def build(parent, m, club):
    for side, cx in (("left", 0.338), ("right", -0.338)):

        def back_x(u):
            return profile(
                [
                    (0, 0.152),
                    (0.23, 0.164),
                    (0.55, 0.193),
                    (0.69, 0.202 if club else 0.187),
                    (0.78, 0.160),
                    (0.86, 0.100),
                    (1, 0.084),
                ],
                u,
            )

        def back_y(u):
            return 0.113 + 0.182 * u - 0.015 * sin(pi * u)

        def back_z(u):
            return 0.392 + 0.559 * u

        angles = series(0, tau, 26)[:-1]

        def cushion(name, sections, fabric, faces=angles):
            return loft(
                name + "_" + side,
                [[fn(a) for a in faces] for fn in sections],
                fabric,
                parent,
            )

        def shell(u, a):
            x = signed(cos(a), 0.68)
            y = signed(sin(a), 0.52)
            cap = profile([(0, 0.90), (0.026, 1), (0.96, 1), (1, 0.85)], u)
            return (
                cx + back_x(u) * cap * x,
                back_y(u) + 0.036 + 0.024 * y - 0.078 * abs(x) ** 3,
                back_z(u),
            )

        cushion(
            "seat_monocoque",
            [lambda a, u=u: shell(u, a) for u in series(0, 1, 24)],
            m.carbon,
        )

        def pad(u, a):
            x = signed(cos(a), 0.72)
            cap = profile(
                [
                    (0, 0.67),
                    (0.038, 0.96),
                    (0.13, 1),
                    (0.84, 1),
                    (0.97, 0.90),
                    (1, 0.66),
                ],
                u,
            )
            width = (0.102 + 0.019 * sin(pi * u)) * (1.04 if club else 1) * cap
            z = 0.422 + 0.385 * u
            back = (z - 0.392) / 0.559
            form = signed(sin(a), 0.55)
            # Flutes are pressed into the face. The seam crosses the same surface.
            pleat = (
                (0.0045 if club else 0.0028)
                * cos(tau * (4 if club else 3) * u) ** 8
                * max(0, -form)
            )
            return (
                cx + width * x,
                back_y(back) - 0.009 + 0.026 * form - 0.031 * x * x + pleat,
                z,
            )

        insert = cushion(
            "backrest_insert",
            [lambda a, u=u: pad(u, a) for u in series(0, 1, 36)],
            m.interior,
        )
        insert["leather_tint"] = (
            (0.58, 0.53, 0.49, 1) if club else (0.79, 0.74, 0.70, 1)
        )
        for sign in (-1, 1):

            def bolster(u, a):
                width = back_x(u)
                cap = 0.040 + 0.96 * max(0, sin(pi * (u - 0.012) / 0.808)) ** 0.47
                spread = (0.034 + 0.010 * sin(pi * u)) * cap
                depth = (0.048 + (0.029 if club else 0.006) * sin(pi * u)) * cap
                return (
                    cx + sign * (width * 0.84 + spread * cos(a)),
                    back_y(u) - 0.027 - 0.033 * cap + depth * sin(a),
                    back_z(u) + 0.005,
                )

            cushion(
                "lateral_bolster",
                [lambda a, u=u: bolster(u, a) for u in series(0.012, 0.82, 22)],
                m.interior,
            )

        def head(u, a):
            w = profile(
                [(0, 0.056), (0.09, 0.087), (0.55, 0.093), (0.88, 0.085), (1, 0.064)], u
            )
            return (
                cx + w * signed(cos(a), 0.66),
                0.240 + 0.040 * u + 0.028 * signed(sin(a), 0.56),
                0.811 + 0.134 * u,
            )

        cushion(
            "head_restraint",
            [lambda a, u=u: head(u, a) for u in series(0, 1, 16)],
            m.interior,
        )

        def pan(u, a):
            x = signed(cos(a), 0.70)
            cap = profile(
                [
                    (0, 0.62),
                    (0.030, 0.90),
                    (0.085, 0.98),
                    (0.20, 1),
                    (0.82, 1),
                    (0.95, 0.92),
                    (1, 0.71),
                ],
                u,
            )
            y = -0.344 + 0.505 * u
            z = (
                0.38
                + 0.018 * (1 - u)
                - 0.017 * (1 - min(1, u / 0.09)) ** 2
                + (0.050 if club else 0.031) * abs(x) ** 3
            )
            return (
                cx + 0.18 * cap * x,
                y,
                z
                + (0.015 + 0.025 * min(1, u / 0.10) + 0.003 * sin(pi * u))
                * signed(sin(a), 0.68),
            )

        cushion(
            "squab", [lambda a, u=u: pan(u, a) for u in series(0, 1, 22)], m.interior
        )
        for sign in (-1, 1):

            def thigh(u, a):
                f = 0.03 + 0.97 * max(0, sin(pi * u)) ** 0.53
                return (
                    cx + sign * (0.150 + 0.026 * f * cos(a)),
                    -0.315 + 0.427 * u,
                    0.413
                    + 0.027 * u
                    + (0.031 if club else 0.021) * f
                    + 0.030 * f * sin(a),
                )

            cushion(
                "squab_bolster",
                [lambda a, u=u: thigh(u, a) for u in series(0, 1, 18)],
                m.interior,
            )
        # Shallow perforations across the insert have the scale of punched leather.
        holes, faces = [], []
        for j in range(16):
            for k in range(-5, 6):
                angle = -pi / 2 + 0.099 * (k + 0.5 * (j % 2))
                u = 0.12 + 0.045 * j
                start = len(holes)
                for i in range(6):
                    a = tau * i / 6
                    holes.append(
                        Vector(pad(u + 0.0029 * sin(a), angle + 0.011 * cos(a)))
                        + Vector((0, -0.0018, 0))
                    )
                faces.append(tuple(range(start, start + 6)))
        mesh("perforations_" + side, holes, faces, m.carbon, parent, smooth_faces=False)
        # A sewn thread is a series of short, flat stitches on the upholstery.
        verts, faces = [], []

        def stitch(line, axis):
            for j in range(30):
                a, b = Vector(line((j + 0.10) / 30)), Vector(line((j + 0.76) / 30))
                w = Vector(axis) * 0.00080
                idx = len(verts)
                verts.extend([a - w, a + w, b + w, b - w])
                faces.append((idx, idx + 1, idx + 2, idx + 3))

        for sign in (-1, 1):
            for offset in (-0.025, 0.025):
                a = -pi / 2 + sign * (0.91 + offset)
                stitch(
                    lambda u: Vector(pad(0.045 + 0.90 * u, a)) + Vector((0, -0.001, 0)),
                    (1, 0, 0),
                )
            a = pi / 2 - sign * 0.82
            stitch(
                lambda u: Vector(pan(0.045 + 0.88 * u, a)) + Vector((0, 0, 0.0016)),
                (1, 0, 0),
            )
        mesh("tailoring_" + side, verts, faces, m.seat_seam, parent, smooth_faces=False)
        for dx in (-0.105, 0.105):
            rail = [
                (cx + dx + x, y, z)
                for y in [-0.268]
                for x, z in [
                    (-0.013, 0.324),
                    (0.013, 0.324),
                    (0.019, 0.352),
                    (-0.019, 0.352),
                ]
            ]
            loft(
                "seat_runner_" + side,
                [rail, [(x, 0.164, z) for x, y, z in rail]],
                m.carbon,
                parent,
            )


def grade_inserts(root, upholstery):
    """Keep insert dye variations relative to the configurable upholstery colour."""
    tree = upholstery.node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    color = tree.nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Leather"
    # The glTF exporter recognises the RGBA Mix node and maps its colour
    # attribute to COLOR_0, the channel sampled by the browser's PBR material.
    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1
    first = next(sock for sock in mix.inputs if sock.identifier == "A_Color")
    second = next(sock for sock in mix.inputs if sock.identifier == "B_Color")
    first.default_value = upholstery.diffuse_color
    tree.links.new(color.outputs["Color"], second)
    tree.links.new(
        next(sock for sock in mix.outputs if sock.type == "RGBA"),
        shader.inputs["Base Color"],
    )
    for ob in root.children_recursive:
        if ob.type == "MESH" and upholstery in list(ob.data.materials):
            attr = ob.data.color_attributes.new(
                name="Leather", type="BYTE_COLOR", domain="POINT"
            )
            rgba = ob.get("leather_tint", (1, 1, 1, 1))
            for entry in attr.data:
                entry.color = rgba
