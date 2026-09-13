import type { FieldMapDef } from './types';

// 縦切りプロトタイプ用の最小限の町マップ。
// 旧版はASCII文字列(buildQMap等)や外部エディタのJSONから組み立てていたが、
// ここでは型付きの2次元配列で直接定義する。
// 1=壁(通行不可) / 0=通行可
const W = 12;
const H = 9;
const collision: number[][] = Array.from({ length: H }, (_, y) =>
  Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 1 : 0))
);
// 中央に建物(通行不可)を1つ配置
collision[3][5] = 1;
collision[3][6] = 1;
collision[4][5] = 1;
collision[4][6] = 1;

export const TOWN_ENISHIA: FieldMapDef = {
  id: 'town_enishia',
  name: '城下町エニシア',
  widthTiles: W,
  heightTiles: H,
  collision,
  npcs: [
    { id: 'npc_elder', name: '村の長老', tileX: 3, tileY: 3, message: 'ようこそ 城下町エニシアへ。\n東に 進むと 魔物が 出るぞ。' },
    { id: 'npc_guard', name: '衛兵', tileX: 8, tileY: 6, message: '魔物には 気をつけろよ。' },
  ],
  encounterMonsterIds: ['slime'],
};
