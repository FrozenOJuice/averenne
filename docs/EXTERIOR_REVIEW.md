# SR1 exterior review · Phase 7A

SR1 1.3.0 is ready for visual acceptance. The side profile keeps the wheelbase and mid-engine proportions of the accepted car. The largest visible changes are the tighter greenhouse, the highlight flowing from the lower door into the rear intake, the dished wheels and the recess beneath the rear lights. The car measures 4.626 × 2.035 × 1.138 m excluding mirrors. The roof is 22 mm lower and the maximum body width is 16 mm greater. [Editable master](../assets/source/sr1/1.3.0/averenne_sr1.blend) · [Standard GLB](../public/models/sr1/1.3.0/standard.glb) · [Compact GLB](../public/models/sr1/1.3.0/compact.glb)

## Visual evidence

Each plate places the accepted asset on the left and the refined asset on the right. The seven native cameras use the same studio lighting, 1152 × 720 frame and 24 Cycles samples on each master. The showroom comparison uses the same application, rooms and camera presets with each vehicle definition. Vehicle-aware framing follows each revision's measured bounds.

| Plate                                                            | Views                                                                |
| ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| [Exterior proportions](reviews/exterior/exterior_comparison.jpg) | Front three-quarter, rear three-quarter, side profile and top        |
| [Exterior details](reviews/exterior/detail_comparison.jpg)       | Front wheel, front fascia and rear diffuser                          |
| [Showroom comparison](reviews/exterior/showroom_comparison.jpg)  | Front quarter in Architectural and Gallery, rear quarter in Blackbox |

| Browser workflow | Final production captures                                                                                                                                                                                                                            |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Showroom         | [Architectural](reviews/exterior/after/showroom_architectural.jpg) · [Gallery](reviews/exterior/after/showroom_gallery.jpg) · [Blackbox](reviews/exterior/after/showroom_blackbox.jpg) · [Gallery profile](reviews/exterior/after/showroom_side.jpg) |
| Configure        | [Seven fork](reviews/exterior/after/configure_wheel.jpg) · [Turbine five](reviews/exterior/after/configure_turbine.jpg) · [Circuit package](reviews/exterior/after/configure_aero.jpg)                                                               |
| Inspect          | [Both doors open](reviews/exterior/after/inspect_doors.jpg) · [Installed components at 72% separation](reviews/exterior/after/inspect_assemblies.jpg)                                                                                                |
| Photography      | [Composition and controls](reviews/exterior/after/photography.jpg) · [Downloaded 3840 × 2681 JPEG](reviews/exterior/after/photograph.jpg)                                                                                                            |
| Phone framing    | [Compact Architectural, 375 × 812](../tests/browser/foundation.spec.ts-snapshots/foundation-mobile-darwin.png)                                                                                                                                       |

The full-resolution individual images use matching filenames in the [before](reviews/exterior/before/) and [after](reviews/exterior/after/) directories.

## Design and iteration

- **Body and closures.** The shared section curves now carry a fuller front fender into the door shoulder. A concave lower door and a swept intake return give the flank a second, lower highlight. The side sill tapers into the wheel openings. The bonnet gaps and door cuts are bounded by neighbouring surfaces. Door skins, inner cards, side glass, mirrors and mirror stems still follow their original hinges.
- **Glass and paint.** The screen bows in plan and across the car. A ceramic border follows its edge, and the rear glass meets the deck between the flying buttresses. In Gallery, the wheel and seat shapes are visible through the screen. Native glass uses an angle-dependent transparent mix. The web asset uses a single thin, non-metallic alpha surface at 0.63 opacity and 0.066 roughness. The racing-green default retains its colour with a broader base highlight and a distinct clearcoat reflection. [Vehicle specification](VEHICLE_SPEC.md)
- **Wheels and lamps.** Seven forked spokes have changing depth and narrow cut faces. Five broader turbine blades use the same sockets, rim and accent controls. The centre lock, flat swept rotor surface, bell fasteners and shaped caliper give the closeup a readable order of depth. The front brow wraps onto the fender above three projection optics. A slimmer interrupted red ribbon follows each rear shoulder. Stamped grille cells replace the dense tubular weave.
- **Rear and aero.** In the first pass, the exhausts projected beyond the lower bumper and the corner returns left a visible gap. The next pass fitted the tips into a pressed cassette and closed its ends. The Blackbox image still showed a bright horizontal band below it. A material-isolation view identified the separate underfloor. Shortening the underfloor, fitting it behind the rising tunnel and giving the inner surfaces a rough, low-specular finish removed that band. The final closeups also led to lowering the front damper top mounts below the bonnet and rooting the optional front blades and rear strakes in the fitted bumper sections.
- **Visual limits.** The large native softbox still occupies a wide area of the front screen at its reflection angle. The ceramic border, screen curvature and visible cabin make the edge easier to read. Blackbox keeps the underside especially dark, so Gallery or the native detail plate is better for inspecting the tunnel walls. The newly visible cockpit and the back faces exposed during disassembly retain their earlier level of detail.

## Compatibility and verification

The asset version advances to 1.3.0 within configuration generation 1. All eight material slots, five variant groups, wheel sockets, actuator targets, door clips, camera targets and separation bindings retain their IDs. Saved builds keep their original paint values, including the 1.2.0 metallic and clearcoat settings. New builds receive the revised defaults. An added regression test restores a share snapshot from the actual 1.2.0 definition with customized calipers and alternative components in every group. The carrier registrations and both carrier GLB digests match the accepted revision. [Definition](../public/models/sr1/1.3.0/definition.json) · [Build compatibility test](../src/builds/records.test.ts)

- Blender 5.1.1 passed preflight. Two clean native generations produced the same inventory, with 354 components and 340,580 evaluated triangles in the exterior master. The inventory SHA-256 was `67fe12bf63cea97c73dd385c4e672a5ee680bb6dda71a1cfd396b8b71d3cdad6`. The runtime preparation adds mechanical assemblies and fitted options before compression.
- Two independent exports and packs produced matching SHA-256 values for all four GLBs. Decoded assets reimported into clean Blender scenes and passed the bounds check on both tiers for both vehicles. The shipping and decoded validators reported zero errors and warnings. The decoded standard SR1 retains an informational degenerate-triangle diagnostic, also present in 1.2.0. [Export inventory, hashes and validator diagnostics](reviews/rendering/exports.json)
- The release check passed formatting, lint, strict TypeScript, the production build, 13 unit tests and 40 Chromium scenarios at desktop and phone sizes. Coverage includes every advertised swatch and component, door and wing operation, separation reversal and reassembly, isolation, mode switching, vehicle replacement, resource cleanup, save/share/restore and image download. The desktop and phone baseline changes were reviewed against the old images before adoption. The production build retains the existing Vite advisory about the size of the graphics chunk.

## Performance

Chromium 159.0.8154.6, ANGLE Metal on Apple M1, Node 26.13.1, production loopback preview. Each Gallery orbit used a fresh browser context, a five-second warmup and 30 seconds of rendered-frame intervals. Desktop used a 1440 × 900 viewport at DPR 1.5. Compact used 390 × 844 touch emulation at render DPR 1. File and transfer sizes below are decimal MB. GLB triangle counts include all options. Orbit counts include the room and the installed parts.

| Measure                             |   Standard 1.2.0 → 1.3.0 |    Compact 1.2.0 → 1.3.0 |
| ----------------------------------- | -----------------------: | -----------------------: |
| Vehicle GLB                         | 5.205 → 4.748 MB (−8.8%) | 2.563 → 2.448 MB (−4.5%) |
| Packed triangles                    |        437,128 → 397,872 |        169,159 → 158,407 |
| Architectural cold startup transfer |           6.30 → 5.82 MB |           3.28 → 3.14 MB |
| Gallery orbit triangles             |        420,038 → 383,966 |        166,293 → 159,319 |
| Gallery orbit draw calls            |                  90 → 92 |                  90 → 92 |
| Gallery orbit mean FPS              |              59.8 → 60.0 |              60.0 → 60.0 |
| Gallery orbit p95                   |           16.7 → 16.8 ms |           16.7 → 16.8 ms |

The default exterior stayed within the triangle and draw budgets in all three rooms. Architectural peaked at 96 draws. Gallery had the highest visible triangle count on both tiers. The two extra Gallery draws come from giving the rear intake and the shortened underfloor their own composite surface in their respective rigid groups. Compact met its 33.3 ms frame-time target. Desktop missed its 16.7 ms target by 0.1 ms in this run. A single local benchmark does not establish physical-phone frame times or sustained thermal performance. [Before timings and room counts](reviews/exterior/before/) · [After timings and room counts](reviews/exterior/after/) · [Project budgets](ARCHITECTURE.md#initial-performance-budgets)

## Reproduction

Run from the repository root with Blender 5.1.1 and the locked Node dependencies. The registered master contains the default exterior with editable patches, wheels, closures and studio. Export preparation runs in a disposable scene. After reviewing a new master, copy it to its versioned source path before running the exporter. [Authoring and export pipeline](ASSET_PIPELINE.md)

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/blender/build_sr1.py -- --output assets/generated/exterior-master
blender -b --factory-startup --python-exit-code 1 -P tools/blender/export_vehicles.py
npm run assets:pack
blender -b --factory-startup --python-exit-code 1 -P tools/blender/check_runtime.py
blender -b assets/source/sr1/averenne_sr1.blend --python-exit-code 1 -P tools/blender/review_exterior.py -- docs/reviews/exterior/before
blender -b assets/source/sr1/1.3.0/averenne_sr1.blend --python-exit-code 1 -P tools/blender/review_exterior.py -- docs/reviews/exterior/after
npm run build
npm run preview -- --host 127.0.0.1 --port 4183 --strictPort
```

With the preview running, use a second terminal. The browser capture recipe selects real controls and collects the JPEG download through Photography. The before run loads the retained 1.2.0 manifest. Run timing studies one at a time after Blender finishes rendering. The final plate assembly uses Python with Pillow 12 or later.

```sh
VEHICLE_ID=sr1 npm run assets:previews
npm run build
REVISION=before node tools/vehicles/exterior-review.mjs
node tools/vehicles/exterior-review.mjs
REVISION=before BENCH=1 node tools/vehicles/exterior-review.mjs
BENCH=1 node tools/vehicles/exterior-review.mjs
REVISION=before RESOURCES=1 node tools/vehicles/exterior-review.mjs
RESOURCES=1 node tools/vehicles/exterior-review.mjs
python3 tools/blender/exterior_sheets.py
npm run check
```

## Phase 7B readiness

The versioned replacement is ready for manual acceptance. Review the Gallery wheel closeups, Blackbox tail and the full-resolution photograph before beginning interior work. The cockpit visible through the clearer glass is now the most conspicuous difference in detail level. A physical phone and Safari remain outstanding for device-specific glass blending, frame pacing and thermal validation.
