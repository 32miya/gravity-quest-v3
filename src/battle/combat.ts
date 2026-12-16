import { ITEMS } from '../data/items';
import { effectiveAtk, effectiveDef } from './stats';
import type { EquipmentSlots, MonsterDef, PartyMember } from '../data/types';

// 旧版のcalculateDamage()/getElementMultiplier()/getIncomingDamageMult()/
// getEvasionChance()/getPhysicalReflectPct()/getSpellReflectChance()を移植したもの。
// 旧版はattacker/defenderを区別せず同一のcalculateDamage()を双方向(プレイヤー→敵/
// 敵→プレイヤー)で使い回す設計だったが、ここでは呼び出し側(BattleScene)の
// 見通しを優先し、プレイヤー攻撃/モンスター攻撃で関数を分けている(中身の計算式は同じ)。
export interface DamageResult {
  value: number;
  isCritical: boolean;
  isMetalBody: boolean;
  evaded: boolean;
  elemResult: 'weak' | 'resist' | 'normal';
}

const EQUIP_SLOTS = ['armor', 'shield', 'helmet', 'accessory'] as const;

function equipmentEffects(equipment?: EquipmentSlots): string[] {
  if (!equipment) return [];
  return EQUIP_SLOTS.map((slot) => equipment[slot])
    .filter((id): id is string => !!id)
    .map((id) => ITEMS[id]?.effect)
    .filter((effect): effect is string => !!effect);
}

// 属性ダメージ倍率: 武器/呪文のelementと敵traitsのweak_xxx/resist_xxx/xxx_element/
// all_element_resistを照合する。
export function getElementMultiplier(element: string | null | undefined, traits: string[] | undefined): number {
  const t = traits ?? [];
  if (!element || element === 'none') {
    if (t.includes('weak_physical')) return 1.5;
    if (t.includes('resist_physical')) return 0.5;
    return 1;
  }
  const alias = element === 'lightning' ? 'thunder' : element;
  if (t.includes(`weak_${element}`) || t.includes(`weak_${alias}`)) return 1.5;
  if (t.includes('all_element_resist')) return 0.6;
  if (t.includes(`${element}_element`) || t.includes(`resist_${element}`) || t.includes(`resist_${alias}`)) return 0.5;
  return 1;
}

// 防具・盾・兜・アクセサリの被ダメージ軽減効果(パーティメンバーが防御する時のみ適用)。
export function getIncomingDamageMult(equipment: EquipmentSlots | undefined, element: string | null, isMagic: boolean): number {
  let mult = 1;
  for (const effect of equipmentEffects(equipment)) {
    if (effect === 'resist_all_quarter') mult = Math.min(mult, 0.25);
    else if (effect === 'resist_all_half') mult = Math.min(mult, 0.5);
    else if (effect === 'physical_resist_heavy' && !isMagic) mult = Math.min(mult, 0.6);
    else if (effect === 'magic_resist' && isMagic) mult = Math.min(mult, 0.65);
    else if (effect === 'resist_fire' && element === 'fire') mult = Math.min(mult, 0.5);
    else if (effect === 'resist_ice' && element === 'ice') mult = Math.min(mult, 0.5);
    else if (effect === 'resist_fire_ice' && (element === 'fire' || element === 'ice')) mult = Math.min(mult, 0.5);
    else if (effect === 'water_resist' && (element === 'water' || element === 'ice')) mult = Math.min(mult, 0.3);
  }
  return mult;
}

// 防具の回避率アップ効果(evasion_up/evasion_half)。物理攻撃を受ける前にチェックする。
export function getEvasionChance(equipment?: EquipmentSlots): number {
  let chance = 0;
  for (const effect of equipmentEffects(equipment)) {
    if (effect === 'evasion_half') chance = Math.max(chance, 0.5);
    else if (effect === 'evasion_up') chance = Math.max(chance, 0.12);
  }
  return chance;
}

// 状態異常耐性(status_resist/status_resist_high/status_immune)。旧版は
// これらの装備効果を明示的な確率計算に組み込むコードまでは実装していなかったが、
// 実データとして存在するため、実用的な耐性として反映する:
// immune=完全無効、high=6割カット、normal=3割カット。
export function statusResistMultiplier(equipment?: EquipmentSlots): number {
  let mult = 1;
  for (const effect of equipmentEffects(equipment)) {
    if (effect === 'status_immune') mult = 0;
    else if (effect === 'status_resist_high') mult = Math.min(mult, 0.4);
    else if (effect === 'status_resist') mult = Math.min(mult, 0.7);
    // 魔除けの聖印(resist_death): 即死攻撃は未実装のため、代わりに暗黒攻撃の
    // 封印等の状態異常発生率を半減させるお守りとして機能させる。
    else if (effect === 'resist_death') mult = Math.min(mult, 0.5);
  }
  return mult;
}

// 呪いの装備(cursed_immobilize、あくまのよろい等)による行動不能の有無。
// 装備していると毎ターン一定確率(12%)で体が動かなくなる。
export function hasCursedImmobilize(equipment?: EquipmentSlots): boolean {
  return equipmentEffects(equipment).includes('cursed_immobilize');
}

// 物理反射装備(physical_reflect)の反射率。
export function getPhysicalReflectPct(equipment?: EquipmentSlots): number {
  let pct = 0;
  for (const effect of equipmentEffects(equipment)) {
    if (effect === 'physical_reflect') pct = Math.max(pct, 0.3);
  }
  return pct;
}

// 呪文反射(マホカンタ系装備)の発動確率。敵の magic_attack/dark_attack 等の
// 魔法攻撃を受ける前に判定し、発動すると敵自身にダメージが跳ね返る
// (2026-12-14、敵の魔法攻撃実装に合わせて配線)。
export function getSpellReflectChance(equipment?: EquipmentSlots): number {
  let chance = 0;
  for (const effect of equipmentEffects(equipment)) {
    if (effect === 'spell_reflect_always') chance = 1;
    else if (effect === 'spell_reflect_low') chance = Math.max(chance, 0.2);
  }
  return chance;
}

function criticalRateFor(actor: PartyMember): number {
  let rate = 0.1;
  if (actor.job === '忍者' || actor.job === '踊り子') rate = 0.15;
  const weaponId = actor.equipment.weapon;
  if (weaponId === 'w13') rate = 0.4; // まじんのカナヅチ
  if (weaponId === 'w_dagger_02') rate = Math.max(rate, 0.3); // 夜刀の短剣
  const helmet = actor.equipment.helmet ? ITEMS[actor.equipment.helmet] : null;
  if (helmet?.effect === 'crit_up_small') rate += 0.08;
  const accessory = actor.equipment.accessory ? ITEMS[actor.equipment.accessory] : null;
  if (accessory?.effect === 'atk_up_crit') rate = Math.min(0.8, rate + 0.3);
  if (accessory?.effect === 'crit_up') rate = Math.min(0.8, rate + 0.12);
  return rate;
}

// high_evasion(敵の高回避)の回避率。プレイヤーの物理攻撃を一定確率で空振りさせる。
export const ENEMY_HIGH_EVASION_RATE = 0.25;

// 旧版のcalculateDamage()内、プレイヤーが攻撃する側の分岐を移植したもの。
// monsterDefMod: ルカニ等でモンスターの防御力を下げている場合の補正(1.5=バフ, 0.5=デバフ)。
// rng: 確率判定(会心/敵回避/ダメージ揺らぎ)に使う乱数源。テストで注入可能(既定Math.random)。
export function calculatePlayerAttack(actor: PartyMember, monster: MonsterDef, monsterDefMod = 1, rng: () => number = Math.random): DamageResult {
  if (monster.traits?.includes('metal_body')) {
    return { value: 1, isCritical: false, isMetalBody: true, evaded: false, elemResult: 'normal' };
  }
  // high_evasion: 敵がプレイヤーの物理攻撃を回避する(呪文は対象外。calculateSpellDamage側では判定しない)。
  if (monster.traits?.includes('high_evasion') && rng() < ENEMY_HIGH_EVASION_RATE) {
    return { value: 0, isCritical: false, isMetalBody: false, evaded: true, elemResult: 'normal' };
  }
  const atkMod = (actor.tmpAtk ?? 0) > 0 ? 1.5 : (actor.tmpAtk ?? 0) < 0 ? 0.5 : 1;
  const finalAttack = effectiveAtk(actor) * atkMod;
  const finalDefense = monster.def * monsterDefMod;

  const isCritical = rng() < criticalRateFor(actor);
  const weapon = actor.equipment.weapon ? ITEMS[actor.equipment.weapon] : null;
  const elemMult = getElementMultiplier(weapon?.element ?? null, monster.traits);
  const elemResult: DamageResult['elemResult'] = elemMult >= 1.5 ? 'weak' : elemMult < 1 ? 'resist' : 'normal';

  if (isCritical) {
    const value = Math.max(1, Math.floor(finalAttack * (0.9 + rng() * 0.2) * elemMult));
    return { value, isCritical: true, isMetalBody: false, evaded: false, elemResult };
  }
  const value = Math.max(1, Math.floor((finalAttack / 2 - finalDefense / 4) * elemMult) + Math.floor(rng() * 2));
  return { value, isCritical: false, isMetalBody: false, evaded: false, elemResult };
}

// 敵の会心(痛恨の一撃)率。critical_hit=たまに会心、high_critical=会心率が高い。
export const ENEMY_CRIT_RATE = 0.06;
export const ENEMY_HIGH_CRIT_RATE = 0.18;

// 敵のtraitsから会心率を返す(high_criticalを優先)。
export function enemyCritRate(traits: string[] | undefined): number {
  if (!traits) return 0;
  if (traits.includes('high_critical')) return ENEMY_HIGH_CRIT_RATE;
  if (traits.includes('critical_hit')) return ENEMY_CRIT_RATE;
  return 0;
}

// 旧版のcalculateDamage()内、モンスターが攻撃する側の分岐を移植したもの。
// 敵は通常クリティカルを発生させないが、critical_hit/high_critical特性を持つ敵のみ
// 会心(痛恨の一撃=防御無視)が発生する。
// monsterAtkMod: マヌーサ等でモンスターの命中/攻撃力を下げている場合の補正。
// rng: 確率判定(回避/会心/ダメージ揺らぎ)に使う乱数源。テストで注入可能(既定Math.random)。
export function calculateMonsterAttack(monster: MonsterDef, target: PartyMember, monsterAtkMod = 1, rng: () => number = Math.random): DamageResult {
  const evasion = getEvasionChance(target.equipment);
  if (evasion > 0 && rng() < evasion) {
    return { value: 0, isCritical: false, isMetalBody: false, evaded: true, elemResult: 'normal' };
  }
  const defMod = (target.tmpDef ?? 0) > 0 ? 1.5 : (target.tmpDef ?? 0) < 0 ? 0.5 : 1;
  const finalAttack = monster.atk * monsterAtkMod;
  const finalDefense = effectiveDef(target) * defMod;
  const defMult = getIncomingDamageMult(target.equipment, null, false);

  // 敵の会心(痛恨の一撃): 防御を無視した大ダメージ。
  const critRate = enemyCritRate(monster.traits);
  if (critRate > 0 && rng() < critRate) {
    const value = Math.max(1, Math.floor(finalAttack * (0.9 + rng() * 0.2) * defMult));
    return { value, isCritical: true, isMetalBody: false, evaded: false, elemResult: 'normal' };
  }

  const value = Math.max(1, Math.floor((finalAttack / 2 - finalDefense / 4) * defMult) + Math.floor(rng() * 2));
  return { value, isCritical: false, isMetalBody: false, evaded: false, elemResult: 'normal' };
}

// 旧版のcastSpell()内、attack型呪文のダメージ計算(elemMult込み)を移植したもの。
// powerMult: 装備の呪文威力上昇効果(spell_power_up/spell_power_double、
// src/battle/stats.ts spellPowerMult参照)。既定1倍。
// 呪文全般(属性とは別軸)の弱点/耐性倍率。weak_magic=呪文被ダメージ増、resist_magic=減。
// magic_immunity(完全無効)が最優先で、これはcalculateSpellDamage側で先に判定する。
export function magicDamageMult(traits: string[] | undefined): number {
  if (!traits) return 1;
  if (traits.includes('weak_magic')) return 1.5;
  if (traits.includes('resist_magic')) return 0.5;
  return 1;
}

export function calculateSpellDamage(baseValue: number, spellElement: string | null | undefined, monster: MonsterDef, powerMult = 1, rng: () => number = Math.random): { value: number; elemResult: DamageResult['elemResult']; immune: boolean } {
  // 優先順位: magic_immunity(無効) > 属性(weak_xxx/resist_xxx) × 呪文全般(weak_magic/resist_magic)
  if (monster.traits?.includes('magic_immunity')) {
    return { value: 0, elemResult: 'normal', immune: true };
  }
  const elemMult = getElementMultiplier(spellElement, monster.traits);
  const magMult = magicDamageMult(monster.traits);
  const totalMult = elemMult * magMult;
  const elemResult: DamageResult['elemResult'] = totalMult >= 1.5 ? 'weak' : totalMult < 1 ? 'resist' : 'normal';
  const value = Math.max(1, Math.floor((baseValue + (Math.floor(rng() * 10) - 5)) * totalMult * powerMult));
  return { value, elemResult, immune: false };
}
