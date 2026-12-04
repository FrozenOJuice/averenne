# Phase 3B showroom review

The [Phase 7C lighting review](LIGHTING_REVIEW.md) documents the current rooms. The images below record the accepted Phase 3B presentation.

The showroom opens in Architectural. The header identifies the active mode, the lower rail selects the vehicle, room and perspective, and presentation gives the entire viewport to the vehicle. The SR1 and the taller, shorter carrier use the same canvas, room builders and bounds-aware framing. Vehicle data supplies the available cameras. Configure and Inspect remain reserved for later phases.

## Visual evidence

| Room          | Desktop                                                     | Phone layout                                               | Other perspectives                                                                                      |
| ------------- | ----------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Architectural | [Front quarter](reviews/showroom/architectural_desktop.jpg) | [Front quarter](reviews/showroom/architectural_mobile.jpg) | [Rear](reviews/showroom/architectural_rear.jpg) · [Profile](reviews/showroom/architectural_profile.jpg) |
| Gallery       | [Front quarter](reviews/showroom/gallery_desktop.jpg)       | [Front quarter](reviews/showroom/gallery_mobile.jpg)       | [Rear](reviews/showroom/gallery_rear.jpg) · [Profile](reviews/showroom/gallery_profile.jpg)             |
| Blackbox      | [Front quarter](reviews/showroom/blackbox_desktop.jpg)      | [Front quarter](reviews/showroom/blackbox_mobile.jpg)      | [Rear](reviews/showroom/blackbox_rear.jpg) · [Profile](reviews/showroom/blackbox_profile.jpg)           |

[Loading](reviews/showroom/loading.jpg) · [Reveal](reviews/showroom/reveal.jpg) · [Presentation](reviews/showroom/presentation.jpg) · [Mobile presentation](reviews/showroom/presentation_mobile.jpg) · [Tablet layout](reviews/showroom/tablet.jpg) · [Carrier on desktop](reviews/showroom/fixture_desktop.jpg) · [Carrier on mobile](reviews/showroom/fixture_mobile.jpg).

Architectural places the vehicle on honed concrete between two board-formed arcades. The bevelled inner reveals, contact shading at the piers, sunlight crossing the court and a photographed headland provide near, middle and distant planes. Gallery uses a low ivory display slab with a rolled bronze reveal, illuminated coves and curved banks of fine metal flutes. Neutral fill and a dark reflection flag separate the body from the glazing. In Blackbox a charcoal photographic sweep, graded side key and narrow warm rim pick out the roof, shoulder and rear haunch. Each room captures its own lighting for reflections. [Material provenance](../assets/REGISTER.md)

The current SR1 reaches 20.35 m from its orbit target in Architectural and Coastal Overlook, and 12.26 m in Gallery. These stops previously measured 14.34 m, 10.18 m and 10.18 m respectively. A foreground structure or grove can fade when it blocks a sightline to the vehicle and returns as the sightline clears. The cutaway preserves the visitor’s orbit, zoom and pan. Reduced motion applies the cutaway immediately. Chromium on macOS reached each stop via mouse wheel at 1280 × 800 and emulated touch pinch at 375 × 812. At each stop, orbit and pan held the same distance, zoom held the focal length, and Home restored the starting distance.

The original wide-orbit review used Chromium at 1280 × 800 and emulated WebKit at 375 × 812. Its Architectural screenshots illustrate the foreground fade. [Before](reviews/usability/foreground-before.jpg) · [Desktop cutaway](reviews/usability/foreground-desktop.jpg) · [Phone cutaway](reviews/usability/foreground-phone.jpg)

The first refinement pass exposed an overlap between arches, floating ends on the gallery flutes and a visible transition between the studio wall and floor. Subsequent captures guided the revised arcade placement, continuous bronze footing and one-piece photographic sweep. The two visual regression references were updated after comparing the old and new browser renders at 1280 × 800 and 375 × 812.

The desktop rail now occupies 92 CSS px, down from 142. The model signature uses Instrument Serif italic. Environment buttons show photographic details of their rooms and mark selection with a keyline. A native selector handles input and its full selected perspective name is visible in the control. Portrait framing uses projected points from the loaded vehicle. In the 390 px front-quarter Architectural captures, the visible green bodywork spans approximately 82% of the width, up from 74%. The carrier supplies its own viewpoints and dimensions.

## Public arrival and Coastal Overlook

The public showroom uses one loading screen from module boot through the first rendered car and location. The tools become interactive as soon as that frame is ready. Chromium verified the handoff with the model and Architectural reflection cube held separately at desktop and phone-sized viewports. [Desktop loading](reviews/showroom/public-loading.jpg) · [Mobile loading](reviews/showroom/public-loading-mobile.jpg)

Coastal Overlook places the parked car beside a solid road edge in a paved turnout. The traffic lanes run on the other side of the line, with a dashed marking between them. The revised preview shows the turnout from the showroom. At 1280 × 800 and 375 × 812, the visual regression diff was confined to that thumbnail before updating the baselines. [Desktop turnout](reviews/showroom/coastal-turnout.jpg) · [Lane layout](reviews/showroom/coastal-lane-layout.jpg) · [Mobile view from above](reviews/showroom/coastal-turnout-mobile.jpg)

## Rendering measurements

Chromium 159.0.8154.6, Apple M1 through ANGLE Metal, production build on loopback. Each tier used a fresh browser context. Each room used a five-second warm-up followed by a 30-second orbit at full presentation size. The desktop viewport was 1440 × 900. Chromium's 390 × 844 touch emulation ran on the same host GPU. All times below are milliseconds. [Raw measurements](reviews/showroom/measurements.json) · [Phase 2 baseline and method](RENDERING_VALIDATION.md).

| Room          | Desktop FPS / p95 | Compact FPS / p95 | Desktop triangles / draws | Compact triangles / draws |
| ------------- | ----------------: | ----------------: | ------------------------: | ------------------------: |
| Architectural |       60.0 / 16.7 |       60.0 / 16.7 |              391,434 / 68 |              141,983 / 68 |
| Gallery       |       60.0 / 16.8 |       59.5 / 16.7 |              395,050 / 64 |              145,599 / 64 |
| Blackbox      |       60.0 / 16.7 |       60.0 / 16.8 |              389,058 / 67 |              139,595 / 66 |

The original Phase 3 showroom measured 16.7 ms desktop p95 in every room and 16.7–16.8 ms on compact Chromium. The Phase 3B full sweep stayed under 500k triangles / 200 draws on desktop and 180k / 100 draws on compact. All compact results met the 33.3 ms target. The first desktop Gallery run exceeded the 16.7 ms target by 0.1 ms at adaptive DPR 1.25–1.5. An isolated repeat using the same orbit recorded 60.0 FPS and 16.7 ms p95 at DPR 1. The difference in render resolution matters when comparing the two runs. [Repeat measurement](reviews/showroom/recheck.json)

The default pavilion transferred 5.24 MB desktop and 2.48 MB compact through the first frame, against budgets of 12 MB and 6 MB. Phase 3 transferred 4.60 MB and 2.21 MB. The increase includes a tier-specific landscape and two 768 px concrete maps. With room images preloading alongside the model, navigation to first submitted frame was 760 ms desktop and 600 ms compact in the final loopback check. Phase 3 recorded 877 ms and 607 ms. The base JavaScript and CSS total 72.4 kB gzip. The shared graphics chunk is 304 kB gzip. GPU residency and physical-device thermal behaviour require hardware measurements.

On the iPhone 12 simulator (iOS 18.2, 390 × 663 CSS px), Architectural delivered **60.0 FPS and 17 ms p95**, compared with 55.7 FPS and 21 ms in Phase 3. The compact render submitted 141,983 triangles and 68 draws at DPR 1. The p99 was 18 ms, down from 62 ms. Navigation to first draw took 2,874 ms, including 20 ms for the model fetch and 37 ms for decode/bind. Phase 3 took 4,420 ms. Both observations were made over loopback with different host cache histories. Safari still renders a weaker architectural cast shadow than desktop Chromium. [Safari measurement](reviews/showroom/ios_measurement.jpg) · [Safari interface](reviews/showroom/ios_showroom.jpg).

## Verification and limits

Five unit tests and eighteen production-browser scenarios passed, including reference screenshots at both viewport sizes. The suite checks full camera names, 44 px touch targets at the 320 px minimum and recovery from a failed pavilion texture request on both tiers. It also exercised switching rooms while preserving manual orbit, texture and geometry counts after repeated switches, loading and mid-reveal skip, return visits, reduced motion, camera interruption, presentation and both vehicle contracts. The neutral study continues to cover material and part bindings, late asset responses and WebGL failure/recovery. The 320 px phone and 820 px tablet layouts fit horizontally, as did a 640 px effective viewport and 1440 px desktop with control text doubled. At short viewport heights the controls remain reachable by scrolling. Formatting, lint, strict TypeScript and the production build passed.

Each room uses a fixed prefiltered lighting capture. This gives stable reflections through orbit. Local panel-to-panel reflections and the depth of the transparent windscreen remain approximate. The broad windscreen reflection is most apparent against Gallery. The rear views still show relatively bright diffuser shelves compared with the native Cycles reference. Changes to the reflection sources improved readability without modifying the shipping vehicle meshes or materials. Revisit glass and diffuser surfacing alongside the matched Phase 7 vehicle. The next hardware check is a sustained orbit on a physical phone.

## Reproduce

Build with `npm run build`, start `npm run preview -- --host 127.0.0.1 --port 4183 --strictPort` and run `npm run showroom:review` in a second terminal. The default output directory is `assets/generated/showroom`. Set `REVIEW_DIR` to change it, `STUDY_URL` to use another preview, or `QUICK=1` for screenshots only. Use `npm run check` for the automated gates.

For mobile Safari, copy `tools/vehicles/{orbit.mjs,simulator.mjs,simulator.html}` into the generated `dist/` after building. Open `/simulator.html?showroom` on the preview server and wait for the orbit to finish. The page displays timing and draw counts. A normal build clears the temporary harness.
