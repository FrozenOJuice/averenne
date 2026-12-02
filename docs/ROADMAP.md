# Roadmap and acceptance gates

Phase 1 is the current handoff. Each phase ends with a review on a specific revision. Save the evidence with its toolchain, dimensions and test environment. A later phase that depends on a failed gate stays pending while the responsible phase is revised.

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

**Handoff evidence (2026-12-01).** The [native prototype review](PROTOTYPE_VALIDATION.md) records the Phase 1 visual assessment, full turn of fixed views, moving reflection, hinge study and clean-build comparison. The delivered candidate measures 4.626 × 2.019 × 1.160 m excluding mirrors. Gate A is accepted for prototype use. Gate B and production modelling are pending.

## Phase 2 — Browser rendering and asset pipeline validation

**Depends on** a reproducible Phase 1 candidate and its art review.  
**Deliver.** Headless export plus manifest and validator report, a thin browser rendering harness with pinned Three/Fiber/Drei peers, fixed cameras, neutral and architectural lighting, desktop/mobile measurements and a fallback path.  
**Technical gate.** GLB passes validation, opens on both reference devices and preserves scale, IDs, material slots, hinge, swap socket and orientation. Test loading failure and recovery. Record compressed delivery size and p95 orbit measurements against [the budgets](ARCHITECTURE.md#initial-performance-budgets).  
**Visual gate B.** Compare the browser and Blender at the same camera angles. Inspect side reflections, green paint, glazing, wheel arches, contact shadows and silhouette at desktop and mobile resolution. Record sign-off or return to Phase 1/2 with annotated defects.

**Production hold point.** Production modelling and product work start only after visual gates A and B are accepted on the same design revision and the rendering targets are demonstrated or deliberately revised with measurements. A redesign that changes the silhouette reopens both reviews.

## Phase 3 — Production vehicle modelling

**Depends on** both prototype gates and the validated exporter.  
**Deliver.** Finished exterior, cockpit and reverse-facing closure surfaces. Complete chassis, suspension, powertrain, braking and aero assemblies. Provide swappable components, animation pivots, texture sets, inspection meshes and runtime tiers.  
**Technical gate.** Validate the complete manifest, slot compatibility, rest poses and repeatable export. Verify lower tiers preserve identity and normal orbit stays within budget with internals deferred.  
**Visual gate.** Check seam widths, highlight flow, tyre contact, glass thickness and cockpit material scale. Open closures and separate assemblies to inspect their inner and mating surfaces.

## Phase 4 — Showroom

**Depends on** accepted production exterior, lighting studies and persistent renderer.  
**Deliver.** Brief skippable intro, free orbit, camera presets, interruptible transitions, presentation mode and Architectural, Gallery and Blackbox environments.  
**Technical gate.** Test skip during load and mid-intro, repeated preset interruption, touch, keyboard, reduced motion and context recovery. Verify one mounted vehicle and stable resource counts after repeated environment changes.  
**Visual gate.** Review every preset/environment combination. The body reads in silhouette, launch paint retains detail in shadow and framing survives narrow and wide aspect ratios.

## Phase 5 — Configuration Studio

**Depends on** stable showroom camera ownership and production material/variant IDs.  
**Deliver.** Typed build state, option controls for paint, finishes, trim, wheels, brakes, upholstery, stitching and aero. Add advanced colour/metallic/roughness/clearcoat/pearlescence editing and context camera poses.  
**Technical gate.** Unit-test option compatibility, default values and range bounds. Rapid swaps resolve to the last requested configuration, preserve shared resources and keep unaffected materials stable. Exercise controls with keyboard and touch.  
**Visual gate.** Inspect extreme parameter values and representative material pairs in all environments. Check wheel fit and stitching closeups. Verify contextual views frame the changed surface.

## Phase 6 — Inspection and exploded views

**Depends on** finished internal assemblies, stable component IDs and configuration state.  
**Deliver.** Direct component selection plus semantic alternatives, doors, lighting and active aero controls, cockpit access, material closeups, engineering/aero overlays and exploded separation with selection and isolation.  
**Technical gate.** Test separation at zero, midpoint and maximum, repeat isolation and reassembly, and switch modes mid-animation. Ensure exact rest-pose recovery, accessible labels and continuity of the current build.  
**Visual gate.** Review clear paths of separation, comprehensible labels and believable part thickness. Inspect sockets and concealed surfaces revealed by opening, isolation and explosion.

## Phase 7 — Photography and build management

**Depends on** stable scene, camera and versioned configuration contracts.  
**Deliver.** Camera framing, focal length, depth of field, exposure and image export. Add IndexedDB saves, duplication, comparison, shareable URLs, undo, redo and reset.  
**Technical gate.** Round-trip builds through storage and URLs, migrate older schemas, handle malformed links and quota failures, and test history branching. Export a correctly sized image and restore live renderer state after success or failure.  
**Visual gate.** Compare the photograph to its preview for framing, colour and focus. Compare two builds under matched lighting and camera so differences remain legible on phone and desktop.

## Phase 8 — Production polish and deployment

**Depends on** all previous gates, source attribution and a complete release candidate.  
**Deliver.** Accessibility and cross-browser audit, adaptive quality tuning, stable visual baselines, final license inventory, deployable static build and a Vercel release procedure with rollback to the last accepted artifact.  
**Technical gate.** Exercise the complete visitor flow on named real devices, reduced motion, cold cache, graphics failure and low-memory conditions. Recheck performance and storage budgets, emitted asset bytes, cache headers, URLs and source provenance. Obtain approval before any deployment.  
**Visual gate.** Review final captures across environments and input sizes. Check lighting continuity, cockpit closeups, machining detail, transitions, focus indicators and exported photographs. Record release approval against the exact build.

## Open risks at handoff

| Risk                                                                        | Evidence needed to resolve it                                                                                                      |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| A procedural prototype may lack the surfacing quality of a flagship vehicle | Gate A established the silhouette and broad reflections. Revisit the sail termination and closure reveals for production closeups. |
| Browser paint and lighting may diverge from Blender                         | Gate B matched-camera comparisons, neutral reference light and exposure notes.                                                     |
| Mobile budgets may conflict with complete exploded internals                | Named GPU/device captures, tiered meshes and independently loadable internal assemblies in Phases 2–3.                             |
| Large source history and generated binaries may exceed free storage         | Measure the first candidate, test a fresh LFS checkout and record the free delivery path before expanding asset production.        |
| Native storage can be unavailable or evicted                                | Exercise denied storage, migration, quota and share-link recovery paths when build management lands.                               |
