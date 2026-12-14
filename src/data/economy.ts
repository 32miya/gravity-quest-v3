import type { GameFlags } from './types';

// ゴールド経済のバランス調整。
// 評価で指摘された「モンスターのgoldが低く、次の装備更新までの戦闘数が多すぎる」
// 問題への対応。旧版からの移植データ(monsters.tsのgold値)は一次資料として
// 不変のまま保ち、戦闘勝利時に進行段階に応じたゴールド倍率を掛けることで、
// 「次の町で1〜2個の装備を更新できる」程度の収支に近づける。
//
// 設計: 装備価格は進行とともに大きく跳ね上がる(序盤1500G→中盤4200G→終盤15000G)
// のに対し、モンスターのgoldは比較的なだらかにしか増えない。そこで後半ほど
// 倍率を上げ、装備更新ペースに追従させる。

// 進行フラグから戦闘報酬ゴールドの倍率を返す。
// 想定: 主力メンバー1〜2人分の装備を次の町ごとに更新できる収支。
// (複数体同時出現・換金アイテムのドロップ・宝箱の固定ゴールドも別途あるため、
//  これ単独で全員分を賄う必要はない。)
export function goldRewardMultiplier(flags: GameFlags): number {
  // 真エンディング後(自由行動): 最上級装備が高額なため大きめ。
  if (flags.last_boss_defeated) return 3.5;
  // 魔王撃破〜偽王編: 20000G級の装備が並ぶ。
  if (flags.flag_2nd_maou_cleared) return 3.0;
  // 魔導士の試練クリア: 12000G級。
  if (flags.flag_mage_trial_cleared) return 2.6;
  // 武器鍛造後: 7000G級。
  if (flags.flag_weapon_forged) return 2.2;
  // 塔クリア後: 4000G級。
  if (flags.flag_tower_cleared) return 2.0;
  // 洞窟クリア・船入手後: 1500G級。
  if (flags.flag_dungeon_cleared || flags.has_ship) return 1.8;
  // 序盤: 最初の装備更新に手が届くよう底上げ。
  return 1.5;
}
