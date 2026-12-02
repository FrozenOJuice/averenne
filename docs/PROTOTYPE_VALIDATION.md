# Averenne SR1 · Native prototype review

**Decision.** Retain this design as the Phase 1 prototype. At normal orbit distance the low canopy and rising rear shoulder establish the mid-engine stance. The front blade turning up each fender, the swept door cut feeding a recessed duct and the two rear light ribbons give the car distinct front, side and rear identities. The prototype was provisionally accepted for application development. The [Phase 2 review](RENDERING_VALIDATION.md) includes the matched-camera comparison.

[Open the editable Blender file](../assets/source/sr1/averenne_sr1.blend). It opens at frame 1 with both doors closed. Scrub to frame 48 to see both hinges at full travel. For the lit presentation, render the active camera. For surface inspection, orbit in Material Preview or select one of the named cameras under Studio.

![SR1 in launch paint under the presentation softboxes](reviews/sr1/front_three_quarter.jpg)

## Visual evidence

| Study                                                                                                                                              | What to inspect                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [Front three-quarter](reviews/sr1/front_three_quarter.jpg) and [rear three-quarter](reviews/sr1/rear_three_quarter.jpg)                            | Fender crown, paint depth, open intake throat, engine-cover louvers, stance and diffuser                              |
| [Proportion sheet](reviews/sr1/proportion_sheet.jpg) and [side elevation](reviews/sr1/side_profile.jpg)                                            | True axle spacing, tyre contact, glass-to-body ratio and overhangs                                                    |
| [Front](reviews/sr1/front_ortho.jpg), [rear](reviews/sr1/rear_ortho.jpg) and [plan](reviews/sr1/top_down.jpg)                                      | Bilateral symmetry, width of the optical signatures and taper of the greenhouse                                       |
| [Neutral front](reviews/sr1/neutral_front.jpg) and [neutral rear](reviews/sr1/neutral_rear.jpg)                                                    | Grey body, broad fill and stronger neutral surround reveal the wheel shoulders and intake edges                       |
| [Moving reflection](reviews/sr1/reflection_sweep.mp4), [forward light](reviews/sr1/reflection_a.jpg) and [aft light](reviews/sr1/reflection_b.jpg) | Fixed camera and car. A strip moves 4.8 m along the body, revealing how the shoulder carries and breaks the highlight |
| [Hinge study](reviews/sr1/hinge_study.jpg)                                                                                                         | Glass, crown, mirror and inner card travel with each outer door skin                                                  |

## Changes made at render review

1. The first clay and green renders established the wheel package and cabin position. The opaque windscreen obscured the cockpit and the lights almost disappeared head-on. Trimmed deck surfaces opened a real cockpit aperture. Thin tinted glazing, seat forms and a dashboard established depth. The new optical modules extend onto the fascia.
2. Front and rear initially shared a similar rectangular grille treatment. The front now has swept brake inlets and a shallow central nose. The rear gained a lifted transom, recessed mesh, two shaped exhaust outlets and a finned lower tray. This made the two elevations easier to distinguish at thumbnail size.
3. The side inlet looked painted on in the first side elevation. Trimmed surface strips now form a lip, dark throat and returning fairing. The bonnet channels and door crowns also follow actual mesh boundaries. Warmer cabin upholstery and darker studio illumination reduced the bright patches on the first green study.
4. A full-size green render showed a broken highlight beside the rear wheel. The final generator trims a continuous flank at the wheel opening and adds rows at the near-vertical tangencies. The highlight now follows the shoulder into the rear quarter. The opened-door study also led to fitted inner cards, sill returns and jambs. A true side elevation then exposed daylight above the tyres. Inboard wheelhouse walls now close that sightline. The final liners taper beneath the bonnet to preserve its clean plan view.

[Compare early and final studies](reviews/sr1/development.jpg).

## Native verification

Blender 5.1.1, Apple silicon, metric scene, Cycles Metal on an Apple M1 GPU. The presentation and inspection stills are 1440 × 900 at 48 samples with denoising. The strip sequence uses nineteen 720 × 450 frames. Each view uses a saved camera. The two neutral studies also change the body material and fill lighting.

| Check                  | Evidence                                                                                                                                                                                                                           |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Independent generation | Two fresh factory-startup processes generated identical evaluated inventories. The comparison covers stable IDs, parents, rest matrices, material slots, world-space vertex coordinates rounded to 1 µm and triangulated topology. |
| Saved native file      | Reopened the delivered file in a separate process and repeated the inventory, hinge and socket checks. Blender reported no linked libraries or external file dependencies.                                                         |
| Package                | 4.626 m long, 2.019 m wide excluding mirrors, 2.176 m including mirrors, 1.160 m high. Wheelbase 2.700 m. All four tyres meet Z 0 within 0.1 mm.                                                                                   |
| Hinge and sockets      | The trailing vertex of each door moves outward 1.188 m at 52°. Both return to their closed transforms. Translating each socket 250 mm carries its tyre while the associated caliper stays fixed.                                   |
| Evaluated geometry     | 305 addressable nodes, including 284 renderable objects, 18 vehicle material roles and 376,652 triangles with curves and modifiers evaluated. Studio objects are excluded.                                                         |
| Delivery               | The compressed native file uses the repository's Blender LFS rule. The original scripts, fixed-camera images and compact review media accompany it.                                                                                |

**Revision identifiers**

- Native Blender SHA-256 `d7a32d7f3b776080be814bb6b2b0e60cf23a6e8e445db9f19c63f7ac0c59a61f`.
- Evaluated inventory SHA-256 `34e1590a00086d0f86beace46de994b681d381b56746e4489e69805b2f2caa24`.
- Generator inputs SHA-256 `d0419fcbbafb98edb9315cdd9c77e5ef48850f78cea0f307dca2f7605e3c6a46`. This hashes the entry-point path, a NUL byte and its contents, followed by the same fields for each Python module in `tools/blender/sr1/` in filename order.

The two 1440 × 900 Metal side elevations differed in 550 of 1,296,000 decoded RGB pixels. The largest single-channel difference was 2 on the 0–255 scale and the largest per-channel RMS difference was 0.022. The geometry inventories matched byte for byte.

## Limits and next review

The major shapes hold at the fixed review distances. The trailing sail-to-deck junction, upper corners of the fascias and door-to-quarter shut lines deserve closer highlight tuning before hero closeups. The grille mesh and forked spokes carry disproportionate geometry for their screen size. The native triangle count exceeds the initial mobile target. A delivery tier will need simplified grilles, wheel variants and decimated hidden surfaces.

The cockpit communicates seating position through glass. Upholstery seams, door seals, suspension travel, engine internals and physically tested clearances belong to later modelling. The glass and carbon use prototype shaders. Judge their browser equivalents against the lit and neutral native images before retaining them. The recommended next review is a manual orbit in Blender, followed by camera-matched runtime validation on this revision.
