# Physical phone release test

Run once on a real iPhone in Safari and once on a real Android phone in Chrome. Use a disposable test build. Record a separate result for each handset. The desktop and simulator results in the readiness report do not fill these rows.

## Open the candidate on your phone

1. Connect the Mac and phone to the same trusted Wi-Fi. On the Mac, open the repository and run `npm ci` if dependencies are missing, then `npm run build`.
2. Run `networksetup -listallhardwareports`. Find the device listed under Wi-Fi, usually `en0`. Run `ipconfig getifaddr en0`, substituting that device name. For example, the address might be `192.168.1.25`.
3. Serve only the built site. Replace the example address in `python3 -m http.server 4380 --bind 192.168.1.25 --directory dist` with the result from step 2. Keep this terminal open.
4. Open `http://192.168.1.25:4380/` on the phone using the same substitution. If unreachable, check the address in the Mac browser, the Mac firewall prompt and whether the Wi-Fi isolates clients. A loopback address on the phone points to the phone itself.
5. Keep the scheme, address and port identical when reopening a saved build. On LAN HTTP the app offers a selectable share link when clipboard writing is unavailable. On a trusted HTTPS origin, repeat one-tap copying and native download handling before public sign-off. End the LAN server with Control-C.

## Run on each handset

| Done | Exercise                                                                                                                                                                  | Expected result                                                                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ☐    | Open in a clean browser profile or clear data for this test origin only. Time navigation to the first visible vehicle and to the first responsive orbit. Repeat warm.     | The complete vehicle, materials and floor appear. Record both timings, any prolonged blank frame and the network conditions.                                              |
| ☐    | Orbit with one finger, pinch in and out, interrupt a camera preset, open and exit presentation, switch through all three public environments.                             | Gestures remain responsive, camera controls recover and the chosen vehicle persists.                                                                                      |
| ☐    | Rotate to landscape with an editor expanded, scroll to the last control, then rotate back. Repeat with the on-screen keyboard open.                                       | The viewport stays usable, scroll reaches the final action, focus stays visible and no control is cut off.                                                                |
| ☐    | Choose a paint, wheel, caliper, cockpit trim and aero option. Drag an advanced slider, undo, redo and reset the category.                                                 | Each installed option updates. One drag is one history step. Category reset preserves choices outside that category.                                                      |
| ☐    | Open doors independently, reverse a moving component, inspect a cockpit view, scrub separation to both ends, isolate an assembly, then restore.                           | Motion is reversible, disassembly rejoins, the fitted wheels and paint survive mode changes.                                                                              |
| ☐    | Save a named build, duplicate, rename, compare, restore, confirm deletion of the copy. Close the tab and browser, reopen the exact URL.                                   | The named original is still available, with the saved room and configuration.                                                                                             |
| ☐    | Share the current build. Paste its link into a new tab, then send the LAN link to the second test handset on the same Wi-Fi. Open an invalid fragment such as `#build=!`. | The second handset reproduces the configuration without existing storage. The invalid link produces an understandable message and allows continued use.                   |
| ☐    | In Photography change focal length and exposure. Export a 2048 px JPEG, then a 3840 px shallow-focus JPEG. Open both in the OS download destination.                      | Each file opens, has the chosen long-edge dimension and contains the vehicle without controls. Record Files/Downloads location, permission prompts and any failed export. |
| ☐    | Orbit for two minutes. Cycle rooms and modes for five minutes, background the browser, lock and unlock the phone, then return and export again.                           | Report stalls, visible thermal slowdown or a context loss. Recovery should restore a usable viewport. Record any reload, lost unsaved state or memory warning.            |
| ☐    | With reduced motion enabled, repeat entry and camera switching. With VoiceOver on iOS or TalkBack on Android, navigate all five modes and adjust a slider.                | Entry respects the motion preference. Names, selected states, values and changes are announced. The editor remains operable without a precise 3D tap.                     |

## Result record

Record the candidate revision and any uncommitted changes, handset model, OS/browser version, date, tester, battery/low-power state, orientation and Wi-Fi conditions. For each row mark pass, fail or untested. For failures include the step, expected and actual result, whether a restart recovers, and a screenshot or recording if available. Attach cold/warm timings and the exported JPEG dimensions. Record hosted HTTPS results separately from LAN HTTP.

| Device                    | Tester / date | Cold / warm frame | Export dimensions | Failures or untested steps | Decision |
| ------------------------- | ------------- | ----------------- | ----------------- | -------------------------- | -------- |
| Physical iPhone / Safari  | Pending       | —                 | —                 | All rows pending           | Open     |
| Physical Android / Chrome | Pending       | —                 | —                 | All rows pending           | Open     |
