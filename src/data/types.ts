// ゲーム全体で使う型定義。
// 旧版(index.html)ではmasterData.monsters等がゆるい構造のオブジェクトだったが、
// ここでは型を明示し、存在しないプロパティへのアクセスをコンパイル時に検出できるようにする。

export interface PartyMember {
  name: string;
  job: string;
  level: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
}

export interface MonsterDef {
  id: string;
  name: string;
  maxHp: number;
  atk: number;
  def: number;
  exp: number;
  gold: number;
}

export interface TownNpc {
  id: string;
  name: string;
  tileX: number;
  tileY: number;
  message: string;
}

// フィールド上の1マップ分のデータ。旧版の externalMapData[mapId] に相当。
// tiles は旧版と同じタイルID体系(src/data/tileIds.ts参照)を使う。
// これにより将来、旧版の81枚のフィールドマップのタイルID配列を
// そのままコピーしてここへ移植できる。
export interface FieldMapDef {
  id: string;
  name: string;
  widthTiles: number;
  heightTiles: number;
  tiles: number[][]; // [y][x] = タイルID
  npcs: TownNpc[];
  encounterMonsterIds: string[];
}

export interface GameFlags {
  [key: string]: boolean | number | undefined;
}
