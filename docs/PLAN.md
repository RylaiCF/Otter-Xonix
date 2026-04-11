# PLAN

## Purpose And Usage

This document is the living milestone plan for active execution. Use it to track the next implementation target, milestone status, and milestone-level acceptance criteria.

- `docs/ROADMAP.md` defines the high-level phase map.
- `docs/PLAN.md` defines the current milestone queue and what each milestone must deliver.
- Update this file when milestone scope, order, or status changes.

## Status Convention

- `Planned`: defined but not started
- `In Progress`: active implementation target
- `Done`: accepted and stable enough to build on
- `Blocked`: cannot proceed until a dependency or decision is resolved

## Milestones

### 1. Scene Shell
**Status:** Done

Create the Phaser app shell, fixed-size viewport, and base scene flow needed to start gameplay work.

- A fixed `1024x768` Phaser scene loads reliably through Vite.
- The runtime stays desktop-only and keyboard-oriented.
- Scene bootstrapping is clear enough to support future menu and gameplay scenes.

### 2. Grid And Player Movement
**Status:** Done

Establish the playfield model and the otter's movement rules across revealed and hidden space.

- A grid or equivalent territory model distinguishes revealed, hidden, boundary, and active trail states.
- The otter can move predictably with keyboard input.
- Movement rules for safe travel versus risky traversal are explicit and testable.

### 3. Territory Capture
**Status:** Done

Implement enclosure detection and convert completed captures into revealed image space.

- Closed paths are detected without ambiguous edge handling.
- Captured territory is resolved into revealed area consistently.
- Failed or interrupted capture attempts reset cleanly.
- Reveal percentage is tracked against non-boundary cells.
- A temporary level-complete state triggers at 75% revealed area.

### 4. Enemies And Life Loss
**Status:** Done

Add enemies and define failure conditions around unsafe movement and territory ownership.

- Ferrets stay constrained to hidden territory.
- Chickens stay constrained to revealed territory and the safe boundary.
- Life loss rules are clear when the otter or active trail is hit.

### 5. Level Progression
**Status:** Done

Define level completion, level loading, and progression across multiple reveal targets.

- A centralized config drives 5 ordered levels with unique backgrounds and per-level enemy tuning.
- Each level completes at the configured reveal target and transitions predictably to the next level.
- Level 5 ends in a temporary win flow while Game Over still returns to the main menu.

### 6. HUD And Cumulative Timer
**Status:** Done

Add the basic play HUD and time tracking needed for playability and evaluation.

- The HUD communicates only the most important run state without obscuring the playfield.
- A cumulative timer persists across levels within a run.
- Timer behavior is paused and reset consistently at the correct moments.

### 7. Retro Visuals
**Status:** Done

Bring the project closer to its intended portfolio-grade presentation without changing core rules.

- The art direction supports a retro arcade read while fitting the otter theme.
- Reveal states, hazards, and safe boundaries are visually distinct.
- Effects improve readability and feel without obscuring gameplay.

### 8. Audio
**Status:** Done

Add lightweight sound feedback that reinforces game state and player feedback without overcomplicating the front-end-only runtime.

- Core menu and gameplay events have readable sound feedback.
- Audio remains lightweight, retro-arcade appropriate, and safe under repeated triggers.
- Sound state can be managed cleanly across scene transitions and tuned later without large refactors.

### 9. Documentation Polish
**Status:** Planned

Bring the repo docs into a clean handoff state for sustained development and review.

- Specs, architecture notes, and workflow docs match the implemented game state.
- Playtest and prompt logs are usable without reformatting.
- Contributor instructions remain concise and current.

### 10. Final Stabilization
**Status:** Done

Prepare the project for portfolio presentation with predictable behavior and reduced implementation risk.

- Core loops are stable across repeated manual play sessions.
- Major regressions, dead ends, and unclear feedback are resolved.
- Build output and local development flow are reliable enough for final review.

## Near-Term Sequence

The current recommended order is:

1. Complete the scene shell cleanup only as needed to support gameplay work.
2. Build grid and player movement before any capture or enemy logic.
3. Finish territory capture before adding full enemy and life-loss behavior.
4. Continue from the stable HUD-enabled prototype into retro visuals and audio.
5. Apply doc polish and final stabilization after the main gameplay loop is fully readable.
