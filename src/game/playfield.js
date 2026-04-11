export const CELL_SIZE = 16;
export const GRID_WIDTH = 64;
export const GRID_HEIGHT = 48;
export const BOUNDARY_THICKNESS = 2;

export const CELL_STATES = {
  HIDDEN: 'hidden',
  REVEALED: 'revealed',
  BOUNDARY: 'boundary',
  ACTIVE_TRAIL: 'activeTrail',
};

const SAFE_STATES = new Set([CELL_STATES.REVEALED, CELL_STATES.BOUNDARY]);

export function createPlayfield() {
  const cells = [];

  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    const row = [];

    for (let x = 0; x < GRID_WIDTH; x += 1) {
      const isEdge = isBoundaryCoordinate(x, y, GRID_WIDTH, GRID_HEIGHT);

      row.push(isEdge ? CELL_STATES.BOUNDARY : CELL_STATES.HIDDEN);
    }

    cells.push(row);
  }

  return {
    cells,
    width: GRID_WIDTH,
    height: GRID_HEIGHT,
    cellSize: CELL_SIZE,
  };
}

export function isInsideGrid(x, y) {
  return x >= 0 && y >= 0 && x < GRID_WIDTH && y < GRID_HEIGHT;
}

export function getCellState(playfield, x, y) {
  if (!isInsideGrid(x, y)) {
    return null;
  }

  return playfield.cells[y][x];
}

export function setCellState(playfield, x, y, state) {
  if (!isInsideGrid(x, y)) {
    return false;
  }

  playfield.cells[y][x] = state;
  return true;
}

export function setCellsState(playfield, cells, state) {
  const changedCells = [];

  cells.forEach(({ x, y }) => {
    if (!isInsideGrid(x, y)) {
      return;
    }

    if (playfield.cells[y][x] === state) {
      return;
    }

    playfield.cells[y][x] = state;
    changedCells.push({ x, y });
  });

  return changedCells;
}

export function isSafeState(state) {
  return SAFE_STATES.has(state);
}

export function isSafeCell(playfield, x, y) {
  return isSafeState(getCellState(playfield, x, y));
}

export function clearTrail(playfield, trailCells) {
  trailCells.forEach(({ x, y }) => {
    if (getCellState(playfield, x, y) === CELL_STATES.ACTIVE_TRAIL) {
      setCellState(playfield, x, y, CELL_STATES.HIDDEN);
    }
  });
}

export function getRevealStats(playfield) {
  let totalRevealableCells = 0;
  let revealedCells = 0;

  for (let y = BOUNDARY_THICKNESS; y < playfield.height - BOUNDARY_THICKNESS; y += 1) {
    for (let x = BOUNDARY_THICKNESS; x < playfield.width - BOUNDARY_THICKNESS; x += 1) {
      totalRevealableCells += 1;

      if (playfield.cells[y][x] === CELL_STATES.REVEALED) {
        revealedCells += 1;
      }
    }
  }

  const percent =
    totalRevealableCells === 0 ? 0 : (revealedCells / totalRevealableCells) * 100;

  return {
    revealedCells,
    totalRevealableCells,
    percent,
  };
}

export function getRevealableCells(playfield) {
  const cells = [];

  for (let y = BOUNDARY_THICKNESS; y < playfield.height - BOUNDARY_THICKNESS; y += 1) {
    for (let x = BOUNDARY_THICKNESS; x < playfield.width - BOUNDARY_THICKNESS; x += 1) {
      cells.push({ x, y });
    }
  }

  return cells;
}

function isBoundaryCoordinate(x, y, width, height) {
  return (
    x < BOUNDARY_THICKNESS ||
    y < BOUNDARY_THICKNESS ||
    x >= width - BOUNDARY_THICKNESS ||
    y >= height - BOUNDARY_THICKNESS
  );
}
