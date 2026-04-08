import {
  CELL_SIZE,
  CELL_STATES,
  GRID_HEIGHT,
  GRID_WIDTH,
  getCellState,
} from './playfield.js';

const CELL_COLORS = {
  [CELL_STATES.HIDDEN]: 0x122a2d,
  [CELL_STATES.REVEALED]: 0x4b8f80,
  [CELL_STATES.BOUNDARY]: 0x9fd8bf,
  [CELL_STATES.ACTIVE_TRAIL]: 0xffb84d,
};

export function createDebugRenderer(scene) {
  const graphics = scene.add.graphics();
  const debugText = scene.add
    .text(12, 12, '', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif',
      fontSize: '16px',
      color: '#f4f5ef',
      lineSpacing: 4,
    })
    .setDepth(2);

  return { graphics, debugText };
}

export function renderDebugScene(renderer, playfield, player) {
  const { graphics, debugText } = renderer;
  const boardWidth = GRID_WIDTH * CELL_SIZE;
  const boardHeight = GRID_HEIGHT * CELL_SIZE;

  graphics.clear();
  graphics.fillStyle(0x081313, 1);
  graphics.fillRect(0, 0, boardWidth, boardHeight);

  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    for (let x = 0; x < GRID_WIDTH; x += 1) {
      const state = getCellState(playfield, x, y);
      const color = CELL_COLORS[state] ?? 0xff00ff;

      graphics.fillStyle(color, 1);
      graphics.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE - 1, CELL_SIZE - 1);
    }
  }

  graphics.lineStyle(2, 0xcfe9d8, 0.65);
  graphics.strokeRect(1, 1, boardWidth - 2, boardHeight - 2);

  graphics.fillStyle(0x061011, 0.86);
  graphics.fillRoundedRect(8, 8, 292, 94, 12);
  graphics.lineStyle(1, 0xa8d2c2, 0.45);
  graphics.strokeRoundedRect(8, 8, 292, 94, 12);

  graphics.fillStyle(0xd96c6c, 1);
  graphics.fillCircle(
    player.x * CELL_SIZE + CELL_SIZE / 2,
    player.y * CELL_SIZE + CELL_SIZE / 2,
    CELL_SIZE * 0.34,
  );

  debugText.setText([
    `Cell: ${player.x}, ${player.y}`,
    `State: ${getCellState(playfield, player.x, player.y)}`,
    `Trail active: ${player.isTrailActive ? 'yes' : 'no'}`,
    `Trail length: ${player.trailCells.length}`,
  ]);
}
