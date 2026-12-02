"""Interior volumes visible through the prototype glazing."""

from math import cos, sin, pi
from geometry import patch, series, solid, tube, mix


def build(asm, m):
    parent = asm["cockpit"]
    solid(
        "cockpit_tub",
        [
            (-0.74, -1.10, 0.34),
            (0.74, -1.10, 0.34),
            (0.73, 0.91, 0.34),
            (-0.73, 0.91, 0.34),
        ],
        (0, 0, -0.14),
        m.duct,
        parent,
        0.05,
    )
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
        # A single formed shell rises into a narrower integrated head restraint.
        rows = [
            (0.10, 0.40, 0.162),
            (0.15, 0.49, 0.18),
            (0.19, 0.64, 0.188),
            (0.244, 0.785, 0.168),
            (0.26, 0.82, 0.11),
            (0.28, 0.919, 0.093),
            (0.30, 0.951, 0.080),
        ]

        def seat(i, t):
            y, z, w = rows[i]
            return s * 0.338 + w * t, y - 0.064 * t * t, z - 0.022 * t * t

        ob = patch(
            "seat_shell_" + side,
            seat,
            range(len(rows)),
            series(-1, 1, 18),
            m.interior,
            parent,
            (0, -1, 0),
            0.045,
        )
        sub = ob.modifiers.new("Upholstery radius", "SUBSURF")
        sub.levels = 2
        for t in (-0.76, 0.76):
            tube(
                "seat_welt_" + side + ("_a" if t < 0 else "_b"),
                [[seat(i, t) for i in range(len(rows))]],
                0.0025,
                m.seat_seam,
                parent,
            )

    def dash(t, v):
        return (
            0.727 * t,
            -0.99 + 0.385 * v + 0.114 * t * t,
            0.60 + 0.064 * sin(pi * v) - 0.043 * t * t,
        )

    patch(
        "dash_cowl",
        dash,
        series(-1, 1, 42),
        series(0, 1, 16),
        m.interior,
        parent,
        (0, 0, 1),
        0.071,
    )
    ring = [
        (0.338 + 0.150 * cos(a), -0.48 + 0.026 * sin(a), 0.628 + 0.139 * sin(a))
        for a in series(0, 2 * pi, 80)
    ]
    tube("steering_rim", [ring], 0.013, m.interior, parent)
    solid(
        "rear_bulkhead",
        [
            (-0.73, 0.64, 0.28),
            (0.73, 0.64, 0.28),
            (0.68, 0.86, 0.748),
            (-0.68, 0.86, 0.748),
        ],
        (0, 0.05, 0),
        m.duct,
        parent,
        0.015,
    )
