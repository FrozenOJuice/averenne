# Architecture

## Current application

Vite serves a single HTML entry. `src/main.tsx` mounts React in strict mode, `src/App.tsx` renders the semantic identity sheet and `src/styles.css` owns the design tokens. Tailwind scans application source. Fontsource packages the display typeface locally. Vite emits a static `dist/` for eventual Vercel hosting. A clean checkout runs without a backend, credentials, external font request or graphics context.

The repository started with a README. The root npm package is sufficient for one browser application. `tests/browser/` holds end-to-end checks and reviewed screenshots, `tools/blender/` holds authoring scripts, `assets/` records inputs and `public/` holds files shipped verbatim. Add feature directories with their first implementation.

## Stack decisions

The lockfile records the tested tree. Before changing versions, inspect engines and peers with `npm view`, resolve with strict peer checking and repeat the release checks.

| Decision                                                                | Rationale and validation point                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node 26, React/DOM 19, TypeScript 7, Vite 8                             | Match the local Node runtime and React renderer generation. TypeScript checks source, config and tests. Vite handles fast iteration and static delivery.                                                                                                                                       |
| Tailwind 4 via its Vite plugin                                          | One CSS token source serves utilities and authored styles. The plugin declares Vite 8 support.                                                                                                                                                                                                 |
| Biome 2, Vitest 5, Playwright                                           | One formatter/linter, a small Node-based test runner compatible with Vite 8, and real browser verification of the built artifact. Keep visual references with the tests.                                                                                                                       |
| Three.js, React Three Fiber and selected Drei helpers in Phase 2        | Fiber 9 pairs with React 19. At foundation setup Fiber 9.8.2 and Drei 10.7.9 peers overlapped with Three 0.187.0. Recheck before installation. Isolate engine cost in the scene entry. Start with standard physical materials. Introduce a custom shader only for a visible, measured benefit. |
| GSAP for authored camera timelines in Phase 4                           | Timeline interruption, coordinated mechanical cues and disposal justify it once the introduction exists. The public package is available under the GSAP standard no-charge license. Verify terms for shipped uses.                                                                             |
| Zustand for shared interaction state, native IndexedDB for local builds | Introduce the store when camera and UI first coordinate. Introduce storage when users save builds. Keep a versioned serialization boundary and avoid a server round trip.                                                                                                                      |
| Blender 5.1.1, Python, glTF 2.0/GLB                                     | The installed Blender and its exporter can be checked headlessly. GLB delivers mesh, PBR material, hierarchy and animation in a browser-readable container. Model detail and renderer fidelity are gated separately.                                                                           |

Compatibility references: [Vite](https://vite.dev/guide/), [Tailwind with Vite](https://tailwindcss.com/docs/installation/using-vite), [Vitest](https://vitest.dev/guide/), [Fiber installation](https://r3f.docs.pmnd.rs/getting-started/installation), [GSAP distribution](https://gsap.com/docs/v3/Installation/).

## Boundaries as the experience grows

- **App shell and UI** own layout, focus, semantic controls and mode selection. Keep one scene mounted across modes. Emit user intentions such as a wheel selection or a camera preset through typed actions.
- **Configuration** owns immutable, serializable build values addressed by stable component and material IDs. Normalize inputs once. Send one history transaction per completed drag and invalidate redo on a new edit. Keep temporary hover, selection, camera interpolation and exploded separation outside saved configuration.
- **Scene adapter** resolves IDs against the loaded asset manifest, applies validated changes and owns frame-rate work. Read current controls by ref inside the frame loop. Keep GPU objects and per-frame transforms outside React render state. Treat the animation controller as the single writer of camera transforms while a transition runs. Release ownership to orbit on completion or interruption.
- **Persistence and sharing** encode the same versioned configuration. Validate URL inputs, clamp ranges, cap lengths and supply known defaults for retired IDs. Migrate older saves before display. Use an IndexedDB transaction for each build write, stable IDs for duplication and deterministic defaults for reset. Surface unavailable storage or quota failures without losing the current session.
- **Renderer lifecycle** assigns one owner to every independently created geometry, material, texture, render target, listener and GSAP timeline. Dispose exclusive resources on replacement or unmount. Retain shared loader results until their final consumer releases them. Abort or discard stale asset loads on rapid edits. Exercise mount/unmount twice under strict mode and repeated variants under browser memory profiling.

## Initial performance budgets

These are design targets. Phase 2 establishes named desktop and mobile reference devices and records browser, GPU, viewport, pixel ratio, asset revision and quality tier beside every measurement.

| Measurement                                                              | Desktop target          | Constrained mobile target |
| ------------------------------------------------------------------------ | ----------------------- | ------------------------- |
| Foundation JS + CSS, gzip (fonts separate)                               | ≤100 kB before graphics | Same                      |
| Bytes before the first interactive orbit, including vehicle and lighting | ≤12 MB transferred      | ≤6 MB transferred         |
| Visible triangles / draw calls in normal exterior orbit                  | ≤500k / 200             | ≤180k / 100               |
| Frame time during 30 s scripted warmed orbit, p95                        | ≤16.7 ms at 1440 × 900  | ≤33.3 ms at 390 × 844     |
| Initial device pixel ratio cap                                           | 1.5                     | 1                         |

Measure network transfer with cold browser cache and the shipping encoding. Count visible geometry and calls from renderer statistics. Record JS, textures and render targets separately. Load exploded internals and high-resolution closeups on demand. Start with bounded pixel ratio and environment resolution. Drop shadows, post effects and mesh/texture level under sustained frame pressure. Restore detail with hysteresis. Pause rendering for hidden tabs and render static views on demand. Keep the shell informative if WebGL initialization or context restoration fails.

## Verification

`npm run check` runs source formatting, linting, unit tests, strict TypeScript, build and two Chromium browser checks. The browser suite opens the production preview, checks the page title and accessible name, asserts the document fits its viewport, waits for fonts and compares the full page. Browser exceptions, error console entries and failed responses fail the run.

Reference images are specific to the Playwright browser revision and platform. Use macOS arm64 for the initial visual gate. On a new reference platform, run `npm run test:e2e -- --update-snapshots`, inspect the emitted desktop and mobile images, then rerun without the flag. Review every intentional pixel change before retaining the new files. A new image alone is insufficient evidence of a pass. [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots)

For later phases add pure tests for migrations, command history, input validation and manifest resolution. Browser scenarios should cover a complete configuration, a saved-build round trip and graphics fallback as these flows ship. Fix camera, seed, animation time, lighting and quality tier for visual tests. Human review of reflections and real-device performance remains a separate gate.
