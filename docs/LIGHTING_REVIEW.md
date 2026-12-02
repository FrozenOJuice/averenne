# Environment, lighting and material refinement · Phase 7C

The pavilion, gallery and black photographic studio use revision 2 lighting. The accepted SR1 1.4.0 and carrier both run against the same room providers. The comparison plates pair the accepted Phase 7B production build on the left with Phase 7C on the right.

## Visual evidence

| Side by side                                                                             | What to look for                                                                                                |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [Front three-quarter in all three rooms](reviews/lighting/showroom_front_comparison.jpg) | Daylight across the court, neutral exhibition light and a feathered studio key                                  |
| [Rear three-quarter in all three rooms](reviews/lighting/showroom_rear_comparison.jpg)   | Roof and haunch reflections, tyre contact and the horizon behind the diffuser                                   |
| [Configure and Inspect](reviews/lighting/studio_comparison.jpg)                          | Wheel finish and caliper separation, pearlescent paint, transparent bodywork, airflow and suspension visibility |
| [Photography preview and export](reviews/lighting/photography_comparison.jpg)            | Side light across the windscreen and shoulder, headroom, lead room and background falloff                       |

| Room          | Desktop                                                                                                           | Mobile                                                   |
| ------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Architectural | [Front](reviews/lighting/after/architectural_desktop.jpg) · [Rear](reviews/lighting/after/architectural_rear.jpg) | [Phone](reviews/lighting/after/architectural_mobile.jpg) |
| Gallery       | [Front](reviews/lighting/after/gallery_desktop.jpg) · [Rear](reviews/lighting/after/gallery_rear.jpg)             | [Phone](reviews/lighting/after/gallery_mobile.jpg)       |
| Blackbox      | [Front](reviews/lighting/after/blackbox_desktop.jpg) · [Rear](reviews/lighting/after/blackbox_rear.jpg)           | [Phone](reviews/lighting/after/blackbox_mobile.jpg)      |

Additional final views include the [Gallery seat](reviews/lighting/after/configure_seat.jpg), [mobile wheel closeup](reviews/lighting/after/configure_mobile.jpg), [mobile X-ray](reviews/lighting/after/technical_mobile.jpg), [replacement carrier](reviews/lighting/after/carrier.jpg) and [3840-pixel Blackbox photograph](reviews/lighting/after/photograph.jpg).

## Decisions from visual review

**Architectural.** The accepted front view had a pale, uninterrupted bonnet reflection against an open concrete court. The first revision introduced side daylight and loggia shadows. On the phone, the ends of the overhead beams appeared to float. The final court ties those beams into a third arcade and a continuous edge member. A shallow reflecting channel beside the sheltered walk gives the foreground and distant landscape separate planes. The coping, water level and pier feet sit at different heights. The water samples the room probe. Shallow geometric ripples break the reflected light without a second scene render. The board-cast and honed concrete retain their credited photographic maps.

**Gallery.** The first revision put a bank of square fins directly behind the roof. The final drum has curved, backlit bays with deep returns, vertical joints and narrow bronze battens at the sides. A continuous reveal meets the panels at the floor. The low plinth uses fine seeded limestone aggregate with planar mapping across its entire top. The neutral key and restrained low side light distinguish the wheel faces, calipers and pearlescent finish. Softer directional shadows leave the closest tyre contact visible against the stone.

**Blackbox.** The floor-standing strip fixture in the accepted rear view competed with the car. The revised studio uses a continuous charcoal sweep and suspended banks. Cool key light describes the roof and front haunch. A narrower warm return picks up the opposite shoulder. A separate low strip lights the nose. After the first pass the floor still filled much of the frame with grey. Lower specular response and an asymmetric blue-grey wall wash now separate the floor, tyre and diffuser without introducing a hard horizon.

**Paint, glass and interiors.** The banks use graded scene-linear radiance before roughness filtering. Paint and trim retain the configured PBR values and reflect the same room at their own roughness. Labelled, alpha-blended thin glass attenuates opacity toward normal incidence while retaining more reflection at grazing angles. The dashboard and seats remain visible through the pane. The existing procedural textile pattern now also modulates roughness at resolved scales. A second mask channel separates short-range tyre contact from broader underbody occlusion. In X-ray, the body fades more at its centre and retains a grazing outline over the mechanical assemblies. [Room construction](../src/environments/prepared.ts) · [Gallery surfaces](../src/environments/surfaces.ts) · [Vehicle materials](../src/engine/asset.ts) · [Contact mask](../src/engine/ContactPatch.tsx)

**Photography.** A small projection offset puts lead room ahead of the vehicle on wide frames and lowers the subject slightly. The chosen orbit is preserved. Portrait frames keep their horizontal margin. EV and reflected-light controls remain relative to the active room. For shallow exports the twelve lens samples remain parallel, each with an off-axis projection. Points across the plane through the orbit target stay registered while more distant surfaces spread. The unit test exercises an off-centre point as well as the focus point and checks restoration of the drawing buffer. [Camera](../src/engine/CameraRig.tsx) · [Capture](../src/photography/capture.ts) · [Focus-plane test](../src/photography/capture.test.ts)

## Measurements and verification

Both revisions used Chromium 159 on Apple M1 with ANGLE Metal, Node 26.13.1, loopback production assets and the same SR1 configuration. The desktop viewport is 1440 × 900 and the compact touch viewport is 390 × 844. Each room gets five seconds of warmup followed by 30 seconds of continuous input. FPS and p95 count completed render frames. Geometry and draw peaks cover the measured turn, including views that reveal more of the architecture. Cold transfer includes the showroom, its images and the vehicle. [Accepted measurements](reviews/lighting/before/) · [Refined measurements](reviews/lighting/after/) · [Project budgets](ARCHITECTURE.md#initial-performance-budgets)

| Tier and room            |  FPS, 7B → 7C | p95 ms, 7B → 7C | Peak draw calls, 7B → 7C | Peak triangles, 7B → 7C |
| ------------------------ | ------------: | --------------: | -----------------------: | ----------------------: |
| Standard · Architectural | 58.70 → 60.00 |     16.8 → 16.7 |                  94 → 96 |       409,646 → 413,322 |
| Standard · Gallery       | 59.04 → 60.00 |     16.8 → 16.7 |                  90 → 91 |       413,262 → 415,390 |
| Standard · Blackbox      | 58.80 → 59.94 |     16.8 → 16.8 |                  94 → 87 |       407,282 → 407,518 |
| Compact · Architectural  | 60.00 → 59.94 |     16.7 → 16.7 |                  94 → 96 |       171,146 → 174,822 |
| Compact · Gallery        | 60.00 → 59.97 |     16.8 → 16.8 |                  90 → 91 |       174,762 → 176,890 |
| Compact · Blackbox       | 60.00 → 60.00 |     16.7 → 16.8 |                  93 → 87 |       168,770 → 169,018 |

Blackbox desktop measured 0.1 ms above the 16.7 ms p95 target, the same p95 as its accepted baseline. The other two desktop rooms met the target. Compact stayed below the 33.3 ms target throughout the three p95 measurements. The adaptive desktop drawing ratio ranged from 1.25 to 1.5 in the pavilion and gallery and held 1.5 in Blackbox. Compact held 1.0.

Final cold transfer grew by 2,096 bytes at both tiers, to 6,149,524 bytes on desktop and 3,352,556 bytes on compact. These measurements include the shared-link fix made after the orbit tests. The entry JS and CSS gzip to 71,606 bytes combined, up 37 bytes. All twelve distributed vehicle GLBs are byte-identical across revisions. The gallery adds one resident aggregate texture. Capture-only diffusion panels and flags are released after probe generation. [Desktop transfer by file type](reviews/lighting/after/startup_standard.json) · [Compact transfer by file type](reviews/lighting/after/startup_compact.json)

With Club seats, turbine wheels and Circuit aero, the compact pavilion reached the 100-draw limit at 174,187 triangles. Gallery used 95 draws and 176,255 triangles, Blackbox 91 draws and 168,383 triangles in the same fitment check. Further pavilion detail will need draw-call headroom. [Fitted compact measurements](reviews/lighting/after/circuit_compact.json)

**Release check.** Formatting, lint, strict TypeScript, the production build, 17 unit tests and all 40 desktop/mobile browser tests passed. The suite covers both vehicles, every advertised configuration binding, interruptible inspection, exploded-view restoration, shallow and deep JPEG capture, local builds, comparison and share links. Repeated room switches returned GPU geometry and texture counts to their initial values. The replacement-provider test also verified that removing an independently registered room restored the host scene.

During validation, a superseded build link could overwrite a newer error message while its vehicle was loading. The restore now checks the current URL fragment. The desktop and mobile tests both hold the old vehicle download open until the newer link has been handled. One desktop study startup exceeded its five-second test wait on an earlier run. Three isolated repeats and the complete release run passed. Vite still reports its existing size advisory for the lazy graphics chunk. The reviewed desktop and mobile showroom reference images were refreshed after inspecting their pixel diffs.

**Photographic output.** The 3840 × 2681 Blackbox still above is the browser's downloaded JPEG. Separate checks compared the live canvas with a 2048-pixel export at −1, 0 and +1 EV. At a common 160-pixel evaluation width, mean absolute RGB differences were 1.01–1.26 levels out of 255 on desktop and 1.59–1.92 on compact. Mean JPEG luminance rose from 26 to 46 to 70 on desktop and 23 to 41 to 64 on compact. The exported crop and aspect matched the canvas at both panel sizes. [Desktop readback](reviews/lighting/after/photo_standard.json) · [Compact readback](reviews/lighting/after/photo_compact.json)

## Reproduction

Run the [capture and measurement script](../tools/vehicles/lighting-review.mjs) against the production preview. To reproduce the comparison, build the accepted revision `f462845` separately and point `STUDY_URL` at its preview. Use `REVIEW_DIR=docs/reviews/lighting/before` for that run. Capture and benchmark the two revisions sequentially on the same GPU. Set `PHOTO=1` for the exposure and JPEG checks. The plate compositor uses Pillow 12 or later. Selector crops can be regenerated with `--swatches` and a subsequent production build.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4183 --strictPort
```

Run the review commands in a second terminal.

```sh
node tools/vehicles/lighting-review.mjs
BENCH=1 node tools/vehicles/lighting-review.mjs
COLD=1 node tools/vehicles/lighting-review.mjs
PHOTO=1 node tools/vehicles/lighting-review.mjs
FITMENT=1 REVIEW_DIR=docs/reviews/lighting/after node tools/vehicles/interior-review.mjs
python3 tools/vehicles/lighting_sheets.py
npm run check
```

## Limits and Phase 7D readiness

Each room uses one fixed, prefiltered reflection probe. Close objects and the basin can therefore show parallax differences from a mirror reflection. The windscreen uses a thin alpha approximation. The studio provides static photographic lighting, and the airflow is illustrative. Physical-phone thermals, mobile Safari and display calibration remain outside these Chromium observations. Phase 7C is ready for manual visual acceptance before Phase 7D.
