# Averenne

Averenne is an interactive 3D automotive configurator built around the SR1, an original supercar modeled in Blender. Customize the car, take it apart to explore its mechanical assemblies, then photograph or save the same build in your browser.

**[Open the live showroom](https://averenne.vercel.app/)** · Public release on Vercel

[![Racing-green SR1 in the Architectural showroom](docs/portfolio/current/hero-architectural.jpg)](https://averenne.vercel.app/)

[Engineering case study](docs/PORTFOLIO_CASE_STUDY.md) · [Portfolio stills and walkthrough](docs/portfolio/README.md) · [Mobile showroom](docs/portfolio/current/mobile-showroom.jpg)

## Explore the showroom

| Customize                                                                                         | Inspect                                                                                                                |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| ![Paint and finish controls beside a blue SR1](docs/portfolio/current/configuration.jpg)          | ![The SR1 separated into its mechanical assemblies](docs/portfolio/current/exploded.jpg)                               |
| Select a part on the car or from **Parts** to change paint, wheels, brakes, trim or aero.         | Open **Assemblies** to separate the vehicle, isolate components and explore the chassis in X-ray.                      |
| **Photograph**                                                                                    | **Save and compare**                                                                                                   |
| ![Camera viewfinder framing the SR1 at Coastal Overlook](docs/portfolio/current/photography.jpg)  | ![Garage showing saved SR1 configurations and build actions](docs/reviews/usability/garage-library-desktop.jpg)        |
| Frame the current build in **Camera**, adjust the lens and lighting, then crop and export a JPEG. | Save named builds in **Garage**, compare specifications and share a link that restores the build, location and camera. |

## Engineering highlights

- **One scene and one build.** Configuration, inspection and photography share a persistent 3D canvas. Material and component choices carry across tools and locations. IndexedDB stores named builds, and share links carry a validated snapshot in the URL. [Photography and builds](docs/BUILD_REVIEW.md)
- **Replaceable vehicles and environments.** Typed vehicle definitions bind glTF nodes to materials, part options, cameras and inspection actions. Each environment supplies its own lighting, placement, quality tiers and resource cleanup. The Rill, carrier and Cape Road fixtures exercise these contracts through `/?fixtures`. [Vehicle contract](docs/VEHICLE_CONTRACT.md) · [Environment contract](docs/ENVIRONMENT_CONTRACT.md) · [Asset replacement audit](docs/FINAL_AUDIT.md)
- **Real-time lighting and a bounded render cost.** Physically based materials, filtered environment reflections and planar floor and water reflections give each location its own look. Demand rendering lets the idle scene stop drawing. Meshopt-compressed GLBs, compact asset variants, adaptive pixel density and Architectural’s prefiltered reflections reduce startup and rendering work. The release review measured **31% less cold transfer on desktop and 27% less in the emulated compact profile** on local uncompressed delivery. [Architecture](docs/ARCHITECTURE.md) · [Measurements and test conditions](docs/RELEASE_POLISH.md#performance)

**Stack** · React, TypeScript, Three.js, React Three Fiber, Vite, Zod and IndexedDB. Blender and Python for asset authoring, Vitest and Playwright for testing.

## Run locally

Use Node 26. The repository pins the development version in `.node-version`. The app is static and requires no API keys, accounts or backend. The committed browser assets are sufficient for frontend development.

```sh
npm ci
npm run dev
```

Open the address printed by Vite. The showroom is at `/`, and `/study/` opens the neutral rendering study.

Build and preview the static site locally.

```sh
npm run build
npm run preview
```

## Verify

```sh
npx playwright install chromium
npm run check
```

The quality gate runs Biome formatting and lint checks, TypeScript, Vitest and the desktop and mobile Playwright projects. The visual baselines were captured on macOS arm64. Set `TEST_PORT` if port 4173 is in use.

## Assets and known limits

The [SR1 Blender master](assets/source/sr1/1.6.0/averenne_sr1.blend) and [Python authoring tools](tools/blender/) reproduce the vehicle. Run `git lfs pull` to fetch the native sources for authoring. The [asset pipeline](docs/ASSET_PIPELINE.md) covers export, optimization and reimport. The [asset register](assets/REGISTER.md) credits the project’s original work, Poly Haven inputs and fonts. [Distributed notices](public/licenses/)

Garage records are stored in the current browser for the site’s origin. Mechanical cutaways and airflow are illustrative. Firefox startup can vary with graphics initialization. The release audit leaves sustained physical phone use and spoken VoiceOver verification open. [Release review](docs/RELEASE_POLISH.md) · [Physical-device checklist](docs/PHYSICAL_DEVICE_CHECKLIST.md) · [Deployment guide](docs/DEPLOYMENT.md)
