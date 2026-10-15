# Rally One

Rally One is a Polish-language, full-window browser rally game built with Three.js. Its goal is to make the difference between gravel, asphalt, snow and mud readable through driving, scenery, sound and per-wheel feedback. It is an independent simcade game with procedural assets, not an AAA or photorealistic production.

## Player experience

Choose one of four fictional stages, inspect its surface, weather, length and local best time, then start a countdown and drive to the finish. The stages are Las Północny (Finland / gravel), Col de Vizzavona (Corsica / asphalt), Zimowy Horyzont (Sweden / snow) and Dolina Cieni (Wales / mud).

The R1 is a 1,230 kg AWD turbo car with six automatic gears. Each wheel samples its own contact surface and accumulates dirt. Pacenotes, a minimap, speed, gear, time and route progress support driving; optional tire telemetry exposes wheel contact and contamination. Pause allows resume, restart, recovery with a five-second penalty, or stage selection. Finishing offers the next stage and a retry; records remain in the current browser.

## Product commitments

- Keep the driving view dominant, with compact information around the edges and an immediately recognizable orange/teal identity.
- Support keyboard, gamepad and touch driving. Expose the available controls in Polish and keep visual pacenotes available when speech is unavailable.
- Preserve the existing Barlow Condensed and DM Sans typography, procedural car and scenery, and direct stage-selection flow when extending the game.
- Ship the game, fonts and assets locally without a required external API. Browser/system speech availability may vary.
- Describe the simulation honestly: custom approximations of tires, suspension, drivetrain, sound and weather; no measured reproduction of a real car.

## Current boundaries and verification

There is no multiplayer or deformable bodywork. Puddles are visual effects on the mud surface. Records use browser-local storage. Small-screen driving controls cover steering, throttle, brake and handbrake; not every keyboard shortcut has a dedicated touch equivalent.

The README documents physics tests, browser interaction tests and the production build. Full-route drivability is checked separately from the browser finish-screen test, which uses a development hook. This document records the implemented product contract; it does not claim that a test run passed. See `README.md` for commands and current limitations, and `DESIGN.md` for visual guidance.
