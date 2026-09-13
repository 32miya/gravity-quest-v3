import type { FieldMapDef } from './types';
import { TILE } from './tileIds';

// 縦切りプロトタイプ用のサンプルマップ。
// 旧版のgenerateFieldMapsForGravityQuest()(45x45を81枚、多数の楕円を
// 重ねて有機的な海岸線を作る大規模な地形生成)そのものはまだ移植して
// いないが、「マップチップ(タイルの見た目)」を実際に確認できるよう、
// 森・山・高山・水・砂漠を配置した16x12のサンプル地形を用意した。
// 32px/マス换算でゲーム内解像度(480x720)にちょうど収まる15x12マス
const W = 15;
const H = 12;

function buildTiles(): number[][] {
  const t: number[][] = Array.from({ length: H }, () => Array(W).fill(TILE.GRASS));

  // 外周: 上=山脈、左=森、右=水、下=山脈で視覚的に区切る
  for (let x = 0; x < W; x++) {
    t[0][x] = TILE.MOUNTAIN;
    t[H - 1][x] = TILE.MOUNTAIN;
  }
  for (let y = 0; y < H; y++) {
    t[y][0] = TILE.FOREST;
    t[y][W - 1] = TILE.WATER;
  }
  // 右上の角だけ高山(絶対に踏破できない演出)
  t[0][W - 1] = TILE.HIGH_MOUNTAIN;
  t[0][W - 2] = TILE.HIGH_MOUNTAIN;

  // 町のある左寄りエリア(草原)に建物を1つ(壁タイルで表現)
  t[3][5] = TILE.WALL;
  t[3][6] = TILE.WALL;
  t[4][5] = TILE.WALL;
  t[4][6] = TILE.WALL;

  // 右寄りは魔物ゾーン: タール草(通行可・遭遇率の高いイメージ)を敷く
  for (let y = 2; y < H - 2; y++) {
    for (let x = 9; x < W - 1; x++) t[y][x] = TILE.TALL_GRASS;
  }
  // 魔物ゾーンの一角に砂漠パッチ
  t[5][11] = TILE.DESERT;
  t[5][12] = TILE.DESERT;
  t[6][11] = TILE.DESERT;
  t[6][12] = TILE.DESERT;

  return t;
}

export const TOWN_ENISHIA: FieldMapDef = {
  id: 'town_enishia',
  name: '城下町エニシア',
  widthTiles: W,
  heightTiles: H,
  tiles: buildTiles(),
  npcs: [
    { id: 'npc_elder', name: '村の長老', tileX: 3, tileY: 3, message: 'ようこそ 城下町エニシアへ。\n東の タール草の 生い茂る エリアに\n進むと 魔物が 出るぞ。' },
    { id: 'npc_guard', name: '衛兵', tileX: 8, tileY: 6, message: '西の 森や 北の 山、東の 海には\n入れないぞ。 気をつけろ。' },
  ],
  encounterMonsterIds: ['slime'],
};
