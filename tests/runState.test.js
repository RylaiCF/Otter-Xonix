import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_RUN_LIVES,
  getNextLevelIndex,
  normalizeRunState,
} from '../src/game/levels.js';
import { formatRunTime, getCurrentRunTimeMs } from '../src/game/runTimer.js';

test('normalizeRunState clamps external data into the supported run bounds', () => {
  const runState = normalizeRunState({
    completedLevels: -3,
    elapsedTimeMs: -50,
    levelIndex: 999,
    lives: 999,
  });

  assert.equal(runState.levelIndex, 4);
  assert.equal(runState.lives, MAX_RUN_LIVES);
  assert.equal(runState.completedLevels, 0);
  assert.equal(runState.elapsedTimeMs, 0);
});

test('run timer helpers keep cumulative time deterministic', () => {
  assert.equal(getCurrentRunTimeMs(1_000, 5_000, 7_500), 3_500);
  assert.equal(formatRunTime(59_000), '00:59');
  assert.equal(formatRunTime(3_661_000), '1:01:01');
  assert.equal(getNextLevelIndex(4), null);
});
