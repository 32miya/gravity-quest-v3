// ゲーム全体で使う型定義。
// 旧版(index.html)ではmasterData.monsters等がゆるい構造のオブジェクトだったが、
// ここでは型を明示し、存在しないプロパティへのアクセスをコンパイル時に検出できるようにする。

// 旧版のdata-party(新規ゲーム開始時の初期パーティJSON)をそのまま移植した構造。
// atk/defは「素の値」で、実戦闘での有効値は装備のpowerを加算して求める
// (旧版のgetAtk()/getDef()と同じ計算。src/battle/stats.ts参照)。
export interface EquipmentSlots {
  weapon: string | null;
  armor: string | null;
  shield: string | null;
  helmet: string | null;
  accessory: string | null;
}

export interface PartyMember {
  id: string;
  name: string;
  job: string;
  level: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
  spd: number;
  exp: number;
  equipment: EquipmentSlots;
  inventory: string[]; // 旧版はアイテムを個人所持する(共有バッグではない)
  spells: string[]; // SpellDef.id の配列
  // スカラ/バイキルト等による一時的な攻撃力/防御力バフ・デバフ(旧版のtmpAtk/tmpDef)。
  // 符号のみが判定に使われ(値の大小はダメージ計算に影響しない)、値が正なら1.5倍、
  // 負なら0.5倍の補正がかかる。turnsは残りターン数で0になると自動解除される。
  tmpAtk?: number;
  tmpAtkTurns?: number;
  tmpDef?: number;
  tmpDefTurns?: number;
  // 状態異常(旧版のisPoisoned/tmpSleep/tmpBlind/tmpSilenceをそのまま移植)。
  // tmpSleepは睡眠/石化/麻痺など「行動不能」系のフレーバー違いをまとめて表す
  // (旧版でも実装上はcockatriceの石化やw_dagger_01の麻痺付与が全てtmpSleepを
  // 使い回しており、実質的に単一の行動不能状態だったため)。
  // tmpBlindはパニック/幻惑(自分の物理攻撃が5割の確率で外れる)、
  // tmpSilenceは封印(呪文が唱えられなくなる)。いずれも残りターン数。
  isPoisoned?: boolean;
  tmpSleep?: number;
  tmpBlind?: number;
  tmpSilence?: number;
}

export type ItemType = 'weapon' | 'armor' | 'shield' | 'helmet' | 'accessory' | 'tool';

export interface ItemDef {
  id: string;
  name: string;
  type: ItemType;
  price: number;
  power?: number; // weapon/armor/shield/helmet
  effect?: string; // tool/accessoryの効果種別(例: hp_recovery, str_up)
  value?: number; // toolの効果量(例: HP回復量)
  element?: string;
  desc: string;
}

export type SpellType = 'attack' | 'heal' | 'support' | 'field';
export type SpellTarget = 'enemy' | 'enemies' | 'ally' | 'allies' | 'self';

export interface SpellDef {
  id: string;
  name: string;
  type: SpellType;
  target: SpellTarget;
  mp: number;
  value: number;
  desc: string;
  element: string;
}

export interface MonsterDef {
  id: string;
  name: string;
  maxHp: number;
  atk: number;
  def: number;
  exp: number;
  gold: number;
  // 弱点/耐性/特殊体質のタグ(旧版のwindow.MONSTER_DATABASEのtraits配列をそのまま移植)。
  // 例: weak_fire(火属性弱点), resist_physical(物理耐性), metal_body(ダメージ上限1),
  // magic_immunity(呪文完全無効)等。src/battle/combat.tsのgetElementMultiplier参照。
  traits?: string[];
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
