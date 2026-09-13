import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { FieldScene } from './scenes/FieldScene';
import { BattleScene } from './scenes/BattleScene';

// 旧版はcanvas.width=480固定でdevicePixelRatioを一切考慮していなかった。
// Phaser.Scale.FITはCSS上の表示サイズを自動調整するが、高解像度端末での
// 実解像度(devicePixelRatio)対応は本プロトタイプではまだ未着手のTODO。
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  width: 480,
  height: 720,
  backgroundColor: '#000000',
  pixelArt: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, TitleScene, FieldScene, BattleScene],
});
