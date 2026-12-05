# Roadmap and acceptance gates

Phase 7D is accepted. Its [asset replacement review](ASSET_REPLACEMENT.md) covers the Rill, carrier, Cape Road and saved-build compatibility. The [Phase 8A interface review](INTERFACE_REVIEW.md) is ready for visual sign-off. Each phase ends with a review on a specific revision. Save the evidence with its toolchain, dimensions and test environment. A later phase that depends on a failed gate stays pending while the responsible phase is revised.

## Phase 0 — Project foundation

**Inputs.** Local clone, project brief, connected Blender installation.  
**Deliver.** Seven project guides plus the README, strict application scaffold, dependency lock, design tokens, source/binary policy, headless preflight and automated checks.  
**Technical gate.** A clean npm install reproduces a passing format, lint, type, unit, build and production-browser run. Blender accepts the pinned GLB settings.  
**Visual gate.** Review the branded foundation at desktop and phone sizes. Confirm readable identity, correct fonts, hierarchy and fit. No vehicle asset is required.

**Handoff evidence (2026-12-01).** Node 26.13.1 on macOS arm64 reproduced the locked install. Formatting, lint, strict types, one Vitest test and the release build passed. The built shell used 70.96 kB of gzipped JS and CSS combined, excluding fonts. Both Chromium screenshot comparisons passed at 1280 × 800 and 375 × 812 under reduced motion. Blender 5.1.1 passed the headless GLB settings preflight. The first actual vehicle export and real-device graphics measurements belong to Phases 1–2.

## Phase 1 — Vehicle prototype

**Depends on** Phase 0.  
**Deliver.** Scripted original blockout at real scale, proportion sheet, baseline wheel package, canopy, primary shoulder and intake volumes, separated body/glass/wheel roles, one hinge and one swap socket. Produce neutral clay and racing-green studies from fixed cameras.  
**Technical gate.** Two clean builds match in inventory and dimensions. Demonstrate the hinge arc, wheel alignment, stable IDs and scale. Record source version and deviations from the proposed package.  
**Visual gate A.** Review front, true side, rear and both three-quarter views, including a thumbnail silhouette and one moving highlight. Require a convincing mid-engine stance, coherent glass-to-body ratio, continuous intentional highlights and an original visual signature. Record pass or specific revisions with the images. Rework massing before adding surface detail.

**Handoff evidence (2026-12-01).** The [native prototype review](PROTOTYPE_VALIDATION.md) records the Phase 1 visual assessment, full turn of fixed views, moving reflection, hinge study and clean-build comparison. The delivered candidate measures 4.626 × 2.019 × 1.160 m excluding mirrors. Gate A was provisionally accepted for application development. The next section records Gate B. Production refinement is scheduled for Phase 7.

## Phase 2 — Rendering foundation and vehicle asset contract

**Deliver.** A typed versioned definition, validated GLBs, shared vehicle engine, neutral studio, matched-camera evidence and desktop/mobile measurements. Exercise controls, missing capabilities, aborted loads, replacement and recovery on a second architecture fixture.

**Handoff.** The [rendering validation report](RENDERING_VALIDATION.md) records the visual comparison, deployment-independent benchmark, remaining physical-device check and Phase 3 readiness. The [vehicle contract](VEHICLE_CONTRACT.md) defines asset replacement.

## Phase 3 — Showroom

**Depends on** provisional prototype, validated asset contract, lighting studies and persistent renderer.

**Deliver.** Brief skippable intro, free orbit, camera presets, interruptible transitions, presentation mode and Architectural, Gallery and Blackbox environments.  
**Technical gate.** Test skip during load and mid-intro, repeated preset interruption, touch, keyboard, reduced motion and context recovery. Verify one mounted vehicle and stable resource counts after repeated environment changes.  
**Visual gate.** Review every preset/environment combination. The body reads in silhouette, launch paint retains detail in shadow and framing survives narrow and wide aspect ratios.

**Handoff.** The [Showroom review](SHOWROOM_REVIEW.md) records the refined environment plates, responsive rail, arrival and presentation checks, fixture compatibility and measured frame budgets.

## Phase 4 — Configuration Studio

**Depends on** stable showroom camera ownership and versioned material/variant IDs.

**Deliver.** Typed build state, option controls for paint, finishes, trim, wheels, brakes, upholstery, stitching and aero. Add advanced colour/metallic/roughness/clearcoat/pearlescence editing and context camera poses.  
**Technical gate.** Unit-test option compatibility, default values and range bounds. Rapid swaps resolve to the last requested configuration, preserve shared resources and keep unaffected materials stable. Exercise controls with keyboard and touch.  
**Visual gate.** Inspect extreme parameter values and representative material pairs in all environments. Check wheel fit and stitching closeups. Verify contextual views frame the changed surface.

**Handoff.** The [configuration review](CONFIGURATION_REVIEW.md) contains fitted-part evidence, editor screenshots and measurements for the configured vehicle.

## Phase 5 — Inspection and exploded views

**Depends on** declared inspection depth, stable component IDs and configuration state.

**Deliver.** Direct component selection plus semantic alternatives, doors, lighting and active aero controls, cockpit access, material closeups, engineering/aero overlays and exploded separation with selection and isolation.  
**Technical gate.** Test separation at zero, midpoint and maximum, repeat isolation and reassembly, and switch modes mid-animation. Ensure exact rest-pose recovery, accessible labels and continuity of the current build.  
**Visual gate.** Review clear paths of separation, comprehensible labels and believable part thickness. Inspect sockets and concealed surfaces revealed by opening, isolation and explosion.

The [inspection review](INSPECTION_REVIEW.md) records the SR1 and carrier coverage, reproducible visual evidence, measurements and readiness decision.

## Phase 6 — Photography and build management

**Depends on** stable scene, camera and versioned configuration contracts.  
**Deliver.** Camera framing, focal length, depth of field, exposure and image export. Add IndexedDB saves, duplication, comparison, shareable URLs, undo, redo and reset.  
**Technical gate.** Round-trip builds through storage and URLs, migrate older schemas, handle malformed links and quota failures, and test history branching. Export a correctly sized image and restore live renderer state after success or failure.  
**Visual gate.** Compare the photograph to its preview for framing, colour and focus. Compare two builds under matched lighting and camera so differences remain legible on phone and desktop.

**Handoff.** The [photography and builds review](BUILD_REVIEW.md) records the stills, comparison views, compatibility rules and measured result.

## Phase 7 — Production vehicle refinement

**Depends on** the working experience and reviewed coverage needs of its camera and inspection modes.

**Deliver.** Production exterior highlights, closure reveals, cockpit, mechanical assemblies, swappable parts and optimized detail tiers in a new asset revision.

**Gate.** Repeat native and matched-browser reviews, verify old configuration compatibility, inspect revealed faces and benchmark the refined geometry on physical reference hardware.

**7A handoff.** SR1 1.3.0 introduces new exterior surfaces, glazing, wheel designs, lights and rear aero. The [exterior refinement review](EXTERIOR_REVIEW.md) includes paired studio and showroom renders, compatibility tests and before/after GPU measurements. Physical-phone validation remains open.

**7B handoff.** The [interior and mechanical review](INTERIOR_REVIEW.md) covers the 1.4.0 complete master, cockpit and isolation comparisons, portable build checks and measured graphics costs.

**7C handoff.** The [environment and lighting review](LIGHTING_REVIEW.md) pairs both revisions of all three rooms, configuration closeups, technical views and the exported photograph. It includes compact and standard orbit measurements.

## Phase 8 — Final polish and deployment

**Depends on** all previous gates, source attribution and a complete release candidate.  
**Deliver.** Accessibility and cross-browser audit, adaptive quality tuning, stable visual baselines, final license inventory, deployable static build and a Vercel release procedure with rollback to the last accepted artifact.  
**Technical gate.** Exercise the complete visitor flow on named real devices, reduced motion, cold cache, graphics failure and low-memory conditions. Recheck performance and storage budgets, emitted asset bytes, cache headers, URLs and source provenance. Obtain approval before any deployment.  
**Visual gate.** Review final captures across environments and input sizes. Check lighting continuity, cockpit closeups, machining detail, transitions, focus indicators and exported photographs. Record release approval against the exact build.

**8B and 8B.1.** The local release gate passed. The [production-readiness audit](PRODUCTION_READINESS.md) tracks Firefox first-launch performance, spoken assistive-technology verification, physical handsets and hosted delivery before public sign-off.

**8C.** The [portfolio media](portfolio/README.md), [case study](PORTFOLIO_CASE_STUDY.md) and [Vercel release procedure](DEPLOYMENT.md) are ready for review. Public deployment awaits authorization.

**Release polish.** The candidate reduces first-load texture bytes, fits the photo presets to the crop, and refines the roadside and cabin finish. The new [portfolio collection](portfolio/README.md) is tied to the runtime source and SR1 1.6.0. See the [current acceptance and open release checks](RELEASE_POLISH.md).

## Open risks at handoff

| Risk                                                                        | Evidence needed to resolve it                                                                                                      |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| A procedural prototype may lack the surfacing quality of a flagship vehicle | Gate A established the silhouette and broad reflections. Revisit the sail termination and closure reveals for production closeups. |
| Browser paint and lighting may diverge from Blender                         | Phase 2 comparison records exposure, glass and reflection differences. Repeat on the refined asset.                                |
| Mobile budgets may conflict with complete exploded internals                | Named GPU/device captures, tiered meshes and independently loadable internal assemblies during Phases 5 and 7.                     |
| Large source history and generated binaries may exceed free storage         | Measure the first candidate, test a fresh LFS checkout and record the free delivery path before expanding asset production.        |
| Native storage can be unavailable or evicted                                | Exercise denied storage, migration, quota and share-link recovery paths when build management lands.                               |

## Experience redesign

**Iteration 1.** The default showroom adopts spatial navigation and a wheel-anchored editor. The classic layout still covers Phase 8 workflows and visual references. [Prototype review](SPATIAL_SHOWROOM.md)

**Complete redesign.** One public exhibition replaces the earlier mode rail and wheel prototype. Its [review](EXHIBITION_REDESIGN.md) records the consolidated interactions and release evidence.

**Interaction refinement.** Framing and lens controls have distinct behavior, Parts provides a return path, and spatial overlays fit around active instruments. [Usability review](USABILITY_REVIEW.md)

**Visual overhaul.** The showroom tools and neutral study use graphite controls. The [current design system](DESIGN_SYSTEM.md) includes full-resolution desktop and phone evidence.

The [final experience audit](FINAL_AUDIT.md) records post-redesign remediation and an isolated vehicle and room registration trial. The public SR1 lineup is unchanged. A hosted portfolio preview remains subject to release approval.

The public exhibition now opens on the first rendered frame, and Coastal Overlook places the car in a turnout alongside its two-lane road. [Arrival and road review](SHOWROOM_REVIEW.md#public-arrival-and-coastal-overlook)

The [final vehicle and environment refinement](SURFACE_REFINEMENT.md) records the SR1 1.5.0 master, revised pavilion and gallery, Coastal Overlook replacement, compatibility evidence and visual limitations.
