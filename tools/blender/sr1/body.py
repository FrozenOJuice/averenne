"""SR1 exterior master sections, panel boundaries, canopy and fascia."""

from math import cos, sin, exp, sqrt, pi
from mathutils import Vector
from geometry import group, mesh, patch, solid, tube, series, mix, profile, smooth

NOSE, TAIL = -2.28, 2.27
AXLES = (-1.35, 1.35)
WIDTH = [
    (NOSE, 0.819),
    (-1.88, 0.951),
    (-1.38, 0.983),
    (-0.92, 0.947),
    (-0.25, 0.902),
    (0.5, 0.946),
    (1.3, 1.002),
    (1.7, 0.986),
    (TAIL, 0.919),
]
DECK = [
    (NOSE, 0.456),
    (-1.97, 0.572),
    (-1.38, 0.701),
    (-0.88, 0.699),
    (-0.38, 0.691),
    (0.45, 0.686),
    (1.2, 0.738),
    (1.66, 0.736),
    (2.01, 0.733),
    (2.18, 0.740),
    (TAIL, 0.748),
]
SHOULDER = [
    (NOSE, 0.491),
    (-1.93, 0.632),
    (-1.38, 0.781),
    (-1.10, 0.749),
    (-0.65, 0.673),
    (-0.12, 0.671),
    (0.38, 0.706),
    (0.85, 0.784),
    (1.34, 0.831),
    (1.75, 0.803),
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
        + 0.32 * p**2.6 * (1 - smooth(NOSE, -1.43, y))
        - 0.217 * p**3 * smooth(1.85, TAIL, y)
    )


def upper(y, p, s=1):
    shoulder = crest(y)
    rear_section = (
        mix(deck(y), shoulder + 0.022, sin(0.5 * pi * p) ** 2) - 0.071 * p**12
    )
    # The bonnet is a crowned sheet with an independent outer fender rail.
    # A cubic longitudinal rail levels into the cowl; the transverse curvature
    # stays negative across the central sheet even directly between the tyres.
    t = min(1, (y - NOSE) / 1.26)
    spine = (
        (1 - t) ** 3 * 0.489
        + 3 * (1 - t) ** 2 * t * 0.659
        + 3 * (1 - t) * t * t * 0.786
        + t**3 * 0.764
    )
    sheet = spine - 0.045 * p * p
    rail = max(0, min(1, (p - 0.51) / 0.42))
    rail = rail**3 * (10 - 15 * rail + 6 * rail * rail)
    forebody = mix(sheet, shoulder + 0.007 + 0.012 * p**10, rail) - 0.064 * p**17
    h = mix(forebody, rear_section, smooth(-1.07, -0.63, y))
    # Round the top into the flank by shortening the last transverse tangent.
    # The outside edge, arch station and door datum remain fixed.
    x = width(y) * (p + 0.64 * p**13 * (1 - p))
    return (s * x, plan_y(y, p), h)


def arch_station(physical_y):
    # Invert the swept plan of the outer skin before cutting the arch.
    lo, hi = NOSE, TAIL
    for _ in range(36):
        mid = (lo + hi) * 0.5
        if plan_y(mid, 1) < physical_y:
            lo = mid
        else:
            hi = mid
    return (lo + hi) * 0.5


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
    bot = wheel_edge(yp) + 0.112 * smooth(1.80, TAIL, y)
    # Trim a full-height flank at the arch. Basing its curvature on the cut
    # edge itself pinches the moving highlight at the tyre's tangencies.
    z = mix(top, bot, v)
    rocker = 0.154 + 0.016 * smooth(0.1, 1.85, y) + 0.112 * smooth(1.8, TAIL, y)
    span = top - rocker
    depth = (top - z) / span
    x += span * (0.13 * sin(pi * depth) - 0.12 * depth)
    # A concave draw behind the front axle deepens towards the intake. The
    # shoulder and lower return remain convex, so a strip light traces both.
    draw = smooth(-1.02, -0.48, y) * (1 - smooth(0.68, 1.11, y))
    x -= draw * 0.56 * depth**2 * (1 - depth) ** 2
    return x * s, yp, z


def arch_stations(axle, r, start, end):
    """Distribute rows by arc angle at the near-vertical sides of the opening."""
    outer = r + 0.024
    physical = (
        series(plan_y(start, 1), axle - outer, 20)[:-1]
        + series(axle - outer, axle - r, 7)[:-1]
        + [axle - r * cos(a) for a in series(0, pi, 88)[:-1]]
        + series(axle + r, axle + outer, 7)[:-1]
        + series(axle + outer, plan_y(end, 1), 20)
    )
    return [start, *(arch_station(y) for y in physical[1:-1]), end]


def boundaries(v):
    return [
        NOSE,
        mix(-0.848, -0.72, v),
        0.69 - 0.47 * smooth(0, 1, v) + 0.083 * sin(pi * v),
        TAIL,
    ]


def build_shell(asm, m):
    body = asm["body"]
    for s, side in [(1, "left"), (-1, "right")]:
        pivot = group("door_" + side, body, (s * 0.903, -0.84, 0.52))
        pivot["open_angle_deg"] = -s * 52.0
        asm["door_" + side] = pivot

        def cabin_cut(y):
            return 0.704 * smooth(-1.17, -0.84, y) * (1 - smooth(1.16, 1.66, y))

        def bonnet_width(y):
            t = min(1, max(0, (y + 2.14) / 1.29))
            return 0.54 + 0.221 * (1 - (1 - t) ** 3)

        def deck_panel(name, point, nu, nv, parent=body):
            us, vs = series(0, 1, nu), series(0, 1, nv)
            panel = patch(
                name + "_" + side,
                point,
                us,
                vs,
                m.paint,
                parent,
                (0, 0, 1),
            )

            # Sample the tangent plane on the master section. Adjacent skins use
            # the same limit normal even when their tessellations and origins differ.
            normals = []
            step = 0.0001
            for u in us:
                for v in vs:
                    du = Vector(point(min(1, u + step), v)) - Vector(
                        point(max(0, u - step), v)
                    )
                    dv = Vector(point(u, min(1, v + step))) - Vector(
                        point(u, max(0, v - step))
                    )
                    normal = du.cross(dv).normalized()
                    normals.append(tuple(normal if normal.z >= 0 else -normal))
            panel.data.normals_split_custom_set_from_vertices(normals)
            return panel

        # The wings now run continuously from the lamp to the door shut line.
        # Only the bonnet's perimeter has a gap. The frontal band beneath it
        # meets the wings on the same section and tangent plane.
        def cap(t, p):
            arc = 0.101 * (1 - cos(0.5 * pi * p)) ** 3
            y = mix(-2.138 + arc, -0.849, t)
            u = mix(sin(0.5 * pi * p), p, smooth(-2.03, -1.80, y))
            return upper(y, mix(cabin_cut(y), bonnet_width(y) - 0.002, u), s)

        def nose(t, p):
            arc = 0.101 * (1 - cos(0.5 * pi * p)) ** 3
            y = mix(NOSE, -2.141 + arc, t)
            u = mix(sin(0.5 * pi * p), p, smooth(-2.03, -1.80, y))
            return upper(y, u * bonnet_width(y), s)

        def wing(t, p):
            y = mix(NOSE, -0.849, t)
            gap = 0.002 * smooth(-2.046, -2.037, y)
            return upper(y, mix(bonnet_width(y) + gap, 1, p), s)

        deck_panel("nose_cap", nose, 15, 36)
        deck_panel("bonnet_skin", cap, 98, 48)
        deck_panel("fender_crown", wing, 112, 36)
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
            opening = 0.004 + 0.217 * sin(pi * v) ** 1.45
            return [
                start,
                start + 0.014,
                start + 0.031,
                start + 0.031 + opening,
                start + 0.092 + opening,
                0.932,
                TAIL,
            ]

        depths = [0, 0.003, 0.049, 0.085, 0.065, 0, 0]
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
                depth = (profile(list(zip(rows, depths)), yy) if i < 5 else 0) * sin(
                    pi * v
                ) ** 1.5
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
                xx = mix(x, s * (0.601 if corner == "f" else 0.634), t)
                # Follow the descending inner bonnet. A level arch barrel
                # reaches above the low deck even when the tyre fits its crown.
                roof_z = upper(y, min(abs(xx) / width(y), 1))[2] - 0.019
                return xx, yp, min(z - 0.002 * t, roof_z) if t else z

            patch(
                "arch_liner_" + side + "_" + corner,
                lining,
                arch_stations(
                    axle,
                    r,
                    arch_station(axle - r - 0.026),
                    arch_station(axle + r + 0.026),
                ),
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
                arch_stations(
                    axle,
                    r,
                    arch_station(axle - r - 0.026),
                    arch_station(axle + r + 0.026),
                ),
                [0, 1],
                m.duct,
                asm["chassis"],
                (s, 0, 0),
                0.004,
            )

        # Turn the lower skin in towards the pan until it meets the wheelhouse.
        # This closes the daylight slot under the rear quarter in side elevation.
        for tag, start, end in [
            ("front_chin", NOSE, arch_station(-1.752)),
            ("rear_spat", 1.768, TAIL),
        ]:

            def return_edge(t, v):
                y = mix(start, end, t)
                x, yp, z = flank(y, 1, s)
                drop = (
                    0.077 * smooth(1.77, 2.20, y)
                    if tag == "rear_spat"
                    else 0.018 * (1 - t)
                )
                x -= s * (0.025 * v + 0.165 * v * v * v)
                return x, yp, z - v * drop - 0.011 * sin(pi * v)

            patch(
                tag + "_" + side,
                return_edge,
                series(0, 1, 30),
                [0, 0.35, 0.70, 1],
                m.carbon,
                asm["aero"],
                (s, 0, -0.5),
                0.005,
            )

        def sill(t, v):
            y = mix(-0.956, 0.937, t)
            x, yp, z = flank(y, 1, s)
            x = abs(x)
            ext = 0.014 + 0.058 * sin(pi * t) ** 1.35
            sweep = 0.058 * smooth(0.55, 1, t) + 0.016 * (1 - smooth(0, 0.23, t))
            xx, zz = [
                (x - 0.016, z + 0.034 + sweep),
                (x + ext, z - 0.009 + sweep),
                (x + ext + 0.003, 0.120 + 0.36 * sweep),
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
    # Narrow the pan locally at each wheel. The centre tub retains its width.
    pan_rail = [
        (-1.94, 0.61),
        (-1.76, 0.61),
        (-1.55, 0.585),
        (-1.15, 0.585),
        (-0.91, 0.72),
        (-0.74, 0.77),
        (0.82, 0.77),
        (1.07, 0.635),
        (1.63, 0.635),
        (1.77, 0.69),
    ]
    solid(
        "underfloor",
        [
            (sign * w, y, 0.145)
            for sign in (1, -1)
            for y, w in (pan_rail if sign == 1 else reversed(pan_rail))
        ],
        (0, 0, -0.024),
        m.tunnel,
        asm["chassis"],
        0.012,
    )


# Rows mark windscreen foot, headers, sail and engine-cover transitions.
CAB = [
    (-1.18, 0.604, 0.62, 0.659),
    (-0.91, 0.677, 0.637, 0.799),
    (-0.56, 0.72, 0.594, 0.948),
    (-0.29, 0.747, 0.561, 1.069),
    (-0.09, 0.753, 0.552, 1.118),
    (0.24, 0.751, 0.537, 1.138),
    (0.48, 0.748, 0.516, 1.119),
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
    z = h - (0.009 + 0.048 * smooth(-1.18, -0.35, y)) * p**2.05
    # Seat the front edge on the actual bonnet rather than a planar header.
    if y < -0.90:
        foot = upper(-1.18 + 0.19 * p * p, 0.62 * p / width(-1.18 + 0.19 * p * p))[2]
        z += (foot - 0.003 - (0.659 - 0.009 * p**2.05)) * (1 - smooth(-1.18, -0.90, y))
    if y > 1.20:
        landing = upper(yp, w * p / width(yp))[2] + 0.003
        # The backlight terminates on a narrow raised rebate, above the deck.
        z = landing + max(0, z - landing) * (1 - smooth(1.20, 1.69, y)) + 0.009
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
        height = mix(height, landing + 0.009 * (1 - v), smooth(1.15, 1.69, y))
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

        # The ceramic frit follows the curvature of the laminated screen.
        def ceramic(t, v):
            p = t * 0.933
            y = -1.179 + v * (0.023 + 0.052 * p**5)
            return Vector(roof(y, p, s)) + Vector((0, -0.0009, 0.0012))

        patch(
            "screen_frit_" + side,
            ceramic,
            series(0, 1, 36),
            [0, 1],
            m.seal,
            asm["body"],
            (0, -0.4, 1),
        )
        patch(
            "screen_header_" + side,
            lambda p, t: (
                Vector(roof(-0.255 - 0.014 * t, p, s)) + Vector((0, -0.0005, 0.0012))
            ),
            series(0, 0.936, 30),
            [0, 1],
            m.seal,
            asm["body"],
            (0, 0, 1),
        )
        patch(
            "screen_edge_" + side,
            lambda y, p: Vector(roof(y, p, s)) + Vector((s * 0.0008, -0.0005, 0.0012)),
            series(-1.175, -0.254, 44),
            [0.905, 0.933],
            m.seal,
            asm["body"],
            (0, 0, 1),
        )
        # Flush secondary planes close the shadow gap beneath each shut line.
        for end in (1, 2):

            def gutter(v, t):
                y = boundaries(v)[end] + 0.010 * t
                x, yp, z = flank(y, v, s)
                return x - 0.007 * s, yp, z

            patch(
                "closure_gutter_" + side + str(end),
                gutter,
                series(0, 1, 30),
                [-1, 1],
                m.seal,
                asm["body"],
                (s, 0, 0),
            )
    # Distinct parallel heat-extraction blades across the rear backlight.
    for i in range(5):
        y = 1.00 + i * 0.109

        def louver(p, v):
            x, yp, z = roof(y + 0.038 * v, abs(p) * 0.93, 1 if p >= 0 else -1)
            return x, yp + 0.026 * (1 - p * p), z + 0.006 + 0.010 * v - 0.003 * p * p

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
    if rear:
        low -= 0.062 * smooth(0.82, 1, p)
    z = mix(z, low, v)
    x += (ex - s * width(y)) * p
    yp += (
        (1 if rear else -1) * (0.041 * (1 - exp(-v * 15)) - 0.122 * v * v) * (1 - p * p)
    )
    if not rear:
        z += sin(pi * v) * (
            0.022 * sin(pi * p) ** 2
            - 0.033 * exp(-((p / 0.23) ** 2))
            - 0.018 * exp(-(((p - 0.66) / 0.15) ** 2))
        )
    else:
        z += 0.024 * sin(pi * v) * (sin(pi * p) ** 2 - 0.80 * exp(-((p / 0.32) ** 2)))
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
                    (m.tunnel if rear else m.duct) if is_open else m.paint,
                    asm["body"],
                    (0, n, 0),
                )
                if is_open:
                    # Staggered perforations lie on the back wall of each mouth.
                    verts, faces = [], []
                    rows, cols = (6, 35) if rear else (5, 22 if k == 1 else 12)
                    for row in range(rows):
                        for col in range(cols - 1):
                            ct = 0.048 + (col + 0.5 * (row % 2)) * 0.90 / (cols - 1)
                            cv = mix(v1 + 0.048, v2 - 0.048, (row + 0.5) / rows)
                            base = len(verts)
                            for scale in (1, 0.79):
                                for corner in range(6):
                                    angle = pi / 6 + corner * pi / 3
                                    q = well(
                                        ct + scale * 0.52 / cols * cos(angle),
                                        cv
                                        + scale
                                        * 0.55
                                        * (v2 - v1 - 0.096)
                                        / rows
                                        * sin(angle),
                                    )
                                    q.y += n * 0.004
                                    verts.append(q)
                            for corner in range(6):
                                i2 = (corner + 1) % 6
                                loop = (
                                    base + corner,
                                    base + i2,
                                    base + 6 + i2,
                                    base + 6 + corner,
                                )
                                faces.append(loop if s * n > 0 else loop[::-1])
                    mesh(
                        "perforated_grille_" + str(k) + suf,
                        verts,
                        faces,
                        m.grille,
                        asm["body"],
                        smooth_faces=False,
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
                pos.y += n * (
                    mix(-0.12, 0.004, v)
                    if rear
                    else mix(-0.08, 0.048 * (1 - 0.65 * p**3), v)
                )
                pos.x += s * 0.012 * p * v
                pos.z += (
                    (-0.008 if rear else -0.002)
                    - (0.014 if rear else 0.022) * v
                    + 0.007 * (1 - p)
                )
                return pos

            patch(
                "bumper_return" + suf if rear else "lower_lip" + suf,
                splitter,
                series(0, 1, 60),
                [0, 0.65, 1],
                m.tunnel if rear else m.carbon,
                asm["aero"],
                (0, 0, 1),
                0.009,
            )
            if rear:

                def stripe(p, v):
                    pos = point(
                        p,
                        0.125
                        + 0.066 * p**2
                        + 0.021 * v
                        + 0.058 * smooth(0.87, 0.99, p),
                    )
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
                for a, b in [(0.058, 0.81), (0.823, 0.978)]:
                    patch(
                        "tail_ribbon_" + str(round(a * 100)) + suf,
                        lambda p, v: stripe(p, v) + Vector((0, 0.002, 0)),
                        series(a, b, 40),
                        [0, 1],
                        m.red,
                        asm["body"],
                        (0, 1, 0),
                    )
            else:
                # Return the outboard end of the light over the shoulder.
                def lamp(t, v):
                    p = 0.953 - 0.135 * t + 0.066 * sin(pi * t) ** 0.75 * (v - 0.55)
                    yy = NOSE + 0.467 * t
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
            p = mix(0.408, 0.966, t)
            mid = 0.17 - 0.061 * sin(pi * t) - 0.073 * t**3
            half = 0.093 * (0.12 + 0.88 * sin(pi * t) ** 0.63)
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
            ((0.018, 0.971, -0.70, 0.0038), (0.71, 0.968, 0.67, 0.0027))
        ):
            path = [lens(t, v) + Vector((0, -0.002, 0)) for t in series(a, b, 42)]
            tube("optic_trace_" + str(j) + "_" + side, [path], r, m.white, asm["body"])

        def light_corner(t):
            p = mix(0.408 + (0.966 - 0.408) * 0.971, 0.953, t)
            v = mix(0.082, 0, t)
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
            center = 0.28 + 0.157 * j

            def optic(a, r):
                u = center + 0.029 * cos(a) * r
                q = lens(u, 0.12 + 0.52 * sin(a) * r)
                q.y -= 0.004 + 0.0017 * (1 - r * r)
                return q

            patch(
                "collimator_" + str(j) + "_" + side,
                optic,
                series(0, 2 * pi, 18),
                [0.12, 0.58, 0.86, 1],
                m.projector,
                asm["body"],
                (0, -1, 0),
            )

        # Under the overhanging transom, the diffuser tunnels rise inboard
        # around two metal-lined exhaust outlets.
        # A moulded diffuser cassette. Each section runs from the painted
        # lower bumper around the exit lip and forward under the floor.
        # The two venae separate at a centre keel, rising towards the exits.
        def cassette(p, row):
            edge = fascia(True, p, 1, s)
            tunnel = sin(pi * p) ** 1.6
            z = 0.141 + 0.079 * tunnel + 0.019 * p
            stations = [
                (-0.011, edge.z + 0.004),
                (0.005, edge.z - 0.010),
                (0.003, edge.z - 0.025),
                (-0.012, z + 0.014),
                (-0.024, z),
                (-0.064, z - 0.006),
                (-0.19, 0.135 + 0.031 * tunnel),
                (-0.49 + 0.16 * smooth(0.54, 0.91, p), 0.116 + 0.009 * p),
            ]
            dy, zz = stations[row]
            # The exhaust recesses are fully backed faces with a pressed return.
            recess = exp(-(((p - 0.64) / 0.117) ** 4))
            dy -= recess * [0, 0, 0.035, 0.068, 0.009, 0, 0, 0][row]
            return Vector((edge.x * (1 - 0.012 * row / 7), edge.y + dy, zz))

        patch(
            "diffuser_cassette_" + side,
            cassette,
            series(0, 1, 64),
            range(8),
            m.tunnel,
            asm["aero"],
            (0, 1, -0.4),
            0.005,
        )
        patch(
            "diffuser_end_return_" + side,
            lambda t, row: cassette(1, row) + Vector((-s * 0.075 * t, -0.017 * t, 0)),
            [0, 1],
            range(8),
            m.tunnel,
            asm["aero"],
            (s, 0, 0),
            0.004,
        )
        for j, p in enumerate((0.145, 0.385, 0.838)):
            edge = fascia(True, p, 1, s)
            z = cassette(p, 4).z
            solid(
                "diffuser_fence_%d_" % j + side,
                [
                    (edge.x, edge.y - 0.016, z + 0.005),
                    (edge.x, edge.y - 0.028, 0.126 + 0.010 * p),
                    (edge.x - s * 0.010, edge.y - 0.20, 0.116),
                    (edge.x - s * 0.017, edge.y - 0.45, 0.114),
                    (edge.x - s * 0.016, edge.y - 0.41, 0.125),
                    (edge.x - s * 0.005, edge.y - 0.13, z - 0.014),
                ],
                (s * 0.009, 0, 0),
                m.tunnel,
                asm["aero"],
                0.0025,
            )
        # A ceramic-lined exhaust mouth with a narrow rolled metal rim; the
        # sunk dark back prevents the environment from showing through the tip.
        center = fascia(True, 0.64, 1, s)

        def outlet(a, ring):
            c, h = cos(a), sin(a)
            w, height, dy = [
                (0.087, 0.033, -0.075),
                (0.095, 0.038, 0.001),
                (0.094, 0.037, 0.006),
                (0.087, 0.031, 0.006),
                (0.079, 0.027, -0.074),
            ][ring]
            x = w * (1 if c > 0 else -1) * abs(c) ** 0.70 + 0.007 * h
            zz = height * (1 if h > 0 else -1) * abs(h) ** 0.75
            return (center.x + s * x, center.y + dy - 0.28 * x, center.z - 0.046 + zz)

        for tag, rows, finish in [
            ("sleeve", [0, 1], m.tunnel),
            ("rim", [1, 2, 3], m.alloy),
            ("bore", [3, 4], m.tunnel),
        ]:
            patch(
                "exhaust_" + tag + "_" + side,
                outlet,
                series(0, 2 * pi, 56),
                rows,
                finish,
                asm["aero"],
                (0, 1, 0),
            )
        plug = [outlet(a, 4) for a in series(0, 2 * pi, 48)[:-1]]
        mesh(
            "exhaust_back_" + side,
            plug,
            [tuple(range(len(plug)))],
            m.tunnel,
            asm["aero"],
            smooth_faces=False,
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
        for j in range(5):
            t = 0.19 + j * 0.143
            patch(
                "engine_gill_" + str(j) + "_" + side,
                lambda u, v: (
                    Vector(gill(t + 0.043 * u + 0.041 * v, v))
                    + Vector((0, 0, 0.003 + 0.007 * u * sin(v * pi)))
                ),
                [0, 0.55, 1],
                series(0, 1, 8),
                m.carbon,
                asm["body"],
                (0, 0, 1),
                0.002,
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
