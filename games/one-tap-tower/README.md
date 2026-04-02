# One Tap Tower

One Tap Tower is a fast, single-file HTML5 stacking game where you time each drop to build the tallest tower possible, chain perfect landings, and beat your local best score.

## Screenshots

![Gameplay screenshot 1](assets/screenshots/shot-1.png)
![Gameplay screenshot 2](assets/screenshots/shot-2.png)

## How To Play

The goal is simple: stack moving blocks as high as possible.

- Wait for the moving block to line up over the tower.
- Tap, click, or press `Space` to drop it.
- Any overhang gets sliced off, so the next block becomes smaller.
- Perfectly centered drops increase your perfect streak.
- Every 10 levels of height triggers a fireworks celebration.
- Miss the tower completely and the run ends.

## Controls

- `Tap` / `Click`: Drop the active block
- `Space`: Drop the active block
- `Restart` button: Start a new run
- `Difficulty` selector: Switch between Easy, Normal, and Hard
- `Theme` button: Toggle Bright and Night themes
- `Sound` button: Turn audio on or off

## Features

- Single-file game with no build step
- Responsive canvas sized for desktop and mobile play
- Three difficulty presets
- Bright and Night themes
- Local best-score persistence with `localStorage`
- Perfect-drop streak tracking
- Particle effects, screen shake, and fireworks milestones
- Lightweight Web Audio sound effects

## Running Locally

No install is required.

1. Clone the repository.
2. Open `index.html` directly in a browser, or serve the folder locally.
3. If you want a local server, run:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

## Project Structure

- `index.html`: The full game, UI, styles, and JavaScript logic
- `assets/screenshots/`: Gameplay images used in this README

## Suggested GitHub Metadata

**Description**

A one-tap HTML5 tower stacking game with perfect-drop streaks, difficulty modes, theme switching, and local high-score tracking.

**Topics**

`html5-game`, `javascript-game`, `canvas-game`, `tower-stacking`, `arcade-game`, `casual-game`, `mobile-game`, `web-game`, `single-file`, `game-dev`
