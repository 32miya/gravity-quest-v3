import Phaser from 'phaser';

// 起動時に一度だけ実行し、この縦切りプロトタイプで使う簡易テクスチャを生成する。
// 旧版は写真素材をBase64/外部ファイルから読み込んでいたが、
// ここでは「制御方法(アーキテクチャ)の検証」が目的のため、
// 本物の絵素材への差し替えは後続タスクとし、今は単色図形で代替する。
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
    this.makeSolidTexture('tile_floor', 0x3a823f);
    this.makeSolidTexture('tile_wall', 0x555555);
    this.makeSolidTexture('tile_building', 0x8b4513);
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
