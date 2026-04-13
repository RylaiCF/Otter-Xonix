import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CELL_STATES,
  createPlayfield,
  setCellState,
} from '../src/game/playfield.js';
import { resolveTerritoryCapture } from '../src/game/territoryCapture.js';

function createVerticalTrail(playfield, x, startY, endY) {
  const trailCells = [];

  for (let y = startY; y <= endY; y += 1) {
    setCellState(playfield, x, y, CELL_STATES.ACTIVE_TRAIL);
    trailCells.push({ x, y });
  }

  return trailCells;
}

test('resolveTerritoryCapture preserves the hidden component attached to a ferret seed', () => {
  const playfield = createPlayfield();
  const trailCells = createVerticalTrail(playfield, 10, 2, 45);
  const result = resolveTerritoryCapture(playfield, trailCells, {
    preservedHiddenSeeds: [{ x: 3, y: 3 }],
    revealTargetPercent: 90,
  });

  assert.equal(result.fillSuppressed, false);
  assert.equal(result.levelComplete, false);
  assert.ok(result.revealedTrailCells.some((cell) => cell.x === 10 && cell.y === 2));
  assert.ok(result.preservedHiddenCells.some((cell) => cell.x === 3 && cell.y === 3));
  assert.ok(result.capturedCells.some((cell) => cell.x === 11 && cell.y === 3));
  assert.ok(!result.capturedCells.some((cell) => cell.x === 3 && cell.y === 3));
});

test('resolveTerritoryCapture suppresses fill when preservation seeds do not resolve to hidden territory', () => {
  const playfield = createPlayfield();
  const trailCells = createVerticalTrail(playfield, 10, 2, 45);
  const result = resolveTerritoryCapture(playfield, trailCells, {
    preservedHiddenSeeds: [{ x: 10, y: 10 }],
  });

  assert.equal(result.fillSuppressed, true);
  assert.equal(result.capturedCells.length, 0);
  assert.ok(result.preservedHiddenCells.length > 0);
});
