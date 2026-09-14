import Phaser from 'phaser';

// 旧版index.htmlの装飾オブジェクト(obj_deco_*)描画コードのうち、CDN画像が
// 読み込めなかった場合に実際に使われる手続き描画フォールバックを移植したもの
// (石像=10745〜10759行/花壇=10760〜10783行/街灯=10784〜10810行/井戸=
// 10811〜10828行/樽=10829〜10844行/本棚等の家具=11081〜11130行付近)。
// 色のhex値・配置は旧版のコードから実際に読み取った値をそのまま使用する。
const T = 32;

function base(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  return scene.add.graphics();
}

// 石像(女神像/騎士像/天使像共通の土台、上に載る意匠だけ変える)。
function makeStatueTexture(scene: Phaser.Scene, key: string, kind: 'knight' | 'woman' | 'angel'): void {
  const g = base(scene);
  const w = T,
    h = T * 2;
  // 台座
  g.fillStyle(0x7a7060, 1);
  g.fillRect(w * 0.15, h * 0.85, w * 0.7, h * 0.12);
  // 柱
  g.fillStyle(0xb0a898, 1);
  g.fillRect(w * 0.32, h * 0.35, w * 0.36, h * 0.5);
  // 頭部
  g.fillStyle(0xd0c0b0, 1);
  g.fillEllipse(w / 2, h * 0.22, w * 0.34, h * 0.24);
  if (kind === 'knight') {
    g.fillStyle(0xaaa8a0, 1);
    g.fillRect(w * 0.46, h * 0.1, w * 0.08, h * 0.35);
  } else {
    g.fillStyle(0xc8a858, 1);
    g.fillRect(w * 0.46, h * 0.12, w * 0.06, h * 0.3);
    g.fillStyle(0xe0c070, 1);
    g.fillCircle(w * 0.49, h * 0.1, w * 0.08);
  }
  g.generateTexture(key, w, h);
  g.destroy();
}

// 花壇/花鉢。size: 大(bed)/中(box)/小(pot,small)。
function makeFlowerTexture(scene: Phaser.Scene, key: string, size: 'bed' | 'box' | 'small'): void {
  const g = base(scene);
  const petals = ['#ff6688', '#ffaa22', '#ff3366', '#cc44ff', '#22ccff'];
  if (size === 'bed') {
    g.fillStyle(0x8a7a68, 1);
    g.fillRoundedRect(2, T * 0.4, T - 4, T * 0.5, 3);
    g.fillStyle(0x6b4226, 1);
    g.fillRect(4, T * 0.44, T - 8, T * 0.4);
    g.fillStyle(0x2d8b20, 1);
    for (let i = 0; i < 4; i++) g.fillEllipse(6 + i * 6, T * 0.55, 6, 4);
    for (let i = 0; i < 6; i++) {
      g.fillStyle(Phaser.Display.Color.HexStringToColor(petals[i % petals.length]).color, 1);
      g.fillCircle(5 + (i % 3) * 9, T * 0.42 + Math.floor(i / 3) * 8, 2.6);
    }
  } else if (size === 'box') {
    g.fillStyle(0x6b4226, 1);
    g.fillRect(T * 0.1, T * 0.55, T * 0.8, T * 0.3);
    g.fillStyle(0x2d8b20, 1);
    g.fillEllipse(T / 2, T * 0.5, T * 0.7, T * 0.2);
    for (let i = 0; i < 5; i++) {
      g.fillStyle(Phaser.Display.Color.HexStringToColor(petals[i % petals.length]).color, 1);
      g.fillCircle(T * 0.2 + i * (T * 0.15), T * 0.45, 2.2);
    }
  } else {
    g.fillStyle(0x8a5a2c, 1);
    g.fillRect(T * 0.3, T * 0.6, T * 0.4, T * 0.3);
    g.fillStyle(0x2d8b20, 1);
    g.fillEllipse(T / 2, T * 0.55, T * 0.3, T * 0.16);
    g.fillStyle(Phaser.Display.Color.HexStringToColor(petals[1]).color, 1);
    g.fillCircle(T / 2, T * 0.48, 3);
  }
  g.generateTexture(key, T, T);
  g.destroy();
}

// 街灯(炎の揺らめきは静止画として1コマだけ焼く簡略化)。
function makeLampPostTexture(scene: Phaser.Scene, key: string): void {
  const g = base(scene);
  const h = T * 1.6;
  g.fillStyle(0x2a2a30, 1);
  g.fillRect(T * 0.45, h * 0.25, T * 0.1, h * 0.7);
  g.fillStyle(0x1c1c22, 1);
  g.fillRect(T * 0.3, h * 0.05, T * 0.4, h * 0.22);
  g.fillStyle(0xffaa44, 0.9);
  g.fillCircle(T / 2, h * 0.16, T * 0.1);
  g.fillStyle(0xffe0a0, 0.8);
  g.fillCircle(T / 2, h * 0.13, T * 0.05);
  g.generateTexture(key, T, h);
  g.destroy();
}

// 井戸。
function makeWellTexture(scene: Phaser.Scene, key: string): void {
  const g = base(scene);
  const h = T * 1.3;
  g.fillStyle(0x8a8272, 1);
  g.fillRoundedRect(T * 0.1, h * 0.35, T * 0.8, h * 0.5, 4);
  g.fillStyle(0x6a6252, 1);
  g.fillEllipse(T / 2, h * 0.35, T * 0.7, T * 0.2);
  g.fillStyle(0x7a5230, 1);
  g.fillTriangle(T * 0.05, h * 0.35, T * 0.95, h * 0.35, T / 2, 0);
  g.lineStyle(2, 0x3a2a18, 1);
  g.lineBetween(T / 2, h * 0.1, T / 2, h * 0.35);
  g.generateTexture(key, T, h);
  g.destroy();
}

// 樽。
function makeBarrelTexture(scene: Phaser.Scene, key: string): void {
  const g = base(scene);
  const h = T * 0.9;
  g.fillGradientStyle(0x8a5c30, 0x8a5c30, 0x5a3a1e, 0x5a3a1e, 1);
  g.fillRoundedRect(T * 0.18, 0, T * 0.64, h, 6);
  g.lineStyle(2, 0x2a1a0e, 1);
  g.strokeRoundedRect(T * 0.18, 0, T * 0.64, h, 6);
  for (const ratio of [0.22, 0.5, 0.78]) g.lineBetween(T * 0.18, h * ratio, T * 0.82, h * ratio);
  g.generateTexture(key, T, h);
  g.destroy();
}

// 本棚。
function makeBookshelfTexture(scene: Phaser.Scene, key: string): void {
  const g = base(scene);
  const h = T * 1.5;
  g.fillStyle(0x6b4226, 1);
  g.fillRect(0, 0, T, h);
  g.fillStyle(0x4a2c14, 1);
  for (const ratio of [0.32, 0.62]) g.fillRect(2, h * ratio, T - 4, 2);
  const spineColors = [0x8a2020, 0x205a20, 0x20408a, 0x8a7020, 0x602080];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 5; i++) {
      g.fillStyle(spineColors[(row * 5 + i) % spineColors.length], 1);
      g.fillRect(3 + i * (T - 6) / 5, row * (h / 3) + 3, (T - 6) / 5 - 1, h / 3 - 6);
    }
  }
  g.generateTexture(key, T, h);
  g.destroy();
}

// 薬草の壺/調理鍋。
function makeHerbPotTexture(scene: Phaser.Scene, key: string): void {
  const g = base(scene);
  g.fillStyle(0xa0522d, 1);
  g.fillRoundedRect(T * 0.25, T * 0.45, T * 0.5, T * 0.45, 4);
  g.fillStyle(0x2d8b20, 1);
  g.fillEllipse(T * 0.4, T * 0.4, T * 0.14, T * 0.3);
  g.fillEllipse(T * 0.6, T * 0.42, T * 0.14, T * 0.26);
  g.fillEllipse(T * 0.5, T * 0.32, T * 0.12, T * 0.28);
  g.generateTexture(key, T, T);
  g.destroy();
}

// ベッド(通常/宿屋)。
function makeBedTexture(scene: Phaser.Scene, key: string, futonColor: number): void {
  const g = base(scene);
  const h = T * 1.4;
  g.fillStyle(0x5a3520, 1);
  g.fillRect(0, 0, T, h);
  g.fillStyle(futonColor, 1);
  g.fillRect(T * 0.1, h * 0.28, T * 0.8, h * 0.62);
  g.fillStyle(0xeee8d0, 1);
  g.fillRoundedRect(T * 0.12, h * 0.08, T * 0.76, h * 0.22, 3);
  g.generateTexture(key, T, h);
  g.destroy();
}

// カウンター/作業台。
function makeCounterDecoTexture(scene: Phaser.Scene, key: string): void {
  const g = base(scene);
  g.fillStyle(0x7a5030, 1);
  g.fillRect(0, T * 0.35, T, T * 0.55);
  g.fillStyle(0x9a6840, 1);
  g.fillRect(0, T * 0.3, T, T * 0.14);
  g.generateTexture(key, T, T);
  g.destroy();
}

// 垂れ幕/紋章旗。デフォルトは赤金(城ごとの色分岐は今回省略)。
function makeBannerTexture(scene: Phaser.Scene, key: string, color: number): void {
  const g = base(scene);
  const h = T * 1.7;
  g.fillStyle(0x4a3018, 1);
  g.fillRect(T * 0.42, 0, T * 0.16, h * 0.1);
  g.fillStyle(color, 1);
  g.fillRect(T * 0.15, h * 0.08, T * 0.7, h * 0.75);
  g.fillTriangle(T * 0.15, h * 0.83, T * 0.85, h * 0.83, T / 2, h);
  g.fillStyle(0xffe080, 1);
  g.fillCircle(T / 2, h * 0.4, T * 0.14);
  g.generateTexture(key, T, h);
  g.destroy();
}

// 柵。
function makeFenceTexture(scene: Phaser.Scene, key: string, iron: boolean): void {
  const g = base(scene);
  const h = T * 0.9;
  g.fillStyle(iron ? 0x2a2a30 : 0x7a5230, 1);
  for (let i = 0; i < 4; i++) g.fillRect(2 + i * (T / 4), h * 0.1, 3, h * 0.9);
  g.fillRect(0, h * 0.35, T, 4);
  g.fillRect(0, h * 0.65, T, 4);
  g.generateTexture(key, T, h);
  g.destroy();
}

// 骨(墓標/遺骨)。
function makeBonesTexture(scene: Phaser.Scene, key: string): void {
  const g = base(scene);
  g.fillStyle(0xe8e0c8, 1);
  g.fillEllipse(T * 0.35, T * 0.6, T * 0.22, T * 0.1);
  g.fillEllipse(T * 0.62, T * 0.55, T * 0.2, T * 0.09);
  g.fillCircle(T * 0.25, T * 0.5, T * 0.08);
  g.generateTexture(key, T, T);
  g.destroy();
}

export function generateDecoTextures(scene: Phaser.Scene): void {
  makeStatueTexture(scene, 'obj_deco_statue_knight', 'knight');
  makeStatueTexture(scene, 'obj_deco_statue_woman', 'woman');
  makeStatueTexture(scene, 'obj_deco_statue_angel', 'angel');
  makeStatueTexture(scene, 'obj_deco_statue_lion', 'knight');
  makeFlowerTexture(scene, 'obj_deco_flower_s', 'small');
  makeFlowerTexture(scene, 'obj_deco_flower_m', 'box');
  makeFlowerTexture(scene, 'obj_deco_flower_l', 'bed');
  makeLampPostTexture(scene, 'obj_deco_lamp_post');
  makeWellTexture(scene, 'obj_deco_well');
  makeBarrelTexture(scene, 'obj_deco_barrel');
  makeBookshelfTexture(scene, 'obj_bookshelf');
  makeBookshelfTexture(scene, 'obj_bookshelf2');
  makeBookshelfTexture(scene, 'obj_deco_bookshelf');
  makeHerbPotTexture(scene, 'obj_herb_pot');
  makeBedTexture(scene, 'obj_bed', 0x1a4a8a);
  makeBedTexture(scene, 'obj_bed_inn', 0x2a4a7a);
  makeCounterDecoTexture(scene, 'obj_counter');
  makeBannerTexture(scene, 'obj_deco_banner', 0x8a1818);
  makeFenceTexture(scene, 'obj_deco_iron_fence', true);
  makeFenceTexture(scene, 'obj_deco_wood_fence', false);
  makeBonesTexture(scene, 'obj_deco_bones');
  makeBonesTexture(scene, 'obj_deco_gravestone');
}
