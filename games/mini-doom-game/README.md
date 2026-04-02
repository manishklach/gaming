# Mini DOOM Game

A small browser FPS built for fun around a custom raycaster, fast iteration, and an intentionally scrappy classic-DOOM-inspired feel.

The project started as a lightweight experiment and grew into a fuller prototype with multiple weapons, enemy telegraphs, path-aware objective guidance, start cards, local automation, and a full 20-level progression loop.

## V2 Snapshot

V2 is the first expanded-content release of the project.

It includes:
- the full gameplay and UI overhaul from the initial public build
- sharper HUD and brighter world rendering
- improved weapon silhouettes, reloads, ammo state, and alt fire
- clearer combat feedback and more forgiving hit registration
- simplified arena flow on confusing gated levels
- a new second difficulty arc with levels `11` through `20`

## What It Is

- Custom pseudo-3D renderer in plain JavaScript
- Classic FPS movement with keyboard and mouse support
- Multiple enemy classes, projectiles, telegraphs, corpses, and boss encounters
- Weapon switching, alt fire, reloads, magazine/reserve ammo, pickups, and HUD state
- Objective guidance with route-aware minimap support
- Local automation tools for repeatable screenshots and gameplay verification

## Current Gameplay Notes

The game is meant to be playable first and clever second.

Recent gameplay passes focused on:
- better movement and turning
- stronger weapon silhouettes and weapon-state feedback
- clearer enemy readability and larger on-screen enemies
- more forgiving hit registration and explicit shot feedback
- brighter world rendering and sharper UI output
- simplified arena entry on confusing gated levels
- a harder late-game arc with denser encounters

Level 3 and Level 6 were intentionally simplified after playtesting. Their old key/door puzzle flow created too much friction, so both now use a clearer lower breach into the combat arena.

## Run Locally

From the project directory:

```powershell
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

Direct file open can work in some browsers via `index.html`, but the local server is the safer path.

## Controls

- `W/A/S/D`: move and strafe
- `Arrow Up/Down`: move forward/backward
- `Arrow Left/Right`: turn
- mouse: turn
- `Space` or left click: fire
- `Q`: alt fire
- `R`: reload
- `E`: interact / open doors
- `1/2/3`: pistol / shotgun / chaingun
- `Shift`: sprint
- `M`: toggle minimap
- `F`: fullscreen
- `P`: pause
- `Enter`: retry after death or restart after full clear

## Level Flow

General loop:
1. enter the level briefing card
2. push through the arena or route objective
3. kill enemies and manage ammo/health
4. collect keys or push through open breaches depending on level design
5. reach the exit tile to advance

Progression now spans `20` levels.
The later arc is intentionally harder and uses more heavies, more crossfire, and more boss-class pressure.

Debug helpers are available in the URL:
- `?level=3` starts directly on level 3
- `?level=6` starts directly on level 6
- `?level=11` starts the second difficulty arc
- `?level=15` jumps into the harder late-game stretch
- `?level=20` starts the final current level
- `?autostart=1` skips the briefing card
- `?x=...&y=...&angle=...&keys=...` can be used for direct spawn/debug states

Example:

```text
http://localhost:8000/?level=11&autostart=1
```

## Tooling And Automation

The game exposes deterministic helpers for debugging and automation:
- `window.render_game_to_text()`
- `window.advanceTime(ms)`

There is also a local route runner for higher-quality automated capture:

```powershell
node tools/live_route_capture.mjs --url http://127.0.0.1:8000 --width 1600 --height 900
```

Typical outputs are written under `output/web-game/`.

## Screenshot Gallery

### Welcome / Level Card

![Welcome screen](docs/media/welcome-level-card.png)

### Sharper HUD / Brighter Play View

![Sharper UI pass](docs/media/live-route-local-ui-pass.png)

![Brighter gameplay pass](docs/media/live-route-brighter-pass.png)

### Weapon Viewmodel Pass

![Weapon silhouette pass](docs/media/weapon-rifle-pass.png)

### Simplified Level 3 Arena Entry

![Level 3 open breach](docs/media/level3-open-pass.png)

### Simplified Level 6 Arena Entry

![Level 6 open breach](docs/media/level6-open-pass.png)

## Video Artifact

A recorded verifier clip from the earlier level 3 door-entry flow is included here:
- [level3-door-entry.webm](docs/media/level3-door-entry.webm)

That clip is mainly a debugging artifact now. The live game no longer depends on that door puzzle for level 3.

## Project Structure

- `index.html`: shell page and canvas mount
- `style.css`: page layout and HUD styling
- `game.js`: renderer, game loop, combat, levels, UI, automation hooks
- `tools/live_route_capture.mjs`: local automated route capture runner
- `progress.md`: running implementation notes and handoff log
- `docs/media/`: tracked screenshots and video for the repo page

## Why This Repo Exists

This repo is not trying to be a perfect clone of DOOM.
It is a fun browser project built to push moment-to-moment gameplay feel, visual readability, and rapid iteration in plain web tech.

## Status

Playable and actively iterated.

Known rough edges still worth improving later:
- late-game levels `15` to `20` still need live balancing
- enemy art can still be pushed further
- combat feel can still get stronger audio/impact polish
- some objective guidance systems were simplified rather than fully redesigned
