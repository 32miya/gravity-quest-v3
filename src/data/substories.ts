import { ITEMS } from './items';
import { GameState } from '../state/GameState';
import { MapRegistry } from './MapRegistry';
import type { PartyMember } from './types';

export interface SubstoryDef {
  id: string;
  title: string;
  steps: Record<number, string>;
  doneText: string;
  reward: string | null;
  reward2?: string;
  rewardMember?: number;
}

// 旧版のSUBSTORIES配列(index.html内、15本のサブストーリー進行データ)を
// タイトル・各段階の説明文・完了時テキストまでそのまま移植したもの。
// getSQ(state.getSQ)の値がこのsteps内のキーに対応する。
export const SUBSTORIES: SubstoryDef[] = [
  {
    id: 'sq_01',
    title: '高天原の剣訓',
    steps: { 1: '天空の塔の守護者が試練の剣について語った', 2: '天空の王を打ち倒した' },
    doneText: '天空のつるぎを手に入れた',
    reward: 'w06',
    rewardMember: 0,
  },
  {
    id: 'sq_02',
    title: '王より民を継ぐ剣',
    steps: {
      1: '引退した冒険者ゴルが王者の剣の伝承を語った',
      2: '砂漠の商人カリバンを救出した',
      3: '試練の洞窟の守護霊を倒した',
    },
    doneText: '王者のつるぎを受け継いだ',
    reward: 'w28',
    rewardMember: 0,
  },
  {
    id: 'sq_03',
    title: '潮騒の遺言',
    steps: { 1: '海賊王バルゴを倒し、秘密の遺言を聞いた', 2: '海賊の部下から古い海図を手に入れた' },
    doneText: '海竜の鎧を手に入れた',
    reward: 'a_sea_armor',
  },
  {
    id: 'sq_04',
    title: '竜脈グラドス・五行の浄化',
    steps: {
      1: '竜霊グラドスと話し、浄化の方法を知った',
      2: '赤竜の鱗を入手（1/3）',
      3: '蒼竜の鱗を入手（2/3）',
      4: '金竜の鱗を入手（3/3）',
    },
    doneText: 'グラドスを浄化し、英雄のヤリを授かった',
    reward: 'w_spear_11',
    rewardMember: 1,
  },
  {
    id: 'sq_05',
    title: 'カガネが唄う星屑',
    steps: {
      1: '鍛冶師ガルドが隕石の欠片を求めていると知った',
      2: 'はぐれグラちゃんを倒しいんせきのかけらを入手した',
    },
    doneText: 'メタルキングの鎧が完成した',
    reward: 'a26',
    rewardMember: 1,
  },
  {
    id: 'sq_06',
    title: '五行を継ぐ星のカケラ',
    steps: {
      1: '宮廷賢者バルダックから星の伝承を聞いた',
      2: '北の洞窟でほしのカケラを発見（1/3）',
      3: '西の森でほしのカケラを発見（2/3）',
      4: '南の祠でほしのカケラを発見（3/3）',
    },
    doneText: '三つのカケラが合わさり、星砕きの剣と星降る腕輪を入手した',
    reward: 'w_star_sword',
    reward2: 'acc_star_bracelet',
  },
  {
    id: 'sq_07',
    title: '澱みを宿す魔斧',
    steps: {
      1: '野の賢者ガンダから廃屋の話を聞いた',
      2: '廃屋で魔人の斧を発見した',
      3: 'ダーマの神殿で呪い解除を依頼した',
      4: '呪いの源・暗黒の魔将を倒した',
    },
    doneText: '魔人の斧の呪いが解け、真の力が目覚めた',
    reward: 'w27',
  },
  {
    id: 'sq_08',
    title: '五行を綴りし賢者の遺文',
    steps: {
      1: '賢者の祠で大賢者アークの存在を知った',
      2: '第1の断章を発見（1/4）',
      3: '第2の断章を発見（2/4）',
      4: '第3の断章を発見（3/4）',
      5: '第4の断章を発見（4/4）',
    },
    doneText: '遺訓が集まり、隠れ里エデンへの道が開いた',
    reward: null,
  },
  {
    id: 'sq_09',
    title: '隠れ里エデン・和解の誓い',
    steps: {
      1: '隠れ里エデンに到達し、長老ガルドスと話した',
      2: '反乱軍の隊長の依頼を受けた',
      3: '王の孤独の証拠「封印の書状」を入手した',
      4: '真実を証明する「和解の証」を見つけた',
    },
    doneText: 'ボルド王が十年間抱えてきた孤独と澱みの正体が判明した。いよいよ浄化の時だ',
    reward: 'a05',
    rewardMember: 0,
  },
  {
    id: 'sq_10',
    title: '境界を越えた旅人',
    steps: {
      1: '謎の旅人の噂が各地に広まっている',
      2: '旅人の目撃情報を集めた（2/3）',
      3: '旅人の目撃情報を全て集めた（3/3）',
    },
    doneText: '異世界の旅人を撃破した',
    reward: 'w_2nd_03',
  },
  {
    id: 'sq_11',
    title: 'ザーモの氷墓・鎮魂',
    steps: {
      1: 'ロザリーヒルの住人から古城ザーモの話を聞いた',
      2: '古城の地下で封印の鍵を発見した',
      3: '暗黒公リッチを撃破した',
      4: 'ザーモ王の霊を解放した',
    },
    doneText: 'ザーモの呪縛が解かれ、王の霊は永遠の眠りについた',
    reward: 'acc_zarmo_crown',
    rewardMember: 0,
  },
  {
    id: 'sq_12',
    title: 'エストリアが託す信頼',
    steps: {
      1: 'エストリア王から覇者の称号への挑戦を求められた',
      2: '東の地下迷宮を制した（1/2）',
      3: '魔法使いの塔を制した（2/2）',
      4: 'エストリア王に勝利を報告した',
    },
    doneText: 'エストリアの覇者の称号を得た！王国の全権を任された',
    reward: 'w_estoria_blade',
    rewardMember: 0,
  },
  {
    id: 'sq_13',
    title: 'デセルタの渇きを癒す封印',
    steps: {
      1: 'デセルタ王から砂漠の封印の話を聞いた',
      2: '砂漠の遺跡でミイラ王を倒した',
      3: '預言者から封印の印を授かった',
      4: '砂漠の封印を完成させた',
    },
    doneText: '砂漠の封印が完成し、大砂漠嵐は消え去った',
    reward: 'a_deserta_robe',
    rewardMember: 2,
  },
  {
    id: 'sq_14',
    title: 'エストリアとカガネの停戦',
    steps: {
      1: '宮廷賢者から和解の手紙を託された',
      2: '鍛冶頭ドルバに手紙を届けた',
      3: 'カガネの鋼片を受け取り、宮廷賢者に届けた',
    },
    doneText: '木の国と金の国の間に、小さな信頼の橋が架かった',
    reward: 'w_silver_tree',
    rewardMember: 1,
  },
  {
    id: 'sq_15',
    title: 'デセルタとノルドの雪解け',
    steps: {
      1: '砂漠の預言者から和解の証を託された',
      2: '港の船長に和解の証を届けた',
      3: '北の氷晶を受け取り、砂漠の預言者に届けた',
    },
    doneText: '最も遠く恐れ合っていた火の国と水の国に、雪解けの兆しが訪れた',
    reward: 'w_ice_flame',
    rewardMember: 1,
  },
];

export function getSubstory(id: string): SubstoryDef | undefined {
  return SUBSTORIES.find((s) => s.id === id);
}

// 旧版のcheckSQ10Unlock(): sq_01〜09のうち6本以上完了でsq_10を自動開始する。
export function checkSQ10Unlock(): void {
  const state = GameState.instance;
  if (state.getSQ('sq_10') > 0) return;
  const doneCount = SUBSTORIES.slice(0, 9).filter((s) => state.isSQDone(s.id)).length;
  if (doneCount >= 6) state.startSQ('sq_10');
}

// sq_10「境界を越えた旅人」の目撃情報カウント。
// 各地で旅人の噂を知る3人のNPCと会話すると目撃情報が集まり、3つ揃うと
// 異世界の旅人と戦えるようになる(旧版では目撃談カウントが未実装だったため
// 2026-12-14に新規実装)。
// 噂を語るNPC → その人物の目撃フラグ名。
const SQ10_WITNESS_NPCS: Record<string, string> = {
  npc_nord_merchant: 'sq10_witness_nord',     // ノルドの旅商人(エニシアの謎を語る)
  npc_frost_shaman: 'sq10_witness_frost',     // 氷の巫女(王の嘘が暴かれる予言)
  npc_story_hermit: 'sq10_witness_hermit',    // 野の賢者(ラムダスの消息)
};

export function isSQ10WitnessNpc(id: string): boolean {
  return id in SQ10_WITNESS_NPCS;
}

// 目撃NPCと会話したときに呼ぶ。初めて会話したNPCなら目撃情報を1つ加算し、
// 進行段階に応じた台帳メッセージを返す(既に会話済み/sq_10未開始なら空配列)。
export function recordSQ10Witness(id: string): string[] {
  const state = GameState.instance;
  const flagName = SQ10_WITNESS_NPCS[id];
  if (!flagName) return [];
  // sq_10が未開始、または既にボス戦解禁済み(3)なら何もしない。
  if (state.getSQ('sq_10') < 1 || state.getSQ('sq_10') >= 3 || state.isSQDone('sq_10')) return [];
  if (state.flags[flagName]) return []; // このNPCとは会話済み
  state.flags[flagName] = true;
  const count = Object.values(SQ10_WITNESS_NPCS).filter((f) => state.flags[f]).length;
  if (count >= 3) {
    state.setSQ('sq_10', 3);
    return [
      '（旅人の 目撃情報を 全て 集めた（3/3）\nこれで 異世界の 旅人が 現れる 場所が 分かった！\nふしぎな台帳に 記録された）',
    ];
  }
  if (count === 2) state.setSQ('sq_10', 2);
  return [`（旅人の 目撃情報を 集めた（${count}/3）\nまだ 手がかりが 足りない……\nふしぎな台帳に 記録された）`];
}

function giveItem(itemId: string | null | undefined, memberIdx?: number): string | null {
  if (!itemId) return null;
  const party = GameState.instance.party;
  const preferred = memberIdx !== undefined ? party[memberIdx] : undefined;
  const target = preferred && preferred.inventory.length < 8 ? preferred : party.find((m) => m.inventory.length < 8);
  if (!target) return null;
  target.inventory.push(itemId);
  const name = ITEMS[itemId]?.name ?? itemId;
  return `${target.name}は ${name}を 手に入れた！`;
}

// 旧版のgrantSQReward()を移植したもの。SQを99(完了)にし、報酬アイテムを付与する。
// 表示用メッセージの配列を返す(呼び出し側でshowPlainMessage等に渡す想定)。
export function grantSQReward(sqId: string): string[] {
  const def = getSubstory(sqId);
  if (!def) return [];
  const state = GameState.instance;
  state.setSQ(sqId, 99);
  const messages: string[] = [];
  const add = (msg: string | null) => {
    if (msg) messages.push(msg);
  };

  add(giveItem(def.reward, def.rewardMember));
  if (def.reward2) add(giveItem(def.reward2));

  // 旧版のswitch(sq)内、各サブクエスト固有のボーナスアイテムをそのまま移植。
  if (sqId === 'sq_01') {
    add(giveItem('h05'));
  } else if (sqId === 'sq_03') {
    add(giveItem('s08'));
  } else if (sqId === 'sq_04') {
    add(giveItem('a08'));
  } else if (sqId === 'sq_06') {
    add(giveItem('s09'));
    state.gold += 5000;
    messages.push('ゴールドが 5000 増えた！');
  } else if (sqId === 'sq_08') {
    // 大賢者アークの魔杖は魔法使い/賢者職へ優先付与(旧版と同じ)。
    const party = state.party;
    const mage = party.find((m) => m.job === '魔法使い' || m.job === '賢者') ?? party[0];
    if (mage.inventory.length < 8) {
      mage.inventory.push('w_arc_staff');
      messages.push(`${mage.name}は 大賢者アークの魔杖を 手に入れた！`);
    }
    const other = party.find((m) => m !== mage && m.inventory.length < 8) ?? mage;
    if (other.inventory.length < 8) {
      other.inventory.push('acc_arc_grimoire');
      messages.push(`${other.name}は アークの魔道書を 手に入れた！`);
    }
    state.gold += 12000;
    messages.push('ゴールドが 12000 増えた！');
  } else if (sqId === 'sq_11') {
    add(giveItem('a25'));
  } else if (sqId === 'sq_12') {
    add(giveItem('a19'));
  } else if (sqId === 'sq_13') {
    add(giveItem('h04'));
  }

  return messages;
}

// 旧版のcheckAction()内、特定ボスの撃破に直結していたサブクエスト進行呼び出しを
// 移植したもの。NPC対話を介する開始/中間段階は下記handleStoryNpcTalk()で
// 別途扱う(実在するNPCの実対話テキストが確認できたものだけを移植している)。
function giveScale(itemId: string, flavorText: string, toStep: number, messages: string[]): void {
  const state = GameState.instance;
  if (state.getSQ('sq_04') < 1 || state.isSQDone('sq_04')) return;
  if (state.party.some((m) => m.inventory.includes(itemId))) return;
  const target = state.party.find((m) => m.inventory.length < 8) ?? state.party[0];
  if (target.inventory.length >= 8) return;
  target.inventory.push(itemId);
  state.advanceSQ('sq_04', toStep);
  messages.push(flavorText);
}

export function handleBossVictorySQ(monsterId: string): string[] {
  const state = GameState.instance;
  const messages: string[] = [];

  if (monsterId === 'boss_sky') {
    if (!state.isSQDone('sq_01')) {
      state.advanceSQ('sq_01', 2);
      messages.push(...grantSQReward('sq_01'));
    }
    giveScale('dragon_scale_blue', '天空の頂に 蒼く 輝く 鱗が 残されていた……\n蒼竜の鱗 を てにいれた！', 3, messages);
  } else if (monsterId === 'boss_desert_killer') {
    // 大富豪カリバン救出(既存のSUBQUEST_BATTLES.npc_sub_richman)はsq_02の第2段階に相当する。
    state.advanceSQ('sq_02', 2);
  } else if (monsterId === 'boss_dungeon') {
    // 洞窟制覇で船を得る(旧版は港町の船乗りとの会話を介するが、実質この討伐が
    // 唯一のゲートのためv3ではここで直接has_shipを立てる)。
    state.flags.has_ship = true;
    if (!state.isSQDone('sq_02')) {
      state.advanceSQ('sq_02', 3);
      messages.push(...grantSQReward('sq_02'));
    }
    giveScale('dragon_scale_red', '洞窟の 深部に 赤く 輝く 鱗が 残されていた……\n赤竜の鱗 を てにいれた！', 2, messages);
  } else if (monsterId === 'boss_maou_final') {
    giveScale('dragon_scale_gold', '澱みの 化身の 残力が\n金色の 鱗に 変わった……\n金竜の鱗 を てにいれた！', 4, messages);
  } else if (monsterId === 'boss_pirate_king') {
    state.startSQ('sq_03');
  } else if (monsterId === 'boss_zarmo_lich') {
    state.advanceSQ('sq_11', 3);
  } else if (monsterId === 'boss_dungeon_lord' || monsterId === 'boss_ice_dragon') {
    state.advanceSQ('sq_12', 2);
  } else if (monsterId === 'boss_archmage') {
    state.advanceSQ('sq_12', 3);
  } else if (monsterId === 'boss_desert_mummy') {
    state.advanceSQ('sq_13', 2);
  } else if (monsterId === 'boss_dark_general') {
    // sq_01/sq_02と同様、二重報酬防止のためisSQDoneでガードする
    // (flag_dark_general_clearedで再戦自体も不可だが防御的に)。
    if (!state.isSQDone('sq_07')) {
      state.advanceSQ('sq_07', 4);
      messages.push(...grantSQReward('sq_07'));
    }
  } else if (monsterId === 'boss_secret_traveler') {
    // 異世界の旅人撃破(index.html 13161〜13166行付近)。「星砕きの剣」は
    // sq_06の報酬と同名だが、旧版でも別経路で同じアイテムを直接付与している。
    messages.push('【異世界の旅人】\n……見事じゃ。\nこれほどの 強さ、わしも 久しぶりに 感じた。\nこれを 受け取れ——\n「アルテマソード」。\n次元をも 切り裂く 究極の 剣じゃ。');
    const target = state.party.find((m) => m.inventory.length < 8) ?? state.party[0];
    if (target.inventory.length < 8) target.inventory.push('w_star_sword');
    else target.inventory[0] = 'w_star_sword';
    messages.push('『星砕きの剣』を てにいれた！');
    messages.push('【異世界の旅人】\n……一つだけ 言おう。\n王を 救っても 終わりでは ない。\n本当の 旅は そこから 始まる。\n「出来レース」の 後を\n自分の 足で 歩き続けるのが\n本当の 英雄じゃ。');
    if (!state.isSQDone('sq_10')) messages.push(...grantSQReward('sq_10'));
  } else if (monsterId === 'boss_death_castle_king') {
    // 死城の魔王撃破(index.html 13950〜13954行付近): 玉座の下から20000G。
    state.gold += 20000;
    messages.push('積み上げられた 金貨の 山が\n静かに 崩れ落ちていく……');
    messages.push('玉座の 下から 20000G を てにいれた！\n（死の城に 平穏が 戻った……）');
  }
  checkSQ10Unlock();
  return messages;
}

// 旧版のcheckAction()内、物語進行に関わるNPCとの会話をきっかけにした
// サブクエスト開始/中間段階/完了を移植したもの。NPCの実際の台詞
// (「（ふしぎな台帳に 記録された）」の一文まで含め本物の抽出データ、
// src/data/npcDialogue.ts参照)が確認できたものだけを対象にしている。
// 中間の手渡しイベント(旧版では専用の台詞が表示される箇所)は、その台詞の
// 実データが手元にないため、代わりに実データであるSUBSTORIES側の進行
// テキスト(steps/doneText)をそのまま使って進行を示す。
export function handleStoryNpcTalk(npcId: string): string[] | null {
  const state = GameState.instance;

  // sq_10「境界を越えた旅人」の目撃情報NPC。噂を語るNPCと会話すると
  // 目撃情報が加算される(通常の会話台詞は別途表示済み、ここでは台帳記録のみ返す)。
  if (isSQ10WitnessNpc(npcId)) {
    const witness = recordSQ10Witness(npcId);
    if (witness.length > 0) return witness;
  }

  switch (npcId) {
    case 'npc_sky_guard':
      state.startSQ('sq_01');
      return null;

    case 'npc_story_veteran':
      state.startSQ('sq_02');
      return null;

    case 'npc_pirate_sailor':
      if (state.getSQ('sq_03') >= 1 && !state.isSQDone('sq_03')) {
        state.advanceSQ('sq_03', 2);
        return grantSQReward('sq_03');
      }
      return null;

    case 'npc_field_monk':
      state.startSQ('sq_08');
      return null;

    case 'npc_zarmo_king_spirit':
      if (state.getSQ('sq_11') === 0) {
        state.startSQ('sq_11');
        return null;
      }
      if (state.getSQ('sq_11') === 3) return grantSQReward('sq_11');
      return null;

    case 'npc_estoria_king':
      if (state.getSQ('sq_12') === 0) {
        state.startSQ('sq_12');
        return null;
      }
      if (state.getSQ('sq_12') === 3) return grantSQReward('sq_12');
      return null;

    case 'npc_deserta_king':
      if (state.getSQ('sq_13') === 0) {
        state.startSQ('sq_13');
        return null;
      }
      if (state.getSQ('sq_13') === 3) return grantSQReward('sq_13');
      return null;

    case 'npc_deserta_oracle':
      if (state.getSQ('sq_13') === 2) state.advanceSQ('sq_13', 3);
      return null;

    case 'npc_estoria_sage':
      if (state.getSQ('sq_14') === 0) {
        state.startSQ('sq_14');
        return null;
      }
      if (state.getSQ('sq_14') === 2) return grantSQReward('sq_14');
      return null;

    case 'npc_kagane_smith':
      if (state.getSQ('sq_14') === 1) state.advanceSQ('sq_14', 2);
      return null;

    case 'npc_deserta_soldier':
      if (state.getSQ('sq_15') === 0) {
        state.startSQ('sq_15');
        return null;
      }
      if (state.getSQ('sq_15') === 2) return grantSQReward('sq_15');
      return null;

    case 'npc_nord_captain':
      if (state.getSQ('sq_15') === 1) state.advanceSQ('sq_15', 2);
      return null;

    default:
      return null;
  }
}

// ── 条件によって全く異なる実台詞を返すNPC ──────────────────────────
// 旧版のcheckAction()を読むと、これらのNPCは同じidでもフラグの状態次第で
// 全く異なる会話を表示する(単発の固定テキストではない)。v3側の
// src/data/npcDialogue.tsには抽出時点の1状態分のテキストしか入っていないため
// (別状態の本文と食い違う恐れがある)、ここでは旧版のソースから実際の
// 各分岐の本文をそのまま移植し、FieldScene側で静的な会話表示を
// バイパスして直接この関数の返り値を出す。

// 旧版のnpc_dragon_spirit分岐(checkAction())を移植。
export function narrateDragonSpirit(): string[] {
  const state = GameState.instance;
  if (!state.flags.has_ship) {
    return ['……（何かが この場所を 護っている……\n船なしで ここへ 来られるはずがない……）'];
  }
  if (state.flags.flag_dragon_spirit_cleared) {
    return ['【竜霊グラドス】\n……よく 戻ってきたな 末裔よ。\n世界の 行方を 見守っておる……。'];
  }
  if (state.getSQ('sq_04') === 0) {
    state.startSQ('sq_04');
    return [
      '【竜霊グラドス】\n……来たか。\n我は エニシア初代王家の\n守護竜 グラドスじゃ。',
      '【竜霊グラドス】\n今は 試練の 時では ない。\n我は 魔王の 呪縛に 囚われ\n正気を 失いかけておる……。',
      '【竜霊グラドス】\n呪いを 解くには\n三種の 竜鱗が 必要じゃ。\n赤・蒼・金の 竜が 住む 地を\n探し 出してくれ……。\n（ふしぎな台帳に 記録された）',
    ];
  }
  if (state.isSQDone('sq_04')) {
    return ['【竜霊グラドス】\n……よく 戻ってきたな 末裔よ。\n世界の 行方を 見守っておる……。'];
  }
  const party = state.party;
  const hasRed = party.some((m) => m.inventory.includes('dragon_scale_red'));
  const hasBlue = party.some((m) => m.inventory.includes('dragon_scale_blue'));
  const hasGold = party.some((m) => m.inventory.includes('dragon_scale_gold'));
  if (!(hasRed && hasBlue && hasGold)) {
    const have = [
      hasRed ? '赤竜の鱗 ✓' : '赤竜の鱗 ？',
      hasBlue ? '蒼竜の鱗 ✓' : '蒼竜の鱗 ？',
      hasGold ? '金竜の鱗 ✓' : '金竜の鱗 ？',
    ].join('\n');
    return [
      '【竜霊グラドス】\n……まだ 三枚の 竜鱗が 揃っていない。\n洞窟・天空・魔王城の 各地に\n眠る 鱗を 持ってきてくれ……。',
      `現在の 収集状況：\n${have}`,
    ];
  }
  // 三種の鱗が全て揃った → グラドスの呪縛を浄化し、サブクエスト完了。
  // 英雄のヤリ(w_spear_11)を授かる。鱗は浄化に使われて消費される。
  const messages = [
    '【竜霊グラドス】\n……全ての 鱗が 揃った……！\nこれで……呪縛を 断ち切れる……！',
    '三種の 竜鱗が まばゆい 光を 放ち\nグラドスを 包み込んだ……！\n澱みが 払われ、正気を 取り戻していく……！',
    '【竜霊グラドス】\n……礼を 言うぞ 末裔よ。\nこの 槍を 受け取るがよい——\n初代王家に 伝わる 英雄の ヤリじゃ。',
  ];
  // 浄化に使った鱗を消費する。
  for (const scaleId of ['dragon_scale_red', 'dragon_scale_blue', 'dragon_scale_gold']) {
    for (const m of state.party) {
      const idx = m.inventory.indexOf(scaleId);
      if (idx >= 0) m.inventory.splice(idx, 1);
    }
  }
  state.flags.flag_dragon_spirit_cleared = true;
  messages.push(...grantSQReward('sq_04'));
  return messages;
}

// 旧版のnpc_story_hermit分岐を移植。flag_king_met/flag_dharma_north_visited/
// flag_weapon_forgedはv3に存在しない(転職システム等が未実装のため)ので、
// それらのifは省略し、v3で実際に追える4フラグ(mage_trial/tower/dungeon/それ以外)
// だけで分岐させている。
export function narrateStoryHermit(): string[] {
  const f = GameState.instance.flags;
  if (f.flag_mage_trial_cleared) {
    return ['【野の賢者 ガンダ】\nお主たちの 眼が 変わった。\n究極魔法まで 手に入れたか。\n魔王城は もうすぐ そこじゃ……ご武運を。'];
  }
  if (f.flag_tower_cleared) {
    const state = GameState.instance;
    const messages = [
      '【野の賢者 ガンダ】\n天空の 守護者を 倒したか！\n光の 紋章が 輝いておる。',
      '【野の賢者 ガンダ】\n次は 西の 大森林の 奥じゃ。\n伝説の 鍛冶屋に 会い\n最強の 剣を 打ってもらうのじゃ。\nほしのカケラが 集まれば 星砕きの剣が 生まれる……',
    ];
    if (state.getSQ('sq_07') === 0) {
      state.startSQ('sq_07');
      messages.push(
        '【野の賢者 ガンダ】\nあと……北東の廃屋に\n不吉な 気配が ある。\n呪われた 斧が 眠っていると いう話じゃ。\nダーマの 神殿なら 呪いを 解けるかもしれぬ……\n（ふしぎな台帳に 記録された）'
      );
    }
    return messages;
  }
  if (f.flag_dungeon_cleared) {
    return [
      '【野の賢者 ガンダ】\n洞窟を 制覇したとは！\n船が 手に入ったのじゃな。',
      '【野の賢者 ガンダ】\n船で 東の 海を 渡れ。\n天空の 塔が 待っておる。\n頂の 守護者を 倒せれば\nその 力が お前たちに 宿るだろう。',
    ];
  }
  return [
    '【野の賢者 ガンダ】\n……魔王を 滅ぼしたいのなら\n天空の 力が 必要じゃ。',
    '【野の賢者 ガンダ】\nまずは 南西の 試練の 洞窟を 制覇し\n船を 手に入れるのじゃ。\n船があれば 東の 天空の 塔の島へ 渡れる。',
    '【野の賢者 ガンダ】\n焦るでない……\n十分に 力を 蓄えてから 挑むのじゃぞ。',
  ];
}

// 旧版のnpc_story_advisor分岐を移植。flag_king_met/flag_dharma_north_visited/
// flag_weapon_forgedはv3に存在しないため、それらのifは省略している
// (旅の案内役という趣旨は保ったまま、v3で実際に追えるフラグだけで分岐)。
export function narrateStoryAdvisor(): string[] {
  const f = GameState.instance.flags;
  if (f.flag_mage_trial_cleared) {
    return [
      '【宮廷賢者バルダック】\n究極の魔法まで 手に入れたか。\n右回りの 旅も いよいよ 終盤じゃ。\n南東の 魔王城のみ。\n……どうか 生きて 凱旋してくれ！',
    ];
  }
  if (f.flag_tower_cleared && f.flag_pirate_king_cleared) {
    const state = GameState.instance;
    const messages = [
      '【宮廷賢者バルダック】\n天空の 力を 手に入れたか！\n次は 東の 極果ての 島の\n大魔導士 ラムダスを 訪ねるのじゃ。\n究極の 魔法が 魔王城の 闇を 打ち破る！',
    ];
    if (state.getSQ('sq_05') === 0) {
      state.startSQ('sq_05');
      messages.push(
        '【宮廷賢者バルダック】\nそうじゃ……鍛冶屋が\n「隕石のかけら」で 究極の鎧を 打てると\n言っておったではないか。\nはぐれメタル系の 魔物が 持っておるという……\n（ふしぎな台帳に 記録された）'
      );
    }
    return messages;
  }
  if (f.flag_pirate_king_cleared) {
    return [
      '【宮廷賢者バルダック】\n海賊王を 倒したか！\n海図を 持って 北東の 海を 渡るのじゃ。\n天空の 塔の 守護者を 倒し\n光の 力を 受け 継ぐのじゃ！',
    ];
  }
  if (f.flag_dungeon_cleared) {
    const state = GameState.instance;
    const messages = [
      '【宮廷賢者バルダック】\n次は 船で 南西の 海を 渡るのじゃ。\nガルド村の 伝説の 鍛冶屋が 独立した 島に おる。\n最強の 剣を 鍛えてもらえ！',
    ];
    if (state.getSQ('sq_06') === 0) {
      state.startSQ('sq_06');
      messages.push(
        '【宮廷賢者バルダック】\nそうじゃ……古い 星の 伝承書に こう あった：\n「三つの カケラが 揃う時\n星砕きの 剣と 腕輪が 現れる」と。\nカケラは 各地の ダンジョンに 隠れておるらしい……\n（ふしぎな台帳に 記録された）'
      );
    }
    return messages;
  }
  return [
    '【宮廷賢者バルダック】\nまずは 城の 南西の 海岸を 目指すのじゃ。\nミーラ村で 休んでから\n『試練の洞窟』に 挑むのじゃ。\n洞窟を 制覇すれば 船が 手に入るぞ！',
  ];
}

// 旧版のnpc_dharma_monk_l/r分岐(sq_07関連部分)を移植。
export function narrateDharmaMonk(npcId: 'npc_dharma_monk_l' | 'npc_dharma_monk_r'): string[] {
  const state = GameState.instance;
  if (state.getSQ('sq_07') === 2 && !state.isSQDone('sq_07')) {
    state.advanceSQ('sq_07', 3);
    return [
      '【修道士】\nおお……その 斧から\n恐ろしい 呪いの 気配が！\n神父様に ご相談 いたしましょう！',
      '【神父】\nこれは……暗黒の 魔将の 呪術！\n呪いを 完全に 解くには\nその 源を 絶やすしか ありません。\n廃屋へ 戻り 魔将を 倒してきてください！\n（ふしぎな台帳に 記録された）',
    ];
  }
  if (state.getSQ('sq_07') === 3 && !state.isSQDone('sq_07')) {
    return ['【修道士】\n廃屋の 暗黒の 魔将を 倒してください。\n呪いの 源を 絶てば 斧は 解放されます。'];
  }
  const base =
    npcId === 'npc_dharma_monk_l'
      ? '【修道士】\nダーマ神殿へ ようこそ。\n奥にいる 神父様に お話しください。\nきっと 新たなる 道が ひらけるでしょう。'
      : '【修道士】\nここは 転職の 聖地。\n心に 強い 意志を 持つ 勇者のみが\nその 力を 試せると いいます。\n神父様に お会いしてみてください。';
  const messages = [base];
  if (!state.flags.flag_tower_cleared) {
    messages.push(
      '【修道士】\nあの 魔王の 城……\nただの 力では 入れぬ。\n天空の 塔の 頂きで\n天空の 力を 授かった 者のみが\n闇の 結界を 破れると 伝わっておるぞ。'
    );
  }
  return messages;
}

// 旧版のboss_dark_general分岐(checkAction())を移植。sq_07が3段階目に達するまでは
// 戦闘に入れず、専用の待機テキストを表示する。
export function narrateDarkGeneralGate(): { canFight: boolean; messages: string[] } {
  const state = GameState.instance;
  if (state.flags.flag_dark_general_cleared) {
    return { canFight: false, messages: ['（……この 廃屋には もう 何も ない。\n呪いの 源は 既に 消え去った……）'] };
  }
  if (state.getSQ('sq_07') < 3) {
    return {
      canFight: false,
      messages: ['（……漆黒の 気配が 満ちている。\n何か 邪悪な 存在が 奥に 潜んでいる……！\nまだ 立ち向かえる 状態では ない……）'],
    };
  }
  return {
    canFight: true,
    messages: ['暗い 光が あふれ出し……！\n人影が 現れた！', '【暗黒の魔将】\nくくく……人間ごときが\nこの 廃屋に 踏み込んできたか。\n斧の 呪いを 解こうと……\nそうは させぬ！！'],
  };
}

// 旧版のnpc_sub_smith(伝説の鍛冶屋)分岐を移植したもの(index.html 12531行付近)。
// sq_05(いんせきのかけら→メタルキングの鎧)とsq_06/flag_weapon_forged
// (ほしのカケラ→星砕きの剣)の両方に関わる、条件分岐の多いNPC。
function narrateSubSmith(): string[] {
  const state = GameState.instance;

  // いんせきのかけらを持っていればメタルキングの鎧を打つ(sq_05進行中のみ)。
  let fragOwner: PartyMember | undefined;
  for (const m of state.party) {
    if (m.inventory.includes('meteorite_fragment')) {
      fragOwner = m;
      break;
    }
  }
  if (fragOwner && state.getSQ('sq_05') >= 1 && !state.isSQDone('sq_05')) {
    fragOwner.inventory.splice(fragOwner.inventory.indexOf('meteorite_fragment'), 1);
    const target = state.party.find((m) => m.inventory.length < 8 && m.hp > 0) ?? state.party.find((m) => m.inventory.length < 8) ?? state.party[0];
    if (target.inventory.length < 8) target.inventory.push('a26');
    const messages = [
      '【伝説の鍛冶屋】\nなんじゃ これは……！\nいんせきのかけら！！\nこれほどの 素材は 長年 夢に みておったわ！\nこれで 究極の 鎧を 打てるぞ……！',
      'カン！ コン！ カン！\nカーン！！……',
      'メタルキングの鎧 を てにいれた！\n（ふしぎな台帳が 更新された）',
    ];
    messages.push(...grantSQReward('sq_05'));
    return messages;
  }

  if (state.flags.flag_weapon_forged) {
    const messages = [
      state.flags.flag_2nd_maou_cleared
        ? '【伝説の鍛冶屋】\nその 剣なら 偽の王の 闇の 衣を 剥げる……！\n必ずや 世界に 真の 光を 取り戻してくれ！'
        : '【伝説の鍛冶屋】\nよくきたな！\nお前の 武器は すでに 最高だ！',
    ];
    if (state.isSQDone('sq_05')) messages.push('【伝説の鍛冶屋】\nメタルキングの 鎧は\nうまく 役立てて おるかの？');
    return messages;
  }

  let fragIdx = -1;
  const starFragOwner = state.party.find((m) => (fragIdx = m.inventory.indexOf('i_star_frag')) !== -1);
  if (starFragOwner) {
    starFragOwner.inventory.splice(fragIdx, 1);
    state.flags.flag_weapon_forged = true;
    const messages = [
      '【伝説の鍛冶屋】\nおお！ それは 『ほしのカケラ』！！\nよし、約束通り お前の武器を\n最強に 鍛え直してやろう！',
      'カン！ コン！ カン！……',
    ];
    // sq_06を完了させ、星砕きの剣+星降る腕輪(grantSQReward)を付与する。
    // 以前はflag_weapon_forgedを立てて剣を手渡すだけでsq_06が未完了のまま
    // 報酬の星降る腕輪ももらえなかった(2026-12-14修正)。
    if (!state.isSQDone('sq_06')) {
      messages.push(...grantSQReward('sq_06'));
    } else {
      const target = state.party.find((m) => m.inventory.length < 8) ?? state.party[0];
      if (target.inventory.length < 8) target.inventory.push('w_star_sword');
      messages.push('最強の武器『星砕きの剣』を\nてにいれた！');
    }
    return messages;
  }

  const messages = [
    state.flags.flag_2nd_maou_cleared
      ? '【伝説の鍛冶屋】\nわしは 伝説の鍛冶屋だ。\n北の山岳地帯に おちている\n『ほしのカケラ』を 持ってきてくれ。\nあの 偽の王が 張っている 闇の 結界を\n剥ぎ取れる 唯一の 剣を 打ってみせよう……！'
      : '【伝説の鍛冶屋】\nわしは 伝説の鍛冶屋だ。\n北の山岳地帯に おちている\n『ほしのカケラ』が あれば\nお前の武器を 鍛え直してやれるのだがな……',
  ];
  if (state.getSQ('sq_05') === 1 && !state.isSQDone('sq_05')) {
    messages.push('【伝説の鍛冶屋】\nそうじゃ……もうひとつ 夢がある。\nはぐれメタル系の まものが 持つ\nいんせきのかけら を 手に入れられれば\n究極の 鎧を 打てるのじゃが……');
  }
  return messages;
}

const DYNAMIC_STORY_NPC_IDS = new Set([
  'npc_dragon_spirit',
  'npc_story_hermit',
  'npc_story_advisor',
  'npc_dharma_monk_l',
  'npc_dharma_monk_r',
  'npc_sub_smith',
  'npc_death_warden_barrier',
  'npc_eden_elder',
  'npc_eden_rebel',
  'npc_eden_poet',
  'npc_eden_child',
  'npc_eden_refugee',
  'npc_eden_inn',
]);

export function isDynamicStoryNpc(id: string): boolean {
  return DYNAMIC_STORY_NPC_IDS.has(id);
}

export function narrateDynamicStoryNpc(id: string): string[] {
  // sq_10の目撃情報NPC(野の賢者ガンダ)。通常の台詞に続けて目撃記録を付加する。
  const witness = isSQ10WitnessNpc(id) ? recordSQ10Witness(id) : [];
  if (id === 'npc_dragon_spirit') return narrateDragonSpirit();
  if (id === 'npc_story_hermit') return [...narrateStoryHermit(), ...witness];
  if (id === 'npc_story_advisor') return narrateStoryAdvisor();
  if (id === 'npc_dharma_monk_l' || id === 'npc_dharma_monk_r') return narrateDharmaMonk(id);
  if (id === 'npc_sub_smith') return narrateSubSmith();
  if (id === 'npc_death_warden_barrier') return narrateDeathWardenBarrier();
  if (id === 'npc_eden_elder') return narrateEdenElder();
  if (id === 'npc_eden_rebel') return narrateEdenRebel();
  if (id === 'npc_eden_poet') return narrateEdenPoet();
  if (id === 'npc_eden_child') return narrateEdenChild();
  if (id === 'npc_eden_refugee') return narrateEdenRefugee();
  if (id === 'npc_eden_inn') return narrateEdenInn();
  return [];
}

// 死の城3F「四つの魂の間」の結界(index.html 13902〜13905行付近)。
// 解かれた封印の数(=倒した守護者の数)をその場で数えて表示する。
function narrateDeathWardenBarrier(): string[] {
  const state = GameState.instance;
  const count = [
    state.flags.flag_dc_warden_left_cleared,
    state.flags.flag_dc_warden_right_cleared,
    state.flags.flag_dc_warden_ul_cleared,
    state.flags.flag_dc_warden_ur_cleared,
  ].filter(Boolean).length;
  return [
    `【四つの魂の結界】\nウウゥゥ……この 先には 進ませぬ……\n四人の 守護者、皆な 消え去るまでは……\n（解かれた 封印: ${count}/4）\n暗黒剣士カイン・妖術師リリス・\n煉獄将サルガス・死霊王ネクロルを\n全員 打ち倒せ！！`,
  ];
}

// obj_chest_zarmo_key(sq_11の封印の鍵)/obj_tome_arc_1〜4(sq_08の断章)は
// 通常の宝箱抽選(src/data/chests.ts)ではなく、開けると直接サブクエストが
// 進行する特殊な宝箱。旧版のcheckAction()内、これらのchest_id別分岐を移植。
const TOME_CHEST_STEPS: Record<string, number> = {
  obj_tome_arc_1: 2,
  obj_tome_arc_2: 3,
  obj_tome_arc_3: 4,
  obj_tome_arc_4: 5,
};

export function isStoryChestNpc(id: string): boolean {
  return id === 'obj_chest_zarmo_key' || id === 'obj_chest_haiya_axe' || id in TOME_CHEST_STEPS;
}

export interface StoryChestResult {
  messages: string[];
  // NPCとしての消滅(FieldScene側のmarkNpcDefeated)を行ってよいか。
  // obj_chest_haiya_axeはsq_07を開始する前に触れても「今は関係ない」で
  // 終わり、後で(sq_07開始後)再訪して初めて実際に開封できるため、
  // その場合はfalseを返して宝箱を消さないようにする。
  consumed: boolean;
}

export function handleStoryChest(chestId: string): StoryChestResult {
  const state = GameState.instance;
  if (chestId === 'obj_chest_zarmo_key') {
    if (state.getSQ('sq_11') >= 1 && state.getSQ('sq_11') < 2) state.advanceSQ('sq_11', 2);
    const def = getSubstory('sq_11');
    return { messages: [`たからばこを あけた！\n${def?.steps[2] ?? '封印の鍵を てにいれた！'}`], consumed: true };
  }
  if (chestId === 'obj_chest_haiya_axe') {
    // 旧版のcheckAction()内、obj_chest_haiya_axe分岐を移植。sq_07を開始済み
    // (野の賢者ガンダとの会話後)でなければ「今は関係ないか……」で終わる。
    if (state.flags.chest_haiya_axe) return { messages: ['（宝箱は からっぽだ……）'], consumed: true };
    if (state.getSQ('sq_07') < 1) return { messages: ['（古びた 宝箱が ある。\n今は 関係ない か……）'], consumed: false };
    state.flags.chest_haiya_axe = true;
    state.advanceSQ('sq_07', 2);
    return {
      messages: [
        '（宝箱を 開けると……\n漆黒に 輝く 斧が 眠っていた！\nすさまじい 呪いの 気配が 漂っている……！）',
        '（ふしぎな台帳に 記録された）\nダーマの 神殿で 呪いを 解いてもらおう。',
      ],
      consumed: true,
    };
  }
  const step = TOME_CHEST_STEPS[chestId];
  if (step) {
    if (state.getSQ('sq_08') === 0) state.startSQ('sq_08');
    const alreadyDone = state.isSQDone('sq_08');
    if (!alreadyDone) state.advanceSQ('sq_08', step);
    const def = getSubstory('sq_08');
    const messages = [`古びた断章を 発見した！\n${def?.steps[step] ?? ''}`];
    if (step === 5 && !alreadyDone) messages.push(...grantSQReward('sq_08'));
    return { messages, consumed: true };
  }
  return { messages: [], consumed: true };
}

// ═══════════════════ 偽王討伐編(真エンディング) ═══════════════════
// 旧版のindex.html 12356〜13227行/15095〜15219行付近を移植したもの。
// 城の王NPC(npc_king)の分岐は状態(flag_king_met/進行度/flag_2nd_maou_cleared/
// last_boss_defeated/flag_king_ending_told)によって完全に別内容になるため、
// 静的な会話データを介さずここで直接分岐する(npc_dragon_spirit等と同じ方針)。

export interface KingInteractionResult {
  messages: string[];
  // trueの場合、FieldScene側はメッセージ表示後にscene.start('Battle',
  // {monsterId:'boss_gura_final'})で真の最終決戦へ突入させる。
  startFinalBattle?: boolean;
}

export function narrateKing(): KingInteractionResult {
  const state = GameState.instance;
  const heroName = state.party[0]?.name ?? '勇者';

  // 偽王討伐編: 魔王城クリア後、城の王様に話しかける → 偽王正体明かし →
  // グラ王最終形態(index.html 12356行付近)。
  if (state.flags.flag_2nd_maou_cleared && !state.flags.last_boss_defeated) {
    return {
      startFinalBattle: true,
      messages: [
        '【ボルド王】\nよく……帰ってきたな……\n……なぜ 生きている？',
        '【ボルド王】\nお前は 死ぬはずだった。\nレベル1の 未熟な 若造が\n試練の 洞窟で、海の嵐で、天空の 刃で——\nどれかで 命を 落とすのが\n「安全な 物語」だったはずだ……！！',
        `【ボルド王】\n${heroName}よ……！\nなぜ 自分で 考えた？\nなぜ 仲間を 本音で 信じた？\nなぜ 諦めずに ここまで 歩いた？\nそんな 者を 見ていると……\nわしが 十年間 殺し続けてきた 「希望」を\n思い出して しまうではないか……！！`,
        '【ボルド王】\nもう 十分だ……！ ここで 終わらせよう！！\n……これが わしの 抱え続けてきた\n澱みの 全てだ！！',
      ],
    };
  }

  // 真エンディング後(index.html 12422/13211行付近)。
  if (state.flags.last_boss_defeated) {
    const allNames = state.party.map((m) => m.name).join('、');
    const messages = [
      '【ボルド王】\n（玉座の 傍らで、静かに 目を 閉じている……\nふと その 瞳が 開いた……）',
      '【ボルド王】\n境界の 使者よ……よく 戻った。\n世界は 再び 光を 取り戻した。\nこれからの 時代は……お前たちのものじゃ。',
      `${allNames}よ！\nお前たちの 名は エニシアの 真の 歴史に\nえいえんに 刻まれるであろう！！`,
    ];
    if (!state.flags.flag_king_ending_told) {
      state.flags.flag_king_ending_told = true;
      messages.push(
        '【ボルド王】\n（玉座の 傍らで、静かに 目を 閉じている……\nふと その 瞳が 開いた……）',
        '【ボルド王】\n境界の 使者よ……よく 戻った。\n世界は 変わり始めた。\nまだ 混乱している 民も いるだろうが……\nそれが 本物の 歴史の 始まりじゃ。',
        '【ボルド王】\nお前たちの 旅は 終わらない。\nこれからも 自分の 足で\n歩き続けるのじゃ……\n誇りを 持って。\n────── いつでも この城に 帰ってくるがよい。',
        '『グラビティ クエスト』\n\nおわり\n\nプレイ ありがとうございました！'
      );
    }
    return { messages };
  }

  // 初回謁見(index.html 13179行付近)。
  if (!state.flags.flag_king_met) {
    state.flags.flag_king_met = true;
    state.gold += 400;
    return {
      messages: [
        '【国王ボルド】\nおお……きたか。\nよくぞ 参った……\nお前のことは ずっと 注目しておったぞ。',
        '【国王ボルド】\n今 この国には「光の 継承者」が 必要じゃ。\n星占い師が 言うのじゃよ——\n「まだ 若く、未熟な 者のみが\n東の 天空の 塔に 登り 光を 継ぐ」と。\nそれが お前だ。',
        '【国王ボルド】\nわが 騎士団の 者たちは……\n老練すぎて「天空の 光」は 宿らない。\n（王の 瞳の 奥に 一瞬 冷たい 光が 走った 気がした）\n若い お前にしか できない 旅じゃ。',
        '【国王ボルド】\nまずは 南西へ 向かえ。\n途中に ミーラ村という 村がある。\nそこで 英気を 養い\n更に 南の「試練の 洞窟」に 挑むのじゃ。\n……あとの ことは 旅の 途中で 分かるじゃろう。',
        '【国王ボルド】\n勇者よ……\n……期待しておるぞ。',
        '【国王ボルド】\nお前たちなら 必ず やり遂げてくれるじゃろう……\n（静かな 笑みが 浮かんだ。\nだが その 笑みは 何かが 違う 気がした）\nエニシア王国の 命運を お前たちに 託す！',
        '【国王ボルド】\n旅立ちの 前に\nこの 城の 賢者たちに 話を 聞くがよい。\nまた この 城には 王家の 宝箱が 5つある。\n……お前たちには 取っておいたものじゃ。\n南の 廊下で 受け取っていけ。',
        '【国王ボルド】\n200ゴールドを 進呈しよう。\n安いものじゃ……命の 代価にしては な。\n……行け！ 王国の 未来を 頼む！！',
      ],
    };
  }

  // 進行度別のヒント(index.html 13193〜13208行付近)。
  if (state.flags.flag_mage_trial_cleared) {
    return {
      messages: [
        '【国王ボルド】\n天空の力と 究極の魔法を 手に入れたか！\nよし……よし……ふふ……\nあとは 東の魔王城へ 乗り込むのみ！\n…………（決して 油断するな）。',
      ],
    };
  }
  if (state.flags.flag_weapon_forged) {
    return {
      messages: [
        '【国王ボルド】\n伝説の剣を 手に入れたか！\nその剣は 伝説の 武具……\n頼もしいぞ、勇者よ。',
        '【国王ボルド】\n次は 東の 極果ての 島に 住む\n大魔導士 ラムダスを 訪ねよ。\n究極の 魔法が 魔王城の 闇を 打ち破るはずじゃ。',
      ],
    };
  }
  if (state.flags.flag_tower_cleared) {
    return {
      messages: [
        '【国王ボルド】\n天空の 塔を 制覇したか！\n光の 紋章が 完全に 目覚めた ことじゃろう。',
        '【国王ボルド】\n次は 西の 大森林の 奥へ 向かえ。\nそこに 伝説の 鍛冶屋が 住んでおる。\n最強の 剣を 鍛えてもらえれば\n魔王との 戦いに 備えられるはずじゃ。',
      ],
    };
  }
  if (state.flags.flag_dharma_north_visited && state.flags.flag_dungeon_cleared) {
    return {
      messages: [
        '【国王ボルド】\n洞窟も 転職も 済ませたか！\nよくやった……次は 船で 西へ 向かえ。\n伝説の 鍛冶屋が そなたたちの 到来を 待っておる。\n……（確かめるべきことが ある）。',
      ],
    };
  }
  if (state.flags.flag_dungeon_cleared) {
    return {
      messages: [
        '【国王ボルド】\n試練の 洞窟を 制覇したか！\nよくやった……船を 手に入れたであろう。',
        '【国王ボルド】\n出発の 前に……主大陸の 北西に\n古い ダーマ神殿が ある。\nそこで 転職を 済ませてから\n西の 海へ 乗り出せ。力が 増すはずじゃ。',
      ],
    };
  }
  return {
    messages: [
      '【国王ボルド】\n頼む……勇者よ。\nまずは 南西の 海岸を 歩き\nミーラ村で 休んでから\n試練の 洞窟を 制覇するのじゃ！',
    ],
  };
}

// 記憶回復パート(index.html _2ND_MEMORY_MAP、12258〜12289行付近を移植)。
// flag_2nd_maou_cleared成立後、last_boss_defeatedになるまでの間、該当マップに
// 最初に入場した際にだけ回想メッセージ(flash)を表示する。
interface MemoryMapEntry {
  flag: string;
  flash: string;
}

const MEMORY_MAP: Record<string, MemoryMapEntry> = {
  map_demon_castle_1f: {
    flag: '2nd_mem_maou',
    flash:
      '（……！ この 漆黒の 城……！\nここで 戦った……！\nボルド王の 面影が……面影が\nわたしたちを 命がけで 逃がしてくれた……！）',
  },
  map_shrine_warp: {
    flag: '2nd_mem_shrine',
    flash:
      '（……！ この 光……！\nここで 聞いた……\n「王は 独りで 何かを 抱えている」\nという 天空の 真実を……！）',
  },
  map_town_02: {
    flag: '2nd_mem_village',
    flash:
      '（……！ 南西の 村！\nここの 人々を 助けた……海を 越えて……船で……！\nあの 試練の 洞窟で……船を 手に入れて……！）',
  },
  map_tower_1f: {
    flag: '2nd_mem_tower',
    flash:
      '（……！！ 天空の 塔……！\nここで 白い 龍と 対峙した……！\n龍が 力を 授けてくれた……\n「王は 誰よりも 恐れている……もう一度、傷つくことを」……！！）',
  },
  map_dungeon_1f: {
    flag: '2nd_mem_dungeon',
    flash:
      '（……！ 試練の 洞窟……！\n元・王宮騎士の 英霊……船を 授けてくれた……\nそして 警告していた……\n「城に いる 王の 瞳の 奥を よく 見ろ」と……！）',
  },
  map_town_01: {
    flag: '2nd_mem_town',
    flash:
      '（……！！ 思い出した……！！\nここから 全てが 始まった……！！\nボルド王は 十年前、大切な 何かを 失い\n独りで 世界を 拒み続けてきた……！\n剣ではなく……もう一度手を 差し伸べなければ……！）',
  },
};

// FieldSceneがマップ入場時に呼ぶ。まだ見ていない回想があればそのメッセージを
// 返し、フラグを立てる(旧版と同じく1マップにつき1回きり)。
export function checkMemoryFlash(mapId: string): string[] | null {
  const state = GameState.instance;
  if (!state.flags.flag_2nd_maou_cleared || state.flags.last_boss_defeated) return null;
  const entry = MEMORY_MAP[mapId];
  if (!entry || state.flags[entry.flag]) return null;
  state.flags[entry.flag] = true;
  return [entry.flash];
}

// 隠れ里エデンの長老/反乱軍の隊長が参照する「取り戻した記憶の数」
// (index.html 12989行付近の_memC)。
function countMemoriesRecovered(): number {
  const state = GameState.instance;
  return Object.values(MEMORY_MAP).filter((e) => state.flags[e.flag]).length;
}

// 偽王討伐編: 城・城下町の残り暗黒兵士数(index.html 12295行_countRemainingGuards()
// を移植)。旧版を突き合わせたところ、これを実際に解放してカウントを減らす
// インタラクションはコード上どこにも存在せず(2nd_guard_*フラグはレンダリング側の
// 表示分岐でのみ参照され、代入箇所が皆無)、常に総数のまま変化しない未完成の
// 仕組みだと判明した。旧版と同じ実際の挙動として、そのまま移植する。
function countRemainingGuards(): number {
  const state = GameState.instance;
  const guardIds = ['guard', 'soldier', 'knight', 'veteran', 'npc_story_citizen'];
  let count = 0;
  // 訂正: 町から実際に接続されているエニシア城はmap_castle_01。map_castle_1fは
  // 町からの経路が存在しない孤立マップだったため、実在の兵士NPCを数えられて
  // いなかった。
  for (const mapId of ['map_town_01', 'map_castle_01']) {
    const npcs = MapRegistry.get(mapId)?.npcs ?? [];
    for (const n of npcs) {
      if (!guardIds.some((g) => n.id.includes(g))) continue;
      const flagKey = `2nd_guard_${mapId}_${n.tileX},${n.tileY}`;
      if (!state.flags[flagKey]) count++;
    }
  }
  return count;
}

// ═══════════════════ 隠れ里エデン(sq_09) ═══════════════════
// 旧版のindex.html 12968〜13100行付近を移植。マップ本体(map_eden)は既に
// 実データとしてpublic/data/maps.jsonに存在するが、そこへ至る入口
// (obj_eden_entrance、map_field_3_3の(22,22)に実データとして既に配置済み)
// への到達・分岐ロジックがv3側に一切なく、実質到達不能だった。

// 南の島のかくし扉(obj_eden_entrance)。flag_tower_cleared/flag_2nd_maou_cleared/
// last_boss_defeatedのいずれかが立っていないと開かない(index.html 12969行)。
export function narrateEdenEntrance(): { messages: string[]; canEnter: boolean } {
  const state = GameState.instance;
  if (state.flags.flag_tower_cleared || state.flags.flag_2nd_maou_cleared || state.flags.last_boss_defeated) {
    return {
      canEnter: true,
      messages: ['草むらの 中に 隠し扉がある……！\n「かくし扉」だ……。\nここに 何かが あるようだ。\n中に 入りますか？'],
    };
  }
  return {
    canEnter: false,
    messages: ['草むらに 古い 石段の 痕跡がある……。\n（まだ 何も ない 廃地のようだ）'],
  };
}

// エデン内のどのNPCと話しても、まだsq_09が始まっていなければ最初の一度だけ
// 記録メッセージが挟まる(index.html 12985行)。
function ensureSQ09Started(): string[] {
  const state = GameState.instance;
  if (state.getSQ('sq_09') === 0) {
    state.startSQ('sq_09');
    return ['（ふしぎな台帳に 「エデンの誓い」が 記録された）'];
  }
  return [];
}

function narrateEdenElder(): string[] {
  const state = GameState.instance;
  const messages = ensureSQ09Started();
  const memC = countMemoriesRecovered();
  const guardL = countRemainingGuards();

  if (state.flags.last_boss_defeated) {
    if (state.getSQ('sq_09') === 4 && !state.isSQDone('sq_09')) {
      messages.push(
        '【長老ガルドス】\n……よく やり遂げた。\n約束の もの、「和解の 証」を 受け取れ。\nこれは エデンの 人々が\n10年間 守り続けてきた 証じゃ……！'
      );
      messages.push(...grantSQReward('sq_09'));
      messages.push('（ふしぎな台帳に 「真実を証明する 和解の証を 見つけた」が 記録された）');
    }
    messages.push('【長老ガルドス】\n王が 戻った……！\n10年の 孤独が 報われた！\n境界の 使者よ……ありがとう！！');
  } else if (guardL === 0 && memC === Object.keys(MEMORY_MAP).length) {
    messages.push('【長老ガルドス】\n全ての 記憶と 仲間が 揃った……！\nもう 行きなさい。\n王の 澱みを 浄化して くれ！！');
  } else if (memC > 0) {
    messages.push(
      `【長老ガルドス】\n記憶が ${memC}個 戻りましたね。\n10年前……あの日\nボルド王は 大切な 何かを 失い\n独り 世界を 拒むように なった……。`
    );
    messages.push(
      '【長老ガルドス】\n私は 10年間 この里を 守ってきた。\n王の 心に もう一度 届く 者が\n必ず 来ると 信じていたから……。\nあなたたちが その人たちです！'
    );
    if (memC >= 2) {
      messages.push(
        '【長老ガルドス】\nラムダスという 賢者を 知っていますか……？\nバルゴの 盟友で、大賢者アークの 遺訓を\n各地に 残して 回っていた 人物です。\n最後に 姿を 見せたのは\n『異世界の 旅人』が 目撃されたという\n噂の 地だったと 聞きます……\n今も どこかで 見守っているのかも しれません。'
      );
    }
  } else {
    messages.push(
      '【長老ガルドス】\nここが 「隠れ里 エデン」です。\n王の 心が 閉ざされてから……\n城下町を 逃げ出した 人々が\n力を 合わせて 作った 街です。'
    );
    messages.push(
      '（見渡せば、粗末だが 温かみの ある 木の家々が\n寄り添うように 並んでいる。\n畑を 耕す 老人、井戸端で 笑う 女たち、\n駆け回る 子供たち――\n城下町とは 違う、\nどこか 剥き出しの 『生きている』 空気が あった。）'
    );
    messages.push(
      '【長老ガルドス】\nわしも かつては 城下町の 鍛冶屋でした。\nある日 突然、王の 命で\n何の 説明も なく 住処を 追われましてな……。\nここに 流れ着いた 者は 皆、\n似たような 事情を 抱えています。'
    );
    messages.push(
      '【長老ガルドス】\n王の 仕組みに 傷つけられ\n消えていった 者たちの 悲しみが\n魔王城に 澱みとなって 集まっています。\nその 澱みを 浄化し\n王の 本当の 姿を 取り戻して ください……！'
    );
    messages.push(
      '【長老ガルドス】\nこの里には 昔から 伝わる 話がある。\n20年前……バルゴという 男が\n王に 送られた 英雄だったが\n使い捨てられそうに なり 生き延びた。\nその時に 受けた 傷が 今も 深く\n『海賊王』と 呼ばれる 今も\n消えないのだと 聞いています。\nそして ラムダスという 賢者と 出会い\n真実を 広めようとした……。'
    );
    messages.push(
      '【長老ガルドス】\nその バルゴが この エデンの 地図を\nこっそり 残してくれたんじゃ。\n「次の 使者が 迷ったとき\nここへ 辿り着けるように」と……。\nあなたたちが その 使者たちです！'
    );
    if (state.getSQ('sq_09') === 1) {
      state.advanceSQ('sq_09', 2);
      messages.push('（ふしぎな台帳に 「隠れ里エデンに到達し、長老ガルドスと話した」が 記録された）');
    }
  }
  return messages;
}

function narrateEdenRebel(): string[] {
  const state = GameState.instance;
  const messages = ensureSQ09Started();
  if (state.getSQ('sq_09') === 3 && state.flags.flag_2nd_maou_cleared && !state.isSQDone('sq_09')) {
    messages.push(
      '【反乱軍の隊長】\n魔王城を 倒したか……！\nよし、これを 受け取れ——\n「封印の書状」だ。\n十年間、王が 使い続けた\n英雄抹殺の 命令書の 写しだ。\nこれで 王が 何を 恐れて\nこの 仕組みを 続けてきたのか、\n証明できる！'
    );
    state.advanceSQ('sq_09', 4);
    messages.push('（ふしぎな台帳に 「王の孤独の証拠 封印の書状を入手した」が 記録された）');
    return messages;
  }
  const guardL = countRemainingGuards();
  const memC = countMemoriesRecovered();
  if (state.flags.last_boss_defeated) {
    messages.push('【反乱軍の隊長】\nやった……やったぞ！\n10年間 待ち続けた この日が！\nエデンの みんなに 知らせに 行かなければ！！');
  } else if (guardL === 0) {
    messages.push('【反乱軍の隊長】\n城の 兵士たちを 全員 解放した……！\nあとは 王の 澱みを 浄化するのみ だ！\n城に 乗り込め！！ 今こそ 決着の 時！！');
  } else if (memC > 2) {
    messages.push(`【反乱軍の隊長】\n城下町と エニシア城の\n兵士たちが まだ 闇に 囚われている！\n残り ${guardL}人 だ！\n全員 解放すれば 澱みの 力が 弱まる！`);
  } else {
    messages.push('【反乱軍の隊長】\n俺たちは 10年間\n王の 圧政に 抵抗し続けてきた！\n城下町には まだ 闇に 囚われた\n仲間たちが いる……。');
    messages.push(
      '【反乱軍の隊長】\nだが 俺たちじゃ 手が 出せない。\nお前たちなら できる！\n魔王城の 澱みを 浄化したら また 来い——\n王の 孤独の 正体を 暴く 証拠を 渡してやる！'
    );
    if (state.getSQ('sq_09') === 2) {
      state.advanceSQ('sq_09', 3);
      messages.push('（ふしぎな台帳に 「反乱軍の隊長の依頼を受けた」が 記録された）');
    }
  }
  return messages;
}

function narrateEdenPoet(): string[] {
  const messages = ensureSQ09Started();
  if (GameState.instance.flags.last_boss_defeated) {
    messages.push(
      '【吟遊詩人カルロ】\nそれは 伝説の始まり……\n闇の 10年を 乗り越えた\n使者たちの 詩を 歌わせてくれ！\n────これが 歌われる日が 来るとは！'
    );
    messages.push(
      '【吟遊詩人カルロ】\n♪ バルゴの 拳が 嵐を 砕き\nラムダスの 声が 闇を 裂いた\n語り継がれた その 意志を 継いで\n名もなき 使者たちが\n王座の 澱みを 打ち払った ♪'
    );
  } else {
    messages.push('【吟遊詩人カルロ】\n♪ 十年前の 王の 嘆きよ……\n閉ざされた 心 悲しみよ……\n十年後の 使者よ……届けておくれ\n真実の光を 闇の城へと ♪');
    messages.push(
      '【吟遊詩人カルロ】\n……この歌は 10年前から\n語り継がれている 詩です。\n「使者が 時を 越えて 来る」という\n予言が 込められているそうです。'
    );
    messages.push(
      '【吟遊詩人カルロ】\nバルゴの 話は もう 長老様から\nお聞きに なったかも しれませんね。\nなら 私からは……この 歌の 生まれた\n本当の いきさつを お話ししましょう。'
    );
    messages.push(
      '【吟遊詩人カルロ】\n実は この歌、バルゴ本人が\n船出の 前夜に 独りごちていた 言葉を\n漁師が こっそり 聞いて 広めた ものなんです。\n誰かに 聞かせる つもりなど\nなかったでしょうにね。'
    );
    messages.push(
      '【吟遊詩人カルロ】\nだから 尾ひれも 付いています。\n『素手で 大波を 割った』なんて 話も\nいつの間にか 広まって……。\nでも 一つだけ 誇張じゃない ことがある。\nあの人は 本当に、誰にも 頼らず\n独りで 立ち上がったんです。'
    );
  }
  return messages;
}

function narrateEdenChild(): string[] {
  const messages = ensureSQ09Started();
  if (GameState.instance.flags.last_boss_defeated) {
    messages.push('【少女シア】\nお空が ぱあっと 明るく なった！\nお父さんが いつも 言ってた\n「光の 勇者が 来る」って……！\nほんとに 来た！！');
  } else {
    messages.push('【少女シア】\nわたし エデンで 生まれたの。\nお城の 街 って どんなところ？\nお父さんは 「怖い 兵隊さんが いる」って。\nでも…いつか 行けるように なる って！');
  }
  return messages;
}

function narrateEdenRefugee(): string[] {
  const messages = ensureSQ09Started();
  if (GameState.instance.flags.last_boss_defeated) {
    messages.push(
      '【城下町の難民】\n……あの 城下町に\nまた 戻れる日が 来るとは……！\n10年間 逃げてばかりで 悔しかった。\nありがとう……本当に ありがとう……！！'
    );
  } else {
    messages.push('【城下町の難民】\n10年前……王の 心が 閉ざされた 夜\nわたしは 城下町から 逃げてきました。\nあの夜の 兵士たちの 眼は……\n黒く 濁っていて とても 怖かった……。');
    messages.push('【城下町の難民】\nでも 後で 気がついたんです。\nあの兵士たち……みんな 泣いていた。\n声に 出さずに……でも 確かに。\nきっと 呪われていて 苦しんでいたんでしょう……。');
  }
  return messages;
}

function narrateEdenInn(): string[] {
  const state = GameState.instance;
  const messages = ensureSQ09Started();
  messages.push('【エデン 宿屋】\nここは 王の 澱みから 逃れた\n避難民たちの 宿です。\nごゆっくり お休みください。');
  for (const m of state.party) {
    m.hp = m.maxHp;
    m.mp = m.maxMp;
    m.isPoisoned = false;
    m.tmpSleep = 0;
    m.tmpBlind = 0;
    m.tmpSilence = 0;
  }
  messages.push('ゆっくり 休んだ……\nHP・MPが 回復した！');
  return messages;
}

// エデン道具屋(index.html 13079〜13099行)。世界樹の葉/魔法のせいすい/やくそう/
// 毒消し草の4点を通常価格の1.5倍で販売する固定品揃えの店。
export const EDEN_SHOP_ITEM_IDS = ['i05', 'i03', 'i01', 'i02'];

// 偽王討伐編の町NPC3体(index.html 13103〜13143行付近)。マップ側への配置は
// FieldScene側でflag_2nd_maou_cleared成立時に動的追加する
// (旧版の_placeNpc()呼び出しを移植、実座標はsrc/data/postgameNpcs.ts参照)。
export function narrate2ndLoopTownNpc(id: string): string[] | null {
  const state = GameState.instance;
  if (state.flags.last_boss_defeated) {
    if (id === 'npc_2nd_survivor') {
      return ['【退役騎士ガリード】\n城の 仲間たちが 解放された……！\n10年……10年だ……！\nやっと 本当の 騎士道に\n戻れる……！！'];
    }
    if (id === 'npc_2nd_village_elder') {
      return ['【語り部の老婦】\n百年と 10年の 歴史が 今 動いた……！\n本物の 王様の 魂が 安らかに 眠れる……。\nありがとう……ありがとう！！'];
    }
    if (id === 'npc_2nd_oracle') {
      return ['【予言の修道女】\n予言が 成就しました……！\nこれからは 平和の 祈りを\n捧げる 事ができます……。\nありがとうございます！！'];
    }
    return null;
  }
  if (!state.flags.flag_2nd_maou_cleared) return null;
  if (id === 'npc_2nd_survivor') {
    if (state.flags['2nd_mem_town']) {
      return ['【退役騎士ガリード】\n……記憶が 戻ってきたか。\nそうだ……あの 城には\n本物の 聖王の 魂が 眠っている。\nお前たちなら……必ず できる！'];
    }
    return [
      '【退役騎士ガリード】\nわしは 10年前 城の 近衛騎士だった。\n王の 心を 覆う「澱み」が\n城中に 広がってきた 瞬間……\n辛うじて 城を 脱出した。\n仲間たちは……全員 囚われてしまった。',
      '【退役騎士ガリード】\nお前たちを 見ていると\n10年前の 英雄の 話を 思い出す……。\n「ふっかつのじゅもん」の 力で\n来た 者たちか？ ならば……頼む！！',
    ];
  }
  if (id === 'npc_2nd_village_elder') {
    if (state.flags['2nd_mem_village']) {
      return ['【語り部の老婦】\nそう……それが 本当の 歴史じゃ。\nこの村は ずっと 知っておった。\n「いつか 英雄が 時を 越えてくる」と。\nお前たちが その人たちじゃ！'];
    }
    return [
      '【語り部の老婦】\nこの村には 百年前から\n語り継がれている 話がある。\n「本物の 王は 肉体を 奪われ\n百年 泣き続けた」という 話じゃ。',
      '【語り部の老婦】\n10年前……王が 国境を 固く 閉ざした 時\nこの村の 者たちは 皆 言うた……\n「何かが あったに 違いない」と。\nお前たちが 真実を 届けてくれ！',
    ];
  }
  if (id === 'npc_2nd_oracle') {
    if (state.flags['2nd_mem_dungeon']) {
      return ['【予言の修道女】\n……神様の 啓示が 届きました。\n「試練を 越えた 者のみが\n百年の 呪縛を 断ち切れる」と。\n洞窟の 記憶は 取り戻しましたか？'];
    }
    return [
      '【予言の修道女】\nここ ダーマの 神殿では\n10年間 毎日 祈り続けました。\n「偽りの 王から 世界を 救う 者よ\n早く 来てくれ」と……。',
      '【予言の修道女】\nその 祈りが 届いた……！\nお前たちが 時を 越えて 来た 英雄ですね？\n転職の 力を 存分に 使い\n世界を 救ってください！',
    ];
  }
  return null;
}

// 異世界の旅人(npc_sub_2ndloop、sq_10のボス戦)。index.html 13146〜13174行付近。
// 戦闘自体はFieldScene側でscene.start('Battle', {monsterId:'boss_secret_traveler'})
// を呼ぶ(勝利後の処理はhandleBossVictorySQ()に集約)。
export interface SecretTravelerResult {
  messages: string[];
  canFight: boolean;
}

export function narrateSecretTraveler(): SecretTravelerResult {
  const state = GameState.instance;
  if (state.flags.flag_beaten_secret_boss) {
    return {
      canFight: false,
      messages: [
        '【異世界の旅人】\n……王を 救ったか。\n君たちは 出来レースを 生き抜いて\n本物の 絆を 証明した。\nバルゴも ラムダスも きっと 喜んでいるじゃろう。\n自分の 足で 歩き続けるのじゃ！',
      ],
    };
  }
  // 目撃情報を3つ集める(sq_10===3)まではボス戦に入れない。
  // 各地の噂NPC(recordSQ10Witness)との会話で段階が進む。
  if (state.getSQ('sq_10') < 3) {
    const collected = Object.keys(SQ10_WITNESS_NPCS).filter((_, i) => state.flags[Object.values(SQ10_WITNESS_NPCS)[i]]).length;
    return {
      canFight: false,
      messages: [
        `（この 場所には 何かの 気配が 残っている……\nだが まだ 姿を 現さない。\n各地で 旅人の 目撃情報を 集める 必要が ありそうだ。\n目撃情報: ${collected}/3）`,
      ],
    };
  }
  return {
    canFight: true,
    messages: [
      '【異世界の旅人】\n……来たか。\nわしは 別の 世界から ここに 流れ着いた 旅人だ。\n各地の 噂を 辿って わしを 見つけられたか。\n大した 執念じゃ。',
      '【異世界の旅人】\nその 仕組みは もう 知っておろう。\nわしが 見てきたのは その 先じゃ——\n仕組みに 気づいた 英雄の 末路は\n世界ごとに 違った。\n黙って 従った 者、自ら 王に なった 者、\nそして 全てを 壊して 歩き出した 者……\n君たちが どの 道を 選ぶか、\nそれを この 目で 見届けたい。',
      '【異世界の旅人】\nだが この 世界には 違うものが あった。\n使い捨てられながら 生き延びた 者たちが\n次の 世代に 真実を 伝えていた。\nバルゴも ラムダスも そうだ。\n君たちを ここまで 導いたのは\nその 連鎖じゃ。',
      '【異世界の旅人】\nわしは その 強さを 確かめに 来た。\n六つの 物語を 歩んだ 者だけが\nわしを 見つけられる……\nそれを 証明した 君たちの 覚悟\n最後に 試させてもらおう！',
    ],
  };
}
