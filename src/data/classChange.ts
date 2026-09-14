import { growthAtLevel, hasGrowthData, reqExpForLevel } from './growth';
import { SPELLS } from './spells';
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
    while (reqExpForLevel(newLevel + 1) <= newExp) newLevel++;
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
