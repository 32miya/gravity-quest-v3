import type { MonsterDef } from './types';

// 旧版のmasterData.monstersに相当。将来的には既存index.htmlの
// MONSTER_DATABASEをスクリプトで抽出しこのファイルへ機械変換する想定。
export const MONSTERS: Record<string, MonsterDef> = {
  slime: { id: 'slime', name: 'スライム', maxHp: 12, atk: 6, def: 4, exp: 3, gold: 2 },
};
