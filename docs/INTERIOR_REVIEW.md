# SR1 cockpit and mechanical refinement · Phase 7B

The 1.4.0 SR1 is ready for visual acceptance. The driver now looks through a flat-bottom wheel at a recessed instrument cluster. The cockpit lifts out as a trimmed assembly, and removing the body exposes the bulkheads, suspension mounts, V-bank engine and transaxle. The body envelope, wheelbase, door hinges and steering axes carry forward from the accepted exterior. [Complete Blender master](../assets/source/sr1/1.4.0/averenne_sr1.blend) · [Standard GLB](../public/models/sr1/1.4.0/standard.glb) · [Compact GLB](../public/models/sr1/1.4.0/compact.glb)

## Release polish on SR1 1.6.0

The browser renderer adds fine, derivative-filtered object-space grain to the SR1’s existing upholstery and dash slots. Saddle leather gets subtle texture even in the Plain finish. Microsuede and twill retain their distinct responses. The 1.6.0 Blender source, mesh and configuration IDs carry forward. [New driver-seat capture](portfolio/current/cockpit.jpg)

## Visual evidence

The plates place accepted revision 1.3.0 on the left and 1.4.0 on the right. The browser cockpit comparison uses Saddle upholstery, the same microsuede dash preset and the Gallery room on both cars. The seat closeup compares the Touring option. Both inspection sequences subsequently fit the Club bucket. Driver and detail cameras use the poses shipped with each revision. The four Blender studies hold camera positions, lenses, floor, lighting and exposure fixed. They show the native materials encoded in each revision's standard GLB.

| Comparison                                                                    | Included views                                                              |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| [Cockpit and seats](reviews/interior/cockpit_comparison.jpg)                  | Driver’s seat, upholstery closeup and dashboard with steering wheel         |
| [Inspection and technical layers](reviews/interior/inspection_comparison.jpg) | 100% exploded view, powertrain isolation, X-ray with airflow and annotation |
| [Neutral Blender studies](reviews/interior/studio_comparison.jpg)             | Touring seat pair, instrument panel, drivetrain and chassis                 |

| In the product       | Final captures                                                                                                                                                                                                                                                                                                         |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configure → Interior | [Touring](reviews/interior/after/interior_configuration.jpg) · [Club](reviews/interior/after/club_seat.jpg) · [Phone](reviews/interior/after/interior_mobile.jpg)                                                                                                                                                      |
| Inspect → Cockpit    | [Driver](reviews/interior/after/cockpit.jpg) · [Dashboard](reviews/interior/after/dashboard.jpg) · [Passenger](reviews/interior/after/passenger.jpg) · [Phone](reviews/interior/after/cockpit_mobile.jpg)                                                                                                              |
| Inspect → Assemblies | [Full separation](reviews/interior/after/exploded.jpg) · [Phone](reviews/interior/after/exploded_mobile.jpg) · [Drive](reviews/interior/after/powertrain.jpg) · [Chassis](reviews/interior/after/chassis.jpg) · [Suspension corner](reviews/interior/after/suspension.jpg) · [Brake](reviews/interior/after/brake.jpg) |
| Inspect → Technical  | [Rear-quarter X-ray with illustrative flow and drive annotation](reviews/interior/after/technical.jpg)                                                                                                                                                                                                                 |
| Photography          | [90 mm composition](reviews/interior/after/photography.jpg) · [Downloaded 3840 × 2681 JPEG](reviews/interior/after/photograph.jpg)                                                                                                                                                                                     |

## Modelling decisions

**Cockpit.** The rolled instrument brow follows the cowl and wraps over a recessed fascia. The driver’s binnacle contains a stationary tachometer scale, neutral gear indication and speed readout. A fixed column shroud meets the original rotating helm pivot. A padded boss, thumb grips, shift paddles and machined spokes distinguish the steering wheel from the instrument cluster behind it. The central bridge carries a raised selector and two rotary controls. Sculpted door caps, armrests, inner pulls, toe boards, pedal pads, belt anchors and a separate floor liner complete the visible cabin.

**Seats and trim.** Each seat has a composite carrier, mounting runners, shaped squab, separate thigh and shoulder bolsters, head restraint and pressed backrest insert. Touring and Club differ in restraint depth, fluting and insert tone. The stitch geometry follows each pad face. Small perforations and relative dye colours give the insert depth when users change the upholstery. The existing Nappa, grain and microsuede controls remain available. New builds use the existing Saddle colour with a graphite microsuede dashboard. A restored build keeps its stored colours, finish and installed seats. [Seat source](../tools/blender/sr1/seats.py) · [Cabin source](../tools/blender/sr1/cabin.py)

**Mechanical assemblies.** The chassis uses boxed sills, open bulkheads, a centre spine, seat cross-ties and formed damper towers. The V-bank engine has separate covers, flanges, intake runners, bundled exhaust primaries, recessed collector outlets, a finned sump and a ribbed transmission case. The suspension corners have bushed wishbones, stepped dampers, ball joints and bearing carriers. The axle bellows, two rotor friction faces, swept ventilation vanes and stepped inner barrels remain visible from the backs of the isolated assemblies. The wheel faces and aero options retain the accepted 7A design. These parts illustrate the SR1’s packaging and assembly relationships. The technical overlay continues to label its airflow as illustrative. [Mechanical source](../tools/blender/sr1/mechanics.py) · [Brake and wheel source](../tools/blender/sr1/wheels.py)

## Changes driven by review

1. The accepted cockpit camera showed exposed structure below the dashboard. The seat closeup showed the engine in the cabin and long thread lines lifting off the seat. The first pass established the seat carriers, cockpit architecture and mechanical castings.
2. The first Blender seat pair showed abruptly cut shoulders and a flat squab nose. The browser revealed a steering rim crossing the dial and a dashboard camera looking through a seat shoulder. The next pass tapered the restraints, added the thigh pads, moved the bulkhead, and adjusted the binnacle and camera sightlines.
3. The second-pass compact Gallery orbit reached 190,050 triangles. Most additional cost came from fillets on small pressings, brake edges and fittings. Selective bevels, lower segment counts and shared metallic draws brought the active view below 180,000 while preserving the closeup geometry.
4. A through-glass photograph and an isolated suspension corner prompted the quarter-light linings and outboard joint connections. During the material check, the first exported dye multiplier occupied a secondary colour attribute. The corrected export puts it in the channel read by the browser. Both decoded tiers contain distinct Touring and Club insert multipliers, neutral white for undyed upholstery and separate alloy and bronze colours. Joining the upholstery to untreated siblings also blackened the door paint, glass and stitching. Those siblings now receive neutral white. A dedicated regression decodes both shipping tiers and checks the multipliers on the cockpit, doors and both seats. Switching from Ivory to Crimson changed 2,623 seat-view pixels by more than eight green-channel levels, with differences confined to the stitching. The crop shows Ivory on the left and Crimson on the right. [Stitching comparison](reviews/interior/after/stitching_comparison.jpg) · [Decoded material tests](../src/vehicles/sr1-materials.test.ts)
5. The compact Circuit package with turbine wheels and Club seats initially reached 102 draws in the pavilion. The brake hats, ventilation details and friction rings now use a single metal finish with vertex colours for the dark oxide and machined steel. Each caliper keeps its configurable material. Combining the fixed finishes saves four draws across the whole car. This brings the equipped compact pavilion view to 98 draws. [Configured compact measurements](reviews/interior/after/circuit_compact.json)

## Compatibility and verification

The registry selects asset 1.4.0 within configuration generation 1. The 45 component bindings, eight configurable material roles, five variant groups, two door clips, actuator definitions, 21 separation translations and measured rest bounds remain compatible. The native master now contains the alternative parts and the mechanics as editable objects. The default road fitment is visible when it opens. The exporter enables every alternative for the browser’s existing socket system. [Manifest](../public/models/sr1/1.4.0/definition.json) · [Asset pipeline](ASSET_PIPELINE.md)

- Blender 5.1.1 passed preflight. Two native generations matched in evaluated geometry, hierarchy, materials and transformations. The final inventory contains 832 objects and 423,960 evaluated triangles across all options. Inventory SHA-256 is `7424d968fd661b7c8047bbc2439a379c5aa3fb50daccce3035aa71ef20370e49`.
- Export and packing from the independently rebuilt master reproduced the shipping digests. Both SR1 and carrier tiers passed decoded Blender reimport. Khronos checks recorded zero errors and warnings for shipping and decoded GLBs. The standard SR1 retains an informational degenerate-triangle notice, also present in 1.3.0. The registered carrier GLBs retained their accepted digests. [Export report](reviews/rendering/exports.json)
- The release suite exercises all advertised material and component options, cockpit camera controls, reversible door and steering motion, deterministic separation, picking, isolation, X-ray, airflow, resource cleanup, photography and build management. The compatibility regression restores actual 1.2.0 and 1.3.0 saved configurations, including their original upholstery and dash selections. [Build restore tests](../src/builds/records.test.ts) · [Browser tests](../tests/browser/)
- `npm run check` passed formatting, lint, 16 unit tests, strict TypeScript, the production build and 40 desktop/mobile browser tests. Both showroom references were visually compared with the accepted images. The differences follow the visible cabin and wheels. Vite continues to flag the existing graphics bundle size.

## Measured cost

Chromium 159.0.8154.6 on Apple M1 with ANGLE Metal, Node 26.13.1 and the production loopback preview. Each inspection measurement uses the default fitment in Gallery, a five-second warmup and 30 seconds of continuous camera input. Desktop is 1440 × 900 at render DPR 1.5. Compact is touch-emulated 390 × 844 at render DPR 1. Cold startup totals include the default Architectural room. File sizes use decimal MB. [Accepted timing data](reviews/interior/before/) · [Final timing and room data](reviews/interior/after/)

| Measure                                 |      Standard 1.3.0 → 1.4.0 |       Compact 1.3.0 → 1.4.0 |
| --------------------------------------- | --------------------------: | --------------------------: |
| Vehicle GLB, all fitments               |            4.748 → 5.077 MB |            2.448 → 2.657 MB |
| Packed triangles, all fitments          |           397,872 → 423,960 |           158,407 → 172,640 |
| Architectural cold startup              |            5.819 → 6.147 MB |            3.141 → 3.350 MB |
| Normal Gallery orbit, triangles / draws | 383,966 / 92 → 413,262 / 90 | 159,319 / 92 → 174,762 / 90 |
| Exploded orbit, mean FPS / p95 ms       | 59.97 / 16.8 → 60.00 / 16.7 | 60.00 / 16.7 → 60.00 / 16.8 |
| X-ray and airflow, mean FPS / p95 ms    | 59.14 / 16.7 → 59.70 / 16.7 | 60.00 / 16.7 → 60.00 / 16.8 |

All three environments stayed within the normal exterior triangle, draw and cold-transfer budgets for the default fitment. Architectural reached 94 draw calls in the default fitment and 98 on compact with Club seats, turbine wheels and Circuit aero. Gallery had the most visible triangles. Both desktop inspection orbits met the 16.7 ms p95 target at the benchmark’s reporting precision. Both compact orbits recorded 16.8 ms p95 against a 33.3 ms target. [Graphics budgets](ARCHITECTURE.md#initial-performance-budgets)

## Reproduction

Use the pinned Blender and Node toolchains from the [pipeline](ASSET_PIPELINE.md). Run from the repository root. A second `build_sr1.py` run to a different output directory can be compared with `cmp` on the native inventories. Passing that second master to the exporter exercises the entire build a second time.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/blender/preflight.py
blender -b --factory-startup --python-exit-code 1 -P tools/blender/build_sr1.py -- --output assets/generated/interior/master
blender -b --factory-startup --python-exit-code 1 -P tools/blender/export_vehicles.py -- --sr1-source assets/generated/interior/master/averenne_sr1.blend
npm run assets:pack
blender -b --factory-startup --python-exit-code 1 -P tools/blender/check_runtime.py
npm run build
npm run preview -- --host 127.0.0.1 --port 4183 --strictPort
```

Use another terminal for the review. The decode command removes mesh compression for Blender without changing the source meshes. The native study uses Cycles at 1100 × 740 and 24 samples. Run the browser benchmarks after rendering completes. The plate compositor requires Pillow 12 or later.

```sh
VEHICLE_ID=sr1 npm run assets:previews
npm run build
REVISION=before node tools/vehicles/interior-review.mjs
node tools/vehicles/interior-review.mjs
MOBILE=1 node tools/vehicles/interior-review.mjs
node tools/vehicles/decode-review.mjs public/models/sr1/1.3.0/standard.glb assets/generated/interior/before.glb
node tools/vehicles/decode-review.mjs public/models/sr1/1.4.0/standard.glb assets/generated/interior/after.glb
blender -b --factory-startup --python-exit-code 1 -P tools/blender/review_interior.py -- assets/generated/interior/before.glb docs/reviews/interior/before
blender -b --factory-startup --python-exit-code 1 -P tools/blender/review_interior.py -- assets/generated/interior/after.glb docs/reviews/interior/after
python3 tools/blender/exterior_sheets.py --review interior
REVISION=before BENCH=1 node tools/vehicles/interior-review.mjs
BENCH=1 node tools/vehicles/interior-review.mjs
REVISION=before FITMENT=1 node tools/vehicles/interior-review.mjs
FITMENT=1 node tools/vehicles/interior-review.mjs
RESOURCES=1 REVIEW_DIR=docs/reviews/interior/after node tools/vehicles/exterior-review.mjs
npm run check
```

## Phase 7C readiness

This asset is ready for manual sign-off. The instruments and selector are static presentation geometry. At macro distances the perforations, wheel-barrel steps and the transition between brake faces and vents resolve to geometry. The glass still carries substantial Gallery reflections at shallow angles. A physical phone and Safari remain outstanding for closeup shading, memory and sustained frame pacing.
