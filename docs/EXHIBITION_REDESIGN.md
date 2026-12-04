# Averenne · The exhibition

The visitor arrives in a full-viewport pavilion with the SR1 in racing green. The car takes the centre of the frame. The model plate and current location sit low, while four exhibition tools sit above the architecture. The work on-screen is always the current vehicle.

## Review the experience

The [interaction review](USABILITY_REVIEW.md) records the subsequent camera, Parts and responsive refinements. The screenshots below document the original redesign.

| View                              | Iteration 1                                            | Exhibition                                         |
| --------------------------------- | ------------------------------------------------------ | -------------------------------------------------- |
| Desktop, 1440 × 900               | [Previous showroom](reviews/spatial/after-desktop.jpg) | [Exhibition](reviews/exhibition/after-desktop.jpg) |
| Touch-emulated phone, 390 × 844   | [Previous showroom](reviews/spatial/after-mobile.jpg)  | [Exhibition](reviews/exhibition/after-mobile.jpg)  |
| Touch-emulated tablet, 820 × 1180 |                                                        | [Exhibition](reviews/exhibition/after-tablet.jpg)  |

[Location gallery](reviews/exhibition/location-desktop.jpg) · [Parts index](reviews/exhibition/index-desktop.jpg) · [Anchored material controls](reviews/exhibition/paint-desktop.jpg) · [Door actions](reviews/exhibition/door-desktop.jpg) · [Assembly instrument](reviews/exhibition/assemblies-desktop.jpg) · [Viewfinder](reviews/exhibition/camera-desktop.jpg) · [Garage](reviews/exhibition/garage-desktop.jpg) · [Build comparison](reviews/exhibition/comparison-desktop.jpg) · [Technical layers](reviews/exhibition/layers-desktop.jpg) · [Mobile part sheet](reviews/exhibition/paint-mobile.jpg)

[Material edit recording](reviews/exhibition/material-study.mp4) · [Disassembly and photography recording](reviews/exhibition/exploded-photography.mp4)

## Design decisions

The art direction takes cues from automotive editorial photography, including Porsche’s emphasis on silhouette and surface studies, and from interactive studio work that puts viewpoint and lighting at the centre of a configurator. Averenne’s typography, controls and presentation are original to this project. [Porsche Design Stories](https://www.porsche.com/stories/design/) · [Lucio Arseni’s automotive configurator case study](https://www.lucioarseni.it/projects/automotive-configurator/index.html)

The earlier floating toolbar preserved the showroom framing but still sent people to Configure or Inspect for most work. The exhibition puts both kinds of action on the part. A small point of contact, a thin leader and a short instrument identify what is being edited. The selection can be dismissed with empty space or Escape. Focus is explicitly offered on the instrument.

Dark surfaces identify room and assembly instruments. Warm paper identifies surfaces, camera and saved objects. The serif model plate gives the opening view an editorial scale, and the active tool uses a thin amber rule. On narrow screens the instrument docks below the component, and the leader remains visible when space and occlusion permit. The accessible parts index always enumerates configuration categories, and it includes the assembly and part list from the active vehicle. Optional hotspots suppress overlapping labels and hidden points.

The first desktop pass put the finish controls over the centre of the car. The reviewed version parks them near the frame edge and keeps the connecting point on the selected surface. The first camera pass ran to the bottom of a full-height panel. It became a shorter instrument, with less-used output settings behind a disclosure. The phone review exposed a strip reserved by the former bottom navigation. The exhibition now fills the dynamic viewport without that padding.

## What was consolidated

| Earlier workflow                                                      | Exhibition workflow                                                                                                                                                                                                         |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configure tabs, separate wheel prototype and Inspect component modes  | One picking path and contextual component control. Body surfaces, wheels, cockpit parts, doors and aero resolve to authored material slots, variant groups and inspection targets. Options share undo and redo.             |
| Assemble, inspect and select technical layers through different views | One disassembly instrument with reversible transport, continuous separation, X-ray and illustrative airflow. Directly selected parts expose framing, isolation and visibility. The parts index offers equivalent selection. |
| Camera presets in a toolbar and a separate photography mode           | One camera instrument with a viewfinder, lens and exposure controls, a shutter and presentation. It reads the current scene, including doors, cockpit and separation.                                                       |
| Save and compare in a separate workspace                              | A temporary Garage with photographic build thumbnails, restore, duplicate, rename, delete, matched-camera comparison and sharing.                                                                                           |

Public and production preview URLs have one interaction model. Historical test selectors and visual references still run against a QA-only build. The fixture is excluded from the normal production bundle.

## Rendering review

The density change from Iteration 1 already removed the worst enlargement blur. The exhibition raises the ceilings to 2.25× standard and 2× compact, subject to display density. Sustained slow movement can lower density, and settling restores the ceiling. At oblique floor and wall angles, the material textures can use up to 16× anisotropy on standard or 8× on compact, capped by the renderer. Texture files and the baked reflection probe are reused. The panel-edge and wheel separation were reviewed at native screenshot density.

Hardware antialiasing stays enabled. Light and contact shadows keep their PCF and contact-mask paths. The room’s broad highlights come from roughness filtering and authored lighting. The darkening at the top and bottom of the interface is outside the canvas and outside JPEG exports. No extra image-space filter was needed. Physical mobile thermals and the Firefox first-launch limitation remain open.

| Chromium viewport                | Previous settled buffer | Exhibition settled buffer | Exhibition p95 |
| -------------------------------- | ----------------------: | ------------------------: | -------------: |
| Desktop 1440 × 900, DPR 2        |             2880 × 1800 |               2880 × 1800 |        16.7 ms |
| Touch emulation 390 × 844, DPR 2 |              682 × 1477 |                780 × 1688 |        16.7 ms |
| Desktop 1440 × 900, DPR 3        |                         |               3240 × 2025 |        16.7 ms |

All three exhibition runs were near 60 fps on the M1 MacBook Air with Chromium 159 and ANGLE Metal. Two seconds of warm-up preceded eight seconds of active orbit. Each settled at zero additional idle frames. The compact comparison processes 31% more pixels than Iteration 1. The standard DPR 3 run exercised the new 2.25× ceiling. Artificial main-thread load reduced it to 1.25×, and it recovered to 2.25× at rest. At equal desktop density, the matched crop is close to Iteration 1. The largest edge improvement applies to compact and high-density layouts. [Sample data](reviews/exhibition/rendering.json) · [Matched crop, Iteration 1 at left](reviews/exhibition/render-detail.jpg)

## Verification

The production build was reviewed in Chromium at desktop, tablet and touch-emulated phone sizes. WebKit 27.2 also opened Blackbox, toggled part discovery, opened a door, disassembled the car, toggled technical layers and exported the same scene at desktop, tablet, 320 px phone and short landscape sizes. The desktop capture decoded as a 3840 × 2400 JPEG. [WebKit record](reviews/exhibition/webkit.json) · [Hotspots in Blackbox](reviews/exhibition/hotspots-desktop.jpg)

The automated tests exercise direct mouse and touch picking, keyboard discovery, variant changes and undo, location switches using the same canvas, disassembled paint edits, a photograph with an open door, portable builds, Rill replacement and module-failure recovery. The classic compatibility suite continues to exercise edge cases in the existing build, asset and inspection contracts.

The final gate passed formatting, lint, type checking, 18 unit tests and 60 browser tests. The normal production build completed afterward. To reproduce the classic evidence locally, build with `npm run build -- --mode test --outDir dist-test` and preview `dist-test`. The production build serves the exhibition even when `?classic` appears in the URL.
