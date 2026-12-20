# THERMAL — no engine, ride the rising air

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/dian566/thermal-flight-dec20/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/dian566/thermal-flight-dec20/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A parcel glider over a bright valley, and one broken rule of flying:
**there is no engine.** Altitude only ever drains at 780 fpm. The only way
back up is to circle inside a golden thermal column while a storm wall
eats the sky behind you — the gauge counts down the metres, the rain
streaks in from the corners, and the variometer beeps faster the better
the lift.

Ride all 3 thermals (Lake Lift, Town Lift, Ridge Lift), then put her down
slow and centered on the home strip before the storm arrives. Land early,
land fast, land in the barley, or let the wall close over you, and the
parcel never arrives.

## Play

Open `game/index.html` in a desktop browser — static files, no build, no
network. Or serve the repo root with `node serve.ts`.

- **Arrows / WASD** — bank and pitch (pitch trades speed for sink)
- **Mouse** — steer toward the pointer
- **Shift** — dive for speed (sink triples)
- **Space** — airbrake for the landing flare
- **P** pause · **M** mute · **R** restart · **Enter** launch

Chase view with the long-wing glider in frame, lit instruments, the next
thermal column and the runway ahead, and altitude / speed / heading /
variometer / storm distance on the HUD. Sound is synthesized WebAudio
(wind, variometer beeps, thermal chime, thunder) — no audio assets.
Source is split by job: `game/src/world.js` (valley + thermals),
`render.js` (chase view + HUD), `audio.js`, `main.js` (flight model).

## Hand in

`node main.ts` (Node 22) copies `game/` and `screenshots/` to `/output`
and writes the judge dossier with the vendored make.fun library in
`vendor/makefun-game.ts`. Outside the grader, set `MAKEFUN_OUTPUT_DIR`.

Built for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261220-1200).
MIT licensed.
