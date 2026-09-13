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
export interface FieldMapDef {
  id: string;
  name: string;
  widthTiles: number;
  heightTiles: number;
  // 0=通行可, 1=壁(通行不可)
  collision: number[][];
  npcs: TownNpc[];
  encounterMonsterIds: string[];
}

export interface GameFlags {
  [key: string]: boolean | number | undefined;
}
