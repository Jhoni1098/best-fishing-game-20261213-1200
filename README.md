# Lantern Tide — A Fisher's Day

[![Make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![Rank](https://make.fun/badge/best-fishing-game-20261213-1200/Jhoni1098/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![Reward](https://make.fun/badge/best-fishing-game-20261213-1200/Jhoni1098/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A complete fishing game in static files for a desktop browser — no build
step, no network request, every visual drawn in canvas and every sound
synthesised with WebAudio. One fisher, one pier, one day at a time: beat the
day's coin quota before dusk, when the lantern fish start to bite.

## How to play

- **Aim** with the mouse (the gold marker shows the depth zone), walk the
  pier with **A/D** or the arrow keys.
- **Hold Space / mouse** to charge the cast; the power meter sweeps and the
  **gold band** is the power that lands exactly on your marker. Release in
  the band for a perfect cast. Shallows, Midwater and The Deep hold
  different fish — deeper is rarer and fights harder.
- **Wait** through the nibbles (striking early scares the fish). On the big
  **!**, strike with Space / click before it spits the hook.
- **Reel** by holding Space / click, keeping line **tension in the green**:
  too much red snaps the line, too much slack shakes the hook free, and
  surging fish must be eased off, not horsed in.
- Every catch is **counted** on a catch card (species, rarity, weight,
  length, worth) and kept in your creel.
- **L** opens the fishing log (12 species, counts, best weights, the day's
  worth); **B** opens the pier shop — sell the creel and upgrade rod, line,
  lure, lantern and creel across five gear tracks.
- The day runs dawn to dusk in three minutes with a coin quota; dusk-only
  species (Lanternfish, the Gilded Leviathan) bite at last light, earlier
  with a better lantern. **M** mutes.

## The fish

Twelve original species across three depth zones and five rarities, from the
Puddle Minnow to the Gilded Leviathan, each with its own colours, weight
range, fight strength and value. Trophy-weight catches pay a premium.

## Run it

```
node serve.ts        # then open http://localhost:8080
```

Hand in / build the dossier:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged from real game states via `?shot=cover|cast|catch|shop&seed=7`
(see `shots.json` and `game/src/shots.js`).

## Layout

- `game/index.html` — page shell; `game/src/` — `world.js` (rules),
  `render.js` (painted pier scene), `species.js` (fish + upgrades),
  `audio.js` (WebAudio synth), `shots.js` (screenshot scenes), `main.js`
  (input + loop).
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes
  `dossier.json` with the vendored make.fun library in `vendor/`.
- `screenshots/` — cover (fish on the line at dusk), cast, counted catch,
  shop with the day's worth.

MIT licensed — see `LICENSE`.
