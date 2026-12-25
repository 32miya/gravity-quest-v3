import Phaser from 'phaser';

// オーバーワールド(フィールド)上の町/城/村の入口に重ねる、分かりやすい建物アイコン。
// 移植元のフィールドは町/城/村の入口を単なる階段タイル(21/22)で表しており、
// 地形タイルを実画像に差し替えた結果、灰色の山などに埋もれて「町/城に見えない」
// 問題が出た。そこで入口に小さな町/城アイコンを手続き描画して重ねる。

const CASTLE_KEY = 'ow_icon_castle';
const TOWN_KEY = 'ow_icon_town';
const VILLAGE_KEY = 'ow_icon_village';

export const OW_ICON = { castle: CASTLE_KEY, town: TOWN_KEY, village: VILLAGE_KEY } as const;

function shadow(g: Phaser.GameObjects.Graphics, cx: number, by: number, rw: number): void {
  g.fillStyle(0x000000, 0.28);
  g.fillEllipse(cx, by, rw, rw * 0.32);
}

function makeCastle(scene: Phaser.Scene): void {
  const W = 44;
  const H = 42;
  const g = scene.add.graphics();
  shadow(g, W / 2, H - 3, W * 0.78);
  // 本体(石壁)
  g.fillStyle(0x9a9684, 1);
  g.fillRect(10, 16, 24, 22);
  g.fillStyle(0x82806c, 1); // 石目の陰
  for (let y = 20; y < 38; y += 5) g.fillRect(10, y, 24, 1);
  // 狭間(クレネル)
  g.fillStyle(0x9a9684, 1);
  for (let x = 10; x < 34; x += 6) g.fillRect(x, 12, 4, 5);
  // 両脇の塔
  g.fillStyle(0xb0ac98, 1);
  g.fillRect(4, 10, 8, 28);
  g.fillRect(32, 10, 8, 28);
  // 塔の青い円錐屋根
  g.fillStyle(0x2c6aa8, 1);
  g.fillTriangle(3, 10, 8, 1, 13, 10);
  g.fillTriangle(31, 10, 36, 1, 41, 10);
  // 中央の青屋根
  g.fillStyle(0x2c6aa8, 1);
  g.fillTriangle(9, 16, 22, 5, 35, 16);
  g.fillStyle(0x1f4e7e, 1);
  g.fillTriangle(22, 5, 35, 16, 22, 16);
  // 旗
  g.fillStyle(0xc02020, 1);
  g.fillRect(22, 1, 7, 4);
  g.lineStyle(1, 0x303030, 1);
  g.lineBetween(22, 0, 22, 6);
  // 門
  g.fillStyle(0x3a2a18, 1);
  g.fillRect(19, 28, 6, 10);
  g.generateTexture(CASTLE_KEY, W, H);
  g.destroy();
}

function makeHouse(scene: Phaser.Scene, key: string, roofColor: number, wallColor: number): void {
  const W = 36;
  const H = 34;
  const g = scene.add.graphics();
  shadow(g, W / 2, H - 3, W * 0.74);
  // 壁
  g.fillStyle(wallColor, 1);
  g.fillRect(8, 16, 20, 15);
  // 屋根
  g.fillStyle(roofColor, 1);
  g.fillTriangle(4, 17, 18, 4, 32, 17);
  g.fillStyle(Phaser.Display.Color.ValueToColor(roofColor).darken(18).color, 1);
  g.fillTriangle(18, 4, 32, 17, 18, 17);
  // 扉
  g.fillStyle(0x5c3a18, 1);
  g.fillRect(15, 22, 6, 9);
  // 窓
  g.fillStyle(0xf0d878, 1);
  g.fillRect(10, 19, 4, 4);
  g.fillRect(22, 19, 4, 4);
  g.generateTexture(key, W, H);
  g.destroy();
}

/** BootSceneから一度だけ呼ぶ。町/城/村のオーバーワールドアイコンを焼く。 */
export function generateOverworldIcons(scene: Phaser.Scene): void {
  makeCastle(scene);
  makeHouse(scene, TOWN_KEY, 0xc23a2a, 0xd8c8a0); // 赤屋根=町
  makeHouse(scene, VILLAGE_KEY, 0xa9823c, 0xcdb988); // 茶屋根=村
}

// 行き先マップIDから、どのアイコンを出すか決める(該当なしはnull=アイコンなし)。
export function overworldIconKeyFor(toMap: string): string | null {
  const m = toMap.toLowerCase();
  if (m.includes('castle')) return CASTLE_KEY;
  if (m.includes('village') || m.includes('fishing') || m.includes('waypoint') || m.includes('frontier')) return VILLAGE_KEY;
  if (m.includes('town') || m.includes('market') || m.includes('bazaar') || m.includes('port') || m.includes('eden')) return TOWN_KEY;
  return null;
}

// 城の行き先に対して、提供いただいた「本物の城スプライト」(public/assets/castles)の
// テクスチャキーを返す。該当すればフィールド入口にこの実画像を小さく表示する。
// 未マッピングの城はnull(手続き描画の城アイコンにフォールバック)。
const REAL_CASTLE: Record<string, string> = {
  map_castle_north: 'castle_nord', // 氷結城ノルド
  map_castle_kagane: 'castle_kagane', // 白銅城カガネ
  map_castle_zarmo: 'castle_zamo', // ザーモの氷墓
  map_castle_estoria: 'castle_estoria', // 木宮エストリア
  map_castle_deserta: 'castle_deserta', // 炎陽城デセルタ
  map_castle_01: 'castle_enisia', // エニシア城
  map_castle_1f: 'castle_enisia',
};
export function realCastleSpriteFor(toMap: string): string | null {
  if (REAL_CASTLE[toMap]) return REAL_CASTLE[toMap];
  const m = toMap.toLowerCase();
  if (m.includes('demon')) return 'castle_maou'; // 魔王城
  if (m.includes('death')) return 'castle_maou_tower'; // 魔王城(死の城)
  return null;
}
