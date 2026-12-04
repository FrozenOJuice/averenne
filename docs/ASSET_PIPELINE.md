# Asset pipeline

The reproducible input to a vehicle revision is the pinned Blender version, reviewed Python, declared source files and their licensing record. Blender MCP is the interactive workbench for inspecting a view, testing a curve or checking a pivot. A live scene and a chat transcript cannot reproduce a release.

The [final audit workflow](FINAL_AUDIT.md#adding-a-vehicle-from-scratch) lists the exact vehicle and environment files, commands and compatibility checks. Its isolated trial includes a Blender utility trike and a typed procedural room.

## Check the authoring environment

From the repository root, use the Blender 5.1.1 executable. On macOS:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python tools/blender/preflight.py
```

On another system substitute the path to `blender`. The preflight checks the version, GLB format and required exporter settings in a disposable process. It does not save a scene. The authoring procedure below builds and tests the current native asset. The runtime commands produce and reimport its browser exports.

## Author a revision

1. Record design inputs, their provenance and dimensions in the [register](../assets/REGISTER.md) and [vehicle spec](VEHICLE_SPEC.md). Keep third-party reference photography outside the distributable asset tree unless licensed for redistribution.
2. Begin each build from factory startup or an explicitly versioned source scene. Work in metre units with the declared origin. During Phase 1, put the dimensions and any seed in a versioned input and construct the blockout with Python under `tools/blender/`. Use paths relative to the script or an explicit project root.
3. Use MCP to inspect front, side, rear and three-quarter views, silhouettes and reflection strips. Transfer accepted changes into the generator or a declared, reviewed source `.blend` for deliberate hand-authored surfacing. Preserve modifier stacks in source and record which steps are procedural and which require the authored input.
4. Rebuild in a **fresh background process** with the same inputs twice. Write generated files to ignored `assets/generated/`. Compare the sorted component/material inventory, parent IDs, transforms, bounds, triangle counts and preview renders. Record tool versions, input hashes and output digest for each candidate. Binary timestamps or packing order can differ without a geometric change.
5. Keep high-detail authoring meshes intact. Create a separate export collection with applied modifiers, consistent winding, UVs, normals, material slots and geometry appropriate to the target tier. Preserve animation pivots, sockets and complete inspection surfaces through optimization.

## Rebuild the SR1 master

Use the Blender 5.1.1 binary from the preflight. From the repository root, the modelling entry point imports the body, wheel, cabin, studio, geometry and validation modules from `tools/blender/sr1/`. All dimensions and finishes are versioned there. The build needs Blender's bundled Python and NumPy. Inputs are procedural and require no downloads.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/blender/build_sr1.py -- --output assets/generated/sr1-a --views front_three_quarter rear_three_quarter side_profile front_ortho rear_ortho top_down neutral_front neutral_rear hinge_study reflection_b --sweep
blender --background --factory-startup --python-exit-code 1 --python tools/blender/build_sr1.py -- --output assets/generated/sr1-b --views side_profile
cmp assets/generated/sr1-a/inventory.json assets/generated/sr1-b/inventory.json
```

The first command saves the editable closed car before rendering material alternatives or the hinge pose. It writes the native file, evaluated inventory, fixed JPEG views and nineteen strip-light frames. Use `--draft` for half-resolution previews. Omit `--views` and `--sweep` for a geometry-only build. Compare decoded RGB pixels on the same Blender version, device and colour configuration. Blender includes run-specific JPEG metadata. For example, load each side profile in Pillow, call `convert("RGB").tobytes()` on each image and compare the byte arrays. Preserve the reviewed copy under `assets/source/sr1/` and write experiments to `assets/generated/`.

The [proportion sheet helper](../tools/blender/proportion_sheet.py) accepts a render directory and JPEG destination. It uses Pillow 12+ outside Blender. The individual views and measurements have no Pillow dependency. Add `--metal` to both Blender commands on a compatible Mac to reproduce the retained Cycles Metal studies. The default is CPU rendering. The [prototype review](PROTOTYPE_VALIDATION.md) links the retained images.

## Browser export and replay

Run from the root after `npm ci` with Node 26 and Blender 5.1.1. Substitute the absolute Blender executable from the preflight on macOS.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/blender/preflight.py
blender --background --factory-startup --python-exit-code 1 --python tools/blender/export_vehicles.py
npm run assets:pack
blender --background --factory-startup --python-exit-code 1 --python tools/blender/check_runtime.py
```

The exporter opens the native SR1 in a disposable background process, selects its subtree and evaluates mesh, curve and lettering geometry. It batches rigid siblings in parent space, retains the hinges and sockets, and adapts the thin smoked glass to portable alpha-blended PBR. A separate factory scene generates the short carrier fixture. Source scenes are never saved by this recipe.

The packer welds vertices, reorders indices and meshopt-compresses both tiers. Standard retains all source triangles. Compact uses error-bounded simplification with a target ratio of 0.32 and relative error limit 0.0015. Embedded texture inputs are capped to 2048 or 1024 pixels per axis, retaining aspect and PNG data. This revision has zero embedded textures. Independently validate any future map sets and high-frequency normals at intended viewing distance.

Khronos validation runs on both shipping bytes and a decoded GLB. The second pass checks accessors inside the compression extension. The packer verifies semantic references, sockets, bound material names, motion channels and pivot origins, positive scales, rest bounds and texture inventory before writing any delivery model. Staged decoded files support an independent Blender import at both tiers. Sizes, hashes, clips, complexity and validator messages are recorded in the [export report](reviews/rendering/exports.json).

Promote a new revision using the [vehicle replacement procedure](VEHICLE_CONTRACT.md#replace-a-model). Repeat the four commands in a clean process, compare the SHA-256 values in the export report, then compare the Blender and browser frames. Run the [browser review](RENDERING_VALIDATION.md) against the built static site.

## Git, attribution and delivery

Track Python, small input manifests and reviewed reference screenshots as ordinary Git files. `.gitattributes` reserves Blender source and high-dynamic-range/source image formats under `assets/source/` for Git LFS. Run `git lfs install --local` before first adding those inputs, verify `git check-attr filter -- <path>` and check `git lfs ls-files` when reviewing a change. Record any new large source format in the attributes before adding it. Check repository storage and bandwidth against the free allowance before transferring large sources.

Keep scratch files under ignored `assets/work/` and generated intermediates under `assets/generated/`. Keep only approved, compact delivery GLBs in ordinary Git so a static host serves real bytes. Split deferred assemblies or rebuild a lower-detail asset if the transfer budget is exceeded. Review binary diffs through size, inventory and before/after views. At deployment verify the served model starts with the GLB magic bytes and validate the served file.

Record every distributed external font, texture, HDR environment and reference-derived input in the [asset register](../assets/REGISTER.md) with author, source, license, modification and shipped location. Include required attribution and license files in the built distribution. Original geometry should have an author and revision trail. Assets with unclear rights stay outside distributed builds.

## Configuration components and previews

The 1.4.0 SR1 native master contains both seat and wheel options, the fitted cockpit, mechanical groups and aero variants. Its generator prepares the alternative components in vehicle coordinates before saving. The exporter opens the versioned master in a disposable Blender session, enables the optional geometry, converts the evaluated parts and batches by rigid parent. The normal export, pack and Blender round-trip commands build both tiers. The active manifest binds the resulting slots, sockets and stable IDs.

Serve the packed build on port 4183 and run `npm run assets:previews`. The tool selects every registered option in Gallery, frames it with its vehicle-authored camera and writes a 280 × 168 JPEG to the manifest path. Rebuild for the updated images. To inspect the studio and measure six configured orbits, use `npm run configuration:review`. Both review scripts accept `STUDY_URL`. The studio review also accepts `REVIEW_DIR` and `QUICK=1`.

## Inspection assets

The 1.2.0 SR1 preparation adds procedural mechanical modules and operating pivots before the existing batching stage. Run the same Blender export, packing and decoded reimport commands. Suspension hardware carries vertex colours so each corner can share one material draw while retaining separate metal and spring colours. Both tiers include the small mechanical assemblies for immediate inspection. The optional flow overlay allocates its geometry only while visible. [Mechanical authoring source](../tools/blender/sr1/mechanics.py)

## Exterior revision 1.3.0

At the accepted Phase 7A revision, the exporter read `assets/source/sr1/1.3.0/averenne_sr1.blend`. The retained 1.3.0 master contains its original default exterior. The unversioned master remains the Phase 1 comparison source. To reproduce its original geometry from Python, use the generator from the accepted Phase 6 revision. To regenerate thumbnails for just the featured vehicle, run `VEHICLE_ID=sr1 npm run assets:previews` against the built preview, then rebuild. The [exterior review](EXTERIOR_REVIEW.md#reproduction) gives the exact render, comparison and benchmark commands.

## Interior and mechanical revision 1.4.0

The 1.4.0 authoring input was `assets/source/sr1/1.4.0/averenne_sr1.blend`. Rebuild with `build_sr1.py` and compare clean native inventories. Wheel blades, Club buckets and optional aero are present in the master with their meshes hidden for the default view. Blender visibility can be toggled on the corresponding descendants for manual inspection. The export reveals all choices for their registered runtime sockets. Fixed metal colours on the suspension, brake hats, friction rings and powertrain use vertex attributes during batching. Upholstery insert dye is multiplied by the selected material colour. The [interior review](INTERIOR_REVIEW.md#reproduction) documents the matched browser captures, the offline GLB decode for Blender and the two inspection benchmarks.

For the Rill or another independent candidate, follow the [single-vehicle pack, reimport and registration procedure](ASSET_REPLACEMENT.md#add-or-replace-a-vehicle). For a full catalog pack, stage the Rill with its generator as well as running the existing SR1 and carrier exporter.

## Current exterior and landscape assets

The current native master is `assets/source/sr1/1.6.0/averenne_sr1.blend`. Rebuild using the SR1 master command above and copy the reviewed native output into this directory. The exporter reads this revision by default. Pass `/models/sr1/1.6.0/definition.json` to the packer and registration command when rebuilding this revision. Run the [native and decoded steering checks](SR1_GEOMETRY_REVIEW.md#reproduce-the-geometry-review) when revising the skin, wheel wells, wheel variants or brake packaging.

Prepare the CC0 sources with `python3 tools/environments/prepare-landscape.py` using Pillow, curl and cwebp. It also crops a photographed pine sprig, combines its colour and alpha channels and reserves a neutral texel for the trunks. The script verifies upstream digests, stages originals under `assets/generated/landscape-inputs`, and generates both display resolutions. Run `node tools/environments/bake-reflection.mjs` before building after a pavilion change. [Material and lighting evidence](SURFACE_REFINEMENT.md)
