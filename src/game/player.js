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
import { createMotionState, snapMotionToGrid, startGridMotion } from './motion.js';

export const PLAYER_MOVE_INTERVAL_MS = 64;
export const PLAYER_START = { x: 32, y: GRID_HEIGHT - BOUNDARY_THICKNESS };

export const DIRECTIONS = {
  up: { name: 'up', dx: 0, dy: -1 },
  down: { name: 'down', dx: 0, dy: 1 },
  left: { name: 'left', dx: -1, dy: 0 },
  right: { name: 'right', dx: 1, dy: 0 },
};

const OPPOSITE_DIRECTIONS = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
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
    ...createMotionState(PLAYER_START.x, PLAYER_START.y),
    trailHead: createTrailHeadState(),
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
    heldDirectionOrder: [],
    latestHeldDirection: null,
    fallbackHeldDirection: null,
    latchedDirection: null,
  };
}

export function pressDirection(inputState, code) {
  const directionName = DIRECTION_KEYS[code];

  if (!directionName) {
    return null;
  }

  if (inputState.heldDirections[directionName]) {
    return null;
  }

  inputState.heldDirections[directionName] = true;
  inputState.latchedDirection = directionName;
  inputState.heldDirectionOrder = inputState.heldDirectionOrder.filter(
    (heldDirection) => heldDirection !== directionName,
  );
  inputState.heldDirectionOrder.push(directionName);
  updateHeldDirectionPriority(inputState);

  return directionName;
}

export function releaseDirection(inputState, code) {
  const directionName = DIRECTION_KEYS[code];

  if (!directionName) {
    return null;
  }

  inputState.heldDirections[directionName] = false;
  inputState.heldDirectionOrder = inputState.heldDirectionOrder.filter(
    (heldDirection) => heldDirection !== directionName,
  );
  updateHeldDirectionPriority(inputState);

  return directionName;
}

export function resolveRequestedDirection(inputState) {
  return (
    inputState.latchedDirection ??
    inputState.latestHeldDirection ??
    inputState.fallbackHeldDirection ??
    null
  );
}

export function clearInputState(inputState) {
  inputState.heldDirections.up = false;
  inputState.heldDirections.down = false;
  inputState.heldDirections.left = false;
  inputState.heldDirections.right = false;
  inputState.heldDirectionOrder = [];
  inputState.latestHeldDirection = null;
  inputState.fallbackHeldDirection = null;
  inputState.latchedDirection = null;

  return inputState;
}

export function stepPlayer(
  player,
  playfield,
  inputState,
  motionTimeMs,
  moveDurationMs = PLAYER_MOVE_INTERVAL_MS,
) {
  player.queuedDirection = resolveRequestedDirection(inputState);

  const directionResult = resolveDirection(player, playfield);
  const directionName = directionResult.directionName;

  if (directionResult.selfCollision) {
    player.currentDirection = null;
    player.queuedDirection = null;
    return {
      moved: false,
      trailUpdated: false,
      trailClosed: false,
      closedTrailCells: [],
      selfCollision: true,
    };
  }

  if (!directionName) {
    clearInactiveLatchedDirection(inputState, player.currentDirection);
    player.currentDirection = null;
    player.queuedDirection = null;
    return {
      moved: false,
      trailUpdated: false,
      trailClosed: false,
      closedTrailCells: [],
      selfCollision: false,
    };
  }

  const direction = DIRECTIONS[directionName];
  const nextX = player.x + direction.dx;
  const nextY = player.y + direction.dy;
  const nextState = getCellState(playfield, nextX, nextY);

  consumeLatchedDirection(inputState, directionName);

  player.currentDirection = directionName;
  player.queuedDirection = null;
  startGridMotion(player, nextX, nextY, motionTimeMs, moveDurationMs);

  if (isSafeState(nextState)) {
    clearTrailHead(player);

    if (player.isTrailActive) {
      return {
        moved: true,
        trailUpdated: false,
        trailClosed: true,
        closedTrailCells: [...player.trailCells],
        selfCollision: false,
      };
    }

    return {
      moved: true,
      trailUpdated: false,
      trailClosed: false,
      closedTrailCells: [],
      selfCollision: false,
    };
  }

  if (nextState === CELL_STATES.HIDDEN) {
    setTrailHead(player, player.previousX, player.previousY, nextX, nextY);
    setCellState(playfield, nextX, nextY, CELL_STATES.ACTIVE_TRAIL);
    player.trailCells.push({ x: nextX, y: nextY });
    player.isTrailActive = true;
  }

  return {
    moved: true,
    trailUpdated: nextState === CELL_STATES.HIDDEN,
    trailClosed: false,
    closedTrailCells: [],
    selfCollision: false,
  };
}

export function resetPlayerTrail(player) {
  player.trailCells = [];
  player.isTrailActive = false;
  clearTrailHead(player);
}

export function clearPlayerTrail(playfield, player) {
  clearTrail(playfield, player.trailCells);
  resetPlayerTrail(player);
}

export function snapPlayerMotion(player, timeMs = 0) {
  clearTrailHead(player);
  return snapMotionToGrid(player, timeMs);
}

function createTrailHeadState() {
  return {
    isVisible: false,
    fromX: 0,
    fromY: 0,
    toX: 0,
    toY: 0,
  };
}

function setTrailHead(player, fromX, fromY, toX, toY) {
  player.trailHead.isVisible = true;
  player.trailHead.fromX = fromX;
  player.trailHead.fromY = fromY;
  player.trailHead.toX = toX;
  player.trailHead.toY = toY;
}

function clearTrailHead(player) {
  player.trailHead.isVisible = false;
}

function resolveDirection(player, playfield) {
  const candidates = [player.queuedDirection, player.currentDirection].filter(
    (directionName, index, values) =>
      Boolean(directionName) && values.indexOf(directionName) === index,
  );

  for (const directionName of candidates) {
    const moveResult = inspectMove(player, playfield, directionName);

    if (moveResult.selfCollision) {
      if (shouldIgnoreReverseIntoTrail(player, playfield, directionName)) {
        continue;
      }

      return { directionName: null, selfCollision: true };
    }

    if (moveResult.canMove) {
      return { directionName, selfCollision: false };
    }
  }

  return { directionName: null, selfCollision: false };
}

function inspectMove(player, playfield, directionName) {
  if (!directionName || !DIRECTIONS[directionName]) {
    return { canMove: false, selfCollision: false };
  }

  const direction = DIRECTIONS[directionName];
  const nextX = player.x + direction.dx;
  const nextY = player.y + direction.dy;

  if (!isInsideGrid(nextX, nextY)) {
    return { canMove: false, selfCollision: false };
  }

  const nextState = getCellState(playfield, nextX, nextY);

  if (nextState === CELL_STATES.ACTIVE_TRAIL) {
    return { canMove: false, selfCollision: true };
  }

  if (isSafeCell(playfield, player.x, player.y)) {
    return {
      canMove: isSafeState(nextState) || nextState === CELL_STATES.HIDDEN,
      selfCollision: false,
    };
  }

  return {
    canMove: isSafeState(nextState) || nextState === CELL_STATES.HIDDEN,
    selfCollision: false,
  };
}

function shouldIgnoreReverseIntoTrail(player, playfield, directionName) {
  if (
    !player.currentDirection ||
    directionName !== player.queuedDirection ||
    !isOppositeDirection(directionName, player.currentDirection)
  ) {
    return false;
  }

  const currentMoveResult = inspectMove(player, playfield, player.currentDirection);

  return currentMoveResult.canMove && !currentMoveResult.selfCollision;
}

function isOppositeDirection(directionName, currentDirection) {
  return OPPOSITE_DIRECTIONS[directionName] === currentDirection;
}

function updateHeldDirectionPriority(inputState) {
  inputState.latestHeldDirection =
    inputState.heldDirectionOrder[inputState.heldDirectionOrder.length - 1] ?? null;
  inputState.fallbackHeldDirection =
    inputState.heldDirectionOrder[inputState.heldDirectionOrder.length - 2] ?? null;
}

function consumeLatchedDirection(inputState, directionName) {
  if (inputState.latchedDirection === directionName) {
    inputState.latchedDirection = null;
  }
}

function clearInactiveLatchedDirection(inputState, currentDirection) {
  if (!inputState.latchedDirection) {
    return;
  }

  if (currentDirection) {
    return;
  }

  if (inputState.heldDirections[inputState.latchedDirection]) {
    return;
  }

  inputState.latchedDirection = null;
}
