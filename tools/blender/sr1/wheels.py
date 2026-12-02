"""Turned tyre and wheel profiles with dished, swept fork spokes."""

from math import sin, cos, pi
from geometry import mesh, group, solid, tube, series


def build_corner(asm, m, s, y, rear):
    key = ("l" if s == 1 else "r") + ("r" if rear else "f")
    radius = 0.36 if rear else 0.345
    cx = 0.816 if rear else 0.826
    half = 0.147 if rear else 0.126
    socket = group("wheel_socket_" + key, asm["wheels"], (s * cx, y, radius))
    wheel = group("wheel_" + key, socket)
    brake = group("brake_" + key, asm["brakes"], (s * cx, y, radius))

    def pt(x, r, a):
        return (s * (cx + x), y + r * cos(a), radius + r * sin(a))

    def lathe(name, rings, mat, parent=wheel):
        verts = [pt(x, r, a) for x, r in rings for a in series(0, 2 * pi, 96)[:-1]]
        faces = []
        for i in range(len(rings)):
            nxt = (i + 1) % len(rings)
            for j in range(96):
                k = (j + 1) % 96
                face = (96 * i + j, 96 * i + k, 96 * nxt + k, 96 * nxt + j)
                faces.append(face if s > 0 else face[::-1])
        return mesh(name + "_" + key, verts, faces, mat, parent)

    rim = 0.267 if rear else 0.254
    # Shoulder rolls, bead and three shallow circumferential grooves.
    rings = [
        (-half * 0.95, rim),
        (-half, radius - 0.039),
        (-half * 0.985, radius - 0.019),
        (-half * 0.88, radius - 0.006),
    ]
    for t in (-0.55, 0, 0.55):
        rings += [
            (half * (t + u), radius + dr)
            for u, dr in [(-0.055, 0), (-0.035, -0.004), (0.035, -0.004), (0.055, 0)]
        ]
    rings += [
        (half * 0.88, radius - 0.006),
        (half * 0.985, radius - 0.019),
        (half, radius - 0.039),
        (half * 0.97, rim + 0.009),
        (half * 0.89, rim),
    ]
    lathe("tyre", rings, m.rubber)
    lathe(
        "rim_barrel",
        [
            (-half * 0.77, rim),
            (-half * 0.77, rim - 0.015),
            (half * 0.96, rim - 0.014),
            (half * 0.98, rim - 0.006),
            (half * 0.96, rim + 0.003),
        ],
        m.wheel,
    )
    lathe(
        "diamond_cut_lip",
        [
            (half * 0.97, rim - 0.011),
            (half * 0.993, rim - 0.009),
            (half * 0.995, rim - 0.004),
            (half * 0.972, rim - 0.004),
        ],
        m.alloy,
    )
    for band, dr in enumerate((0.019, 0.024)):
        lathe(
            "sidewall_rib_" + str(band),
            [
                (half * 0.993, radius - dr - 0.001),
                (half * 1.002, radius - dr),
                (half * 0.994, radius - dr + 0.001),
            ],
            m.rubber,
        )
    for j in range(7):
        a = 2 * pi * j / 7

        def blade(name, outline, mat):
            face = [
                pt(half * (0.63 + 0.36 * (r / rim) ** 1.6), r, a + ang)
                for r, ang in outline
            ]
            solid(
                name + "_%02d_" % j + key, face, (-s * 0.015, 0, 0), mat, wheel, 0.003
            )

        blade(
            "fork",
            [
                (0.058, -0.24),
                (0.102, -0.16),
                (rim * 0.70, 0.10),
                (rim - 0.009, 0.095),
                (rim - 0.008, 0.209),
                (rim * 0.65, 0.264),
                (0.102, 0.30),
                (0.06, 0.42),
            ],
            m.wheel,
        )
        blade(
            "fork_return",
            [
                (0.136, 0.146),
                (0.17, 0.21),
                (rim - 0.01, 0.426),
                (rim - 0.008, 0.493),
                (rim * 0.70, 0.323),
                (0.14, 0.25),
            ],
            m.alloy,
        )
    lathe(
        "hub",
        [
            (half * 0.45, 0.071),
            (half * 0.72, 0.071),
            (half * 0.80, 0.048),
            (half * 0.80, 0.002),
            (half * 0.45, 0.002),
        ],
        m.wheel,
    )
    lathe(
        "centre_lock",
        [
            (half * 0.80, 0.043),
            (half * 0.85, 0.042),
            (half * 0.85, 0.032),
            (half * 0.80, 0.032),
        ],
        m.alloy,
    )
    disc = 0.209 if rear else 0.216
    lathe(
        "rotor",
        [
            (half * 0.29, 0.054),
            (half * 0.29, disc),
            (half * 0.43, disc),
            (half * 0.43, 0.054),
        ],
        m.rotor,
        brake,
    )
    slots = []
    for j in range(30):
        a = 2 * pi * j / 30
        slots.append(
            [
                pt(half * 0.43 + 0.0007, disc * (0.66 + 0.29 * t), a + 0.13 * t)
                for t in series(0, 1, 5)
            ]
        )
    tube("rotor_slots_" + key, slots, 0.0022, m.duct, brake, 1)
    solid(
        "caliper_" + key,
        [
            pt(half * 0.49, r, a)
            for r, a in [
                (disc - 0.045, 2.59),
                (disc + 0.012, 2.67),
                (disc + 0.023, 2.91),
                (disc + 0.021, 3.27),
                (disc + 0.003, 3.49),
                (disc - 0.049, 3.49),
                (disc - 0.058, 3.10),
            ]
        ],
        (-s * 0.055, 0, 0),
        m.caliper,
        brake,
        0.008,
    )
