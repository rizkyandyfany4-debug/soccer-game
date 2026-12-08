[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/rizkyandyfany4-debug/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/rizkyandyfany4-debug/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Neon Street Soccer 3v3

An original arcade 3v3 street soccer game that runs offline in a desktop browser from its own static files. Jakarta Strikers vs Bandung Bolts, a 2:00 match on a neon-lit street pitch, with a cheering crowd around the arena.

The twist is the **HYPE meter**: passes, shots on target, steals and goals fill it. At 100, your next shot is a **SUPER SHOT** — faster, curving, trailing gold, and almost unstoppable. Sprinting drains stamina, so you spend it where it matters: pressing wins the ball back, shaping a move beats chasing it.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No network request is made; every file the game loads sits under `game/`. Sound is synthesized live with WebAudio (no audio files).

## Controls

| Keys | Action |
| --- | --- |
| W A S D / Arrow keys | Move your player (gold ring) |
| SPACE | Shoot — aim with the movement keys |
| X | Pass to a teammate |
| SHIFT | Sprint (drains stamina) |
| Mouse click | Shoot toward the click |
| ENTER / R | Kick off / play again |

You control the gold-ringed player; the game auto-switches to the home teammate nearest the ball. A match ends at full time (0:00 on the clock) with a full-time screen showing the final score, the scorers, and your match stats.

## How it is built

Plain static files, no build step, no libraries — all art drawn on canvas, all sound via WebAudio.

- `game/index.html` — the page: canvas, styles, loads the game
- `game/src/main.js` — bootstrap: builds the match, starts the frame loop
- `game/src/game.js` — the match: state machine (how-to / play / goal / full-time), clock, scoring, stamina, HYPE meter, pressing and stealing
- `game/src/config.js` — pitch, teams, rules and tuning in one place
- `game/src/physics.js` — ball and player movement, kicks, passes, goal detection
- `game/src/ai.js` — the five players you do not control: dribbling, support runs, pressing, marking, shooting
- `game/src/render.js` — every pixel: arena, crowd, striped pitch, goals, players, ball trail, scoreboard, meters, screens
- `game/src/input.js` — keyboard + mouse state
- `game/src/audio.js` — synthesized kicks, whistles and crowd cheers (WebAudio)
- `game/src/rng.js` — seeded random generator for reproducible scenes
- `game/src/shots.js` — the four deterministic screenshot scenes (`?shot=start|play|goal|end&seed=1`)
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to the output dir and writes `dossier.json`
- `serve.ts` — tiny static server for local play on port 8080

Screenshots in `screenshots/` are real renders of this game's own code, taken in headless Chromium: the how-to screen, mid-game action, a SUPER SHOT goal celebration, and the full-time screen.

<sub>Entered on [make.fun](https://make.fun/?ref=0adx9fja&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
