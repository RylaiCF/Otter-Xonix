# Otter Xonix

> Live demo: [otter-xonix.rylaitt.workers.dev](https://otter-xonix.rylaitt.workers.dev/)

Otter Xonix is a desktop-only browser game project inspired by Xonix and Qix. This repository currently contains a Vite-powered vanilla JavaScript app, Phaser 3 wired into a fixed `1024x768` game shell, an active territory-capture gameplay foundation, and the project documentation needed to guide future implementation.

## Current Status

- Vite vanilla JavaScript scaffold is installed
- Phaser 3 is installed and mounted into the app
- The running app shows a playable fixed-size gameplay scene with revealable level art
- Keyboard movement, trail closure, and territory capture are implemented
- Retro visuals are implemented with procedural sprites, styled territory states, and refreshed presentation screens
- External otter, ferret, and chicken PNG icons can now be dropped into `public/sprites/`, with procedural character textures kept as runtime fallbacks
- One direction key press keeps the otter moving until redirected, blocked, or stopped by a completed capture
- Reveal progress updates after successful captures and drives a 5-level sequential run
- Ferrets stay in hidden space while chickens patrol revealed space and the safe boundary
- Each level loads a different temporary JPG background from `public/levels/`
- A compact gameplay HUD sits above the playfield and shows only life icons and the current level
- Lightweight retro-arcade audio cues reinforce menu actions, captures, life loss, progression, and end states
- Sound can be toggled on or off with `M` in the menu and during gameplay
- Lives persist across the run, completed levels grant a bonus life up to 5, and level 5 ends in a temporary win flow with final time summary
- Runs start from a styled BootScene menu and return there on Game Over or final victory
- Documentation and contributor guidance are in place

## Tech Stack

- Vanilla JavaScript
- Phaser 3
- Vite

## Scripts

- `npm run dev` starts the local development server
- `npm test` runs the lightweight Node test suite for pure gameplay modules
- `npm run build` creates a production build in `dist/`
- `npm run deploy:cloudflare` builds the app and deploys the static `dist/` output through Cloudflare Workers Static Assets
- `npm run preview` serves the production build locally
- `npm run smoke:browser` runs the browser smoke check against the managed preview URL without `npx` or Playwright

These npm scripts remain the default local workflow for developers outside Codex Desktop.

## Project Structure

```text
.
|-- AGENTS.md
|-- README.md
|-- docs/
|-- public/
|   |-- audio/
|   |-- levels/
|   `-- sprites/
|-- scripts/
|   `-- browser-smoke/
`-- src/
    |-- game/
    |   `-- scenes/
    |-- main.js
    `-- style.css
```

## Local Development

1. Install dependencies with `npm install`
2. Start the dev server with `npm run dev`
3. Open the local URL printed by Vite in your browser

## Codex Desktop Preview Flow

- Codex Desktop uses a managed preview runner instead of `npm run dev`
- The managed runner launches `vite preview` through a repo-local Node script without going through `npm`
- Browser smoke checks can run through `npm run smoke:browser`, which uses Chromium CDP, checks common Windows browser install paths first, falls back to `OTTER_XONIX_BROWSER` when needed, and can attach to an already running browser through `OTTER_XONIX_CDP_PORT` or `OTTER_XONIX_CDP_WS_URL`
- The managed preview runner can re-adopt an already serving Otter Xonix preview on port `4173` when the PID file was lost
- Managed process state is limited to `.codex-preview.pid`, `.codex-preview.out.log`, and `.codex-preview.err.log`
- The Codex environment actions use the repo's managed preview PID and log files instead of raw sandboxed Vite processes
- The `Stop Preview` action clears the managed preview state without touching unrelated local Node or Vite processes

## Documentation

- [`docs/GAME_SPEC.md`](./docs/GAME_SPEC.md)
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
- [`docs/ROADMAP.md`](./docs/ROADMAP.md)
- [`docs/AI_WORKFLOW.md`](./docs/AI_WORKFLOW.md)
- [`docs/NANO_BANANA_ENTITY_PROMPTS.md`](./docs/NANO_BANANA_ENTITY_PROMPTS.md)
- [`docs/PLAYTEST_NOTES.md`](./docs/PLAYTEST_NOTES.md)

## Audio Notes

- The current build uses lightweight synthesized sound cues generated at runtime
- No external audio dependencies are required
- `public/audio/` remains available for future asset-based tuning if the project grows beyond simple effects
