"""Turned tyre and wheel profiles with dished, swept fork spokes."""

from math import sin, cos, pi
from geometry import mesh, group, tube, series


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

    def lathe(name, rings, mat, parent=wheel, segments=96):
        verts = [
            pt(x, r, a) for x, r in rings for a in series(0, 2 * pi, segments)[:-1]
        ]
        faces = []
        for i in range(len(rings)):
            nxt = (i + 1) % len(rings)
            for j in range(segments):
                k = (j + 1) % segments
                face = (
                    segments * i + j,
                    segments * i + k,
                    segments * nxt + k,
                    segments * nxt + j,
                )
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
            (-half * 0.86, rim - 0.007),
            (-half * 0.86, rim - 0.016),
            (-half * 0.69, rim - 0.018),
            (-half * 0.47, rim - 0.026),
            (-half * 0.17, rim - 0.026),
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

    def forged_spoke(name, angle, rows):
        # Closed, six-sided forged section. Shoulder facets catch a narrow
        # turned highlight; depth and twist are controlled independently.
        verts, faces = [], []
        for r, turn, span, dish in rows:
            for offset, relief in (
                (-1, -0.004),
                (-0.68, 0.003),
                (0.35, 0.005),
                (1, -0.002),
                (0.86, -0.018),
                (-0.85, -0.020),
            ):
                verts.append(pt(half * dish + relief, r, angle + turn + span * offset * 0.83))
        for i in range(len(rows) - 1):
            for k in range(6):
                a = 6 * i + k
                b = 6 * i + (k + 1) % 6
                faces.append((a, b, b + 6, a + 6))
        faces.extend(
            [tuple(range(5, -1, -1)), tuple(range(len(verts) - 6, len(verts)))]
        )
        # radial path then transverse profile: point the cap surfaces outboard.
        if s > 0:
            faces = [f[::-1] for f in faces]
        ob = mesh(name, verts, faces, m.wheel, wheel, smooth_faces=False)
        ob.data.materials.append(m.alloy)
        for f in ob.data.polygons[:-2]:
            if f.index % 6 == 0:
                f.material_index = 1

    for j in range(7):
        a = 2 * pi * j / 7
        forged_spoke(
            "fork_%02d_" % j + key,
            a,
            [
                (0.047, -0.05, 0.31, 0.69),
                (0.078, -0.005, 0.29, 0.70),
                (0.117, 0.065, 0.193, 0.78),
                (0.152, 0.122, 0.120, 0.84),
                (0.193, 0.162, 0.077, 0.91),
                (rim - 0.025, 0.175, 0.067, 0.97),
                (rim - 0.005, 0.169, 0.085, 0.975),
            ],
        )
        forged_spoke(
            "fork_branch_%02d_" % j + key,
            a,
            [
                (0.110, 0.102, 0.068, 0.762),
                (0.139, 0.189, 0.077, 0.812),
                (0.163, 0.273, 0.071, 0.85),
                (0.202, 0.364, 0.049, 0.913),
                (rim - 0.026, 0.401, 0.044, 0.959),
                (rim - 0.006, 0.417, 0.057, 0.974),
            ],
        )
    # A shallow relief along the outer tread shoulders breaks the perfect
    # lathed rings without introducing close-up geometry around the whole tyre.
    verts, faces = [], []
    for j in range(62):
        a = 2 * pi * j / 62
        for t, dr, da in [
            (0.75, -0.0031, -0.025),
            (0.88, -0.0056, 0),
            (0.95, -0.0129, 0.035),
            (0.982, -0.0178, 0.060),
        ]:
            for k in (-0.004, 0.004):
                verts.append(pt(half * t + 0.0007, radius + dr + 0.0008, a + da + k))
        end = len(verts)
        for i in range(end - 8, end - 2, 2):
            faces.append((i, i + 1, i + 3, i + 2))
    mesh("tread_sipes_" + key, verts, faces, m.rubber, wheel, smooth_faces=False)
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
    rotor = lathe(
        "rotor",
        [
            (half * 0.29, 0.054),
            (half * 0.29, disc),
            (half * 0.326, disc),
            (half * 0.332, disc - 0.008),
            (half * 0.386, disc - 0.008),
            (half * 0.392, disc),
            (half * 0.43, disc),
            (half * 0.43, 0.054),
        ],
        m.rotor,
        brake,
        segments=64,
    )
    # Planar braking tracks and a separate bell prevent barrel-like shading
    # across the rotor face. Reuse one steel finish for the centre fasteners.
    for f in rotor.data.polygons:
        f.use_smooth = False
    # Two friction rings are bridged by curved vanes in the ventilation channel.
    vents, indices = [], []
    for j in range(30):
        a = 2 * pi * j / 30
        start = len(vents)
        for x in [0.329, 0.388]:
            for r, offset in [
                (disc - 0.012, -0.024),
                (disc, 0.012),
                (disc, 0.032),
                (disc - 0.012, -0.004),
            ]:
                vents.append(pt(half * x, r, a + offset))
        indices.extend(
            [
                tuple(start + i for i in f)
                for f in [
                    (0, 1, 2, 3),
                    (4, 7, 6, 5),
                    (0, 4, 5, 1),
                    (1, 5, 6, 2),
                    (2, 6, 7, 3),
                    (3, 7, 4, 0),
                ]
            ]
        )
    mesh("disc_vents_" + key, vents, indices, m.rotor, brake, smooth_faces=False)
    lathe(
        "rotor_bell",
        [
            (half * 0.41, 0.046),
            (half * 0.41, disc * 0.57),
            (half * 0.48, disc * 0.52),
            (half * 0.49, 0.046),
        ],
        m.duct,
        brake,
    )
    for f in wheel.children:
        if f.name.startswith(("hub_", "centre_lock_")):
            for poly in f.data.polygons:
                poly.use_smooth = False
    verts, faces = [], []
    for j in range(10):
        a = 2 * pi * j / 10
        for i in range(8):
            t = 2 * pi * i / 8
            verts.append(
                (
                    s * (cx + half * 0.51),
                    y + disc * 0.53 * cos(a) + 0.005 * cos(t),
                    radius + disc * 0.53 * sin(a) + 0.005 * sin(t),
                )
            )
        faces.append(tuple(range(len(verts) - 8, len(verts))))
    mesh("bell_bobbins_" + key, verts, faces, m.rotor, brake, smooth_faces=False)
    # Broached centre nut, chamfered hex and dark recessed bore.
    verts, faces = [], []
    for xx, rr in [
        (half * 0.80, 0.034),
        (half * 0.88, 0.034),
        (half * 0.90, 0.028),
        (half * 0.90, 0.014),
        (half * 0.83, 0.013),
    ]:
        for j in range(6):
            verts.append(pt(xx, rr, 2 * pi * j / 6 + pi / 6))
    for i in range(4):
        for j in range(6):
            faces.append(
                (
                    i * 6 + j,
                    i * 6 + (j + 1) % 6,
                    (i + 1) * 6 + (j + 1) % 6,
                    (i + 1) * 6 + j,
                )
            )
    mesh(
        "nut_" + key,
        verts,
        faces if s > 0 else [f[::-1] for f in faces],
        m.alloy,
        wheel,
        smooth_faces=False,
    )
    slots = []
    for j in range(22):
        a = 2 * pi * j / 22
        slots.append(
            [
                pt(half * 0.43 + 0.0007, disc * (0.68 + 0.245 * t), a + 0.17 * t)
                for t in series(0, 1, 5)
            ]
        )
    tube("rotor_slots_" + key, slots, 0.0015, m.duct, brake, 1)
    # Cast opposed-piston housing. Two bosses swell from the curved outer
    # shell, joined by the narrower bridge over the centre of the brake pad.
    verts, faces = [], []
    for j in range(21):
        u = j / 20
        a = 2.54 + 0.98 * u
        crown = sin(pi * u) ** 0.55
        boss = sin(2 * pi * u) ** 2
        outer = min(disc + 0.005 + 0.018 * crown, rim - 0.031)
        inner = disc - 0.031 - 0.025 * crown
        for x, r in [
            (half * 0.17, inner),
            (half * 0.18, outer - 0.006),
            (half * 0.25, outer),
            (half * 0.50 + 0.008 * boss, outer - 0.003),
            (half * 0.55 + 0.010 * boss, outer - 0.012),
            (half * 0.55 + 0.010 * boss, inner + 0.009),
            (half * 0.48, inner),
        ]:
            verts.append(pt(x, r, a))
    for j in range(20):
        for k in range(7):
            a = 7 * j + k
            b = 7 * j + (k + 1) % 7
            faces.append((a, b, b + 7, a + 7))
    faces.extend([tuple(range(6, -1, -1)), tuple(range(140, 147))])
    mesh(
        "caliper_" + key,
        verts,
        faces if s > 0 else [f[::-1] for f in faces],
        m.caliper,
        brake,
    )
    # The machined pad slot remains dark through the bridge.
    tube(
        "pad_channel_" + key,
        [
            [
                pt(
                    half * 0.551 + 0.010 * sin(2 * pi * u) ** 2,
                    disc - 0.013,
                    2.54 + 0.98 * u,
                )
                for u in series(0.16, 0.84, 16)
            ]
        ],
        0.0018,
        m.duct,
        brake,
        1,
    )
