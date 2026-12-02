# Phase 2 rendering validation

**Decision.** The SR1 prototype and a structurally different fixture both run in the shared renderer. The existing vehicle is suitable for Showroom development. Production surfacing remains scheduled for Phase 7. Physical-phone performance is still an open release check.

## Camera-matched evidence

| View          | Blender Cycles                                       | Browser WebGL 2                                       |
| ------------- | ---------------------------------------------------- | ----------------------------------------------------- |
| Front quarter | ![Native front](reviews/sr1/front_three_quarter.jpg) | ![Browser front](reviews/rendering/front_browser.jpg) |
| Rear quarter  | ![Native rear](reviews/sr1/rear_three_quarter.jpg)   | ![Browser rear](reviews/rendering/rear_browser.jpg)   |

Both cameras use the native 59 mm lens, 36 mm sensor width, authored target and XYZ-converted eye. The reference viewport is 1440 × 900 CSS px. Browser JPEGs retain the captured display density. Five procedural reflection cards occupy the native studio light directions. Cycles uses geometric area emitters and path-traced bounce. WebGL uses a prefiltered environment, directional shadow map, AgX and a height-based contact mask.

The silhouette, door cut, wheel placement, lower intakes and light ribbons line up. The first comparison exposed a slight camera retreat, excessive visibility through the glass and a sharp, weak underbody shadow. The final front plate restores the authored eye, darkens the glazing and grounds the tyres. The launch colour and wheel finish defaults are the sRGB encodings of the authored linear material factors.

The rear comparison still shows brighter diffuser shelves, wider wheel highlights and softer engine-cover reflections. The alpha-blended windscreen gives a broader grey reflection and flatter cabin depth. The body highlight follows the shoulder, but the sail-to-deck transition and closure edges retain the native prototype's close-up limits. These differences remain visible in the retained images. Phase 7 should revisit the glazing and surface transitions against the same cameras.

[Desktop study](reviews/rendering/desktop_study.jpg) · [Mobile Chromium study](reviews/rendering/mobile_study.jpg) · [Safari simulator](reviews/rendering/ios_safari.jpg) · [Fixture](reviews/rendering/fixture.jpg).

## Measured rendering performance

Apple M1 MacBook Air, 7-core GPU, 16 GB unified memory, macOS arm64. Chromium 159.0.8154.6 reported ANGLE Metal on Apple M1. The desktop run uses the actual host GPU at 1440 × 900. The touch run emulates 390 × 844, device scale factor 3 and a coarse pointer on the same GPU. Both use the built static site over loopback. Each tier starts with a fresh browser context. Host disk and driver shader caches may already be warm.

| Measurement                                  |     Desktop, standard | Chromium mobile emulation, compact |
| -------------------------------------------- | --------------------: | ---------------------------------: |
| GLB transfer body                            |       4,197,752 bytes |                    1,813,776 bytes |
| Total cold transfer including shell and font |              4.594 MB |                           2.210 MB |
| GLB fetch over loopback                      |               21.0 ms |                             6.0 ms |
| Decode, bind and validate                    |               26.9 ms |                            13.5 ms |
| Navigation to first submitted vehicle frame  |               1041 ms |                             522 ms |
| Warmed interaction FPS                       |                  60.0 |                               60.0 |
| Frame interval p50 / p95 / p99               | 16.7 / 16.7 / 16.8 ms |              16.7 / 16.7 / 16.8 ms |
| Final orbit frame triangles / draw calls     |          384,460 / 57 |                       135,009 / 57 |
| Estimated vehicle geometry buffers           |              7.86 MiB |                           2.75 MiB |
| Observed DPR during sample                   |              1.25–1.5 |                                  1 |

Transfer comes from Navigation and Resource Timing including response overhead. First draw covers navigation, code, definition, fetch, decoding, binding and the first renderer submission. It is a single local observation. For orbit, each run warms for five seconds then moves the real OrbitControls pointer path for 30 seconds at full viewport size. Frame intervals sample animation-frame timestamps after the Three render counter advances. Draw counts include the floor, contact plane and transparent passes. The first frame and moving hinges also render shadow passes. See the [complete measurement records](reviews/rendering/measurements.json).

The initial shell emits 72.59 kB of gzip JS and CSS. The rendering route adds about 301.5 kB gzip. Both cold-transfer, geometry and draw-call budgets hold in the measured Chromium views. Desktop's literal p95 target is 16.7 ms. The recorded value meets it at the reporting precision. Mobile Chromium's target is 33.3 ms. Retain the existing budgets for the next lighting review.

Geometry memory is an estimate from unique decoded attribute/index backing buffers. The prefiltered RGBA16F environment uses approximately 4 MiB standard or 1 MiB compact. The 32-bit shadow depth plane alone is 16 MiB or 4 MiB. The RGBA8 contact map and its mips add about 1.33 MiB or 0.33 MiB. Driver allocations, shadow colour attachments, multisampled drawing buffers and transient decode/lighting allocations are additional. WebGL exposes resource counts, while process-wide GPU residency was unavailable.

Safari on the iPhone 12 simulator with iOS 18.2 drew the compact asset at 390 × 663 CSS px below the browser chrome. In the final 30-second touch orbit it recorded 53.5 FPS, with p50/p95/p99 of 17/34/45 ms, DPR 1 and 57 draws. First draw was 1,229 ms, including a 20 ms model fetch and 53 ms decode/bind on loopback. Safari had previously visited the local build. An earlier simulator run recorded 55.0 FPS and 33.0 ms p95. The final p95 exceeds the 33.3 ms mobile target by 0.7 ms. The simulator uses the host GPU. No physical phone was connected. [Final simulator measurement](reviews/rendering/ios_measurement.jpg)

## Replacement, integrity and recovery

| Check                | Result                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Primary candidate    | SR1 1.0.0 measures 2.176 × 1.160 × 4.626 m in runtime XYZ order. Standard retains 376,652 triangles. Compact has 132,513. Each retains 52 primitives, 18 material roles and both independent door clips.                                                                                                                                                                                                                |
| Secondary candidate  | The procedural carrier measures 1.18 × 1.34 × 1.80 m. Each 40,232-byte asset contains 1,268 triangles including both upper-module options. It exposes hull enamel and passenger/cargo selection. Its definition has zero door or spoiler clips.                                                                                                                                                                         |
| Deterministic export | Two fresh Blender exports and packer runs produced matching SHA-256 results for all four shipping files. The native source hash remained `d7a32d7f3b776080be814bb6b2b0e60cf23a6e8e445db9f19c63f7ac0c59a61f`.                                                                                                                                                                                                            |
| Validation depth     | Khronos reported zero errors and warnings for shipping and decoded bytes. Shipping GLBs report informational unsupported-extension/unused-object entries because the validator cannot inspect Meshopt payloads. The decoded assets have no reported issues. A fresh Blender import independently recovered bounds, component bindings and clips at both tiers. [Per-tier export report](reviews/rendering/exports.json) |
| Interaction          | Tests changed actual loaded material colours, checked 52° door travel and exact rest return, swapped visible fixture components and checked unsupported-control absence. Both models used one canvas. Portrait and landscape bounds, interrupted camera travel, keyboard input, reduced motion, a late fetch, HTTP failure/retry, context loss/retry and unavailable WebGL were exercised.                              |
| Resource lifecycle   | The first swap run found geometry growth caused by a final redraw of a disposed root. After retiring the root before disposal, all three SR1 → fixture → SR1 cycles at both tiers returned identical counts. SR1 held 54 geometries, 5 textures and 7 programs. The fixture held 8, 5 and 4.                                                                                                                            |
| Automated checks     | Five unit tests and ten production-browser scenarios across the two reference sizes. Biome formatting/lint, strict TypeScript, Vite release build and Blender 5.1.1 preflight pass.                                                                                                                                                                                                                                     |

## Reproduce the review

Use the [export commands](ASSET_PIPELINE.md#browser-export-and-replay), then `npm run check`. In separate terminals run `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort` and `npm run study:review`. Set `REVIEW_DIR` for the capture directory and `STUDY_URL` for another preview address. The default output is ignored scratch space. The measured path uses `/study?measure` for cold-load figures and `/study?measure&plate` for matched full-viewport captures and orbit.

To repeat the optional Safari simulator measurement, copy `tools/vehicles/orbit.mjs`, `simulator.mjs` and `simulator.html` into the generated `dist/` after building. Open `/simulator.html` in the simulator's Safari. It displays the shared orbit measurement after 35 seconds. The next ordinary build clears these test-only files.

Phase 3 can use the existing camera, material and lifecycle APIs. Take the compact build to a physical phone and repeat the p95 and memory checks as production lighting is introduced. Reuse the [replacement procedure](VEHICLE_CONTRACT.md#replace-a-model) when the refined vehicle arrives.
