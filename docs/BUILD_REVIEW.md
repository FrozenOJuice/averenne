# Photography and build management

Open **Camera** to compose a still. In **Garage**, **Save build** opens the name field for the current configuration and **Share link** shares the current setup. Choose a row under **Saved builds** to reveal that build’s actions. **Load build** applies its configuration, camera and location. **Manage** groups sharing the saved version, duplicating, renaming and deleting it. Deletion asks for confirmation. Configuration undo and redo are available through Parts.

**Compare** previews two saved builds in the current camera and location. The header’s back arrow returns to the saved builds and restores the current setup. The differences table labels each column with its build name. The library holds separate records for each registered vehicle.

Reviewed the Garage library, Manage menu, thumbnail framing and comparison in Chromium at 1280 × 800 and in emulated WebKit at 375 × 812 and 320 × 568. [Desktop library](reviews/usability/garage-library-desktop.jpg) · [Phone library](reviews/usability/garage-library-phone.jpg) · [Manage menu](reviews/usability/garage-manage-phone.jpg) · [Phone comparison](reviews/usability/garage-compare-phone.jpg)

A shared build is applied only while its URL fragment is current. If a visitor follows another link during a vehicle download, the newer link determines the configuration and status message.

| Workflow           | Desktop                                                  | Mobile                                                  |
| ------------------ | -------------------------------------------------------- | ------------------------------------------------------- |
| Camera controls    | [Photography](reviews/builds/photography_desktop.jpg)    | [Photography](reviews/builds/photography_mobile.jpg)    |
| Exported JPEG      | [Full resolution](reviews/builds/photograph_desktop.jpg) | [Full resolution](reviews/builds/photograph_mobile.jpg) |
| Local library      | [Saved builds](reviews/builds/library_desktop.jpg)       | [Saved builds](reviews/builds/library_mobile.jpg)       |
| Matched comparison | [Compare](reviews/builds/compare_desktop.jpg)            | [Compare](reviews/builds/compare_mobile.jpg)            |
| Portable link      | [Share](reviews/builds/share_desktop.jpg)                | [Share](reviews/builds/share_mobile.jpg)                |

## Design and compatibility

The camera uses the registered vehicle’s framing and the selected room’s exposure and reflections. Lens changes and manual orbit remain available in the live viewport. The showroom frames the JPEG at 2048 or 3840 pixels on the long edge and starts with the viewfinder crop. The renderer captures a wider source, so the visitor can zoom out to include more surroundings or drag the composition before download. The source is capped at 4096 pixels on the long edge to bound capture memory. Tight crops can use interpolation at the chosen export size. The classic fixture exports the full viewport. Both exclude interface elements. An optional twelve-sample shallow-focus export focuses on the orbit target. The interactive preview uses deep focus to keep its single render pass.

The public exterior presets centre the SR1’s projected bounds inside the settled viewfinder and reserve padding at its edges. A viewport resize refits the preset to the same visible rectangle used for the default JPEG crop. Manual pan, orbit, lens and distance remain available, and the seated cameras retain their authored composition. [Profile and rear-quarter evidence](RELEASE_POLISH.md#visual-and-functional-review)

In the showroom, Take photograph captures the current composition, plays a brief shutter animation when motion is enabled, and opens the captured image for review. Download JPEG saves the edited crop from the review. Reset crop restores the original viewfinder composition. Closing the review returns focus to the shutter. Free composition is always selectable and recenters the view. The Light tab resets exposure and reflected light together while preserving framing and output settings.

A/B comparison uses one renderer and swaps materials and installed components at a fixed viewpoint under the current lighting. The index lists changed values from the active definition. Exiting comparison restores the working configuration. A saved or shared build restores its own room and camera. Restore enters the vehicle’s configuration history once. Undo, redo and category or complete reset act on vehicle choices. They preserve the local records.

Version 1 is the first persistent release. Each local UUID has an independent IndexedDB record. Names and IDs stay local. Links carry validated vehicle, material, component, environment, camera and orbit data in a base64url fragment. They can open in a fresh browser on the same running application. A loopback address requires the application on the recipient’s computer. Compatible asset revisions retain recognized choices and use current defaults for retired choices. A missing room falls back to the default room. Unknown record formats, malformed links and incompatible vehicle configuration versions cannot replace the current configuration. The spatial showroom includes an optional adjusted focal length in the saved orbit. Earlier version 1 records use the registered view’s fitted lens. Exposure, reflection and capture settings remain local to the photography session. [Vehicle contract](VEHICLE_CONTRACT.md)

## Verification and reproduction

Run `npm run check`. To reproduce the workflow images, set `BUILD_EVIDENCE=1` when running `npm run test:e2e -- builds.spec.ts`. Serve the built application at port 4183, then run `REVIEW_DIR=docs/reviews/builds node tools/vehicles/build-review.mjs` for the timing study. The benchmark uses a five-second warmup and a 30-second orbit for each mode on each tier. The export measurement includes the browser download.

The final release passed formatting, lint, strict type checking, the production build, 12 unit tests and 40 desktop/mobile browser cases. The suite exercises local persistence after reload, duplicate, rename, delete, comparison, independent per-vehicle libraries, shared links opened in another tab, carrier replacement, configuration undo and redo after restore, corrupt links and write failures. Both focus options are exported and decoded at their requested dimensions. The browser checks compare live viewport dimensions and renderer resource counts before and after capture and exercise recovery after a failed image encode.

The two showroom baseline changes were confined to the new mode navigation. Manual orbit interruption is checked to ten decimal places to allow for floating-point rounding when the orbit controls convert between spherical and Cartesian coordinates.

## Performance

Chromium 159.0.8154.6 on the Apple M1 rendered both Gallery workflows at 60.0 FPS. Both modes submitted 90 draws per frame, 420,038 triangles on desktop and 166,293 on compact. The previous inspection benchmark used 92–93 draws. Desktop comparison exceeded the 16.7 ms p95 target by 0.1 ms. Both compact measurements were below the 33.3 ms target. [Raw timings](reviews/builds/timings.json) · [Phase 5 comparison](INSPECTION_REVIEW.md)

| Viewport                  | Photography p95 | Comparison p95 | 3840 px deep-focus export |
| ------------------------- | --------------: | -------------: | ------------------------: |
| 1440 × 900 desktop        |         16.7 ms |        16.8 ms |                    218 ms |
| 390 × 844 touch emulation |         16.8 ms |        16.7 ms |                    275 ms |

Export times are individual observations and include JPEG encoding and download completion. Shallow focus renders twelve passes and takes longer.

## Readiness

Production vehicle surfacing remains a separate Phase 7 review. The desktop and touch-emulated evidence uses Chromium on Apple M1. Physical-phone export memory, sustained mobile thermals, Safari downloads and screen-reader interaction remain to be checked. The prototype materials and cockpit can now be reviewed at the exported still-image resolution.

The [Phase 7C lighting review](LIGHTING_REVIEW.md) records the revised photographic composition and JPEG output. Each room supplies its base exposure and reflection intensity. EV remains relative to the room. Aperture samples preserve registration across the plane through the orbit target, including when the frame is shifted.

## Phase 8A library presentation

New records can include a bounded 320 px JPEG preview. The Garage crops the preview around the composed vehicle with the same thumbnail aspect ratio on both screen sizes. The preview is optional in IndexedDB and omitted from portable snapshots. Records without it display their saved material colours. Copy link retries clipboard access, and the selectable URL supports manual copying. See the [interface review](INTERFACE_REVIEW.md).

Phase 8B verified restoration in native browsers. Reset photograph restores the 3840 px long edge and clears the previous export result in addition to resetting the lens, exposure, reflections, focus and framing. Export releases the temporary image canvas after encoding and restores the live renderer if rendering or encoding fails. [Cross-browser evidence](PRODUCTION_READINESS.md)

Local HTTP handset tests can save and duplicate builds using UUIDv4 identifiers generated from Web Crypto random bytes. Existing IndexedDB keys and share snapshots keep their original format. Plain HTTP also exercises the manual copy field when clipboard writing is unavailable. [Physical-device walkthrough](PHYSICAL_DEVICE_CHECKLIST.md)
