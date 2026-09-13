import { ITEMS } from './items';
import { GameState } from '../state/GameState';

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
// 移植したもの。NPC対話を介する開始/中間段階(旧版のnpc_story_veteran等)は
// 今回のスコープ外(今後の課題)だが、ボス撃破という「完了の実ゲート」自体は
// 既存のボス戦闘(FieldScene/BattleScene)にそのまま乗せられるため、
// ここだけ先行して移植している。
export function handleBossVictorySQ(monsterId: string): string[] {
  const state = GameState.instance;
  const messages: string[] = [];
  if (monsterId === 'boss_sky' && !state.isSQDone('sq_01')) {
    state.advanceSQ('sq_01', 2);
    messages.push(...grantSQReward('sq_01'));
  } else if (monsterId === 'boss_desert_killer') {
    // 大富豪カリバン救出(既存のSUBQUEST_BATTLES.npc_sub_richman)はsq_02の第2段階に相当する。
    state.advanceSQ('sq_02', 2);
  } else if (monsterId === 'boss_dungeon' && !state.isSQDone('sq_02')) {
    state.advanceSQ('sq_02', 3);
    messages.push(...grantSQReward('sq_02'));
  } else if (monsterId === 'boss_pirate_king') {
    state.startSQ('sq_03');
  }
  checkSQ10Unlock();
  return messages;
}
