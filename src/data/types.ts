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
  // 旧版は1回の会話で複数のメッセージボックスを連続表示することが多い
  // (typeMessage()の複数回呼び出し)。ページ配列として保持し、
  // Enterで最終ページまで進めたら会話を閉じる。
  messages: string[];
}

export interface MapExit {
  tileX: number;
  tileY: number;
  toMap: string;
  toX: number;
  toY: number;
}

// フィールド上の1マップ分のデータ。旧版の externalMapData[mapId] に相当。
// tiles は旧版と同じタイルID体系(src/data/tileIds.ts参照)を使う。
// public/data/maps.json は旧版を実際にPlaywrightで起動し、CDN取得+
// 手続き生成+maps_override.js適用まで完了した最終状態のexternalMapDataを
// そのままダンプ・変換したもの(本物のマップデータそのもの)。
export interface FieldMapDef {
  id: string;
  name: string;
  widthTiles: number;
  heightTiles: number;
  tiles: number[][]; // [y][x] = タイルID
  npcs: TownNpc[];
  exits: MapExit[];
  encounterMonsterIds: string[];
}

// public/data/maps.json の生スキーマ(Python変換スクリプトの出力形式)
export interface RawMapEntry {
  id: string;
  name: string;
  width: number;
  height: number;
  tiles: number[][];
  npcs: { id: string; name: string; tileX: number; tileY: number }[];
  exits: { tileX: number; tileY: number; toMap: string; toX: number; toY: number }[];
  encounters: string[];
}
export type RawMapFile = Record<string, RawMapEntry>;

export interface GameFlags {
  [key: string]: boolean | number | undefined;
}
