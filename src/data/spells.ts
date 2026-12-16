import type { SpellDef } from './types';

// 旧版のwindow.MAGIC_DATABASE(全23件)を実機起動して取得しそのまま移植したもの。
// 初期パーティが実際に使えるのはこのうち9件(hoim/rula/meran/behoim/skala/
// zaorn/hyadon/bagis/merami)で、残りは今後のレベルアップで習得する想定の
// 実データ(旧版のgrowth[].learnMagicに対応)。
export const SPELLS: Record<string, SpellDef> = {
  "hoim": { id: "hoim", name: "ホイム", type: "heal", target: "ally", mp: 3, value: 30, desc: "聖なる光で傷を癒やす", element: "light" },
  "behoim": { id: "behoim", name: "ベホイム", type: "heal", target: "ally", mp: 7, value: 80, desc: "生命力を大きく活性化させる", element: "light" },
  "behomara": { id: "behomara", name: "ベホマラ", type: "heal", target: "allies", mp: 18, value: 100, desc: "慈愛の光が味方全員を包む", element: "light" },
  "zaorn": { id: "zaorn", name: "ザオーン", type: "heal", target: "ally", mp: 15, value: 1, desc: "魂を呼び戻し生き返らせる", element: "light" },
  "kiari": { id: "kiari", name: "キアリー", type: "heal", target: "ally", mp: 5, value: 0, desc: "毒や眠りの状態異常を癒やす", element: "light" },
  "behoma": { id: "behoma", name: "ベホマ", type: "heal", target: "ally", mp: 30, value: 9999, desc: "対象者1人のHPを完全に回復する", element: "light" },
  "meran": { id: "meran", name: "メラン", type: "attack", target: "enemy", mp: 2, value: 15, desc: "小さな火の玉を放つ", element: "fire" },
  "merami": { id: "merami", name: "メラミィ", type: "attack", target: "enemy", mp: 6, value: 80, desc: "激しい火柱で敵を焼く", element: "fire" },
  "hyadon": { id: "hyadon", name: "ヒャドン", type: "attack", target: "enemy", mp: 3, value: 30, desc: "鋭い氷の礫を飛ばす", element: "ice" },
  "hyadain": { id: "hyadain", name: "ヒャダイン", type: "attack", target: "enemy", mp: 12, value: 110, desc: "巨大な氷塊を敵の頭上に落とす", element: "ice" },
  "giran": { id: "giran", name: "ギラン", type: "attack", target: "enemies", mp: 4, value: 25, desc: "横一列に熱線を走らせる", element: "fire" },
  "begiran": { id: "begiran", name: "ベギラン", type: "attack", target: "enemies", mp: 10, value: 65, desc: "猛烈な爆炎が敵全体を襲う", element: "fire" },
  "bagis": { id: "bagis", name: "バギス", type: "attack", target: "enemies", mp: 4, value: 22, desc: "真空の刃が敵を切り刻む", element: "wind" },
  "raiden": { id: "raiden", name: "ライデン", type: "attack", target: "enemies", mp: 15, value: 130, desc: "伝説の雷が敵全体を貫く", element: "lightning" },
  "skala": { id: "skala", name: "スカラー", type: "support", target: "ally", mp: 3, value: 50, desc: "皮膚を鉄のように硬くする", element: "none" },
  "baikil": { id: "baikil", name: "バイキル", type: "support", target: "ally", mp: 12, value: 2, desc: "攻撃力を一時的に1.5倍にする", element: "none" },
  "rukan": { id: "rukan", name: "ルカン", type: "support", target: "enemy", mp: 4, value: 100, desc: "敵の防具を脆く砕く", element: "none" },
  "manusa": { id: "manusa", name: "マヌーサ", type: "support", target: "enemies", mp: 5, value: 0, desc: "深い霧を出し幻惑させる", element: "none" },
  "rula": { id: "rula", name: "ルーラ", type: "field", target: "self", mp: 8, value: 0, desc: "記憶にある場所へ一瞬で飛ぶ", element: "none" },
  "remito": { id: "remito", name: "レミト", type: "field", target: "self", mp: 6, value: 0, desc: "迷宮の出口へ瞬時に脱出する", element: "none" },
  "tramana": { id: "tramana", name: "トラマナ", type: "field", target: "self", mp: 4, value: 0, desc: "危険な床を無傷で歩ける", element: "none" },
  "tohero": { id: "tohero", name: "トヘロ", type: "field", target: "self", mp: 5, value: 0, desc: "弱い魔物を寄せ付けない", element: "none" },
  "spl_ultima": { id: "spl_ultima", name: "アルテマ", type: "attack", target: "enemies", mp: 40, value: 480, desc: "敵全体に究極の光属性ダメージ。いかなる敵にも等しく降り注ぐ", element: "light" },
};
