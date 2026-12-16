import type { MonsterDef } from '../data/types';
import { statusResistMultiplier } from './combat';
import type { EquipmentSlots } from '../data/types';

// 敵1体の1アクションの「種類」を決める純粋ロジック。
// BattleScene.executeEnemyActionに散らばっていた確率判定を1か所に集約し、
// 乱数(rng)を注入可能にすることでテストできるようにする。
// 実際のダメージ適用・ログ・演出はBattleScene側が種類に応じて行う。

export type EnemyActionKind =
  | 'blind_miss' // パニック/幻惑で攻撃が外れる
  | 'ultimate' // ultimate_attack(全体大技)
  | 'breath' // breath / fire_breath(全体ブレス)
  | 'tsunami' // tsunami_attack(全体・水)
  | 'earthquake' // earthquake(全体・地)
  | 'megaflare' // mega_flare(全体・無属性特大)
  | 'magic' // magic_attack(単体魔法)
  | 'dark' // dark_attack / dark_magic(単体暗黒+封印)
  | 'status' // status_attack(毒付与)
  | 'normal'; // 通常攻撃

// 行動回数:
//   three_actions=3 / multiple_attacks=2〜4(可変) / two_actions・high_speed・double_attack=2 / 既定1。
// rng: multiple_attacksの回数決定に使う(既定Math.random)。
// 注意: double_attack(通常攻撃を複数回)とtwo_actions(特殊を含む複数行動)は
//   「回数」は同じでも行動の中身が異なる。中身の区別はenemyActionsAreAttackOnly()で行う。
export function enemyActionCount(def: MonsterDef, rng: () => number = Math.random): number {
  const traits = def.traits ?? [];
  if (traits.includes('three_actions')) return 3;
  if (traits.includes('multiple_attacks')) return 2 + Math.floor(rng() * 3); // 2〜4回
  if (traits.includes('two_actions') || traits.includes('high_speed') || traits.includes('double_attack')) return 2;
  return 1;
}

// high_escape_rate(はぐれメタル系の「逃げる」)の逃走確率。
export const ENEMY_ESCAPE_RATE = 0.5;

// 手番開始時に敵が戦闘から逃走するか判定する。
// high_escape_rate特性を持つ敵のみ、ENEMY_ESCAPE_RATEの確率で逃走する。
// 逃走した敵は経験値・ゴールドを一切落とさない(呼び出し側で報酬を加算しない)。
export function enemyTriesToEscape(def: MonsterDef, rng: () => number = Math.random): boolean {
  if (!(def.traits ?? []).includes('high_escape_rate')) return false;
  return rng() < ENEMY_ESCAPE_RATE;
}

// double_attack / multiple_attacks は「通常攻撃を複数回」行う特性。
// これらの敵は各アクションで特殊行動(ブレス・呪文等)を選ばず、必ず通常攻撃になる。
// 一方 two_actions / three_actions は各アクションで特殊行動を選びうる(decideEnemyActionに委ねる)。
export function enemyActionsAreAttackOnly(def: MonsterDef): boolean {
  const traits = def.traits ?? [];
  return traits.includes('double_attack') || traits.includes('multiple_attacks');
}

interface DecideContext {
  traits: string[];
  tmpBlind: number; // 対象の敵自身の幻惑残りターン
  targetPoisoned: boolean; // 対象プレイヤーが既に毒状態か
  targetEquipment: EquipmentSlots; // 対象プレイヤーの装備(状態異常耐性計算用)
  rng?: () => number; // テスト用に注入可能(既定Math.random)
}

// 特性名の別名対応(データ側の表記ゆれを戦闘処理側の正式名へ寄せる)。
//   fire_breath → breath(全体ブレスとして扱う)
//   dark_magic  → dark_attack(単体暗黒+封印として扱う)
// 旧名称(breath / dark_attack)もそのまま有効。既存データは書き換えない。
function hasBreath(t: string[]): boolean {
  return t.includes('breath') || t.includes('fire_breath');
}
function hasDark(t: string[]): boolean {
  return t.includes('dark_attack') || t.includes('dark_magic');
}

// 1アクションの種類を確率で決める。優先順位は
// 幻惑ミス → mega_flare → ultimate → tsunami → earthquake → breath → magic → dark → status → normal。
// (全体大技を単体攻撃より優先することで、特性持ちの敵が特殊行動を使う機会を確保する)
export function decideEnemyAction(ctx: DecideContext): EnemyActionKind {
  const rng = ctx.rng ?? Math.random;
  const t = ctx.traits;

  if (ctx.tmpBlind > 0 && rng() < 0.5) return 'blind_miss';
  if (t.includes('mega_flare') && rng() < 0.3) return 'megaflare';
  if (t.includes('ultimate_attack') && rng() < 0.25) return 'ultimate';
  if (t.includes('tsunami_attack') && rng() < 0.3) return 'tsunami';
  if (t.includes('earthquake') && rng() < 0.3) return 'earthquake';
  if (hasBreath(t) && rng() < 0.3) return 'breath';
  if (t.includes('magic_attack') && rng() < 0.35) return 'magic';
  if (hasDark(t) && rng() < 0.3) return 'dark';

  const statusChance = 0.4 * statusResistMultiplier(ctx.targetEquipment);
  if (t.includes('status_attack') && !ctx.targetPoisoned && rng() < statusChance) return 'status';

  return 'normal';
}
