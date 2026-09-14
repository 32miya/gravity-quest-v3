import Phaser from 'phaser';
import { buildTileAtlas, generateTileTextures } from '../render/TileTextures';
import { MapRegistry } from '../data/MapRegistry';
import { MONSTERS } from '../data/monsters';
import { BOSSES } from '../data/bosses';
import { SUBQUEST_MONSTERS } from '../data/subquests';
import { AudioManager } from '../audio/AudioManager';
import type { RawMapFile } from '../data/types';

// 起動時に一度だけ実行し、このプロトタイプで使うテクスチャを生成する。
// マップチップ(草原/森/山/高山/溶岩/水/砂漠)は旧版のdrawProceduralTile()を
// 移植したTileTextures.tsで生成する。
//
// キャラクター素材は以下の方針で「本物」に差し替え済み:
// - NPC(村の長老/衛兵): 旧版がローカルに保持していた背景透過済みPNG
//   (externalImages['npcElderFront'] / ['npcGuardFront'] 相当)をそのまま流用。
//   旧版はCDN依存ではなくローカル画像なので、そのまま忠実に移植できる。
// - モンスター(46種): 旧版はCDN(aigcap.cdn.sfmji.com)や埋め込みBase64から
//   都度読み込む設計だった(CDN依存はこのゲームの技術的懸念点の1つ)。
//   ここでは全種の画像を一度取得しpublic/assets/monsters配下にローカル保存する
//   ことで、見た目は旧版と同一のままCDN依存を解消している(src/data/monsters.ts)。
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
    // 旧版のaudio/配下(全てローカル音源、CDN非依存)から、効果音は容量が
    // 小さいため起動時に一括プリロードする。BGMは数百KB〜5MBと大きく
    // スマホ回線での初回読み込みを重くするため、AudioManager側で
    // 必要になったシーンでその場読み込みする方式にしている。
    AudioManager.preloadSe(this);

    this.load.image('npc_elder', 'assets/images/npc_elder.png');
    this.load.image('npc_guard', 'assets/images/npc_guard.png');
    this.load.image('npc_man', 'assets/images/npc_man.png');
    this.load.image('npc_woman', 'assets/images/npc_woman.png');
    this.load.image('npc_child', 'assets/images/npc_child.png');
    this.load.image('npc_town', 'assets/images/npc_town.png');
    this.load.image('npc_merchant', 'assets/images/npc_merchant.png');
    this.load.image('npc_king', 'assets/images/npc_king.png');
    this.load.image('npc_innkeeper', 'assets/images/npc_innkeeper.png');
    this.load.image('npc_town_woman', 'assets/images/npc_town_woman.png');

    // 旧版のwindow.MONSTER_DATABASE(33体)+特殊エンカウント専用モンスターを
    // 実機起動して取得し、画像はCDN/埋め込みBase64から一度取得してローカル保存した
    // 本物のモンスター素材(public/assets/monsters/<id>.png)。テクスチャキーは
    // monster.id と一致させ、m01/m02のような別名エントリは同じ画像を再利用する。
    const uniqueMonsterIds = new Set(Object.values(MONSTERS).map((m) => m.id));
    uniqueMonsterIds.forEach((id) => {
      this.load.image(id, `assets/monsters/${id}.png`);
    });

    // ボスNPC(src/data/bosses.ts参照)。実素材のある大半はpreloadし、
    // 専用素材が存在しない4件(dc_warden_*)はcreate()で汎用シルエットを生成する。
    // boss_secret_traveler(異世界の旅人)は旧版でもboss_trial_phantomの画像を
    // 流用している(index.html該当のimgKey解決コードで確認済み)ため同様に扱う。
    const WARDEN_IDS = new Set([
      'boss_dc_warden_left',
      'boss_dc_warden_right',
      'boss_dc_warden_upper_l',
      'boss_dc_warden_upper_r',
      'boss_death_castle_king',
    ]);
    Object.keys(BOSSES).forEach((id) => {
      if (WARDEN_IDS.has(id) || id === 'boss_secret_traveler') return;
      this.load.image(id, `assets/bosses/${id}.png`);
    });
    this.load.image('boss_secret_traveler', 'assets/bosses/boss_trial_phantom.png');
    this.load.image('boss_maou', 'assets/bosses/boss_maou.png');
    this.load.image('boss_maou_final', 'assets/bosses/boss_maou.png');
    this.load.image('boss_gura_final', 'assets/bosses/boss_maou.png');
    this.load.image('boss_sky', 'assets/bosses/boss_sky.png');

    // サブクエスト専用モンスター(src/data/subquests.ts参照)。
    Object.keys(SUBQUEST_MONSTERS).forEach((id) => this.load.image(id, `assets/bosses/${id}.png`));

    // 旧版を実機起動しCDN取得+手続き生成+maps_override.js適用まで完了させた
    // 最終状態のexternalMapDataをダンプ・変換した本物のマップデータ(184枚中172枚。
    // 45x405/405x45の大海原パディング用12枚はNPC/出口が0件のため今回は対象外)。
    this.load.json('maps', 'data/maps.json');

    // 「ちず」で表示する一枚絵の世界地図(旧版がローカルに保持していた実画像)。
    this.load.image('worldmap', 'assets/images/worldmap.jpg');
  }

  create(): void {
    generateTileTextures(this);
    buildTileAtlas(this); // 大きな実マップ(町72x56等)をTilemap1オブジェクトで描画するための下準備

    this.makeSolidTexture('tile_wall', 0x555555); // まだチップ未移植のタイル(壁等)の代用
    this.makeHeroTexture('player', 0xee8833); // 勇者(職業=戦士系の色)。旧版フォールバック準拠
    this.makeSolidTexture('npc', 0x50c878); // 未対応NPC種別用の代用(将来の種別追加時のフォールバック)
    this.makeChestTexture('obj_chest');
    this.makeDecoTexture('obj_deco');

    // 「四つの魂の間」の4体の四天王(dc_warden_*)とその奥の死城の魔王
    // (boss_death_castle_king)は旧版のコードを調べても専用画像の割当が
    // 存在せず、元のゲーム自体で未整備だったことが判明した。
    // 捏造した固有絵を用意する代わりに、共通の「影の戦士」シルエットで代用する。
    [
      'boss_dc_warden_left',
      'boss_dc_warden_right',
      'boss_dc_warden_upper_l',
      'boss_dc_warden_upper_r',
      'boss_death_castle_king',
    ].forEach((id) => this.makeWardenSilhouette(id));

    MapRegistry.setRawData(this.cache.json.get('maps') as RawMapFile);

    this.scene.start('Title');
  }

  // 宝箱(obj_chest_*)用の簡易マーカー。旧版の細かい種別ごとの画像は未移植。
  private makeChestTexture(key: string, size = 32): void {
    const g = this.add.graphics();
    g.fillStyle(0x8a5a2c, 1);
    g.fillRect(size * 0.2, size * 0.4, size * 0.6, size * 0.45);
    g.fillStyle(0xd8b840, 1);
    g.fillRect(size * 0.2, size * 0.38, size * 0.6, size * 0.12);
    g.lineStyle(1, 0x4a2c10, 1);
    g.strokeRect(size * 0.2, size * 0.4, size * 0.6, size * 0.45);
    g.generateTexture(key, size, size);
    g.destroy();
  }

  // 装飾物(deco_*/obj_deco_*/家具等)用の簡易マーカー。
  // 見た目の再現より「そこに何かがあり通行不可」であることの可視化を優先。
  private makeDecoTexture(key: string, size = 32): void {
    const g = this.add.graphics();
    g.fillStyle(0x6a7a5a, 1);
    g.fillCircle(size / 2, size * 0.6, size * 0.28);
    g.lineStyle(1, 0x3c4630, 0.8);
    g.strokeCircle(size / 2, size * 0.6, size * 0.28);
    g.generateTexture(key, size, size);
    g.destroy();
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

  // 専用素材未整備の四天王4体用フォールバック。禍々しいシルエット風のマント姿。
  private makeWardenSilhouette(key: string, size = 200): void {
    const g = this.add.graphics();
    const cx = size / 2;
    g.fillStyle(0x2a1030, 1);
    g.fillTriangle(cx, size * 0.18, size * 0.18, size * 0.95, size * 0.82, size * 0.95);
    g.fillStyle(0x1a0820, 1);
    g.fillCircle(cx, size * 0.28, size * 0.14);
    g.fillStyle(0xd83030, 0.9);
    g.fillCircle(cx - size * 0.05, size * 0.27, size * 0.02);
    g.fillCircle(cx + size * 0.05, size * 0.27, size * 0.02);
    g.lineStyle(3, 0x6a2a80, 0.8);
    g.strokeTriangle(cx, size * 0.18, size * 0.18, size * 0.95, size * 0.82, size * 0.95);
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
