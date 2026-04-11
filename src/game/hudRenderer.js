import Phaser from 'phaser';
import { RETRO_COLORS, RETRO_TEXTURE_KEYS, drawPanelFrame, ensureRetroTextures } from './retroStyle.js';
import { formatRunTime } from './runTimer.js';

export function createHudRenderer(scene) {
  ensureRetroTextures(scene);

  const graphics = scene.add.graphics().setDepth(6);
  const leftLabel = createLabel(scene, 36, 28, 'RUN STATUS');
  const levelValue = createValue(scene, 36, 50, '');
  const livesLabel = createLabel(scene, 36, 92, 'LIVES');
  const livesValue = scene.add
    .text(248, 88, '', {
      fontFamily: '"Lucida Console", "Courier New", monospace',
      fontSize: '18px',
      color: RETRO_COLORS.textPrimary,
      align: 'right',
    })
    .setOrigin(1, 0)
    .setDepth(7);
  const rightLabel = createLabel(scene, scene.scale.width - 292, 28, 'REVEAL');
  const revealValue = createValue(scene, scene.scale.width - 292, 50, '');
  const timerLabel = createLabel(scene, scene.scale.width - 292, 92, 'TOTAL TIME');
  const timerValue = scene.add
    .text(scene.scale.width - 36, 88, '', {
      fontFamily: '"Lucida Console", "Courier New", monospace',
      fontSize: '18px',
      color: RETRO_COLORS.textPrimary,
      align: 'right',
    })
    .setOrigin(1, 0)
    .setDepth(7);
  const soundLabel = scene.add
    .text(scene.scale.width / 2, 28, 'SOUND', {
      fontFamily: '"Lucida Console", "Courier New", monospace',
      fontSize: '13px',
      color: RETRO_COLORS.textSecondary,
      letterSpacing: 2,
    })
    .setOrigin(0.5, 0)
    .setDepth(7);
  const soundValue = scene.add
    .text(scene.scale.width / 2, 56, '', {
      fontFamily: '"Lucida Console", "Courier New", monospace',
      fontSize: '18px',
      color: RETRO_COLORS.textPrimary,
      align: 'center',
    })
    .setOrigin(0.5, 0)
    .setDepth(7);
  const progressBar = {
    x: scene.scale.width - 292,
    y: 124,
    width: 244,
    height: 16,
  };

  const lifeIcons = Array.from({ length: 5 }, (_, index) =>
    scene.add
      .image(38 + index * 28, 126, RETRO_TEXTURE_KEYS.lifePip)
      .setOrigin(0, 0.5)
      .setDepth(7)
      .setVisible(false),
  );

  return {
    graphics,
    leftLabel,
    lastRenderKey: '',
    levelValue,
    lifeIcons,
    livesLabel,
    livesValue,
    progressBar,
    revealValue,
    rightLabel,
    soundLabel,
    soundValue,
    timerLabel,
    timerValue,
    viewportWidth: scene.scale.width,
  };
}

export function renderHud(renderer, snapshot = {}) {
  const {
    graphics,
    levelValue,
    lifeIcons,
    livesValue,
    progressBar,
    revealValue,
    soundValue,
    timerValue,
    viewportWidth,
  } = renderer;
  const leftX = 16;
  const panelY = 14;
  const leftWidth = 286;
  const rightWidth = 308;
  const panelHeight = 144;
  const rightX = viewportWidth - rightWidth - 16;
  const revealPercent = Phaser.Math.Clamp(snapshot.revealPercent ?? 0, 0, 100);
  const levelNumber = snapshot.levelNumber ?? 1;
  const totalLevels = snapshot.totalLevels ?? 1;
  const lives = snapshot.lives ?? 0;
  const soundEnabled = snapshot.soundEnabled ?? true;
  const timeCopy = formatRunTime(snapshot.totalTimeMs ?? 0);
  const renderKey = [
    lives,
    levelNumber,
    totalLevels,
    revealPercent.toFixed(1),
    soundEnabled ? 'on' : 'off',
    timeCopy,
  ].join('|');

  if (renderer.lastRenderKey === renderKey) {
    return false;
  }

  renderer.lastRenderKey = renderKey;

  graphics.clear();
  drawPanelFrame(graphics, leftX, panelY, leftWidth, panelHeight, RETRO_COLORS.boundaryGlow);
  drawPanelFrame(graphics, rightX, panelY, rightWidth, panelHeight, RETRO_COLORS.warning);
  drawProgressBar(graphics, progressBar, revealPercent / 100);

  levelValue.setText(`LEVEL ${levelNumber}/${totalLevels}`);
  livesValue.setText(`${lives} LEFT`);
  revealValue.setText(`${revealPercent.toFixed(1)}%`);
  soundValue.setText(soundEnabled ? 'ON [M]' : 'OFF [M]');
  soundValue.setColor(soundEnabled ? RETRO_COLORS.textPrimary : RETRO_COLORS.textMuted);
  timerValue.setText(timeCopy);

  lifeIcons.forEach((icon, index) => {
    const isActive = index < lives;
    icon.setVisible(isActive);
    icon.setAlpha(isActive ? 1 : 0.2);
  });

  return true;
}

function createLabel(scene, x, y, text) {
  return scene.add
    .text(x, y, text, {
      fontFamily: '"Lucida Console", "Courier New", monospace',
      fontSize: '13px',
      color: RETRO_COLORS.textSecondary,
      letterSpacing: 2,
    })
    .setDepth(7);
}

function createValue(scene, x, y, text) {
  return scene.add
    .text(x, y, text, {
      fontFamily: '"Lucida Console", "Courier New", monospace',
      fontSize: '25px',
      color: RETRO_COLORS.textPrimary,
    })
    .setDepth(7);
}

function drawProgressBar(graphics, bar, progress) {
  graphics.fillStyle(RETRO_COLORS.panelShadow, 0.9);
  graphics.fillRoundedRect(bar.x, bar.y, bar.width, bar.height, 8);
  graphics.fillStyle(RETRO_COLORS.backgroundDeep, 0.92);
  graphics.fillRoundedRect(bar.x + 2, bar.y + 2, bar.width - 4, bar.height - 4, 6);

  const fillWidth = Math.max(10, Math.round((bar.width - 6) * progress));

  if (progress > 0) {
    graphics.fillStyle(RETRO_COLORS.warning, 0.96);
    graphics.fillRoundedRect(bar.x + 3, bar.y + 3, fillWidth, bar.height - 6, 6);
    graphics.fillStyle(0xffffff, 0.2);
    graphics.fillRoundedRect(bar.x + 6, bar.y + 5, Math.max(fillWidth - 10, 0), 3, 3);
  }

  graphics.lineStyle(2, RETRO_COLORS.warning, 0.55);
  graphics.strokeRoundedRect(bar.x, bar.y, bar.width, bar.height, 8);
}
