# Averenne project specification

Averenne is one of five flagship portfolio projects. Its purpose is to demonstrate original visual design and frontend engineering through one credible vehicle, carefully lit and responsive to interaction. Quality of execution takes precedence over the number of options.

**Manufacturer** Averenne Automotive  
**Vehicle** Averenne SR1, an original boutique mid-engine supercar  
**Tagline** Performance, refined.  
**Direction** Architectural luxury meets motorsport. Refined surfaces, aggressive stance and precise mechanical construction give the vehicle its identity. Deep metallic racing green is the signature launch finish.

## Experience contract

The visitor moves through one continuous exhibition with one persistent vehicle. The current configuration, camera and mechanical state remain available as the visitor changes tools.

Showroom interactions preserve visual continuity. Camera moves interpolate from the current view, scene replacements blend once ready, and tools enter and leave with motion. Manual camera input takes priority during these transitions. Reduced motion applies the destination state directly.

| Interaction       | Visitor can                                                                                                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exhibition        | Skip the introduction, orbit freely, enter presentation and choose a location with its own lighting and architecture.                                                       |
| Components        | Select a visible surface or use the parts index. Change finishes and fitted choices, operate authored mechanical actions, focus the part and undo or redo the current edit. |
| Assemblies        | Separate the active vehicle, choose its exposed components, frame or isolate them and inspect the illustrated technical layers.                                             |
| Camera and Garage | Compose and export the current scene, save and compare local builds, and share a reproducible configuration link.                                                           |

## Constraints and measures of success

- Build the SR1 from scratch in Blender. Use original forms, independently addressable materials and finished mechanical surfaces. Treat aerodynamic diagrams as qualitative design explanations.
- Ship a static browser application. Use free tools and redistributable assets. Native IndexedDB stores named builds locally. The project excludes authentication, checkout, dealerships, pricing, marketing pages and freeform geometry editing.
- Evaluate the portfolio at three distances. A recognizable silhouette reads in a small frame. Travelling architectural reflections reveal continuous bodywork at orbit distance. Close inspection reveals panel depth, correct pivot placement and mechanical construction.
- Preserve interaction on touch and keyboard, respect reduced motion and keep the DOM usable during loading, graphics fallback and recovery. Measure the rendering budgets in [architecture](ARCHITECTURE.md) on named hardware.

## Assumptions to validate

Visual credibility takes priority over physical simulation. The package dimensions and assembly depth in [the vehicle spec](VEHICLE_SPEC.md) are design targets. Target hardware, the final reflection environment, paint implementation and the feasible level of mechanical detail require prototype evidence. The [roadmap](ROADMAP.md) governs when these decisions become production commitments.

The Phase 1 SR1 is provisionally accepted for application development. All exhibition tools consume a prepared, replaceable vehicle definition through the shared engine. The second asset is an architectural test fixture. Final SR1 modelling follows the working inspection and photography tools in Phase 7.
