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
  | 'breath' // breath(全体ブレス)
  | 'magic' // magic_attack(単体魔法)
  | 'dark' // dark_attack(単体暗黒+封印)
  | 'status' // status_attack(毒付与)
  | 'normal'; // 通常攻撃

// 行動回数(two_actions=2, three_actions=3, high_speed=2, 既定1)。
export function enemyActionCount(def: MonsterDef): number {
  const traits = def.traits ?? [];
  if (traits.includes('three_actions')) return 3;
  if (traits.includes('two_actions') || traits.includes('high_speed')) return 2;
  return 1;
}

interface DecideContext {
  traits: string[];
  tmpBlind: number; // 対象の敵自身の幻惑残りターン
  targetPoisoned: boolean; // 対象プレイヤーが既に毒状態か
  targetEquipment: EquipmentSlots; // 対象プレイヤーの装備(状態異常耐性計算用)
  rng?: () => number; // テスト用に注入可能(既定Math.random)
}

// 1アクションの種類を確率で決める。優先順位は
// 幻惑ミス → ultimate → breath → magic → dark → status → normal。
export function decideEnemyAction(ctx: DecideContext): EnemyActionKind {
  const rng = ctx.rng ?? Math.random;
  const t = ctx.traits;

  if (ctx.tmpBlind > 0 && rng() < 0.5) return 'blind_miss';
  if (t.includes('ultimate_attack') && rng() < 0.25) return 'ultimate';
  if (t.includes('breath') && rng() < 0.3) return 'breath';
  if (t.includes('magic_attack') && rng() < 0.35) return 'magic';
  if (t.includes('dark_attack') && rng() < 0.3) return 'dark';

  const statusChance = 0.4 * statusResistMultiplier(ctx.targetEquipment);
  if (t.includes('status_attack') && !ctx.targetPoisoned && rng() < statusChance) return 'status';

  return 'normal';
}
