import Phaser from 'phaser';
import { generateTileTextures } from '../render/TileTextures';

// 起動時に一度だけ実行し、このプロトタイプで使うテクスチャを生成する。
// マップチップ(草原/森/山/高山/溶岩/水/砂漠)は旧版のdrawProceduralTile()を
// 移植したTileTextures.tsで生成する。
//
// キャラクター素材は以下の方針で「本物」に差し替え済み:
// - NPC(村の長老/衛兵): 旧版がローカルに保持していた背景透過済みPNG
//   (externalImages['npcElderFront'] / ['npcGuardFront'] 相当)をそのまま流用。
//   旧版はCDN依存ではなくローカル画像なので、そのまま忠実に移植できる。
// - モンスター(スライム): 旧版はCDN(aigcap.cdn.sfmji.com)から都度読み込む
//   設計だった(このゲームの技術的懸念点の1つ)。ここでは同じ画像を一度取得し
//   public/assets配下にローカル保存することで、見た目は旧版と同一のまま
//   CDN依存を解消している。
// - プレイヤー(勇者): 旧版はキャラクター生成時にCDNから動的にsprite_*画像を
//   取得する設計で、新規ゲーム開始直後に使える固定の「本物の勇者画像」が
//   存在しない。旧版はその画像が未読込のときに実際に使うフォールバック描画
//   (職業色の丸頭+胴体+リーダー★)を持っており、これを本物の代替表現として
//   Graphicsで忠実に再現した(単色プレースホルダーではない)。
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.load.image('npc_elder', 'assets/images/npc_elder.png');
    this.load.image('npc_guard', 'assets/images/npc_guard.png');
    this.load.image('monster_slime', 'assets/images/monster_slime.png');
  }

  create(): void {
    generateTileTextures(this);

    this.makeSolidTexture('tile_wall', 0x555555); // まだチップ未移植のタイル(壁等)の代用
    this.makeHeroTexture('player', 0xee8833); // 勇者(職業=戦士系の色)。旧版フォールバック準拠
    this.makeSolidTexture('npc', 0x50c878); // 未対応NPC種別用の代用(将来の種別追加時のフォールバック)

    this.scene.start('Title');
  }

  // 旧版のパーティ描画フォールバック(丸頭+胴体+リーダー★)を移植した勇者テクスチャ。
  private makeHeroTexture(key: string, bodyColor: number, size = 32): void {
    const g = this.add.graphics();
    const cx = size / 2;
    g.fillStyle(bodyColor, 1);
    g.fillRect(cx - 8, size * 0.55, 16, 12);
    g.lineStyle(1, 0x000000, 0.5);
    g.strokeRect(cx - 8, size * 0.55, 16, 12);
    g.fillStyle(bodyColor, 1);
    g.fillCircle(cx, size * 0.38, 9);
    g.lineStyle(1, 0x000000, 0.5);
    g.strokeCircle(cx, size * 0.38, 9);
    // リーダー印(★の簡易版=4方向スパイクの菱形)
    g.fillStyle(0xffff64, 0.95);
    const sy = size * 0.38;
    g.fillTriangle(cx, sy - 4, cx - 3, sy + 2, cx + 3, sy + 2);
    g.fillTriangle(cx - 4, sy - 1, cx + 4, sy - 1, cx, sy + 3);
    g.generateTexture(key, size, size);
    g.destroy();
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
