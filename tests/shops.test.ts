import { describe, it, expect } from 'vitest';
import { getWeaponShopStock, getItemShopStock } from '../src/data/shops';
import type { GameFlags } from '../src/data/types';

// 地域ごとのショップ個性が反映されることを保証する。
// 港町では水/氷耐性装備、雪国では氷耐性、砂漠では炎耐性、魔法都市では
// 呪文補助装備が優先的に並ぶ。

const noFlags: GameFlags = {};
const gold = 20000; // 十分な所持金で高価な装備も候補に入る

function effects(stock: { effect?: string }[]): string[] {
  return stock.map((i) => i.effect).filter((e): e is string => !!e);
}

describe('武器屋の地域個性', () => {
  it('港町(coral)では水/氷耐性装備が並ぶ', () => {
    const stock = getWeaponShopStock('npc_weapon_shop', 'map_town_coral', noFlags, gold);
    const e = effects(stock);
    expect(e.some((x) => x === 'water_resist' || x === 'resist_ice')).toBe(true);
  });

  it('雪の町(frost)では氷耐性装備が並ぶ', () => {
    const stock = getWeaponShopStock('npc_weapon_shop', 'map_town_frost', noFlags, gold);
    expect(effects(stock)).toContain('resist_ice');
  });

  it('砂漠の町(oasis)では炎耐性装備が並ぶ', () => {
    const stock = getWeaponShopStock('npc_weapon_shop', 'map_town_oasis', noFlags, gold);
    expect(effects(stock)).toContain('resist_fire');
  });

  it('魔法都市(estoria)では呪文補助装備が並ぶ', () => {
    const stock = getWeaponShopStock('npc_weapon_shop', 'map_town_estoria_city', noFlags, gold);
    const e = effects(stock);
    expect(e.some((x) => x === 'spell_power_up' || x === 'mp_regen' || x === 'mp_cost_reduce')).toBe(true);
  });

  it('テーマのない町でも必ず6件以内で品揃えが返る', () => {
    const stock = getWeaponShopStock('npc_weapon_shop', 'map_village_border', noFlags, gold);
    expect(stock.length).toBeGreaterThan(0);
    expect(stock.length).toBeLessThanOrEqual(6);
  });
});

describe('道具屋の地域特産', () => {
  it('港町ではトヘロスの水(i08)が並ぶ', () => {
    const stock = getItemShopStock('map_town_coral', noFlags, gold);
    expect(stock.map((i) => i.id)).toContain('i08');
  });

  it('どの町でも定番アイテム(やくそう)は並ぶ', () => {
    const stock = getItemShopStock('map_town_frost', noFlags, gold);
    expect(stock.map((i) => i.id)).toContain('i01');
  });
});

describe('城下町エニシアは段階解放(地域個性の影響を受けない)', () => {
  it('初期は低価格帯の装備のみ', () => {
    const stock = getWeaponShopStock('npc_weapon_shop', 'map_town_01', noFlags, gold);
    expect(stock.every((i) => i.price < 500)).toBe(true);
  });

  it('最終ボス撃破後は制限なし', () => {
    const stock = getWeaponShopStock('npc_weapon_shop', 'map_town_01', { last_boss_defeated: true }, gold);
    expect(stock.length).toBeGreaterThan(0);
  });
});
