// 旧版のcharacterData(index.html 476〜535行)が持つ、パーティ全11職業分の
// 実際の4方向立ち絵(up/down/left/right、実際にはleft===rightの同一画像を
// 反転させて使い回す3枚構成)を移植したもの。実行時にCDNから取得していた
// 画像を一度取得・検証し、public/assets/party/にローカル資産化して同梱した
// (up/down/side の3ファイル×11職業=33枚)。
export const JOB_EXT_ID: Record<string, string> = {
  勇者: 'hero',
  戦士: 'warrior',
  魔法使い: 'mage',
  僧侶: 'priest',
  パンダ: 'grappler',
  賢者: 'sage',
  パラディン: 'paladin',
  ネコ: 'jester',
  サムライ: 'samurai',
  踊り子: 'dancer',
  忍者: 'ninja',
};

export const PARTY_EXT_IDS = Object.values(JOB_EXT_ID);

// 旧版のbaseFacing(index.html同箇所)。"side"の1枚絵は左向きの姿として
// 使うのが基本(baseFacing:"left")だが、魔法使い/僧侶だけ右向きの姿として
// 定義されている。この差が、実際にどちらの向きで反転させるかを決める
// (旧版11769〜11774行のneedsFlip判定をそのまま移植)。
export const BASE_FACING_RIGHT = new Set(['mage', 'priest']);

export function extIdForJob(job: string): string {
  return JOB_EXT_ID[job] ?? 'hero';
}

// FieldScene/BootSceneが使うテクスチャキー("party_<extId>_<up|down|side>")。
export function partyTextureKey(extId: string, part: 'up' | 'down' | 'side'): string {
  return `party_${extId}_${part}`;
}
