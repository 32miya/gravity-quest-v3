import { describe, it, expect } from 'vitest';
import { changeClass, previewClassChange } from '../src/data/classChange';
import { unequipIncompatible } from '../src/battle/equip';
import { member, equip } from './helpers';

// a03=鉄のよろい(重装/勇者・戦士・パラディンのみ)、w03=銅のつるぎ(剣/魔法使い不可)、
// x01=星降る腕輪(アクセサリ/全職装備可)。

describe('転職時の装備外し(unequipIncompatible)', () => {
  it('新職業が使えない装備を外して所持品へ戻す(複製しない)', () => {
    // すでに魔法使いになった状態(changeClass後)を想定。
    const m = member({ job: '魔法使い', equipment: equip({ armor: 'a03', weapon: 'w03', accessory: 'x01' }), inventory: [] });
    const removed = unequipIncompatible(m);
    // 重装鎧と剣は外れ、アクセサリは残る。
    expect(m.equipment.armor).toBeNull();
    expect(m.equipment.weapon).toBeNull();
    expect(m.equipment.accessory).toBe('x01');
    // 外した2点だけが所持品に1個ずつ戻る(複製なし)。
    expect(m.inventory.sort()).toEqual(['a03', 'w03']);
    expect(removed.length).toBe(2);
  });

  it('全て装備可能なら何も外れない', () => {
    const m = member({ job: '戦士', equipment: equip({ armor: 'a03', weapon: 'w03' }), inventory: [] });
    const removed = unequipIncompatible(m);
    expect(removed).toEqual([]);
    expect(m.equipment.armor).toBe('a03');
    expect(m.equipment.weapon).toBe('w03');
    expect(m.inventory).toEqual([]);
  });
});

describe('転職プレビュー(previewClassChange)', () => {
  it('元のメンバーを変更しない(純粋)', () => {
    const m = member({ job: '戦士', level: 10, exp: 5000, equipment: equip({ armor: 'a03', weapon: 'w03' }), spells: [] });
    const snapshot = JSON.stringify(m);
    previewClassChange(m, '魔法使い');
    expect(JSON.stringify(m)).toBe(snapshot);
  });

  it('転職前後の職業とレベルを返す', () => {
    const m = member({ job: '戦士', level: 10, exp: 5000, spells: [] });
    const p = previewClassChange(m, '魔法使い');
    expect(p.before.job).toBe('戦士');
    expect(p.after.job).toBe('魔法使い');
    // exp1/3で新職業の必要経験値テーブルからレベルを再計算する(1以上の有効なレベル)。
    // 職業別倍率(魔法使いは早熟)により、必ずしも元より下がるとは限らない。
    expect(p.after.level).toBeGreaterThanOrEqual(1);
  });

  it('魔法使いへ転職すると呪文を新規に覚える(spellsGained)', () => {
    const m = member({ job: '戦士', level: 10, exp: 30000, spells: [] });
    const p = previewClassChange(m, '魔法使い');
    expect(p.spellsGained.length).toBeGreaterThan(0);
  });

  it('使えなくなる装備がunequippedに出る', () => {
    const m = member({ job: '戦士', level: 10, exp: 5000, equipment: equip({ armor: 'a03', weapon: 'w03', accessory: 'x01' }) });
    const p = previewClassChange(m, '魔法使い');
    expect(p.unequipped).toContain('鉄のよろい');
    expect(p.unequipped).toContain('銅のつるぎ（剣）');
    expect(p.unequipped).not.toContain('星降る腕輪');
  });

  it('プレビューのunequippedと実際の転職結果が一致する', () => {
    const m = member({ job: '戦士', level: 10, exp: 5000, equipment: equip({ armor: 'a03', weapon: 'w03', accessory: 'x01' }) });
    const p = previewClassChange(m, '魔法使い');
    changeClass(m, '魔法使い');
    const removed = unequipIncompatible(m);
    expect(removed.sort()).toEqual([...p.unequipped].sort());
  });
});
