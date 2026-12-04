# Prepared environments

The first entry in the environment catalog opens on arrival. Each entry supplies its own identity, display name, revision, selector image and preparation function. The same entry reaches the showroom selector, camera controller and scene host. A vehicle keeps its own coordinate system, configured geometry and camera presets. [Typed interface](../src/environments/contract.ts) · [Registered rooms](../src/environments/catalog.ts)

## Add or replace a room

Room builders can return a `foreground` list of single-material meshes such as piers, rails and wall sections. In the spatial showroom these meshes fade only when they block a sightline to a visible part of the vehicle. Keep floors and backgrounds separate from this list so a cutaway preserves the scene around the car.

1. Prepare the room around the vehicle origin in metres, with +Y up and +Z forward. Include a selector image and a list of local image URLs for each tier. Record the provenance of new assets in the asset register. The built-in pavilion uses separate panorama resolutions and shared concrete textures.
2. Supply a builder that receives the active vehicle bounds, renderer, scene, quality tier and decoded images in declaration order. Build the room, assign its background, and install the lights and prefiltered reflection map. The existing arcade, rotunda and sweep builders demonstrate floor placement at the tyre plane, overhead cutaway and scaling from vehicle size and camera distance. A new design can supply its own builder.
3. Set reference vehicle length and camera distance, orbit distance multipliers and maximum polar angle. Declare key and sky colour, key power, reflection intensity, exposure, shadow radius and strength. Each tier sets shadow and reflection resolution. Optional exponential fog belongs to the environment lifecycle. A new builder consumes its own rig settings in the same units as its asset preparation.
4. Return an instance with an optional per-frame callback and a required disposal function. Remove owned scene objects, release GPU render targets, lights, textures, geometry and materials. The host restores the previous exposure, fog, background, reflection assignment and shadow update mode. Decoded source images can stay in the loader cache for revisits.
5. Add the entry to the catalog. To replace an existing room, retain its ID and update its revision and asset references. The selector and runtime pick up the registered entry. Run the replacement test, switch rooms repeatedly on both vehicles and tiers, then capture the new room under the existing frame, draw and transfer budgets.

The [isolated Freight Court trial](FINAL_AUDIT.md#extensibility-trial) added, replaced and retired a room against an existing share, with only a provider and a catalog entry in application source. The lifecycle test registers an unrelated courtyard, mounts it through the same function as the production host, and verifies that removal releases the courtyard while preserving the vehicle, fog and renderer exposure. The browser suite checks real room switches with an edited car, manual camera ownership and stable GPU resource counts. [Replacement test](../src/environments/lifecycle.test.ts) · [Production host](../src/engine/ShowroomRoom.tsx)

## Built-in revision 2

All three entries retain their stable IDs and use revision 2 selector images. The pavilion, rotunda and photographic sweep each supply their own key, exposure, negative fill and diffusion panels. Capture-only panels use scene-linear radiance. They are filtered once on mount. The provider owns the panel geometry, materials, local maps and cube target. Its frame callback only handles the existing introduction, overhead cutaway and backdrop positioning.

The requested cube face sizes are 256 and 128 pixels. The pinned Three.js PMREM implementation clamps both to 256. Compact uses a 1024-pixel shadow map, 256-pixel contact mask, lower display density and the smaller vehicle and landscape assets. The gallery generates a seeded 256-pixel paving texture at preparation. The water channel reuses the pavilion probe. The [lighting review](LIGHTING_REVIEW.md) records the measured cost, replacement checks and remaining approximation.

Cape Road uses the stable ID `high_pass`. Its revision 2 replaces the validation mountain bowl while preserving saved room selections. [Outdoor provider and replacement evidence](ASSET_REPLACEMENT.md)

An optional `fixture: true` registration limits a room to the development and measurement selectors. A restored build can still select that room by stable ID. Cape Road exercises this path.

## Prepared reflections

A tier can register a fingerprinted `reflectionMap` alongside its image list. The showroom starts both loads together. The loader decodes the six linear RGBA16F faces and their roughness levels from a DEFLATE-compressed KTX 2 file. Each mounted room receives a factory for its own GPU texture. Disposing a room releases that texture. The loader keeps the decoded pixels for revisits. A failed request or a damaged mip chain follows the showroom’s Retry path.

Architectural bakes its fixed light rig before shipping. Run `node tools/environments/bake-reflection.mjs` from the repository root after changing its lights, textures, capture geometry or Three version. The command uses local Vite and Playwright Chromium, reads every actual mip from the authored rig, and writes the two tier files. The pinned Three generator rounds the compact request up to a 256 px face. Both files preserve that resolution and the six roughness levels through 8 px. Their panorama inputs still differ by tier. Other rooms can continue generating reflections from their own scenes. Changes to the file contents change the URL during the next Vite build.

A registration can supply an optional `exhibitionPreview` image. The location gallery falls back to the registered `preview`. The room context’s optional `detail` flag opts into higher anisotropic filtering for supported floor and wall textures. The older room bake and classic regression fixture continue to use the original defaults.

## Current public rooms

The public providers register Architectural, Gallery and Coastal Overlook. The coastal provider occupies the stable `blackbox` identity. A saved build or share link choosing the previous photographic studio now opens on the coastal road. New captures record the same stable location identity. Cape Road retains its separate fixture ID.

Coastal Overlook revision 4 stages the car in a paved turnout. The turnout tapers into the shoulder beside a two-lane carriageway. Two solid lines mark its edges, and the dashed centreline follows the same bend between equal 3.4 m lanes at the reference scale. The hillside blends into the outside shoulder.

The public orbit limits scale with the vehicle's longest dimension. Architectural and Coastal Overlook allow 4.4 times that dimension, and Gallery allows 2.65 times. Gallery uses a shorter limit to preserve the enclosed room framing. Architectural includes its pines in the foreground cutaway so they can fade when a wide orbit puts them in front of the car.

Architectural serves a 6144-pixel alpine panorama on standard and 3072 on compact. Coastal uses an 8192- or 4096-pixel panorama with a matching local probe. Its scanned roadway and rock surfaces stay attached to world geometry during an orbit. Gallery and the pavilion pool each allocate one filtered planar reflection target, 640 px on standard or 288 px on compact. The room disposes that target on unmount. Ripples advance on rendered frames with motion enabled. Room switches await destination textures within the interface transition so the outgoing canvas remains visible during loading. [Asset preparation and visual review](SURFACE_REFINEMENT.md)
