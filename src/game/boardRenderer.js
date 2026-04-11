import {
  CELL_SIZE,
  CELL_STATES,
  GRID_HEIGHT,
  GRID_WIDTH,
  getCellState,
} from './playfield.js';
import { RETRO_COLORS, RETRO_TEXTURE_KEYS, ensureRetroTextures } from './retroStyle.js';

const ENTITY_TEXTURE_BY_KIND = {
  chicken: RETRO_TEXTURE_KEYS.chicken,
  ferret: RETRO_TEXTURE_KEYS.ferret,
};

export function createBoardRenderer(scene) {
  ensureRetroTextures(scene);

  const boardWidth = GRID_WIDTH * CELL_SIZE;
  const boardHeight = GRID_HEIGHT * CELL_SIZE;
  const boardGraphics = scene.add.graphics().setDepth(-1);

  const playerSprite = scene.add
    .image(0, 0, RETRO_TEXTURE_KEYS.otter)
    .setDepth(2)
    .setDisplaySize(24, 24);

  const levelCompletePanel = scene.add.graphics().setDepth(3).setVisible(false);
  const levelCompleteText = scene.add
    .text(scene.scale.width / 2, scene.scale.height / 2, '', {
      fontFamily: '"Lucida Console", "Courier New", monospace',
      fontSize: '22px',
      color: RETRO_COLORS.textPrimary,
      align: 'center',
      lineSpacing: 10,
    })
    .setDepth(4)
    .setOrigin(0.5)
    .setVisible(false);

  return {
    boardGraphics,
    boardHeight,
    boardWidth,
    enemySprites: new Map(),
    levelCompletePanel,
    levelCompleteText,
    playerSprite,
    scene,
  };
}

export function renderBoardScene(renderer, playfield, player, sceneState = {}) {
  const { boardGraphics, boardWidth, boardHeight, levelCompletePanel, levelCompleteText } = renderer;
  const enemies = sceneState.enemies ?? [];
  const revealStats = sceneState.revealStats ?? { percent: 0 };
  const levelNumber = sceneState.levelNumber ?? 1;
  const transitionSummary = sceneState.transitionSummary ?? null;
  const trailBrightPhase = Math.floor(renderer.scene.time.now / 180) % 2 === 0;

  boardGraphics.clear();
  drawBoardBackground(boardGraphics, boardWidth, boardHeight);

  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    for (let x = 0; x < GRID_WIDTH; x += 1) {
      drawCell(boardGraphics, x, y, getCellState(playfield, x, y), trailBrightPhase);
    }
  }

  drawBoardBorder(boardGraphics, boardWidth, boardHeight);
  updateEnemySprites(renderer, enemies);
  updatePlayerSprite(renderer, player);

  if (sceneState.levelComplete) {
    drawLevelCompletePanel(levelCompletePanel, transitionSummary);
    levelCompleteText.setText(buildLevelCompleteCopy(levelNumber, revealStats, transitionSummary));
    levelCompletePanel.setVisible(true);
    levelCompleteText.setVisible(true);
    return;
  }

  levelCompletePanel.clear();
  levelCompletePanel.setVisible(false);
  levelCompleteText.setVisible(false);
}

function drawCell(graphics, x, y, state, trailBrightPhase) {
  const drawX = x * CELL_SIZE;
  const drawY = y * CELL_SIZE;

  if (state === CELL_STATES.HIDDEN) {
    graphics.fillStyle(RETRO_COLORS.hiddenBase, 0.84);
    graphics.fillRect(drawX, drawY, CELL_SIZE, CELL_SIZE);
    graphics.fillStyle(RETRO_COLORS.hiddenStripe, 0.34);
    graphics.fillRect(drawX, drawY + 4, CELL_SIZE, 1);
    graphics.fillRect(drawX, drawY + 11, CELL_SIZE, 1);
    return;
  }

  if (state === CELL_STATES.REVEALED) {
    graphics.fillStyle(RETRO_COLORS.revealedTint, 0.14);
    graphics.fillRect(drawX, drawY, CELL_SIZE, CELL_SIZE);
    return;
  }

  if (state === CELL_STATES.BOUNDARY) {
    graphics.fillStyle(RETRO_COLORS.boundaryBase, 0.96);
    graphics.fillRect(drawX, drawY, CELL_SIZE, CELL_SIZE);
    graphics.lineStyle(2, RETRO_COLORS.boundaryGlow, 0.86);
    graphics.strokeRect(drawX + 1, drawY + 1, CELL_SIZE - 2, CELL_SIZE - 2);
    return;
  }

  if (state === CELL_STATES.ACTIVE_TRAIL) {
    graphics.fillStyle(RETRO_COLORS.trailShadow, 0.98);
    graphics.fillRect(drawX, drawY, CELL_SIZE, CELL_SIZE);
    graphics.fillStyle(RETRO_COLORS.trailBase, 0.98);
    graphics.fillRect(drawX + 2, drawY + 2, CELL_SIZE - 4, CELL_SIZE - 4);
    graphics.fillStyle(RETRO_COLORS.trailStripe, trailBrightPhase ? 0.9 : 0.6);
    graphics.fillRect(drawX + 3, drawY + 4, CELL_SIZE - 6, 2);
  }
}

function updateEnemySprites(renderer, enemies) {
  const activeIds = new Set();

  enemies.forEach((enemy) => {
    activeIds.add(enemy.id);

    let sprite = renderer.enemySprites.get(enemy.id);
    if (!sprite) {
      sprite = renderer.scene.add
        .image(0, 0, ENTITY_TEXTURE_BY_KIND[enemy.kind] ?? RETRO_TEXTURE_KEYS.ferret)
        .setDepth(2)
        .setDisplaySize(24, 24);
      renderer.enemySprites.set(enemy.id, sprite);
    }

    sprite.setVisible(true);
    sprite.setPosition(enemy.x * CELL_SIZE + CELL_SIZE / 2, enemy.y * CELL_SIZE + CELL_SIZE / 2);
  });

  renderer.enemySprites.forEach((sprite, id) => {
    if (activeIds.has(id)) {
      return;
    }

    sprite.setVisible(false);
  });
}

function updatePlayerSprite(renderer, player) {
  renderer.playerSprite.setPosition(
    player.x * CELL_SIZE + CELL_SIZE / 2,
    player.y * CELL_SIZE + CELL_SIZE / 2,
  );
}

function drawBoardBackground(graphics, boardWidth, boardHeight) {
  graphics.fillGradientStyle(
    RETRO_COLORS.backgroundDeep,
    RETRO_COLORS.backgroundDeep,
    RETRO_COLORS.background,
    RETRO_COLORS.background,
    0.45,
  );
  graphics.fillRect(0, 0, boardWidth, boardHeight);
}

function drawBoardBorder(graphics, boardWidth, boardHeight) {
  graphics.lineStyle(3, RETRO_COLORS.boundaryGlow, 0.58);
  graphics.strokeRect(1.5, 1.5, boardWidth - 3, boardHeight - 3);
  graphics.lineStyle(1, 0xffffff, 0.1);
  graphics.strokeRect(5.5, 5.5, boardWidth - 11, boardHeight - 11);
}

function drawLevelCompletePanel(graphics, transitionSummary) {
  graphics.clear();

  const accent = transitionSummary?.isFinal ? RETRO_COLORS.victory : RETRO_COLORS.warning;
  graphics.fillStyle(RETRO_COLORS.backgroundDeep, 0.82);
  graphics.fillRoundedRect(262, 276, 500, 176, 24);
  graphics.fillStyle(RETRO_COLORS.panelFill, 0.92);
  graphics.fillRoundedRect(276, 290, 472, 148, 18);
  graphics.lineStyle(3, accent, 0.86);
  graphics.strokeRoundedRect(262, 276, 500, 176, 24);
  graphics.lineStyle(1, 0xffffff, 0.16);
  graphics.strokeRoundedRect(276, 290, 472, 148, 18);
}

function buildLevelCompleteCopy(levelNumber, revealStats, transitionSummary) {
  if (!transitionSummary) {
    return `LEVEL ${levelNumber} COMPLETE\n${formatPercent(revealStats.percent)} REVEALED`;
  }

  const lifeCopy = transitionSummary.bonusAwarded
    ? `BONUS LIFE  ${transitionSummary.nextLives}`
    : `LIVES  ${transitionSummary.nextLives}`;
  const nextCopy = transitionSummary.isFinal
    ? 'PREPARING FINAL RESULTS'
    : `NEXT STAGE  ${transitionSummary.nextLevelNumber}`;

  return [
    `LEVEL ${levelNumber} COMPLETE`,
    `${formatPercent(revealStats.percent)} REVEALED`,
    `${lifeCopy}  |  ${nextCopy}`,
  ].join('\n');
}

function formatPercent(percent) {
  return `${percent.toFixed(1)}%`;
}
