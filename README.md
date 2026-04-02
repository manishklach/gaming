# browser-arcade-lab

`browser-arcade-lab` is a collection of browser games built as lightweight, self-contained experiments.

## Included Games

- `games/mini-doom-game`: a custom browser FPS with a raycaster, weapons, enemies, level progression, and local verification tooling
- `games/one-tap-tower`: a fast stacking game focused on timing, perfect drops, and score chasing
- `games/gapdash`: a one-more-run arcade flyer with obstacle dodging, score combos, and local best-score persistence

## Repo Layout

```text
browser-arcade-lab/
  games/
    mini-doom-game/
    one-tap-tower/
    gapdash/
```

Each game keeps its own README and assets so it can still stand on its own inside the shared collection.

## Run Locally

You can open the individual `index.html` files directly in a browser for the simpler games, or serve a game folder locally:

```powershell
cd games/mini-doom-game
python -m http.server 8000
```

Then open `http://localhost:8000`.

Use the same pattern for `games/one-tap-tower` or `games/gapdash`.

## Why This Repo Exists

This repo consolidates small game projects into one place so they are easier to browse, maintain, and present together.
