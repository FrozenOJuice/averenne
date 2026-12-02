# Working on Averenne

Read [the project spec](docs/PROJECT_SPEC.md) and [the roadmap](docs/ROADMAP.md) before selecting work. Match the requested phase to its deliverables and gates. Phase 1 has a native SR1 prototype. Read [the prototype review](docs/PROTOTYPE_VALIDATION.md) before revising its surfaces or selecting it for browser validation.

- For app, state, tests or dependency changes, consult [architecture](docs/ARCHITECTURE.md). Keep the initial route light. Introduce a module or package when a real caller needs it.
- For layout, controls, camera motion or interaction, consult [the design system](docs/DESIGN_SYSTEM.md). Preserve a keyboard path and a reduced-motion path as controls arrive.
- For Blender, materials, coordinate transforms, animation or GLB work, read both [the vehicle spec](docs/VEHICLE_SPEC.md) and [the asset pipeline](docs/ASSET_PIPELINE.md). Keep replayable Python and declared source files authoritative. Check [the asset register](assets/REGISTER.md) when adding inputs.
- Run `npm run check` for frontend changes and the headless preflight for Blender changes. Inspect visual diffs at both supported reference sizes. Record the environment and any skipped checks. Keep generated build and test output out of Git.
- **Synchronize documentation in the same change as implementation.** Update the relevant contracts, [README](README.md) commands, acceptance evidence and phase status when behavior, assets, budgets, decisions or prerequisites change. Identify targets as targets until measured. Record the reason when a significant decision changes.
- Carry forward work already present in the checkout. Keep changes scoped and review source provenance, lockfile changes and binary size. Obtain explicit approval before committing, pushing or deploying. Include a one-sentence suggested commit message with each completed task.

Production modelling and product features depend on both visual gates in Phases 1 and 2. A loadable GLB alone cannot satisfy them.
