# Phase 8A interface review

The public entry opens the racing-green SR1 in Architectural. The left rail holds the model and five destinations on desktop. On smaller screens the destinations sit at the bottom and the viewport spans the width above the editor. The [design system](DESIGN_SYSTEM.md) documents the shared controls, breakpoints and motion rules.

## Matched browser captures

Each pair uses the same vehicle, environment, camera preset and interaction at the same viewport size. Inspection shows 63% separation. Builds shows a locally saved Racing Green configuration. The left column of each contact sheet is the accepted Phase 7D build at `e8548c9`, and the right column is Phase 8A.

[Desktop comparison sheet](reviews/interface/desktop_comparison.jpg) · [Tablet comparison sheet](reviews/interface/tablet_comparison.jpg) · [Phone comparison sheet](reviews/interface/mobile_comparison.jpg)

| Experience  | Desktop · 1440 × 900                                                                                                  | Tablet · 820 × 1180                                                                                                 | Phone · 390 × 844                                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Showroom    | [Before](reviews/interface/before/desktop_showroom.jpg) · [After](reviews/interface/after/desktop_showroom.jpg)       | [Before](reviews/interface/before/tablet_showroom.jpg) · [After](reviews/interface/after/tablet_showroom.jpg)       | [Before](reviews/interface/before/mobile_showroom.jpg) · [After](reviews/interface/after/mobile_showroom.jpg)       |
| Configure   | [Before](reviews/interface/before/desktop_configure.jpg) · [After](reviews/interface/after/desktop_configure.jpg)     | [Before](reviews/interface/before/tablet_configure.jpg) · [After](reviews/interface/after/tablet_configure.jpg)     | [Before](reviews/interface/before/mobile_configure.jpg) · [After](reviews/interface/after/mobile_configure.jpg)     |
| Inspect     | [Before](reviews/interface/before/desktop_inspect.jpg) · [After](reviews/interface/after/desktop_inspect.jpg)         | [Before](reviews/interface/before/tablet_inspect.jpg) · [After](reviews/interface/after/tablet_inspect.jpg)         | [Before](reviews/interface/before/mobile_inspect.jpg) · [After](reviews/interface/after/mobile_inspect.jpg)         |
| Photography | [Before](reviews/interface/before/desktop_photography.jpg) · [After](reviews/interface/after/desktop_photography.jpg) | [Before](reviews/interface/before/tablet_photography.jpg) · [After](reviews/interface/after/tablet_photography.jpg) | [Before](reviews/interface/before/mobile_photography.jpg) · [After](reviews/interface/after/mobile_photography.jpg) |
| Builds      | [Before](reviews/interface/before/desktop_builds.jpg) · [After](reviews/interface/after/desktop_builds.jpg)           | [Before](reviews/interface/before/tablet_builds.jpg) · [After](reviews/interface/after/tablet_builds.jpg)           | [Before](reviews/interface/before/mobile_builds.jpg) · [After](reviews/interface/after/mobile_builds.jpg)           |

## Audit and design decisions

| Experience  | Observation in the accepted build                                                                          | Change                                                                                                                                                                                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Showroom    | The model and camera controls competed for the same strip. Tablet portrait retained a desktop split.       | Give the model its own place in the rail or masthead. Keep room samples and the current perspective together below the scene. Switch to a full-width stage and sheet below 1120 px.                                                                       |
| Configure   | The current category name concealed the other categories. Reset actions resembled links.                   | Display all supported categories as a native radio group with arrow-key navigation. Paint samples, component photographs and named finish controls have distinct treatments. Keep history in reach and distinguish category and complete reset.           |
| Inspect     | On a phone, operating a component could mean scrolling past the entire index after selecting it.           | Move the selected component and its actions ahead of the index. Show operation or visibility state beside the component and expose it to assistive technology. Keep the separation percentage, slider and playback actions together.                      |
| Photography | Perspective appeared twice. Output controls read as more camera settings.                                  | Offer one preset selector, then lens and exposure controls. Group export focus and resolution under a separate heading. Keep Export JPEG and its live status in the footer.                                                                               |
| Builds      | Records were visually indistinguishable apart from the name. Clipboard fallback required manual selection. | Photograph the installed build on save. Older records use their own colour palette. A named copy action uses the selectable link. Keyboard users can submit a build name with Enter. The comparison keeps both named builds in the same scene and camera. |

Retaining the horizontal header would have preserved familiar placement but left the brand, model and five destinations competing on narrow screens. Permanent floating controls inside the canvas would also have crossed bright bodywork and inspection annotations. The selected layout gives the scene a predictable rectangle and keeps control contrast independent of the environment.

A first implementation used a separate Views row on phones and ran the desktop room dock beneath the editor. Moving Views into the masthead returned 44 px to the phone scene. Extending the desktop side panel to the bottom edge gave long lists more room. Tablet category controls fit on one line. Review of the public-route captures also exposed a disabled native selector drawing over the model signature. The final treatment shows just the model name when there is one available choice.

## Architecture and compatibility

The same renderer, camera rig and material/component bindings serve every mode. The model rail reads the vehicle registry. Room swatches read environment registrations. Capability-defined controls are generated from the active definition. `/?fixtures` and `/?measure` expose the Rill, carrier and Cape Road. A previous share can select a registered development asset directly. Existing local development builds remain available on their original browser origin through the fixture selector.

The shared studio panel owns its heading, scroll region, disclosure state, Escape handling and focus return. Build thumbnails use the existing still-capture path at 320 px and an optional bounded JPEG field in IndexedDB. Encoding failure leaves saving available, and a thumbnail quota error retries with the configuration alone. The URL snapshot stays at version 1. The inspection playback fix stops at the endpoint in the requested direction, including when the first frame contributes zero elapsed time.

## Reproduce

Serve the production build locally, then run the review from the repository root. Capture an accepted build into a separate directory to keep before and after comparable.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4194 --strictPort
```

```sh
STUDY_URL=http://127.0.0.1:4194 node tools/vehicles/interface-review.mjs
STUDY_URL=http://127.0.0.1:4194 BENCH=1 node tools/vehicles/interface-review.mjs
STUDY_URL=http://127.0.0.1:4194 REVIEW_DIR=docs/reviews/interface LAYOUT=1 node tools/vehicles/interface-review.mjs
TEST_PORT=4298 npm run check
```

The capture runner uses separate Chromium contexts for each size, reduced motion for matched poses, a desktop scale factor of 1.5 and touch emulation at scale factor 2. `REVIEW_DIR` overrides the evidence destination. The benchmark uses the project's five-second warm-up and 30-second orbit, counting intervals between rendered frames.

## Performance

| Viewport                 | Before / after FPS | Before / after p95 frame time | Peak triangles | Peak draws |
| ------------------------ | ------------------ | ----------------------------- | -------------: | ---------: |
| Desktop, standard        | 60.0 / 60.0        | 16.7 / 16.7 ms                |        413,322 |         96 |
| Portrait tablet, compact | 60.0 / 60.0        | 16.7 / 16.7 ms                |        174,822 |         96 |
| Phone, compact           | 60.0 / 60.0        | 16.7 / 16.7 ms                |        174,822 |         96 |

These matched showroom orbits reached the same frame cadence, triangle counts and draw calls on the macOS host. The targets are 16.7 ms desktop and 33.3 ms compact at p95. The measurements describe steady-state orbit. A new library preview draws once during save and stays outside the normal frame loop. Raw readings are available for [desktop before](reviews/interface/before/desktop_orbit.json), [desktop after](reviews/interface/after/desktop_orbit.json), [tablet before](reviews/interface/before/tablet_orbit.json), [tablet after](reviews/interface/after/tablet_orbit.json), [phone before](reviews/interface/before/mobile_orbit.json) and [phone after](reviews/interface/after/mobile_orbit.json).

The showroom JavaScript and CSS together grew from 25,339 to 26,911 bytes in a like-for-like offline gzip measurement. The shared 3D engine chunk measured 308,119 gzip bytes in both builds. Vite continues to flag its minified size. This comparison excludes vehicle assets and fonts.

## Verification

The production quality gate covered formatting, lint, strict TypeScript, the production build, 18 unit tests and 48 Playwright tests across the desktop and mobile projects. Coverage includes configurable materials and installed components, reversible inspection, isolation and resource counts, presentation and camera handoff, 3840 and 2048 px image export, local build management, thumbnail creation, A/B comparison, clipboard contents, old links, development fixtures and graphics/storage failure paths.

The keyboard check moved between supported categories with an arrow key, dismissed the sheet with Escape and checked focus on Expand. It separately dismissed the view controls and verified focus returned to Views. Both the old and new showroom baseline images and their visual diffs were inspected at 1280 × 800 and 375 × 812.

All 30 mode-and-size combinations passed the reflow audit from 320 to 1440 CSS pixels. It checked the document, mode labels, rail, dock and panel scroll regions for horizontal overflow. At 820 × 1180 the open configuration sheet leaves an 820 × 583 stage. At 640 × 400, also the effective CSS size of a 1280 × 800 window at double zoom, the landscape editor leaves a 384 × 283 stage. The first layout left only 99 px of stage height. [Layout measurements](reviews/interface/layout.json) · [Short landscape capture](reviews/interface/short_landscape.jpg)

## Review limits

This review uses production Chromium 159 on macOS arm64. Phone and tablet captures exercise responsive layout, the coarse-pointer tier and touch input on the host GPU. Physical-device thermals, browser chrome, VoiceOver, and Safari or Firefox rendering still need direct testing. The performance measurements cover Architectural with the stock SR1. The earlier asset-replacement and lighting reports cover the other registered vehicle and environment combinations.
