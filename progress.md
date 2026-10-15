Original prompt: uzyc tree.js dla naszej nowej gry rally w przegladarce, z modelem jazdy, sterowaniem, fizyka jak w tej grze z przykladu

Context: user previously requested a more realistic game inspired by https://www.rallylegends.xyz. Reference physics analysis is in ANALIZA_RALLY_LEGENDS.md. Interpret "tree.js" as Three.js.

## Work log

- 2026-10-15: Confirmed repository initially contains only the reference analysis. Read develop-web-game skill and inspected exposed reference source. Building an original browser implementation using Three.js.
- 2026-10-15: Added Vite/Three.js game with a 1.66 km point-to-point stage, procedural forest and car visuals, fixed 120 Hz vehicle physics, surface-sensitive tires, AWD drivetrain, automatic reverse, ABS, keyboard/gamepad/touch controls, camera, HUD, pause/reset/finish.
- 2026-10-15: Ran the required web-game Playwright client and visually inspected menu and driving screenshots. Fixed an oversized start gate in the chase camera, improved materials, and moved the start gate behind the player.
- 2026-10-15: `npm test` passes: acceleration/braking/reverse and a simulated complete stage run. Full-stage simulation reached 1645/1664 m in 79.7 s, remaining close to the road. `npm run test:browser` passes start, steering, handbrake, camera, pause, restart, gamepad, finish, and mobile touch. Reviewed desktop/mobile/pause/finish screenshots and found no browser errors.
- 2026-10-15: Added turbo spool, limited-slip AWD torque distribution, layered trees, textured grass, and a camera reset fix. Final `npm test`, `npm run test:browser`, and `npm run build` pass. Re-ran the develop-web-game Playwright client and inspected its final screenshot.
- 2026-10-15: Corrected player steering to match the chase camera: D/right arrow now turn toward screen-right; A/left arrow turn toward screen-left. Touch and gamepad directions follow the same convention. Browser regression test compares the driven paths for all four keyboard keys. `npm test`, `npm run test:browser`, and `npm run build` pass. Ran the web-game Playwright client, inspected the right-turn screenshot and state, and saw no browser errors.

## Optional next iterations

- Add a professionally modeled car and higher resolution terrain assets for a more photorealistic look.
- Sound, co-driver and additional stages were delivered in the expanded request below. Optional future work: tuning presets and authored high-detail assets.

## Expanded request — 2026-10-15
User requests an ambitious Three.js rally game inspired by Colin McRae and Rally Legends, four stages/surfaces (gravel, tarmac, snow, mud), surface-dependent car dirt, per-wheel grip, browser testing and fixes, then GitHub push. No questions. Extend the existing game and its teal/orange motorsport identity. Reference surface module was fetched and inspected; implementation stays original.
- Added four distinct stage geometries and palettes, shared surface definitions, per-wheel grip telemetry and three dirt deposits. Dirt shader, tire tracks, surface-colored particles, snow/rain, synthetic engine/rolling sound, optional system speech co-driver, stage selection, route map, countdown, recovery penalty and local records.
- All four routes completed by physics test driver; split asphalt/grass contact test confirms independent grip. Corrected reverse engagement during countdown and preserved held input across countdown completion. Reworked deterministic time advance to simulate all fixed steps before rendering once, avoiding GPU queue buildup in browser tests.

- Final verification: `npm test`, `npm run build`, keyboard/gamepad/touch browser flow, and four-stage browser suite pass. No browser page/console errors. Production preview smoke passes at 58.8 km/h; development-only test hooks are absent. Standard develop-web-game client rerun successfully for final menu state/screenshot; actual driving verified with browser and production tests. All four surface screenshots and final production driving screenshot were opened and visually inspected.
- Independent finish review: ship; no blocking usability findings. Optional follow-up: stronger backing behind desktop audio/fullscreen labels over bright sky. Documentation records the existing visual system and honest indie/simcade scope; this is not an AAA asset production.
- Local servers: development on 5173, production preview on 4174. Test screenshots are ignored in test-artifacts/.

## Handling refinement — 2026-10-15
User reports jerky motion/camera; requests Rally Legends-like smooth dynamic camera, stronger rally handling, Impreza/Colin McRae 2-inspired body, Space handbrake and distinctly different off-road behavior.
- Inspected current reference game/input/camera JavaScript through its publicly served URLs. Root causes here: no render interpolation, world-space camera lag with an unsmoothed look target, and nearest-point rather than segment-projected road edges.
- Added separate previous/current presentation poses with quaternion and wheel interpolation, car-relative velocity-aware camera with filtered heading/height/look target/FOV, stable hood mount and recovery reset. Physics remains 120 Hz; render state never writes into simulation.
- Corrected rolling resistance feedback: resistance previously contributed wheel reaction torque, spinning the tire up to cancel the external drag. Off-road now has additional ploughing resistance, reduced contact grip and stronger suspension roughness, including deep snow. Space operates the existing binding but now disconnects AWD torque and locks only the rear axle; front ABS remains available.
- Speed-sensitive steering lock, faster countersteer and stronger released-input assistance. Authored blue/gold coupe body with separate trunk, flared wheel openings, bonnet scoop, six-spoke wheels, large rear wing, lamps, door seams and original livery. No third-party model/assets copied.
- Tests added for continuous road edges, offroad coastdown for every stage material, rear-only handbrake lock/rotation/release, interpolation at 30/60/90/144/165 Hz and camera recovery. Initial actual Chromium GPU RAF measurement: median16.7ms, p95 16.8ms, 211 frames/3.5s; machine-specific, not a universal FPS guarantee. Keyboard/pad/touch flow passes.
- Final tuning adds an engine rev limiter and road-speed-aware automatic upshifts so tire slip cannot trap the engine in first gear. Corrected camera elapsed time at refresh rates above 120 Hz; no minimum physics-step duration is imposed on render smoothing. Rounded body details and proper mesh normals finish the coupe silhouette.
- Final checks: npm test (including handling/interpolation), npm run test:browser (all four stages, keyboard/pad/touch, finish/pause/recovery), production smoke, and build pass. Browser error lists are empty. Final isolated GPU RAF sample: 212 frames over 3.5 seconds, median/p95 16.7ms, max16.8ms, 151 draw calls/156344 triangles. Opened menu, chase, hood, handbrake, off-road and production screenshots for visual verification. Timings describe this local Chromium/hardware sample only.
- Standard develop-web-game client completed against the final production build; inspected its screenshot and JSON state: both rear wheels locked under Space, both front wheels rolling, no error artifact. No required work remains; optional future visual work is a professionally authored high-detail vehicle asset.
