import { describe, it, expect, beforeEach } from 'vitest';
import { GameState } from '../src/state/GameState';
import { encodeSave, tryApplyPassword } from '../src/save/password';

// 評価で指摘された「セーブデータが不完全(撃破NPC/向き/歩数が保存されない)」
// 問題のリグレッション防止。serialize/deserializeの往復で全状態が保たれることを保証する。

describe('セーブ/ロード(GameState serialize/deserialize)', () => {
  beforeEach(() => {
    GameState.instance.startNewGame(['あ', 'い', 'う', 'え']);
  });

  it('基本状態が往復で保たれる', () => {
    const gs = GameState.instance;
    gs.gold = 12345;
    gs.exp = 999;
    const snap = gs.serialize();
    gs.startNewGame(['x']);
    expect(gs.deserialize(snap)).toBe(true);
    expect(gs.gold).toBe(12345);
    expect(gs.exp).toBe(999);
  });

  it('撃破済みNPCが往復で保たれる', () => {
    const gs = GameState.instance;
    gs.markNpcDefeated('map_castle_01:12,14');
    gs.markNpcDefeated('map_dungeon_1f:5,5');
    const snap = gs.serialize();
    gs.startNewGame(['x']);
    expect(gs.isNpcDefeated('map_castle_01:12,14')).toBe(false); // リセット済み
    gs.deserialize(snap);
    expect(gs.isNpcDefeated('map_castle_01:12,14')).toBe(true);
    expect(gs.isNpcDefeated('map_dungeon_1f:5,5')).toBe(true);
  });

  it('向き・直前位置・エンカウント歩数が往復で保たれる', () => {
    const gs = GameState.instance;
    gs.posDir = 1;
    gs.toheroSteps = 7;
    gs.encounterUpSteps = 3;
    gs.lastFieldPos = { mapId: 'map_field_2_2', x: 22, y: 22 };
    const snap = gs.serialize();
    gs.startNewGame(['x']);
    gs.deserialize(snap);
    expect(gs.posDir).toBe(1);
    expect(gs.toheroSteps).toBe(7);
    expect(gs.encounterUpSteps).toBe(3);
    expect(gs.lastFieldPos).toEqual({ mapId: 'map_field_2_2', x: 22, y: 22 });
  });

  it('フラグが往復で保たれる', () => {
    const gs = GameState.instance;
    gs.flags.flag_2nd_maou_cleared = true;
    const snap = gs.serialize();
    gs.startNewGame(['x']);
    gs.deserialize(snap);
    expect(gs.flags.flag_2nd_maou_cleared).toBe(true);
  });

  it('v1形式(旧データ)も後方互換で読める', () => {
    const gs = GameState.instance;
    const v1 = {
      v: 1 as const,
      party: [{ ...gs.party[0] }],
      gold: 999,
      exp: 0,
      flags: {},
      currentMapId: 'map_town_01',
      posX: 5,
      posY: 5,
    };
    expect(gs.deserialize(v1)).toBe(true);
    expect(gs.gold).toBe(999);
    // v1に無いフィールドは既定値になる
    expect(gs.posDir).toBe(2);
  });

  it('空のパーティは拒否される', () => {
    const gs = GameState.instance;
    const bad = { ...gs.serialize(), party: [] };
    expect(gs.deserialize(bad)).toBe(false);
  });
});

describe('ふっかつのじゅもん(password Base64)', () => {
  beforeEach(() => {
    GameState.instance.startNewGame(['あ', 'い', 'う', 'え']);
  });

  it('encode→applyでゴールドが復元される', () => {
    const gs = GameState.instance;
    gs.gold = 7777;
    const code = encodeSave();
    gs.startNewGame(['x']);
    expect(tryApplyPassword(code)).toBe(true);
    expect(gs.gold).toBe(7777);
  });

  it('不正なパスワードはfalseを返す', () => {
    expect(tryApplyPassword('!!!invalid!!!')).toBe(false);
  });
});
