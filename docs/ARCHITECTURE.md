# Architecture

## Current application

Vite serves a branded loading shell, then lazy-loads the showroom at `/` or the rendering study at `/study`. Both run as static files. The shell reads its featured model from the catalog. The application requires no account or backend.

| Layer                                                      | Responsibility                                                                                                                                                                                                  |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Application (`src/App.tsx`, `src/showroom/`, `src/study/`) | Present vehicle metadata and accessible controls. Emit camera, material, motion and variant intentions. Reflect declared capabilities.                                                                          |
| Vehicle engine (`src/engine/`)                             | Own cancellable requests, GLTFLoader and Meshopt decoding, material/clip bindings, camera transitions, the persistent Fiber canvas, studio lighting, contact shadows, quality adaptation and resource disposal. |
| Definitions (`src/vehicles/`, `public/models/`)            | Validate versioned definitions, reconcile compatible configurations and map semantic IDs to the authored GLB. The [contract](VEHICLE_CONTRACT.md) includes the replacement procedure.                           |

The study keeps one graphics context across vehicle changes. A retired model becomes invisible before its buffers are disposed because the DOM and Fiber trees commit independently. Each asset owns its geometry, materials, embedded textures, image bitmaps and animation mixer. Replacements abort network requests and discard stale parses. Studio render targets and event listeners have independent cleanup. An unavailable or lost WebGL 2 context exposes an ordinary DOM retry action. The renderer draws on demand and pauses when the document is hidden.

## Stack decisions

The lockfile records the tested tree. Before changing versions, inspect engines and peers with `npm view`, resolve with strict peer checking and repeat the release checks.

| Decision                                                                | Rationale and validation point                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node 26, React/DOM 19, TypeScript 7, Vite 8                             | Match the local Node runtime and React renderer generation. TypeScript checks source, config and tests. Vite handles fast iteration and static delivery.                                                                                                                                                             |
| Tailwind 4 via its Vite plugin                                          | One CSS token source serves utilities and authored styles. The plugin declares Vite 8 support.                                                                                                                                                                                                                       |
| Biome 2, Vitest 5, Playwright                                           | One formatter/linter, a small Node-based test runner compatible with Vite 8, and real browser verification of the built artifact. Keep visual references with the tests.                                                                                                                                             |
| Three 0.187.0, Fiber 9.8.2 and Drei 10.7.9                              | Fiber 9 pairs with React 19. The locked versions installed with strict peers and load the SR1, Rill and carrier in production Chromium. Drei supplies OrbitControls. Isolate engine cost in the scene entry. Start with standard physical materials. Introduce a custom shader only for a visible, measured benefit. |
| Fiber frame loop for showroom motion                                    | One camera owner handles the brief reveal, interruptible spherical transitions and orbit handoff. The existing loop also controls light motion and exposure.                                                                                                                                                         |
| Zustand for shared interaction state, native IndexedDB for local builds | The rendering study uses local React state. Revisit shared state when product modes need it. Native IndexedDB now persists named builds. Keep a versioned serialization boundary and avoid a server round trip.                                                                                                      |
| Blender 5.1.1, Python, glTF 2.0/GLB                                     | The installed Blender and its exporter can be checked headlessly. GLB delivers mesh, PBR material, hierarchy and animation in a browser-readable container. Model detail and renderer fidelity are gated separately.                                                                                                 |

Compatibility references: [Vite](https://vite.dev/guide/), [Tailwind with Vite](https://tailwindcss.com/docs/installation/using-vite), [Vitest](https://vitest.dev/guide/), [Fiber installation](https://r3f.docs.pmnd.rs/getting-started/installation), [GSAP distribution](https://gsap.com/docs/v3/Installation/).

## Boundaries as the experience grows

- **App shell and UI** own layout, focus, semantic controls and mode selection. Keep one scene mounted across modes. Emit user intentions such as a wheel selection or a camera preset through typed actions.
- **Configuration** owns immutable, serializable build values addressed by stable component and material IDs. Normalize inputs once. Send one history transaction per completed drag and invalidate redo on a new edit. Keep temporary hover, selection, camera interpolation and exploded separation outside saved configuration.
- **Scene adapter** resolves IDs against the loaded asset manifest, applies validated changes and owns frame-rate work. Read current controls by ref inside the frame loop. Keep GPU objects and per-frame transforms outside React render state. Treat the animation controller as the single writer of camera transforms while a transition runs. Release ownership to orbit on completion or interruption.
- **Persistence and sharing** encode the same versioned configuration. Validate URL inputs, clamp ranges, cap lengths and supply known defaults for retired IDs. Migrate older saves before display. Use an IndexedDB transaction for each build write, stable IDs for duplication and deterministic defaults for reset. Surface unavailable storage or quota failures without losing the current session.
- **Renderer lifecycle** assigns one owner to every independently created geometry, material, texture, render target, listener and GSAP timeline. Dispose exclusive resources on replacement or unmount. Retain shared loader results until their final consumer releases them. Abort or discard stale asset loads on rapid edits. Exercise mount/unmount twice under strict mode and repeated variants under browser memory profiling.

## Initial performance budgets

These remain design targets. The [Phase 2 measurements](RENDERING_VALIDATION.md) identify the desktop GPU and distinguish mobile emulation from a physical phone.

| Measurement                                                              | Desktop target          | Constrained mobile target |
| ------------------------------------------------------------------------ | ----------------------- | ------------------------- |
| Foundation JS + CSS, gzip (fonts separate)                               | ≤100 kB before graphics | Same                      |
| Bytes before the first interactive orbit, including vehicle and lighting | ≤12 MB transferred      | ≤6 MB transferred         |
| Visible triangles / draw calls in normal exterior orbit                  | ≤500k / 200             | ≤180k / 100               |
| Frame time during 30 s scripted warmed orbit, p95                        | ≤16.7 ms at 1440 × 900  | ≤33.3 ms at 390 × 844     |
| Initial device pixel ratio cap                                           | 1.5                     | 1                         |

Measure network transfer with cold browser cache and the shipping encoding. The [current public candidate](RELEASE_POLISH.md#performance) records separate desktop and touch-emulation results. Compact uses the lower mesh tier and allows a display ratio up to 2 in the public showroom, which is above the original constrained-device target. Count visible geometry and calls from renderer statistics. Record JS, textures and render targets separately. Load exploded internals and high-resolution closeups on demand. Start with bounded pixel ratio and environment resolution. Drop shadows, post effects and mesh/texture level under sustained frame pressure. Restore detail with hysteresis. Pause rendering for hidden tabs and render static views on demand. Keep the shell informative if WebGL initialization or context restoration fails.

## Verification

`npm run check` runs source formatting, linting, unit tests, strict TypeScript, build and desktop and mobile Chromium suites. The browser suite opens the production preview, checks the page title and accessible name, asserts the document fits its viewport, waits for fonts and compares the full page. Browser exceptions, error console entries and failed responses fail the run.

Reference images are specific to the Playwright browser revision and platform. Use macOS arm64 for the initial visual gate. On a new reference platform, run `npm run test:e2e -- --update-snapshots`, inspect the emitted desktop and mobile images, then rerun without the flag. Review every intentional pixel change before retaining the new files. A new image alone is insufficient evidence of a pass. [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots)

Unit tests cover migrations, command history, input validation and manifest resolution. Browser scenarios exercise full configuration, local persistence, portable links, image downloads and graphics recovery. Fix camera, seed, animation time, lighting and quality tier for visual tests. Human review of reflections and real-device performance remains a separate gate.

## Studio quality tiers

The standard and compact definitions select individually validated GLBs. Compact mode starts on a coarse pointer or a viewport up to 700 CSS px wide. Standard requests a 256 px environment cube, 2048 px shadow map and 512 px contact mask. Compact requests 128, 1024 and 256 px respectively. Three.js 0.187 filters both environment probes at its internal minimum of 256 px. An AgX display transform follows linear PBR lighting and outputs sRGB. A grey surround and five area-shaped reflectors generates the environment locally.

A sustained 18 measured slow frames lowers DPR by 0.25 to a floor of 0.75. Recovery takes 150 fast frames per step up to the tier ceiling. Preset changes ease around the target and relinquish camera ownership immediately on input. Reduced motion snaps to the camera or mechanical endpoint. The current studio estimates tyre contact from a below-vehicle height render and updates the directional shadow map on variant and moving-pose changes.

## Showroom ownership

The shell owns mode availability, selected environment, the presentation UI and the public loading state. The engine owns the reflection map, room geometry, light rig, camera and vehicle. A room switch replaces only the environment. Presets and manual orbit survive environment changes, and adjusting the viewport lens for presentation preserves the orbit direction. Configure, Inspect, Photography and Builds reuse this shell and scene. The neutral study keeps its original lights and camera calibration.

Revision 2 uses graded radiance panels for the baked probe, separate contact-mask channels for tyres and underbody, and room-specific exposure. The [Phase 7C evidence](LIGHTING_REVIEW.md) covers steady-state orbits and photographs. Each procedural room instances repeated flutes or contact masks where appropriate, captures its own filtered reflections once per switch and releases its meshes, materials, maps and shadow resources on removal. Scale is derived from vehicle bounds and camera distances. Overhead construction cuts away at elevated camera positions. On narrow stages, a sampled projection of the loaded vehicle limits unused horizontal space around tapered bodies. Camera calculations run on a preset or viewport change. The pavilion loads local board-cast and honed concrete maps plus a tier-specific headland panorama. The room retains decoded source images for revisits and releases GPU textures on removal. The panorama is drawn on an inward-facing sphere that follows the camera, avoiding an additional full-resolution cube target. A single persisted boolean records a completed or skipped introduction. Reduced motion goes directly to exploration. Presentation uses the native Fullscreen API where available and a viewport-filling layout otherwise.

## Configuration state and renderer bindings

The shell keeps one immutable edit history per vehicle ID, asset revision and configuration generation. Each history holds a serializable current build and up to 80 past edits. A material drag shares one gesture ID, and selecting a package submits its group choices together. A new edit clears redo. Resets and undo restore a complete logical snapshot. Switching mode, room or vehicle preserves the in-memory histories until the page reloads. The compatibility resolver can restore an envelope onto a compatible revision.

The studio derives controls and camera targets from the definition. A material edit updates the loaded PBR instances and shader uniforms in place and requests a frame. A variant edit changes node visibility inside the prepared sockets and refreshes the tyre-contact capture and shadow map. Each environment supplies its preparation function, tier resources and cleanup. [Vehicle contract](VEHICLE_CONTRACT.md) · [Environment contract](ENVIRONMENT_CONTRACT.md)

## Inspection ownership

The shell owns a transient inspection session outside each vehicle’s build history. Camera moves, isolation, annotations and the separation slider use that session. The rig inserts identity groups above declared separation nodes so parent-space offsets compose with child offsets and existing Blender animation clips. Every offset is evaluated from the requested fraction. Steering and telescoping aero interpolate toward reversible local endpoints. Leaving the mode removes the wrappers, restores original material references and visibility, and releases temporary GPU materials and flow geometry. The same canvas, vehicle and selected environment stay mounted.

A bounded seated camera fixes the eye at the prepared driver or passenger position. Pointer and keyboard look share yaw and pitch limits. Inspection picking raycasts visible meshes on a click or tap, and coalesces hover movement on animation frames. Assembly focus measures visible bounds after transforms and isolation.

## Photography and local build ownership

The showroom owns the working history for each vehicle, the selected environment and the mounted camera. The photo rail adjusts focal length, relative environment reflection strength and EV. Capture renders into the existing WebGL drawing buffer at the requested dimensions, copies the result into a temporary 2D canvas and restores the original size and pixel ratio in a finally block. Shallow focus accumulates twelve parallel, off-axis lens samples that coincide on the plane through the orbit target. The classic photography fixture applies a temporary optical shift for lead room. In the spatial showroom an explicitly focused component owns its optical shift until its editor closes. Demand rendering, reduction of motion and adaptive quality continue to govern interaction.

Builds use one IndexedDB object store keyed by UUID and one transaction per mutation. Each record contains its name and a portable snapshot. Share links encode only that snapshot in the URL fragment. Loading resolves through the vehicle and environment registries. The same configuration resolver serves restore, share and comparison. Restore is one configuration history entry. Undo affects materials and components. The camera and room belong to the showroom. Comparison substitutes a read-only preview into the existing stage. Exiting returns to the working configuration and its undo stack. [Compatibility and reproduction](BUILD_REVIEW.md)

The public lineup and development fixtures share one validation contract. The showroom selector and portable builds address vehicles by stable catalog ID. The neutral study includes fixtures. The [asset replacement review](ASSET_REPLACEMENT.md) covers two independent sports cars, the carrier, and the outdoor environment.

## Static release

A Node 26 build emits portable files in `dist/`. The showroom runs at the origin root and the neutral study has its own `study/index.html` for directory-index hosts. Vite follows the registered vehicle manifests, both geometry tiers and all component preview references when packaging models. This includes shared resources used by current fixtures. Archived revisions remain in the authoring checkout. Keep each published model revision immutable and register a new path when its bytes change.

The Vercel configuration sets long-lived caching for fingerprinted bundles and versioned model paths. HTML and notices retain the host’s defaults. The build needs the lockfile and prepared runtime assets. Browser operation needs a static HTTP origin. The local native-browser audit server and its result receiver live under `tools/qa` and are excluded from the release. See the [release verification and reproduction steps](PRODUCTION_READINESS.md).

The showroom submits the mounted renderables’ material programs before their first display draw. The default room loads its baked HDR reflection alongside the existing environment images. Other environments retain their own capture and disposal paths. The release audit records both cold-profile timings and the separate first-launch cost of the native Firefox graphics backend. [Release evidence](PRODUCTION_READINESS.md)

## Unified exhibition

The lazy application shell and the public exhibition share the loading component. The room host signals readiness on the animation frame after submitting the new car and room for drawing. The public shell uses this signal for its first interactive frame and for recovery. The classic QA fixture retains its historical intro.

The public shell keeps one canvas and one active configuration history. A contextual selection identifies logical component and customization category IDs. Visible mesh hits resolve through variant parents, inspection bindings and material slots. The projected position uses the local hit point so it follows orbit, an open door or disassembly. The overlay uses live control bounds to fit editors and labels. Occluded points dock their instruments and suppress the leader. Parts exposes the same supported categories in the DOM and returns keyboard focus to the selected row.

The tools own temporary visibility. Inspection state stays independent of the open tool, allowing Camera and Garage to read the scene without remounting it. The public camera rig bounds the lens dial by the distance available from the current pivot. A lens adjustment changes orbit distance in proportion to focal length. Returning to the fitted dial value restores the exact authored lens. Manual dolly changes orbit distance at fixed focal length. In a seated view, focal length changes only the field of view. Camera output controls stay mounted during Presentation. Version 1 snapshots optionally include an adjusted lens alongside the eye and pivot. Older snapshots retain their fitted view. The production compiler excludes the classic QA fixture. The browser gate builds a separate `dist-test/` distribution for historical regression cases and new public-route coverage.

The exhibition owns the Canvas device pixel ratio, with 2.25× standard and 2× compact ceilings and idle recovery. Registered environments can supply an optional exhibition preview, and the room context allows more anisotropic texture filtering without changing the earlier rig or materials. [Exhibition design and measurements](EXHIBITION_REDESIGN.md) · [Interaction review](USABILITY_REVIEW.md)

A spatial inspection target can bind a studio category explicitly. The renderer keeps resolving meshes and transforms through the semantic component ID. Parts and Camera discover seated poses across the same declared view lists. The isolated final audit compares feature source hashes after registering a new vehicle and room. [Registration evidence](FINAL_AUDIT.md#extensibility-trial)
