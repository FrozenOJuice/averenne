# Averenne portfolio collection

Use the [current collection](current/) for publication. It was captured from a fresh production build of the release-polish working tree on `main`. The [capture manifest](current/manifest.json) records the exact base commit, runtime source digest, SR1 1.6.0 definition and geometry digest, production artifact digest, browser versions and media digest. The Blender master and shipped vehicle geometry are SR1 1.6.0. The current build adds runtime cockpit surface detail to that revision.

| Collection    | Contents                                                                                                                                 |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Showroom      | [Architectural](current/hero-architectural.jpg), [Gallery](current/hero-gallery.jpg), [Coastal Overlook](current/hero-coastal.jpg)       |
| Configuration | [Pearlescent paint](current/configuration.jpg), [advanced material](current/advanced-material.jpg), [driver’s seat](current/cockpit.jpg) |
| Inspection    | [Full separation](current/exploded.jpg), [second angle](current/exploded-quarter.jpg), [X-ray](current/x-ray.jpg)                        |
| Photography   | [Viewfinder](current/photography.jpg), [Architectural JPEG](current/photo-architectural.jpg), [Coastal JPEG](current/photo-coastal.jpg)  |
| Mobile        | [Showroom](current/mobile-showroom.jpg), [wheel editor](current/mobile-configuration.jpg), [inspection](current/mobile-inspection.jpg)   |
| Journey       | [Showroom → configuration → disassembly → reassembly → JPEG download](current/showroom-journey.mp4)                                      |

Desktop stills use a 1600 × 1000 Chromium viewport with 1.5× device scale. Mobile stills use an emulated 390 × 844 WebKit viewport with 2× device scale. The stills use reduced motion. The silent 1440 × 900 H.264 film uses normal motion in Chromium. The two photographs are actual 3840-pixel long-edge downloads from the in-app review.

## Reproduce and verify

Use the pinned Node version, Playwright Chromium and WebKit, and FFmpeg on `PATH`. Run from the repository root.

```sh
npx playwright install chromium webkit
node tools/audit/portfolio.mjs docs/portfolio/current
node tools/audit/portfolio.mjs docs/portfolio/current --verify
```

The tool builds in scratch, serves the artifact on loopback, checks the featured definition in the running app, and writes the permanent media after the capture succeeds. It rejects runtime edits made during capture. The verification command fails if tracked or new runtime inputs or the listed media differ from the manifest. With an uncommitted release candidate, the runtime digest identifies the captured source more precisely than the base commit.

[Engineering case study](../PORTFOLIO_CASE_STUDY.md) · [Current acceptance and release limits](../RELEASE_POLISH.md)

Media elsewhere in this directory document the earlier Phase 8C review. The current case study and collection link to the release-polish captures above.

The 1200 × 630 [site share card](../../public/social-preview.jpg) is cropped from the Architectural hero. Rebuild the artifact after refreshing the share card and verify the collection against that final source.
