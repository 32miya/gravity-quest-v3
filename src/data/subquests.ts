import type { MonsterDef } from './types';

// 旧版のcheckAction()内、特定NPCとの会話から発生する戦闘イベント
// (大富豪カリバンの救出/大魔導士ラムダスの試練/魔族の兵士)を移植したもの。
// これらはNPCのid自体とは別の実際の戦闘モンスターidを使う点が
// ボス(src/data/bosses.ts)と異なるため、専用のテーブルで対応付けている。
// 15本ある旧版のサブストーリー(sq_01〜sq_15)のうち、実際に戦闘を伴う
// 代表的な2本(大富豪カリバン救出/大魔導士ラムダスの試練)を移植した。
// 段階的な進行フラグ(getSQ/advanceSQ)による全15本の完全な移植は
// 今回のスコープ外の今後の課題。
export const SUBQUEST_MONSTERS: Record<string, MonsterDef> = {
  boss_desert_killer: { id: 'boss_desert_killer', name: 'デザートキラー', maxHp: 350, atk: 40, def: 15, exp: 800, gold: 500 },
  boss_trial_phantom: { id: 'boss_trial_phantom', name: '試練の幻影', maxHp: 450, atk: 55, def: 20, exp: 1500, gold: 1000 },
};

export interface SubquestBattle {
  monsterId: string;
  onVictoryFlag?: string;
  rewardItemId?: string; // 勝利後、所持数に余裕のあるメンバーへ渡すアイテム
  rewardSpellName?: string; // 勝利後、対象の職業のメンバーが習得する呪文(名前で解決)
  rewardSpellJob?: string;
}

export const SUBQUEST_BATTLES: Record<string, SubquestBattle> = {
  // 大富豪カリバン救出(旧版のnpc_sub_richman): 撃破で「星降る腕輪」を入手。
  npc_sub_richman: {
    monsterId: 'boss_desert_killer',
    onVictoryFlag: 'flag_saved_richman',
    rewardItemId: 'acc_star_bracelet',
  },
  // 大魔導士ラムダスの試練(旧版のnpc_sub_mage): 撃破で魔法使い/賢者が
  // 究極魔法『アルテマ』を習得する。
  npc_sub_mage: {
    monsterId: 'boss_trial_phantom',
    onVictoryFlag: 'flag_mage_trial_cleared',
    rewardSpellName: 'アルテマ',
    rewardSpellJob: '魔法使い',
  },
  // 魔族の兵士(旧版のnpc_guard_demon): 実際にはmasterDataの本物の
  // death_knight(デスナイト)のステータスをそのまま使う関門的な雑魚戦闘。
  npc_guard_demon: {
    monsterId: 'death_knight',
  },
  // 死の城4F「死城の魔王」(旧版のnpc_demon_king): 実際の戦闘モンスターidは
  // boss_death_castle_king。撃破報酬の20000Gはsrc/data/substories.tsの
  // handleBossVictorySQ()側で付与する。
  npc_demon_king: {
    monsterId: 'boss_death_castle_king',
    onVictoryFlag: 'flag_dc_king_cleared',
  },
};

export function isSubquestBattleNpc(id: string): boolean {
  return id in SUBQUEST_BATTLES;
}
