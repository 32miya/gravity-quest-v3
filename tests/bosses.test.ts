import { describe, it, expect } from 'vitest';
import { BOSSES } from '../src/data/bosses';

// 敵の特殊能力(trait)が全てBattleSceneのハンドラでカバーされていることを保証する。
// 新しいボスに未対応のtraitが付いたら、このテストが落ちて気づける。

// BattleScene.executeEnemyActionと属性計算(combat.ts)で処理される全trait。
const HANDLED_TRAITS = new Set([
  'boss', 'final_boss',
  // 行動回数・特殊行動
  'two_actions', 'three_actions', 'high_speed', 'hp_regen',
  'ultimate_attack', 'breath', 'magic_attack', 'dark_attack', 'status_attack',
  // 無効化・防御
  'magic_immunity', 'status_immunity', 'status_immune', 'metal_body', 'high_defense',
  // フレーバー
  'undead',
  // 属性(combat.getElementMultiplier/getIncomingDamageMult)
  'fire_element', 'ice_element', 'water_element', 'dark_element', 'light_element', 'thunder_element',
  'weak_fire', 'weak_ice', 'weak_water', 'weak_light', 'weak_dark', 'weak_thunder', 'weak_physical',
  'resist_fire', 'resist_ice', 'resist_water', 'resist_light', 'resist_dark', 'resist_physical', 'resist_thunder',
  'all_element_resist',
]);

describe('ボスのtrait網羅', () => {
  it('全ボスのtraitがハンドラでカバーされている', () => {
    const uncovered: Record<string, string[]> = {};
    for (const [id, boss] of Object.entries(BOSSES)) {
      for (const t of boss.traits ?? []) {
        if (!HANDLED_TRAITS.has(t)) {
          (uncovered[t] ??= []).push(id);
        }
      }
    }
    expect(uncovered, `未処理のtrait: ${JSON.stringify(uncovered)}`).toEqual({});
  });
});
