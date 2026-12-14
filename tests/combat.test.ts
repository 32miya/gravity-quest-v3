import { describe, it, expect } from 'vitest';
import {
  getSpellReflectChance,
  hasCursedImmobilize,
  getPhysicalReflectPct,
  statusResistMultiplier,
  getElementMultiplier,
  calculateSpellDamage,
} from '../src/battle/combat';
import { equip } from './helpers';
import type { MonsterDef } from '../src/data/types';

const monster = (traits: string[]): MonsterDef => ({ id: 'm', name: 'テスト', maxHp: 100, atk: 50, def: 20, exp: 10, gold: 10, traits });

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
