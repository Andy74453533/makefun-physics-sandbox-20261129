# Toppleworks — Physics Sandbox

[![make.fun — best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Andy74453533/makefun-physics-sandbox-20261129/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Andy74453533/makefun-physics-sandbox-20261129/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Entry for the [make.fun bounty "Make the best physics sandbox game"](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) — a $100 prize pool shared by the top 50 entries.

## The game

**Toppleworks** is an original 2D physics sandbox that runs entirely from static files — no build step, no network requests. A custom rigid-body engine (circles and boxes, impulse collisions with friction and bounce, pin joints, rope links, sleep) powers a building yard:

- **Build** with 9 parts — planks, steel beams, boxes, stone crates, bouncy balls, wheels, ropes, spring pads and bombs — each costing scrap.
- **Tools:** Grab and throw bodies, Nail parts together (pin a wheel to a plank and you have a vehicle), Delete, and Freeze parts in mid-air.
- **Challenges beyond free play:** bridge the chasm and roll a ball across it, stack parts above the Sky Tower line, smash the bullseye board, and demolish the demo tower. Finishing one pays points and scrap.
- **The yard fights back:** gravity and wind sliders, slow motion, and bombs on a 2.5 s fuse. Everything is breakable, and breaking things earns scrap to build again.

Keyboard + mouse. `1`–`9` pick a part, `R` or wheel rotates it, `G`/`N`/`X`/`F` pick tools, `Space` pauses, `D` detonates all bombs, `L` slow motion.

## How it runs

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Serve `game/` with any static server and open `game/index.html` in desktop Chrome to play.

## Layout

- `game/index.html` — page shell: canvas, toolbar, challenge panel, help overlay
- `game/src/config.js` — world constants, part catalog, challenges, materials
- `game/src/random.js` — seeded RNG for deterministic scenes
- `game/src/physics.js` — the rigid-body engine: bodies, collisions, solver, pins, ropes
- `game/src/parts.js` — the part factory (what each palette entry is made of)
- `game/src/world.js` — level geometry, scrap/score, challenges, bombs, particles
- `game/src/input.js` — mouse, keyboard and tool input
- `game/src/render.js` — canvas renderer: sky, materials, ropes, particles, ghost preview
- `game/src/sound.js` — synthesised Web Audio effects (no audio files)
- `game/src/shots.js` — the four staged screenshot scenes (`?shot=…&seed=…`)
- `game/src/ui.js` — toolbar, HUD and challenge-panel wiring
- `game/src/main.js` — boot and the fixed-step game loop

## License

MIT — see [LICENSE](LICENSE).
