# Deploying Averenne to Vercel

**Candidate status.** Ready for an authorized portfolio preview. The [release-polish review](RELEASE_POLISH.md) verifies the current local static candidate. Firefox cold-start variance, physical handsets, spoken screen-reader checks and hosted delivery remain open for public promotion.

## Before uploading

1. Select the reviewed repository revision and install Node 26. Run `npm ci`, `npx playwright install chromium` and `npm run check`. The clean output is `dist/`. Native Blender and large-file downloads are needed for authoring only.
2. Confirm the two HTML files, `favicon.svg`, `social-preview.jpg`, `licenses/`, fingerprinted bundles and registered models are in `dist/`. Keep portfolio videos and historical evidence in Git documentation. Verify the artifact media with `node tools/audit/portfolio.mjs docs/portfolio/current --verify` before using the current collection.
3. Use the repository root, the Vite preset, Node **26.x**, install command **npm ci**, build command **npm run build**, and output directory **dist**. The repo supplies these build settings through its package engine and Vercel configuration. Enable Vercel’s automatically exposed system environment variables so the build can emit an absolute Open Graph image URL. No application secrets are required. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Supported Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

## Authorized preview and promotion

From the reviewed repository root, with a current authenticated Vercel CLI:

```sh
vercel link
vercel deploy --target=preview
```

Choose the intended account and project when linking. Use the printed deployment URL for the checks below. When production release is separately approved, build for the production environment without assigning domains, verify that deployment, then promote its exact URL:

```sh
vercel deploy --prod --skip-domain
vercel promote <verified-production-deployment-url>
```

Record the revision, both deployment URLs and the previous production deployment before promotion. On a regression, restore the prior known-good production deployment with the dashboard’s Instant Rollback action and retest the production domain. On a first release there is no previous deployment to restore. [Vercel CLI deploy](https://vercel.com/docs/cli/deploy) · [Promotion](https://vercel.com/docs/cli/promote) · [Instant rollback](https://vercel.com/docs/instant-rollback)

## Post-deployment checklist

- [ ] Open `/`, `/study` and `/study/` directly. Both intended entry points render. A missing GLB, an unknown page and `/__qa/native.html` return 404. The public selector opens on the SR1. `/?fixtures` still exposes the development cars and Cape Road.
- [ ] Inspect response headers for the HTML and a real JS, GLB and KTX2 URL from Network. HTML should revalidate. Fingerprinted assets and versioned model URLs carry a one-year immutable policy. Never overwrite a published model revision in place.
- [ ] Request a JS bundle with `curl -sSI -H 'Accept-Encoding: br, gzip' <bundle-url>`. Check its content type and negotiated encoding. Vercel handles compression by MIME type. Avoid forcing an encoding on precompressed images and binary assets. [Vercel compression](https://vercel.com/docs/how-vercel-cdn-works/compression)
- [ ] Check HTTPS, `nosniff`, the referrer policy, frame-ancestor restrictions and disabled camera, microphone and geolocation access. Inspect the returned HTML as a crawler. Its absolute social image should be a publicly accessible 1200 × 630 JPEG and the favicon should render. Preview protection may require repeating the crawler test on the public domain. [Header configuration](https://vercel.com/docs/project-configuration/vercel-json)
- [ ] Exercise the showroom, Parts, Assemblies, Camera and Garage. Change paint, undo and redo, disassemble, restore, orbit and export a JPEG. Save and reopen a build on the same host. Open its share URL on a second device without local state and exercise an invalid fragment. Builds saved on localhost or another preview origin have separate IndexedDB stores.
- [ ] Perform the [physical phone walkthrough](PHYSICAL_DEVICE_CHECKLIST.md) on iOS and Android, including orientation, background recovery, clipboard and OS download destinations. Check the live domain after promotion.

## Local verification record

See the [final experience audit](FINAL_AUDIT.md#verification-and-release) for the current public shell, clean-source build, three browser-engine journeys and isolated asset registration. The fixture sources and the portfolio recordings stay outside `dist/`.

### Earlier release verification

The Phase 8C release passed 18 unit and 54 Chromium browser tests, including desktop/mobile visual comparisons, fallback recovery, build migration, share links and fixture replacement. A local Git clone with LFS smudging disabled, overlaid with the pending release files, installed from the lockfile and reproduced all 46 distribution files byte for byte. A simulated Vercel preview build emitted the absolute social card URL in both HTML entries. The configuration passed instance validation against Vercel’s published JSON schema. Edge headers, domain assignment and actual promotion remain hosted checks.

Playwright WebKit 27.2 completed the five-mode journey, image download and build restore with zero page exceptions. Chromium reported no horizontal overflow or clipped controls in 30 mode and viewport combinations. The local static server returned all 46 files byte for byte. Missing geometry and the QA harness returned 404. Earlier native Safari and Firefox results remain in the [browser audit](PRODUCTION_READINESS.md).

The repository review retained the four LFS-managed Blender masters and the authoring and replacement fixtures. The working tree text scan found no local home-directory paths, private-key headers or GitHub personal-token patterns. The decompressed Blender masters contained no local home-directory paths. This review covers the prospective release tree; publishing older Git history is a separate disclosure decision.
