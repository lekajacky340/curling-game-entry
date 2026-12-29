# LAST STONE — Aurora Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/lekajacky340/curling-game-entry/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/lekajacky340/curling-game-entry/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A full 10-end curling match under the northern lights, built for
[make.fun](https://make.fun) `best-curling-game-20261228-2125`.

**The hook:** sweeping is the game. Drag to aim, release to throw, then
hold SPACE (or the mouse) to sweep — the brush melts the pebble, the
stone runs further and bends harder, and the bright trails it leaves on
the ice prove it. The ghost lines show both paths at once: the dotted
line is where the stone would go unswept, the solid line is where the
brush bends it.

- Real physics: fixed 1/60 s steps, ice friction, spin curl, equal-mass
  elastic collisions, hog-line and back-line rules, standard scoring.
- A full match: 10 ends, 8 stones a side, the hammer changes hands
  with the score, and the AI plays guard, draw, take-out and freeze by
  the situation on the sheet.
- Pure 2D canvas, no libraries, no network: `node serve.ts`, then open
  http://localhost:8080.

## Play

- **Drag** from the hack to aim (longer drag = more power), **release** to throw.
- **A / D** set the curl (spin), **S** straightens it.
- **Hold SPACE** (or the mouse button) while the stone slides to sweep.
- **P** pauses, **R** restarts the match, **Enter** starts / continues.

## Screenshots

The four staged shots are real physics, staged by `game/src/shots.js`
and taken in a headless browser: `node test.mjs`.

1. The delivery in full flight — brush working, trails glowing.
2. Aiming — ghost lines, power bar, spin indicator.
3. An end scored — the house crowded, scoring stones ringed in gold.
4. The last stone — the hammer decides a level match.

## Files

- `game/src/config.js` — tuning, layout, palette
- `game/src/physics.js` — sliding, curl, sweeping, collisions, scoring
- `game/src/ai.js` — the opponent: guard / draw / take-out / freeze
- `game/src/render.js` — aurora rink, neon house, HUD
- `game/src/input.js` — drag aim, curl keys, sweep hold
- `game/src/sweep.js` — the brush and its trails
- `game/src/audio.js` — synthesised WebAudio (no audio files)
- `game/src/main.js` — boot, loop, match state machine
- `game/src/shots.js` — the four staged screenshot scenes
- `main.ts` — the make.fun entry program (copies `game/` + `screenshots/`, writes `dossier.json`)

## License

MIT — see LICENSE.
