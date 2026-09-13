import Phaser from 'phaser';
import { TILE } from '../data/tileIds';

// 旧版index.htmlの drawProceduralTile() を移植したもの。
// 旧版はCanvas 2D APIで「マス描画のたびに」乱数を使って手続き的に
// 草原・森・山などを描いていた(写真素材のタイルシートは実は未使用で、
// tilesetImg という変数だけが定義されて一度も参照されないデッドコードだった)。
//
// ここでは同じ描画ロジックをPhaser.GameObjects.Graphicsで再現しつつ、
// 「タイルを表示するたびに毎回乱数で描き直す」のではなく、
// 起動時にバリエーションを数パターンだけテクスチャとして焼いておき、
// マス目の座標から決定論的に選ぶ方式にした(旧版は`rand`を毎フレーム
// Date.now()等から作り直しており、揺らめく水面等の意図的なアニメーション
// 以外の場所でも本来不要な再計算が発生していた)。

const T = 32; // このプロトタイプのタイルサイズ(旧版は24pxだったが、640x360相当の
// 表示解像度に合わせて32pxに拡大している)
const VARIANTS = 3;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function makeGrassTexture(scene: Phaser.Scene, key: string, rnd: () => number): void {
  const g = scene.add.graphics();
  const shades = ['#50b830', '#5ccc3c', '#58c434'];
  g.fillStyle(Phaser.Display.Color.HexStringToColor(shades[Math.floor(rnd() * shades.length)]).color, 1);
  g.fillRect(0, 0, T, T);
  g.fillStyle(0x0a5000, 0.45);
  for (let i = 0; i < 20; i++) g.fillRect(Math.floor(rnd() * T), Math.floor(rnd() * T), 1, 1);
  g.fillStyle(0x82f03c, 0.3);
  for (let i = 0; i < 8; i++) g.fillRect(Math.floor(rnd() * (T - 2)) + 1, Math.floor(rnd() * (T - 2)) + 1, 2, 2);
  if (rnd() < 0.15) {
    g.fillStyle(0xfff8b0, 1);
    g.fillRect(Math.floor(rnd() * (T - 6)) + 3, Math.floor(rnd() * (T - 6)) + 3, 3, 3);
  }
  g.generateTexture(key, T, T);
  g.destroy();
}

function makeForestTexture(scene: Phaser.Scene, key: string, rnd: () => number): void {
  const g = scene.add.graphics();
  g.fillStyle(0x1c5c0c, 1);
  g.fillRect(0, 0, T, T);
  g.fillStyle(0x053c00, 0.5);
  for (let i = 0; i < 12; i++) g.fillRect(Math.floor(rnd() * T), Math.floor(rnd() * T), 1, 1);
  const treeSets = [
    [[9, 25, 12], [26, 22, 13], [16, 29, 10]],
    [[6, 27, 10], [22, 21, 13], [32, 27, 9], [17, 29, 8]],
    [[11, 24, 13], [29, 24, 12], [20, 31, 9]],
  ];
  const trees = treeSets[Math.floor(rnd() * treeSets.length)];
  for (const [tx, ty, tr] of trees) {
    g.fillStyle(0x000000, 0.3);
    g.fillCircle(tx + 2, ty + 3, tr);
    g.fillStyle(0x4a2a08, 1);
    g.fillRect(tx - 1, ty + tr - 3, 3, 5);
    g.fillStyle(0x155208, 1);
    g.fillCircle(tx, ty, tr);
    g.fillStyle(0x1e6a0c, 1);
    g.fillCircle(tx - 1, ty - 2, tr - 2);
    g.fillStyle(0x287a12, 1);
    g.fillCircle(tx - 2, ty - 3, tr - 4);
  }
  g.generateTexture(key, T, T);
  g.destroy();
}

function makeMountainTexture(scene: Phaser.Scene, key: string, rnd: () => number, high: boolean): void {
  const g = scene.add.graphics();
  if (high) {
    g.fillStyle(0x3c3a50, 1);
    g.fillRect(0, 0, T, T);
    g.fillStyle(0x645f82, 0.3);
    for (let i = 0; i < 12; i++) g.fillRect(Math.floor(rnd() * T), Math.floor(rnd() * T), 2, 1);
  } else {
    g.fillStyle(rnd() < 0.5 ? 0x48aa28 : 0x52b830, 1);
    g.fillRect(0, 0, T, T);
  }
  const peaks = high
    ? [
        { cx: T * 0.2, top: T * 0.26, hw: T * 0.24, bot: T * 0.92 },
        { cx: T * 0.82, top: T * 0.23, hw: T * 0.24, bot: T * 0.9 },
        { cx: T * 0.5, top: T * 0.03, hw: T * 0.47, bot: T },
      ]
    : [
        { cx: T * 0.32, top: T * 0.08, hw: T * 0.3, bot: T },
        { cx: T * 0.72, top: T * 0.16, hw: T * 0.28, bot: T },
      ];
  for (const { cx, top, hw, bot } of peaks) {
    g.fillStyle(high ? 0x58556c : 0x8a8068, 1);
    g.fillTriangle(cx - hw, bot, cx, top, cx, bot);
    g.fillStyle(high ? 0x726f88 : 0x9a907a, 1);
    g.fillTriangle(cx, top, cx + hw, bot, cx, bot);
    const sh = (bot - top) * (high ? 0.29 : 0.22);
    g.fillStyle(0xdce0f0, 1);
    g.fillTriangle(cx - sh, top + sh, cx, top, cx + sh, top + sh);
  }
  g.generateTexture(key, T, T);
  g.destroy();
}

function makeLavaTexture(scene: Phaser.Scene, key: string, rnd: () => number): void {
  const g = scene.add.graphics();
  g.fillStyle(0x1c1414, 1);
  g.fillRect(0, 0, T, T);
  g.fillStyle(0x3c140a, 0.5);
  for (let i = 0; i < 10; i++) g.fillRect(Math.floor(rnd() * T), Math.floor(rnd() * T), 3, 2);
  g.lineStyle(2, 0xffcf40, 1);
  g.beginPath();
  g.moveTo(T * 0.05, T * (0.3 + rnd() * 0.2));
  g.lineTo(T * 0.4, T * (0.55 + rnd() * 0.15));
  g.lineTo(T * 0.7, T * (0.35 + rnd() * 0.2));
  g.lineTo(T * 0.95, T * (0.6 + rnd() * 0.15));
  g.strokePath();
  g.fillStyle(0xff8c14, 0.7);
  g.fillCircle(T * 0.3, T * 0.7, 2.2);
  g.fillCircle(T * 0.68, T * 0.25, 1.6);
  g.generateTexture(key, T, T);
  g.destroy();
}

function makeWaterTexture(scene: Phaser.Scene, key: string, rnd: () => number): void {
  const g = scene.add.graphics();
  g.fillStyle(0x1878d8, 1);
  g.fillRect(0, 0, T, T);
  g.fillStyle(0x2090e8, 1);
  g.fillRect(0, 5 + Math.floor(rnd() * 3), T, 7);
  g.fillStyle(0x28a8f8, 1);
  g.fillRect(2, 13 + Math.floor(rnd() * 3), T - 4, 6);
  g.fillStyle(0xffffff, 0.5);
  g.fillRect(2 + Math.floor(rnd() * 8), 5, 10, 2);
  g.generateTexture(key, T, T);
  g.destroy();
}

function makeDesertTexture(scene: Phaser.Scene, key: string, rnd: () => number): void {
  const g = scene.add.graphics();
  const shades = [0xc4ba6c, 0xd0c47e, 0xc8be78];
  g.fillStyle(shades[Math.floor(rnd() * shades.length)], 1);
  g.fillRect(0, 0, T, T);
  g.fillStyle(0xb4a028, 0.35);
  for (let i = 0; i < 12; i++) g.fillRect(Math.floor(rnd() * T), Math.floor(rnd() * T), 1, 1);
  g.fillStyle(0xfff0b4, 0.2);
  for (let i = 0; i < 5; i++) g.fillRect(Math.floor(rnd() * (T - 2)) + 1, Math.floor(rnd() * (T - 2)) + 1, 2, 2);
  g.generateTexture(key, T, T);
  g.destroy();
}

function makeTownWallTexture(scene: Phaser.Scene, key: string, rnd: () => number): void {
  // 旧版の「町(中規模・無属性)」の石壁パターンを移植。
  // 属性(木/火/金/水)別の配色パターンや、小規模集落の丸太壁・首都の
  // 大型切石壁・城/魔王城/洞窟の壁は今回のスコープ外(今後の課題)。
  const g = scene.add.graphics();
  g.fillStyle(0x404040, 1);
  g.fillRect(0, 0, T, T);
  const bricks = [0x787878, 0x6e6e6e, 0x747474, 0x666666, 0x717171];
  for (let row = 0; row < 4; row++) {
    const off = (row % 2) * 8;
    const by = row * 8 + 1;
    for (let col = -1; col <= 2; col++) {
      const bx = col * 16 + off;
      const x1 = Math.max(0, bx);
      const x2 = Math.min(T, bx + 14);
      if (x2 <= x1) continue;
      const bc = bricks[Math.floor(rnd() * 4 + row * 2 + col + 8) % 5];
      g.fillStyle(bc, 1);
      g.fillRect(x1, by, x2 - x1, 6);
      g.fillStyle(0xffffff, 0.15);
      g.fillRect(x1, by, x2 - x1, 1);
      g.fillStyle(0x000000, 0.18);
      g.fillRect(x1, by + 5, x2 - x1, 1);
    }
  }
  g.generateTexture(key, T, T);
  g.destroy();
}

function makeStoneFloorTexture(scene: Phaser.Scene, key: string, rnd: () => number): void {
  const g = scene.add.graphics();
  g.fillStyle(0xc49838, 1);
  g.fillRect(0, 0, T, T);
  g.fillStyle(0xb88828, 1);
  g.fillRect(1, 1, T / 2 - 2, T / 2 - 2);
  g.fillStyle(0xc09430, 1);
  g.fillRect(T / 2 + 1, 1, T / 2 - 2, T / 2 - 2);
  g.fillStyle(0xa87c20, 1);
  g.fillRect(1, T / 2 + 1, T / 2 - 2, T / 2 - 2);
  g.fillStyle(0xc49034, 1);
  g.fillRect(T / 2 + 1, T / 2 + 1, T / 2 - 2, T / 2 - 2);
  g.lineStyle(1, 0x906e18, 1);
  g.lineBetween(T / 2, 0, T / 2, T);
  g.lineBetween(0, T / 2, T, T / 2);
  if (rnd() < 0.11) {
    g.fillStyle(0x000000, 0.18);
    g.fillRect(Math.floor(rnd() * 20) + 2, Math.floor(rnd() * 20) + 2, 3, 2);
  }
  g.generateTexture(key, T, T);
  g.destroy();
}

function makeCarpetTexture(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.fillStyle(0x8c0c0c, 1);
  g.fillRect(0, 0, T, T);
  g.fillStyle(0x280000, 0.42);
  for (let i = 1; i < T; i += 3) g.fillRect(i, 0, 1, T);
  g.lineStyle(1.8, 0xc89800, 1);
  g.strokeRect(2, 2, T - 4, T - 4);
  g.fillStyle(0xdca000, 0.35);
  g.fillPoints(
    [
      { x: T / 2, y: 4 },
      { x: T - 4, y: T / 2 },
      { x: T / 2, y: T - 4 },
      { x: 4, y: T / 2 },
    ],
    true
  );
  g.generateTexture(key, T, T);
  g.destroy();
}

const BUILDERS: Record<number, (scene: Phaser.Scene, key: string, rnd: () => number) => void> = {
  [TILE.GRASS]: makeGrassTexture,
  [TILE.FOREST]: makeForestTexture,
  [TILE.MOUNTAIN]: (s, k, r) => makeMountainTexture(s, k, r, false),
  [TILE.HIGH_MOUNTAIN]: (s, k, r) => makeMountainTexture(s, k, r, true),
  [TILE.LAVA]: makeLavaTexture,
  [TILE.WATER]: makeWaterTexture,
  [TILE.DESERT]: makeDesertTexture,
  [TILE.WALL]: makeTownWallTexture,
  [TILE.WALL2]: makeTownWallTexture,
  [TILE.STONE_FLOOR]: makeStoneFloorTexture,
  [TILE.CARPET]: (s, k) => makeCarpetTexture(s, k),
};

/** BootSceneから一度だけ呼び、対応する全タイルIDにつきVARIANTS枚のテクスチャを焼く */
export function generateTileTextures(scene: Phaser.Scene): void {
  Object.entries(BUILDERS).forEach(([tileIdStr, builder]) => {
    const tileId = Number(tileIdStr);
    for (let v = 0; v < VARIANTS; v++) {
      builder(scene, tileTextureKey(tileId, v), seededRand(tileId * 1000 + v * 37 + 7));
    }
  });
}

export function tileTextureKey(tileId: number, variant: number): string {
  return `tile_${tileId}_${variant}`;
}

/** マス座標から決定論的にバリエーションを選ぶ(同じマスは常に同じ見た目になる) */
export function pickTileVariant(x: number, y: number): number {
  return Math.abs((x * 928371 + y * 123457) % VARIANTS);
}

export function hasTileTexture(tileId: number): boolean {
  return tileId in BUILDERS;
}
