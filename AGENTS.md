# AGENTS.md

## Project Snapshot
- Project name: Otter Xonix
- Goal: build a portfolio-grade 2D browser game inspired by Xonix/Qix
- Theme: an otter reveals level images while territory-based enemies react to revealed vs hidden space
- Current phase: bootstrap only; do not implement gameplay unless the task explicitly requests it

## Stack And Constraints
- Vanilla JavaScript
- Phaser 3
- Vite
- No backend
- No TypeScript
- Desktop only
- Fixed game resolution: 1024x768
- English UI text
- Local development only

## Working Rules
- Keep changes small, reviewable, and easy to explain.
- Prefer simple modules over framework-like abstractions.
- Do not add dependencies unless they are clearly necessary for the requested task.
- Preserve the fixed-size Phaser shell and desktop-only assumptions unless asked to change them.
- Update the docs in `docs/` when a task meaningfully changes architecture, scope, or workflow.

## Folder Intent
- `src/`: runtime code and future game modules
- `src/game/`: Phaser config, scene wiring, and game-specific code
- `public/audio/`: audio assets
- `public/levels/`: level images and metadata
- `docs/`: living project docs, roadmap, and AI workflow guidance

## Expected Workflow
- Read `README.md` and the relevant doc in `docs/` before making larger changes.
- Keep prompts, workflow notes, and playtest notes up to date as the project evolves.
- Avoid premature optimization, backend assumptions, and mobile UI work in this repo.
