# Asset pipeline

The reproducible input to a vehicle revision is the pinned Blender version, reviewed Python, declared source files and their licensing record. Blender MCP is the interactive workbench for inspecting a view, testing a curve or checking a pivot. A live scene and a chat transcript cannot reproduce a release.

## Check the authoring environment

From the repository root, use the Blender 5.1.1 executable. On macOS:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python tools/blender/preflight.py
```

On another system substitute the path to `blender`. The preflight checks the version, GLB format and required exporter settings in a disposable process. It does not save a scene. The next asset gate requires running a real export on the first approved prototype.

## Author a revision

1. Record design inputs, their provenance and dimensions in the [register](../assets/REGISTER.md) and [vehicle spec](VEHICLE_SPEC.md). Keep third-party reference photography outside the distributable asset tree unless licensed for redistribution.
2. Begin each build from factory startup or an explicitly versioned source scene. Work in metre units with the declared origin. During Phase 1, put the dimensions and any seed in a versioned input and construct the blockout with Python under `tools/blender/`. Use paths relative to the script or an explicit project root.
3. Use MCP to inspect front, side, rear and three-quarter views, silhouettes and reflection strips. Transfer accepted changes into the generator or a declared, reviewed source `.blend` for deliberate hand-authored surfacing. Preserve modifier stacks in source and record which steps are procedural and which require the authored input.
4. Rebuild in a **fresh background process** with the same inputs twice. Write generated files to ignored `assets/generated/`. Compare the sorted component/material inventory, parent IDs, transforms, bounds, triangle counts and preview renders. Record tool versions, input hashes and output digest for each candidate. Binary timestamps or packing order can differ without a geometric change.
5. Keep high-detail authoring meshes intact. Create a separate export collection with applied modifiers, consistent winding, UVs, normals, material slots and geometry appropriate to the target tier. Preserve animation pivots, sockets and complete inspection surfaces through optimization.

## Export and validate

The Phase 1 generator and Phase 2 export/validation commands will land with their first real inputs. Apply the following contract to those scripts:

- Export the selected runtime hierarchy and its parent empties using Blender's `export_scene.gltf` operator. Select the full dependency subtree explicitly. Set `export_format="GLB"`, `export_yup=True`, `export_extras=True` and `use_selection=True`. Enable animations for named, baked clips. Exclude helper rigs, cameras, lights, guides and high-poly source collections from the selection.
- Start with portable metallic/roughness PBR and embedded textures. Mark colour/emission maps sRGB and normal, roughness, metalness and occlusion maps as data. Record required extensions. Test clearcoat and any later texture/geometry compression with the actual loader before adopting an extension. Keep decoders and lighting assets same-origin.
- Write a candidate GLB and a manifest into a staging directory. Include schema version, asset revision, component IDs, parent IDs, material bindings, animation names, variant socket compatibility, rest transforms, bounds and tier statistics. Exposed inspection assemblies also need a separation vector and distance. Reject duplicate IDs, unknown material references, missing parents, non-finite transforms, unapplied negative scales and absent clips.
- Run the Khronos glTF Validator on the exported bytes. Require zero errors and explain each remaining warning. Reimport into a clean file and load in the target browser. Check the metre scale, nose direction, corner handedness, seam shading, socket fit, paint response, animation endpoints, backside coverage and selection IDs against the source. Measure transfer size, triangle and draw-call budgets at normal orbit. [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator)
- Compare fixed cameras under the same light. Save source render, browser capture, validator report, measured statistics and revision together. Promote only a validated, budgeted export and its matching manifest to a versioned directory under `public/models/`. Keep the previous known-good revision until all checks on the candidate pass.

## Git, attribution and delivery

Track Python, small input manifests and reviewed reference screenshots as ordinary Git files. `.gitattributes` reserves Blender source and high-dynamic-range/source image formats under `assets/source/` for Git LFS. Run `git lfs install --local` before first adding those inputs, verify `git check-attr filter -- <path>` and check `git lfs ls-files` when reviewing a change. Record any new large source format in the attributes before adding it. Check repository storage and bandwidth against the free allowance before transferring large sources.

Keep scratch files under ignored `assets/work/` and generated intermediates under `assets/generated/`. Keep only approved, compact delivery GLBs in ordinary Git so a static host serves real bytes. Split deferred assemblies or rebuild a lower-detail asset if the transfer budget is exceeded. Review binary diffs through size, inventory and before/after views. At deployment verify the served model starts with the GLB magic bytes and validate the served file.

Record every distributed external font, texture, HDR environment and reference-derived input in the [asset register](../assets/REGISTER.md) with author, source, license, modification and shipped location. Include required attribution and license files in the built distribution. Original geometry should have an author and revision trail. Assets with unclear rights stay outside distributed builds.
