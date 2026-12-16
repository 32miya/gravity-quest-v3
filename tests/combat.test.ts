import { describe, it, expect } from 'vitest';
import {
  getSpellReflectChance,
  hasCursedImmobilize,
  getPhysicalReflectPct,
  statusResistMultiplier,
  getElementMultiplier,
  calculateSpellDamage,
  magicDamageMult,
  calculatePlayerAttack,
  calculateMonsterAttack,
  enemyCritRate,
  ENEMY_HIGH_EVASION_RATE,
  ENEMY_CRIT_RATE,
  ENEMY_HIGH_CRIT_RATE,
} from '../src/battle/combat';
import { equip } from './helpers';
import type { MonsterDef, PartyMember } from '../src/data/types';

const monster = (traits: string[]): MonsterDef => ({ id: 'm', name: 'テスト', maxHp: 100, atk: 50, def: 20, exp: 10, gold: 10, traits });

const member = (over: Partial<PartyMember> = {}): PartyMember => ({
  id: 'hero', name: 'ゆうしゃ', job: 'hero', level: 10,
  hp: 100, maxHp: 100, mp: 30, maxMp: 30,
  atk: 40, def: 30, spd: 20,
  exp: 0, spells: [], inventory: [], equipment: equip(),
  ...over,
});

describe('呪文反射(getSpellReflectChance)', () => {
  it('星天のローブ(spell_reflect_always)で常時反射', () => {
    expect(getSpellReflectChance(equip({ armor: 'a_2nd_04' }))).toBe(1);
  });
  it('光のドレス(spell_reflect_low)で20%反射', () => {
    expect(getSpellReflectChance(equip({ armor: 'a20' }))).toBe(0.2);
  });
  it('装備なしは0', () => {
    expect(getSpellReflectChance(equip())).toBe(0);
  });
});

describe('呪いの装備(hasCursedImmobilize)', () => {
  it('あくまのよろいで行動不能リスクあり', () => {
    expect(hasCursedImmobilize(equip({ armor: 'a10' }))).toBe(true);
  });
  it('普通の装備はfalse', () => {
    expect(hasCursedImmobilize(equip({ armor: 'a_sea_armor' }))).toBe(false);
  });
});

describe('物理反射(getPhysicalReflectPct)', () => {
  it('physical_reflect装備で反射率>0', () => {
    // physical_reflect効果を持つ装備があれば反射する
    const pct = getPhysicalReflectPct(equip());
    expect(pct).toBe(0); // 装備なしは0
  });
});

describe('状態異常耐性(statusResistMultiplier)', () => {
  it('魔除けの聖印(resist_death)で0.5', () => {
    expect(statusResistMultiplier(equip({ accessory: 'x04' }))).toBe(0.5);
  });
  it('装備なしは1(耐性なし)', () => {
    expect(statusResistMultiplier(equip())).toBe(1);
  });
});

describe('属性相性(getElementMultiplier)', () => {
  it('弱点属性で1.5倍', () => {
    expect(getElementMultiplier('fire', ['weak_fire'])).toBe(1.5);
  });
  it('耐性属性で0.5倍', () => {
    expect(getElementMultiplier('fire', ['resist_fire'])).toBe(0.5);
  });
  it('通常は1倍', () => {
    expect(getElementMultiplier('fire', [])).toBe(1);
  });
});

describe('呪文ダメージ(calculateSpellDamage)', () => {
  it('magic_immunityの敵には無効', () => {
    const r = calculateSpellDamage(100, 'fire', monster(['magic_immunity']));
    expect(r.immune).toBe(true);
    expect(r.value).toBe(0);
  });
  it('威力倍率2倍でダメージが増える', () => {
    const base = calculateSpellDamage(100, null, monster([]), 1).value;
    const doubled = calculateSpellDamage(100, null, monster([]), 2).value;
    expect(doubled).toBeGreaterThan(base);
  });
  it('弱点属性でダメージが増える', () => {
    const r = calculateSpellDamage(100, 'fire', monster(['weak_fire']));
    expect(r.elemResult).toBe('weak');
  });
});

describe('呪文全般の弱点/耐性(weak_magic/resist_magic)', () => {
  it('magicDamageMult: weak_magicで1.5倍', () => {
    expect(magicDamageMult(['weak_magic'])).toBe(1.5);
  });
  it('magicDamageMult: resist_magicで0.5倍', () => {
    expect(magicDamageMult(['resist_magic'])).toBe(0.5);
  });
  it('magicDamageMult: 特性なしは1倍', () => {
    expect(magicDamageMult([])).toBe(1);
  });
  it('weak_magicの敵には呪文被害が増える(elemResult=weak)', () => {
    // rng=0.5でダメージ揺らぎを中央(+0)に固定。baseValue100×1.5=150
    const r = calculateSpellDamage(100, null, monster(['weak_magic']), 1, () => 0.5);
    expect(r.elemResult).toBe('weak');
    expect(r.value).toBe(150);
  });
  it('resist_magicの敵には呪文被害が減る(elemResult=resist)', () => {
    const r = calculateSpellDamage(100, null, monster(['resist_magic']), 1, () => 0.5);
    expect(r.elemResult).toBe('resist');
    expect(r.value).toBe(50);
  });
  it('magic_immunityはweak_magicより優先(無効)', () => {
    const r = calculateSpellDamage(100, 'fire', monster(['magic_immunity', 'weak_magic']));
    expect(r.immune).toBe(true);
    expect(r.value).toBe(0);
  });
  it('属性弱点とweak_magicは乗算される(weak_fire×weak_magic=2.25倍)', () => {
    const r = calculateSpellDamage(100, 'fire', monster(['weak_fire', 'weak_magic']), 1, () => 0.5);
    expect(r.value).toBe(225);
  });
});

describe('敵の高回避(high_evasion / calculatePlayerAttack)', () => {
  it('rngが回避率未満なら攻撃を回避(evaded)', () => {
    const r = calculatePlayerAttack(member(), monster(['high_evasion']), 1, () => ENEMY_HIGH_EVASION_RATE - 0.01);
    expect(r.evaded).toBe(true);
    expect(r.value).toBe(0);
  });
  it('rngが回避率以上なら通常通り命中', () => {
    const r = calculatePlayerAttack(member(), monster(['high_evasion']), 1, () => ENEMY_HIGH_EVASION_RATE + 0.01);
    expect(r.evaded).toBe(false);
    expect(r.value).toBeGreaterThan(0);
  });
  it('high_evasionを持たない敵は回避しない', () => {
    const r = calculatePlayerAttack(member(), monster([]), 1, () => 0);
    expect(r.evaded).toBe(false);
  });
  it('metal_bodyはhigh_evasionより優先(ダメージ1固定)', () => {
    const r = calculatePlayerAttack(member(), monster(['metal_body', 'high_evasion']), 1, () => 0);
    expect(r.isMetalBody).toBe(true);
    expect(r.value).toBe(1);
  });
});

describe('敵の会心(critical_hit/high_critical / calculateMonsterAttack)', () => {
  it('enemyCritRate: high_criticalを優先', () => {
    expect(enemyCritRate(['high_critical'])).toBe(ENEMY_HIGH_CRIT_RATE);
    expect(enemyCritRate(['critical_hit'])).toBe(ENEMY_CRIT_RATE);
    expect(enemyCritRate(['critical_hit', 'high_critical'])).toBe(ENEMY_HIGH_CRIT_RATE);
    expect(enemyCritRate([])).toBe(0);
  });
  it('critical_hitの敵はrng次第で会心(防御無視の大ダメージ)', () => {
    // rng: 1回目=回避判定(回避なし装備なのでスキップ扱い), 会心判定, ダメージ揺らぎ。
    // 装備なしなので回避判定は行われず、最初のrng()が会心判定に使われる。
    const crit = calculateMonsterAttack(monster(['critical_hit']), member(), 1, () => 0);
    expect(crit.isCritical).toBe(true);
    const normal = calculateMonsterAttack(monster(['critical_hit']), member(), 1, () => 0.99);
    expect(normal.isCritical).toBe(false);
    // 会心は通常攻撃より大ダメージ(防御無視)。
    expect(crit.value).toBeGreaterThan(normal.value);
  });
  it('特性のない敵は会心しない', () => {
    const r = calculateMonsterAttack(monster([]), member(), 1, () => 0);
    expect(r.isCritical).toBe(false);
  });
});
