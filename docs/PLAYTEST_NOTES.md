# PLAYTEST NOTES

## Session

- Date: 2026-04-11
- Build: milestone 10 stabilization candidate
- Tester: Codex
- Focus: final stabilization smoke pass across scene flow, timer carryover, life loss, restart behavior, and final victory flow

## Observations

- What felt clear: menu-to-run transitions, HUD readability, respawn behavior, and end-state return flows remained predictable after the stabilization fixes.
- What felt confusing: no new confusing flow was introduced during the smoke pass.
- What felt unfair: no new unfair collision or reset behavior was observed in the covered scenarios.
- What was missing: portfolio-nice but intentionally out-of-scope items still remain, such as scoring, production art, and a fuller music/ambience layer.

## Issues To Follow Up

- Item: none from the milestone 10 smoke pass.

## Next Actions

- Action: keep future playtests focused on feel/balance tuning rather than architecture changes.
- Action: preserve the current managed preview flow for Codex Desktop smoke checks.

## Performance Baseline Checklist

- Date: 2026-04-12
- Build: next gameplay verification pass with dev-only perf instrumentation
- Focus: capture a reproducible gameplay baseline for micro-stutters before choosing an optimization patch
- Console access: inspect `window.__otterXonixPerf` or call `window.__otterXonixPerf.printSummary()`

### Scenarios To Capture

- Scenario: idle on level start for 10 seconds
- Scenario: move along the safe boundary for 10 seconds
- Scenario: extend an active trail through hidden territory for 10 seconds
- Scenario: complete several small captures back to back
- Scenario: run a late level with the highest enemy count available

### Metrics To Record

- Metric: `frame.avg`, `frame.p95`, and `frame.max`
- Metric: `simulation.avg`, `simulation.p95`, and `simulation.max`
- Metric: `renderBoard.avg`, `renderBoard.p95`, and `renderBoard.max`
- Metric: `steps.last`, `steps.max`, and `stepsCappedCount`
- Metric: `boardRedrawsLastSecond`
- Metric: `enemyCount`, `trailLength`, and `levelIndex` at the time of the sample

### Decision Goal

- Goal: identify whether the next optimization should target full-board redraw, dynamic overlay work, or burst simulation catch-up.

## Template

### Session

- Date:
- Build:
- Tester:
- Focus:

### Observations

- What felt clear:
- What felt confusing:
- What felt unfair:
- What was missing:

### Issues To Follow Up

- Item:
- Item:

### Next Actions

- Action:
- Action:
