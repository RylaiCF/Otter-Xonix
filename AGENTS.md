# AGENTS.md

## Project Snapshot
- Project name: Otter Xonix
- Goal: build a portfolio-grade 2D browser game inspired by Xonix/Qix
- Theme: an otter reveals level images while territory-based enemies react to revealed vs hidden space
- Current phase: follow `docs/PLAN.md` for milestone status and near-term execution order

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

## Core Game Invariants
- The game stays desktop-only at a fixed `1024x768` resolution.
- Keyboard is the only supported control scheme.
- UI text stays in English.
- The project remains front-end only with no backend.
- The otter is the player avatar.
- Ferrets move only in hidden territory.
- Chickens move only in revealed territory.
- Level progress is expressed through revealing image area.

## Planning Workflow
- Read `README.md`, `docs/GAME_SPEC.md`, and the relevant technical docs before larger changes.
- Check `docs/PLAN.md` before implementation to confirm the active milestone, sequencing, and acceptance target.
- If a task changes milestone scope, order, or completion state, update `docs/PLAN.md` in the same change.
- Use `docs/ROADMAP.md` for phase-level direction and `docs/PLAN.md` for the current execution plan.
- Keep changes small, reviewable, and aligned to one milestone or one clearly scoped support task.

## Validation Rules
- Run the smallest relevant validation first for the files you changed.
- For code changes, run `npm run build` before closing the task unless the user explicitly limits validation or an environment issue blocks it.
- For UI or gameplay-facing changes, also perform a quick manual smoke check in the browser when feasible.
- For doc-only changes, proofread for consistency against `README.md`, `docs/GAME_SPEC.md`, and `docs/PLAN.md`.
- In Codex Desktop on Windows, prefer the managed preview actions referenced by `.codex/environments/environment.toml` instead of raw `npm run dev`.
- If a validation step is skipped or blocked, state that clearly in the handoff.

## Definition Of Done
- The requested change is implemented without unrelated edits.
- Relevant validation is completed or any blockage is clearly explained.
- Affected docs are updated when behavior, workflow, or milestone status changed.
- The result respects all core game invariants and repo constraints.
- The handoff notes summarize what changed, how it was checked, and any remaining risks.

## Commit Discipline
- Keep commits focused on one task or one tightly related set of edits.
- Do not mix gameplay work, refactors, and doc cleanup in the same commit without a strong reason.
- Do not make speculative cleanup changes that are unrelated to the requested task.
- Keep commit messages concise and descriptive.
- Do not claim work is ready if validation notes are missing.

## Working Rules
- Prefer simple modules over framework-like abstractions.
- Do not add dependencies unless they are clearly necessary for the requested task.
- Preserve the fixed-size Phaser shell and desktop-only assumptions unless asked to change them.
- Update the docs in `docs/` when a task meaningfully changes architecture, scope, or workflow.

## Folder Intent
- `src/`: runtime code and future game modules
- `src/game/`: Phaser config, scene wiring, and game-specific code
- `public/audio/`: audio assets
- `public/levels/`: level images and metadata
- `docs/`: living project docs, roadmap, milestone plan, and AI workflow guidance

## Expected Workflow
- Read `README.md` and the relevant doc in `docs/` before making larger changes.
- Keep `docs/PLAN.md`, workflow notes, and playtest notes up to date as the project evolves.
- Avoid premature optimization, backend assumptions, and mobile UI work in this repo.
- Treat `.codex-preview.pid` and matching preview logs as managed Codex state; only stop processes recorded there and do not kill unrelated local Node or Vite sessions.
