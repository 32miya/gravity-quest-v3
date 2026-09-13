import type { PartyMember } from './types';

// 旧版の<script id="data-party">(新規ゲーム開始時に読み込まれる初期パーティ
// JSON、CDN非依存のローカル埋め込みデータ)をそのまま移植した4人パーティ。
// 旧版は「はじめから」選択時に4人全員分の名前入力(空白なら既定名のまま)を
// 行うため、v3でも4人分の名前を受け取れるようにしている
// (TitleScene/GameState.startNewGame参照)。
export const DEFAULT_PARTY_NAMES = ['ゆうしゃ', 'ライアン', 'クリフト', 'ブライ'];

export function createStartingParty(names: string[] = DEFAULT_PARTY_NAMES): PartyMember[] {
  return [
    {
      id: 'p01',
      name: names[0] || DEFAULT_PARTY_NAMES[0],
      job: '勇者',
      level: 1,
      hp: 35,
      maxHp: 35,
      mp: 20,
      maxMp: 20,
      atk: 10,
      def: 5,
      spd: 8,
      exp: 0,
      equipment: { weapon: 'w03', armor: 'a02', shield: 's01', helmet: 'h01', accessory: null },
      inventory: ['i01'],
      spells: ['hoim', 'rula', 'meran'],
    },
    {
      id: 'p02',
      name: names[1] || DEFAULT_PARTY_NAMES[1],
      job: '戦士',
      level: 1,
      hp: 40,
      maxHp: 40,
      mp: 0,
      maxMp: 0,
      atk: 12,
      def: 8,
      spd: 4,
      exp: 0,
      equipment: { weapon: 'w04', armor: 'a03', shield: null, helmet: null, accessory: null },
      inventory: [],
      spells: [],
    },
    {
      id: 'p03',
      name: names[2] || DEFAULT_PARTY_NAMES[2],
      job: '僧侶',
      level: 1,
      hp: 25,
      maxHp: 25,
      mp: 30,
      maxMp: 30,
      atk: 5,
      def: 4,
      spd: 6,
      exp: 0,
      equipment: { weapon: 'w02', armor: 'a01', shield: null, helmet: null, accessory: null },
      inventory: ['i01'],
      spells: ['hoim', 'behoim', 'skala', 'zaorn'],
    },
    {
      id: 'p04',
      name: names[3] || DEFAULT_PARTY_NAMES[3],
      job: '魔法使い',
      level: 1,
      hp: 20,
      maxHp: 20,
      mp: 40,
      maxMp: 40,
      atk: 3,
      def: 3,
      spd: 10,
      exp: 0,
      equipment: { weapon: 'w01', armor: 'a01', shield: null, helmet: null, accessory: null },
      inventory: [],
      spells: ['meran', 'hyadon', 'bagis', 'merami'],
    },
  ];
}
