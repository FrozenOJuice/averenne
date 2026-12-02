# Averenne design system

The model name and the car establish the hierarchy. The same canvas stays mounted as the visitor moves from the showroom to a wheel finish, an assembly, a photograph or a saved build.

## Composition

At 1120 CSS pixels and wider, the left model rail holds the marque, model selector, five modes and Present. The room and camera dock sits directly under the scene. An open studio occupies the full right edge and scrolls independently. The selected mode has an ivory field, a dark icon and an accessible current-page state.

Below 1120 pixels, the model and presentation controls move into a short masthead. Five labelled destinations remain at the bottom, above the device safe area. Studio controls open in a sheet up to 43% of viewport height in portrait. Collapse enlarges the stage. Views trades the sheet content for the room and perspective controls. In short landscape windows at least 580 px wide, an expanded editor moves beside the car to preserve usable vehicle height. The touch layout also applies to a narrow desktop window. At very small widths utility icons retain their accessible names and native tooltips.

## Type, colour and rhythm

| Element                       | Treatment                                                                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Model signature               | Locally bundled Instrument Serif italic. Fluid desktop size, compact masthead on touch layouts.                                                              |
| Panel and material headings   | Instrument Serif regular. Section titles use tighter spacing than the surrounding controls.                                                                  |
| Navigation, labels and values | System sans in sentence case. Most controls use 14–15 px. Mode names remain visible down to 320 px. Numeric readouts use tabular figures and physical units. |
| Main rail and dock            | Forest `#142C24` and charcoal green `#19231E`, with ivory `#F6F3E9` type.                                                                                    |
| Editing surfaces              | Warm paper `#F3F0E7`, ink `#1C3027` and racing green `#224432` for choices and primary actions.                                                              |
| Spacing                       | 4–8 px between related controls, 12–20 px between groups, fluid panel insets of 18–32 px on desktop.                                                         |

Shell tokens live in `src/showroom/showroom.css`. Panel controls share `src/configuration/studio.css`. Instrument Serif and the foundation palette are defined in `src/styles.css`. Mode-specific styles cover the build library, photography and inspection. There is no network font request.

## Controls and feedback

- Use a labelled button for an action, native radio inputs for configuration categories, named pressed buttons for swatches and parts, and native selects for long choice lists. The outline around selected paint samples stays visible against both light and dark finishes. Component choices pair a fitted preview with a full name.
- Sliders show the current value and unit. Drag and keyboard edits use the same state path. Group related edits into one undo transaction. Undo and Redo stay in the configuration and build footers. Category reset and complete reset are distinct actions with disabled states.
- The four editing modes share a panel heading, scroll region, responsive toggle and footer. The toggle identifies its region and expanded state. Escape from the sheet returns focus to Expand. Escape from view controls or presentation returns focus to its trigger. Focus rings use light ink on the rail and dark green on paper.
- Destructive build deletion uses a named inline confirmation with Cancel. Renaming stays next to the selected record. A modal would require a name, initial focus, focus containment, Escape and focus restoration. The current flows use the persistent stage and inline controls.
- Hover, focus, selected, unavailable and busy states serve different purposes. Pair symbols with text where space allows. Icon-only utilities carry a name and tooltip. Buttons and sliders have a minimum 44 px interaction height. Avoid using an underline alone for an action.
- Completion, clipboard fallback, renderer retry, quota and export errors use readable inline status text. Keep the working configuration available when a storage or capture operation fails.

## Mode conventions

**Showroom.** Present the SR1 on the public route with Architectural, Gallery and Blackbox. Room choices use photographic samples. Changing a room retains the camera and configured vehicle. The model selector appears interactive when there is a choice. Development assets and historic links follow the same controls.

**Configure.** Show every category supported by the active vehicle together. Within a category, lead with the material or part, show named finishes and expose numeric properties under Advanced material. Category changes recall the vehicle's detail camera. A manual orbit takes control immediately.

**Inspect.** Offer supported experiences in a visible index. Interactive components display their state. Selection brings the description and relevant actions ahead of the component index. The separation percentage and reversible playback share one section. Technical layers identify illustrative airflow.

**Photography.** Use one perspective selector. Keep focal length, exposure and reflected light with the camera, and group output focus and size under Export settings. Export JPEG stays in the panel footer and announces the result. Shallow focus applies to the exported still.

**Builds.** Show a JPEG taken at save time beside each new build. Older records use their saved material colours. Separate save/share from operations on the selected record. Compare A and B in one viewport with a common camera and environment. Pair each changed component or material value in reading order. The share field stays selectable when clipboard access is unavailable.

## Motion and validation

Use brief colour transitions for controls. The first visit has a skippable reveal, with the existing interruptible camera and lighting transitions. Reduced motion removes control easing, snaps camera moves and resolves disassembly playback to its endpoint. The canvas supports pointer orbit, touch pinch, arrow keys and zoom keys.

Review changes on the running app at desktop, portrait tablet and phone sizes. Check narrow widths, short viewports, keyboard focus, reduced motion, zoom-equivalent layouts, overflow and renderer cost. The [Phase 8A review](INTERFACE_REVIEW.md) pairs the five modes at three sizes.

The editor uses `#76826f` for active control outlines against ivory. Keyboard focus uses a separate two-pixel ring. The Views disclosure announces the same name printed on its button. The viewport describes the available orbit or seated-look keys and photography sliders include units in their accessible values. A failed graphics load offers recovery in the existing layout. [Measured contrast and manual checks](PRODUCTION_READINESS.md)
