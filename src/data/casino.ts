// 旧版のポーカー館(_pokerNewDeck/_pokerEvaluateHand/_pokerCardStr)と
// ブラックジャック卓(_bjCardValue/_bjHandTotal)をそのまま移植したもの。
// どちらも外部CDN非依存のローカルなカードゲームロジックで、忠実に移植できる。
// (npc_casino_bunnyの方は外部CDN上のミニゲームをiframeで埋め込む設計のため、
// このv3リビルドの「CDN依存を解消する」方針そのものに反するため対象外とした。)

export interface Card {
  r: number; // 2-14 (11=J,12=Q,13=K,14=A)
  s: number; // 0-3 (♠♥♦♣)
}

export function newDeck(): Card[] {
  const deck: Card[] = [];
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) deck.push({ r, s });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

const RANK_LABEL: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const SUIT_LABEL = ['♠', '♥', '♦', '♣'];

export function cardStr(c: Card): string {
  return (RANK_LABEL[c.r] || String(c.r)) + SUIT_LABEL[c.s];
}

export function handStr(cards: Card[]): string {
  return cards.map(cardStr).join(' ');
}

export interface PokerResult {
  name: string;
  mult: number;
}

// 旧版の_pokerEvaluateHand()(ジャックス・オア・ベター方式)をそのまま移植。
export function evaluatePokerHand(cards: Card[]): PokerResult {
  const ranks = cards.map((c) => c.r).sort((a, b) => a - b);
  const suits = cards.map((c) => c.s);
  const isFlush = suits.every((s) => s === suits[0]);
  const uniq = [...new Set(ranks)];
  let isStraight = false;
  let loAceStraight = false;
  if (uniq.length === 5) {
    if (ranks[4] - ranks[0] === 4) isStraight = true;
    else if (ranks[0] === 2 && ranks[1] === 3 && ranks[2] === 4 && ranks[3] === 5 && ranks[4] === 14) {
      isStraight = true;
      loAceStraight = true;
    }
  }
  const counts: Record<number, number> = {};
  ranks.forEach((r) => (counts[r] = (counts[r] || 0) + 1));
  const countVals = Object.values(counts).sort((a, b) => b - a);
  const pairRankHigh = Object.keys(counts)
    .filter((r) => counts[Number(r)] === 2)
    .map(Number)
    .some((r) => r >= 11);

  if (isFlush && isStraight && !loAceStraight && ranks[0] === 10) return { name: 'ロイヤルフラッシュ', mult: 250 };
  if (isFlush && isStraight) return { name: 'ストレートフラッシュ', mult: 50 };
  if (countVals[0] === 4) return { name: 'フォーカード', mult: 25 };
  if (countVals[0] === 3 && countVals[1] === 2) return { name: 'フルハウス', mult: 9 };
  if (isFlush) return { name: 'フラッシュ', mult: 6 };
  if (isStraight) return { name: 'ストレート', mult: 4 };
  if (countVals[0] === 3) return { name: 'スリーカード', mult: 3 };
  if (countVals[0] === 2 && countVals[1] === 2) return { name: 'ツーペア', mult: 2 };
  if (countVals[0] === 2 && pairRankHigh) return { name: 'ジャックス・オア・ベター', mult: 1 };
  return { name: '役なし', mult: 0 };
}

// 旧版の_bjCardValue()/_bjHandTotal()をそのまま移植。
export function blackjackCardValue(c: Card): number {
  if (c.r >= 11 && c.r <= 13) return 10;
  if (c.r === 14) return 11;
  return c.r;
}

export function blackjackTotal(cards: Card[]): number {
  let total = cards.reduce((s, c) => s + blackjackCardValue(c), 0);
  let aces = cards.filter((c) => c.r === 14).length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

export const BET_OPTIONS = [10, 50, 200, 1000];
