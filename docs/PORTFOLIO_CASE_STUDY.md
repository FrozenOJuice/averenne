# Averenne · One car, one exhibition

![Averenne SR1 in the architectural pavilion](portfolio/hero.jpg)

A visitor can select a wheel, see that wheel move away from the chassis in an exploded view, reassemble the car and photograph the same build. Achieving that continuity was the central engineering problem. Five visually similar viewers would have been easier to build in isolation. They would also have created five places for the fitted vehicle, camera and materials to disagree.

## Designing around the car

The opening view uses deep racing green against honed stone. The arcade gives the paint long reflections and establishes the vehicle’s scale. Gallery provides a neutral reference for material work. Coastal Overlook places the car on a hillside turnout above the bay. Its photographic horizon and nearby road geometry supply the paint reflections. The car itself opens configuration and mechanical actions. Location, Assemblies, Camera and Garage appear as temporary instruments. On narrow screens, component controls dock beneath the scene.

## Turning authored geometry into a product

Blender Python builds the SR1 as independent body panels, moving parts and mechanical assemblies. The export pipeline preserves stable identifiers, local pivots and variant sockets, then produces standard and compact Meshopt-compressed GLBs. A definition associates those assets with named choices such as a wheel design or paint slot. The UI enumerates what the active vehicle supports. The single-seat Rill and limited carrier fixture exercise different layouts and capability sets through the same code. I added a three-wheel utility trike and a freight yard in an isolated copy to test an unseen hierarchy, a new material vocabulary, different camera and room settings, and a smaller action set. Registration changed the two catalogs and added the room provider. Saved builds survived the room revision and reported a fallback when it was retired. Old share links pass through version and capability validation when restored. [Asset replacement evidence](FINAL_AUDIT.md#extensibility-trial)

![Paint controls and their result under gallery lighting](portfolio/configuration.jpg)

A configuration is a serializable set of choices. Changing a material updates its live renderer binding, while changing a component selects geometry at its fitted socket. One slider drag enters history as one edit. Builds can therefore compare two configurations using a single renderer and matched framing. Fast switching gives the viewer a consistent angle and avoids paying for two simultaneous WebGL scenes.

## Taking the car apart

Inspection inserts temporary transform groups at vehicle-defined separation nodes. Each assembly evaluates its local offset from the current slider fraction. Nested offsets compose down the hierarchy, so a wheel can travel with its suspension before separating from it. Reversing playback evaluates the same positions in reverse. Exiting inspection restores the fitted geometry, visibility and materials. The component list provides a keyboard alternative to selecting small parts directly in 3D.

![Installed components in the exploded view](portfolio/exploded.jpg)

The mechanical geometry communicates relationships. The airflow curves illustrate a path around the body. Neither supplies engineering validation. [Inspection walkthrough](INSPECTION_REVIEW.md)

## Choosing where to spend a frame

The renderer works in linear light, tone maps the image and renders on demand. Compact tiers reduce geometry and shadow resolution. Baking the pavilion’s filtered reflections moved work off the first frame and reduced resident shader programs from 30 to 23. The cost is roughly 1.54 MB of additional cold transfer. The accepted front and rear views matched pixel for pixel after the change.

The Phase 8B.1 desktop orbit reached 60 fps at 16.7 ms p95 on an M1 MacBook Air. A 301-second test completed 260 room and mode cycles and 44 exports with stable sampled renderer resource counts. Firefox startup proved a different problem: a slow first launch spent 11.60 seconds creating WebGL and 21.09 seconds waiting on program queries. Three fresh-profile final runs ranged from 4.63 to 18.49 seconds. Steady orbit performance alone would have missed that first-visit cost. [Raw measurements and methodology](PRODUCTION_READINESS.md)

## What is ready to show

The application runs from static files with no service credentials. Browser tests exercise material changes, reversible inspection, still export, persistence, migration and error recovery. The portfolio accepts the measured Firefox variability and outstanding spoken VoiceOver verification. Mobile captures use emulation. Real handset thermals, OS downloads and hosted cache behavior still require hands-on verification. [Recorded interactions](portfolio/README.md) · [Measured release audit](FINAL_AUDIT.md#verification-and-release) · [Deployment checklist](DEPLOYMENT.md)
