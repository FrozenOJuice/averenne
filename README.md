# Averenne

![Racing-green SR1 in the Architectural showroom](docs/portfolio/hero.jpg)

An automotive design studio that runs entirely in the browser. Start with the SR1 in a concrete pavilion, change its paint and fitted components, pull the car apart, then bring it back together for a photograph. The same vehicle, configuration and camera carry through the experience.

[Engineering case study](docs/PORTFOLIO_CASE_STUDY.md) · [Portfolio stills and films](docs/portfolio/README.md) · [Release and deployment guide](docs/DEPLOYMENT.md)

## Inside the studio

| Mode        | What to try                                                                                                                                                             |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Showroom    | Orbit the car, switch between the pavilion, Gallery and Blackbox, then enter presentation mode.                                                                         |
| Configure   | Compare racing green with Atlantic Blue under the same light. Adjust clearcoat, fit different wheels or change the cabin trim. Undo a whole slider gesture in one step. |
| Inspect     | Open a door, enter the cockpit, scrub the assembly separation slider and isolate the powertrain.                                                                        |
| Photography | Set focal length, exposure and focus, then export a JPEG at up to 3840 pixels on its long edge.                                                                         |
| Builds      | Save a named build locally. Duplicate it, compare two builds at a matched angle or open its share link in a fresh browser.                                              |

![Configuration Studio with Atlantic Blue paint](docs/portfolio/configuration.jpg)
![SR1 separated into its mechanical assemblies](docs/portfolio/exploded.jpg)

## How it works

React and TypeScript own the interface and serializable build history. Three.js and React Three Fiber own lighting, GPU resources, camera motion and the scene graph. Zod validates vehicle definitions and incoming build data. IndexedDB holds the local library. Vite produces a static distribution with locally served fonts, textures and models.

A vehicle definition maps logical material slots, variant sockets, cameras and inspection actions to prepared glTF nodes. An environment registration supplies placement, camera limits, lighting, quality-tier resources and disposal. The SR1 is the public car. Use `/?fixtures` for the Rill, carrier and Cape Road, or `/study/` for the neutral rendering harness. [Vehicle contract](docs/VEHICLE_CONTRACT.md) · [Environment contract](docs/ENVIRONMENT_CONTRACT.md) · [Replacement walkthrough](docs/ASSET_REPLACEMENT.md)

Demand rendering lets a stationary scene stop drawing. Meshopt-compressed assets, compact geometry, adaptive pixel density and a prefiltered reflection map balance vehicle detail with startup cost. On the tested M1 MacBook Air, the accepted desktop orbit measured 60 fps and 16.7 ms at p95. Compact emulation used 5.98 MB on a cold local load. [Test conditions and measurements](docs/PRODUCTION_READINESS.md)

## Run locally

Use Node 26 (`.node-version` pins the development version) and npm. A frontend checkout can skip Git LFS downloads. Blender authoring requires the full LFS assets.

```sh
npm ci
npm run dev
```

Open the address printed by Vite. To review the production build, run `npm run build` and `npm run preview`. The app needs no accounts, API keys or backend.

## Verify

```sh
npx playwright install chromium
npm run check
```

The gate runs formatting, lint, strict TypeScript, Vitest, a production build and desktop/mobile Playwright projects. Its visual references were captured on macOS arm64. Set `TEST_PORT` if port 4173 is in use. [Architecture and test conventions](docs/ARCHITECTURE.md)

## Source assets and limitations

The [Blender master](assets/source/sr1/1.4.0/averenne_sr1.blend) and [Python authoring tools](tools/blender/) reproduce the SR1. Run `git lfs pull` before editing native sources. The [asset pipeline](docs/ASSET_PIPELINE.md) describes preflight, export, optimization and reimport. The [asset register](assets/REGISTER.md) credits the original models, Poly Haven CC0 inputs and Instrument Serif. Distributed notices are under `/licenses/`.

Firefox first render varies substantially on the tested Mac. Spoken VoiceOver output and sustained use on physical phones remain unverified. Local builds belong to their browser origin. Mechanical cutaways and airflow are illustrative. [Physical-device checklist](docs/PHYSICAL_DEVICE_CHECKLIST.md)
