# Averenne

An original mid-engine supercar and real-time 3D frontend portfolio project by Averenne Automotive. **Averenne SR1 · Performance, refined.**

The [environment and lighting review](docs/LIGHTING_REVIEW.md) includes front and rear comparisons in all three rooms, technical closeups and the downloadable reference photograph.

Open the [complete SR1 1.4.0 master](assets/source/sr1/1.4.0/averenne_sr1.blend) in Blender. The [interior and mechanical review](docs/INTERIOR_REVIEW.md) pairs the two cockpit and assembly revisions, including browser closeups and neutral-light Blender studies. The [exterior review](docs/EXTERIOR_REVIEW.md) records the preceding body refinement. Orbit the vehicle at frame 1 or scrub to frame 48 to open the doors. Open **/** for the showroom and select **Configure** to edit the active vehicle. The SR1 offers exterior, wheel and brake, interior and aero controls. Undo, redo and resets apply to the current vehicle. On phones and tablets, **Views** opens the room and camera controls. Choose an environment, select a perspective, or use **Present** for an unobstructed view. The public showroom features the SR1. Open `/?fixtures` to explore the single-seat Rill, the carrier and Cape Road, or to restore their local builds. Existing share links open directly. See the [asset replacement guide and evidence](docs/ASSET_REPLACEMENT.md). **/study** retains the neutral material and motion harness.

[![The Averenne showroom with its model rail and room controls](docs/reviews/interface/after/desktop_showroom.jpg)](docs/INTERFACE_REVIEW.md)

The [interface review](docs/INTERFACE_REVIEW.md) compares the five modes on desktop, tablet and phone. The [production-readiness audit](docs/PRODUCTION_READINESS.md) records the tested browsers, accessibility findings, resource budgets and remaining manual checks. Use the [physical phone checklist](docs/PHYSICAL_DEVICE_CHECKLIST.md) to open the production build from iOS or Android on the same Wi-Fi.

Select **Inspect** to operate components, look around from the cockpit, separate and isolate assemblies or explore technical layers. The [inspection review](docs/INSPECTION_REVIEW.md) includes desktop and phone walkthrough recordings. See the [Configuration Studio review](docs/CONFIGURATION_REVIEW.md) for Phase 4 evidence. The [environment contract](docs/ENVIRONMENT_CONTRACT.md) explains how to register or replace a room. See the [Showroom review](docs/SHOWROOM_REVIEW.md) for the Phase 3B environment refinements, revised desktop and mobile screenshots, and measured performance. See the [Phase 2 browser screenshots and measurements](docs/RENDERING_VALIDATION.md) and the [asset replacement guide](docs/VEHICLE_CONTRACT.md). See the [prototype validation report](docs/PROTOTYPE_VALIDATION.md) for the render set, measurements, reproducibility checks and visual assessment.

## Run locally

Use Node 26.13.1 (pinned in `.node-version`) and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open the local address Vite prints. The app serves its fonts locally and needs no accounts, keys or environment file.

## Verify a checkout

```sh
npx playwright install chromium
npm run check
```

The check runs Biome formatting and linting, Vitest, strict type checking, a production build and Playwright against the resulting `dist/` directory. Playwright uses loopback port 4173 by default. Set TEST_PORT to select a free test port. Reviewed desktop and mobile Chromium screenshot references were captured on macOS arm64. See [architecture](docs/ARCHITECTURE.md) for baseline review and other hosts.

| Command                              | Purpose                                             |
| ------------------------------------ | --------------------------------------------------- |
| `npm run format`                     | Format supported source and configuration files     |
| `npm run lint` / `npm run typecheck` | Run either static check independently               |
| `npm test`                           | Run unit tests once                                 |
| `npm run build` / `npm run preview`  | Build a static release and serve it locally         |
| `npm run test:e2e`                   | Rebuild and test the release at both viewport sizes |

Blender 5.1.1 is the separate authoring runtime. Run its [headless preflight](docs/ASSET_PIPELINE.md#check-the-authoring-environment) before starting vehicle work. The native prototype is tracked with Git LFS. Run the [export and reimport procedure](docs/ASSET_PIPELINE.md#browser-export-and-replay) to rebuild the browser models. For the GPU benchmark, run `npm run build`, then `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`, and in a second terminal run `npm run study:review`. The review writes to `assets/generated/rendering-review/`.

For showroom captures and per-environment performance, serve the same build on port 4183 and run `npm run showroom:review`. See the [review procedure](docs/SHOWROOM_REVIEW.md#reproduce) for capture options and the Safari harness.

## Project documents

| Document                                      | Use it for                                               |
| --------------------------------------------- | -------------------------------------------------------- |
| [Project specification](docs/PROJECT_SPEC.md) | Intended experience, scope and constraints               |
| [Architecture](docs/ARCHITECTURE.md)          | Stack decisions, ownership, budgets and verification     |
| [Design system](docs/DESIGN_SYSTEM.md)        | Visual language, responsive UI, motion and accessibility |
| [Vehicle specification](docs/VEHICLE_SPEC.md) | SR1 proportions, assemblies, pivots and material IDs     |
| [Asset pipeline](docs/ASSET_PIPELINE.md)      | Blender authoring, export, validation and binary policy  |
| [Roadmap](docs/ROADMAP.md)                    | Phase dependencies, deliverables and acceptance gates    |
| [Agent guide](AGENTS.md)                      | Contributor workflow and documentation responsibilities  |

For studio screenshots and the configured-vehicle benchmark, serve the production build on port 4183 and run `npm run configuration:review`. Set `QUICK=1` for screenshots alone. Run `npm run assets:previews` against the same preview after adding a fitted component, then rebuild to include its thumbnail.

With the production preview running on port 4183, `npm run inspection:review` records the walkthroughs and screenshots. Set `BENCH=1` to measure exploded orbits or add `BENCH_AREA=technical` for the technical layers. `REVIEW_DIR` and `STUDY_URL` select the output directory and preview URL.

Choose **Photography** to compose and export a high-resolution JPEG. **Builds** saves the configured vehicle, environment and camera on this browser origin. Select two saved builds for a matched-camera comparison, or share the current build by link. [Phase 6 evidence and reproduction](docs/BUILD_REVIEW.md)
