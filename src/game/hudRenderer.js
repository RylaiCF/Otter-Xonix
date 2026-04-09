import { formatRunTime } from './runTimer.js';

const PANEL_STYLE = {
  backgroundAlpha: 0.82,
  backgroundColor: 0x061011,
  borderAlpha: 0.48,
  borderColor: 0xb6dccd,
  radius: 14,
};

export function createHudRenderer(scene) {
  const graphics = scene.add.graphics().setDepth(6);
  const leftText = scene.add
    .text(28, 26, '', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif',
      fontSize: '23px',
      color: '#f4f2e8',
      lineSpacing: 10,
    })
    .setDepth(7);
  const rightText = scene.add
    .text(scene.scale.width - 28, 26, '', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif',
      fontSize: '23px',
      color: '#f4f2e8',
      align: 'right',
      lineSpacing: 10,
    })
    .setOrigin(1, 0)
    .setDepth(7);

  return {
    graphics,
    leftText,
    rightText,
    viewportWidth: scene.scale.width,
  };
}

export function renderHud(renderer, snapshot = {}) {
  const { graphics, leftText, rightText, viewportWidth } = renderer;
  const panelWidth = 226;
  const panelHeight = 82;
  const leftX = 16;
  const rightX = viewportWidth - panelWidth - 16;
  const panelY = 14;
  const revealPercent = snapshot.revealPercent ?? 0;
  const levelNumber = snapshot.levelNumber ?? 1;
  const totalLevels = snapshot.totalLevels ?? 1;

  graphics.clear();
  drawPanel(graphics, leftX, panelY, panelWidth, panelHeight);
  drawPanel(graphics, rightX, panelY, panelWidth, panelHeight);

  leftText.setText([
    `LIVES  ${snapshot.lives ?? 0}`,
    `LEVEL  ${levelNumber}/${totalLevels}`,
  ]);
  rightText.setText([
    `REVEALED  ${revealPercent.toFixed(1)}%`,
    `TOTAL TIME  ${formatRunTime(snapshot.totalTimeMs ?? 0)}`,
  ]);
}

function drawPanel(graphics, x, y, width, height) {
  graphics.fillStyle(PANEL_STYLE.backgroundColor, PANEL_STYLE.backgroundAlpha);
  graphics.fillRoundedRect(x, y, width, height, PANEL_STYLE.radius);
  graphics.lineStyle(2, PANEL_STYLE.borderColor, PANEL_STYLE.borderAlpha);
  graphics.strokeRoundedRect(x, y, width, height, PANEL_STYLE.radius);
}
