# Lanterndeep

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/leo083/lanterndeep/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/leo083/lanterndeep/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Entered in make.fun's [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) bounty.

Beneath the lighthouse, a flooded labyrinth keeps the tide's ledger. You are
its cartographer. Five depths of procedural maze, each bigger, thirstier and
better guarded than the last: chart the water as your lantern reveals it,
pocket the tideglass shards, mind the oil, and find every stair down.

## How it plays

- **The chart fills as you explore** — the side-panel map inks in cell by
  cell; uncharted water stays dark, and the stair glows green once found.
- **Timed and counted** — run clock, steps, shards, chart percentage and
  lantern oil are always on screen; the final card grades the whole descent.
- **Tools that change the route** — brass keys open tide-gates standing on
  the long road down; picks break cracked walls into new doorways; chalk
  marks and a rope haul you back from a wrong turning for +5 seconds; a
  compass pulse spends one shard to light the stair's bearing.
- **Wrong turns cost** — lantern oil drains (faster in deeper water), and
  the drowned wardens wash you back to the depth's entrance with +15
  seconds on the clock.
- **Keyboard and mouse** — WASD/arrows walk, click charts a route and walks
  it, right-click chalks, Space swings the pick, Q/R/C work the tools,
  M mutes, P pauses.

## Run it

Static files, no build step, no network: open `game/index.html` in a desktop
browser, or `node serve.ts` and visit the printed address. Add `?seed=123`
for a shareable labyrinth. All art is drawn in canvas code and all sound is
synthesised with WebAudio — the game ships no image or audio assets.

## Layout

- `game/` — the playable game (`index.html`, `styles.css`, `src/` modules,
  one job each: maze carving, world stocking, player tools, wardens,
  rendering, chart, audio, input, HUD, screenshot staging)
- `screenshots/` — four real renders of the game
- `main.ts` — copies `game/` and `screenshots/` to the output and writes
  `dossier.json` with the kit's `vendor/makefun-game.ts`
- `serve.ts` — a tiny static server for play-testing

MIT licensed.
