# GapDash

GapDash is a lightweight, single-file arcade game inspired by the one-more-run rhythm of obstacle flyers. Tap, click, or press `Space` to keep the bird aloft, thread the pipe gaps, and chase combo bonuses with milestone fireworks every 10 points.

## Features

- One-file HTML game with no build step and no external assets
- Three difficulty levels: `Easy`, `Normal`, and `Hard`
- Five visual skins plus an optional night mode
- Instant restart after a crash
- Local best-score persistence
- Sound effects, pause/resume, and combo scoring

## Play

Open [index.html](./index.html) directly in a browser, or serve the folder locally:

```bash
python -m http.server 8000
```

Then visit `http://127.0.0.1:8000`.

## Controls

- `Space` or tap/click: flap
- `P`: pause or resume
- `R`: restart

## Files

- [index.html](./index.html): the full game
- [screenshots/start-screen.png](./screenshots/start-screen.png): title/start view
- [screenshots/gameplay.png](./screenshots/gameplay.png): in-game action
- [LICENSE](./LICENSE): MIT license

## Notes

This repo keeps the project intentionally simple and portable. Verification screenshots were captured with a local browser automation pass before publishing.

