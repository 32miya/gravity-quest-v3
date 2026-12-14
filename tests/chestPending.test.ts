import { describe, it, expect, beforeEach } from 'vitest';
import { GameState } from '../src/state/GameState';

// 宝箱の再抽選防止(第5次指示書 項目1)のリグレッション防止テスト。
// 一度確定した報酬は、所持品が満杯で持ち帰れなくても再抽選されないことを保証する。

describe('宝箱の報酬確定(再抽選防止)', () => {
  beforeEach(() => {
    GameState.instance.startNewGame(['あ', 'い', 'う', 'え']);
  });

  it('初回はrollで抽選し、2回目以降は同じ報酬を返す', () => {
    const gs = GameState.instance;
    let rollCount = 0;
    const roll = () => {
      rollCount++;
      return { itemId: 'i01' };
    };
    const first = gs.resolvePendingChestReward('map_x:1,1', roll);
    const second = gs.resolvePendingChestReward('map_x:1,1', roll);
    const third = gs.resolvePendingChestReward('map_x:1,1', roll);
    expect(first).toEqual({ itemId: 'i01' });
    expect(second).toEqual(first);
    expect(third).toEqual(first);
    expect(rollCount, 'rollは最初の1回だけ呼ばれる').toBe(1);
  });

  it('別の宝箱keyはそれぞれ独立して抽選される', () => {
    const gs = GameState.instance;
    const a = gs.resolvePendingChestReward('map_x:1,1', () => ({ itemId: 'i01' }));
    const b = gs.resolvePendingChestReward('map_x:2,2', () => ({ gold: 500 }));
    expect(a).toEqual({ itemId: 'i01' });
    expect(b).toEqual({ gold: 500 });
  });

  it('clearすると次回は再抽選される(受け取り完了後の挙動)', () => {
    const gs = GameState.instance;
    gs.resolvePendingChestReward('map_x:1,1', () => ({ itemId: 'i01' }));
    gs.clearPendingChestReward('map_x:1,1');
    let rolled = false;
    gs.resolvePendingChestReward('map_x:1,1', () => {
      rolled = true;
      return { itemId: 'i02' };
    });
    expect(rolled, 'clear後は再度rollされる').toBe(true);
  });

  it('確定済み報酬がセーブ/ロードで保たれる', () => {
    const gs = GameState.instance;
    gs.resolvePendingChestReward('map_x:1,1', () => ({ itemId: 'w35' }));
    const snap = gs.serialize();
    gs.startNewGame(['x']);
    // 新規ゲームでは確定記録がクリアされている
    let rolledAfterNew = false;
    gs.resolvePendingChestReward('map_x:1,1', () => {
      rolledAfterNew = true;
      return { itemId: 'i01' };
    });
    expect(rolledAfterNew).toBe(true);
    // ロードすると確定記録が復元される
    gs.deserialize(snap);
    let rolledAfterLoad = false;
    const restored = gs.resolvePendingChestReward('map_x:1,1', () => {
      rolledAfterLoad = true;
      return { itemId: 'i99' };
    });
    expect(rolledAfterLoad, 'ロード後は再抽選されない').toBe(false);
    expect(restored).toEqual({ itemId: 'w35' });
  });

  it('startNewGameで確定記録がリセットされる', () => {
    const gs = GameState.instance;
    gs.resolvePendingChestReward('map_x:1,1', () => ({ itemId: 'i01' }));
    gs.startNewGame(['x']);
    let rolled = false;
    gs.resolvePendingChestReward('map_x:1,1', () => {
      rolled = true;
      return { itemId: 'i02' };
    });
    expect(rolled).toBe(true);
  });
});
