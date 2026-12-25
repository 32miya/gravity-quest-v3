import { growthAtLevel, hasGrowthData, reqExpForJobLevel } from './growth';
import { SPELLS } from './spells';
import { effectiveAtk, effectiveDef } from '../battle/stats';
import { unequipIncompatible } from '../battle/equip';
import type { PartyMember } from './types';

// 旧版のnpc_class_change(転職の神父、ダーマ神殿)を移植したもの。
// 転職先は現在の職業以外の全10職(勇者/戦士/僧侶/魔法使い/パンダ/賢者/
// パラディン/ネコ/サムライ/踊り子/忍者)で、条件は一切ない(index.html
// 12452〜12513行付近で確認済み: レベル・アイテム・フラグによる制限なし)。
export const ALL_JOBS = ['勇者', '戦士', '僧侶', '魔法使い', 'パンダ', '賢者', 'パラディン', 'ネコ', 'サムライ', '踊り子', '忍者'];

export function otherJobs(currentJob: string): string[] {
  return ALL_JOBS.filter((j) => j !== currentJob);
}

export interface ClassChangeResult {
  newExp: number;
  newLevel: number;
}

// 旧版の転職ロジック(index.html 12452〜12513行付近)をそのまま移植。
// 完全リセット方式: 経験値を1/3に減らして新職業のテーブルで逆引きし、
// ステータス/HP・MPは新レベルの値で完全上書き(旧職業の値は引き継がない)。
// 呪文も一旦全て失い、新職業の習得テーブルを新レベル以下まで再度習得する。
export function changeClass(member: PartyMember, newJob: string): ClassChangeResult {
  const newExp = Math.floor(member.exp / 3);
  let newLevel = 1;
  if (hasGrowthData(newJob)) {
    while (reqExpForJobLevel(newJob, newLevel + 1) <= newExp) newLevel++;
  }

  member.job = newJob;
  member.exp = newExp;
  member.level = newLevel;

  const stats = growthAtLevel(newJob, newLevel);
  if (stats) {
    member.maxHp = stats.hp;
    member.maxMp = stats.mp;
    member.atk = stats.atk;
    member.def = stats.def;
    member.spd = stats.spd;
  }
  member.hp = member.maxHp;
  member.mp = member.maxMp;

  // 呪文を完全リセットし、新職業の習得テーブルを新レベル以下まで再取得する。
  member.spells = [];
  for (let lv = 1; lv <= newLevel; lv++) {
    const learned = growthAtLevel(newJob, lv)?.learnMagic ?? [];
    for (const name of learned) {
      const found = Object.values(SPELLS).find((s) => s.name === name);
      if (found && !member.spells.includes(found.id)) member.spells.push(found.id);
    }
  }

  return { newExp, newLevel };
}

// 転職確認画面用のステータススナップショット。
// 素のステータス(atk/def/spd)と装備込みのこうげき力/しゅびりょく(effAtk/effDef)を
// 両方持たせ、呪文は名前の配列で保持する。
export interface ClassChangeSnapshot {
  job: string;
  level: number;
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  spd: number;
  effAtk: number;
  effDef: number;
  spells: string[];
}

export interface ClassChangePreview {
  before: ClassChangeSnapshot;
  after: ClassChangeSnapshot;
  spellsLost: string[]; // 失う呪文名
  spellsGained: string[]; // 新たに覚える呪文名
  unequipped: string[]; // 外れる装備の名前
}

function snapshotOf(member: PartyMember): ClassChangeSnapshot {
  return {
    job: member.job,
    level: member.level,
    maxHp: member.maxHp,
    maxMp: member.maxMp,
    atk: member.atk,
    def: member.def,
    spd: member.spd,
    effAtk: effectiveAtk(member),
    effDef: effectiveDef(member),
    spells: member.spells.map((id) => SPELLS[id]?.name ?? id),
  };
}

// 転職を実際には適用せず、転職前後の比較情報を返す(確認画面用)。
// 複製したメンバーに本物のchangeClass+unequipIncompatibleを適用して算出するため、
// 「確認画面に出した内容」と「実際に転職して起きること」が必ず一致する。
export function previewClassChange(member: PartyMember, newJob: string): ClassChangePreview {
  const before = snapshotOf(member);
  const clone: PartyMember = structuredClone(member);
  changeClass(clone, newJob);
  const unequipped = unequipIncompatible(clone);
  const after = snapshotOf(clone);
  const spellsLost = before.spells.filter((s) => !after.spells.includes(s));
  const spellsGained = after.spells.filter((s) => !before.spells.includes(s));
  return { before, after, spellsLost, spellsGained, unequipped };
}
