# GAME SPEC

## Concept

Otter Xonix is a 2D territory-reveal game inspired by Xonix and Qix. The player controls an otter that exposes portions of a level image by carving through hidden space and safely reconnecting to revealed territory.

## Core Design Anchors

- The otter is the player avatar
- Level progress is communicated by revealing artwork
- Ferrets move only in hidden territory
- Chickens move only in revealed territory
- The game is desktop-only and keyboard-controlled
- The game runs at a fixed resolution of `1024x768`
- All UI text is English

## Controls Direction

- Keyboard is the only supported input method
- No mobile or touch interface is planned
- Exact key bindings can be finalized during gameplay implementation

## Current Phase

This repository is in bootstrap mode. The app should provide a clean, non-gameplay Phaser shell without implementing:

- player movement
- territory capture
- collisions
- scoring
- win or loss conditions
- asset loading pipelines beyond folder setup

## Early Gameplay Goals

- Build a grid or region model for hidden vs revealed space
- Support safe traversal on revealed boundaries
- Let the otter create risky paths through hidden territory
- Reveal image regions after successful enclosure
- Give enemy behavior clear territory ownership rules

## Non-Goals For This Step

- Full playable prototype
- Production art or audio
- Menus, save data, or progression systems
- Backend services of any kind
