import { describe, it, expect } from 'vitest';
import { decideEnemyAction, enemyActionCount, enemyActionsAreAttackOnly, enemyTriesToEscape, ENEMY_ESCAPE_RATE } from '../src/battle/enemyAI';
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
  it('double_attackで2回', () => {
    expect(enemyActionCount(def(['double_attack']))).toBe(2);
  });
  it('multiple_attacksは2〜4回(rngで可変)', () => {
    expect(enemyActionCount(def(['multiple_attacks']), () => 0)).toBe(2); // 2 + floor(0*3)
    expect(enemyActionCount(def(['multiple_attacks']), () => 0.5)).toBe(3); // 2 + floor(1.5)
    expect(enemyActionCount(def(['multiple_attacks']), () => 0.99)).toBe(4); // 2 + floor(2.97)
  });
  it('特性なしで1回', () => {
    expect(enemyActionCount(def([]))).toBe(1);
  });
});

describe('敵の逃走(high_escape_rate / enemyTriesToEscape)', () => {
  it('high_escape_rateを持ち、rngが逃走率未満なら逃げる', () => {
    expect(enemyTriesToEscape(def(['high_escape_rate']), () => ENEMY_ESCAPE_RATE - 0.01)).toBe(true);
  });
  it('high_escape_rateでもrngが逃走率以上なら逃げない', () => {
    expect(enemyTriesToEscape(def(['high_escape_rate']), () => ENEMY_ESCAPE_RATE + 0.01)).toBe(false);
  });
  it('high_escape_rateを持たない敵は逃げない', () => {
    expect(enemyTriesToEscape(def(['metal_body']), () => 0)).toBe(false);
  });
});

describe('行動が通常攻撃限定か(enemyActionsAreAttackOnly)', () => {
  it('double_attackは通常攻撃限定(特殊行動を選ばない)', () => {
    expect(enemyActionsAreAttackOnly(def(['double_attack']))).toBe(true);
  });
  it('multiple_attacksも通常攻撃限定', () => {
    expect(enemyActionsAreAttackOnly(def(['multiple_attacks']))).toBe(true);
  });
  it('two_actionsは特殊行動を選びうる(限定ではない)', () => {
    expect(enemyActionsAreAttackOnly(def(['two_actions']))).toBe(false);
  });
  it('three_actionsも特殊行動を選びうる', () => {
    expect(enemyActionsAreAttackOnly(def(['three_actions']))).toBe(false);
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

  it('別名fire_breathもbreath扱いになる', () => {
    expect(decideEnemyAction({ ...base, traits: ['fire_breath'], rng: always })).toBe('breath');
  });

  it('別名dark_magicもdark扱いになる', () => {
    expect(decideEnemyAction({ ...base, traits: ['dark_magic'], rng: always })).toBe('dark');
  });

  it('mega_flareはmegaflareとして最優先級で選ばれる', () => {
    expect(decideEnemyAction({ ...base, traits: ['mega_flare', 'ultimate_attack'], rng: always })).toBe('megaflare');
  });

  it('tsunami_attackが選ばれる', () => {
    expect(decideEnemyAction({ ...base, traits: ['tsunami_attack'], rng: always })).toBe('tsunami');
  });

  it('earthquakeが選ばれる', () => {
    expect(decideEnemyAction({ ...base, traits: ['earthquake'], rng: always })).toBe('earthquake');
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
