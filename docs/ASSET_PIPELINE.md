# Asset pipeline

The reproducible input to a vehicle revision is the pinned Blender version, reviewed Python, declared source files and their licensing record. Blender MCP is the interactive workbench for inspecting a view, testing a curve or checking a pivot. A live scene and a chat transcript cannot reproduce a release.

## Check the authoring environment

From the repository root, use the Blender 5.1.1 executable. On macOS:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python tools/blender/preflight.py
```

On another system substitute the path to `blender`. The preflight checks the version, GLB format and required exporter settings in a disposable process. It does not save a scene. The Phase 1 procedure below builds and tests the native asset. The first GLB export belongs to Phase 2.

## Author a revision

1. Record design inputs, their provenance and dimensions in the [register](../assets/REGISTER.md) and [vehicle spec](VEHICLE_SPEC.md). Keep third-party reference photography outside the distributable asset tree unless licensed for redistribution.
2. Begin each build from factory startup or an explicitly versioned source scene. Work in metre units with the declared origin. During Phase 1, put the dimensions and any seed in a versioned input and construct the blockout with Python under `tools/blender/`. Use paths relative to the script or an explicit project root.
3. Use MCP to inspect front, side, rear and three-quarter views, silhouettes and reflection strips. Transfer accepted changes into the generator or a declared, reviewed source `.blend` for deliberate hand-authored surfacing. Preserve modifier stacks in source and record which steps are procedural and which require the authored input.
4. Rebuild in a **fresh background process** with the same inputs twice. Write generated files to ignored `assets/generated/`. Compare the sorted component/material inventory, parent IDs, transforms, bounds, triangle counts and preview renders. Record tool versions, input hashes and output digest for each candidate. Binary timestamps or packing order can differ without a geometric change.
5. Keep high-detail authoring meshes intact. Create a separate export collection with applied modifiers, consistent winding, UVs, normals, material slots and geometry appropriate to the target tier. Preserve animation pivots, sockets and complete inspection surfaces through optimization.

## Rebuild the Phase 1 prototype

Use the Blender 5.1.1 binary from the preflight. From the repository root, the modelling entry point imports the body, wheel, cabin, studio, geometry and validation modules from `tools/blender/sr1/`. All dimensions and finishes are versioned there. The build needs Blender's bundled Python and NumPy. Inputs are procedural and require no downloads.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/blender/build_sr1.py -- --output assets/generated/sr1-a --views front_three_quarter rear_three_quarter side_profile front_ortho rear_ortho top_down neutral_front neutral_rear hinge_study reflection_b --sweep
blender --background --factory-startup --python-exit-code 1 --python tools/blender/build_sr1.py -- --output assets/generated/sr1-b --views side_profile
cmp assets/generated/sr1-a/inventory.json assets/generated/sr1-b/inventory.json
```

The first command saves the editable closed car before rendering material alternatives or the hinge pose. It writes the native file, evaluated inventory, fixed JPEG views and nineteen strip-light frames. Use `--draft` for half-resolution previews. Omit `--views` and `--sweep` for a geometry-only build. Compare decoded RGB pixels on the same Blender version, device and colour configuration. Blender includes run-specific JPEG metadata. For example, load each side profile in Pillow, call `convert("RGB").tobytes()` on each image and compare the byte arrays. Preserve the reviewed copy under `assets/source/sr1/` and write experiments to `assets/generated/`.

The [proportion sheet helper](../tools/blender/proportion_sheet.py) accepts a render directory and JPEG destination. It uses Pillow 12+ outside Blender. The individual views and measurements have no Pillow dependency. Add `--metal` to both Blender commands on a compatible Mac to reproduce the retained Cycles Metal studies. The default is CPU rendering. The [prototype review](PROTOTYPE_VALIDATION.md) links the retained images.

## Export and validate

Phase 2 will add runtime export and GLB validation using the accepted native asset. Apply this contract to the export scripts.

- Export the selected runtime hierarchy and its parent empties using Blender's `export_scene.gltf` operator. Select the full dependency subtree explicitly. Set `export_format="GLB"`, `export_yup=True`, `export_extras=True` and `use_selection=True`. Enable animations for named, baked clips. Exclude helper rigs, cameras, lights, guides and high-poly source collections from the selection.
- Start with portable metallic/roughness PBR and embedded textures. Mark colour/emission maps sRGB and normal, roughness, metalness and occlusion maps as data. Record required extensions. Test clearcoat and any later texture/geometry compression with the actual loader before adopting an extension. Keep decoders and lighting assets same-origin.
- Write a candidate GLB and a manifest into a staging directory. Include schema version, asset revision, component IDs, parent IDs, material bindings, animation names, variant socket compatibility, rest transforms, bounds and tier statistics. Exposed inspection assemblies also need a separation vector and distance. Reject duplicate IDs, unknown material references, missing parents, non-finite transforms, unapplied negative scales and absent clips.
- Run the Khronos glTF Validator on the exported bytes. Require zero errors and explain each remaining warning. Reimport into a clean file and load in the target browser. Check the metre scale, nose direction, corner handedness, seam shading, socket fit, paint response, animation endpoints, backside coverage and selection IDs against the source. Measure transfer size, triangle and draw-call budgets at normal orbit. [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator)
- Compare fixed cameras under the same light. Save source render, browser capture, validator report, measured statistics and revision together. Promote only a validated, budgeted export and its matching manifest to a versioned directory under `public/models/`. Keep the previous known-good revision until all checks on the candidate pass.

## Git, attribution and delivery

Track Python, small input manifests and reviewed reference screenshots as ordinary Git files. `.gitattributes` reserves Blender source and high-dynamic-range/source image formats under `assets/source/` for Git LFS. Run `git lfs install --local` before first adding those inputs, verify `git check-attr filter -- <path>` and check `git lfs ls-files` when reviewing a change. Record any new large source format in the attributes before adding it. Check repository storage and bandwidth against the free allowance before transferring large sources.

Keep scratch files under ignored `assets/work/` and generated intermediates under `assets/generated/`. Keep only approved, compact delivery GLBs in ordinary Git so a static host serves real bytes. Split deferred assemblies or rebuild a lower-detail asset if the transfer budget is exceeded. Review binary diffs through size, inventory and before/after views. At deployment verify the served model starts with the GLB magic bytes and validate the served file.

Record every distributed external font, texture, HDR environment and reference-derived input in the [asset register](../assets/REGISTER.md) with author, source, license, modification and shipped location. Include required attribution and license files in the built distribution. Original geometry should have an author and revision trail. Assets with unclear rights stay outside distributed builds.
