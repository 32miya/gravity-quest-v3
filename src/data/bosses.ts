import type { MonsterDef } from './types';

// 旧版のmasterData.monsters(ボス専用エントリ、実機起動して取得)をそのまま
// 移植した21体。ランダムエンカウントには一切登場せず、実マップ上の
// 該当NPCに話しかけたときにのみ戦闘になる(FieldScene.interact()参照)。
// 画像は以下の方針で用意した:
// - 17体: 旧版がローカルに保持していた実素材(背景透過済み)をそのまま移植
//   (public/assets/bosses/<id>.png)。
// - boss_dc_warden_left/right/upper_l/upper_r の4体: 旧版のコードを調べた
//   ところ、この4体だけは専用の画像参照が存在せず(検索してもヒットなし)、
//   元のゲーム自体で未整備の状態だと判明した。捏造した絵を用意する代わりに
//   BootScene側で汎用の「影の戦士」シルエットテクスチャを生成して代用する。
// - boss_maou/npc_hidden_boss: 旧版はこの2体をSVGで手続き的に描画する
//   専用関数(demonKing/dragonGod)を持つが、戦闘画像として実際に使われるのは
//   常にこのSVGフォールバック(externalImages['demonKing']等への実画像割当は
//   コード中に存在しないため)。SVGを移植する代わりに、劇中で同一人物/同種と
//   される既存の実素材を流用した: boss_maou(表示名「グラ王」)は
//   public/assets/monsters/king_gura.pngを、npc_hidden_boss(神竜)は
//   public/assets/monsters/ancient_dragon.pngを、そのままボス画像として使う。
// - boss_dragon_spirit(竜霊グラドス): 旧版はこの敵にも専用画像の割当がなく、
//   フィールド上ではpriest/oldMan画像に紫色のフィルターをかけて代用していた
//   (executeBattle実行時の戦闘画像も未割当)。同じく捏造を避け、劇中で
//   「竜」の姿として扱われる既存の実素材public/assets/monsters/red_dragon.png
//   をそのままボス画像として流用する。
export const BOSSES: Record<string, MonsterDef> = {
  "boss_ancient_guardian": { id: "boss_ancient_guardian", name: "古代の守護者", maxHp: 2500, atk: 240, def: 180, exp: 20000, gold: 11000, traits: ["boss", "high_defense", "status_immunity", "two_actions"] },
  "boss_archmage": { id: "boss_archmage", name: "魔法王アルカノス", maxHp: 2200, atk: 215, def: 130, exp: 32000, gold: 15000, traits: ["boss", "two_actions", "magic_immunity"] },
  "boss_chaos_dragon": { id: "boss_chaos_dragon", name: "混沌竜カオスドレイク", maxHp: 3000, atk: 250, def: 170, exp: 50000, gold: 25000, traits: ["boss", "two_actions", "status_immunity"] },
  "boss_crystal_golem": { id: "boss_crystal_golem", name: "水晶ゴーレム", maxHp: 2000, atk: 175, def: 180, exp: 17000, gold: 11000, traits: ["boss", "magic_immunity", "two_actions"] },
  "boss_dark_disciple": { id: "boss_dark_disciple", name: "魔将の使徒", maxHp: 1900, atk: 215, def: 155, exp: 17000, gold: 9500, traits: ["boss", "dark_element", "magic_attack", "two_actions", "weak_light"] },
  "boss_dark_general": { id: "boss_dark_general", name: "暗黒の魔将", maxHp: 1200, atk: 180, def: 120, exp: 8000, gold: 5000, traits: ["boss", "dark_element", "magic_attack", "two_actions", "weak_light"] },
  "boss_dc_warden_left": { id: "boss_dc_warden_left", name: "暗黒剣士カイン", maxHp: 1800, atk: 220, def: 155, exp: 9000, gold: 5500, traits: ["boss", "dark_element", "two_actions", "weak_light"] },
  "boss_dc_warden_right": { id: "boss_dc_warden_right", name: "妖術師リリス", maxHp: 1600, atk: 200, def: 140, exp: 9000, gold: 5500, traits: ["boss", "magic_attack", "two_actions", "weak_light"] },
  "boss_dc_warden_upper_l": { id: "boss_dc_warden_upper_l", name: "煉獄将サルガス", maxHp: 2000, atk: 240, def: 170, exp: 12000, gold: 7000, traits: ["boss", "fire_element", "two_actions", "weak_ice"] },
  "boss_dc_warden_upper_r": { id: "boss_dc_warden_upper_r", name: "死霊王ネクロル", maxHp: 1900, atk: 230, def: 160, exp: 12000, gold: 7000, traits: ["boss", "dark_element", "undead", "two_actions", "weak_light"] },
  "boss_demon_avatar": { id: "boss_demon_avatar", name: "魔王の化身", maxHp: 2600, atk: 235, def: 160, exp: 38000, gold: 18000, traits: ["boss", "dark_element", "status_immunity", "two_actions"] },
  "boss_desert_mummy": { id: "boss_desert_mummy", name: "砂漠のミイラ王", maxHp: 1300, atk: 175, def: 120, exp: 10000, gold: 6500, traits: ["boss", "undead", "status_attack", "weak_fire"] },
  "boss_dragon_spirit": { id: "boss_dragon_spirit", name: "竜霊グラドス", maxHp: 3500, atk: 180, def: 110, exp: 25000, gold: 5000, traits: ["boss", "fire_element", "status_immunity"] },
  "boss_dungeon": { id: "boss_dungeon", name: "元・王宮騎士の英霊", maxHp: 280, atk: 32, def: 16, exp: 500, gold: 300, traits: ["boss"] },
  "boss_dungeon_lord": { id: "boss_dungeon_lord", name: "迷宮の覇者", maxHp: 1700, atk: 195, def: 145, exp: 13000, gold: 7500, traits: ["boss", "all_element_resist", "two_actions"] },
  "boss_ice_dragon": { id: "boss_ice_dragon", name: "氷竜アイスフロスト", maxHp: 1600, atk: 190, def: 130, exp: 12000, gold: 6000, traits: ["boss", "ice_element", "breath", "two_actions"] },
  "boss_lava_titan": { id: "boss_lava_titan", name: "溶岩大魔神", maxHp: 2000, atk: 220, def: 150, exp: 16000, gold: 9000, traits: ["boss", "fire_element", "resist_fire", "two_actions"] },
  "boss_pirate_king": { id: "boss_pirate_king", name: "海賊王バルゴ", maxHp: 2800, atk: 150, def: 90, exp: 12000, gold: 8000, traits: ["boss", "water_element", "two_actions"] },
  "boss_sea_god_statue": { id: "boss_sea_god_statue", name: "海神像", maxHp: 1800, atk: 195, def: 140, exp: 16000, gold: 10000, traits: ["boss", "water_element", "status_immunity", "two_actions"] },
  "boss_shadow_knight": { id: "boss_shadow_knight", name: "影の騎士", maxHp: 1500, atk: 185, def: 135, exp: 12500, gold: 7000, traits: ["boss", "dark_attack", "high_speed", "weak_light"] },
  "boss_zarmo_lich": { id: "boss_zarmo_lich", name: "暗黒公リッチ", maxHp: 2600, atk: 235, def: 165, exp: 22000, gold: 12000, traits: ["boss", "undead", "magic_attack", "dark_attack", "two_actions", "weak_light"] },
  "npc_hidden_boss": { id: "npc_hidden_boss", name: "神竜", maxHp: 200, atk: 30, def: 15, exp: 500, gold: 300 },
  // 旧版のnpc_sub_2ndloop(「異世界の旅人」、偽王討伐編クリア後にsq_10経由で
  // 出現)が実際に使う固定ステータス(レベル非依存)。撃破報酬は「星砕きの剣」
  // (w_star_sword)。src/data/substories.tsのnarrateSecretTraveler()参照。
  "boss_secret_traveler": { id: "boss_secret_traveler", name: "異世界の旅人", maxHp: 3500, atk: 250, def: 120, exp: 50000, gold: 10000, traits: ["boss", "status_immunity"] },
  // 死の城4F「死城の魔王」。撃破後、玉座の下から20000Gを得る
  // (src/scenes/FieldScene.tsのnarrateDemonKing()参照)。
  "boss_death_castle_king": { id: "boss_death_castle_king", name: "死城の魔王", maxHp: 2600, atk: 245, def: 175, exp: 20000, gold: 12000, traits: ["boss", "dark_element", "undead", "two_actions", "status_immunity"] },
};

// 旧版はboss_maou/boss_skyのステータスをmasterData.monstersに未登録のまま、
// 遭遇時にパーティ先頭の生存メンバーのレベルから動的に算出していた
// (index.html該当箇所のコードとレベル・数値を突き合わせて確認済み)。
// このゲーム内では常に一定より強い、というボス演出を狙った設計と見られる。
export function resolveDynamicBoss(id: string, heroLevel: number): MonsterDef | null {
  if (id === 'boss_maou') {
    return {
      id,
      name: 'グラ王',
      maxHp: 1200 + heroLevel * 30,
      atk: 25 + heroLevel * 6,
      def: 18 + heroLevel * 4,
      exp: heroLevel * 250,
      gold: heroLevel * 120,
    };
  }
  if (id === 'boss_sky') {
    return {
      id,
      name: '天空の王',
      maxHp: 500 + heroLevel * 20,
      atk: 18 + heroLevel * 5,
      def: 12 + heroLevel * 3,
      exp: heroLevel * 150,
      gold: heroLevel * 70,
    };
  }
  // 偽王討伐編: boss_maou(第1形態)撃破直後に連続で発生する第2形態。
  // 旧版の数値(第1形態の約1.6倍)をそのまま移植(index.html 15178行付近)。
  if (id === 'boss_maou_final') {
    return {
      id,
      name: 'グラ王・最終形態',
      maxHp: 2000 + heroLevel * 45,
      atk: 30 + heroLevel * 8,
      def: 22 + heroLevel * 5,
      exp: heroLevel * 400,
      gold: heroLevel * 150,
      traits: ['boss', 'two_actions', 'status_immunity', 'dark_element'],
    };
  }
  // 偽王討伐編: 真の最終決戦。flag_2nd_maou_cleared成立後、城の王に再度
  // 話しかけると発生する(index.html 12367行付近)。
  if (id === 'boss_gura_final') {
    return {
      id,
      name: 'グラ王（最終形態）',
      maxHp: 1100 + heroLevel * 35,
      atk: 35 + heroLevel * 8,
      def: 25 + heroLevel * 5,
      exp: heroLevel * 400,
      gold: heroLevel * 200,
      traits: ['final_boss', 'status_immunity', 'three_actions', 'ultimate_attack'],
    };
  }
  return null;
}

export function isBossNpcId(id: string): boolean {
  return id in BOSSES || id === 'boss_maou' || id === 'boss_sky';
}

// 偽王討伐編のフェーズ2/3(boss_maou_final/boss_gura_final)は、フィールドの
// NPCと直接紐づく通常戦闘ではなく、前段の戦闘やイベント台詞から
// scene.start('Battle', {monsterId: ...})で直接遷移する(BattleScene.tsの
// onVictory()参照)。isBossNpcId()には含めない(interact()の汎用ボス分岐を
// 経由させないため)。

// 旧版の_GQ_FLAGS(ふっかつのじゅもんに符号化される27ビット固定フラグ一覧)から、
// 各ボス撃破時に実際に立てられるフラグ名をそのまま移植したもの。ほとんどは
// `boss_<x>` → `flag_<x>_cleared` の規則的な対応だが、一部は旧版の命名の
// 揺れ(upper_l→ul、sea_god_statue→sea_god等)をそのまま踏襲している。
export const BOSS_DEFEAT_FLAG: Record<string, string> = {
  boss_ancient_guardian: 'flag_ancient_guardian_cleared',
  boss_archmage: 'flag_archmage_cleared',
  boss_chaos_dragon: 'flag_chaos_dragon_cleared',
  boss_crystal_golem: 'flag_crystal_golem_cleared',
  boss_dark_disciple: 'flag_dark_disciple_cleared',
  boss_dark_general: 'flag_dark_general_cleared',
  boss_dc_warden_left: 'flag_dc_warden_left_cleared',
  boss_dc_warden_right: 'flag_dc_warden_right_cleared',
  boss_dc_warden_upper_l: 'flag_dc_warden_ul_cleared',
  boss_dc_warden_upper_r: 'flag_dc_warden_ur_cleared',
  boss_demon_avatar: 'flag_demon_avatar_cleared',
  boss_desert_mummy: 'flag_desert_mummy_cleared',
  boss_dragon_spirit: 'flag_dragon_spirit_cleared',
  boss_dungeon: 'flag_dungeon_cleared',
  boss_dungeon_lord: 'flag_dungeon_lord_cleared',
  boss_ice_dragon: 'flag_ice_dragon_cleared',
  boss_lava_titan: 'flag_lava_titan_cleared',
  boss_pirate_king: 'flag_pirate_king_cleared',
  boss_sea_god_statue: 'flag_sea_god_cleared',
  boss_shadow_knight: 'flag_shadow_knight_cleared',
  boss_zarmo_lich: 'flag_zarmo_lich_cleared',
  boss_death_castle_king: 'flag_dc_king_cleared',
  // 訂正: 実データ(index.html)を突き合わせたところ、flag_beaten_secret_boss は
  // npc_hidden_boss(神竜)ではなくboss_secret_traveler(異世界の旅人、
  // npc_sub_2ndloop経由)専用のフラグだった。npc_hidden_boss自体には旧版側に
  // 対応する実フラグが見当たらないため、v3限定の識別用フラグ名に差し替える。
  npc_hidden_boss: 'flag_hidden_dragon_defeated',
  boss_secret_traveler: 'flag_beaten_secret_boss',
  boss_sky: 'flag_tower_cleared',
  // boss_maou(偽王討伐編フェーズ1)は撃破直後にboss_maou_finalへ連続突入する
  // ため、ここではフラグを立てない(BattleScene.onVictory()で個別に処理)。
};
