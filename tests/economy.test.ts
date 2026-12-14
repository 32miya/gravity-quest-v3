import { describe, it, expect } from 'vitest';
import { goldRewardMultiplier } from '../src/data/economy';
import type { GameFlags } from '../src/data/types';

// ゴールド経済バランスのリグレッション防止。
// 進行が進むほど倍率が上がり、装備更新ペースに収入が追従することを保証する。

describe('ゴールド報酬倍率(goldRewardMultiplier)', () => {
  it('序盤は1.5倍', () => {
    expect(goldRewardMultiplier({})).toBe(1.5);
  });

  it('洞窟クリアで1.8倍', () => {
    expect(goldRewardMultiplier({ flag_dungeon_cleared: true })).toBe(1.8);
  });

  it('船入手でも1.8倍(has_ship)', () => {
    expect(goldRewardMultiplier({ has_ship: true })).toBe(1.8);
  });

  it('塔クリアで2.0倍', () => {
    expect(goldRewardMultiplier({ flag_tower_cleared: true })).toBe(2.0);
  });

  it('魔王撃破で3.0倍', () => {
    expect(goldRewardMultiplier({ flag_2nd_maou_cleared: true })).toBe(3.0);
  });

  it('真エンディング後が最大(3.5倍)', () => {
    expect(goldRewardMultiplier({ last_boss_defeated: true })).toBe(3.5);
  });

  it('進行が進むほど倍率は単調増加する', () => {
    const intro = goldRewardMultiplier({});
    const dungeon = goldRewardMultiplier({ flag_dungeon_cleared: true });
    const tower = goldRewardMultiplier({ flag_tower_cleared: true });
    const forged = goldRewardMultiplier({ flag_weapon_forged: true });
    const mage = goldRewardMultiplier({ flag_mage_trial_cleared: true });
    const maou = goldRewardMultiplier({ flag_2nd_maou_cleared: true });
    const ending = goldRewardMultiplier({ last_boss_defeated: true });
    const seq = [intro, dungeon, tower, forged, mage, maou, ending];
    for (let i = 1; i < seq.length; i++) {
      expect(seq[i], `段階${i}は前段階より大きい`).toBeGreaterThan(seq[i - 1]);
    }
  });

  it('最も進んだフラグが優先される', () => {
    const flags: GameFlags = {
      flag_dungeon_cleared: true,
      flag_tower_cleared: true,
      last_boss_defeated: true,
    };
    expect(goldRewardMultiplier(flags)).toBe(3.5); // endingが優先
  });
});
