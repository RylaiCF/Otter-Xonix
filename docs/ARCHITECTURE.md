# ARCHITECTURE

## Overview

The project is a front-end-only Phaser application served by Vite. There is no backend, no multiplayer layer, and no TypeScript build complexity. The architecture should stay lightweight until gameplay systems prove they need more structure.

Codex Desktop uses a managed `vite preview` flow for smoke checks so sessions avoid the repo's `npm` script-shell path and stay portable across developer environments.

## Current Runtime Layout

- `index.html` hosts the Vite entry point
- `src/main.js` mounts the application shell and starts Phaser
- `src/style.css` owns the desktop presentation around the fixed-size canvas
- `src/game/config.js` defines the shared Phaser configuration
- `src/game/createGame.js` creates and manages the Phaser game instance
- `src/game/audioManager.js` centralizes lightweight synthesized sound cues, mute state, and scene-safe audio triggering
- `src/game/retroStyle.js` centralizes the retro palette, procedural fallback textures, and shared panel styling helpers
- `src/game/hudRenderer.js` renders the gameplay HUD into the DOM shell from scene-provided state snapshots
- `src/game/levels.js` centralizes ordered level data, run defaults, and progression helpers
- `src/game/enemies.js` owns deterministic enemy spawning, routing, and collision checks
- `src/game/playfield.js` defines the grid model and cell-state helpers
- `src/game/player.js` owns held-input state, step-based movement rules, and player motion state for smooth presentation
- `src/game/motion.js` owns shared helpers for time-based entity motion segments and smooth presentation between logical grid updates
- `src/game/runTimer.js` owns pure helpers for cumulative run-time calculation and formatting
- `src/game/territoryCapture.js` owns pure flood-fill territory resolution and reveal progress calculation
- `src/game/boardRenderer.js` draws the production board presentation, territory states, entities, and the fully revealed level-complete board state with gameplay characters hidden during the pause
- `src/game/scenes/BootScene.js` preloads level backgrounds and acts as the temporary main menu, Game Over return flow, and final win flow
- `src/game/scenes/GameScene.js` composes the playfield, background reveal rendering, enemy rules, run-state progression, HUD snapshots, and transition timing
- `src/game/scenes/gameSceneBackground.js` owns masked level-background creation and teardown helpers for `GameScene`
- `src/game/scenes/gameSceneDebug.js` publishes the scene debug snapshot used by manual verification and browser smoke checks
- `src/game/scenes/gameSceneProgression.js` owns level-complete and Game Over transition payload helpers for `GameScene`
- `src/game/scenes/gameSceneRuntime.js` centralizes run-timer and simulation-clock helpers for `GameScene`

## Asset Layout

- `public/audio/` remains available for future music, ambience, or asset-based sound effects
- `public/levels/` is reserved for level images and any lightweight level metadata kept alongside them
- `public/sprites/` is reserved for external otter, ferret, and chicken PNG icons loaded at runtime with procedural fallbacks

## Local Tooling Flow

- Standard local development still uses `npm run dev`, `npm run build`, and `npm run preview`
- Lightweight gameplay regression checks run through `npm test` using Node's built-in test runner
- Codex Desktop `Run` uses `.codex/environments/environment.toml` to launch `node scripts/codex-managed-preview.mjs start`
- Browser smoke checks run through `node scripts/browser-smoke.mjs` or `npm run smoke:browser`, while `scripts/browser-smoke/` holds the launch and CDP helpers used by that end-to-end scenario
- The smoke runner uses Chromium's CDP instead of a transient `npx` Playwright install, checks common Windows browser install paths first, falls back to `OTTER_XONIX_BROWSER` when needed, and supports attach-mode through `OTTER_XONIX_CDP_PORT` or `OTTER_XONIX_CDP_WS_URL` when browser launch must happen outside the Node process
- The managed preview flow tracks `.codex-preview.pid`, `.codex-preview.out.log`, and `.codex-preview.err.log`
- The managed preview runner can re-adopt an already serving Otter Xonix preview on the managed port when the PID file is missing
- Cleanup is limited to PID and log files created by that managed Codex flow

## Intended Growth Path

As gameplay is added, keep code grouped by behavior instead of by abstract engine layers.

- scenes for boot, menus, and gameplay flow
- systems for territory logic, enemy routing, and scoring
- entities for the otter, ferrets, chickens, and hazards
- data or config modules for levels and tuning values

## Current Gameplay Structure

The current build keeps the grid-first architecture and layers presentation, audio, and stabilization fixes on top of the same HUD, timer, and progression flow.

- The playfield uses explicit cell states for hidden, revealed, boundary, and active trail space, with a 2-cell-thick safe boundary around the playable interior while a level background sits underneath the grid overlay.
- Board visuals use direct graphics overlays for territory states, external entity PNG icons when available, and procedural character fallbacks when those files are absent, while the compact HUD lives in the surrounding DOM shell.
- `GameScene` advances simulation through a small fixed-step accumulator and caps catch-up work per frame so short frame drops do not turn into large visible bursts.
- Enemy speed tuning is handled through per-enemy time accumulators and move intervals, preserving grid rules while keeping the visual cadence more even.
- Visual movement uses time-based motion segments from the last logical position to the current target cell so otters, ferrets, and chickens glide without changing collision or capture rules.
- Player movement keeps the latest held direction as turn intent, supports immediate legal starts from idle, and still reports closed trails, self-collision failures, and ignored immediate reverse-inputs without owning flood-fill resolution.
- Enemy routing stays in its own module, builds a roster from centralized level config, uses diagonal-only pathing with no corner cutting for both ferrets and chickens, keeps ferrets fixed in place across life loss, and only relocates chicken resets to the nearest legal territory when captured space invalidates a preset spawn cell.
- Territory capture remains a pure hidden-component analysis, accepts conservative ferret anchor cells from current and previous enemy positions, and suppresses hidden-area fill when ferret ownership cannot be mapped safely.
- Run state now carries cumulative elapsed time alongside current level selection and lives.
- Audio cues are synthesized at runtime through a small shared manager so menu and gameplay scenes can trigger feedback without asset-loading complexity.
- `GameScene` remains the single source of HUD snapshot data while `hudRenderer.js` updates the external DOM strip and `boardRenderer.js` stays focused on canvas presentation.
- `GameScene` delegates background masking, debug snapshot publishing, progression payload building, and timer/clock bookkeeping to small scene-support modules so the main scene class stays focused on orchestration.
- Temporary win and Game Over flows receive summary payloads from `GameScene` so `BootScene` can show final run time without owning gameplay timing logic, while sharing the same palette and panel language as gameplay.
- Sound enabled state is stored centrally and survives scene transitions, while cue-level cooldowns reduce noisy retriggering during repeated gameplay events.

## Guardrails

- Preserve fixed `1024x768` rendering unless the product direction changes
- Keep browser-only assumptions explicit
- Favor plain modules and clear data flow over framework-style indirection
- Only introduce new dependencies when a concrete problem justifies them
