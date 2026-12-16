import { describe, it, expect } from 'vitest';
import { SPELLS } from '../src/data/spells';
import { calculatePlayerAttack } from '../src/battle/combat';
import { member } from './helpers';
import type { MonsterDef } from '../src/data/types';

const monster = (traits: string[] = []): MonsterDef => ({ id: 'm', name: 'まと', maxHp: 9999, atk: 1, def: 0, exp: 0, gold: 0, traits });

describe('呪文の説明と効果の整合性', () => {
  it('バイキルの説明は実際の倍率(1.5倍)と一致する', () => {
    // 効果はtmpAtkの符号判定による1.5倍(combat.ts)。説明文も1.5倍と明記されていること。
    expect(SPELLS.baikil.desc).toContain('1.5倍');
    // 誤解を招く「倍にする」(2倍の意)単独表現が残っていないこと。
    expect(SPELLS.baikil.desc).not.toContain('威力を一時的に倍にする');
  });

  it('バイキル(tmpAtk>0)の実ダメージは未バフのちょうど1.5倍', () => {
    // rng=0.49: 会心なし・ダメージ揺らぎ+0に固定して純粋な倍率を見る。
    const rng = () => 0.49;
    const base = member({ atk: 100 });
    const buffed = member({ atk: 100, tmpAtk: 1 });
    const d0 = calculatePlayerAttack(base, monster(), 1, rng).value;
    const d1 = calculatePlayerAttack(buffed, monster(), 1, rng).value;
    expect(d0).toBe(50); // floor(100/2)
    expect(d1).toBe(75); // floor(150/2) = 1.5倍
  });

  it('全呪文のtype/target/elementが定義されている(データ健全性)', () => {
    for (const [id, s] of Object.entries(SPELLS)) {
      expect(s.id, id).toBe(id);
      expect(['heal', 'attack', 'support', 'field'], id).toContain(s.type);
      expect(s.element, id).toBeTruthy();
      expect(typeof s.mp, id).toBe('number');
    }
  });
});
