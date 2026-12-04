# SR1 exterior geometry, revision 1.6.0

The front axle runs beneath a broad crowned bonnet and two lower fender rails. The opening ahead of each front tyre now follows the tyre in physical space. The wheelbase, tyre dimensions and suspension hard points carry forward from 1.5.0.

[Matched bonnet and wire closeups](reviews/sr1-geometry/hood-comparison.jpg) · [Painted exterior from four angles](reviews/sr1-geometry/painted-comparison.jpg) · [Wheel, fascia and diffuser](reviews/sr1-geometry/wheel-and-fascia.jpg) · [Matched browser screenshots](reviews/sr1-geometry/showroom-comparison.jpg)

## Surface reconstruction

On the previous bonnet a transverse section climbed continuously from the centre toward the fender. At the front axle the first 400 mm of that climb accounted for 41 mm of height. Revision 1.6.0 uses a cubic longitudinal spine, outward camber across the central sheet, a separately controlled outer rail and a rolled edge. A rounded shut line bounds the bonnet. Each front wing now has an uninterrupted crown from the lamp to the door.

The first rebuilt sheet corrected the transverse curvature, but the clay and painted studies still showed a prominent outer ridge and angular front corners on the shut line. Subsequent passes lowered the rail, rounded the front perimeter and adjusted the crown where it rolls into the flank. The door has a single broad hollow. The intake return and rear fairing share a depth profile with matched tangents across their intermediate rows. The outer diffuser tunnels terminate behind the rear tyre envelopes.

| Native front-axle section                  |   Before |    After |
| ------------------------------------------ | -------: | -------: |
| Bonnet centre above ground                 | 701.0 mm | 752.5 mm |
| Centre height minus height 400 mm outboard | −41.1 mm |  +7.5 mm |
| Highest outer point above centre           | 100.0 mm |  30.1 mm |

Measurements come from vertical ray intersections with the native panel meshes at 10 mm intervals. All five longitudinal stations changed from a sunken centre to a crown. At the front axle a centred 100 mm finite difference shows negative transverse curvature across the middle half-metre, then a change of curvature into the fender rail. Blank samples on the graph correspond to panel gaps or the displayed curvature range. Of 30,810 longitudinal edges tested on ten upper panels, none reversed direction. No quad on those panels collapsed. The greatest normal difference at the 124 sampled shared boundary positions was 0.114°. These measurements describe the sampled mesh boundaries. CAD continuity certification would require a separate analysis.

[Measured section and curvature](reviews/sr1-geometry/axle-section.png) · [Before samples](reviews/sr1-geometry/before/sections.json) · [After samples](reviews/sr1-geometry/after/sections.json) · [Surface-row results](reviews/sr1-geometry/surface-rows.json)

The wire study traces every fourth row of actual mesh edges. The reflection sequence moves a rectangular light through 4.8 m with camera, vehicle and paint fixed. The upper door and bonnet can be examined under the same moving highlight in both revisions.

[Matched reflection frames](reviews/sr1-geometry/reflection-sequence.jpg) · [Moving reflection study](reviews/sr1-geometry/reflection-sweep.mp4) · [Front elevation](reviews/sr1-geometry/after/front_ortho.jpg) · [Rear elevation](reviews/sr1-geometry/after/rear_ortho.jpg)

## Wheel packaging

The earlier arch cutter used the longitudinal station of the design grid. The nose sweep moved the outer skin away from that station, shifting the leading edge of the aperture into the tyre. The generator now inverts the plan sweep before laying out the arc rows. The outer opening and its liner share the same boundary. The nominal upper arch radii exceed the tyre radii by 30 mm at the front and 32 mm at the rear. The inner front closure moves inboard, and the floor narrows beside each wheel. A second narrow-phase check exposed two internal front-wheel contacts. The outer caliper bridge now clears the barrel, and the roots of the directional blades clear the rotor bell.

The native clearance test includes the complete tyre, barrel, both interchangeable wheel designs and the brake in one conservative convex envelope at each corner. It checks against the body, aero, chassis and cockpit. A separate triangle test checks the free-running barrel, tyre and spokes against brake geometry in the native master. These components follow the same pivot under steering. The hub, fasteners and mating surfaces have intentional mechanical connections.

Each front wheel was evaluated at 53 angles spanning −0.22 to +0.22 radians, covering the registered actuation and its mirror. At each sample the hull expands enough to enclose the intervening yaw travel plus a 1 mm allowance. The rear wheels have fixed steering. Both the native source and the two decoded GLBs passed the envelope check at all four corners. Individual brake pieces are batched in the GLBs, so the internal spoke/brake check is performed on the source. This validates the application's steering travel at its authored ride height. Suspension compression and tyre deformation would require additional geometry and tests.

[Sixteen wheel and steering closeups](reviews/sr1-geometry/steering-inspection.jpg) · [Original contacts](reviews/sr1-geometry/before-clearance.json) · [Revised native results](reviews/sr1-geometry/after-clearance.json) · [Standard-tier sweep](reviews/sr1-geometry/standard-clearance.json) · [Compact-tier sweep](reviews/sr1-geometry/compact-clearance.json)

## Browser delivery

| Tier     | Previous triangles | Current triangles | Previous bytes | Current bytes |
| -------- | -----------------: | ----------------: | -------------: | ------------: |
| Standard |            413,144 |           421,016 |      4,955,788 |     5,023,152 |
| Compact  |            169,154 |           171,757 |      2,612,932 |     2,637,832 |

Both tiers retain 84 nodes, 94 primitives, 27 materials and both door animation clips. The vehicle ID and configuration generation remain stable. The only definition changes are the asset revision and the two GLB paths. This preserves the existing build, camera, hotspot, variant and assembly bindings, including the existing fitted-option image URLs. Blender preflight, Khronos validation and decoded reimport passed. The standard decoded mesh retains the informational degenerate-triangle notice present in 1.5.0. Both locally served GLB hashes matched the [pack report](reviews/sr1-geometry/exports.json). Two independent native builds produced identical evaluated inventories, with SHA-256 `e45932a22b305009a10aac110702c2e47ac741953186f4928e6887bb4331c969`.

The matched showroom photographs were captured in the production application using Chromium and Metal on macOS. Desktop screenshots are 1440 × 900. Mobile screenshots use a 390 × 844 emulated viewport. The original 1.5.0 frames use the same public rooms and default camera. Browser JPEG export, pearlescent paint and cockpit entry were exercised during capture.

| Room             | Desktop                                                       | Mobile                                                       |
| ---------------- | ------------------------------------------------------------- | ------------------------------------------------------------ |
| Architectural    | [Screenshot](reviews/sr1-geometry/after/pavilion-desktop.jpg) | [Screenshot](reviews/sr1-geometry/after/pavilion-mobile.jpg) |
| Gallery          | [Screenshot](reviews/sr1-geometry/after/gallery-desktop.jpg)  | [Screenshot](reviews/sr1-geometry/after/gallery-mobile.jpg)  |
| Coastal Overlook | [Screenshot](reviews/sr1-geometry/after/coast-desktop.jpg)    | [Screenshot](reviews/sr1-geometry/after/coast-mobile.jpg)    |

The production build and complete quality suite passed, including formatting, lint, TypeScript, 23 unit tests and 120 Chromium browser tests across desktop and emulated mobile. The tests exercised configuration, inspection, exploded reassembly, camera transitions, photography, saved builds and share restoration. The compatibility test includes archived 1.5.0 fitments. Both visual regression baselines were refreshed after reviewing their geometry differences. Physical-device performance was outside this geometry review.

## Reproduce the geometry review

Run from the repository root using Blender 5.1.1. The native mesh generation, tracked source and two-tier packing procedure are in the [asset pipeline](ASSET_PIPELINE.md). For the diagnostic views and steering check, use the following commands. The packing step produces the decoded GLBs required for the final two sweeps.

```sh
master=assets/source/sr1/1.6.0/averenne_sr1.blend
definition=public/models/sr1/1.6.0/definition.json
review=assets/generated/sr1-geometry-review
mkdir -p "$review"
blender -b "$master" --python-exit-code 1 -P tools/blender/review_hood.py -- "$review"
blender -b "$master" --python-exit-code 1 -P tools/blender/review_arches.py -- "$definition" "$review/arches"
blender -b "$master" --python-exit-code 1 -P tools/blender/check_wheel_clearance.py -- "$definition" "$review/clearance.json"
blender -b "$master" --python-exit-code 1 -P tools/blender/review_exterior.py -- "$review/paint"
for tier in standard compact; do
  blender -b --factory-startup --python-exit-code 1 -P tools/blender/check_wheel_clearance.py -- "$definition" "$review/$tier.json" --decoded "assets/generated/runtime/sr1-$tier-decoded.glb"
done
```

Substitute the archived 1.5.0 inputs and append `--baseline` to the native clearance command to record the known contacts without failing the command. Run the generator with `--sweep` to reproduce the moving strip. For the public room captures, serve the production build and run `node tools/environments/refinement-review.mjs http://127.0.0.1:4431 assets/generated/geometry-browser after`.
