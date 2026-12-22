# Balap Gerobak Pasar 🏁

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/yologie/kart-racer-game/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/yologie/kart-racer-game/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A dawn market-street kart racer. You drive a wooden market cart — *gerobak* —
fitted with a little engine, starting dead last (**POS 8/8**) against seven
rival carts around a loop of market stalls, warung awnings, crates of oranges,
hanging lanterns and a mosque at the centre of the course. Three laps, one
winner, and a lot of spilled produce.

![Starting grid](screenshots/1-grid.jpg)

## How to play

Open `game/index.html` in a desktop browser (serve the folder with any static
file server, e.g. `npx serve game`). The game is fully offline: no network
requests, no external assets, every sprite drawn in code, every sound
synthesised with WebAudio.

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate (hold at GO for a launch boost) |
| ← → / A D | Steer |
| ↓ / S | Brake / reverse |
| SHIFT | Drift through corners — release for a drift boost |
| SPACE / E | Use item |
| R | Respawn on the racing line |
| P / ESC | Pause |
| M | Mute |
| ENTER | Start / race again |

## The race

- **8 carts, 3 laps.** Sari, Budi, Dewi, Agus, Rina, Joko and Maya start ahead
  of you, each with their own colours, canopy and driving skill. Rubber-banding
  keeps the pack close but beatable.
- **Golden item crates** float over the track. Racers further back draw
  stronger items:
  - 🌶 **Cabai boost** — a chilli-powered surge of speed with flame trails.
  - 🍌 **Kulit pisang** — drop a banana peel behind you; whoever hits it spins.
  - 🥥 **Kelapa** — hurl a coconut shell at the cart ahead.
  - ☂ **Payung perisai** — a shield umbrella that absorbs one attack.
- **Drifting** charges a boost: hold SHIFT while steering at speed, watch the
  sparks turn gold, release to fire out of the corner.
- **Off the asphalt** the market cobblestones drag you down in a cloud of dust,
  so keep it on the road between the red-and-white curbs and follow the yellow
  direction chevrons.
- HUD shows lap, position, race clock, best lap, speedometer, held item and a
  live minimap with every racer as a dot.

## Project layout

```
game/index.html      page shell (1280×720 canvas)
game/src/track.js    loop geometry, seeded market decoration, pre-rendered world
game/src/draw.js     carts, drivers, item crates, peels, coconuts, particles
game/src/hud.js      lap/position/speed/item panels, minimap, overlays
game/src/input.js    keyboard state and one-shot presses
game/src/audio.js    WebAudio engine putter and sound effects
game/src/main.js     race state, physics, rival AI, items, camera, loop
screenshots/         four 1280×720 renders of the game (first = cover)
main.ts              copies game/ + screenshots/ to the output, writes dossier.json
vendor/makefun-game.ts  vendored make.fun dossier library (unchanged from the kit)
```

## Building the entry

Requires Node 22, standard library only — nothing to install:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`.

## Licence

MIT — see [LICENSE](LICENSE). All art, names and sounds are original and
generated in code.
