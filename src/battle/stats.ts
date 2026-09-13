import { ITEMS } from '../data/items';
import type { PartyMember } from '../data/types';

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
