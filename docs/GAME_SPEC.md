# GAME SPEC

## Concept

Otter Xonix is a 2D territory-reveal game inspired by Xonix and Qix. The player controls an otter that exposes portions of a level image by carving through hidden space and safely reconnecting to revealed territory.

## Core Design Anchors

- The otter is the player avatar
- Level progress is communicated by revealing artwork
- Ferrets move only in hidden territory
- Chickens move only in revealed territory and along the safe boundary
- The safe boundary is 2 cells thick around the playfield
- Ferrets and chickens move only on diagonal steps
- The game is desktop-only and keyboard-controlled
- The game runs at a fixed resolution of `1024x768`
- All UI text is English

## Controls Direction

- Keyboard is the only supported input method
- No mobile or touch interface is planned
- Exact key bindings can be finalized during gameplay implementation

## Current Phase

This repository is in the final stabilization milestone. The current build includes:

- a grid-based playfield model
- a fixed 2-cell safe boundary start position
- keyboard movement with Arrow keys and WASD
- one key press keeps movement active until redirected, blocked, or stopped by a completed capture
- held movement input now preserves the latest direction as turn intent until it becomes legal or is released
- starting from idle applies the first legal movement command immediately instead of waiting for the next full player step window
- visually smoothed otter, ferret, and chicken movement layered over the same fixed-step grid logic
- a capped fixed-step simulation loop that reduces visible burst catch-up after short frame drops
- active trail creation while moving from safe territory into hidden territory
- entering the otter's own active trail counts as immediate life loss, except for an ignored immediate reverse-input back into the adjacent trail cell while valid forward movement continues
- territory capture resolution using a grid-based flood fill
- territory capture preserves every hidden region connected to ferrets, and ambiguous ferret ownership suppresses hidden-area fill until level-complete reveal
- reveal percentage tracking with a 75% completion threshold on every level
- a centralized 5-level configuration with per-level background art and enemy tuning
- config-driven ferret and chicken counts with mild speed scaling across levels
- strictly diagonal ferret routing through hidden and active-trail cells
- strictly diagonal chicken routing through revealed cells and the safe boundary
- chickens can still reset to the nearest legal revealed territory after life loss when needed, while ferrets keep their current position and direction
- a shared-life run state with level-to-level carryover, bonus lives up to 5, and automatic level transitions
- a compact gameplay HUD above the playfield that shows only life icons and the current level
- a brief level-complete pause that fully reveals the current image and hides gameplay characters before the automatic transition
- cumulative run timing that starts on a fresh run, continues across levels, and resets on a new menu start
- procedural retro visuals for the otter, ferrets, chickens, territory states, and presentation overlays
- lightweight synthesized retro-arcade sound cues for menu confirmation, run start, captures, life loss, level completion, Game Over, and final victory
- a keyboard-driven sound toggle on `M` that stays consistent across scene transitions
- styled Game Over and final victory return flows through the BootScene menu

The current build still does not implement:

- scoring
- production art
- a full music or ambience system

## Early Gameplay Goals

- Build a grid or region model for hidden vs revealed space
- Support safe traversal on revealed boundaries
- Let the otter create risky paths through hidden territory
- Reveal image regions after successful enclosure
- Complete the level when revealed area reaches the target threshold
- Give enemy behavior clear territory ownership rules
- Reset the otter cleanly when an enemy hits the avatar, an unfinished trail, or the otter re-enters its own active trail outside the ignored immediate reverse-input case

## Non-Goals For This Step

- Full playable prototype
- Production art or a full music system
- Save data or progression systems
- Backend services of any kind
