# Averenne SR1

Begin with the side silhouette. A short front overhang, forward canopy and longer shoulder behind the doors should make the mid-engine package legible before the lights or wheels acquire detail. Carry one clean reflection from the front fender through the door, then let the rear intake and haunch break it deliberately. The signature finish is deep metallic racing green.

## Prototype package

Working envelopes in metres are a length of 4.55, width of 1.98 excluding mirrors, height of 1.16 and wheelbase of 2.70. Set the initial front and rear tyre outside diameters near 0.69 and 0.72. Use the wheelbase and ground plane as proportion checks in orthographic views. These are starting choices for the original design. Record accepted revisions and their reason after reviewing the blockout.

Use a two-seat cockpit, an engine behind the occupants, rear-drive packaging and room for a transaxle, suspension links, brakes, door openings and the moving rear aero assembly. Confirm wheel travel envelopes and believable clearances visually. Show how an assembly attaches when the part can be removed or isolated.

## Phase 1 design of record

The original launch prototype carries a low, scalloped bonnet between raised front fenders. Two narrow air channels point toward the canopy. The headlamp blade follows the brow and turns over the fender, with three small optical elements below it. A continuous shoulder runs under the side glazing before the diagonal door edge feeds a recessed intake. The rear carries a sloped louvred engine cover, two thin red light ribbons, two metal-lined exhaust outlets and a finned diffuser. Seven swept fork spokes surround each centre lock.

| Measured at frame 1           |        Metres |
| ----------------------------- | ------------: |
| Overall length including aero |         4.626 |
| Width excluding mirrors       |         2.019 |
| Width including mirrors       |         2.176 |
| Roof height                   |         1.160 |
| Wheelbase                     |         2.700 |
| Front / rear tyre diameter    | 0.690 / 0.720 |

The axle centres remain at Y −1.35 and +1.35. The primary sections span 4.55 m. The rolled nose, front splitter and tail extend the finished envelope by 76 mm. The crown and rocker flare add 39 mm to the original width target. Both changes were retained after reviewing the orthographic silhouette. The floor datum is Z 0 at the tyre contact points.

The launch paint uses linear RGB (0.010, 0.071, 0.038), metallic 0.72, roughness 0.245 and coat weight 0.40. Smoked side and front glazing reveal seat and dashboard volumes. The rear engine glass is opaque in this revision. Carbon accents use a satin material on the splitter, rocker, rear louvers and diffuser. The prototype omits engine internals and suspension geometry.

Each door has a working hinge at X ±0.903, Y −0.840, Z 0.520. Local Z rotation from 0° to ∓52° carries its glass, housing, mirror stalk, crown, skin and inner card. Wheel sockets use the axle centre and serve the wheel and tyre. The caliper and disc have a separate brake parent. The [validation report](PROTOTYPE_VALIDATION.md) records the demonstrated motion and remaining production work.

## Coordinates and interface

One Blender unit equals one metre. Use metric units, +Z up and the nose toward −Y. Set the origin on the ground, centred between axle centres on the vehicle centreline. Driver-relative left is +X and front is −Y. Export with glTF +Y up. The same car then points toward +Z, with its left still +X. The conversion maps Blender `(x, y, z)` to runtime `(x, z, -y)`. Apply it exactly once through the exporter.

- Use lower snake case and stable ASCII IDs. Use `lf`, `rf`, `lr`, `rr` for wheel corners and `left`/`right` for bilateral body parts. Keep a side suffix even when a part begins as a mirror.
- Give every runtime-addressable node a unique object name and string custom property `component_id` (example `door_left`). Export this as glTF extras. Mesh datablocks use `mesh_<part>`. Material datablocks use stable `mat_<role>` names. Names such as `Cube.001` fail asset review.
- Place rigid geometry under a local assembly pivot. Apply scale and resolve negative mirrored transforms before rigging. Record the authored rest pose. Use separate variant sockets, moving pivots and mesh children so configuration, animation and exploded offsets compose independently.

## Assembly tree

This is the contract for production organization. The prototype only needs the parts needed to judge its form and demonstrate the interface.

```text
sr1
├── body         outer shell, glazing, door hinges and closures, lighting
├── cockpit      tub, dashboard, steering, seats, trim and stitching
├── chassis      structure, subframes, mounts and floor
├── suspension   corner carriers, arms, springs and dampers
├── wheels       corner sockets, wheel designs and tyres
├── brakes       corner disc, caliper and hub assemblies
├── powertrain   engine, transaxle, differential and drive shafts
└── aero         splitter, undertray, diffuser, moving rear element
```

| Interface            | Construction test                                                                                                                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Door hinge           | Origin sits on the actual hinge line. Parent the interior card, glass and seals to the door. Inspect the complete sill and jamb open.                                                                                                                                                                        |
| Wheel / brake corner | Put the swap socket at the axle centre with the same axes, bead diameter and offset for every compatible design. Spin wheel and rotor about the axle while the caliper stays on the carrier.                                                                                                                 |
| Lights / aero        | Separate lens and emitter materials. Animate the rear element about its actual linkage. Use stable action names such as `door_left_open` and `rear_aero_deploy`. Rest and end poses must survive export.                                                                                                     |
| Exploded inspection  | Give each removable group a parent-space separation direction and distance in metres in its manifest. Offset from its captured rest transform by the normalized separation. At zero it must reassemble exactly, including after repeated isolation. Model backs, mating faces, fasteners and visible mounts. |

## Material roles

Start with `mat_body_paint`, `mat_trim_metal`, `mat_glass`, `mat_wheel_finish`, `mat_brake_caliper`, `mat_tyre`, `mat_seat_upholstery`, `mat_stitch`, `mat_lamp_lens` and `mat_lamp_emitter`. Use separate slots for independently configurable surfaces. Share role materials across compatible meshes and clone deliberately for per-instance edits. Define the mapping from user-facing option to ID in the manifest. Keep colours in sRGB at the UI boundary and non-colour maps linear.

Use grazing highlights and neutral studio lighting to judge the paint before adding clearcoat and a restrained viewing-angle tint. Keep glass legible at the silhouette. Review leather scale, seam depth, tyre contact and brake thickness at intended camera distances. Signature lamp, intake and surfacing geometry must be original. Compare the silhouette across several references and remove cues that make it read as a replica.

## Browser revision 1.0.0

The standard GLB retains the prototype silhouette and triangle count. Rigid surfaces share batches inside their nearest pivot. Four wheel sockets and both independently animated closures remain addressable. Glass uses a portable alpha of 0.84 and roughness 0.13. Exterior finish and wheel finish have semantic material slots. The rear aero is fixed. The [definition](../public/models/sr1/1.0.0/definition.json) provides bounds, clip origins, camera views and wheel separation offsets.

## SR1 configuration revision 1.1.0

The exterior keeps the prototype body, track, wheelbase, tyre sizes and two hinge assemblies. Turbine five swaps the spoke geometry on all four wheels while retaining the barrel, brake and hub positions. Separate slots control the rim, accent and caliper colours. Touring and Club front seats share the cockpit attachment positions. Club adds a deeper pan, shoulder bolsters and quilted backrest seams. The upholstery, stitching and dashboard have independent finishes.

Rear options include a clean deck, a low spoiler and a twin-pylon wing. Front blades and extended rear strakes can be fitted independently or together with Touring, Sport and Circuit packages. All choices fit within the registered vehicle bounds. The eight material slots and their defaults are in the [1.1.0 definition](../public/models/sr1/1.1.0/definition.json).

## SR1 inspection revision 1.2.0

Eight inspection groups cover bodywork, aerodynamics, interior, chassis, powertrain and drive, suspension, brakes and wheels. The revision adds a rail-and-crossmember cradle, mid-engine casting and transaxle, twin inlet banks, exhaust primaries, half-shafts, wishbones, uprights and coaxial spring/damper pairs. The existing rotor and caliper assemblies separate independently from the rolling assemblies. The Circuit wing moves on fixed sleeves. Steering turns the rim and front running gear together. Driver and passenger eye points sit within the prepared cockpit. Geometry and airflow paths illustrate a design concept. Vehicle dimensions, palettes and fitted options carry forward from Phase 4.

## SR1 exterior revision 1.3.0

The body measures 4.626 m long, 2.035 m wide across the skin and 1.138 m high. The mirrors bring the registered width to 2.176 m. Wheelbase, rolling radii, axle sockets and both door hinges carry forward. A lower glazed crown, curved front screen and narrower ceramic borders sit between pronounced front fenders and a louvred rear screen. The upper door shoulder continues into the rear intake return. At the rear, a segmented light ribbon follows the transom above a recessed grille, two metal exhaust mouths and a moulded twin-exit diffuser. The front lamps combine a curved fender blade with recessed projection optics.

Both wheel choices have separately finished spoke lands and a centre lock. The road wheel has seven split forks, the alternative five swept blades. Rotor rings, mounting bells and calipers sit behind the spokes on the existing brake carriers. The Circuit blades and strakes follow the respective bumper sections. The registered racing green remains `#194b37`. Its new-build finish uses 0.61 metallic, 0.28 roughness and 0.53 clearcoat. Saved material values restore individually. [Manifest](../public/models/sr1/1.3.0/definition.json) · [Studio and browser plates](EXTERIOR_REVIEW.md)

## SR1 interior and mechanical revision 1.4.0

Two formed seat carriers support separate head, back and thigh pads. Both fit the original seat sockets. Touring uses shallower lateral restraints. Club uses deeper shoulder and thigh restraints and a darker, more tightly fluted insert. Perforations and short paired stitch runs follow the padded face. New builds pair Saddle upholstery with a graphite microsuede instrument brow. The eight material roles and five variant groups retain their identifiers.

The cluster, fixed column shroud, paddle-equipped flat-bottom wheel, selector bridge, door armrests and rear belt anchors fit within the accepted glasshouse. A lined bulkhead separates the cockpit from the engine compartment. Driver and dashboard poses are tuned for the revised cluster. Steering and closure pivots retain their previous origins and axes.

The illustrative mechanical package includes boxed sills, apertured bulkheads, a central floor spine, cast damper towers, wishbone bushes, ball joints, bearing carriers, vented rotors and stepped inner wheel barrels. A V-bank engine, individual intake and exhaust runners, a ribbed transaxle housing and bellows-covered half-shafts sit between the rear wheels. Assembly offsets, exterior envelope and wheelbase carry forward. [1.4.0 definition](../public/models/sr1/1.4.0/definition.json) · [Refinement evidence](INTERIOR_REVIEW.md)

## SR1 exterior revision 1.5.0

The bonnet rises to 701 mm near the front axle station. A continuous transverse section joins its centre to the fender crown. A longer nose transition keeps adjacent forebody sections in longitudinal order. The door and rear-quarter skins retain the opening seam with a shallower lower return. The deck falls beneath the rear glazing rebate. Rim branches retain the registered option roots and expose more of the brake disc. The exterior envelope, nominal wheelbase and configuration generation carry forward. [Neutral clay and moving reflections](SURFACE_REFINEMENT.md)

## SR1 exterior revision 1.6.0

The bonnet centre is 752.5 mm above ground at the front axle. Its section falls 7.5 mm across the first 400 mm toward either fender. A separate rail crests 30.1 mm above centre. The upper arch openings have nominal radii of 375 mm front and 392 mm rear, concentric with the 345 mm and 360 mm tyres. The pan and diffuser returns follow the fixed ride-height wheel envelopes. [Measured sections and steering evidence](SR1_GEOMETRY_REVIEW.md)
