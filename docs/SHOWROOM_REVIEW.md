# Phase 3 showroom review

The showroom opens in Architectural. The header identifies the active mode, the lower rail selects the vehicle, room and perspective, and presentation gives the entire viewport to the vehicle. The SR1 and the taller, shorter carrier use the same canvas, room builders and bounds-aware framing. Vehicle data supplies the available cameras. Configure and Inspect remain reserved for later phases.

## Visual evidence

| Room | Desktop | Phone layout | Other perspectives |
| --- | --- | --- | --- |
| Architectural | [Front quarter](reviews/showroom/architectural_desktop.jpg) | [Front quarter](reviews/showroom/architectural_mobile.jpg) | [Rear](reviews/showroom/architectural_rear.jpg) · [Profile](reviews/showroom/architectural_profile.jpg) |
| Gallery | [Front quarter](reviews/showroom/gallery_desktop.jpg) | [Front quarter](reviews/showroom/gallery_mobile.jpg) | [Rear](reviews/showroom/gallery_rear.jpg) · [Profile](reviews/showroom/gallery_profile.jpg) |
| Blackbox | [Front quarter](reviews/showroom/blackbox_desktop.jpg) | [Front quarter](reviews/showroom/blackbox_mobile.jpg) | [Rear](reviews/showroom/blackbox_rear.jpg) · [Profile](reviews/showroom/blackbox_profile.jpg) |

[Loading](reviews/showroom/loading.jpg) · [Reveal](reviews/showroom/reveal.jpg) · [Presentation](reviews/showroom/presentation.jpg) · [Mobile presentation](reviews/showroom/presentation_mobile.jpg) · [Tablet layout](reviews/showroom/tablet.jpg) · [Carrier on desktop](reviews/showroom/fixture_desktop.jpg) · [Carrier on mobile](reviews/showroom/fixture_mobile.jpg).

Architectural uses a cast-concrete colonnade, overhead fins and directional daylight. Long shadows describe the floor around the car. Gallery uses a curved pale surround, suspended light rings and broad reflection panels. It gives the clearest view of the green paint and is the most useful room for assessing finish. In Blackbox, vertical and overhead strips trace the roof, glass and shoulders above a focused pool of light. All three rooms are built locally from deterministic geometry and materials.

The first architectural renders showed sunlight stripes ending abruptly within the floor. Expanding the shadow coverage carried them through the composition. The first Gallery views showed a flat perimeter and broad wheel highlights. The curved perimeter, softer surround and revised reflection cards separate the glazing, body and wheels. Blackbox gained a brighter floor beneath the tyres while retaining dark walls. The photographic strips remain readable in both quarter views.

## Rendering measurements

Chromium 159.0.8154.6, Apple M1 through ANGLE Metal, production build on loopback. Each tier used a fresh browser context. Each room used a five-second warm-up followed by a 30-second orbit at full presentation size. The desktop viewport was 1440 × 900. Chromium's 390 × 844 touch emulation ran on the same host GPU. All times below are milliseconds. [Raw measurements](reviews/showroom/measurements.json) · [Phase 2 baseline and method](RENDERING_VALIDATION.md).

| Environment | Desktop FPS / p95 | Compact FPS / p95 | Desktop triangles / draws | Compact triangles / draws |
| --- | ---: | ---: | ---: | ---: |
| Phase 2 neutral study | 60.0 / 16.7 | 60.0 / 16.7 | 384,460 / 57 | 135,009 / 57 |
| Architectural | 60.0 / 16.7 | 60.0 / 16.7 | 385,178 / 60 | 135,727 / 60 |
| Gallery | 60.0 / 16.7 | 60.0 / 16.7 | 388,502 / 62 | 139,051 / 62 |
| Blackbox | 60.0 / 16.7 | 59.8 / 16.8 | 384,734 / 60 | 135,283 / 60 |

All measured steady-orbit views met the desktop 500k triangle / 200 draw and compact 180k / 100 draw budgets. The respective p95 targets are 16.7 and 33.3 ms at the reported precision. Desktop adaptive DPR ranged from 1.25 to 1.5 and compact stayed at 1. Initial shadow generation adds a separate pass. The first Architectural frame submitted 762,514 desktop or 268,924 compact triangles across 114 draws.

| Architectural cold load | Desktop Phase 2 → Phase 3 | Compact Phase 2 → Phase 3 |
| --- | ---: | ---: |
| Transfer through first draw | 4.594 → 4.598 MB | 2.210 → 2.214 MB |
| Navigation to first submitted frame | 1,041 → 877 ms | 522 → 607 ms |
| Model fetch / decode and bind | 21 / 27 → 18 / 43 ms | 6 / 14 → 24 / 16 ms |

Transfer stayed within the 12 MB desktop and 6 MB mobile budgets. The helper reports Navigation and Resource Timing bytes including response overhead. First-draw timings are single local observations. Host caches and scheduling affect them. The base JavaScript and CSS total 72.5 kB gzip before graphics. The shared graphics chunk is about 302 kB gzip. GPU residency and physical-device thermal behaviour require hardware measurements.

Safari on the iPhone 12 simulator (iOS 18.2, 390 × 663 CSS px) delivered **55.7 FPS and 21 ms p95** in Architectural, compared with 53.5 FPS and 34 ms p95 in the Phase 2 study. It held DPR 1, with 60 draws and 135,727 triangles. The p99 was 62 ms, up from 45 ms. Navigation to first draw took 4,420 ms, including a 13 ms GLB fetch and 50 ms decode/bind, versus 1,229 ms in Phase 2. The first-draw observations used different simulator cache histories. Initial load and long frames warrant a physical-phone profile. The simulator image also shows weaker cast shadows across the concrete than Chromium. [Safari measurement](reviews/showroom/ios_measurement.jpg) · [Safari showroom](reviews/showroom/ios_showroom.jpg).

## Verification and limits

Five unit tests and fourteen production-browser scenarios passed, including reference screenshots at both viewport sizes. They exercised switching rooms while preserving manual orbit, texture and geometry counts after repeated switches, loading and mid-reveal skip, return visits, reduced motion, camera interruption, presentation and both vehicle contracts. The neutral study continues to cover material and part bindings, late asset responses and WebGL failure/recovery. The 320 px phone and 820 px tablet layouts fit horizontally, as did a 640 px effective viewport and 1440 px desktop with control text doubled. At short viewport heights the controls remain reachable by scrolling. Formatting, lint, strict TypeScript and the production build passed.

Each room uses a fixed prefiltered lighting capture. This gives stable reflections through orbit. Local panel-to-panel reflections and the depth of the transparent windscreen remain approximate. The broad windscreen reflection is most apparent against Gallery. The rear views still show relatively bright diffuser shelves compared with the native Cycles reference. Changes to the reflection sources improved readability without modifying the shipping vehicle meshes or materials. Revisit glass and diffuser surfacing alongside the matched Phase 7 vehicle. The next hardware check is a sustained orbit on a physical phone.

## Reproduce

Build with `npm run build`, start `npm run preview -- --host 127.0.0.1 --port 4183 --strictPort` and run `npm run showroom:review` in a second terminal. The default output directory is `assets/generated/showroom`. Set `REVIEW_DIR` to change it, `STUDY_URL` to use another preview, or `QUICK=1` for screenshots only. Use `npm run check` for the automated gates.

For mobile Safari, copy `tools/vehicles/{orbit.mjs,simulator.mjs,simulator.html}` into the generated `dist/` after building. Open `/simulator.html?showroom` on the preview server and wait for the orbit to finish. The page displays timing and draw counts. A normal build clears the temporary harness.
