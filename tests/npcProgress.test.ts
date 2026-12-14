import { describe, it, expect, beforeEach } from 'vitest';
import { GameState } from '../src/state/GameState';
import { currentPhase, getProgressDialogue, isProgressNpc } from '../src/data/npcProgressDialogue';

// NPCの会話がストーリー進行に応じて変化することを保証する。
// 評価で指摘された「NPCの会話に状態変化がない」問題のリグレッション防止。

describe('進行段階の判定(currentPhase)', () => {
  beforeEach(() => {
    GameState.instance.startNewGame(['あ', 'い', 'う', 'え']);
  });

  it('初期状態はintro', () => {
    expect(currentPhase()).toBe('intro');
  });

  it('船入手でship', () => {
    GameState.instance.flags.flag_dungeon_cleared = true;
    expect(currentPhase()).toBe('ship');
  });

  it('塔クリアでtower', () => {
    GameState.instance.flags.flag_tower_cleared = true;
    expect(currentPhase()).toBe('tower');
  });

  it('魔王撃破でmaou', () => {
    GameState.instance.flags.flag_2nd_maou_cleared = true;
    expect(currentPhase()).toBe('maou');
  });

  it('真エンディングでending(最優先)', () => {
    GameState.instance.flags.last_boss_defeated = true;
    GameState.instance.flags.flag_2nd_maou_cleared = true;
    expect(currentPhase()).toBe('ending');
  });
});

describe('進行対応NPCの会話変化(getProgressDialogue)', () => {
  beforeEach(() => {
    GameState.instance.startNewGame(['あ', 'い', 'う', 'え']);
  });

  it('街の老人は進行対応NPC', () => {
    expect(isProgressNpc('npc_gar_elder_01')).toBe(true);
  });

  it('対象外NPCはnullを返す(固定会話を使う)', () => {
    expect(getProgressDialogue('npc_market_herb')).toBeNull();
  });

  it('段階ごとに台詞が変わる', () => {
    const intro = getProgressDialogue('npc_gar_elder_01');
    GameState.instance.flags.flag_tower_cleared = true;
    const tower = getProgressDialogue('npc_gar_elder_01');
    GameState.instance.flags.last_boss_defeated = true;
    const ending = getProgressDialogue('npc_gar_elder_01');
    expect(intro).not.toEqual(tower);
    expect(tower).not.toEqual(ending);
    expect(intro![0]).toContain('洞窟');
    expect(ending![0]).toContain('光が 戻った');
  });

  it('全進行対応NPCが全段階の台詞を持つ', () => {
    const npcs = ['npc_gar_elder_01', 'npc_story_citizen', 'npc_town_bard', 'npc_town_child'];
    const phases = ['intro', 'ship', 'tower', 'maou', 'ending'] as const;
    const flagFor: Record<string, string | null> = {
      intro: null,
      ship: 'flag_dungeon_cleared',
      tower: 'flag_tower_cleared',
      maou: 'flag_2nd_maou_cleared',
      ending: 'last_boss_defeated',
    };
    for (const npc of npcs) {
      for (const phase of phases) {
        GameState.instance.startNewGame(['x']);
        const flag = flagFor[phase];
        if (flag) GameState.instance.flags[flag] = true;
        const lines = getProgressDialogue(npc);
        expect(lines, `${npc} @ ${phase}`).toBeTruthy();
        expect(lines!.length, `${npc} @ ${phase}`).toBeGreaterThan(0);
      }
    }
  });
});
