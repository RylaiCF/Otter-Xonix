export const RETRO_COLORS = {
  background: 0x081316,
  backgroundDeep: 0x050b0d,
  panel: 0x091419,
  panelFill: 0x102127,
  panelShadow: 0x040809,
  textPrimary: '#f3eedf',
  textSecondary: '#8fd4c0',
  textMuted: '#9cb8b2',
  hiddenBase: 0x071117,
  revealedTint: 0xe4fff7,
  boundaryBase: 0x14343f,
  boundaryGlow: 0x99f2dc,
  boundaryShadow: 0x081216,
  trailBase: 0xffa640,
  trailStripe: 0xffdd75,
  trailShadow: 0x6f3200,
  otterFur: 0x8f5b31,
  otterBelly: 0xf3d7ad,
  otterOutline: 0xf7f5ec,
  otterNose: 0x201112,
  ferretBody: 0xd85f58,
  ferretStripe: 0xffa271,
  ferretOutline: 0xfff1d9,
  chickenBody: 0xf0d76d,
  chickenWing: 0xfff3bf,
  chickenOutline: 0x45280f,
  victory: 0x79e6b7,
  danger: 0xff8271,
  warning: 0xffd166,
};

export const RETRO_TEXTURE_KEYS = {
  otter: 'retro-otter',
  ferret: 'retro-ferret',
  chicken: 'retro-chicken',
  scanline: 'retro-scanline',
  lifePip: 'retro-life-pip',
  star: 'retro-star',
};

export function ensureRetroTextures(scene) {
  const graphics = scene.make.graphics({ add: false });

  ensureTexture(scene, graphics, RETRO_TEXTURE_KEYS.otter, 24, 24, drawOtter);
  ensureTexture(scene, graphics, RETRO_TEXTURE_KEYS.ferret, 24, 24, drawFerret);
  ensureTexture(scene, graphics, RETRO_TEXTURE_KEYS.chicken, 24, 24, drawChicken);
  ensureTexture(scene, graphics, RETRO_TEXTURE_KEYS.scanline, 4, 4, drawScanline);
  ensureTexture(scene, graphics, RETRO_TEXTURE_KEYS.lifePip, 18, 18, drawLifePip);
  ensureTexture(scene, graphics, RETRO_TEXTURE_KEYS.star, 10, 10, drawStar);
  graphics.destroy();

  return RETRO_TEXTURE_KEYS;
}

function ensureTexture(scene, graphics, textureKey, width, height, drawTexture) {
  if (scene.textures.exists(textureKey)) {
    return;
  }

  drawTexture(graphics);
  graphics.generateTexture(textureKey, width, height);
  graphics.clear();
}

export function drawPanelFrame(graphics, x, y, width, height, accentColor) {
  graphics.fillStyle(RETRO_COLORS.panelShadow, 0.92);
  graphics.fillRoundedRect(x + 4, y + 6, width, height, 20);
  graphics.fillStyle(RETRO_COLORS.panel, 0.96);
  graphics.fillRoundedRect(x, y, width, height, 20);
  graphics.fillStyle(RETRO_COLORS.panelFill, 0.9);
  graphics.fillRoundedRect(x + 8, y + 8, width - 16, height - 16, 14);
  graphics.lineStyle(3, accentColor, 0.85);
  graphics.strokeRoundedRect(x + 1.5, y + 1.5, width - 3, height - 3, 20);
  graphics.lineStyle(1, 0xffffff, 0.16);
  graphics.strokeRoundedRect(x + 8.5, y + 8.5, width - 17, height - 17, 14);
}

function drawOtter(graphics) {
  graphics.fillStyle(RETRO_COLORS.otterOutline, 1);
  graphics.fillEllipse(12, 13, 15, 12);
  graphics.fillCircle(8, 9, 5);
  graphics.fillTriangle(17, 15, 22, 12, 22, 19);

  graphics.fillStyle(RETRO_COLORS.otterFur, 1);
  graphics.fillEllipse(12, 13, 12, 9);
  graphics.fillCircle(8, 9, 4);
  graphics.fillTriangle(16, 15, 20, 13, 20, 18);
  graphics.fillCircle(6, 5, 1.6);
  graphics.fillCircle(10, 5, 1.6);

  graphics.fillStyle(RETRO_COLORS.otterBelly, 1);
  graphics.fillEllipse(12, 14, 6.5, 5.4);
  graphics.fillCircle(8.5, 9.5, 1.6);

  graphics.fillStyle(RETRO_COLORS.otterNose, 1);
  graphics.fillRect(5.5, 8.5, 2, 2);
  graphics.fillRect(10.5, 8.5, 1.5, 1.5);
}

function drawFerret(graphics) {
  graphics.fillStyle(RETRO_COLORS.ferretOutline, 1);
  graphics.fillRoundedRect(3, 9, 18, 7, 4);
  graphics.fillCircle(7, 7, 4);
  graphics.fillTriangle(18, 12.5, 23, 9.5, 23, 15.5);

  graphics.fillStyle(RETRO_COLORS.ferretBody, 1);
  graphics.fillRoundedRect(4, 10, 16, 5, 3);
  graphics.fillCircle(7, 7, 3);
  graphics.fillTriangle(17.5, 12.5, 21, 10.5, 21, 14.5);

  graphics.fillStyle(RETRO_COLORS.ferretStripe, 1);
  graphics.fillRect(8, 10, 7, 2);
  graphics.fillRect(11, 13, 6, 1.5);
  graphics.fillRect(5, 6.5, 4, 1.5);
}

function drawChicken(graphics) {
  graphics.fillStyle(RETRO_COLORS.chickenOutline, 1);
  graphics.fillCircle(12, 12, 7);
  graphics.fillCircle(16, 8, 4.2);
  graphics.fillTriangle(7, 15, 3, 19, 9, 19);

  graphics.fillStyle(RETRO_COLORS.chickenBody, 1);
  graphics.fillCircle(12, 12, 6);
  graphics.fillCircle(16, 8, 3.3);

  graphics.fillStyle(RETRO_COLORS.chickenWing, 1);
  graphics.fillEllipse(11, 13, 7, 5);
  graphics.fillCircle(17, 7.5, 1.1);

  graphics.fillStyle(RETRO_COLORS.trailShadow, 1);
  graphics.fillTriangle(19, 8, 22, 9.5, 19, 11);
  graphics.fillRect(10, 18, 1.4, 3);
  graphics.fillRect(14, 18, 1.4, 3);
}

function drawScanline(graphics) {
  graphics.fillStyle(0xffffff, 0);
  graphics.fillRect(0, 0, 4, 4);
  graphics.fillStyle(0xffffff, 0.08);
  graphics.fillRect(0, 0, 4, 1);
  graphics.fillStyle(0x000000, 0.12);
  graphics.fillRect(0, 2, 4, 1);
}

function drawLifePip(graphics) {
  graphics.fillStyle(RETRO_COLORS.panelShadow, 0.8);
  graphics.fillCircle(9, 9, 8);
  graphics.fillStyle(RETRO_COLORS.otterBelly, 1);
  graphics.fillCircle(9, 9, 6.5);
  graphics.fillStyle(RETRO_COLORS.otterFur, 1);
  graphics.fillCircle(6.3, 6.3, 1.6);
  graphics.fillCircle(11.7, 6.3, 1.6);
  graphics.fillCircle(9, 10, 2);
  graphics.fillStyle(RETRO_COLORS.otterOutline, 0.85);
  graphics.fillRect(8, 4.5, 2, 1.4);
}

function drawStar(graphics) {
  graphics.fillStyle(0xffffff, 1);
  graphics.fillRect(4, 0, 2, 10);
  graphics.fillRect(0, 4, 10, 2);
  graphics.fillStyle(RETRO_COLORS.warning, 0.85);
  graphics.fillRect(2, 2, 6, 6);
}
