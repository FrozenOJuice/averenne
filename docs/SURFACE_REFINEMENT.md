# SR1 exterior and showroom refinement

The review pairs the archived SR1 1.4.0 and showroom with the 1.5.0 master and the three revision 3 public locations. The supplied concept images guided the bonnet, glazing, materials and composition. Every comparison image here comes from Blender or the running application.

## Visual evidence

| Study                                                                                      | What to inspect                                                                                                                                                                |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Matched browser views](reviews/refinement/showroom-comparison.jpg)                        | The bonnet centre, shoulder reflections, piers and display platform. The bottom row compares the retired Blackbox studio and Coastal Overlook.                                 |
| [Native clay, profile and overhead comparisons](reviews/refinement/neutral-comparison.jpg) | The folded nose sections and narrow troughs ahead of the windscreen disappear. The shoulder still rises over each front wheel.                                                 |
| [Moving reflection](reviews/refinement/reflection-sweep.mp4)                               | Nineteen frames move a single softbox over the same stationary camera and car.                                                                                                 |
| [Twelve orbit views](reviews/refinement/orbit-sheet.jpg)                                   | Four viewpoints per location show sightlines, roadside geometry and the return of the rear highlights.                                                                         |
| [Details and cockpit](reviews/refinement/detail-sheet.jpg)                                 | Forked spokes expose the rotor. The rear opening has a continuous upper lip. The browser driver view shows the windscreen surround with a different exterior finish installed. |
| [Pearlescent paint](reviews/refinement/pearl-paint.jpg)                                    | Atlantic Blue and the pearl finish applied through the production controls.                                                                                                    |
| [Phone layouts](reviews/refinement/mobile-sheet.jpg)                                       | Three compact-tier rooms at 390 × 844 CSS pixels.                                                                                                                              |
| [Photography export](reviews/refinement/coastal-photograph.jpg)                            | JPEG downloaded through Camera with the front quarter composed against the bay, 3840 × 2883.                                                                                   |

## Vehicle

In the old master the outer nose sections advanced 385 mm across a 460 mm longitudinal blend. The interpolation doubled back close to the fender, which explains the sharp dents visible in moving reflections. The new 320 mm offset spreads across 850 mm. One analytic cross-section runs from the bonnet centre to the rolled fender. The centre datum at the −1.38 m station rose from 551 to 701 mm over three shape passes. Adjacent painted deck panels sample tangent planes from the same underlying surface.

The flank uses a shallower draw into the intake. The rear deck flows into a raised backlight rebate. The light ribbons follow the new fascia, the forged wheel branches narrow toward the rim and the mirror stalks gain a lighter section. The metallic paint uses roughness 0.22 and coat roughness 0.085. The thinner smoked glazing exposes more of the seats and instrument panel. The default coat and the metallic preset agree. Previously saved material values survive restoration. All 11 fitted-option thumbnails were recaptured in Gallery and versioned with the master.

| Native measurement                                                   | SR1 1.4.0 | SR1 1.5.0 |
| -------------------------------------------------------------------- | --------: | --------: |
| Longitudinal edges going backwards                                   |       122 |         0 |
| Smallest forward step                                                |  −2.41 mm |  +4.11 mm |
| Collapsed quads in sampled panels                                    |         0 |         0 |
| 95th-percentile angle between normals at coincident panel boundaries |    45.27° |     0.12° |
| Maximum sampled boundary angle                                       |    45.79° |     0.16° |

The native audit covers the bonnet, nose cap, fender crowns, door crowns and quarter crowns. It measures the actual meshes in the two masters. Consolidating the old bonnet bands changed the sample from 26 panels and 660 matched normals to 18 panels and 377 matches. Panel gaps and deliberately distinct faces are outside the coincident-normal measurement. [Previous measurements](reviews/refinement/before-surface.json) · [Current measurements](reviews/refinement/after-surface.json)

## Environments and rendering

- **Architectural** uses five arched openings per arcade, honed stone faces, a shaded planted perimeter and an alpine panorama. The water uses a live planar reflection over the basin surface. Ripple displacement and reflected-image distortion advance while the scene draws with motion enabled. A fresh baked lighting probe supplies the paint reflections.
- **Gallery** uses scanned stone on the outer floor, display platform and curved wall panels. Bronze fluting, recessed lighting and a low-output strip beneath the platform establish separate depth planes. A dim filtered planar reflection grounds the car while the key light remains neutral.
- **Coastal Overlook** has an asphalt turnout and bending traffic lane, inset markings, a two-course roadside wall, layered slopes, embedded outcrops and pine groves. Three-dimensional branches carry photographed needles on alpha-tested geometry. Near geometry provides parallax. The distant coast and sky come from the Red Hill Curve panorama. A local probe includes the road, rock and landscape.
- The pavilion panorama is 6144 pixels wide on standard and 3072 on compact. Coastal uses 8192 and 4096 respectively. Mipmapping and anisotropic filtering preserve detail on oblique surfaces. Existing antialiasing and adaptive display density continue to drive the viewport. The pool and gallery reflection targets are 640 or 288 pixels, with a filtered projection over the underlying material.
- The stable identifier `blackbox` now resolves to Coastal Overlook. Cape Road remains an independent development fixture. A browser regression restores a real 1.4.0 definition's paint values and rear camera selection into the new public coastal slot. The shared environment loading path keeps the previous canvas on screen through destination image decoding.

## Performance and compatibility

Measurements used Playwright Chromium 159 on Apple M1 through ANGLE Metal. The 1440 × 900 standard viewport used DPR 1.5. The 390 × 844 compact viewport emulated touch and used DPR 2. Each room received five seconds of warm-up and 30 seconds of sustained orbit input. The prior release benchmark recorded 60 fps on both sizes in Architectural. [Prior benchmark](reviews/final-audit/performance.json) · [Current per-room samples](reviews/refinement/measurements.json)

| Location         | Desktop fps / p95 interval | Emulated phone fps / p95 interval |
| ---------------- | -------------------------: | --------------------------------: |
| Architectural    |             60.0 / 16.7 ms |                    60.0 / 16.7 ms |
| Gallery          |             60.0 / 16.8 ms |                    60.0 / 16.7 ms |
| Coastal Overlook |             60.0 / 16.7 ms |                    60.0 / 16.7 ms |

The first coastal pass measured 9.4 fps desktop and 7.6 fps in phone emulation. Full-resolution line-of-sight tests against the slopes and groves were expensive during orbit. Bounding-volume hierarchies accelerate those mesh queries. The subsequent measurements retained the high-resolution horizon and the existing foreground cutaway.

In the local sample, the first vehicle frame arrived in 1.54 seconds on desktop and 1.02 seconds in phone emulation. Opening-resource transfers increased from 8.87 to 13.63 MB on desktop and from 6.08 to 7.58 MB on the phone viewport. The increase buys finer landscape and stone detail. These are local navigation samples. A physical phone and a public network can produce different timings.

| SR1 asset    | Previous bytes | Revised bytes | Revised triangles |
| ------------ | -------------: | ------------: | ----------------: |
| Standard GLB |      5,076,556 |     4,955,788 |           413,144 |
| Compact GLB  |      2,656,632 |     2,612,932 |           169,154 |

Both tiers retain 84 nodes, 27 materials, 94 primitives and the two authored door clips. Blender 5.1.1 preflight, Khronos validation, decoded Blender reimport and bounds checks passed. The decoded standard mesh retains an informational degenerate-triangle notice elsewhere in the full export. Both served GLB hashes matched the packer report. The production browser session recorded zero console errors or page exceptions during photography. [Export checks](reviews/refinement/exports.json) · [Served-file and GPU evidence](reviews/refinement/live.json)

An independent factory-startup Blender rebuild reproduced the 824-component evaluated inventory byte for byte. Its SHA-256 was `c02798fe559ace2471b41549491d67fd095e01f5f334e1181de9b0c5bc26a7b6`. The local production build rendered all nine combinations of SR1, Rill and carrier with the three public rooms. Playwright WebKit 27.2 switched through the rooms at a compact viewport and delivered a JPEG download. [Nine vehicle and room combinations](reviews/refinement/fixture-switches.json) · [WebKit capture](reviews/refinement/webkit.json)

Playwright Firefox 159 rendered the three rooms and downloaded the photograph in one desktop smoke run. Its first vehicle frame took 3.62 seconds in this run. The previously documented cold-start variability still applies. Six full production room-switch cycles settled at 87 geometries, 11 textures, 62 shader programs and one canvas each time the pavilion returned. [Firefox capture](reviews/refinement/firefox.json) · [Resource counts](reviews/refinement/resource-revisits.json)

The final full quality run passed formatting, lint, TypeScript, 22 unit tests and 120 Chromium browser tests across the two reference layouts. It covered part selection, reversible component motion, configuration, exploded views, airflow, camera focus, photography, saved builds and link recovery. The production build completed with Vite’s size advisory for its graphics bundle. After the final thumbnail promotion, the production manifest served all 11 versioned JPEGs and Chromium decoded each at 280 × 168. [Shipped option images](reviews/refinement/option-previews.json)

## Reproduction

1. Follow the [asset pipeline](ASSET_PIPELINE.md) to generate the 1.5.0 master, export, pack and reimport it. For matched neutral views use `neutral_front neutral_rear side_profile top_down`; append `--sweep` for the moving light study.
2. Run `blender -b assets/source/sr1/1.5.0/averenne_sr1.blend --python-exit-code 1 -P tools/blender/check_surface_rows.py -- /tmp/sr1-surface.json`. Substitute the previous master to repeat its geometry measurement. The existing `tools/blender/review_exterior.py` accepts a native master and an output directory for the wheel and fascia cameras.
3. Run `python3 tools/environments/prepare-landscape.py` with Pillow, curl and cwebp installed, then `node tools/environments/bake-reflection.mjs`. The [asset register](../assets/REGISTER.md) identifies every external input.
4. Build and serve the static application. Run `node tools/environments/refinement-review.mjs http://127.0.0.1:4431 /tmp/sr1-review after` for screenshots and the camera download, or substitute `measure` for timed orbits. The `before` argument captures the corresponding views from a separately served 1.4.0 build.

## Remaining visual limits

The bonnet and flank carry highlights more continuously. At wheel distance the sidewalls and brake faces still read as simpler than those in the references. Coastal foliage and rock instances repeat, and distant scenery has finite angular resolution and parallax. The pool and platform use one filtered planar bounce. Fine scratches, complex reflected light transport and the density of the reference landscapes remain beyond these assets. Physical iOS and Android performance and final aesthetic approval remain open.
