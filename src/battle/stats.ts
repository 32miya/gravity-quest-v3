import { ITEMS } from '../data/items';
import type { EquipmentSlots, PartyMember } from '../data/types';

// 装備スロットを配列として走査するためのヘルパー。
const EQUIP_SLOT_KEYS = ['weapon', 'armor', 'shield', 'helmet', 'accessory'] as const;
function equippedIds(equipment: EquipmentSlots): string[] {
  return EQUIP_SLOT_KEYS.map((k) => equipment[k]).filter((id): id is string => !!id);
}

// 旧版のgetAtk()/getDef()をそのまま移植。member.atk/defは「素の値」で、
// 実戦闘での有効値は装備(weapon/armor/shield/helmet)のpowerを加算して求める。
export function effectiveAtk(member: PartyMember): number {
  let atk = member.atk;
  const weapon = member.equipment.weapon ? ITEMS[member.equipment.weapon] : null;
  if (weapon?.power) atk += weapon.power;
  const accessory = member.equipment.accessory ? ITEMS[member.equipment.accessory] : null;
  if (accessory?.effect === 'str_up') atk += 40;
  if (accessory?.effect === 'all_stats_up') atk += 35;
  return Math.max(0, atk);
}

export function effectiveDef(member: PartyMember): number {
  let def = member.def;
  const armor = member.equipment.armor ? ITEMS[member.equipment.armor] : null;
  if (armor?.power) def += armor.power;
  const shield = member.equipment.shield ? ITEMS[member.equipment.shield] : null;
  if (shield?.power) def += shield.power;
  const helmet = member.equipment.helmet ? ITEMS[member.equipment.helmet] : null;
  if (helmet?.power) def += helmet.power;
  const accessory = member.equipment.accessory ? ITEMS[member.equipment.accessory] : null;
  if (accessory?.effect === 'all_stats_up') def += 35;
  return Math.max(0, def);
}

// パーティ全体の装備から経験値/ゴールド増加倍率を集計する。
// exp_up / gold_up 1個につき +50%(重複加算)。
export function partyRewardMult(party: PartyMember[], effect: 'exp_up' | 'gold_up'): number {
  let bonus = 0;
  for (const m of party) {
    for (const id of equippedIds(m.equipment)) {
      if (ITEMS[id]?.effect === effect) bonus += 0.5;
    }
  }
  return 1 + bonus;
}

// 素早さ実効値。装備の素早さ上昇効果を全スロットで集計する。
// 2倍系(speed_up/speed_double/agi_double)と加算系(agi_up/spd_up_small/
// all_stats_up)の別名が複数あるため、全てを拾う(星降る腕輪x01/x10・
// 疾風のリングx05等が効かなかった不具合の修正)。
export function effectiveSpd(member: PartyMember): number {
  let spd = member.spd ?? 10;
  let doubled = false;
  for (const id of equippedIds(member.equipment)) {
    const effect = ITEMS[id]?.effect;
    if (effect === 'speed_up' || effect === 'speed_double' || effect === 'agi_double') doubled = true;
    else if (effect === 'agi_up') spd += 15;
    else if (effect === 'spd_up_small') spd += 8;
    else if (effect === 'all_stats_up') spd += 20;
  }
  return Math.max(1, doubled ? spd * 2 : spd);
}

// 呪文威力倍率。spell_power_up(+25%/個)と spell_power_double(×2)を全スロットで集計。
export function spellPowerMult(equipment: EquipmentSlots): number {
  let bonus = 0;
  let doubled = false;
  for (const id of equippedIds(equipment)) {
    const effect = ITEMS[id]?.effect;
    if (effect === 'spell_power_double') doubled = true;
    else if (effect === 'spell_power_up') bonus += 0.25;
  }
  return (1 + bonus) * (doubled ? 2 : 1);
}

// 実際の消費MP。mp_cost_zero=0、mp_cost_reduce=各-25%(下限1)。
export function effectiveSpellCost(member: PartyMember, baseCost: number): number {
  let reduceCount = 0;
  for (const id of equippedIds(member.equipment)) {
    const effect = ITEMS[id]?.effect;
    if (effect === 'mp_cost_zero') return 0;
    if (effect === 'mp_cost_reduce') reduceCount++;
  }
  if (reduceCount === 0) return baseCost;
  const mult = Math.max(0.3, 1 - 0.25 * reduceCount);
  return Math.max(1, Math.floor(baseCost * mult));
}

// 毎ラウンド開始時のMP自然回復量。mp_regen=5、mp_regen_large=15。
// mp_recovery_use(祈りの指輪)は装備メニューに「つかう」導線がないため、
// 装備中の毎ターン小回復(3)として機能させる。
export function mpRegenPerRound(member: PartyMember): number {
  let total = 0;
  for (const id of equippedIds(member.equipment)) {
    const effect = ITEMS[id]?.effect;
    if (effect === 'mp_regen') total += 5;
    else if (effect === 'mp_regen_large') total += 15;
    else if (effect === 'mp_recovery_use') total += 3;
  }
  return total;
}

// 歩行時のMP/HP回復量(フィールドで1歩ごとに呼ぶ)。
// walk_mp_regen / hp_regen_walk を集計する。
export function walkRegen(member: PartyMember): { mp: number; hp: number } {
  let mp = 0;
  let hp = 0;
  for (const id of equippedIds(member.equipment)) {
    const effect = ITEMS[id]?.effect;
    if (effect === 'walk_mp_regen') mp += 1;
    else if (effect === 'hp_regen_walk' || effect === 'regen_hp') hp += 1;
  }
  return { mp, hp };
}

// 旧版の_autoMostInjuredAlly/_autoDeadAllyをそのまま移植。
// 回復魔法・回復アイテムの対象自動選択に使う。
export function mostInjuredAlly(members: PartyMember[]): PartyMember | null {
  const alive = members.filter((m) => m.hp > 0);
  if (!alive.length) return null;
  return alive.reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a));
}

export function deadAlly(members: PartyMember[]): PartyMember | null {
  return members.find((m) => m.hp <= 0) ?? null;
}
