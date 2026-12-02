# Averenne project specification

Averenne is one of five flagship portfolio projects. Its purpose is to demonstrate original visual design and frontend engineering through one credible vehicle, carefully lit and responsive to interaction. Quality of execution takes precedence over the number of options.

**Manufacturer** Averenne Automotive  
**Vehicle** Averenne SR1, an original boutique mid-engine supercar  
**Tagline** Performance, refined.  
**Direction** Architectural luxury meets motorsport. Refined surfaces, aggressive stance and precise mechanical construction give the vehicle its identity. Deep metallic racing green is the signature launch finish.

## Experience contract

The visitor moves through one continuous experience with one persistent vehicle. Changing a mode preserves the active build and the vehicle's identity. Every mode must earn its place through the quality of its final rendered view.

| Area                 | Visitor can                                                                                                                                                                                                                                                |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Showroom             | Skip the brief introduction, orbit freely, recall camera presets, enter presentation mode and view the car in Architectural, Gallery or Blackbox lighting.                                                                                                 |
| Configuration Studio | Change exterior paint, finish and trim, swap wheels and brakes, vary upholstery and stitching, and choose aero components. Edit custom colour, metallic response, roughness, clearcoat and pearlescence. Relevant edits bring the affected part into view. |
| Inspection           | Operate doors, lights and active aero. Enter the cockpit, inspect surfaces, view engineering and aero overlays, vary exploded separation, select a component and isolate its assembly.                                                                     |
| Creative tools       | Frame and export a photograph with advanced camera controls. Save, duplicate and compare local builds, share a reproducible configuration URL, and undo, redo or reset edits.                                                                              |

## Constraints and measures of success

- Build the SR1 from scratch in Blender. Use original forms, independently addressable materials and finished mechanical surfaces. Treat aerodynamic diagrams as qualitative design explanations.
- Ship a static browser application. Use free tools and redistributable assets. Native IndexedDB supplies local storage when builds arrive. The project excludes authentication, checkout, dealerships, pricing, marketing pages and freeform geometry editing.
- Evaluate the portfolio at three distances. A recognizable silhouette reads in a small frame. Travelling architectural reflections reveal continuous bodywork at orbit distance. Close inspection reveals panel depth, correct pivot placement and mechanical construction.
- Preserve interaction on touch and keyboard, respect reduced motion and keep the DOM usable during loading, graphics fallback and recovery. Measure the rendering budgets in [architecture](ARCHITECTURE.md) on named hardware.

## Assumptions to validate

Visual credibility takes priority over physical simulation. The package dimensions and assembly depth in [the vehicle spec](VEHICLE_SPEC.md) are design targets. Target hardware, the final reflection environment, paint implementation and the feasible level of mechanical detail require prototype evidence. The [roadmap](ROADMAP.md) governs when these decisions become production commitments.

The Phase 1 SR1 is provisionally accepted for application development. All product modes consume a prepared, replaceable vehicle definition through the shared engine. The second asset is an architectural test fixture. Final SR1 modelling follows the working inspection and photography tools in Phase 7.
