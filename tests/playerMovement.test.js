import test from 'node:test';
import assert from 'node:assert/strict';

import { createPlayfield } from '../src/game/playfield.js';
import {
  createInputState,
  createPlayerState,
  pressDirection,
  stepPlayer,
} from '../src/game/player.js';

test('stepPlayer ignores an immediate reverse input back into the adjacent trail cell', () => {
  const playfield = createPlayfield();
  const player = createPlayerState();
  const inputState = createInputState();

  pressDirection(inputState, 'ArrowUp');

  let result = stepPlayer(player, playfield, inputState, 0);
  assert.equal(result.moved, true);
  assert.equal(player.y, 45);

  result = stepPlayer(player, playfield, inputState, 64);
  assert.equal(result.moved, true);
  assert.equal(player.y, 44);
  assert.equal(player.isTrailActive, true);

  pressDirection(inputState, 'ArrowDown');
  result = stepPlayer(player, playfield, inputState, 128);

  assert.equal(result.selfCollision, false);
  assert.equal(result.moved, true);
  assert.equal(player.currentDirection, 'up');
  assert.equal(player.y, 43);
});
