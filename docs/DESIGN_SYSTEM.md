# Design system

Use architectural space and broad reflections to frame the car. Dark fields, precise alignments and restrained type leave room for the SR1's stance and finish to carry the image. The Phase 0 identity sheet establishes this hierarchy in ordinary HTML and CSS.

## Tokens and type

The canonical tokens live in `src/styles.css` under Tailwind's `@theme`. Changes to them require a check against the actual background and new reference images when intentional.

| Token        | Value     | Role                                                     |
| ------------ | --------- | -------------------------------------------------------- |
| Obsidian     | `#141719` | Primary surface and dark edge of the architectural field |
| Titanium     | `#A7A9A8` | Metadata and secondary text on dark surfaces             |
| Ivory        | `#E3DDD3` | Primary text and high-visibility focus indication        |
| Racing Green | `#234638` | Signature field and sRGB reference for the launch paint  |

Instrument Serif regular sets the display name, with italic for the tagline and compact showroom model signature. Use the locally bundled Latin subset. Compact system monospace sets the foundation's technical labels. Use sentence case and an easily scanned system sans for future operation names, values and instructions. Give sliders explicit units. Translate the paint swatch to a lit PBR material and judge it under neutral light before matching it in the showroom.

## Composition and controls

Use one dominant subject per view. The shell uses a fluid 20–88 px outer inset, a single hairline and generous breathing room. At narrow widths the manufacturer mark wraps. Start component spacing at 4, 8, 12, 16, 24 and 32 px. Panels should sit on an opaque or sufficiently dark surface so that a white reflection passing behind them cannot erase labels.

When controls arrive, share the same focus ring, button states and value readouts across modes. Use semantic buttons for actions, labelled native ranges for continuous values and radio groups for exclusive selections. Every swatch has a name, selected state and visible non-colour cue. Anchor the desktop inspector to the stage edge and use an accessible sheet on narrow screens. Keep the subject and the close control visible when the viewport shrinks or text zooms.

## Interaction acceptance

- Aim for WCAG 2.2 AA. Check normal text at 4.5:1, large text and meaningful graphical control boundaries at 3:1. Provide a visible focus indicator and generous touch targets, aiming for 44 × 44 CSS px.
- Offer semantic equivalents for canvas picking, orbit presets and draggable separation. Dialogs and sheets have names, a logical tab order, Escape dismissal and focus restoration. Announce completed configuration changes succinctly.
- Respect `prefers-reduced-motion` in CSS and the animation controller. Start at the intro's final frame, snap between camera poses and present exploded endpoints directly when requested. Keep skip and interrupt actions available in the normal-motion path. The foundation itself is static.
- Review at 320 CSS px, at desktop size and with 200% text zoom. Check clipped content, horizontal overflow, readable labels, touch conflicts and focus visibility. Use both keyboard walkthroughs and screenshot comparisons as controls appear.

The Phase 2 rendering study uses a neutral grey stage, responsive control column and native focusable inputs. At narrow widths the controls follow the vehicle. A canvas keyboard path supports orbit and zoom. The two motion endpoints and all preset views remain available with reduced motion.

## Showroom

The manufacturer wordmark and mode status occupy a dark header. A 92 px desktop rail holds the italic Instrument Serif vehicle selector, three named photographic swatches and the perspective controls. Each swatch samples a feature of the actual room. The middle of the viewport stays clear during exploration. On phones the environment choices span the lower row. Configure opens the vehicle-defined studio when available. Inspect opens the supported inspection experiences for the active vehicle. The selected environment has an enclosing keyline and a pressed state. The perspective selector retains native keyboard and touch interaction with a visible label sized to the selected name. Camera reset and all room choices have at least 44 × 44 px targets at the reference sizes. The canvas supports arrow keys and +/−, pointer orbit, wheel zoom and touch pinch.

The first visit pairs a 1.75-second camera arc with a moving key light and rising exposure. Skip is available during both loading and the reveal. Presentation hides the rails. Pointer movement or touch reveals the exit action, keyboard focus reveals it for keyboard users, and Escape restores the controls.

## Configuration Studio

An ivory side panel gives the selected category a serif heading. Material swatches identify colour, named finish buttons expose the preset, and component thumbnails show the real fitted geometry. The selected state combines an outline or underline with a semantic pressed state. Advanced parameters use labelled native sliders and visible values. On phones, the sheet scrolls independently and collapses to leave more of the vehicle visible. View controls opens the showroom rail. Selecting a part recalls its detail camera. Orbit and keyboard input immediately take control.

## Inspection

The persistent stage shares its right rail with an inspection index. Four named experience buttons remain reachable while scrolling the panel. Assembly selection exposes its description, fitted parts and visibility controls. The separation percentage is also a native keyboard-operable slider. Pointer and touch gestures distinguish a tap from orbit. In the cockpit, dragging or pressing the arrows changes sightline around a fixed eye position. On phones the rail becomes a collapsible sheet. Reduced-motion playback moves to the requested endpoint.

## Photography and builds

The photo rail keeps the view interactive, with labelled focal length, EV and reflected light above the export controls. The live preview uses deep focus. Shallow focus applies to the exported image. Presentation and the collapsible phone panel provide clear views of the composition.

The build library separates actions on the working configuration from actions on a named record. The selected record has a visible keyline and pressed state. A/B buttons name both builds and the differences list pairs their values under the same component or material. Both candidates share a single shot and room for direct comparison.
