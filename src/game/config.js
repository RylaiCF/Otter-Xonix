import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.js';
import { GameScene } from './scenes/GameScene.js';

export const GAME_WIDTH = 1024;
export const GAME_HEIGHT = 768;

export function createGameConfig(parent) {
  return {
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#102625',
    scene: [BootScene, GameScene],
    banner: false,
    render: {
      antialias: false,
      pixelArt: true,
    },
    input: {
      keyboard: true,
      mouse: false,
      touch: false,
      gamepad: false,
    },
    scale: {
      mode: Phaser.Scale.NONE,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
    },
  };
}
