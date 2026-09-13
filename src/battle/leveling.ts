import { growthAtLevel, hasGrowthData } from '../data/growth';
import { SPELLS } from '../data/spells';
import type { PartyMember } from '../data/types';

export interface LevelUpResult {
  leveledUp: boolean;
  newLevel: number;
  deltaHp: number;
  deltaMp: number;
  deltaAtk: number;
  deltaDef: number;
  deltaSpd: number;
  learnedSpellNames: string[];
}

// 旧版のバトル終了時レベルアップ処理(exp加算後のwhileループでの複数レベルアップ、
// レベルアップ時はHP/MPを全回復、呪文名からSPELLSを引いて未習得なら追加)を
// そのまま移植したもの。
export function applyLevelUps(member: PartyMember): LevelUpResult {
  const result: LevelUpResult = {
    leveledUp: false,
    newLevel: member.level,
    deltaHp: 0,
    deltaMp: 0,
    deltaAtk: 0,
    deltaDef: 0,
    deltaSpd: 0,
    learnedSpellNames: [],
  };
  if (!hasGrowthData(member.job)) return result;

  let next = growthAtLevel(member.job, member.level + 1);
  while (next && member.exp >= next.reqExp) {
    result.leveledUp = true;
    const oldHp = member.maxHp;
    const oldMp = member.maxMp;
    const oldAtk = member.atk;
    const oldDef = member.def;
    const oldSpd = member.spd;

    // 初期パーティ(src/data/party.ts)は旧版のdata-party通り、素の成長曲線の
    // レベル1時点より強化された「初期装備込みの立ち上がりキット」になっている
    // (例: 勇者のHPはLv1成長曲線=18だが初期値は35)。そのため成長曲線の値を
    // そのまま代入すると、レベルアップ直後の数レベルは曲線が初期値へ追いつく
    // までステータスが下がって見えてしまう。旧版はこの初期値と成長曲線の
    // 不整合を考慮していなかったが、レベルアップで能力が下がるのは
    // プレイ体験として明らかに不自然なため、ここでは「下がらない」よう
    // 現在値との大きい方を採用する形で補正している。
    member.level++;
    member.maxHp = Math.max(member.maxHp, next.hp);
    member.maxMp = Math.max(member.maxMp, next.mp);
    member.atk = Math.max(member.atk, next.atk);
    member.def = Math.max(member.def, next.def);
    member.spd = Math.max(member.spd, next.spd);
    member.hp = member.maxHp;
    member.mp = member.maxMp;

    result.deltaHp += member.maxHp - oldHp;
    result.deltaMp += member.maxMp - oldMp;
    result.deltaAtk += member.atk - oldAtk;
    result.deltaDef += member.def - oldDef;
    result.deltaSpd += member.spd - oldSpd;

    for (const magicName of next.learnMagic) {
      const found = Object.values(SPELLS).find((s) => s.name === magicName);
      if (found && !member.spells.includes(found.id)) {
        member.spells.push(found.id);
        result.learnedSpellNames.push(found.name);
      }
    }

    next = growthAtLevel(member.job, member.level + 1);
  }

  result.newLevel = member.level;
  return result;
}
