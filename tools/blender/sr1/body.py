"""SR1 exterior master sections, panel boundaries, canopy and fascia."""

from math import cos, sin, exp, sqrt, pi
from mathutils import Vector
from geometry import group, patch, solid, tube, series, mix, profile, smooth

NOSE, TAIL = -2.28, 2.27
AXLES = (-1.35, 1.35)
WIDTH = [
    (NOSE, 0.837),
    (-1.88, 0.951),
    (-1.38, 0.983),
    (-0.92, 0.947),
    (-0.25, 0.917),
    (0.5, 0.933),
    (1.3, 0.99),
    (1.7, 0.986),
    (TAIL, 0.919),
]
DECK = [
    (NOSE, 0.456),
    (-1.97, 0.489),
    (-1.38, 0.568),
    (-0.88, 0.64),
    (-0.38, 0.655),
    (0.45, 0.686),
    (1.2, 0.738),
    (1.66, 0.736),
    (2.07, 0.716),
    (TAIL, 0.731),
]
SHOULDER = [
    (NOSE, 0.491),
    (-1.93, 0.632),
    (-1.4, 0.797),
    (-1.12, 0.754),
    (-0.65, 0.673),
    (-0.12, 0.671),
    (0.38, 0.706),
    (0.85, 0.784),
    (1.34, 0.831),
    (1.75, 0.798),
    (TAIL, 0.718),
]


def width(y):
    return profile(WIDTH, y)


def deck(y):
    return profile(DECK, y)


def crest(y):
    return profile(SHOULDER, y)


def plan_y(y, p):
    return (
        y
        + 0.32 * p**2.3 * (1 - smooth(NOSE, -1.82, y))
        - 0.16 * p**3 * smooth(1.85, TAIL, y)
    )


def upper(y, p, s=1):
    # The fender peak sits inboard of a rolled shoulder. The inner trough
    # separates the bonnet highlight from the crown without an applied crease.
    h = profile(
        [
            (0, deck(y)),
            (0.09, deck(y) - 0.0004),
            (0.31, deck(y) - 0.007),
            (0.51, deck(y) - 0.017),
            (0.68, mix(deck(y), crest(y), 0.35)),
            (0.82, crest(y) - 0.003),
            (0.88, crest(y)),
            (0.95, crest(y) - 0.015),
            (1, crest(y) - 0.058),
        ],
        p,
    )
    return (s * p * width(y), plan_y(y, p), h)


def wheel_edge(y):
    base = 0.154 + 0.016 * smooth(0.1, 1.85, y)
    for axle, r, zc in [(-1.35, 0.375, 0.345), (1.35, 0.392, 0.36)]:
        d = abs(y - axle)
        if d < r:
            return zc + sqrt(max(0, r * r - d * d))
        if d < r + 0.024:
            return mix(zc, base, smooth(r, r + 0.024, d))
    return base


def flank(y, v, s):
    x, yp, top = upper(y, 1)
    bot = wheel_edge(y) + 0.112 * smooth(1.80, TAIL, y)
    # Trim a full-height flank at the arch. Basing its curvature on the cut
    # edge itself pinches the moving highlight at the tyre's tangencies.
    z = mix(top, bot, v)
    rocker = 0.154 + 0.016 * smooth(0.1, 1.85, y) + 0.112 * smooth(1.8, TAIL, y)
    span = top - rocker
    depth = (top - z) / span
    x += span * (0.14 * sin(pi * depth) - 0.12 * depth - 0.105 * sin(pi * depth) ** 3)
    return x * s, yp, z


def arch_stations(axle, r, start, end):
    """Distribute rows by arc angle at the near-vertical sides of the opening."""
    outer = r + 0.024
    return (
        series(start, axle - outer, 20)[:-1]
        + series(axle - outer, axle - r, 7)[:-1]
        + [axle - r * cos(a) for a in series(0, pi, 88)[:-1]]
        + series(axle + r, axle + outer, 7)[:-1]
        + series(axle + outer, end, 20)
    )


def boundaries(v):
    return [NOSE, mix(-0.848, -0.72, v), 0.69 - 0.47 * v + 0.07 * sin(pi * v), TAIL]


def build_shell(asm, m):
    body = asm["body"]
    for s, side in [(1, "left"), (-1, "right")]:
        pivot = group("door_" + side, body, (s * 0.903, -0.84, 0.52))
        pivot["open_angle_deg"] = -s * 52.0
        asm["door_" + side] = pivot

        def cabin_cut(y):
            return 0.704 * smooth(-1.17, -0.84, y) * (1 - smooth(1.16, 1.66, y))

        def bonnet_width(y):
            return (
                0.39 + 0.31 * smooth(-2.14, -1.66, y) + 0.058 * smooth(-1.66, -0.85, y)
            )

        def deck_panel(name, point, nu, nv, parent=body):
            return patch(
                name + "_" + side,
                point,
                series(0, 1, nu),
                series(0, 1, nv),
                m.paint,
                parent,
                (0, 0, 1),
            )

        deck_panel("nose_cap", lambda t, v: upper(mix(NOSE, -2.141, t), v, s), 18, 50)
        # The shut line is a real gap between independently selectable skins.
        for start, end, duct in [
            (-2.138, -1.76, False),
            (-1.76, -1.205, True),
            (-1.205, -0.849, False),
        ]:

            def cap(t, p):
                y = mix(start, end, t)
                u = mix(cabin_cut(y), bonnet_width(y) - 0.002, p)
                return upper(y, u, s)

            if not duct:
                deck_panel("bonnet_" + ("nose" if start < -2 else "cowl"), cap, 30, 36)
            else:
                for i, part in enumerate(
                    ("centre", "inner_return", "channel", "outer_return", "shoulder")
                ):

                    def channel(t, v):
                        center = 0.48 + 0.235 * t - 0.06 * t * t
                        span = 0.006 + 0.075 * sin(pi * t) ** 0.88
                        bands = (
                            0,
                            center - span,
                            center - 0.63 * span,
                            center + 0.32 * span,
                            center + span,
                            1,
                        )
                        depth = (0, 0, 0.024, 0.028, 0, 0)
                        x, y, z = cap(t, mix(bands[i], bands[i + 1], v))
                        return (
                            x,
                            y,
                            z - mix(depth[i], depth[i + 1], v) * sin(pi * t) ** 0.9,
                        )

                    ob = deck_panel("bonnet_" + part, channel, 50, 16)
                    if i == 2:
                        ob.data.materials[0] = m.duct

            def wing(t, p):
                y = mix(start, end, t)
                return upper(y, mix(bonnet_width(y) + 0.002, 1, p), s)

            deck_panel("fender_crown_" + str(round(-1000 * start)), wing, 40, 25)
        # Door shoulders carry the glass and outer skin together at the hinge.
        for name, a, b, parent in (
            ("door_crown", -0.846, 0.689, pivot),
            ("quarter_crown", 0.692, TAIL, body),
        ):

            def crown(t, p):
                y = mix(a, b, t)
                return upper(y, mix(cabin_cut(y), 1, p), s)

            deck_panel(name, crown, 82, 35, parent)
        for k, part in enumerate(("front_wing", "door_skin")):

            def point(t, v):
                cuts = boundaries(v)
                y = mix(
                    cuts[k] + (0.002 if k else 0),
                    cuts[k + 1] - (0.002 if k < 2 else 0),
                    t,
                )
                if k == 0:
                    fixed = -0.942
                    y = (
                        t
                        if t <= fixed
                        else mix(fixed, cuts[1] - 0.002, (t - fixed) / (-0.848 - fixed))
                    )
                return flank(y, v, s)

            patch(
                part + "_" + side,
                point,
                arch_stations(-1.35, 0.375, NOSE, -0.848)
                if k == 0
                else series(0, 1, 48),
                series(0, 1, 24),
                m.paint,
                pivot if k == 1 else body,
                (s, 0, 0),
                0.006,
            )

        # Matched parameter rows cut the mouth, shoulder and return into
        # distinct surfaces. The dark throat has a clean geometry boundary.
        def intake_rows(v):
            start = boundaries(v)[2] + 0.002
            opening = 0.004 + 0.171 * sin(pi * v) ** 1.45
            return [
                start,
                start + 0.014,
                start + 0.031,
                start + 0.031 + opening,
                start + 0.092 + opening,
                0.932,
                TAIL,
            ]

        depths = [0, 0.004, 0.068, 0.089, 0.055, 0, 0]
        for i, (label, count) in enumerate(
            (
                ("intake_edge", 3),
                ("intake_return", 5),
                ("intake_throat", 9),
                ("intake_fairing", 7),
                ("haunch_sweep", 20),
                ("rear_quarter", 110),
            )
        ):

            def quarter(t, v):
                rows = intake_rows(v)
                yy = t if label == "rear_quarter" else mix(rows[i], rows[i + 1], t)
                depth = (
                    mix(depths[i], depths[i + 1], smooth(0, 1, t)) * sin(pi * v) ** 1.20
                )
                x, yp, z = flank(yy, v, s)
                return x - s * depth, yp, z

            patch(
                label + "_" + side,
                quarter,
                arch_stations(1.35, 0.392, 0.932, TAIL)
                if label == "rear_quarter"
                else series(0, 1, count),
                series(0, 1, 34),
                m.duct if i in (1, 2) else m.paint,
                body,
                (s, 0, 0),
            )
        # A deep liner turns the fender edge into the wheelhouse.
        for axle, corner in zip(AXLES, ("f", "r")):
            r = 0.375 if axle < 0 else 0.392

            def lining(y, t):
                x, yp, z = flank(y, 1, s)
                xx = mix(x, s * 0.634, t)
                # Follow the descending inner bonnet. A level arch barrel
                # reaches above the low deck even when the tyre fits its crown.
                roof_z = upper(y, min(abs(xx) / width(y), 1))[2] - 0.019
                return xx, yp, min(z - 0.002 * t, roof_z) if t else z

            patch(
                "arch_liner_" + side + "_" + corner,
                lining,
                arch_stations(axle, r, axle - r - 0.026, axle + r + 0.026),
                series(0, 1, 12),
                m.duct,
                body,
                (0, 0, -1),
            )

            # The inboard bulkhead prevents a line of sight through the car
            # above the tyre in true side elevation.
            def bulkhead(y, v):
                xx, yp, zz = lining(y, 1)
                return xx, yp, mix(0.126, zz, v)

            patch(
                "wheelhouse_back_" + side + "_" + corner,
                bulkhead,
                arch_stations(axle, r, axle - r - 0.026, axle + r + 0.026),
                [0, 1],
                m.duct,
                asm["chassis"],
                (s, 0, 0),
                0.004,
            )

        def sill(t, v):
            y = mix(-0.956, 0.937, t)
            x, yp, z = flank(y, 1, s)
            x = abs(x)
            ext = 0.034 + 0.029 * sin(pi * t) ** 0.8
            xx, zz = [
                (x - 0.01, z + 0.033),
                (x + ext, z + 0.021 + 0.026 * t**3),
                (x + ext + 0.006, 0.118),
                (x - 0.04, 0.112),
            ][v]
            return s * xx, yp, zz

        patch(
            "rocker_blade_" + side,
            sill,
            series(0, 1, 52),
            range(4),
            m.carbon,
            asm["aero"],
            (s, 0, 0),
            0.005,
        )
    solid(
        "underfloor",
        [
            (-0.72, -2.14, 0.145),
            (0.72, -2.14, 0.145),
            (0.77, 2.09, 0.145),
            (-0.77, 2.09, 0.145),
        ],
        (0, 0, -0.024),
        m.carbon,
        asm["chassis"],
        0.012,
    )


# Rows mark windscreen foot, headers, sail and engine-cover transitions.
CAB = [
    (-1.18, 0.604, 0.62, 0.631),
    (-0.91, 0.677, 0.637, 0.761),
    (-0.56, 0.72, 0.585, 0.972),
    (-0.29, 0.747, 0.548, 1.109),
    (-0.09, 0.753, 0.551, 1.152),
    (0.25, 0.751, 0.553, 1.16),
    (0.48, 0.748, 0.527, 1.134),
    (0.76, 0.752, 0.488, 1.043),
    (1.12, 0.764, 0.425, 0.912),
    (1.51, 0.71, 0.355, 0.784),
    (1.69, 0.59, 0.32, 0.741),
]


def cab(y):
    return [profile([(row[0], row[i]) for row in CAB], y) for i in (1, 2, 3)]


def roof(y, p, s):
    base, w, h = cab(y)
    bend = 0.19 * (1 - smooth(-1.18, -0.03, y)) + 0.085 * smooth(0.25, 1.65, y)
    yp = y + bend * p * p
    z = h - (0.009 + 0.032 * smooth(-1.18, -0.35, y)) * p**2.4
    # Seat the front edge on the actual bonnet rather than a planar header.
    if y < -0.90:
        foot = upper(-1.18 + 0.19 * p * p, 0.62 * p / width(-1.18 + 0.19 * p * p))[2]
        z += (foot - 0.003 - (0.631 - 0.009 * p**2.4)) * (1 - smooth(-1.18, -0.90, y))
    if y > 1.20:
        landing = upper(yp, w * p / width(yp))[2] + 0.003
        z = mix(z, landing, smooth(1.20, 1.69, y))
    return s * w * p, yp, z


def sideglass(y, v, s):
    base, w, h = cab(y)
    x, yp, z = roof(y, 1, 1)
    foot_y = y + 0.19 * (1 - smooth(-1.18, -0.03, y)) + 0.085 * smooth(0.25, 1.65, y)
    foot = upper(min(foot_y, TAIL), min(base / width(foot_y), 1), 1)
    xx = mix(x, base, v) + 0.013 * sin(pi * v)
    height = mix(z, foot[2] - 0.002, v)
    if y > 1.15:
        landing = upper(foot_y, xx / width(foot_y))[2] + 0.002
        height = mix(height, landing, smooth(1.15, 1.69, y))
    return (
        s * xx,
        mix(yp, foot_y, v),
        height,
    )


def build_canopy(asm, m):
    for s, side in [(1, "left"), (-1, "right")]:
        for label, a, b, mat in [
            ("windscreen", -1.18, -0.255, m.glass),
            ("roof", -0.255, 0.425, m.paint),
            ("backlight", 0.425, 1.69, m.backglass),
        ]:
            patch(
                label + "_" + side,
                lambda y, p: roof(y, p, s),
                series(a, b, 42),
                series(0, 1, 22),
                mat,
                asm["body"],
                (0, 0, 1),
            )
        # Rail and sail share the exact windshield edge. The quarter light
        # narrows to a point ahead of the rear buttress.
        for label, a, b, mat in [
            ("a_pillar", -1.18, -1.09, m.paint),
            ("door_glass", -1.09, 0.375, m.glass),
            ("division_post", 0.375, 0.409, m.seal),
            ("quarter_light", 0.409, 0.81, m.glass),
            ("flying_sail", 0.81, 1.69, m.paint),
        ]:
            parent = asm["door_" + side] if label == "door_glass" else asm["body"]

            def side_patch(t, v):
                cut = lambda y: (
                    y
                    + (0.22 if y == 0.81 else -0.055 if y in (0.375, 0.409) else 0) * v
                )
                return sideglass(mix(cut(a), cut(b), t), v, s)

            patch(
                label + "_" + side,
                side_patch,
                series(0, 1, 42),
                series(0, 1, 12),
                mat,
                parent,
                (s, 0, 0.3),
            )

        # A painted cant rail tapers to the base of the screen.
        def rail(y, t):
            return roof(y, mix(0.924, 1, t), s) if t <= 1 else sideglass(y, 0.065, s)

        patch(
            "cant_rail_" + side,
            lambda y, t: Vector(rail(y, t)) + Vector((s * 0.001, 0, 0.002)),
            series(-1.17, 1.62, 105),
            [0, 0.45, 1, 2],
            m.paint,
            asm["body"],
            (0, 0, 1),
            0.002,
        )
        tube(
            "glass_sill_" + side,
            [[sideglass(y, 0.988, s) for y in series(-1.12, 1.12, 80)]],
            0.005,
            m.seal,
            asm["body"],
        )
    # Distinct parallel heat-extraction blades across the rear backlight.
    for i in range(6):
        y = 0.99 + i * 0.094

        def louver(p, v):
            x, yp, z = roof(y + 0.038 * v, abs(p) * 0.93, 1 if p >= 0 else -1)
            return x, yp, z + 0.014 + 0.009 * v

        patch(
            "deck_louver_%02d" % i,
            louver,
            series(-1, 1, 36),
            [0, 1],
            m.carbon,
            asm["body"],
            (0, 0, 1),
            0.005,
        )


def fascia(rear, p, v, s):
    y = TAIL if rear else NOSE
    x, yp, z = upper(y, p, s)
    ex, ey, ez = flank(y, v, s)
    low = (
        (wheel_edge(y) + 0.112 if rear else 0.133)
        + (0.050 if rear else 0.018) * (1 - p * p)
        + (0 if rear else 0.021 * p * p)
    )
    z = mix(z, low, v)
    x += (ex - s * width(y)) * p
    yp += (
        (1 if rear else -1) * (0.041 * (1 - exp(-v * 15)) - 0.122 * v * v) * (1 - p * p)
    )
    if not rear:
        z += sin(pi * v) * (
            0.048 * sin(pi * p) ** 2
            - 0.033 * exp(-((p / 0.23) ** 2))
            - 0.045 * exp(-(((p - 0.66) / 0.15) ** 2))
        )
    else:
        z += 0.062 * sin(pi * v) * (sin(pi * p) ** 2 - 0.80 * exp(-((p / 0.32) ** 2)))
    return Vector((x, yp, z))


def build_ends(asm, m):
    for rear in [False, True]:
        end = "rear" if rear else "front"
        n = 1 if rear else -1
        v1, v2 = (0.32, 0.79) if rear else (0.35, 0.905)
        for s, side in [(1, "left"), (-1, "right")]:
            suf = "_" + end + "_" + side
            point = lambda p, v: fascia(rear, p, v, s)
            for tag, a, b in [("brow", 0, v1), ("valance", v2, 1)]:
                patch(
                    tag + suf,
                    point,
                    series(0, 1, 64),
                    series(a, b, 10),
                    m.paint,
                    asm["body"],
                    (0, n, 0),
                )

            def columns(v):
                t = (v - v1) / (v2 - v1)
                if rear:
                    return [0, 0.004, 0.961 - 0.093 * t, 1]
                return [
                    0,
                    0.016 + 0.012 * t,
                    0.585 - 0.148 * t,
                    0.653 - 0.14 * t,
                    0.959 - 0.052 * t,
                    1,
                ]

            for k in range(len(columns(v1)) - 1):
                is_open = k % 2 == 1

                def well(t, v):
                    c = columns(v)
                    p = mix(c[k], c[k + 1], t)
                    pos = point(p, v)
                    if is_open:
                        # Continuous rolled inlet lip around a truly recessed back.
                        d = min(
                            (t * (c[k + 1] - c[k])),
                            (1 - t) * (c[k + 1] - c[k]),
                            (v - v1) * 0.43,
                            (v2 - v) * 0.43,
                        )
                        pos.y -= n * (0.087 if rear else 0.104) * smooth(0, 0.032, d)
                    return pos

                patch(
                    ("inlet" if is_open else "bridge") + str(k) + suf,
                    well,
                    series(0, 1, 44 if is_open else 10),
                    series(v1, v2, 22),
                    m.duct if is_open else m.paint,
                    asm["body"],
                    (0, n, 0),
                )
                if is_open:
                    # Staggered perforations lie on the back wall of each mouth.
                    cells = []
                    rows = 5
                    cols = 29 if rear else (19 if k == 1 else 9)
                    for row in range(rows):
                        for col in range(cols - 1):
                            ct = 0.055 + (col + 0.5 * (row % 2)) * 0.90 / (cols - 1)
                            cv = mix(v1 + 0.10, v2 - 0.09, (row + 0.5) / rows)
                            loop = []
                            for angle in series(0, 2 * pi, 6):
                                q = well(
                                    ct + 0.44 / cols * cos(angle),
                                    cv + 0.024 * sin(angle),
                                )
                                q.y += n * 0.005
                                loop.append(q)
                            cells.append(loop)
                    tube(
                        "inlet_mesh_" + str(k) + suf,
                        cells,
                        0.0016,
                        m.grille,
                        asm["body"],
                        1,
                    )
                    slats = []
                    for v in series(v1 + 0.10, v2 - 0.09, 2 if rear else 3):
                        pts = []
                        for t in series(0.045, 0.955, 35):
                            pos = well(t, v)
                            pos.y += n * 0.009
                            pts.append(pos)
                        slats.append(pts)
                    tube(
                        "grille_fins_" + str(k) + suf,
                        slats,
                        0.0045,
                        m.grille,
                        asm["body"],
                    )

            # Front splitter and diffuser share a fitted planform with the bumper.
            def splitter(p, v):
                pos = point(p, 1)
                pos.y += n * mix(-0.08, 0.042 * (1 - 0.65 * p**3), v)
                pos.x += s * 0.012 * p * v
                pos.z += (
                    (-0.055 - 0.068 * (1 - p * p) if rear else -0.008)
                    - 0.014 * v
                    + 0.007 * (1 - p)
                )
                return pos

            patch(
                "lower_lip" + suf,
                splitter,
                series(0, 1, 60),
                [0, 0.65, 1],
                m.carbon,
                asm["aero"],
                (0, 0, 1),
                0.013,
            )
            if rear:

                def stripe(p, v):
                    pos = point(p, 0.13 + 0.055 * p**2 + 0.036 * v)
                    pos.y += n * 0.003
                    return pos

                patch(
                    "lamp_mask" + suf,
                    lambda p, v: stripe(p, v),
                    series(0.055, 0.988, 62),
                    [-0.8, 1.6],
                    m.lens,
                    asm["body"],
                    (0, 1, 0),
                    0.001,
                )
                for a, b in [(0.075, 0.71), (0.726, 0.963)]:
                    patch(
                        "tail_ribbon_" + str(round(a * 100)) + suf,
                        lambda p, v: stripe(p, v) + Vector((0, 0.002, 0)),
                        series(a, b, 40),
                        [0, 1],
                        m.red,
                        asm["body"],
                        (0, 1, 0),
                    )
                for j, p in enumerate((0.22, 0.46, 0.73)):
                    pos = point(p, 1)
                    x, yy, z = pos
                    solid(
                        "diffuser_fence_" + str(j) + suf,
                        [
                            (x, yy + 0.005, z - 0.065),
                            (x, yy + 0.032, 0.125),
                            (x, yy - 0.35, 0.115),
                            (x, yy - 0.46, z - 0.09),
                        ],
                        (s * 0.01, 0, 0),
                        m.carbon,
                        asm["aero"],
                        0.002,
                    )
            else:
                # Return the outboard end of the light over the shoulder.
                def lamp(t, v):
                    p = 0.953 - 0.068 * t + 0.020 * sin(pi * t) ** 0.6 * v
                    yy = NOSE + 0.342 * t
                    x, yp, z = upper(yy, p, s)
                    return Vector((x, yp, z + 0.0025))

                patch(
                    "headlamp" + suf,
                    lamp,
                    series(0, 1, 48),
                    [0, 1],
                    m.lens,
                    asm["body"],
                    (0, 0, 1),
                    0.002,
                )
                tube(
                    "light_return" + suf,
                    [
                        [
                            lamp(t, 0.37) + Vector((0, 0, 0.002))
                            for t in series(0.02, 0.98, 42)
                        ]
                    ],
                    0.0035,
                    m.white,
                    asm["body"],
                )
        if not rear:
            for s in [1, -1]:
                badge = []
                for p, yy in [
                    (0.001, -2.135),
                    (0.038, -2.075),
                    (0.028, -2.07),
                    (0.002, -2.105),
                ]:
                    x, yp, z = upper(yy, p, s)
                    badge.append((x, yp, z + 0.003))
                solid(
                    "nose_badge_" + ("l" if s > 0 else "r"),
                    badge,
                    (0, 0, 0.002),
                    m.alloy,
                    asm["body"],
                    0.0008,
                )


def lamps_and_valance(asm, m):
    for s, side in [(1, "left"), (-1, "right")]:

        def lens(t, v):
            p = mix(0.48, 0.966, t)
            mid = 0.156 - 0.056 * sin(pi * t) + 0.060 * t**4
            half = 0.072 * (0.26 + 0.74 * sin(pi * t) ** 0.55)
            pos = fascia(False, p, mid + half * v, s)
            pos.y -= 0.004
            return pos

        patch(
            "optical_recess_" + side,
            lens,
            series(0, 1, 68),
            series(-1, 1, 9),
            m.lens,
            asm["body"],
            (0, -1, 0),
            0.003,
        )
        # The upper blade remains legible head-on; the shorter return and
        # three optical modules give the corner a second depth plane.
        for j, (a, b, v, r) in enumerate(
            ((0.025, 0.971, -0.56, 0.0043), (0.66, 0.968, 0.63, 0.003))
        ):
            path = [lens(t, v) + Vector((0, -0.002, 0)) for t in series(a, b, 42)]
            tube("optic_trace_" + str(j) + "_" + side, [path], r, m.white, asm["body"])

        def light_corner(t):
            p = mix(0.48 + (0.966 - 0.48) * 0.971, 0.953, t)
            v = mix(0.174, 0, t)
            pos = fascia(False, p, v, s)
            pos.y -= 0.003 * (1 - t)
            pos.z += 0.003 * t
            return pos

        tube(
            "optic_corner_" + side,
            [[light_corner(t) for t in series(0, 1, 18)]],
            0.0038,
            m.white,
            asm["body"],
        )
        for j in range(3):
            t = 0.21 + j * 0.135
            patch(
                "optic_module_%d_" % j + side,
                lambda a, b: lens(t + 0.061 * a, b) + Vector((0, -0.0035, 0)),
                series(0, 1, 6),
                [0.02, 0.65],
                m.projector,
                asm["body"],
                (0, -1, 0),
                0.002,
            )

        # Under the overhanging transom, the diffuser tunnels rise inboard
        # around two metal-lined exhaust outlets.
        def ramp(p, v):
            pos = fascia(True, p, 1, s)
            pos.y += mix(-0.36, 0.018, v)
            pos.z -= mix(0.04, 0.094 - 0.046 * p * p, v)
            return pos

        patch(
            "venturi_tray_" + side,
            ramp,
            series(0, 1, 40),
            series(0, 1, 10),
            m.carbon,
            asm["aero"],
            (0, 0, -1),
            0.009,
        )

        def outlet(theta, v):
            c, h = cos(theta), sin(theta)
            x = 0.536 + 0.093 * (1 if c > 0 else -1) * abs(c) ** 0.67 + 0.012 * h
            z = 0.266 + 0.041 * (1 if h > 0 else -1) * abs(h) ** 0.72
            return (
                s * (x + 0.008 * v * cos(theta)),
                2.212 + 0.067 * v,
                z + 0.006 * v * sin(theta),
            )

        patch(
            "exhaust_tip_" + side,
            outlet,
            series(0, 2 * pi, 60),
            [0, 0.84, 1],
            m.alloy,
            asm["aero"],
            (0, 0, -1),
            0.005,
        )
        patch(
            "exhaust_throat_" + side,
            lambda a, v: outlet(a, -v),
            series(0, 2 * pi, 60),
            [0, 1.6],
            m.duct,
            asm["aero"],
            (0, 0, 1),
        )

        # Compact, dark nostrils on the engine deck anchor the trailing shoulders.
        def gill(t, v):
            y = mix(1.42, 1.94, t)
            p = 0.614 + 0.049 * t + 0.055 * sin(pi * t) ** 0.65 * v
            x, yp, z = upper(y, p, s)
            return x, yp, z + 0.002

        patch(
            "engine_outlet_" + side,
            gill,
            series(0, 1, 52),
            series(0, 1, 6),
            m.duct,
            asm["body"],
            (0, 0, 1),
        )
    import bpy
    from geometry import attach

    data = bpy.data.curves.new("transom_wordmark", "FONT")
    data.body = "A V E R E N N E"
    data.align_x = "CENTER"
    data.align_y = "CENTER"
    data.size = 0.047
    data.extrude = 0.0007
    data.materials.append(m.alloy)
    ob = attach(bpy.data.objects.new("transom_wordmark", data), asm["body"])
    pos = fascia(True, 0, 0.24, 1)
    ob.location = (0, pos.y + 0.008, pos.z)
    ob.rotation_euler = (pi / 2, 0, pi)
