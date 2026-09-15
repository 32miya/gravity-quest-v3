import Phaser from 'phaser';

// 旧版index.htmlの装飾オブジェクト(obj_deco_*)描画コードのうち、実画像の
// 割り当てが存在しない(=旧版でも手続き描画のフォールバックしか表示され
// ない)ものだけを移植したもの。石像/井戸/樽/街灯/本棚/ベッド/垂れ幕/骨等、
// 実画像が存在するものはFieldScene.DECO_REAL_IMAGE経由で実素材を使うため
// ここでは扱わない(index.html該当のexternalImages割り当てを調査し、
// 実際に読み込まれる実素材が無いと確認できたもののみ残している)。
const T = 32;

function base(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  return scene.add.graphics();
}

// 柵(旧版でも実画像の割り当てが無く、常にこの手続き描画のまま)。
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

// 墓標(旧版のobj_deco_bonesには実画像があるがobj_deco_gravestoneには無い。
// 骨と墓標は別キー(decoBones/decoGravestone)で、後者は旧版でも
// 実素材の割り当てが見つからなかったため、この手続き描画のまま)。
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
  makeFenceTexture(scene, 'obj_deco_iron_fence', true);
  makeFenceTexture(scene, 'obj_deco_wood_fence', false);
  makeBonesTexture(scene, 'obj_deco_gravestone');
}
