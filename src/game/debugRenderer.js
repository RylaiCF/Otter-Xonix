import {
  CELL_SIZE,
  CELL_STATES,
  GRID_HEIGHT,
  GRID_WIDTH,
  getCellState,
} from './playfield.js';

const CELL_COLORS = {
  [CELL_STATES.HIDDEN]: { color: 0x081313, alpha: 0.88 },
  [CELL_STATES.REVEALED]: { color: 0xe8f5ee, alpha: 0.08 },
  [CELL_STATES.BOUNDARY]: { color: 0x9fd8bf, alpha: 0.86 },
  [CELL_STATES.ACTIVE_TRAIL]: { color: 0xffb84d, alpha: 1 },
};

export function createDebugRenderer(scene) {
  const graphics = scene.add.graphics();
  const levelCompleteText = scene.add
    .text(scene.scale.width / 2, scene.scale.height / 2, '', {
      fontFamily: 'Georgia, Times New Roman, serif',
      fontSize: '42px',
      color: '#f7f3e6',
      align: 'center',
      lineSpacing: 12,
    })
    .setDepth(3)
    .setOrigin(0.5)
    .setVisible(false);

  return { graphics, levelCompleteText };
}

export function renderDebugScene(renderer, playfield, player, sceneState = {}) {
  const { graphics, levelCompleteText } = renderer;
  const boardWidth = GRID_WIDTH * CELL_SIZE;
  const boardHeight = GRID_HEIGHT * CELL_SIZE;
  const enemies = sceneState.enemies ?? [];
  const revealStats = sceneState.revealStats ?? {
    revealedCells: 0,
    totalRevealableCells: 0,
    percent: 0,
  };
  const levelNumber = sceneState.levelNumber ?? 1;
  const transitionSummary = sceneState.transitionSummary ?? null;

  graphics.clear();
  graphics.fillStyle(0x081313, 0.12);
  graphics.fillRect(0, 0, boardWidth, boardHeight);

  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    for (let x = 0; x < GRID_WIDTH; x += 1) {
      const state = getCellState(playfield, x, y);
      const style = CELL_COLORS[state];

      if (!style || style.alpha <= 0) {
        continue;
      }

      graphics.fillStyle(style.color, style.alpha);
      graphics.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE - 1, CELL_SIZE - 1);
    }
  }

  graphics.lineStyle(2, 0xcfe9d8, 0.65);
  graphics.strokeRect(1, 1, boardWidth - 2, boardHeight - 2);

  enemies.forEach((enemy) => {
    drawEnemy(graphics, enemy);
  });

  graphics.fillStyle(0xd96c6c, 1);
  graphics.fillCircle(
    player.x * CELL_SIZE + CELL_SIZE / 2,
    player.y * CELL_SIZE + CELL_SIZE / 2,
    CELL_SIZE * 0.34,
  );

  if (sceneState.levelComplete) {
    graphics.fillStyle(0x061011, 0.72);
    graphics.fillRoundedRect(280, 280, 464, 168, 20);
    graphics.lineStyle(2, 0xcfe9d8, 0.5);
    graphics.strokeRoundedRect(280, 280, 464, 168, 20);
    levelCompleteText.setText(buildLevelCompleteCopy(levelNumber, revealStats, transitionSummary));
    levelCompleteText.setVisible(true);
    return;
  }

  levelCompleteText.setVisible(false);
}

function formatPercent(percent) {
  return `${percent.toFixed(1)}%`;
}

function drawEnemy(graphics, enemy) {
  const centerX = enemy.x * CELL_SIZE + CELL_SIZE / 2;
  const centerY = enemy.y * CELL_SIZE + CELL_SIZE / 2;

  if (enemy.kind === 'chicken') {
    graphics.fillStyle(0xf0d46a, 1);
    graphics.fillPoints(
      [
        { x: centerX, y: centerY - CELL_SIZE * 0.34 },
        { x: centerX + CELL_SIZE * 0.34, y: centerY },
        { x: centerX, y: centerY + CELL_SIZE * 0.34 },
        { x: centerX - CELL_SIZE * 0.34, y: centerY },
      ],
      true,
    );
    return;
  }

  graphics.fillStyle(0xff7c7c, 1);
  graphics.fillRect(
    centerX - CELL_SIZE * 0.28,
    centerY - CELL_SIZE * 0.28,
    CELL_SIZE * 0.56,
    CELL_SIZE * 0.56,
  );
}

function buildLevelCompleteCopy(levelNumber, revealStats, transitionSummary) {
  if (!transitionSummary) {
    return `Level ${levelNumber} Complete\n${formatPercent(revealStats.percent)} revealed`;
  }

  const lifeCopy = transitionSummary.bonusAwarded
    ? `+1 life -> ${transitionSummary.nextLives}`
    : `Lives stay at ${transitionSummary.nextLives}`;
  const nextCopy = transitionSummary.isFinal
    ? 'Preparing final win flow'
    : `Next: Level ${transitionSummary.nextLevelNumber}`;

  return [
    `Level ${levelNumber} Complete`,
    `${formatPercent(revealStats.percent)} revealed`,
    `${lifeCopy}  |  ${nextCopy}`,
  ].join('\n');
}
