import Phaser from 'phaser';
import { generateTileTextures } from '../render/TileTextures';

// 起動時に一度だけ実行し、このプロトタイプで使うテクスチャを生成する。
// マップチップ(草原/森/山/高山/溶岩/水/砂漠)は旧版のdrawProceduralTile()を
// 移植したTileTextures.tsで生成する。
// キャラクター(プレイヤー/NPC/モンスター)は本物の絵素材への差し替えが
// 別タスクのため、現時点では単色プレースホルダーのままにしている。
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    // 外部アセットの読み込みが必要になったら、ここに
    // this.load.image('hero', 'assets/images/hero.png') のように追加する。
    // (旧版のようにHTML内へBase64埋め込みはしない = ブラウザキャッシュが効く)
  }

  create(): void {
    generateTileTextures(this);

    this.makeSolidTexture('tile_wall', 0x555555); // まだチップ未移植のタイル(壁等)の代用
    this.makeSolidTexture('player', 0x4aa3ff);
    this.makeSolidTexture('npc', 0x50c878);
    this.makeSolidTexture('monster_slime', 0xff5555);

    this.scene.start('Title');
  }

  private makeSolidTexture(key: string, color: number, size = 32): void {
    const g = this.add.graphics();
    g.fillStyle(color, 1);
    g.fillRect(0, 0, size, size);
    g.lineStyle(2, 0x000000, 0.35);
    g.strokeRect(1, 1, size - 2, size - 2);
    g.generateTexture(key, size, size);
    g.destroy();
  }
}
