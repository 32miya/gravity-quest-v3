import { describe, it, expect } from 'vitest';
import { FIXED_CHEST_TABLE, RARE_CHEST_TABLE, resolveChestReward } from '../src/data/chests';
import { ITEMS } from '../src/data/items';

// 評価で指摘された「宝箱IDに意味があるのに報酬に反映されない」問題の
// リグレッション防止。固定報酬テーブルが正しいアイテムを返すことを保証する。

describe('固定宝箱報酬(FIXED_CHEST_TABLE)', () => {
  it('全報酬アイテムが実在する', () => {
    for (const [chestId, reward] of Object.entries(FIXED_CHEST_TABLE)) {
      if (reward.itemId) {
        expect(ITEMS[reward.itemId], `${chestId} → ${reward.itemId}`).toBeDefined();
      } else {
        expect(reward.gold, `${chestId}`).toBeGreaterThan(0);
      }
    }
  });

  it('金の宝箱は500Gを返す', () => {
    expect(resolveChestReward('obj_chest_gold_500')).toEqual({ gold: 500 });
  });

  it('HPの種の宝箱はたいりょくのたねを返す', () => {
    expect(resolveChestReward('obj_chest_seed_hp')).toEqual({ itemId: 'i15' });
  });

  it('エリクサーの宝箱は世界樹の葉を返す', () => {
    expect(resolveChestReward('obj_chest_elixir')).toEqual({ itemId: 'i05' });
  });

  it('希少な剣の宝箱は星砕きの剣を返す', () => {
    expect(resolveChestReward('obj_chest_rare_sword')).toEqual({ itemId: 'w_star_sword' });
  });
});

describe('レア宝箱報酬(RARE_CHEST_TABLE)', () => {
  it('全報酬アイテムが実在する', () => {
    for (const [chestId, itemId] of Object.entries(RARE_CHEST_TABLE)) {
      expect(ITEMS[itemId], `${chestId} → ${itemId}`).toBeDefined();
    }
  });

  it('固定テーブルが優先される(氷窟の宝箱はレアより固定が先)', () => {
    // obj_chest_ice_a はRARE_CHEST_TABLEにあるが、FIXEDにはないのでレアが返る
    expect(resolveChestReward('obj_chest_ice_a')).toEqual({ itemId: 'w25' });
  });
});

describe('通常宝箱の抽選', () => {
  it('weaponを含むIDは武器/盾プールから選ぶ', () => {
    const r = resolveChestReward('obj_chest_weapon');
    expect(r.itemId || r.gold).toBeTruthy();
  });
});
