# Phase 5 · Inspection and exploded views

Open **Inspect** from the showroom. To operate the SR1’s active rear wing, first fit **Circuit** in Configure → Aerodynamics. The default clean deck has no wing actuator. The carrier offers its fitted passenger pod or cargo lid and four rollers through the same inspection system.

| Experience                        | Desktop                                                           | Phone layout                                                     |
| --------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| Explore · independent doors       | [Open doors](reviews/inspection/explore_desktop.jpg)              | [Open doors](reviews/inspection/explore_mobile.jpg)              |
| Cockpit · seated camera           | [Driver position](reviews/inspection/cockpit_desktop.jpg)         | [Driver position](reviews/inspection/cockpit_mobile.jpg)         |
| Assemblies · full separation      | [Exploded SR1](reviews/inspection/exploded_desktop.jpg)           | [Exploded SR1](reviews/inspection/exploded_mobile.jpg)           |
| Isolated assembly                 | [Powertrain and drive](reviews/inspection/powertrain_desktop.jpg) | [Powertrain and drive](reviews/inspection/powertrain_mobile.jpg) |
| Technical · transparency and flow | [Technical layers](reviews/inspection/technical_desktop.jpg)      | [Technical layers](reviews/inspection/technical_mobile.jpg)      |

The recordings follow a configured car through the independent lights, wing and steering, then into the cockpit, through reversed disassembly, isolation and reassembly. Each recording ends back in Showroom. [Desktop walkthrough](reviews/inspection/inspection_desktop.webm) · [Mobile walkthrough](reviews/inspection/inspection_mobile.webm)

## Interaction and asset decisions

- **Explore.** Click or tap a fitted component to select and operate it, or choose it from the accessible index. Target editors offer Isolate and Hide part as soon as they open. Focus adjusts the camera with the vehicle’s visibility intact. A hidden component keeps its Show part action in the editor. Reopen the component from Parts to restore it after dismissing the editor. Door commands operate independently or together. Front and rear emitters switch independently. The steering rim, front wheels and brakes share a reversible steering command. The Circuit wing slides within fixed supports. Orbit drags suppress picking.
- **Cockpit.** The driver and passenger have authored eye positions. Dragging moves the view with the pointer or finger, and the arrow keys look in the named direction. Both stay within the same heading and pitch limits. Active includes the seated view and an Exit cockpit action that returns to the default exterior perspective. The row can reopen the same seat until the drawer closes. Closeups recall the fitted upholstery, dashboard or steering camera. Fixed seated positions avoid traversal through the footwell, seats or roof. The first review showed dark interior glazing. A cockpit-specific material treatment now reveals the room through the windscreen, and gauge faces give the driver a clear forward reference.
- **Assemblies.** The index exposes eight major groups and fitted subcomponents. The slider sets a continuous, absolute fraction. In the showroom, Airflow clears when disassembly begins and can be enabled again after full reassembly. Disassemble and Reassemble can interrupt each other, and the active button pauses playback. Wheels and rotors separate laterally, the powertrain moves aft, and the cockpit and body rise on different paths. Door separation inherits the body translation. Frame part and Isolate use measured, visible geometry. Restore inspection returns the experience to its starting state while retaining the configured build.
- **Technical.** X-ray softens only the declared body and aero surfaces. The selected assembly can carry an anchored annotation. Directional paths show an artist’s interpretation of flow around the body. All paths and arrowheads share one draw. The interface labels the flow as illustrative.
- **Mechanical source.** The Blender recipe supplies cast housings, forked wishbones, coil-over springs, uprights, half-shafts, rails and cockpit instruments. The first isolated powertrain view was too distant. A closer rear-quarter focus now shows the gearbox housing and drive shafts. Vertex colours batch three hardware finishes into one draw per suspension corner. The original native prototype remains the modelling input. [Blender recipe](../tools/blender/sr1/mechanics.py)

A showroom follow-up checked the full-width Separation control and Airflow state at 1280 × 800 in Chromium and 375 × 812 in WebKit on macOS. At 35% the overlay cleared and its control was disabled. Reassembly returned the slider to 0% and re-enabled Airflow.

SR1 airflow now bends outward on the side of each opening door and returns as it closes. The paths follow the clip’s current travel. Wing deployment and fitted splitter, diffuser and spoiler responses remain active at the same time. Moving highlights and small arrows indicate direction. Reduced motion holds the highlights still while keeping the door and aero responses. The paths are authored illustrations. [Airflow response bindings](VEHICLE_CONTRACT.md#airflow-response-bindings)

Closing Assemblies, Parts or Active preserves enabled overlays and the current door positions. The Active list starts with the current overlays and open doors from the vehicle definition. Each row remains reversible for that visit. Starting disassembly still switches Airflow off.

In the showroom, starting Disassemble or increasing Separation from a seated view first moves the camera to the authored assembly overview. The vehicle stays assembled until the camera arrives outside. Cockpit entry is available again at zero separation after reassembly.

## Verification

The release check passed formatting, lint, type checking, production build, 10 unit tests and 34 browser cases across desktop and touch-emulated layouts. The browser suite exercises direct selection, the keyboard-accessible component index, independent doors, fitted-wing operation, camera look, zero/midpoint/full separation, playback interruption, isolation, technical layers, mode changes and carrier replacement. Repeated visits compare renderer geometry and texture counts after cleanup. A separate rig test runs 20 hierarchical separation cycles and checks exact reassembly, actuator reversal, restored material identity and disposal of temporary materials.

Blender 5.1.1 passed preflight. A second export and pack reproduced the SHA-256 hashes for all four vehicle packages. Both tiers of both vehicles passed decoded reimport, including rest bounds, component IDs and existing clip bindings. The packed and decoded glTF validator reports contain zero errors and warnings. The 1.2.0 SR1 contains 437,128 triangles across fitted and optional geometry on standard and 169,159 on compact. Its packed sizes are 5.21 MB and 2.56 MB respectively, up from 4.77 MB and 2.17 MB in Phase 4. [Export inventory](reviews/rendering/exports.json)

## Performance and readiness

Chromium 159.0.8154.6 on the Apple M1 host used Metal, with a 1440 × 900 desktop view or a 390 × 844 touch-emulated view. The benchmark orbits the Circuit-equipped car in Gallery with the inspection panel open. Each run warms for five seconds and samples rendered frames for 30 seconds. Video recording is disabled during timing.

At full separation the desktop emitted 423,334 triangles and 93 draws at 60.0 FPS, with 16.8 ms p95. Compact emitted 168,231 triangles and 93 draws at 60.0 FPS, with 16.7 ms p95. The draw and triangle budgets are 200 / 500k desktop and 100 / 180k compact. Compact met the 33.3 ms timing target. Desktop exceeded the 16.7 ms target by 0.1 ms. Phase 4 recorded 16.7 ms desktop in the configuration panel and 16.8 ms in fullscreen. [Exploded-view measurements](reviews/inspection/exploded_measurements.json) · [Phase 4 comparison](CONFIGURATION_REVIEW.md)

With X-ray, airflow and annotations enabled, desktop submitted 418,764 triangles in 92 draws. Compact submitted 168,973 triangles in 92 draws. Both held 60.0 FPS with p95 of 16.8 ms and 16.7 ms respectively. The first transparent-body benchmark submitted 263,772 triangles on compact. Drawing the translucent shell in one pass brought it inside the compact geometry budget. [Technical-view measurements](reviews/inspection/technical_measurements.json)

Inspection state is separate from build history, which provides the handoff for Phase 6 review. The mechanical package, steering travel and airflow are design illustrations. Cockpit lighting, panel backs and mechanical castings retain prototype detail. Physical-phone thermal performance, mobile Safari and screen-reader interaction need hardware review. Phase 5 was accepted before work began on the photography and build-management phase.

## Reproduce

Run the Blender export, pack and reimport sequence in the asset pipeline, then run `npm run check`. Serve the production build at port 4183 and run `npm run inspection:review`. Set `BENCH=1` for the full-separation timings or also set `BENCH_AREA=technical` for the transparent-body and airflow study. The runner accepts `REVIEW_DIR` and `STUDY_URL`. [Asset pipeline](ASSET_PIPELINE.md)

The current SR1 guide adds paired underfloor paths to its upper-body and outboard traces. The fitted spoiler and wing alter the rear wake, club splitter blades alter the approach around the nose, and extended diffuser strakes alter the underfloor exit. The circuit wing’s extra deflection follows its actual actuator travel. These are authored visual explanations. They provide no pressure, velocity or downforce estimates.
