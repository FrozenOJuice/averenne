# Spatial showroom · Iteration 1

This captures the earlier wheel prototype. The [unified exhibition review](EXHIBITION_REDESIGN.md) describes the current public experience.

The default route places the SR1 on a full-viewport canvas. The brand and model sit in one corner. Location, Assemblies, Camera and Garage occupy the opposite corner, with a two-row arrangement on phones. Location opens an image-led tray and retains the orbit when a room changes. Assemblies opens the existing inspection editor at its assembly view. Camera offers authored views, reset, Photography and presentation. Garage provides the wheel shortcut, full Configuration, saved builds and the classic layout. The classic link switches layouts in the same session, so edits stay in history. Open `/?classic` directly for the original interface.

## Wheel interaction

A mouse hover marks the wheel hub with a thin ring. Click or tap a visible tyre or its wheel face to open the connected controls. Garage → Wheels & brakes opens the same controls from the keyboard. Select Design, Finish, Brakes or Accents to show one set of options. Focus uses the authored wheel close-up offset around the selected hub. A click on the floor, the close button or Escape dismisses the menu. The leader follows the projected wheel and hides when its anchor leaves the viewport. Compact and short viewports dock the menu within the available space.

Wheel roots come from the fitted parents of the installed category’s variant bindings. Picking respects visibility and the nearest vehicle surface. The spatial controls use the same category controls, material bindings and undo history as Configuration. They apply the active vehicle definition’s wheel choices to the complete installed set.

## Visual evidence

| View                       | Accepted layout                              | Spatial layout                             |
| -------------------------- | -------------------------------------------- | ------------------------------------------ |
| Desktop, 1440 × 900        | [Before](reviews/spatial/before-desktop.jpg) | [After](reviews/spatial/after-desktop.jpg) |
| Touch emulation, 390 × 844 | [Before](reviews/spatial/before-mobile.jpg)  | [After](reviews/spatial/after-mobile.jpg)  |

[Location tray](reviews/spatial/location-desktop.jpg) · [Wheel menu, desktop](reviews/spatial/wheel-desktop.jpg) · [Wheel menu, touch emulation](reviews/spatial/wheel-mobile.jpg) · [Matched render crop, classic left and spatial right](reviews/spatial/render-detail.jpg)

## Rendering findings

The original Canvas prop could reset renderer resolution to 1× on shell updates. On the high-density desktop test the classic view started at 1× and reached 1.5× during a sustained orbit. The compact view stayed at 1×. The spatial route owns a single source of truth for its Canvas pixel ratio. It starts at up to 2× standard and 1.75× compact, capped by the device pixel ratio. It steps down after sustained slow frames using a 30 fps reference and returns to full detail after input settles. The floor is 1.25× or the device ceiling, whichever is lower.

| Matched edge-to-edge canvas | Classic buffer, settled | Spatial buffer, settled | Classic p95 | Spatial p95 |
| --------------------------- | ----------------------: | ----------------------: | ----------: | ----------: |
| Desktop                     |             2160 × 1350 |             2880 × 1800 |     16.7 ms |     16.8 ms |
| Touch emulation             |               390 × 844 |              682 × 1477 |     16.7 ms |     16.8 ms |

Chromium 159 on the Apple M1 MacBook Air, ANGLE Metal, DPR 2 emulation, Architectural, two seconds of warmup and eight seconds of sampled orbit per case. All four runs were near 60 fps and drew zero additional frames during the measured idle interval. The spatial buffers process roughly 1.78× as many pixels as the settled classic desktop buffer and 3.06× as many on compact. An artificial desktop main-thread load exercised 2× → 1.25× → 2× after input stopped. Phone thermal behavior and high-refresh hardware remain unmeasured. [Orbit measurements](reviews/spatial/orbit.json)

WebGL confirmed context antialiasing in both versions. The existing anisotropic room textures, filtered reflections, PBR material bindings, PCF shadows and contact masks remain active. There is no full-screen sharpening, grain or blur pass in the live viewport. The matched crop shows stronger spoke, rotor and panel-edge definition from sample density. Its broad highlights still reflect the pavilion’s authored lighting. It does not measure shadow quality or GPU allocation on other devices.

## Verification

The original desktop and mobile visual baselines still exercise `/?classic`. The spatial browser regression exercises hover, click, touch tap, keyboard entry and focus return, installed wheel changes, viewport containment, room selection and retained edits after switching layouts. Additional local Chromium and Playwright WebKit checks exercised brake colours, focus moves, assembly separation, JPEG exports and saved builds.
