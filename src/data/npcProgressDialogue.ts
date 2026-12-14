import { GameState } from '../state/GameState';

// NPCの会話をストーリー進行に応じて変化させる仕組み。
// 評価で指摘された「NPCの会話に状態変化がなく、プレイヤーの行動に世界が
// 反応しない」問題への対応。主要NPCは進行段階ごとに違う台詞を話し、
// 世界に進行感を生む。
//
// 静的な初期会話(npcDialogue.ts)を置き換えるのではなく、特定のNPCに限って
// 進行段階に応じた台詞を上書きする(getProgressDialogueがnullを返したNPCは
// 従来通りnpcDialogueの固定会話が使われる)。

// ゲーム全体の大まかな進行段階。NPCの反応を決める共通の物差し。
export type GamePhase =
  | 'intro' // 冒険の始まり(まだ洞窟も船もない)
  | 'ship' // 試練の洞窟クリア・船入手
  | 'tower' // 天空の塔クリア・光の力
  | 'maou' // 魔王(グラ王)撃破・偽王の支配が始まる
  | 'ending'; // 真エンディング(偽王撃破)後

export function currentPhase(): GamePhase {
  const f = GameState.instance.flags;
  if (f.last_boss_defeated) return 'ending';
  if (f.flag_2nd_maou_cleared) return 'maou';
  if (f.flag_tower_cleared) return 'tower';
  if (f.flag_dungeon_cleared || f.has_ship) return 'ship';
  return 'intro';
}

// 1人のNPCの、各段階ごとの台詞(ページ配列)。段階が未定義ならintroに
// フォールバックする。
type PhaseLines = Partial<Record<GamePhase, string[]>>;

// 進行で反応するNPC群。id → 段階別台詞。
// ここに載っていないNPCは従来の固定会話(npcDialogue.ts)のまま。
const PROGRESS_NPCS: Record<string, PhaseLines> = {
  // 街の老人(城下町エニシアの世間話役)。
  npc_gar_elder_01: {
    intro: ['【街の老人】\nおお 旅人さんかい。\nこの 城下町も 近頃は\n魔物の 噂で もちきりじゃ。\n南西の 試練の 洞窟を 越えねば\n旅は 始まらんぞ。'],
    ship: ['【街の老人】\n船を 手に入れたと 聞いたぞ！\nこれで どこへでも 行けるのう。\n次は 東の 海の 果ての\n天空の 塔じゃな。'],
    tower: ['【街の老人】\n天空の 光を 宿したか……\nお前さんの 目、変わったのう。\nいよいよ 魔王城じゃ。\n気を つけて 行くんじゃぞ。'],
    maou: ['【街の老人】\n魔王を 倒したのに\n町が 暗く なっていく……。\nこれは 一体 どういう ことじゃ……\n王様の 様子も おかしい……。'],
    ending: ['【街の老人】\n世界に 光が 戻った！\nお前さんの おかげじゃ。\nわしは 長生き した 甲斐が あったわい……\nありがとう、本当に ありがとう。'],
  },
  // 心配性の市民(ストーリーの空気を代弁)。
  npc_story_citizen: {
    intro: ['【市民】\nねえ 聞いて。\n国境の 外は 死の 世界だって\nずっと 教わってきたけど……\nあなたは それを 確かめに 行くの？\n……どうか 無事で。'],
    ship: ['【市民】\n船で 外の 海へ 出るなんて……\n怖く ないの？\nでも あなたなら\nきっと 何かを 見つけて 戻ってくる。\nそんな 気が するの。'],
    tower: ['【市民】\n天空の 塔の 光……\n伝説は 本当だったのね。\n国境の 向こうにも\n人が 暮らしていると いう 噂も\n本当 なのかしら……。'],
    maou: ['【市民】\n魔王は 倒れたはずなのに\nどうして 町が 暗いの……？\n王様が 人が 変わったように\n冷たく なってしまった……。\n何かが おかしいわ。'],
    ending: ['【市民】\n外の 国の 人たちと\n手を 取り合えるなんて……\n夢みたい。\nあなたが 証明して くれたのね。\n恐れるより 信じる ことを。'],
  },
  // 旅の吟遊詩人(英雄譚を歌う)。
  npc_town_bard: {
    intro: ['【旅の吟遊詩人】\n♪ 境界の 使者よ いざ征け\n  試練の 洞窟 越えし先に\n  未来への 船が 待つ ♪\n……まだ 歌の 続きは 作れていない。\nあなたの 旅が 続きを 紡ぐのさ。'],
    ship: ['【旅の吟遊詩人】\n♪ 海原 渡りし 若者は\n  天空の 塔を 目指す ♪\nおお、船を 手に入れたのか！\n歌の 通りに なってきたな。'],
    tower: ['【旅の吟遊詩人】\n♪ 光を 宿せし その者は\n  闇の 王城へ 挑みゆく ♪\nいい 顔に なった。\n英雄の 歌が 似合うぞ。'],
    maou: ['【旅の吟遊詩人】\n♪ 魔王 倒せど 晴れぬ 影\n  真の 敵は 玉座に あり ♪\n……不穏な 歌に なってしまった。\nこの 先に 何が 待つのか……。'],
    ending: ['【旅の吟遊詩人】\n♪ 分断の 世は 終わりを 告げ\n  人々 再び 手を 結ぶ ♪\nついに 歌が 完成したよ！\nあなたの 物語を 永遠に 歌い継ごう。'],
  },
  // 元気な子供(無邪気に世界の変化を映す)。
  npc_town_child: {
    intro: ['【元気な子供】\nお兄ちゃん(お姉ちゃん)、冒険に 行くの？\nぼく 大きく なったら\n冒険者に なるんだ！'],
    ship: ['【元気な子供】\n船に 乗ったんでしょ！？\nいいなあ！\nぼくも 海の 向こうに 行ってみたい！'],
    tower: ['【元気な子供】\n空の 塔に 登ったって 本当！？\nすごい すごい！\nヒーローみたい だ！'],
    maou: ['【元気な子供】\n……なんだか 町が こわい。\nおとなたちも 元気が ないし……\nお兄ちゃん(お姉ちゃん)、\nまた 町を 助けてよ。'],
    ending: ['【元気な子供】\nまちが あかるく なった！\nお兄ちゃん(お姉ちゃん)が\nせかいを すくったんだね！\nぼくの ヒーローだ！'],
  },
};

// 指定NPCの、現在の進行段階に応じた台詞を返す。
// 対象外NPC・該当段階の台詞が無い場合はnull(従来の固定会話を使う)。
export function getProgressDialogue(npcId: string): string[] | null {
  const lines = PROGRESS_NPCS[npcId];
  if (!lines) return null;
  const phase = currentPhase();
  return lines[phase] ?? lines.intro ?? null;
}

export function isProgressNpc(npcId: string): boolean {
  return npcId in PROGRESS_NPCS;
}
