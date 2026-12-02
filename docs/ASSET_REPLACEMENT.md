# Asset replacement review · Phase 7D

As of Phase 8A, the public showroom features the SR1. Use `/?fixtures` or `/?measure` to select the Rill, carrier and Cape Road. Existing share links can restore a registered development asset on the public route. Select **Rill → Cape Road** in the development showroom to reproduce the validation pair. Both registries use stable IDs independently of display names, array positions and delivery revisions.

## What was replaced

| Asset                               | First registration                                                                                                   | Replacement tested in the running application                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rill, configuration generation 1    | Open-wheel single-seater, 3.687 m long, 1.710 m wide and 1.023 m high. The cockpit has one central driving position. | 1.0.1 adds front optics, exposed dampers, tail vents and exhaust tips. Two prepared node IDs and Blender object names changed. The stable bonnet and bucket bindings, coachwork and saddle slots, steering pivots and nose socket survived the replacement.                                                                                                     |
| Outdoor environment, ID `high_pass` | High Pass revision 1 used a procedural mountain bowl. The close ridges resembled isolated mounds in the browser.     | Cape Road revision 2 uses a winding graded road, gravel shoulders, painted edges and instanced stone markers against the credited Cape Hill panorama. The room prepares a filtered reflection probe at vehicle height, uses directional daylight, and scales its floor and shadows from vehicle bounds. Compact requests the smaller photograph and shadow map. |

The Rill has two interchangeable nose treatments and a steering actuator for its two independently pivoted front hubs. Its inspection tree includes the detachable bucket and roll hoop inside the keel. Disassembly offsets move the bonnet forward, tail aft, wheels outboard and cockpit structures upward. The SR1 retains its own door, lighting and aero controls. [First revision](reviews/replacement/first_revision.jpg) · [Rill on Cape Road](reviews/replacement/rill_pass_desktop.jpg) · [SR1 on Cape Road](reviews/replacement/sr1_pass_desktop.jpg) · [Mobile showroom](reviews/replacement/rill_pass_mobile.jpg)

## Add or replace a vehicle

1. Choose a stable lowercase vehicle ID, asset revision and configuration generation. Start with the [Rill generator](../tools/blender/build_rill.py) and its [complete definition](../public/models/rill/1.0.1/definition.json) for a small working example. Put the authoring script under `tools/blender/` and the editable source under `assets/source/<id>/<revision>/`. Enter original or licensed inputs in the asset register.
2. In Blender use metres, +Z up and −Y forward. Put tyre contact on the ground plane. Parent rigid parts to independent pivots. Give every exported node a unique string `component_id` extra. Bind semantic component IDs to those extras in the definition. Materials bind by their stable exported datablock names. Batch rigid leaves in parent space. Keep independent options as siblings beneath a declared socket, with complete surfaces underneath.
3. Place each animated pivot at the actual joint. For a baked motion, name its clip and declare the pivot ID, world rest origin and normalized local axis. For a procedural turn or lift, declare the inspection target, affected pivots, local axis and amplitude. Define inspection assembly translations in parent space in metres. Supply only the cockpit poses, flow lines, X-ray targets and emitters that the model supports. Camera eyes and targets use browser coordinates (+Y up, +Z forward). An exterior pose must frame the whole rest envelope. Mark detail and first-person cameras explicitly.
4. Version the definition under `public/models/<id>/<revision>/definition.json`. Measure both tiers against the same rest bounds, including options. Fill materials, properties, defaults, palettes, categories, sockets, option IDs and cameras. The standard and compact delivery paths for a new candidate must point into its own revision. Stage one uncompressed source GLB at `assets/generated/runtime/<id>.glb`.
5. Run the commands below from the repository root. Set `BLENDER` to the Blender 5.1.1 executable. Substitute the new recipe, ID, revision and public name to author another vehicle. The packer verifies both tiers before registration. The independent reimport checks bounds, extras and clips. The registration command compares both shipping digests and the exact definition digest to the pack report before atomically replacing or adding one catalog row. Append `--fixture` for development assets.

```sh
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
DEF=/models/rill/1.0.1/definition.json
"$BLENDER" --background --factory-startup --python-exit-code 1 --python tools/blender/preflight.py
"$BLENDER" -t 1 --background --factory-startup --python-exit-code 1 --python tools/blender/build_rill.py
npm run assets:pack -- "$DEF"
"$BLENDER" --background --factory-startup --python-exit-code 1 --python tools/blender/check_runtime.py -- "$DEF"
npm run assets:register -- "$DEF" Rill --fixture
npm run check
```

6. For replacement, create a new immutable revision and register the same vehicle ID. Retain each semantic ID that still means the same thing. A renamed mesh can map to a different exported extra under the same component ID. Restoring generation 1 resolves compatible values and falls back per retired option or unsupported property. A change of meaning requires a new configuration generation. The current reader reports incompatible generations. A future cross-generation conversion needs an explicit, tested mapping for that particular change.
7. To retire a vehicle, remove its registry row, retain any authoring or rollback archive, then remove delivery files once no registered definition references them. A new definition can reference an older shared resource, as the carrier does. Keep at least one public vehicle and one room. An unknown share ID displays an unavailable message. Saved records are scoped by vehicle ID and remain in IndexedDB for a later reintroduction. This trial removed the obsolete Rill 1.0.0 delivery directory before testing restoration.

## Add or replace an environment

1. Implement the existing `Environment["build"]` interface in its own module. Start with [Cape Road](../src/environments/pass.ts). Declare the authoritative display label, stable ID, integer revision, preview, tier-specific resources, camera limits, placement references, exposure, lighting and shadow settings. The provider receives decoded images, the active vehicle, the tier and the renderer.
2. Build in metres relative to the tyre plane. Install the visible room and its reflection and shadow resources. Return a disposal callback for every owned buffer, texture, instanced mesh, light and render target. The host restores scene and renderer settings on removal. Put licensed images and attribution in the register.
3. Add one entry to the [environment catalog](../src/environments/catalog.ts). A replacement retains that ID, increases the revision and swaps the provider, settings or resources. Removing a room means deleting its entry and unreferenced files. Old builds naming an unavailable room restore into the first registered room and display a fallback notice. No selector, mode or capture edits are required to register another room.

## Compatibility evidence

The [retained share fragment and IndexedDB row](reviews/replacement/legacy.json) were created in the original High Pass with Rill 1.0.0, Mineral blue paint and the Sprint foil installed. The [browser tests](../tests/browser/replacement.spec.ts) restore both against 1.0.1 and Cape Road. They also exercise a removed vehicle, a removed room, a retired option, a future configuration generation and an invalid prepared mesh binding. A bad mesh reports the vehicle, revision, tier, logical component and missing extra. Selecting a valid vehicle recovers the session.

The showroom selector now carries stable vehicle IDs in place of array positions, filters fixture entries and fits a fourth environment on narrow screens. The asset loader includes the missing prepared ID in diagnostics. The measurement observer requests an initial frame on mount so it can measure an already-settled view. Configure, Inspect, Photography and Builds consume the same bindings for the new car. The packer can now validate an unregistered candidate, and the Blender round-trip checker accepts individual definitions. [Central cockpit](reviews/replacement/cockpit_desktop.jpg) · [Steering](reviews/replacement/steering_desktop.jpg) · [Configure](reviews/replacement/configure_desktop.jpg) · [Exploded assembly](reviews/replacement/exploded_desktop.jpg) · [Photography export](reviews/replacement/photo_desktop.jpg) · [Build library](reviews/replacement/builds_mobile.jpg)

A scratch registration trial rejected a misspelled node extra at pack time, a changed definition after packing, and a truncated compact GLB. The catalog was byte-identical before and after each rejection. The checks use the real packed assets and command-line entry points.

Formatting, lint, strict TypeScript, the production build, 18 unit tests and 46 browser tests passed. The reviewed reference-image changes are confined to the environment selectors. Blender 5.1.1 reimported all six registered vehicle/tier combinations. Khronos validation reported zero warnings and errors for each final Rill tier in both compressed and decoded form. The shipping GLBs are 636,720 bytes (61,508 triangles) and 377,360 bytes (32,848 triangles). Each has 26 nodes, 30 material primitives and six materials.

## Measurements

The production preview ran in Chromium on macOS with ANGLE Metal. Each measurement used five seconds of warmup and 30 seconds of continuous input in Cape Road. Standard used 1440 × 900 at a device scale factor of 1.5, compact used 390 × 844 touch emulation with a render ratio of 1. The table uses completed-frame intervals and peak observed scene counts. [Standard samples](reviews/replacement/orbit_standard.json) · [Compact samples](reviews/replacement/orbit_compact.json)

| Tier     | Vehicle |   FPS | p95 frame time | Peak draw calls | Peak triangles |
| -------- | ------- | ----: | -------------: | --------------: | -------------: |
| Standard | Rill    | 59.90 |        16.7 ms |              35 |         62,470 |
| Standard | SR1     | 59.77 |        16.8 ms |              88 |        408,190 |
| Standard | Carrier | 60.00 |        16.8 ms |              13 |          6,490 |
| Compact  | Rill    | 60.00 |        16.7 ms |              35 |         35,424 |
| Compact  | SR1     | 60.00 |        16.7 ms |              88 |        168,202 |
| Compact  | Carrier | 60.00 |        16.8 ms |              13 |          5,002 |

All six orbits met the triangle and draw-call budgets. The Rill met the 16.7 ms standard frame-time target, and all compact orbits met the 33.3 ms target. Standard SR1 and carrier each measured 16.8 ms p95, 0.1 ms over the literal desktop target. The accepted lighting review also recorded 16.8 ms desktop results. That timing remains an exception for manual acceptance.

Cold transfer to the default showroom was 6.15 MB on standard and 3.35 MB on compact. Opening the older Rill share in a fresh context transferred 1.71 MB and 1.08 MB respectively, inside the 12 MB and 6 MB budgets. [Desktop cold loads](reviews/replacement/cold_standard.json) · [Compact cold loads](reviews/replacement/cold_compact.json)

Eight successive Rill → carrier → Rill and Cape Road → Gallery → Cape Road cycles on each tier returned to 35 geometries and seven textures. After the first cycle, shader program counts stayed at 15 on standard and 16 on compact across the remaining seven cycles, sampled after idle disposal. Rill's measured near and far camera stops were 1.549 m and 6.821 m on both tiers, matching the room's 0.42× and 1.85× length multipliers. [Standard resource and camera readings](reviews/replacement/switch_standard.json) · [Compact resource and camera readings](reviews/replacement/switch_compact.json)

## Troubleshooting and reproduction

- **Missing component or material.** Inspect glTF extras and exported material names in the packed file. A Blender display name alone cannot satisfy a component binding. A socket must be an ancestor of every variant it controls.
- **Unexpected movement or clipping.** Check rest origin, axis units, positive scales, browser-coordinate bounds and the cockpit eye/target pair. Restore from the authored rest transforms on each sample.
- **Registration refuses stale output.** Repack after editing either GLB or the definition, including formatting the JSON. The pack report lives under the ignored staging directory. Preserve a copy with the review. If an interrupted registration left a catalog lock, verify no registration process is active before removing the stale lock.
- **Concurrent production preview.** The pinned Vite checks for another preview of the same project. Stop the review preview before running the release suite or use the preview CLI's explicit `--bypass-lock` option for a separate review session.
- **Reproduce evidence.** Build, serve the production site on port 4194 and run `node tools/vehicles/replacement-review.mjs`. Run again with `BENCH=1` for five seconds of warmup and a 30-second orbit per vehicle and tier. Set `STUDY_URL` and `REVIEW_DIR` to change server and destination. For an independent asset replay, pass `-- --output-root <scratch>` to the Blender generator, copy the definition into the matching scratch tree, then run the packer from that tree. Two independent builds produced identical final compact and standard GLB bytes. [Validated hashes and inventories](reviews/replacement/exports.json)

The Rill is a modular club-racer study with illustrative suspension. Cape Road uses a static photograph for the distant landscape and a fixed probe for reflections. A particular future vehicle may need a contract extension for a genuinely new mechanical behavior. Physical-phone thermal performance and Safari remain unmeasured in this review.
