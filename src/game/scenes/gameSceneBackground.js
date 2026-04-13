import { BOUNDARY_THICKNESS, CELL_SIZE } from '../playfield.js';

export function createLevelBackground(scene) {
  const boundaryInset = BOUNDARY_THICKNESS * CELL_SIZE;
  const innerWidth = scene.scale.width - boundaryInset * 2;
  const innerHeight = scene.scale.height - boundaryInset * 2;

  destroyLevelBackground(scene);

  scene.backgroundImage = scene.add
    .image(scene.scale.width / 2, scene.scale.height / 2, scene.activeLevel.backgroundKey)
    .setDepth(-2);

  fitImageToViewport(
    scene.backgroundImage,
    innerWidth,
    innerHeight,
    boundaryInset + innerWidth / 2,
    boundaryInset + innerHeight / 2,
  );

  scene.backgroundMaskGraphics = scene.make.graphics({ add: false });
  scene.backgroundMaskGraphics.fillStyle(0xffffff, 1);
  scene.backgroundMaskGraphics.fillRect(
    boundaryInset,
    boundaryInset,
    innerWidth,
    innerHeight,
  );
  scene.backgroundImage.setMask(scene.backgroundMaskGraphics.createGeometryMask());
}

export function destroyLevelBackground(scene) {
  if (!scene.backgroundMaskGraphics) {
    return;
  }

  scene.backgroundMaskGraphics.destroy();
  scene.backgroundMaskGraphics = null;
}

function fitImageToViewport(
  image,
  viewportWidth,
  viewportHeight,
  centerX = viewportWidth / 2,
  centerY = viewportHeight / 2,
) {
  const sourceImage = image.texture.getSourceImage();

  if (!sourceImage?.width || !sourceImage?.height) {
    image.setDisplaySize(viewportWidth, viewportHeight);
    image.setPosition(centerX, centerY);
    return;
  }

  // Keep the field fully covered and let any cropping happen at runtime, not in the source asset.
  const scale = Math.max(
    viewportWidth / sourceImage.width,
    viewportHeight / sourceImage.height,
  );

  image.setScale(scale);
  image.setPosition(centerX, centerY);
}
