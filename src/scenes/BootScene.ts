import Phaser from 'phaser';
import { buildTileAtlas, generateTileTextures } from '../render/TileTextures';
import { generateOverworldIcons } from '../render/OverworldIcons';
import { generateDecoTextures } from '../render/DecoTextures';
import { MapRegistry } from '../data/MapRegistry';
import { MONSTERS } from '../data/monsters';
import { BOSSES } from '../data/bosses';
import { SUBQUEST_MONSTERS } from '../data/subquests';
import { AudioManager } from '../audio/AudioManager';
import { PARTY_EXT_IDS, partyTextureKey } from '../data/partySprites';
import { DECO_ASSET_NAMES, EXTRA_DECO_ASSET_NAMES } from '../data/decoAssets';
import { assetUrl } from '../util/assetManifest';
import type { RawMapFile } from '../data/types';
// public/data/maps.json(1MB、日本語テキストを含む)はPhaserのthis.load.json()
// 経由では読み込まない。単一HTMLビルド(dist-single)でdata:URI化された際、
// Phaserのdata:URI用ローダー(XHRLoader.js)がatob()でbase64デコードするだけで
// UTF-8として再デコードしないため、マップ名/NPC名等の日本語が文字化けする
// 不具合があった(2026-09-18、ユーザー報告)。Viteの静的importならビルド時に
// 正しくUTF-8で読み込まれ、実行時のデコード処理が一切不要になるため、
// 通常ビルド・単一HTMLビルドの両方でこちらに統一する。
import mapsDataJson from '../../public/data/maps.json';

const BATTLE_BG_KEYS = ['default', 'demon', 'dungeon', 'tower', 'desert', 'mountain', 'snow', 'forest_day', 'forest_night', 'sea', 'final'];
const BATTLE_BG_EXT: Record<string, string> = { sea: 'jpg', forest_day: 'jpg', forest_night: 'jpg', snow: 'jpg' };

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
// - パーティ(全11職業): 旧版のcharacterData(index.html 470〜535行)には
//   HERO_URLS等の実際の4方向立ち絵(実質up/down/sideの3枚、left/rightは
//   同じ画像を反転利用)が固定URLとして定義されており、新規ゲーム開始直後
//   から使える。以前のセッションではこれを「CDNから動的取得するため固定の
//   実画像がない」と誤認し単色プレースホルダーで代用していたが、実際には
//   常に取得可能な実データだったため、実画像を取得・検証してローカル資産化
//   した(src/data/partySprites.ts参照)。
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    // index.htmlのローディングオーバーレイ(#loading-overlay)を、Phaserの
    // ローダー進捗に連動して更新する。画面中央に「ローディング... ○○%」を表示。
    const loadText = document.getElementById('loading-text');
    const loadBar = document.getElementById('loading-bar');
    this.load.on('progress', (p: number) => {
      const pct = Math.round(p * 100);
      if (loadText) loadText.textContent = `ローディング... ${pct}%`;
      if (loadBar) loadBar.style.width = `${pct}%`;
    });

    // 旧版のaudio/配下(全てローカル音源、CDN非依存)から、効果音は容量が
    // 小さいため起動時に一括プリロードする。BGMは数百KB〜5MBと大きく
    // スマホ回線での初回読み込みを重くするため、AudioManager側で
    // 必要になったシーンでその場読み込みする方式にしている。
    AudioManager.preloadSe(this);

    // 町/城のNPC(旧版のdrawAnimatedNpcSprite()、index.html 8918行〜が持つ
    // 前/横/後の3方向実画像)。以前は前向き1枚だけを移植していたため、NPCが
    // 歩いても向きが変わらない不具合があった。ここで全種別・全方向を
    // まとめて読み込む(FieldScene.NPC_DIRECTIONAL_TYPESと対応)。
    const NPC_TYPE_KEYS = [
      'man',
      'woman',
      'child',
      'town',
      'town_woman',
      'elder',
      'guard',
      'king',
      'merchant',
      'innkeeper',
      'maid',
      'maid_b',
      'noble',
      'noble_m',
      'sage',
      'vetsage',
    ];
    NPC_TYPE_KEYS.forEach((type) => {
      (['front', 'side', 'back'] as const).forEach((part) => {
        this.load.image(`npc_${type}_${part}`, assetUrl(`assets/images/npc_${type}_${part}.png`));
      });
    });
    // 神父(旧版のexternalImages['priest']、方向別素材を持たない単一の実画像)。
    this.load.image('npc_priest', assetUrl('assets/images/npc_priest2.png'));
    // 武器屋/道具屋の店主・宿屋の主人の新グラフィック(白背景除去済みPNG)。
    this.load.image('npc_weapon_shop', assetUrl('assets/images/npc_weapon_shop2.png'));
    this.load.image('npc_item_shop', assetUrl('assets/images/npc_innkeeper2.png'));
    this.load.image('npc_innkeeper2', assetUrl('assets/images/npc_innkeeper2.png'));
    // カジノのバニーガール(旧版のexternalImages['bunnyGirl']、実際に専用画像が
    // 割り当てられていた)。取得・検証した上でローカル資産化した。
    this.load.image('npc_casino_bunny', assetUrl('assets/images/npc_casino_bunny.png'));

    // 旧版のwindow.MONSTER_DATABASE(33体)+特殊エンカウント専用モンスターを
    // 実機起動して取得し、画像はCDN/埋め込みBase64から一度取得してローカル保存した
    // 本物のモンスター素材(public/assets/monsters/<id>.png)。テクスチャキーは
    // monster.id と一致させ、m01/m02のような別名エントリは同じ画像を再利用する。
    const uniqueMonsterIds = new Set(Object.values(MONSTERS).map((m) => m.id));
    uniqueMonsterIds.forEach((id) => {
      this.load.image(id, assetUrl(`assets/monsters/${id}.png`));
    });

    // ボスNPC(src/data/bosses.ts参照)。実素材のある大半はpreloadし、
    // 専用素材が存在しない4件(dc_warden_*)はcreate()で汎用シルエットを生成する。
    // boss_secret_traveler(異世界の旅人)は旧版でもboss_trial_phantomの画像を
    // 流用している(index.html該当のimgKey解決コードで確認済み)ため同様に扱う。
    // boss_dc_warden_right(妖術師リリス)は専用絵を用意できたので
    // シルエット代用から外し、他ボスと同じく実画像を読み込む。
    const WARDEN_IDS = new Set([
      'boss_dc_warden_left',
      'boss_dc_warden_upper_l',
      'boss_dc_warden_upper_r',
      'boss_death_castle_king',
    ]);
    Object.keys(BOSSES).forEach((id) => {
      if (WARDEN_IDS.has(id) || id === 'boss_secret_traveler') return;
      this.load.image(id, assetUrl(`assets/bosses/${id}.png`));
    });
    this.load.image('boss_secret_traveler', assetUrl('assets/bosses/boss_trial_phantom.png'));
    this.load.image('boss_maou', assetUrl('assets/bosses/boss_maou.png'));
    this.load.image('boss_maou_final', assetUrl('assets/bosses/boss_maou.png'));
    this.load.image('boss_gura_final', assetUrl('assets/bosses/boss_maou.png'));
    this.load.image('boss_sky', assetUrl('assets/bosses/boss_sky.png'));

    // サブクエスト専用モンスター(src/data/subquests.ts参照)。
    Object.keys(SUBQUEST_MONSTERS).forEach((id) => this.load.image(id, assetUrl(`assets/bosses/${id}.png`)));

    // 旧版を実機起動しCDN取得+手続き生成+maps_override.js適用まで完了させた
    // 最終状態のexternalMapDataをダンプ・変換した本物のマップデータ(184枚中172枚。
    // 45x405/405x45の大海原パディング用12枚はNPC/出口が0件のため今回は対象外)。
    // 上のimport文の通り、Phaserのローダーは使わずVite静的importで読み込み済み。

    // 「ちず」で表示する一枚絵の世界地図(旧版がローカルに保持していた実画像)。
    this.load.image('worldmap', assetUrl('assets/images/worldmap.jpg'));

    // プロローグ等の「巻物風ナレーション」で使う西洋の古文書風背景
    // (旧版がローカルに保持していた実画像、index.html 8703行)。
    this.load.image('narration_bg', assetUrl('assets/images/narration_bg.jpg'));

    // パーティメンバーの実素材(全11職業×up/down/side、src/data/partySprites.ts参照)。
    PARTY_EXT_IDS.forEach((extId) => {
      (['up', 'down', 'side'] as const).forEach((part) => {
        this.load.image(partyTextureKey(extId, part), assetUrl(`assets/party/${extId}_${part}.png`));
      });
    });

    // 装飾オブジェクト(deco_*、旧版のdeco/フォルダの実画像175枚、
    // src/data/decoAssets.ts参照)。
    DECO_ASSET_NAMES.forEach((name) => {
      this.load.image(`deco_${name}`, assetUrl(`assets/deco/${name}.png`));
    });
    // 個々のオブジェクト専用の実画像(旧版のexternalImages['decoXxxGQ']、
    // src/data/decoAssets.ts EXTRA_DECO_ASSET_NAMES参照)。
    EXTRA_DECO_ASSET_NAMES.forEach((name) => {
      this.load.image(`deco_${name}`, assetUrl(`assets/deco/${name}.png`));
    });

    // バトル背景(旧版executeBattle()のbgUrl解決ロジック、
    // src/data/battleBackgrounds.ts参照)。雪原/森(昼夜)/海上はローカル実画像、
    // それ以外は旧版が使うCDN実画像をそのまま取得・ローカル資産化した。
    BATTLE_BG_KEYS.forEach((key) => {
      this.load.image(`battle_bg_${key}`, assetUrl(`assets/battle_bg/${key}.${BATTLE_BG_EXT[key] ?? 'jpeg'}`));
    });

    // 地形タイルの実画像差し替え(お渡しのタイルセットから切り出した32pxの塗りタイル)。
    // buildTileAtlas()がcreate()でこれらを参照する(TILE_IMAGE_OVERRIDES)。
    // 読み込めない場合は従来の手続き描画にフォールバックするため、無くても動作する。
    this.load.image('tileimg_grass', assetUrl('assets/tiles/grass.png'));
    this.load.image('tileimg_water', assetUrl('assets/tiles/water.png'));
    this.load.image('tileimg_lava', assetUrl('assets/tiles/lava.png'));
    this.load.image('tileimg_mountain', assetUrl('assets/tiles/mountain.png'));
    this.load.image('tileimg_high_mountain', assetUrl('assets/tiles/high_mountain.png'));
    this.load.image('tileimg_forest', assetUrl('assets/tiles/forest.png'));
    this.load.image('tileimg_desert', assetUrl('assets/tiles/desert.png'));
    this.load.image('tileimg_cave_floor', assetUrl('assets/tiles/cave_floor.png'));

    // ワールド上の城スプライト(提供の城シートから白背景を透過化して切り出し)。
    // src/data/castleOverlays.ts の配置データでフィールドの入口タイルに重ねる。
    ['castle_nord', 'castle_kagane', 'castle_zamo', 'castle_estoria', 'castle_deserta',
      'castle_maou', 'castle_maou_tower', 'castle_enisia'].forEach((key) => {
      this.load.image(key, assetUrl(`assets/castles/${key}.png`));
    });
  }

  create(): void {
    generateTileTextures(this);
    buildTileAtlas(this); // 大きな実マップ(町72x56等)をTilemap1オブジェクトで描画するための下準備
    generateOverworldIcons(this); // フィールド上の町/城/村の入口アイコン

    this.makeSolidTexture('tile_wall', 0x555555); // まだチップ未移植のタイル(壁等)の代用
    this.makeSolidTexture('npc', 0x50c878); // 未対応NPC種別用の代用(将来の種別追加時のフォールバック)
    this.makeParticleTexture('fx_particle'); // 魔法エフェクト用の光る粒子(src/battle/spellEffects.ts参照)
    // 大型装飾の当たり判定確保専用マーカー(obj_fill/obj_statue_foot等)。
    // 旧版でも何も描画しないため、完全な透明テクスチャにする。
    this.add.graphics().generateTexture('invisible', 1, 1);
    // 主要な装飾オブジェクト(obj_deco_*、旧版の手続き描画フォールバックを移植)。
    generateDecoTextures(this);
    this.makeChestTexture('obj_chest');
    this.makeDecoTexture('obj_deco');

    // 「四つの魂の間」の4体の四天王(dc_warden_*)とその奥の死城の魔王
    // (boss_death_castle_king)は旧版のコードを調べても専用画像の割当が
    // 存在せず、元のゲーム自体で未整備だったことが判明した。
    // 捏造した固有絵を用意する代わりに、共通の「影の戦士」シルエットで代用する。
    [
      'boss_dc_warden_left',
      'boss_dc_warden_upper_l',
      'boss_dc_warden_upper_r',
      'boss_death_castle_king',
    ].forEach((id) => this.makeWardenSilhouette(id));

    // 転職の神父(npc_class_change、ダーマ神殿)。旧版はexternalImages['priest']に
    // CSS filter(hue-rotate(150deg) saturate(2) brightness(1.2))をかけて描画して
    // おり、水色がかった見た目になる。Phaserのtint(乗算合成)ではこの色相回転を
    // 再現できず、単なる濁った茶色になっていた(2026-09-18、ユーザー報告)。
    // 一度Canvas 2DのctxフィルターでCSS filterと同じ処理を試みたが、WebKit(Safari)
    // ではctx.filterが無視され元画像のまま(=無変換)になり直っていなかった
    // (2026-09-18、ユーザー再報告、WebKitで再現確認済み)。ブラウザのCanvas filter
    // 対応状況に依存しないよう、ピクセル単位のHSL変換で同じ色相回転/彩度/明度を
    // 手動再現する。
    this.makeHueRotatedVariant('npc_priest', 'npc_priest_classchange', 150, 2, 1.2);

    MapRegistry.setRawData(mapsDataJson as unknown as RawMapFile);

    // 全アセットの読み込み・テクスチャ生成が完了したので、ローディング画面を
    // フェードアウトして消す(CSSの.hiddenでopacity:0→pointer-events:none)。
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
      overlay.classList.add('hidden');
      setTimeout(() => overlay.remove(), 500);
    }

    this.scene.start('Title');
  }

  // 実画像テクスチャにCSS filter(hue-rotate/saturate/brightness)と同じ効果を
  // W3C Filter Effectsの色行列(feColorMatrix相当、下のhueRotateMatrix/
  // saturateMatrix参照)で手動適用し、新しいテクスチャキーとして登録する。
  // ctx.filterはWebKit(Safari)で無視される(何も変換されない)ため使わない。
  // 単純なHSL変換(色相環をずらすだけ)は、CSS/SVGのhue-rotateが実際には
  // 輝度加重の色空間回転行列で定義されているのと数学的に一致せず、結果が
  // 大きくずれることをChromiumで実測確認済み(2026-09-18)。
  private makeHueRotatedVariant(
    sourceKey: string,
    destKey: string,
    hueDeg: number,
    saturateMul: number,
    brightnessMul: number
  ): void {
    const src = this.textures.get(sourceKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const w = src.width,
      h = src.height;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(src, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    const hueM = hueRotateMatrix(hueDeg);
    const satM = saturateMatrix(saturateMul);
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue; // 透明ピクセルはそのまま
      let [r, g, b] = applyColorMatrix(hueM, data[i], data[i + 1], data[i + 2]);
      [r, g, b] = applyColorMatrix(satM, r, g, b);
      data[i] = Math.max(0, Math.min(255, r * brightnessMul));
      data[i + 1] = Math.max(0, Math.min(255, g * brightnessMul));
      data[i + 2] = Math.max(0, Math.min(255, b * brightnessMul));
    }
    ctx.putImageData(imageData, 0, 0);
    this.textures.addCanvas(destKey, canvas);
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

  private makeParticleTexture(key: string, size = 16): void {
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 0.5);
    g.fillCircle(size / 2, size / 2, size / 2);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(size / 2, size / 2, size / 2 * 0.5);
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

// CSS filter / SVG feColorMatrixのhue-rotate・saturateと同一の色行列
// (W3C Filter Effects仕様の定義式をそのまま実装)。単純にHSLの色相環を
// ずらすだけの近似ではCSSのhue-rotateとは数学的に一致しない(輝度加重の
// 色空間回転行列で定義されているため)ことを実測で確認済み(2026-09-18)。
// data:URI/同一オリジンで読み込んだ画像に対してはgetImageData/putImageDataが
// 問題なく使えることも確認済み(file://で画像を直接読み込む場合のみ
// キャンバスがタインティングされ例外になるが、実際のゲームはPhaserの
// テクスチャ経由でdata:URIまたは同一オリジンHTTP経由なので該当しない)。
function hueRotateMatrix(deg: number): number[] {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [
    0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
  ];
}

function saturateMatrix(s: number): number[] {
  return [
    0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
  ];
}

function applyColorMatrix(m: number[], r: number, g: number, b: number): [number, number, number] {
  return [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b];
}
