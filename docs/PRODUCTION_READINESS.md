# Averenne production readiness

## Current portfolio decision

The [current release-polish review](RELEASE_POLISH.md) supersedes the handoff below for performance, photography and browser acceptance. The previous timings remain evidence for driver-side startup variance.

Phase 8C accepts the measured Firefox startup variation and outstanding spoken VoiceOver check as documented limitations. The candidate is ready for an authorized portfolio preview. The earlier gate decisions below preserve their original test context. [Final experience audit](FINAL_AUDIT.md#verification-and-release) · [Hosted checks](DEPLOYMENT.md)

## Historical Phase 8B.1 release decision

December 2, 2026. **Hold public deployment.** The final Firefox comparison produced first vehicle frames between 4.63 and 18.49 s across three fresh profiles. The first navigation in a fresh Firefox copy took 36.43 s. Spoken screen-reader verification, physical iOS and Android testing, and hosted HTTPS checks remain open.

### Where Firefox spends the time

The original 45.79 s observation had a resource timeline but no per-call graphics trace. We reproduced the delay on the same Apple M1 MacBook Air (7-core GPU, 16 GB, macOS 27.2.1) and separated two stalls. With the accepted build, a new Firefox 161.0.1 process took 30.83 s to draw its first vehicle frame. Creating its WebGL 2 context took **8.36 s**. Later, 36 synchronous program-info queries spent **18.82 s** waiting on the graphics stack. These calls can wait for queued shader compilation and program linking. Their durations measure elapsed time on the calling thread. Mesh timings group decompression, parsing and binding. Image-load callbacks can be delayed by the main thread. The traces do not independently resolve the GPU’s internal execution time or the new reflection file’s asynchronous inflation.

| Startup stage                                              | Accepted build, slow trace                                                                                                                        | Profiling build, slow trace                                                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Browser initialization and application mount               | DOM ready at 2.07 s                                                                                                                               | DOM ready at 1.02 s, application mounted at 1.08 s, scene canvas mounted at 2.35 s                                        |
| Renderer and driver                                        | WebGL context requested at 3.14 s, returned at 11.51 s                                                                                            | Requested at 2.40 s, returned at 13.62 s                                                                                  |
| Vehicle download and mesh decompression, parse and binding | 35 ms download, 80 ms decode/bind                                                                                                                 | 98 ms download, 162 ms decode/bind                                                                                        |
| Room and image preparation                                 | Three WebPs transferred by 3.10 s. Their load callbacks ran after the long context call. Three reflection-filter program queries occupied 0.60 s. | The prepared reflection transferred in 11 ms. Visible room WebPs arrived by 2.37 s. Their callbacks ran at 13.66 s.       |
| GPU uploads and program readiness                          | Texture upload calls took 93 ms. Program-info waits totaled 18.82 s, longest 2.59 s.                                                              | Texture upload calls took 241 ms. Program-info waits totaled 18.92 s, including one 18.27 s wait after shader submission. |
| First main-camera vehicle frame                            | **30.83 s**                                                                                                                                       | **33.50 s**                                                                                                               |

In an independent new Firefox installation, a blank HTML canvas with the same WebGL attributes spent **11.26 s in context creation** and reached its first display opportunity at 11.70 s. That page loaded no Averenne code, meshes, environment or shaders before the measurement. Afterward, decoding the three room images from downloaded blobs took 125, 12 and 13 ms individually. Firefox reported ANGLE/Metal on Apple M1 and did not expose parallel shader compilation. Context creation alone exceeded the five-second budget on this configuration. The trace cannot assign responsibility within Firefox, ANGLE and the OS driver, or determine the exact split of the historical 45.79 s run. [Raw startup traces, transfers and calls](reviews/readiness/startup_8b1.json)

### Before and after

Times below run from document navigation to the first main-camera vehicle draw on the default framebuffer. This is a display opportunity rather than a measurement of physical display latency. All samples used a foreground browser and a loopback static server. Firefox and Chromium ran with a fresh profile per case. Safari used a fresh HTTP origin per case in the installed browser. These Chromium and Safari samples showed no startup regression. OS graphics caches, system load and swap were uncontrolled. Timing-only runs leave WebGL methods untouched. The explicitly labelled slow traces instrument WebGL calls.

| Foreground desktop test                                                                | Accepted Phase 8B          | Profiling build                                              |
| -------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------ |
| Firefox, interleaved visits with a previously launched binary                          | 3.54, 2.95, 4.17 s         | 3.16, 3.71, 3.32, 4.20 s                                     |
| Firefox, freshly copied binary, first traced visit                                     | 30.83 s                    | 33.18 s, followed by fresh-profile visits of 7.54 and 6.18 s |
| Firefox installed in the user Applications folder and opened via macOS Launch Services | No equivalent baseline run | 33.50 s, followed by fresh-profile visits of 7.03 and 7.34 s |
| Chromium 159, three independent visits                                                 | 1.88, 1.82, 1.57 s         | 1.83, 1.22, 1.53 s                                           |
| Safari 27.2, three independent origins                                                 | 2.98, 2.09, 2.06 s         | 1.31, 1.32, 1.55 s                                           |

The optimization batches visible material programs before the first draw. Architectural also loads a reproducibly prefiltered half-float reflection cube for the selected quality tier. Other rooms retain their own reflection setup. In the matched instrumented Firefox pair, resident shader programs fell from 30 to 23, program-info queries from 36 to 24 and cumulative program-info wait from 1.81 to 1.06 s. The first frame moved from 4.58 to 4.44 s. These changes removed work from the application. The cold graphics delay remains reproducible. We kept the accepted shading, lighting, resolution and introduction timing. Four matched front/rear views had zero RGB differences at desktop and phone reference sizes. A failed image or corrupt cube can be retried from the keyboard. A full-suite rerun caught an intermittent flash of the application loading screen when first selecting a room without a reflection file. Those rooms now bypass the reflection loader. The switching regression watches for the loading screen and checks that the camera and resources survive. [Desktop lighting comparison, before at left](reviews/readiness/lighting_8b1.jpg) · [Environment authoring and regeneration](ENVIRONMENT_CONTRACT.md)

### Final artifact confirmation

The first investigation above used the profiling build. After finalizing resource validation and regenerating both reflection files, we repeated the interleaved comparisons against the accepted build. Every Firefox and Chromium navigation used a fresh process and profile. Each Safari run used a new local origin. All six navigations per engine were run serially.

| Engine          | Accepted build        | Final artifact       |
| --------------- | --------------------- | -------------------- |
| Firefox 161.0.1 | 11.36, 21.41, 16.42 s | 18.49, 10.41, 4.63 s |
| Chromium 159    | 3.25, 2.90, 2.00 s    | 1.60, 1.28, 1.46 s   |
| Safari 27.2     | 2.82, 2.06, 2.38 s    | 1.59, 1.41, 1.45 s   |

A separate first launch of the final artifact in a fresh signed Firefox copy took **36.43 s**. WebGL context creation took 11.60 s and the program-info calls waited 21.09 s. In an independent blank-canvas run, selecting the browser’s default GPU power preference took 0.66 s for context creation. In full-app first launches using separate signed copies, the default preference took 30.47 and 5.32 s. The interleaved high-performance control took 5.02 s. The default preference also reproduced a 10.52 s WebGL context wait, so the release retains the existing setting. [Per-run engine and resource traces](reviews/readiness/startup_8b1.json)

### Accessibility and physical devices

**Manual native Safari inspection.** With VoiceOver running, the native accessibility tree exposed all five modes. Selecting Atlantic Blue changed its pressed state. In Inspect, assembly separation exposed 0% and 50%. Photography exposed a millimetre value for focal length, EV for exposure and a multiplier for reflection intensity. Saving a disposable build exposed its selected row and the status “Build saved.” In a separate manual keyboard check, Escape exited presentation, and pressing Space immediately reopened it. This verified return focus to Present in installed Safari. The system audio and VoiceOver caption text were unavailable to the test session. No spoken phrases were captured. Speech order, repeat announcements and live-region delivery still require a listener.

The assembly slider now exposes percentages and material sliders expose the displayed precision. Readout text duplicates the native range value visually and is hidden from assistive technology. Shared-build success and error feedback uses a persistently mounted polite status region. Browser keyboard tests cover focus restoration on sheet dismissal and graphics recovery. These checks establish accessibility semantics and observable focus behavior.

For spoken sign-off, use Safari with VoiceOver on a Mac with audible output. Navigate all five modes by keyboard. Confirm the current mode and the selected paint, cycle Undo/Redo, adjust one material slider and the assembly slider, then read focal length and EV. Save and duplicate a disposable build. Load one valid and one invalid share link. Verify each status is spoken once, navigation remains usable, and closing Views, a mobile sheet or presentation returns focus to its trigger. Record the browser and VoiceOver versions, actual words, duplicates, missing messages and focus destination. Repeat direct-3D alternatives with the component controls.

**Physical phones are pending.** The checklist includes LAN setup, orientation, touch, thermal behavior, background recovery, persistence across restarts, sharing, screen readers and actual JPEG download destinations. Testing an insecure HTTP origin during this audit exposed a build-save failure on phone-style LAN URLs. The app now falls back to cryptographic random bytes when the secure-context UUID helper is unavailable. A desktop browser on genuine insecure HTTP verified save, duplicate, selectable share link, reload persistence and link restoration. [Physical iOS and Android checklist](PHYSICAL_DEVICE_CHECKLIST.md)

### Verification and hosted follow-up

The final `npm run check` passed formatting, lint, strict TypeScript, 18 unit tests, the production build and 54 browser tests (27 desktop, 27 mobile). Both visual reference tests passed with the accepted images. An earlier run exposed a camera-stop assertion comparing positions to the last bit. Repeated spherical conversion differed by under 2 × 10⁻¹⁵ m. The corrected test checks to ten decimal places, including after presentation changes.

Installed Firefox and Safari each passed the five native workflows. Their QA harnesses decoded 3840 × 2903 and 3840 × 1953 JPEGs respectively before handoff to the OS. Thirty Chromium layout checks covered all five modes at six dimensions from 320 × 680 to 1440 × 900. [Final suite, browser journeys, physical-device status and artifact hashes](reviews/readiness/verification_8b1.json)

Chromium and Playwright WebKit both passed the five-mode release journey, including assembly playback and isolation, saved build and share restoration, responsive keyboard focus, and 3840 px JPEG decoding. Six Chromium axe scans across the five modes and narrow Configure reported zero violations. Axe left some editor labels and Undo contrast for manual review. Their styling matches the Phase 8B contrast measurements below. The native accessibility walkthrough above and the automated scans measure different aspects of accessibility.

| Chromium orbit on the Mac | Cold transfer | Reload transfer | Frames/s | 95th percentile frame time | Triangles / draws |
| ------------------------- | ------------: | --------------: | -------: | -------------------------: | ----------------: |
| Desktop, standard         |       8.77 MB |           300 B |     60.0 |                    16.7 ms |      413,322 / 96 |
| Tablet, compact emulation |       5.98 MB |           300 B |     60.0 |                    16.7 ms |      174,822 / 96 |
| Phone, compact emulation  |       5.98 MB |           300 B |     60.0 |                    16.7 ms |      174,822 / 96 |

The selected reflection adds roughly 1.54 MB to a cold transfer and retains about 4.19 MB of decoded pixels for that tier in the loader cache. The compact route used 5,978,226 bytes, leaving 21,774 bytes below its decimal 6 MB target on the local server. Each tier drew zero additional frames during its settled interval. Eight cycles of vehicle and environment switching stabilized at 35 geometries, seven textures and 15 programs on both tested tiers. Under main-thread stress, desktop DPR fell from 1 to 0.75 and recovered to 1. [Orbit, transfer and switching evidence](reviews/readiness/performance_8b1.json)

A 301-second Chromium session completed 260 room and mode cycles with 44 JPEG exports and 0 page exceptions. Every stock-showroom sample had 85 geometries, 9 textures and 23 programs. Live JavaScript heap after explicit collection rose from 12.19 MB to 16.58 MB. [Session samples and exports](reviews/readiness/session_8b1.json)

The normal local server returned all 44 emitted files byte for byte (14,412,237 bytes), both entry points and 404s for the QA routes and retired SR1 mesh. A clean build with an independent offline lockfile install reproduced all 44 files. Re-running the authoring command on this Mac also reproduced both reflection files byte for byte. The npm advisory check returned zero known vulnerabilities.

Before promotion, verify the hosted HTTPS origin serves both entry points, the active versioned models and hashed reflection files, and returns an error for missing assets. Check actual response headers for HTML revalidation, immutable model and fingerprinted-asset caching, transfer compression and correct content types. Open a public share link from another device with empty storage, verify the restored vehicle, room and configuration, and check invalid-link feedback. Test native HTTPS clipboard and both phone download destinations. No hosted candidate was deployed for this review.

To repeat startup measurements, build the release and run `python3 tools/qa/native_server.py --port 4369`. Open `http://127.0.0.1:4369/?measure&startup=run1` in a foreground fresh profile. Give each run a distinct client name. Add `&trace` for per-stage and per-call attribution. Open `/__qa/context.html?client=blank1` on that origin in an independent fresh process to measure a bare context. Add `&power=default` to compare the browser’s default GPU preference with the showroom’s request. Optional repeated `image` parameters take filenames from the release assets directory and decode those images after the control frame. For a confirmatory run, record machine, browser installation path, engine, viewport, load and driver information. Compare both first-installed and previously launched binary conditions on another physical Mac or PC before reconsidering the Firefox gate.

On macOS with Firefox installed, the following opens a separate process and an empty profile. Quit that test instance before the next trial. For a second trial, create another profile directory and change the client name. Starting with an empty profile leaves OS and driver caches intact.

```sh
test_profile=$(mktemp -d)
open -na Firefox --args -no-remote -profile "$test_profile" 'http://127.0.0.1:4369/?measure&startup=ff_run1'
```

## Phase 8B audit record

December 2, 2026. The candidate builds and runs as a static site. The local functional gate passed. Public release sign-off is on hold for inconsistent Firefox startup, physical mobile testing and a spoken screen-reader pass. The review used the accepted Phase 8A interface, SR1 1.4.0 and the existing asset registries.

### Findings and corrections

| Finding                                                                                                                                                                                   | Correction and verification                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The default production copy shipped retired SR1 meshes and previews.                                                                                                                      | The build now follows the active vehicle manifests. The model payload fell from 37,246,073 to 9,004,857 bytes, a 76% reduction. Older carrier geometry and previews still referenced by the registry ship. Migration tests exercised a retired Rill build and share link.                                                                                  |
| A failed lazy application module left no way to recover in the document. A directory-index host also lacked a direct study entry.                                                         | Added a keyboard-operable reload action, JavaScript-disabled guidance, and a static study entry. Tests interrupted module loading, restored the connection and entered the showroom with Enter. Both static entry points worked.                                                                                                                           |
| A manually chosen vehicle could retain a pending shared build.                                                                                                                            | Explicit vehicle selection cancels the pending restore. Malformed or incompatible links provide feedback. The regression suite holds the Rill geometry request, lets the visitor select the SR1, then returns to the Rill and checks that the old link cannot reinstall its foil or room. It also covers following another link during a slow replacement. |
| Reset photograph left the previous export size and status in the panel. Large temporary image canvases relied on garbage collection.                                                      | Reset restores the 3840 px default and clears feedback. The encoder releases its backing store after both success and failure. Tests cover the live drawing buffer, focus plane, dimensions and resource counts.                                                                                                                                           |
| The Views button announced a different name from its label. The scene lacked a control role matching its keyboard instructions. Editor button borders measured 2.66:1 against their fill. | Views exposes its visible name. The viewport exposes an accessible group with orbit or seated-look keys, photography ranges include units, and active editor borders now measure 3.77:1. Graphics failure offers recovery guidance and returns keyboard focus to the canvas when its orbit controls attach after retry.                                    |

### Functional and browser coverage

The complete project gate passed formatting, lint, 18 unit tests, strict TypeScript, a production build and 52 Chromium browser tests split evenly between desktop and mobile layouts. Both existing showroom image comparisons passed. During the audit, one test sampled the capability fixture before its first frame and another treated a floating-point difference below 10⁻¹⁵ m as camera movement. They now wait for the rendered vehicle and compare interrupted camera coordinates to ten decimal places. The tests operate the rendered car, inspect material and transform bindings, decode image downloads and read persisted records. [Final gate and scenario list](reviews/readiness/quality.json)

| Area                     | Work exercised                                                                                                                                                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Showroom and replacement | Arrival and skip, presentation and Escape, manual interruption of preset moves, room changes, coarse-pointer tiers, late downloads, model replacement, missing bindings and graphics-context loss/retry.                                                  |
| Configure                | Every advertised swatch, finish, component and package on SR1, continuous slider history, undo/redo, category and full resets, camera handoff, switching modes and per-vehicle state. The carrier’s limited capabilities stayed usable.                   |
| Inspect                  | Direct selection and its panel alternative, doors and lighting, cockpit views, technical layers, reversible assembly playback, interrupted separation, isolation, fitted components and restoration without positional drift.                             |
| Photography              | Presets and manual framing, exposure, focal length, deep and shallow capture, 3840 and 2048 px exports, reset, return to inspection and simulated encoding failure.                                                                                       |
| Builds                   | Save, reload, duplicate, rename, delete, switch A/B, exit comparison, thumbnails, clipboard contents in Chromium, restore into history and round-trip sharing. Tests exercised quota failure, invalid or unavailable data and older compatible revisions. |

| Browser and device                                   | Evidence and scope                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Chromium 159.0.8154.6, physical Apple M1 MacBook Air | Full project suite, six automated accessibility scans, decoded browser downloads and instrumented WebGL benchmarks. Phone and tablet dimensions and touch inputs in this browser are emulated on the Mac GPU. [Chromium journey](reviews/readiness/chromium.json)                                                                                                                                                                                            |
| Safari 27.2, physical Mac                            | Ran the release inside installed Safari, edited paint, reversed history, operated assemblies, saved and duplicated a build, reloaded IndexedDB, restored a share and encoded/decoded a 3840 × 1953 JPEG. Manually inspected the native accessibility tree and downloaded a separate 3840 × 3068 JPEG from the public showroom. [Actual Safari download](reviews/readiness/safari_photograph.jpg). [Safari journey](reviews/readiness/native_safari_mac.json) |
| Firefox 161.0.1, physical Mac                        | Ran the signed Mozilla browser. Verified WebGL, configuration history, assemblies, local persistence and restoration. A manual Export JPEG produced a 3840 × 2523 file in Downloads. [Native journey](reviews/readiness/native_firefox_mac.json) · [Actual downloaded JPEG](reviews/readiness/firefox_photograph.jpg)                                                                                                                                        |
| Safari 18.2, simulated iPhone 12                     | The compact-tier journey exercised the same five workflows and decoded a 3840 × 2688 JPEG. This used the iOS simulator, with the host providing hardware resources. [iOS result](reviews/readiness/native_safari_iphone.json)                                                                                                                                                                                                                                |
| Playwright WebKit 27.2 on Mac                        | Six workflow groups, including an actual download event and decoded 3840 × 3612 JPEG, A/B comparison, invalid-link recovery, Rill and Cape Road. [WebKit journey](reviews/readiness/webkit.json)                                                                                                                                                                                                                                                             |

The shared native harness inspects the generated JPEG before the browser download UI. Separate manual downloads in desktop Safari and Firefox reached the macOS Downloads folder. The full Chromium regression suite ran only in Chromium. Safari, Firefox and WebKit each ran the separately described journeys. No physical phone or tablet was connected.

### Accessibility and layouts

The audit used axe-core 4.14.1 with WCAG A and AA tags through 2.2. Showroom, Configure, Inspect, Photography, Builds and narrow Configure returned zero automated violations. Axe flagged some Undo and scrolled paint/finish names for manual contrast review. Each swatch has a name, and installed options expose selected state. Browser inspection and computed colour comparisons supplemented the automated checks. Active Undo text measured 13.04:1 against its button and section legends measured 7.01:1 against the editor paper. A keyboard-selected WebKit category initially had no focus outline. Applying the ring to the focused label fixed it. Chromium and WebKit both measured the selected control’s outline as two solid pixels after arrow-key navigation. [Before the focus correction](reviews/readiness/focus_before.json). [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Rule results and flagged elements](reviews/readiness/chromium.json)

| Colour pair                                           |        Contrast |
| ----------------------------------------------------- | --------------: |
| Editor ink against paper                              |         12.27:1 |
| Muted showroom text against forest                    |          8.29:1 |
| Panel focus ring against paper                        |          6.40:1 |
| Rail focus ring against forest                        |         11.36:1 |
| Active editor control border against its fill / panel | 3.77:1 / 3.55:1 |

Safari’s native accessibility tree identified the page heading, application modes, labelled scene, configuration categories, custom colour well, selected finish and disabled history controls. Firefox exposed the focal-length, exposure and reflected-light sliders with their units. Keyboard tests covered orbit, zoom, radio arrows, disclosure and presentation Escape, return focus and retry. The component list provides a keyboard alternative to picking a 3D mesh. Reduced motion and the skippable arrival were exercised. Actual spoken reading order, touch exploration and system download announcements remain manual checks.

Across 30 mode-and-size combinations, the document and measured panel regions stayed within their viewport. At 640 × 400 the open editor retained a 384 × 283 vehicle view. The studio uses 44 CSS px primary controls, and the browser tests checked the camera and environment targets at the narrow reference width. [Layout results](reviews/readiness/layout.json) · [Short landscape](reviews/readiness/short_landscape.jpg) · [Chromium phone](reviews/readiness/chromium_phone.jpg) · [WebKit phone](reviews/readiness/webkit_phone.jpg)

### Performance and resources

The benchmark used Chromium 159 on the Apple M1 MacBook Air, a fresh browser context per size, five seconds of warm-up and 30 seconds of active orbit. Cold transfer counts come from the public route on an uncompressed local static server. The 8A baseline was 60 fps and 16.7 ms at p95 at all three sizes.

| Viewport and tier                    | Cold transfer | Warm reload transfer |   FPS |     p95 | Peak triangles / draws |
| ------------------------------------ | ------------: | -------------------: | ----: | ------: | ---------------------: |
| 1440 × 900 desktop, standard         |       7.23 MB |                300 B | 59.57 | 16.8 ms |           413,322 / 96 |
| 820 × 1180 tablet, compact emulation |       4.43 MB |                300 B | 59.97 | 16.7 ms |           174,822 / 96 |
| 390 × 844 phone, compact emulation   |       4.43 MB |                300 B | 59.74 | 16.8 ms |           174,822 / 96 |

Desktop exceeded the literal p95 target by 0.1 ms. The compact results met the 33.3 ms target. Triangle counts and draw counts matched 8A. All three viewports drew zero further frames over a settled 1.8-second observation. In the constrained-main-thread test, DPR decreased from 1 to 0.75, then recovered to its starting value. Eight Gallery/carrier to Cape Road/Rill cycles on each tier settled at 35 geometries, seven textures and 16 programs. The extra shader program appeared on the second cycle and remained constant. These are short-session measurements. Physical thermal throttling and multi-hour memory growth remain unmeasured. [Orbit, transfer, idle and resource readings](reviews/readiness/performance.json)

The instrumented browser journeys recorded the first vehicle frame at 3.35 seconds in Chromium, 4.51 seconds in WebKit, 2.47 seconds in desktop Safari and 5.85 seconds in simulated iOS Safari. These are individual loopback observations with different caches and scheduling, which limits comparison between engines.

In the successful Firefox run from the signed disk image, the first frame arrived after 66.91 seconds. Another new session exceeded the 90-second observation bound. A repeat with a visible document took 51.56 seconds initially and 75.34 seconds on reload. On that reload the last resource completed at 69.28 seconds, the GLB transferred in 98 ms and decoding took 91 ms. A separate run from a verified on-disk Firefox copy reached the first frame at 45.79 seconds with its last resource at 2.39 seconds. Its warm reload reached the first frame in 2.40 seconds. Both runs completed all five workflows. These results narrow the fresh-profile delay to the period after resource delivery in the on-disk run. The accepted 8A release, tested from another fresh profile in the same on-disk browser on this Mac, took 48.27 seconds initially and 2.91 seconds on reload. The delay predates this phase. OS shader caches and host scheduling were uncontrolled. The measurements do not identify a single cause. [Accepted 8A Firefox control](reviews/readiness/native_firefox_accepted.json). [On-disk Firefox timings](reviews/readiness/native_firefox_disk.json). [Firefox timings](reviews/readiness/native_firefox_timing.json) · [Timed-out run](reviews/readiness/native_firefox_timeout.json)

The release shell emitted 72.7 kB gzip of JS and CSS. The shared scene-engine chunk was 312.2 kB gzip and still triggers Vite’s minified chunk-size advisory. The public route requested only the active SR1 definition and geometry among the model files. Registry metadata and the procedural environment code stay available to open existing development-asset links. The final focus and retry corrections affect keyboard interaction and leave the measured scene geometry and rendering settings intact.

A 302-second single-tab session completed 118 room, configuration and inspection cycles and 20 alternating deep and shallow JPEG downloads, with zero page exceptions. Every sampled return to the stock showroom held 85 geometries, nine textures and 32 programs. Live JavaScript heap after explicit collection rose from 12.31 MB on cycle one to 16.10 MB on cycle 118. It changed by about 5.4 kB between cycles 114 and 118. These observations support stable renderer allocations over this session and leave long-duration heap behavior open. [Sustained session samples](reviews/readiness/session.json)

The geometry byte estimate covers decoded vertex and index backing buffers. WebGL object counters and process memory have different meanings. The browser does not expose exact driver residency. A 3840 × 3610 RGBA export canvas alone requires about 52.9 MiB while encoding, with additional live WebGL attachments and encoder memory. Chromium and WebKit retained 88 renderer geometries and six textures across their recorded stills. Unit tests verified that the temporary image canvas ends at zero width and height after successful and failed encoding.

### Release artifact, dependencies and data handling

A plain Python HTTP server served every one of the 42 emitted files. All 11,327,867 bytes matched the files on disk. Direct navigation to the study returned HTTP 200. Requests for an archived SR1 mesh, the QA page and the TypeScript entry returned 404. Prepared model files are present in ordinary Git storage. Native Blender source and original HDR inputs can remain in LFS during a frontend-only build. Release checks found no local account paths, loopback ports or private-key markers in the artifact. [Artifact measurements](reviews/readiness/artifact.json)

The production app reads versioned build state from the URL fragment, validates it through the snapshot schema and then resolves the active vehicle’s allowed values. It bounds the link size before decoding. IndexedDB records validate names, identifiers, configuration envelopes and optional thumbnails. Local storage and encoding failures leave sharing and the live scene usable. The render loop, geometry mutations and per-frame state remain outside React component state. The sole added dependency, axe-core, is development-only. The lockfile advisory check reported zero known vulnerabilities across 245 dependencies. [npm audit result](reviews/readiness/dependency_audit.json)

A clean temporary directory with a fresh lockfile install, frontend source, prepared assets and build configuration reproduced all 42 output files byte for byte. The release TypeScript project excludes test inputs. The quality gate separately typechecks the application and tests, including historical build fixtures.

The artifact includes project asset credits, the CC0 image attributions, the Instrument Serif SIL license and bundled dependency notices. Vercel configuration selects Vite, Node 26 via the package engine, and the static output directory. It requests immutable caching for fingerprinted bundles and versioned model files. The published Vercel schema returned zero instance-validation errors for the project settings. A separate check of the upstream schema itself reported an error in its experimental Functions trigger definition. This site uses static routing and headers. Local conditional requests and cache reuse were exercised. Edge compression, HTTPS response headers, regional cold delivery and rollback still require a hosted preview with release approval. [Asset register](../assets/REGISTER.md) · [Distributed credits](../public/licenses/showroom.txt) · [Poly Haven license](https://polyhaven.com/license) · [Vercel configuration](https://vercel.com/docs/project-configuration/vercel-json) · [Node 26 build support](https://vercel.com/changelog/node-js-26-lts-is-now-generally-available-on-vercel)

### Reproduce

From the repository root, use the pinned Node 26 toolchain and the lockfile. Serve at the origin root. IndexedDB builds belong to their original browser and origin, including the port.

```sh
npm ci
npx playwright install chromium webkit
TEST_PORT=4398 npm run check
python3 -m http.server 4368 --bind 127.0.0.1 --directory dist
```

In a separate terminal, run each browser and benchmark separately for comparable timings.

```sh
ENGINE=chromium node tools/qa/browser-review.mjs
ENGINE=webkit node tools/qa/browser-review.mjs
node tools/qa/performance.mjs
node tools/qa/session-review.mjs
LAYOUT=1 STUDY_URL=http://127.0.0.1:4368 REVIEW_DIR=docs/reviews/readiness node tools/vehicles/interface-review.mjs
python3 tools/qa/native_server.py --port 4369
```

The native runner serves the built files at a separate local origin. Open `http://127.0.0.1:4369/__qa/native.html?client=safari_mac` in the browser under review. Use a separate client name and browser profile per platform. The runner writes a JSON result in `docs/reviews/readiness/` and uses the QA origin’s own build library.

### Original Phase 8B release decision

The release candidate is suitable for local acceptance. Firefox startup remains a public-release risk. Repeat a foreground cold and warm load in a normally installed retail Firefox profile on another Mac or PC. Before public release, run a sustained orbit, repeated room switches, background/foreground restoration and a full-resolution save on physical iOS and Android hardware. Check real Safari and Android download destinations, available memory and device temperature. Complete a spoken VoiceOver and desktop screen-reader pass through the editor, history, confirmation controls and recovery messages. Check hosted caching and direct entry points against the reviewed artifact when a preview is authorized.
