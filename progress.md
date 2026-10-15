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
- Add sound, a co-driver, additional stages, and tuning presets once the core driving feel is approved.
