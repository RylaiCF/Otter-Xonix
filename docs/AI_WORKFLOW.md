# AI WORKFLOW

## Purpose

Use AI assistance to accelerate implementation while keeping the project coherent, lightweight, and easy to review.

## Working Expectations

- Start by reading the relevant docs before making larger changes
- Make focused changes that solve the requested task without broad unrelated refactors
- Prefer simple JavaScript modules over abstract architecture
- Do not add dependencies unless they are clearly justified
- Keep the fixed desktop shell and project constraints intact unless the task changes them
- For Codex Desktop smoke checks, prefer the managed preview actions referenced by `.codex/environments/environment.toml` instead of raw `npm run dev`
- Run `npm test` for pure gameplay logic whenever a change touches capture rules, movement, progression, or other non-rendering modules
- Run browser automation through `npm run smoke:browser` or `node scripts/browser-smoke.mjs` so smoke checks stay independent from transient `npx` package resolution
- If a browser is not discoverable through the default lookup chain on a developer machine, set `OTTER_XONIX_BROWSER` explicitly instead of hardcoding machine-specific paths in the repo
- If process spawning is restricted in a local environment, start Chromium manually with a remote debugging port and point the smoke runner at it with `OTTER_XONIX_CDP_PORT` or `OTTER_XONIX_CDP_WS_URL`

## Documentation Hygiene

- Update `README.md` when the setup or run instructions change
- Update `docs/ARCHITECTURE.md` when module boundaries or runtime flow change
- Update `docs/GAME_SPEC.md` when game rules or scope change
- Capture future testing outcomes in `docs/PLAYTEST_NOTES.md`
- Keep Codex-specific run and cleanup instructions aligned with `.codex/environments/environment.toml`, `scripts/codex-managed-preview.mjs`, and the managed preview PID/log files
- Keep the CDP-based smoke runner aligned with `scripts/browser-smoke.mjs` and the preview URL it targets

## Suggested Session Flow

1. Re-state the task and inspect the current code
2. Make focused, reviewable edits
3. Run the relevant validation steps
4. Summarize what changed, what was verified, and any remaining risks
