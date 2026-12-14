import { describe, it, expect } from 'vitest';
import {
  effectiveSpd,
  spellPowerMult,
  effectiveSpellCost,
  mpRegenPerRound,
  walkRegen,
  partyRewardMult,
  effectiveAtk,
  effectiveDef,
} from '../src/battle/stats';
import { equip, member } from './helpers';

// これらのテストは、評価で「装備の説明文に効果があるのに反映されない」と
// 指摘された装備効果が実際に機能していることを保証する(リグレッション防止)。

describe('素早さ(effectiveSpd)', () => {
  it('speed_up系(星降る腕輪)で2倍になる', () => {
    expect(effectiveSpd(member({ equipment: equip({ accessory: 'acc_star_bracelet' }) }))).toBe(20);
  });
  it('speed_double(x01)でも2倍になる', () => {
    expect(effectiveSpd(member({ equipment: equip({ accessory: 'x01' }) }))).toBe(20);
  });
  it('agi_double(x10)でも2倍になる', () => {
    expect(effectiveSpd(member({ equipment: equip({ accessory: 'x10' }) }))).toBe(20);
  });
  it('agi_up(疾風のリング)で加算される', () => {
    expect(effectiveSpd(member({ equipment: equip({ accessory: 'x05' }) }))).toBe(25);
  });
  it('spd_up_small(陣羽織)で加算される', () => {
    expect(effectiveSpd(member({ equipment: equip({ helmet: 'h_l10' }) }))).toBe(18);
  });
  it('装備なしは素の素早さ', () => {
    expect(effectiveSpd(member({ spd: 10 }))).toBe(10);
  });
});

describe('呪文威力(spellPowerMult)', () => {
  it('大魔道の杖(spell_power_double)で2倍', () => {
    expect(spellPowerMult(equip({ weapon: 'w_staff_12' }))).toBe(2);
  });
  it('精霊の耳飾り(spell_power_up)で1.25倍', () => {
    expect(spellPowerMult(equip({ accessory: 'x13' }))).toBe(1.25);
  });
  it('装備なしは1倍', () => {
    expect(spellPowerMult(equip())).toBe(1);
  });
});

describe('消費MP(effectiveSpellCost)', () => {
  it('創世の魔杖(mp_cost_zero)で0になる', () => {
    expect(effectiveSpellCost(member({ equipment: equip({ weapon: 'w_2nd_07' }) }), 30)).toBe(0);
  });
  it('mp_cost_reduce 1個で約25%減', () => {
    expect(effectiveSpellCost(member({ equipment: equip({ helmet: 'h10' }) }), 30)).toBe(22);
  });
  it('装備なしは基礎コストのまま', () => {
    expect(effectiveSpellCost(member(), 30)).toBe(30);
  });
});

describe('MP自然回復(mpRegenPerRound)', () => {
  it('アークの魔道書(mp_regen)で5', () => {
    expect(mpRegenPerRound(member({ equipment: equip({ accessory: 'acc_arc_grimoire' }) }))).toBe(5);
  });
  it('祈りの指輪(mp_recovery_use)で3', () => {
    expect(mpRegenPerRound(member({ equipment: equip({ accessory: 'x09' }) }))).toBe(3);
  });
  it('装備なしは0', () => {
    expect(mpRegenPerRound(member())).toBe(0);
  });
});

describe('歩行時回復(walkRegen)', () => {
  it('しあわせのぼうし(walk_mp_regen)でMP+1', () => {
    expect(walkRegen(member({ equipment: equip({ helmet: 'h07' }) })).mp).toBe(1);
  });
  it('命の指輪(regen_hp)でHP+1', () => {
    expect(walkRegen(member({ equipment: equip({ accessory: 'x02' }) })).hp).toBe(1);
  });
});

describe('報酬増加(partyRewardMult)', () => {
  it('知恵の書のペンダント(exp_up)で経験値1.5倍', () => {
    expect(partyRewardMult([member({ equipment: equip({ accessory: 'x19' }) })], 'exp_up')).toBe(1.5);
  });
  it('黄金のブローチ(gold_up)でゴールド1.5倍', () => {
    expect(partyRewardMult([member({ equipment: equip({ accessory: 'x20' }) })], 'gold_up')).toBe(1.5);
  });
  it('複数人装備で加算される', () => {
    const p = [member({ equipment: equip({ accessory: 'x19' }) }), member({ equipment: equip({ accessory: 'x19' }) })];
    expect(partyRewardMult(p, 'exp_up')).toBe(2);
  });
});

describe('攻撃力/守備力(effectiveAtk/Def)', () => {
  it('武器のpowerが攻撃力に加算される', () => {
    expect(effectiveAtk(member({ atk: 10, equipment: equip({ weapon: 'w15' }) }))).toBeGreaterThan(10);
  });
  it('str_up(豪傑の腕輪)で攻撃力+40', () => {
    expect(effectiveAtk(member({ atk: 10, equipment: equip({ accessory: 'x06' }) }))).toBe(50);
  });
  it('防具のpowerが守備力に加算される', () => {
    expect(effectiveDef(member({ def: 10, equipment: equip({ armor: 'a_sea_armor' }) }))).toBeGreaterThan(10);
  });
});
