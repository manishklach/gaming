# Mini DOOM Game v0.2.0

Second public release of the project.

This version turns the original 10-level prototype into a 20-level browser FPS build with a harder second arc, dynamic progression text, and updated repo docs for the current state of the game.

## Highlights

- expanded the campaign from 10 levels to 20
- added a second difficulty arc in levels 11-20
- removed hard-coded 10-level assumptions from HUD, briefing, and victory flow
- kept the earlier gameplay overhaul intact:
  - improved movement
  - stronger weapon silhouettes
  - reload and alt fire
  - clearer hit feedback
  - brighter visuals and sharper UI
  - simplified level 3 and level 6 arena entry

## Included In This Release

### Gameplay
- 20 playable levels
- heavier late-game encounters with more heavies and boss-class enemies
- weapon switching, reloads, alt fire, ammo reserve, and pickups
- enemy telegraphs, projectiles, health bars, and corpse states
- path-aware objective routing and minimap support

### UX / Presentation
- briefing cards per level
- sharper HUD and higher-resolution UI pass
- tracked screenshots and media in `docs/media/`
- improved README with run instructions, debug URLs, controls, and gallery

### Debug / Testing
- deterministic hooks:
  - `window.render_game_to_text()`
  - `window.advanceTime(ms)`
- local route capture runner:
  - `tools/live_route_capture.mjs`

## Run

```powershell
python -m http.server 8000
```

Open:

`http://localhost:8000`

## Useful Direct URLs

- `http://localhost:8000/?level=11`
- `http://localhost:8000/?level=15`
- `http://localhost:8000/?level=20`
- `http://localhost:8000/?level=11&autostart=1`

## Notes

The second half of the game is intentionally harder, but not fully balanced yet. This release is meant to expose that higher-difficulty arc for live playtesting.
