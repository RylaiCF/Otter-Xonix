# ARCHITECTURE

## Overview

The project is a front-end-only Phaser application served by Vite. There is no backend, no multiplayer layer, and no TypeScript build complexity. The architecture should stay lightweight until gameplay systems prove they need more structure.

## Current Runtime Layout

- `index.html` hosts the Vite entry point
- `src/main.js` mounts the application shell and starts Phaser
- `src/style.css` owns the desktop presentation around the fixed-size canvas
- `src/game/config.js` defines the shared Phaser configuration
- `src/game/createGame.js` creates and manages the Phaser game instance
- `src/game/enemies.js` owns deterministic enemy spawning, routing, and collision checks
- `src/game/playfield.js` defines the grid model and cell-state helpers
- `src/game/player.js` owns player input state and step-based movement rules
- `src/game/territoryCapture.js` owns pure flood-fill territory resolution and reveal progress calculation
- `src/game/debugRenderer.js` draws the board and debug overlay
- `src/game/scenes/BootScene.js` acts as the temporary main menu and Game Over return flow
- `src/game/scenes/GameScene.js` composes the playfield, movement loop, enemies, life-loss rules, and debug rendering

## Asset Layout

- `public/audio/` is reserved for music, ambience, and sound effects
- `public/levels/` is reserved for level images and any lightweight level metadata kept alongside them

## Intended Growth Path

As gameplay is added, keep code grouped by behavior instead of by abstract engine layers.

- scenes for boot, menus, and gameplay flow
- systems for territory logic, enemy routing, and scoring
- entities for the otter, ferrets, chickens, and hazards
- data or config modules for levels and tuning values

## Current Gameplay Structure

Milestone 4 keeps the grid-first architecture and layers enemy and life-loss rules on top of it.

- The playfield uses explicit cell states for hidden, revealed, boundary, and active trail space.
- The scene advances the otter and enemies in fixed time steps instead of free movement.
- Player movement reports closed trails without owning flood-fill resolution.
- Enemy routing stays in its own module and only exposes positions, movement, and collision summaries back to the scene.
- Territory capture remains a pure hidden-component analysis, but now accepts ferret anchor cells so hidden ownership follows enemy positions after captures.
- Reveal progress, lives, and the temporary level-complete state live in `GameScene` and the debug overlay.

## Guardrails

- Preserve fixed `1024x768` rendering unless the product direction changes
- Keep browser-only assumptions explicit
- Favor plain modules and clear data flow over framework-style indirection
- Only introduce new dependencies when a concrete problem justifies them
