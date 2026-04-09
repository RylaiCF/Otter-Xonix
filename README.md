# Otter Xonix

Otter Xonix is a desktop-only browser game project inspired by Xonix and Qix. This repository currently contains a Vite-powered vanilla JavaScript app, Phaser 3 wired into a fixed `1024x768` game shell, an active territory-capture gameplay foundation, and the project documentation needed to guide future implementation.

## Current Status

- Vite vanilla JavaScript scaffold is installed
- Phaser 3 is installed and mounted into the app
- The running app shows a grid-based gameplay debug scene
- Keyboard movement, trail closure, and territory capture are implemented through milestone 3
- Milestone 4 enemy movement, life loss, and Game Over flow are implemented in the current debug build
- One direction key press keeps the otter moving until redirected or blocked
- Reveal progress updates after successful captures and drives a temporary level-complete state
- Ferrets stay in hidden space while chickens patrol revealed space and the safe boundary
- Runs start from a temporary BootScene menu and return there on Game Over
- Documentation and contributor guidance are in place

## Tech Stack

- Vanilla JavaScript
- Phaser 3
- Vite

## Scripts

- `npm run dev` starts the local development server
- `npm run build` creates a production build in `dist/`
- `npm run preview` serves the production build locally

## Project Structure

```text
.
|-- AGENTS.md
|-- README.md
|-- docs/
|-- public/
|   |-- audio/
|   `-- levels/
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

## Documentation

- [`docs/GAME_SPEC.md`](./docs/GAME_SPEC.md)
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
- [`docs/ROADMAP.md`](./docs/ROADMAP.md)
- [`docs/AI_WORKFLOW.md`](./docs/AI_WORKFLOW.md)
- [`docs/PLAYTEST_NOTES.md`](./docs/PLAYTEST_NOTES.md)
