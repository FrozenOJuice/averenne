# Phase 4 · Configuration Studio

This review records the accepted 1.1.0 configuration assets. The [inspection review](INSPECTION_REVIEW.md) covers the 1.2.0 revision.

Open the showroom and choose **Configure**. On the SR1, the category selector switches between Exterior, Wheels & Brakes, Interior and Aerodynamics. The carrier exposes its enamel and upper module through the same panel. On phones, **Collapse** gives more space to the vehicle, and **View controls** exposes the environment, camera and vehicle selectors.

## Studio evidence

| View                                        | Desktop, 1440 × 900                                             | Phone layout, 390 × 844                                        |
| ------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------- |
| Atlantic Blue exterior                      | [Exterior](reviews/configuration/exterior_desktop.jpg)          | [Exterior](reviews/configuration/exterior_mobile.jpg)          |
| Paint editor                                | [Advanced controls](reviews/configuration/advanced_desktop.jpg) | [Advanced controls](reviews/configuration/advanced_mobile.jpg) |
| Turbine five, Champagne, Corsa calipers     | [Wheels & Brakes](reviews/configuration/wheels_desktop.jpg)     | [Wheels & Brakes](reviews/configuration/wheels_mobile.jpg)     |
| Club bucket, Chalk, Crimson stitching       | [Interior](reviews/configuration/interior_desktop.jpg)          | [Interior](reviews/configuration/interior_mobile.jpg)          |
| Circuit wing, splitter and diffuser package | [Aerodynamics](reviews/configuration/aero_desktop.jpg)          | [Aerodynamics](reviews/configuration/aero_mobile.jpg)          |
| Compact carrier fixture                     | [Carrier](reviews/configuration/carrier_desktop.jpg)            | [Carrier](reviews/configuration/carrier_mobile.jpg)            |

The same configured SR1 also has matched front-quarter views in [Architectural](reviews/configuration/architectural_desktop.jpg), [Gallery](reviews/configuration/gallery_desktop.jpg) and [Blackbox](reviews/configuration/blackbox_desktop.jpg). The phone captures use the same three environments and build. [Architectural mobile](reviews/configuration/architectural_mobile.jpg) · [Gallery mobile](reviews/configuration/gallery_mobile.jpg) · [Blackbox mobile](reviews/configuration/blackbox_mobile.jpg)

Across the three rooms, matte softens the long bonnet reflection, gloss keeps a narrow highlight, and pearlescent introduces a warm grazing-angle shift on the blue paint. The finish study holds the Atlantic Blue paint and camera fixed across all three rooms. Its first five rows compare the manufacturer finishes. The last two rows take every advanced slider to its lower and upper endpoint. [Matched finish study](reviews/configuration/finish_study.jpg)

## Implementation and visual review

- **Exterior.** Six manufacturer colours, a custom colour picker, five paint finishes and independently selectable graphite, exposed carbon or titanium trim. Paint uses Three.js physical clearcoat and iridescence. The advanced editor exposes metalness, roughness, clearcoat, coat roughness and pearlescence. Coat roughness becomes available when the coat contributes to the surface.
- **Wheels and interior.** The five-blade and seven-fork wheels share the prepared tyres, barrels and attachment points. Wheel finish, brake calipers and wheel accents have independent material bindings. Touring and Club seats have fitted cushions and different side support. Upholstery, stitching and dashboard trim can be set separately. An object-space shader filters the weave or grain at distance.
- **Aero.** Three rear deck treatments, two front splitters and two rear diffuser treatments combine independently. Touring, Sport and Circuit set all three groups in one edit. A clean-deck choice selects an empty optional group while preserving the structural vehicle.
- **State and resources.** Edits update the resident meshes and materials. A slider drag uses one undo entry. A package or reset can also be undone in one step. Each vehicle has its own in-memory history. Returning from Showroom, switching room or crossing the compact-tier breakpoint retains the build. A compatible serialized build can be restored through the vehicle contract.
- **Custom colours.** Paint, wheel finish, brake calipers, wheel accents, upholstery and stitching share the same swatch-anchored popover wherever the vehicle defines a colour palette. The neutral study uses it for all colour-enabled slots. The popover previews the draft, and Apply updates the material as one configuration edit.
- **Environment preparation.** The registered definition supplies tier resources, a prepared geometry builder, light and reflection settings, atmosphere, floor placement and camera constraints. The host owns mounting and removal. An independently authored replacement runs through the same lifecycle in the replacement test. [Environment authoring guide](ENVIRONMENT_CONTRACT.md)
- **Iterations.** The first cockpit captures exposed the need for seat pans and a clearer distinction between the shells. The second pass added fitted cushions, contrasting seams, real component thumbnails and clearer label contrast. Reviewing room captures uncovered a first-switch loading flash in Gallery. Image-free rooms now mount immediately. The revised mobile showroom reference includes the active Configure control and its touch target.

## Performance

Chromium 159.0.8154.6, ANGLE Metal, Apple M1, over loopback. A fresh browser context selected the standard or compact asset at each size. Each orbit used five seconds of warm-up and 30 seconds of sampled rendered-frame intervals. The build combined pearlescent paint, exposed carbon, Turbine five wheels, Club seats and the Circuit package. Presentation fills the viewport. The studio run leaves the configuration panel open. [Presentation measurements](reviews/configuration/measurements.json) · [Studio measurements](reviews/configuration/panel_measurements.json)

| Environment   | Studio p95, desktop / compact | Presentation p95, desktop / compact | Studio triangles / draws, desktop | Studio triangles / draws, compact |
| ------------- | ----------------------------- | ----------------------------------- | --------------------------------: | --------------------------------: |
| Architectural | 16.7 / 16.7 ms                | 16.8 / 16.8 ms                      |                      393,660 / 78 |                      139,475 / 78 |
| Gallery       | 16.7 / 16.7 ms                | 16.8 / 16.7 ms                      |                      397,276 / 74 |                      143,091 / 74 |
| Blackbox      | 16.7 / 16.8 ms                | 16.8 / 16.7 ms                      |                      391,284 / 77 |                      137,099 / 77 |

All twelve samples averaged 60.0 FPS. The studio met the 16.7 ms desktop p95 target at the reported precision. Fullscreen desktop measured 0.1 ms over that target in each room. Phase 3B recorded 16.7–16.8 ms on desktop and compact. All compact studio and presentation orbits met the 33.3 ms target. Desktop DPR ranged from 1.25 to 1.5 and compact remained at 1. The highest studio draw counts stayed within 200 desktop and 100 compact. Visible triangles stayed within 500k and 180k respectively. [Phase 3B comparison](SHOWROOM_REVIEW.md)

The default Architectural startup transferred 5.83 MB desktop and 2.84 MB compact through first draw, against 12 MB and 6 MB budgets. Phase 3B transferred 5.24 MB and 2.48 MB. Navigation to first draw in the studio measurement run took 840 ms and 627 ms, compared with 760 ms and 600 ms in Phase 3B. The SR1 GLBs are 4,774,976 and 2,165,316 bytes, including the resident optional parts. Draw counts reflect visible parts. The cold startup measurement excludes thumbnails loaded later when a category opens.

## Verification and remaining limits

Nine unit tests and 28 desktop/mobile browser scenarios passed. The release checks cover formatting, lint, strict TypeScript, unit tests, production bundling and Chromium scenarios at desktop and phone sizes. Tests operate the studio controls and inspect the actual render-material values, node visibility and decoded preview images. They cover every advertised swatch, preset, component and package, grouped slider undo, history branching, category and complete resets, component-camera interruption, different vehicle capabilities, room switches and preservation of the mounted canvas. Existing scenarios cover failed resource loads, WebGL loss, room disposal and presentation.

Blender 5.1.1 passed its headless preflight. Two exports and packs produced matching SR1 SHA-256 digests in both tiers. Both vehicle tiers of both registered vehicles reimported with their expected bounds, component IDs and motion bindings. The glTF validator recorded zero errors and warnings for both shipping and decoded files. The carrier reuses its original geometry binaries. [Export inventory and hashes](reviews/rendering/exports.json)

The interior is a configuration prototype. The close camera exposes the broad, simple side trim and seat transitions. Diffuser differences are easiest to see from the rear detail pose. Vehicle and glazing refinements remain assigned to Phase 7. Compact measurements exercise Chromium touch emulation on the host GPU. Sustained physical-phone and mobile Safari studio performance remain unmeasured. Builds last for the current page session.

## Replay

Serve the production build on port 4183. Run `npm run configuration:review` for presentation measurements and `PANEL_ORBIT=1 npm run configuration:review` for studio measurements. `QUICK=1` captures just the interface views. Run `node tools/vehicles/finish-study.mjs` for the matched paint sheet. `REVIEW_DIR` sets the output directory and `STUDY_URL` selects a local preview. Run `npm run check` for the automated suite.
