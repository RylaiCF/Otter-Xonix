import {
  CELL_STATES,
  clearTrail,
  getCellState,
  isInsideGrid,
  isSafeCell,
  isSafeState,
  setCellState,
} from './playfield.js';

export const STEP_INTERVAL = 90;
export const PLAYER_START = { x: 32, y: 47 };

export const DIRECTIONS = {
  up: { name: 'up', dx: 0, dy: -1 },
  down: { name: 'down', dx: 0, dy: 1 },
  left: { name: 'left', dx: -1, dy: 0 },
  right: { name: 'right', dx: 1, dy: 0 },
};

const DIRECTION_KEYS = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

export function createPlayerState() {
  return {
    x: PLAYER_START.x,
    y: PLAYER_START.y,
    currentDirection: null,
    queuedDirection: null,
    isTrailActive: false,
    trailCells: [],
  };
}

export function createInputState() {
  return {
    heldDirections: {
      up: false,
      down: false,
      left: false,
      right: false,
    },
    pressOrder: {
      up: 0,
      down: 0,
      left: 0,
      right: 0,
    },
    sequence: 0,
  };
}

export function applyKeyState(inputState, code, isDown) {
  const directionName = DIRECTION_KEYS[code];

  if (!directionName) {
    return null;
  }

  inputState.heldDirections[directionName] = isDown;

  if (isDown) {
    inputState.sequence += 1;
    inputState.pressOrder[directionName] = inputState.sequence;
  }

  return directionName;
}

export function getLatestHeldDirection(inputState) {
  let latestName = null;
  let latestOrder = -1;

  Object.keys(inputState.heldDirections).forEach((directionName) => {
    if (!inputState.heldDirections[directionName]) {
      return;
    }

    const order = inputState.pressOrder[directionName];

    if (order > latestOrder) {
      latestOrder = order;
      latestName = directionName;
    }
  });

  return latestName;
}

export function stepPlayer(player, playfield, inputState) {
  const latestHeldDirection = getLatestHeldDirection(inputState);

  if (latestHeldDirection) {
    player.queuedDirection = latestHeldDirection;
  } else if (
    player.queuedDirection &&
    !inputState.heldDirections[player.queuedDirection]
  ) {
    player.queuedDirection = null;
  }

  const directionName = resolveDirection(player, playfield, inputState);

  if (!directionName) {
    player.currentDirection = null;
    return { moved: false, trailResolved: false };
  }

  const direction = DIRECTIONS[directionName];
  const nextX = player.x + direction.dx;
  const nextY = player.y + direction.dy;
  const nextState = getCellState(playfield, nextX, nextY);

  player.currentDirection = directionName;
  player.queuedDirection = null;
  player.x = nextX;
  player.y = nextY;

  if (isSafeState(nextState)) {
    if (player.isTrailActive) {
      clearTrail(playfield, player.trailCells);
      player.trailCells = [];
      player.isTrailActive = false;
      return { moved: true, trailResolved: true };
    }

    return { moved: true, trailResolved: false };
  }

  if (nextState === CELL_STATES.HIDDEN) {
    setCellState(playfield, nextX, nextY, CELL_STATES.ACTIVE_TRAIL);
    player.trailCells.push({ x: nextX, y: nextY });
    player.isTrailActive = true;
  }

  return { moved: true, trailResolved: false };
}

function resolveDirection(player, playfield, inputState) {
  const candidates = [];

  if (player.queuedDirection && inputState.heldDirections[player.queuedDirection]) {
    candidates.push(player.queuedDirection);
  }

  if (
    player.currentDirection &&
    inputState.heldDirections[player.currentDirection]
  ) {
    candidates.push(player.currentDirection);
  }

  const uniqueCandidates = candidates.filter(
    (directionName, index, values) => values.indexOf(directionName) === index,
  );

  for (const directionName of uniqueCandidates) {
    if (canMove(player, playfield, directionName)) {
      return directionName;
    }
  }

  return null;
}

function canMove(player, playfield, directionName) {
  const direction = DIRECTIONS[directionName];
  const nextX = player.x + direction.dx;
  const nextY = player.y + direction.dy;

  if (!isInsideGrid(nextX, nextY)) {
    return false;
  }

  const nextState = getCellState(playfield, nextX, nextY);

  if (nextState === CELL_STATES.ACTIVE_TRAIL) {
    return false;
  }

  if (isSafeCell(playfield, player.x, player.y)) {
    return isSafeState(nextState) || nextState === CELL_STATES.HIDDEN;
  }

  return isSafeState(nextState) || nextState === CELL_STATES.HIDDEN;
}
