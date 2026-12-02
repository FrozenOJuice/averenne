# Averenne SR1

Begin with the side silhouette. A short front overhang, forward canopy and longer shoulder behind the doors should make the mid-engine package legible before the lights or wheels acquire detail. Carry one clean reflection from the front fender through the door, then let the rear intake and haunch break it deliberately. The signature finish is deep metallic racing green.

## Prototype package

Working envelopes in metres are a length of 4.55, width of 1.98 excluding mirrors, height of 1.16 and wheelbase of 2.70. Set the initial front and rear tyre outside diameters near 0.69 and 0.72. Use the wheelbase and ground plane as proportion checks in orthographic views. These are starting choices for the original design. Record accepted revisions and their reason after reviewing the blockout.

Use a two-seat cockpit, an engine behind the occupants, rear-drive packaging and room for a transaxle, suspension links, brakes, door openings and the moving rear aero assembly. Confirm wheel travel envelopes and believable clearances visually. Show how an assembly attaches when the part can be removed or isolated.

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
