# Averenne

An original mid-engine supercar and real-time 3D frontend portfolio project by Averenne Automotive. **Averenne SR1 · Performance, refined.**

Phase 0 provides a static React foundation, a verified Blender toolchain entry point and the design and engineering contracts for the first prototype. Open the app to see the responsive identity sheet.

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

The check runs Biome formatting and linting, Vitest, strict type checking, a production build and Playwright against the resulting `dist/` directory. Playwright uses loopback port 4173. Reviewed desktop and mobile Chromium screenshot references were captured on macOS arm64. See [architecture](docs/ARCHITECTURE.md) for baseline review and other hosts.

| Command                              | Purpose                                             |
| ------------------------------------ | --------------------------------------------------- |
| `npm run format`                     | Format supported source and configuration files     |
| `npm run lint` / `npm run typecheck` | Run either static check independently               |
| `npm test`                           | Run unit tests once                                 |
| `npm run build` / `npm run preview`  | Build a static release and serve it locally         |
| `npm run test:e2e`                   | Rebuild and test the release at both viewport sizes |

Blender 5.1.1 is the separate authoring runtime. Run its [headless preflight](docs/ASSET_PIPELINE.md#check-the-authoring-environment) before starting vehicle work. Git LFS applies to future authoring binaries.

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
