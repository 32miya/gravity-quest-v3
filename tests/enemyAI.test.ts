import { describe, it, expect } from 'vitest';
import { decideEnemyAction, enemyActionCount } from '../src/battle/enemyAI';
import { equip } from './helpers';
import type { MonsterDef } from '../src/data/types';

const def = (traits: string[]): MonsterDef => ({ id: 'm', name: 'テスト', maxHp: 100, atk: 50, def: 20, exp: 10, gold: 10, traits });

describe('敵の行動回数(enemyActionCount)', () => {
  it('three_actionsで3回', () => {
    expect(enemyActionCount(def(['three_actions']))).toBe(3);
  });
  it('two_actionsで2回', () => {
    expect(enemyActionCount(def(['two_actions']))).toBe(2);
  });
  it('high_speedで2回', () => {
    expect(enemyActionCount(def(['high_speed']))).toBe(2);
  });
  it('特性なしで1回', () => {
    expect(enemyActionCount(def([]))).toBe(1);
  });
});

describe('敵の行動決定(decideEnemyAction)', () => {
  // rng=0(常に確率判定が成功する)で各特殊行動が選ばれることを確認。
  const always = () => 0;
  // rng=0.99(どの確率も外れる)で通常攻撃になることを確認。
  const never = () => 0.99;

  const base = { tmpBlind: 0, targetPoisoned: false, targetEquipment: equip() };

  it('幻惑中はblind_missが最優先', () => {
    expect(decideEnemyAction({ ...base, traits: ['ultimate_attack'], tmpBlind: 1, rng: always })).toBe('blind_miss');
  });

  it('ultimate_attackが優先される', () => {
    expect(decideEnemyAction({ ...base, traits: ['ultimate_attack', 'breath'], rng: always })).toBe('ultimate');
  });

  it('breathが選ばれる', () => {
    expect(decideEnemyAction({ ...base, traits: ['breath'], rng: always })).toBe('breath');
  });

  it('magic_attackが選ばれる', () => {
    expect(decideEnemyAction({ ...base, traits: ['magic_attack'], rng: always })).toBe('magic');
  });

  it('dark_attackが選ばれる', () => {
    expect(decideEnemyAction({ ...base, traits: ['dark_attack'], rng: always })).toBe('dark');
  });

  it('status_attackは対象が未毒なら選ばれる', () => {
    expect(decideEnemyAction({ ...base, traits: ['status_attack'], rng: always })).toBe('status');
  });

  it('status_attackでも対象が既に毒なら通常攻撃', () => {
    expect(decideEnemyAction({ ...base, traits: ['status_attack'], targetPoisoned: true, rng: always })).toBe('normal');
  });

  it('確率に全部外れると通常攻撃', () => {
    expect(decideEnemyAction({ ...base, traits: ['ultimate_attack', 'breath', 'magic_attack'], rng: never })).toBe('normal');
  });

  it('特性なしは常に通常攻撃', () => {
    expect(decideEnemyAction({ ...base, traits: [], rng: always })).toBe('normal');
  });
});
