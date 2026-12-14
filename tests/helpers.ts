import type { EquipmentSlots, PartyMember } from '../src/data/types';

// テスト用の装備スロット(全nullの土台に指定分だけ上書き)。
export function equip(overrides: Partial<EquipmentSlots> = {}): EquipmentSlots {
  return { weapon: null, armor: null, shield: null, helmet: null, accessory: null, ...overrides };
}

// テスト用のパーティメンバー(最小構成、必要な分だけ上書き)。
export function member(overrides: Partial<PartyMember> = {}): PartyMember {
  return {
    id: 'test',
    name: 'テスト',
    job: '勇者',
    level: 1,
    hp: 100,
    maxHp: 100,
    mp: 50,
    maxMp: 50,
    atk: 10,
    def: 10,
    spd: 10,
    exp: 0,
    equipment: equip(),
    inventory: [],
    spells: [],
    ...overrides,
  };
}
