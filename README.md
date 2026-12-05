# Averenne

![Racing-green SR1 in the Architectural showroom](docs/portfolio/current/hero-architectural.jpg)

An automotive design studio that runs entirely in the browser. Start with the SR1 in a stone pavilion, change its paint and fitted components, pull the car apart, then bring it back together for a photograph. The same vehicle, configuration and camera carry through the experience.

[Engineering case study](docs/PORTFOLIO_CASE_STUDY.md) · [Portfolio stills and films](docs/portfolio/README.md) · [Current release checks](docs/RELEASE_POLISH.md) · [Release and deployment guide](docs/DEPLOYMENT.md) · [Final audit and asset authoring](docs/FINAL_AUDIT.md)

## Explore the exhibition

Click or tap the car to reveal the controls for that part. **Parts** opens the categorized list and optional hotspots. Use the back arrow in a part’s controls to return to the list. **Location** changes the lighting and setting. **Assemblies** separates the car and exposes its mechanical layers. **Camera** photographs the current scene, including an open door or exploded assembly. **Garage** stores and compares versions of your specification.

Drag to orbit, right-drag to pan, and scroll or pinch to change camera distance. With the viewport focused, use the arrow keys to orbit, Shift and the arrow keys to pan, and Home to restore the opening view. **Camera → Framing → Recenter** performs the same reset. Focal length changes perspective while keeping the subject’s size at the orbit target.

[Desktop exhibition](docs/portfolio/current/hero-architectural.jpg) · [Phone layout](docs/portfolio/current/mobile-showroom.jpg) · [See it in motion](docs/portfolio/README.md) · [Current controls and screenshots](docs/DESIGN_SYSTEM.md)

## How it works

React and TypeScript own the interface and serializable build history. Three.js and React Three Fiber own lighting, GPU resources, camera motion and the scene graph. Zod validates vehicle definitions and incoming build data. IndexedDB holds the local library. Vite produces a static distribution with locally served fonts, textures and models.

A vehicle definition maps logical material slots, variant sockets, cameras and inspection actions to prepared glTF nodes. An environment registration supplies placement, camera limits, lighting, quality-tier resources and disposal. The SR1 is the public car. Use `/?fixtures` for the Rill, carrier and Cape Road, or `/study/` for the neutral rendering harness. [Vehicle contract](docs/VEHICLE_CONTRACT.md) · [Environment contract](docs/ENVIRONMENT_CONTRACT.md) · [Add a vehicle](docs/FINAL_AUDIT.md#adding-a-vehicle-from-scratch) · [Add an environment](docs/FINAL_AUDIT.md#adding-an-environment-from-scratch)

Demand rendering lets a stationary scene stop drawing. Meshopt-compressed assets, compact geometry, adaptive pixel density and a prefiltered reflection map balance vehicle detail with startup cost. The final audit records cold transfer, steady orbit, resource counts after room switches, and the test conditions for desktop and emulated compact profiles. [Measurements](docs/FINAL_AUDIT.md#verification-and-release)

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

The gate runs formatting, lint, strict TypeScript, Vitest, a browser-test build and desktop/mobile Playwright projects. Its visual references were captured on macOS arm64. Set `TEST_PORT` if port 4173 is in use. [Architecture and test conventions](docs/ARCHITECTURE.md)

## Source assets and limitations

The [Blender master](assets/source/sr1/1.6.0/averenne_sr1.blend) and [Python authoring tools](tools/blender/) reproduce the SR1. Run `git lfs pull` before editing native sources. The [asset pipeline](docs/ASSET_PIPELINE.md) describes preflight, export, optimization and reimport. The [asset register](assets/REGISTER.md) credits the original models, Poly Haven CC0 inputs and Instrument Serif. Distributed notices are under `/licenses/`.

Firefox first render still varies with graphics initialization on the tested Mac. The current [release review](docs/RELEASE_POLISH.md) records the transfer, cold start and browser checks. Spoken VoiceOver output and sustained use on physical phones remain unverified. Local builds belong to their browser origin. Mechanical cutaways and airflow are illustrative. [Physical-device checklist](docs/PHYSICAL_DEVICE_CHECKLIST.md)

Revision 1.6.0 rebuilds the bonnet and front arches. See the [matched exterior renders, steering sweeps and current showroom photographs](docs/SR1_GEOMETRY_REVIEW.md).

See the [matched showroom and native surface comparisons](docs/SURFACE_REFINEMENT.md) for SR1 revision 1.5.0 and the three current locations.
