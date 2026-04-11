import {
  BOUNDARY_THICKNESS,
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
  const trailHeadGraphics = scene.add.graphics().setDepth(1);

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
    trailHeadGraphics,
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
  drawStateRuns(boardGraphics, playfield, CELL_STATES.HIDDEN, drawHiddenRun);
  drawBoundaryBands(boardGraphics, boardWidth, boardHeight);
  drawStateRuns(boardGraphics, playfield, CELL_STATES.ACTIVE_TRAIL, (graphics, x, y, width, height) => {
    drawTrailRun(graphics, x, y, width, height, trailBrightPhase);
  });

  drawBoardBorder(boardGraphics, boardWidth, boardHeight);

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

export function renderDynamicEntities(renderer, player, enemies) {
  renderTrailHeadOverlay(renderer, player);
  updateEnemySprites(renderer, enemies);
  updatePlayerSprite(renderer, player);
}

function drawStateRuns(graphics, playfield, targetState, drawRun) {
  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    let runStart = -1;

    for (let x = 0; x <= GRID_WIDTH; x += 1) {
      const state = x < GRID_WIDTH ? getCellState(playfield, x, y) : null;

      if (state === targetState) {
        if (runStart === -1) {
          runStart = x;
        }

        continue;
      }

      if (runStart === -1) {
        continue;
      }

      const runLength = x - runStart;
      drawRun(
        graphics,
        runStart * CELL_SIZE,
        y * CELL_SIZE,
        runLength * CELL_SIZE,
        CELL_SIZE,
      );
      runStart = -1;
    }
  }
}

function drawHiddenRun(graphics, x, y, width, height) {
  graphics.fillStyle(RETRO_COLORS.hiddenBase, 1);
  graphics.fillRect(x, y, width, height);
}

function drawTrailRun(graphics, x, y, width, height, trailBrightPhase) {
  graphics.fillStyle(RETRO_COLORS.trailBase, trailBrightPhase ? 0.94 : 0.8);
  graphics.fillRect(x, y, width, height);
  graphics.fillStyle(RETRO_COLORS.trailStripe, trailBrightPhase ? 0.22 : 0.12);
  graphics.fillRect(x, y, width, height);
}

function renderTrailHeadOverlay(renderer, player) {
  const trailHeadGraphics = renderer.trailHeadGraphics;

  trailHeadGraphics.clear();

  if (!shouldRenderTrailHead(player)) {
    return;
  }

  const targetCellLeft = player.trailHead.toX * CELL_SIZE;
  const targetCellTop = player.trailHead.toY * CELL_SIZE;
  const playerWorldX = getWorldPosition(player.renderX ?? player.x);
  const playerWorldY = getWorldPosition(player.renderY ?? player.y);
  const fromWorldX = getWorldPosition(player.trailHead.fromX);
  const fromWorldY = getWorldPosition(player.trailHead.fromY);
  const trailBrightPhase = Math.floor(renderer.scene.time.now / 180) % 2 === 0;

  trailHeadGraphics.fillStyle(RETRO_COLORS.hiddenBase, 1);
  trailHeadGraphics.fillRect(targetCellLeft, targetCellTop, CELL_SIZE, CELL_SIZE);

  drawPartialTrailSegment(
    trailHeadGraphics,
    fromWorldX,
    fromWorldY,
    playerWorldX,
    playerWorldY,
    trailBrightPhase,
  );
}

function drawBoundaryBands(graphics, boardWidth, boardHeight) {
  const bandThickness = BOUNDARY_THICKNESS * CELL_SIZE;
  const innerWidth = boardWidth - bandThickness * 2;
  const innerHeight = boardHeight - bandThickness * 2;

  graphics.fillStyle(RETRO_COLORS.boundaryBase, 0.72);
  graphics.fillRect(0, 0, boardWidth, bandThickness);
  graphics.fillRect(0, boardHeight - bandThickness, boardWidth, bandThickness);
  graphics.fillRect(0, bandThickness, bandThickness, innerHeight);
  graphics.fillRect(boardWidth - bandThickness, bandThickness, bandThickness, innerHeight);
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
    sprite.setPosition(getWorldPosition(enemy.renderX ?? enemy.x), getWorldPosition(enemy.renderY ?? enemy.y));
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
    getWorldPosition(player.renderX ?? player.x),
    getWorldPosition(player.renderY ?? player.y),
  );
}

function drawBoardBorder(graphics, boardWidth, boardHeight) {
  graphics.lineStyle(3, RETRO_COLORS.boundaryGlow, 0.58);
  graphics.strokeRect(1.5, 1.5, boardWidth - 3, boardHeight - 3);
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

function getWorldPosition(gridCoordinate) {
  return gridCoordinate * CELL_SIZE + CELL_SIZE / 2;
}

function drawPartialTrailSegment(graphics, fromWorldX, fromWorldY, toWorldX, toWorldY, trailBrightPhase) {
  if (fromWorldX === toWorldX && fromWorldY === toWorldY) {
    return;
  }

  if (fromWorldY === toWorldY) {
    const left = Math.min(fromWorldX, toWorldX);
    drawTrailRun(graphics, left, fromWorldY - CELL_SIZE / 2, Math.abs(toWorldX - fromWorldX), CELL_SIZE, trailBrightPhase);
    return;
  }

  const top = Math.min(fromWorldY, toWorldY);
  drawTrailRun(graphics, fromWorldX - CELL_SIZE / 2, top, CELL_SIZE, Math.abs(toWorldY - fromWorldY), trailBrightPhase);
}

function shouldRenderTrailHead(player) {
  return Boolean(player?.trailHead?.isVisible) && Boolean(player?.isInMotion);
}
