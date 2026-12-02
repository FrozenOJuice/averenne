"""SR1 cabin trim, closure linings and complete lift-out cockpit."""

from math import cos, sin, pi, tau
import bpy
from mathutils import Vector
from seats import signed, build as build_seats
from geometry import (
    patch,
    series,
    solid,
    tube,
    mix,
    loft,
    group,
    turned,
    origin,
    attach,
)


def build(asm, m):
    parent = asm["cockpit"]
    # Floor follows the footwells and seat runners with a thin rolled perimeter.
    for sign in [-1, 1]:
        sections = []
        for y, w, z in [
            (-0.94, 0.47, 0.412),
            (-0.85, 0.60, 0.365),
            (-0.66, 0.68, 0.302),
            (-0.36, 0.69, 0.302),
            (0.18, 0.685, 0.322),
            (0.38, 0.647, 0.339),
            (0.58, 0.57, 0.379),
        ]:
            sections.append(
                [
                    (sign * x, y, h)
                    for x, h in [
                        (0.025, z - 0.031),
                        (w - 0.018, z - 0.032),
                        (w, z - 0.014),
                        (w, z + 0.042),
                        (w - 0.014, z + 0.052),
                        (w - 0.035, z + 0.010),
                        (0.025, z + 0.006),
                    ]
                ]
            )
        loft("floor_pressing", sections, m.duct, parent)
    for s, side in ((1, "left"), (-1, "right")):
        from body import boundaries, flank

        def inner(t, v):
            front, back = boundaries(v)[1:3]
            y = mix(front + 0.012, back - 0.014, t)
            x, yp, z = flank(y, v, s)
            return (x - s * (0.17 + 0.052 * (1 - v)), yp, z + 0.026 * v)

        patch(
            "door_card_" + side,
            inner,
            series(0, 1, 32),
            series(0, 1, 16),
            m.interior,
            asm["door_" + side],
            (-s, 0, 0),
            0.010,
        )
        for end, t in (("hinge", 0), ("latch", 1)):

            def folded(v, b):
                x, y, z = inner(t, v)
                xx, yy, zz = flank(
                    boundaries(v)[1 + t] + (0.002 if t == 0 else -0.002), v, s
                )
                return mix(x, xx, b), mix(y, yy, b), mix(z, zz, b)

            patch(
                "door_" + end + "_fold_" + side,
                folded,
                series(0, 1, 24),
                [0, 1],
                m.carbon,
                asm["door_" + side],
                (0, 2 * t - 1, 0),
            )

            def jamb(v, b):
                x, y, z = folded(v, b)
                return x, y + (0.012 if t else -0.012), z

            patch(
                "body_" + end + "_jamb_" + side,
                jamb,
                series(0, 1, 24),
                [0, 1],
                m.duct,
                asm["body"],
                (0, 1 - 2 * t, 0),
            )

        def sill(t, b):
            x, y, z = inner(t, 1)
            return mix(x - s * 0.06, s * 0.91, b), y, 0.25 - 0.071 * b

        patch(
            "entry_sill_" + side,
            sill,
            series(0, 1, 24),
            [0, 1],
            m.carbon,
            asm["chassis"],
            (0, 0, 1),
            0.03,
        )

        # A rolled top closes the gap to the glazing. The lower armrest grows out of the liner.
        def cap(t, v):
            a = Vector(inner(t, 0.04))
            b = Vector(
                flank(
                    mix(boundaries(0.04)[1] + 0.012, boundaries(0.04)[2] - 0.014, t),
                    0.04,
                    s,
                )
            )
            q = a.lerp(b, v)
            q.z += 0.012 * sin(pi * v)
            return q

        door = asm["door_" + side]
        patch(
            "door_top_roll_" + side,
            cap,
            series(0, 1, 28),
            series(0, 1, 8),
            m.interior,
            door,
            (0, 0, 1),
            0.012,
        )
        sections = []
        for t in series(0.04, 0.93, 22):
            x, y, z = inner(t, 0.39 + 0.12 * sin(pi * t))
            d = 0.064 * sin(pi * (t - 0.035) / 0.91) ** 0.62
            sections.append(
                [
                    (
                        x - s * (d * (0.64 + 0.56 * cos(a)) - 0.006),
                        y,
                        z + 0.027 * sin(a),
                    )
                    for a in series(0, tau, 12)[:-1]
                ]
            )
        loft("door_armrest_" + side, sections, m.interior, door)
        tube(
            "door_pull_" + side,
            [
                [
                    Vector(inner(t, 0.34))
                    + Vector((-s * (0.028 + 0.032 * sin(pi * k / 7)), 0, 0.009))
                    for k, t in enumerate(series(0.23, 0.47, 7))
                ]
            ],
            0.011,
            m.carbon,
            door,
            1,
        )
    for s in (-1, 1):
        # Retracted webbing follows the side of the empty seat. Both belt anchors
        # are fixed to the lift-out cell and clear the operating door.
        belt = [
            (s * x, y, z)
            for x, y, z in [
                (0.493, 0.423, 0.871),
                (0.535, 0.380, 0.837),
                (0.564, 0.299, 0.697),
                (0.568, 0.224, 0.527),
                (0.554, 0.151, 0.423),
                (0.532, 0.118, 0.365),
            ]
        ]
        loft(
            "seat_belt",
            [
                [
                    (x + dx, y + dy, z)
                    for dx, dy in [
                        (-0.016, -0.002),
                        (0.016, -0.002),
                        (0.016, 0.002),
                        (-0.016, 0.002),
                    ]
                ]
                for x, y, z in belt
            ],
            m.rim_hide,
            parent,
        )
        front_form(
            "shoulder_guide",
            (s * 0.501, 0.421, 0.866),
            [(-0.013, 0.029, 0.009), (0.002, 0.032, 0.011), (0.006, 0.025, 0.007)],
            m.alloy,
            parent,
        )
        loft(
            "belt_receptacle",
            [
                [
                    (s * x + dx, y + dy, z)
                    for dx, dy in [
                        (-0.014, -0.020),
                        (0.014, -0.020),
                        (0.014, 0.020),
                        (-0.014, 0.020),
                    ]
                ]
                for x, y, z in [
                    (0.174, 0.057, 0.342),
                    (0.151, 0.027, 0.426),
                    (0.148, 0.016, 0.443),
                ]
            ],
            m.rim_hide,
            parent,
        )
    # A shaped lining under each quarter light separates the seatbacks from the
    # manifold when looking across the car. It lifts with the glazed body.
    for s in (-1, 1):
        loft(
            "quarter_light_liner",
            [
                [
                    (s * x, y, h)
                    for x, h in [
                        (w - 0.027, 0.545),
                        (w, 0.548),
                        (w + 0.020, z - 0.021),
                        (w + 0.011, z),
                        (w - 0.029, z + 0.011),
                        (w - 0.067, z - 0.010),
                    ]
                ]
                for y, w, z in [
                    (0.44, 0.531, 0.836),
                    (0.52, 0.544, 0.826),
                    (0.77, 0.550, 0.797),
                    (1.03, 0.535, 0.778),
                    (1.28, 0.478, 0.761),
                    (1.45, 0.412, 0.738),
                ]
            ],
            m.duct,
            asm["body"],
        )
    # The high bulkhead masks the engine behind the occupants, below the rear sightline.
    loft(
        "rear_bulkhead",
        [
            [
                (x, y + 0.035 * abs(x), z)
                for x, z in [
                    (-0.68, 0.29),
                    (-0.68, 0.63),
                    (-0.53, 0.861),
                    (-0.32, 0.924),
                    (0.32, 0.924),
                    (0.53, 0.861),
                    (0.68, 0.63),
                    (0.68, 0.29),
                ]
            ]
            for y in [0.437, 0.489]
        ],
        m.duct,
        parent,
    )
    for s in (-1, 1):
        loft(
            "footwell_cheek",
            [
                [
                    (s * x, y, z)
                    for x, z in [
                        (w - 0.019, 0.305),
                        (w, 0.308),
                        (w, h),
                        (w - 0.022, h - 0.010),
                    ]
                ]
                for y, w, h in [
                    (-0.87, 0.589, 0.592),
                    (-0.73, 0.653, 0.600),
                    (-0.50, 0.684, 0.495),
                    (-0.35, 0.686, 0.361),
                ]
            ],
            m.duct,
            parent,
        )
    loft(
        "footwell_toeboard",
        [
            [
                (x, y, z)
                for x, z in [
                    (-0.64, 0.327),
                    (0.64, 0.327),
                    (0.622, 0.572),
                    (-0.622, 0.572),
                ]
            ]
            for y in [-0.861, -0.824]
        ],
        m.duct,
        parent,
    )
    for x, w in [(0.289, 0.024), (0.396, 0.033)]:
        tube(
            "pedal_arm",
            [[(x, -0.795, 0.51), (x, -0.768, 0.424), (x, -0.735, 0.374)]],
            0.009,
            m.alloy,
            parent,
            1,
        )
        solid(
            "pedal_face",
            [
                (x - w, -0.730, 0.35),
                (x + w, -0.730, 0.35),
                (x + w, -0.751, 0.412),
                (x - w, -0.751, 0.412),
            ],
            (0, -0.009, 0),
            m.alloy,
            parent,
            0.005,
        )
        for z in [0.365, 0.379, 0.393]:
            y = -0.730 - (z - 0.35) * 0.34
            tube(
                "pedal_grip",
                [[(x - w * 0.76, y + 0.001, z), (x + w * 0.76, y + 0.001, z)]],
                0.0025,
                m.duct,
                parent,
                0,
            )
    for name, club in [("seat_touring", False), ("seat_club", True)]:
        build_seats(group(name, parent), m, club)
    dashboard(group("dashboard", parent), m)
    steering(group("helm", parent, (0.338, -0.48, 0.628)), m)
    console(parent, m)


def front_form(name, center, rings, mat, parent, exponent=0.48):
    """Enclosed rounded instrument or switch housing, facing the occupants."""
    x, y, z = center
    return loft(
        name,
        [
            [
                (
                    x + w * signed(cos(a), exponent),
                    y + dy,
                    z + h * signed(sin(a), exponent),
                )
                for a in series(0, tau, 36)[:-1]
            ]
            for dy, w, h in rings
        ],
        mat,
        parent,
    )


def lettering(name, words, x, y, z, size, mat, parent):
    data = bpy.data.curves.new(name, "FONT")
    data.body = words
    data.size = size
    data.align_x = "CENTER"
    data.align_y = "CENTER"
    data.resolution_u = 2
    obj = attach(bpy.data.objects.new(name, data), parent)
    obj.location = Vector((x, y, z)) - origin(parent)
    obj.rotation_euler = (pi / 2, 0, pi)
    data.materials.append(mat)
    return obj


def dashboard(parent, m):
    # A rolled leather brow, a recessed ventilation slot and a floating lower fascia.
    def section(t, i):
        end = abs(t) ** 2.3
        y = -0.666 + 0.13 * end
        z = 0.642 - 0.061 * end + 0.013 * cos((t - 0.39) * pi)
        dy, dz = [
            (-0.345, -0.095),
            (-0.34, -0.008),
            (-0.22, 0.033),
            (-0.08, 0.030),
            (-0.016, 0.019),
            (0.000, 0.010),
            (0.000, 0),
            (-0.006, -0.009),
            (-0.018, -0.021),
            (-0.035, -0.060),
            (-0.16, -0.106),
        ][i]
        return (0.735 * t, y + dy, z + dz)

    loft(
        "dash_cowl",
        [[section(t, i) for i in range(11)] for t in series(-1, 1, 48)],
        m.dash,
        parent,
    )

    def ribbon(t, v):
        x, y, z = section(t, 6)
        return (x, y - 0.020 + 0.012 * sin(pi * v), z - 0.017 - 0.105 * v)

    patch(
        "dash_fascia",
        ribbon,
        series(-1, 1, 42),
        series(0, 1, 6),
        m.duct,
        parent,
        (0, 1, 0),
        0.024,
    )
    for start, end in [(-0.94, -0.12), (-0.06, 0.205), (0.73, 0.94)]:
        for v in [0.22, 0.34]:
            tube(
                "vent_foil",
                [[ribbon(t, v) for t in series(start, end, 22)]],
                0.0025,
                m.alloy,
                parent,
                1,
            )
        for t in series(start + 0.025, end - 0.025, max(2, round((end - start) * 18))):
            tube(
                "vent_reed",
                [[ribbon(t, v) for v in [0.09, 0.42]]],
                0.002,
                m.duct,
                parent,
                1,
            )
    path = [
        Vector(section(t, 4)) + Vector((0, 0.0005, 0.0015))
        for t in series(-0.96, 0.96, 96)
    ]
    tube("brow_french_seam", [path], 0.0014, m.dash, parent, 1)
    # Fixed shroud and telescoping column meet the rotating boss at the helm pivot.
    turned(
        "column_shroud",
        (0.338, -0.716, 0.507),
        (0.338, -0.514, 0.619),
        [
            (0, 0.033),
            (0.24, 0.036),
            (0.54, 0.030),
            (0.72, 0.023),
            (0.83, 0.020),
            (1, 0.017),
        ],
        m.duct,
        parent,
        24,
    )
    # Dark instrument pod recessed under a leather sight hood.
    x, y, z = 0.338, -0.679, 0.644
    front_form(
        "instrument_hood",
        (x, y, z),
        [
            (-0.125, 0.134, 0.049),
            (-0.055, 0.176, 0.082),
            (0.047, 0.171, 0.083),
            (0.062, 0.156, 0.072),
        ],
        m.duct,
        parent,
    )
    front_form(
        "instrument_face",
        (x, y + 0.064, z),
        [(0, 0.148, 0.062), (0.003, 0.147, 0.061)],
        m.display,
        parent,
        0.55,
    )
    radius = 0.047
    for r in [radius, radius * 0.94]:
        path = [
            (x + r * cos(a), y + 0.068, z + r * sin(a))
            for a in series(-0.25 * pi, 1.25 * pi, 54)
        ]
        tube("tach_rim", [path], 0.0011, m.alloy, parent, 0)
    ticks = []
    for j in range(33):
        a = (-0.25 + 1.5 * j / 32) * pi
        ticks.append(
            [
                (x + r * cos(a), y + 0.069, z + r * sin(a))
                for r in [radius * (0.77 if j % 4 == 0 else 0.87), radius * 0.98]
            ]
        )
    tube("tach_scale", ticks, 0.0008, m.lum, parent, 0)
    for j in range(5):
        a = (-0.25 + 1.5 * j / 4) * pi
        lettering(
            "scale_number",
            str(j * 2),
            x + 0.031 * cos(a),
            y + 0.069,
            z + 0.031 * sin(a),
            0.009,
            m.lum,
            parent,
        )
    lettering("gear_readout", "N", x, y + 0.070, z - 0.003, 0.034, m.lum, parent)
    lettering(
        "cluster_speed", "0", x + 0.101, y + 0.07, z + 0.004, 0.026, m.lum, parent
    )
    lettering(
        "cluster_units", "KM/H", x + 0.101, y + 0.07, z - 0.015, 0.008, m.lum, parent
    )
    lettering(
        "cluster_model", "SR1", x - 0.1, y + 0.07, z + 0.007, 0.017, m.lum, parent
    )
    lettering(
        "cluster_mode", "ROAD", x - 0.1, y + 0.07, z - 0.009, 0.008, m.lum, parent
    )
    for side in [-1, 1]:
        path = [(x + side * u, y + 0.069, z + 0.026) for u in [0.066, 0.124]]
        tube("cluster_rule", [path], 0.0009, m.alloy, parent, 0)


def steering(part, m):
    cx, cy, cz = 0.338, -0.48, 0.628

    def rim(a, b):
        grip = abs(cos(a)) ** 5
        x = 0.146 * signed(cos(a), 0.82)
        z = 0.122 * signed(sin(a), 0.72)
        if z < -0.093:
            z = -0.093 + (z + 0.093) * 0.40
        r = 0.0135 + 0.0055 * grip
        return (
            cx + x + r * cos(b) * cos(a),
            cy + 0.16 * z + 0.016 * sin(b),
            cz + z + r * cos(b) * sin(a),
        )

    patch(
        "steering_rim",
        rim,
        series(0, tau, 76),
        series(0, tau, 12),
        m.rim_hide,
        part,
        (0, 1, 0),
    )
    for s in (-1, 1):
        solid(
            "steering_spoke",
            [
                (cx + s * x, cy + 0.010, cz + z)
                for x, z in [
                    (0.025, 0.025),
                    (0.073, 0.026),
                    (0.130, 0.044),
                    (0.143, 0.028),
                    (0.117, -0.006),
                    (0.060, -0.017),
                    (0.030, -0.028),
                ]
            ],
            (0, -0.019, 0),
            m.alloy,
            part,
            0.005,
        )
        front_form(
            "thumb_pod",
            (cx + s * 0.092, cy + 0.016, cz + 0.010),
            [(-0.008, 0.028, 0.021), (0.004, 0.028, 0.020), (0.008, 0.024, 0.016)],
            m.rim_hide,
            part,
        )
        turned(
            "thumb_roller",
            (cx + s * 0.092, cy + 0.018, cz + 0.01),
            (cx + s * 0.092, cy + 0.028, cz + 0.01),
            [(0, 0.009), (0.45, 0.011), (0.91, 0.011), (1, 0.009)],
            m.alloy,
            part,
            16,
        )
        solid(
            "shift_paddle",
            [
                (cx + s * x, cy - 0.036, cz + z)
                for x, z in [
                    (0.078, -0.047),
                    (0.113, -0.023),
                    (0.124, 0.066),
                    (0.105, 0.086),
                    (0.092, 0.075),
                    (0.091, 0.008),
                ]
            ],
            (0, -0.007, 0),
            m.alloy,
            part,
            0.003,
        )
    for s in [-1, 1]:
        solid(
            "lower_spoke",
            [
                (cx + s * x, cy + 0.003, cz + z)
                for x, z in [
                    (0.005, -0.028),
                    (0.039, -0.025),
                    (0.025, -0.089),
                    (0.011, -0.106),
                ]
            ],
            (0, -0.013, 0),
            m.alloy,
            part,
            0.003,
        )
    front_form(
        "steering_boss",
        (cx, cy, cz),
        [
            (-0.041, 0.031, 0.029),
            (-0.009, 0.060, 0.046),
            (0.017, 0.062, 0.044),
            (0.031, 0.053, 0.036),
            (0.035, 0.044, 0.029),
        ],
        m.rim_hide,
        part,
        0.67,
    )
    # Two inset facets echo the bonnet badge.
    for s in [-1, 1]:
        solid(
            "helm_inlay",
            [
                (cx + s * x, cy + 0.036, cz + z)
                for x, z in [(0.001, 0.008), (0.014, -0.008), (0.005, -0.003)]
            ],
            (0, 0.001, 0),
            m.alloy,
            part,
        )
    patch(
        "wheel_index",
        lambda u, v: Vector(rim(u, v)) + Vector((0, 0.0003, 0.0004)),
        [pi * 0.487, pi * 0.513],
        series(0, tau, 12),
        m.alloy,
        part,
        (0, 0, 1),
    )


def console(parent, m):
    rings = []
    for y, w, z in [
        (-0.72, 0.128, 0.558),
        (-0.58, 0.112, 0.537),
        (-0.39, 0.088, 0.482),
        (-0.16, 0.082, 0.460),
        (0.01, 0.093, 0.465),
        (0.21, 0.085, 0.474),
        (0.37, 0.076, 0.458),
    ]:
        rings.append(
            [
                (x, y, h)
                for x, h in [
                    (-w * 0.88, 0.318),
                    (-w, 0.371),
                    (-w, z - 0.016),
                    (-w * 0.87, z),
                    (w * 0.87, z),
                    (w, z - 0.016),
                    (w, 0.371),
                    (w * 0.88, 0.318),
                ]
            ]
        )
    loft("console_spine", rings, m.duct, parent)
    for s in [-1, 1]:
        tube(
            "console_edge",
            [
                [
                    (s * w * 0.88, y, z + 0.001)
                    for y, w, z in [
                        (-0.68, 0.12, 0.553),
                        (-0.58, 0.112, 0.537),
                        (-0.39, 0.088, 0.482),
                        (-0.16, 0.082, 0.460),
                        (0.01, 0.093, 0.465),
                    ]
                ]
            ],
            0.003,
            m.alloy,
            parent,
            1,
        )
    # Removable floor liners follow the footwell rise and expose their edges in isolation.
    for s in [-1, 1]:
        footprint = [
            (s * x, y, 0.316 + max(0, -y - 0.62) * 0.32)
            for x, y in [
                (0.152, -0.738),
                (0.51, -0.738),
                (0.589, -0.631),
                (0.572, -0.29),
                (0.485, -0.216),
                (0.158, -0.221),
            ]
        ]
        solid("carpet_insert", footprint, (0, 0, -0.007), m.felt, parent, 0.003)
        if s > 0:
            for y in [-0.635, -0.615, -0.595, -0.575, -0.555]:
                tube(
                    "heel_grip",
                    [[(0.248, y, 0.330), (0.447, y, 0.330)]],
                    0.0024,
                    m.rim_hide,
                    parent,
                    0,
                )
    # The selector bridge rises to the bottom of the fascia at the forward end.
    loft(
        "selector_bridge",
        [
            [
                (w * signed(cos(a), 0.45), y, z + 0.010 * signed(sin(a), 0.48))
                for a in series(0, tau, 16)[:-1]
            ]
            for y, w, z in [
                (-0.56, 0.061, 0.536),
                (-0.53, 0.074, 0.537),
                (-0.37, 0.074, 0.505),
                (-0.236, 0.054, 0.481),
            ]
        ],
        m.rim_hide,
        parent,
    )
    for s in [-1, 1]:
        solid(
            "selector_pedestal",
            [
                (s * 0.031, -0.511, 0.538),
                (s * 0.031, -0.46, 0.524),
                (s * 0.031, -0.438, 0.552),
                (s * 0.031, -0.49, 0.573),
            ],
            (s * 0.010, 0, 0),
            m.alloy,
            parent,
            0.003,
        )
    loft(
        "drive_selector",
        [
            [
                (x, y + 0.015 * signed(cos(a), 0.5), z + 0.010 * signed(sin(a), 0.56))
                for a in series(0, tau, 16)[:-1]
            ]
            for x, y, z in [
                (-0.050, -0.481, 0.560),
                (-0.044, -0.480, 0.564),
                (0.044, -0.480, 0.564),
                (0.050, -0.481, 0.560),
            ]
        ],
        m.rim_hide,
        parent,
    )
    for x, mark in [(-0.034, "D"), (0, "N"), (0.034, "R")]:
        stamp = lettering("drive_gate", mark, x, -0.406, 0.510, 0.010, m.alloy, parent)
        stamp.rotation_euler = (-0.23, 0, pi)
    for y, z in [(-0.322, 0.502), (-0.17, 0.462)]:
        turned(
            "rotary_bezel",
            (0, y, z - 0.006),
            (0, y, z + 0.018),
            [
                (0, 0.027),
                (0.25, 0.030),
                (0.46, 0.029),
                (0.49, 0.026),
                (0.83, 0.026),
                (1, 0.023),
            ],
            m.alloy,
            parent,
            30,
        )
        tube(
            "rotary_pointer",
            [[(-0.006, y + 0.004, z + 0.022), (-0.017, y + 0.011, z + 0.022)]],
            0.0014,
            m.alloy,
            parent,
            0,
        )
        turned(
            "rotary_crown",
            (0, y, z + 0.015),
            (0, y, z + 0.021),
            [(0, 0.023), (1, 0.020)],
            m.duct,
            parent,
            24,
        )
    loft(
        "console_elbow_pad",
        [
            [
                (w * signed(cos(a), 0.65), y, z + 0.018 * signed(sin(a), 0.68))
                for a in series(0, tau, 20)[:-1]
            ]
            for y, w, z in [
                (-0.042, 0.058, 0.474),
                (-0.018, 0.079, 0.482),
                (0.06, 0.08, 0.484),
                (0.24, 0.073, 0.484),
                (0.29, 0.055, 0.473),
            ]
        ],
        m.interior,
        parent,
    )
