# Portfolio release polish · December 5, 2026

The local candidate is based on `c65d9d289dc088b11c26f9e3fbbdcc3e3d71e84b` on `main`. The [portfolio manifest](portfolio/current/manifest.json) identifies the precise working-tree runtime and release artifact. SR1 1.6.0 retains its Blender master, shipping geometry, configuration schema and mechanical behavior. The release has 58 files totalling 27.53 MB. All six registered GLBs match the audited release byte for byte and passed Khronos validation with zero errors or warnings.

## Visual and functional review

- **Photography.** The projection fits the assembled vehicle's authored exterior poses to the settled crop, with margin for mirrors and a centred subject. The renderer uses the same crop for the initial JPEG. Verified front, rear and profile at 1280 × 800 and 375 × 812. Preset fit is independent of the manual framing controls. [Viewfinder](portfolio/current/photography.jpg) · [Downloaded rear-quarter JPEG](portfolio/current/photo-coastal.jpg)
- **Rooms and finishes.** Architectural and Gallery revision 4 use the re-encoded stone. Coastal Overlook revision 5 has irregular masonry joints, coping, road shoulders and a drainage edge. The seeded trees have tapered trunks and finer sprays, with undergrowth at the verge. SR1 receives derivative-filtered upholstery and dash grain through its existing material slots. Both classic reference images were reviewed before updating the visual baselines. The public showroom, Coast and cockpit were checked separately through the current collection. [Showroom and cockpit captures](portfolio/README.md)
- **Startup gate.** The test now asserts that Location cannot be activated while either critical resource is held. The outer Suspense shell can temporarily omit the toolbar and the mounted showroom can disable it. Both are valid before the first vehicle-and-room frame. The test still requires the loading status, waits for GLB delivery separately from the reflection cube, then verifies that the toolbar opens after rendering.

## Performance

The opening pass uses the 4096 px and 2048 px pavilion panoramas and a shared 1280 px stone image. The parapet now uses the same stone resource as the pavilion. The ashlar image remains available to Coastal Overlook. Both pavilion probes were rebaked as linear half-float cubes. The reduction changes source image resolution and compression. The browser review compared the resulting scene and vehicle finish at both reference sizes.

The release uses the same static routes, application state and GPU ownership model. Local first-frame measurements use a clean browser context, the first on-screen vehicle render and uncompressed loopback delivery. A warm orbit uses the repository's five-second warm-up and 30-second sample. Hardware is an Apple M1 MacBook Air with 16 GB RAM on macOS 27.2.1, Node 26.13.1 and Playwright Chromium 159 with ANGLE Metal. Touch viewports are emulated on the Mac.

| Measurement                                      | Audited desktop | Candidate desktop | Audited compact | Candidate compact |
| ------------------------------------------------ | --------------: | ----------------: | --------------: | ----------------: |
| Cold transfer, uncompressed                      |        14.90 MB |          10.26 MB |         8.81 MB |           6.42 MB |
| First frame, two loopback runs                   |     2.91–3.73 s |       1.95–2.20 s |     2.01–2.09 s |       1.51–1.55 s |
| First frame, simulated 20 Mbps and 80 ms latency |          9.70 s |            5.92 s |          5.56 s |            4.16 s |

The cold transfer fell 31% on desktop and 27% on compact with uncompressed static delivery. On Vite preview, where the browser received compressed JavaScript, desktop transfer fell from 13.70 to 9.05 MB and compact from 7.61 to 5.22 MB. Both preview profiles meet their 12 MB and 6 MB targets. Plain static delivery remains 0.42 MB above the compact target. Confirm transfer with the production CDN’s actual content encodings. In the same run, the candidate's timed orbit measured 44.3 fps desktop and 57.5 fps compact, with p95 of 33.4 and 16.8 ms. The browser suite and other host work ran concurrently. A desktop repeat after Averenne's test browsers closed measured 60 fps at 16.7 ms p95. Both profiles drew zero idle frames and returned to 87 geometries, 10 textures and 62 shader programs on every one of four room cycles.

In two traced Firefox 159 fresh profiles, cumulative synchronous texture-upload wait fell from 532–752 ms to 154–173 ms after the texture changes. First frame was 2.81–2.84 s on the audit build and 2.03–3.00 s on the texture candidate. Program-info wait was still variable. A separate complete candidate Firefox journey under concurrent test load passed with a 15.11 s startup. The final preview journey started in 4.26 s. These measurements show lower transfer and upload work across engines. They leave the existing driver-side cold-start risk open. [Raw samples](reviews/release-polish.json)

## Accessibility and compatibility

The public journey passed in Playwright Chromium 159, WebKit 27.2 and Firefox 159 on macOS, including a browser JPEG download, Garage persistence and a shared configuration restore. Installed desktop Safari 27.2 also passed room switching, paint undo and redo, assembly playback, JPEG review and Garage persistence through reload. The native Safari run verified JPEG encoding and review in the browser.

The colour editor's plus glyph is now decorative SVG with the original accessible name intact. The public Chromium scan reported zero axe WCAG A/AA violations across six workspaces. Axe left background contrast for manual review because the controls sit over rendered scenes. A separate rendered sample checked text against the actual composited background at 1280 × 800 and 375 × 812. All 151 sampled text elements met the rendered contrast thresholds at the reference widths. The layout sweep found no horizontal overflow in 28 states across desktop, phone, 320 × 568 and 812 × 375 landscape. Keyboard paths, focus restoration, reduced motion, recovery, crop, local storage and legacy restore are covered by the regression suite.

## Acceptance result

Formatting, lint, strict TypeScript, the production build, 23 unit tests and Blender 5.1.1 export preflight passed. The full Chromium run passed 123 of 124 cases, including both visual baselines, the startup gate, photo preset coverage and the normal-motion drawer handoffs. The desktop legacy-link test timed out while the showroom was still loading. The test now waits for the first rendered frame before checking the restored room and both desktop and mobile reruns passed. The application under test stayed the same across that test-only correction.

All 16 portfolio media files passed the manifest check. The exact build served by the local preview matched the recorded artifact SHA-256. Both photography downloads are 3840 × 2775 JPEGs, and the final walkthrough is approximately 20 seconds. The share card is a 1200 × 630 crop of the current Architectural hero.

## Public release status

The candidate and its media are ready for local portfolio review. Public release sign-off needs physical iOS and Android sessions, OS download and memory/thermal checks, spoken screen-reader verification, and hosted HTTPS, cache and direct-entry verification. Firefox also needs a fresh installation test on another machine to resolve documented WebGL context and shader-driver startup variance. No hosting or physical handset checks were performed during this pass.
