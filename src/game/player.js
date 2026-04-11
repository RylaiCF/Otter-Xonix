import {
  BOUNDARY_THICKNESS,
  CELL_STATES,
  GRID_HEIGHT,
  clearTrail,
  getCellState,
  isInsideGrid,
  isSafeCell,
  isSafeState,
  setCellState,
} from './playfield.js';

export const STEP_INTERVAL = 90;
export const PLAYER_START = { x: 32, y: GRID_HEIGHT - BOUNDARY_THICKNESS };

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
    requestedDirection: null,
  };
}

export function applyKeyState(inputState, code, isDown) {
  const directionName = DIRECTION_KEYS[code];

  if (!directionName) {
    return null;
  }

  if (isDown) {
    inputState.requestedDirection = directionName;
  }

  return directionName;
}

export function stepPlayer(player, playfield, inputState) {
  if (inputState.requestedDirection) {
    player.queuedDirection = inputState.requestedDirection;
    inputState.requestedDirection = null;
  }

  const directionName = resolveDirection(player, playfield);

  if (!directionName) {
    player.currentDirection = null;
    player.queuedDirection = null;
    return { moved: false, trailClosed: false, closedTrailCells: [] };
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
      return {
        moved: true,
        trailClosed: true,
        closedTrailCells: [...player.trailCells],
      };
    }

    return { moved: true, trailClosed: false, closedTrailCells: [] };
  }

  if (nextState === CELL_STATES.HIDDEN) {
    setCellState(playfield, nextX, nextY, CELL_STATES.ACTIVE_TRAIL);
    player.trailCells.push({ x: nextX, y: nextY });
    player.isTrailActive = true;
  }

  return { moved: true, trailClosed: false, closedTrailCells: [] };
}

export function resetPlayerTrail(player) {
  player.trailCells = [];
  player.isTrailActive = false;
}

export function clearPlayerTrail(playfield, player) {
  clearTrail(playfield, player.trailCells);
  resetPlayerTrail(player);
}

function resolveDirection(player, playfield) {
  const candidates = [player.queuedDirection, player.currentDirection].filter(
    (directionName, index, values) =>
      Boolean(directionName) && values.indexOf(directionName) === index,
  );

  for (const directionName of candidates) {
    if (canMove(player, playfield, directionName)) {
      return directionName;
    }
  }

  return null;
}

function canMove(player, playfield, directionName) {
  if (!directionName || !DIRECTIONS[directionName]) {
    return false;
  }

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
