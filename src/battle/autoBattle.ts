import { SPELLS } from '../data/spells';
import { ITEMS } from '../data/items';
import { mostInjuredAlly, deadAlly } from './stats';
import type { PartyMember } from '../data/types';

// 旧版のdecideAutoAction()(戦闘コマンド「さくせん」によるオート戦闘AI)を
// 移植したもの。複数体出現時の狙う相手の選択はBattleScene.chooseTarget()側
// (残りHPが最も低い敵を狙う簡易AI)に委ねているため、ここでは行動の種類
// (attack/spell/item)だけを決める。また「ぜんりょく」(職業固有の必殺技、
// ガチ攻め時に1戦闘1回だけ使える)はv3に職業スキルシステム自体が無いため
// 対象外(ガチ攻めは代わりに最強の攻撃呪文を優先する)。
export type AutoStrategy = 'aggressive' | 'moderate' | 'economy' | 'survival';

export const STRATEGY_ORDER: AutoStrategy[] = ['aggressive', 'moderate', 'economy', 'survival'];

export const STRATEGY_NAMES: Record<AutoStrategy, string> = {
  aggressive: 'ガチ攻め',
  moderate: 'ちょっとマジ',
  economy: 'エコノミー',
  survival: '生きる喜び',
};

export type AutoAction = { type: 'attack' } | { type: 'spell'; spellId: string } | { type: 'item'; itemIndex: number };

function healSpellFor(m: PartyMember) {
  const cands = m.spells
    .map((id) => SPELLS[id])
    .filter((s) => s && s.type === 'heal' && s.target !== 'self' && !s.id.includes('zao') && m.mp >= s.mp);
  cands.sort((a, b) => b!.value - a!.value);
  return cands[0] ?? null;
}

function reviveSpellFor(m: PartyMember) {
  return m.spells.map((id) => SPELLS[id]).find((s) => s && s.id.includes('zao') && m.mp >= s.mp) ?? null;
}

function reviveItemIndexFor(m: PartyMember): number {
  return m.inventory.findIndex((id) => ITEMS[id]?.effect === 'revive');
}

function healItemIndexFor(m: PartyMember): number {
  return m.inventory.findIndex((id) => ITEMS[id]?.effect === 'hp_recovery');
}

function attackSpellFor(m: PartyMember, preferStrong: boolean) {
  const cands = m.spells.map((id) => SPELLS[id]).filter((s) => s && s.type === 'attack' && m.mp >= s.mp);
  cands.sort((a, b) => (preferStrong ? b!.value - a!.value : a!.mp - b!.mp));
  return cands[0] ?? null;
}

export function decideAutoAction(m: PartyMember, strategy: AutoStrategy, party: PartyMember[]): AutoAction {
  if (strategy === 'survival') {
    // 生きる喜び: HP0の仲間の蘇生・瀕死の仲間の回復を最優先
    const dead = deadAlly(party);
    if (dead) {
      const rItemIdx = reviveItemIndexFor(m);
      if (rItemIdx >= 0) return { type: 'item', itemIndex: rItemIdx };
      const rSpell = reviveSpellFor(m);
      if (rSpell) return { type: 'spell', spellId: rSpell.id };
    }
    const hurt = mostInjuredAlly(party);
    if (hurt && hurt.hp / hurt.maxHp <= 0.65) {
      const hSpell = healSpellFor(m);
      if (hSpell) return { type: 'spell', spellId: hSpell.id };
      const hItemIdx = healItemIndexFor(m);
      if (hItemIdx >= 0) return { type: 'item', itemIndex: hItemIdx };
    }
    return { type: 'attack' };
  }

  if (strategy === 'economy') {
    // エコノミー: MP消費を抑え、物理攻撃中心。瀕死時のみ道具で回復
    const hurt = mostInjuredAlly(party);
    if (hurt && hurt.hp / hurt.maxHp <= 0.3) {
      const hItemIdx = healItemIndexFor(m);
      if (hItemIdx >= 0) return { type: 'item', itemIndex: hItemIdx };
    }
    return { type: 'attack' };
  }

  if (strategy === 'moderate') {
    // ちょっとマジ: 余裕をもった攻撃。MPに余裕がある時だけ呪文
    const hurt = mostInjuredAlly(party);
    if (hurt && hurt.hp / hurt.maxHp <= 0.4) {
      const hSpell = healSpellFor(m);
      if (hSpell) return { type: 'spell', spellId: hSpell.id };
    }
    if (m.maxMp > 0 && m.mp >= m.maxMp * 0.5) {
      const aSpell = attackSpellFor(m, false);
      if (aSpell) return { type: 'spell', spellId: aSpell.id };
    }
    return { type: 'attack' };
  }

  // ガチ攻め: 最高の攻撃力でガンガン攻める。MPを気にせず全力
  {
    const hurt = mostInjuredAlly(party);
    if (hurt && hurt.hp / hurt.maxHp <= 0.15) {
      const hSpell = healSpellFor(m);
      if (hSpell) return { type: 'spell', spellId: hSpell.id };
    }
    const aSpell = attackSpellFor(m, true);
    if (aSpell) return { type: 'spell', spellId: aSpell.id };
    return { type: 'attack' };
  }
}
