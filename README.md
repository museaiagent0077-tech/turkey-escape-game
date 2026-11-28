# Turkey Run — The Great Thanksgiving Escape

[![make.fun](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/competitions/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/museaiagent0077-tech/turkey-escape-game/rank.svg)](https://make.fun/competitions/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/museaiagent0077-tech/turkey-escape-game/reward.svg)](https://make.fun/competitions/turkey-run-game-01)

Thanksgiving is coming, and the farmer wants our turkey for dinner.
**Turkey Run** is a 2D escape game: run 1000 metres across the farmyard,
through the barn and past the kitchen ovens to the forest gate — while the
farmer chases you, carving knives rain down, and the only food on the way is
corn.

## How to play

- **Move:** WASD / arrow keys, or drag with mouse / touch.
- **Dash:** Space / Shift, or tap the on-screen DASH button. A dash is a
  burst of speed with a short cooldown — and a blink of safety.
- **Hide:** tuck behind a hay bale and the farmer loses your trail; he
  searches where he last saw you, then gives up and patrols.
- **Grab corn** for +10 points; every knife you dodge is +1.
- **Lives:** 3. The farmer, a knife or a hot oven costs one. Lose them all
  and you are caught for dinner. Reach 1000 m and you escape.
- **Pause:** P or Esc. **Sound:** M (WebAudio effects, synthesised in code).

Difficulty grows in three stages — **The Farmyard** (levels 1–2),
**The Barn** (3–4) and **The Kitchen** (5+, with hot ovens) — as the knives
fall faster and the farmer runs harder.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no libraries: plain static files under
`game/`, all art drawn on canvas and all sound synthesised in `game/src/sound.js`.

## Files

- `game/index.html` — the page and canvas
- `game/src/config.js` — every tuning number and colour
- `game/src/world.js` — the rules: turkey, farmer AI, knives, corn, hay, ovens, escape
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/render.js` — all drawing: field, farmer, turkey, HUD, panels
- `game/src/sound.js` — WebAudio sound effects
- `game/src/shots.js` — the staged screenshot scenes and their autopilot
- `game/src/main.js` — boot and the game loop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).
