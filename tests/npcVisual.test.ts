import { describe, it, expect } from 'vitest';
import { resolveNpcVisual, DECO_REAL_IMAGE } from '../src/data/npcVisual';

// NPCグラフィック割り当てのリグレッション防止。
// 過去に何度も修正したバグ(店主が道具屋になる・家具が人物になる・石像が消える等)を
// 二度と起こさないようガードする。
// hasTextureは「id同名テクスチャの有無」。テストでは基本false(id一致のケースを
// 使わない)、必要な場合だけtrueを渡す。
const noTex = () => false;

describe('装飾オブジェクト', () => {
  it('本棚は実素材(deco_bookshelf_gq)でdeco扱い', () => {
    const v = resolveNpcVisual('obj_bookshelf', noTex);
    expect(v).toEqual({ key: 'deco_bookshelf_gq', deco: true });
  });

  it('バザールの石像は石像素材(過去に消えたバグ)', () => {
    expect(resolveNpcVisual('obj_statue', noTex)).toEqual({ key: 'deco_statue_bust', deco: true });
  });

  it('ベッド・カウンターも実素材', () => {
    expect(resolveNpcVisual('obj_bed', noTex)).toMatchObject({ key: 'deco_bed_gq' });
    expect(resolveNpcVisual('obj_counter', noTex)).toMatchObject({ key: 'deco_counter_wood_gq' });
  });

  it('ラグ(床貼り付け)はdeco:false', () => {
    const v = resolveNpcVisual('obj_deco_rug_red', noTex) as { deco?: boolean };
    expect(v.deco).toBe(false);
  });
});

describe('店主グラフィック(過去の誤割り当てバグ)', () => {
  it('npc_shop_weapon(語順逆)は武器屋', () => {
    expect(resolveNpcVisual('npc_shop_weapon', noTex)).toMatchObject({ key: 'npc_weapon_shop' });
  });
  it('npc_shop_armorも武器屋グラフィック', () => {
    expect(resolveNpcVisual('npc_shop_armor', noTex)).toMatchObject({ key: 'npc_weapon_shop' });
  });
  it('item_shopは道具屋', () => {
    expect(resolveNpcVisual('npc_item_shop_baz', noTex)).toMatchObject({ key: 'npc_item_shop' });
  });
  it('市場NPCは武器屋でなく商人', () => {
    expect(resolveNpcVisual('npc_market_herb', noTex)).toEqual({ type: 'merchant' });
  });
  it('宿屋はnpc_innkeeper2', () => {
    expect(resolveNpcVisual('npc_innkeeper', noTex)).toMatchObject({ key: 'npc_innkeeper2' });
  });
});

describe('人物タイプの判定', () => {
  it('knight/captain/heraldは衛兵(guard)', () => {
    expect(resolveNpcVisual('npc_estoria_knight', noTex)).toEqual({ type: 'guard' });
    expect(resolveNpcVisual('npc_nord_captain', noTex)).toEqual({ type: 'guard' });
  });
  it('mage/monk/scholarは賢者(sage)', () => {
    expect(resolveNpcVisual('npc_magic_tower_mage_a', noTex)).toEqual({ type: 'sage' });
    expect(resolveNpcVisual('npc_dharma_monk_l', noTex)).toEqual({ type: 'sage' });
  });
  it('spirit/ghost/archmageは老賢者(vetsage)', () => {
    expect(resolveNpcVisual('npc_lava_spirit', noTex)).toEqual({ type: 'vetsage' });
    expect(resolveNpcVisual('npc_dungeon_ghost', noTex)).toEqual({ type: 'vetsage' });
    expect(resolveNpcVisual('npc_magic_tower_archmage', noTex)).toEqual({ type: 'vetsage' });
  });
  it('guideは老人(elder)', () => {
    expect(resolveNpcVisual('npc_guide_north', noTex)).toEqual({ type: 'elder' });
  });
  it('smithは商人(merchant)', () => {
    expect(resolveNpcVisual('npc_kagane_smith', noTex)).toEqual({ type: 'merchant' });
  });
  it('未分類NPCは汎用町人(town)', () => {
    expect(resolveNpcVisual('npc_mystery_person', noTex)).toEqual({ type: 'town' });
  });
});

describe('非表示マーカー', () => {
  it('obj_fill等は非表示', () => {
    expect(resolveNpcVisual('obj_fill', noTex)).toEqual({ key: 'invisible' });
    expect(resolveNpcVisual('obj_statue_foot', noTex)).toEqual({ key: 'invisible' });
  });
  it('碑文・扉・結界マーカーも非表示', () => {
    expect(resolveNpcVisual('npc_dc_barrier_gate', noTex)).toEqual({ key: 'invisible' });
    expect(resolveNpcVisual('npc_north_crypt_inscription', noTex)).toEqual({ key: 'invisible' });
  });
});

describe('宝箱・採取アイテム', () => {
  it('chestは宝箱グラフィック', () => {
    expect(resolveNpcVisual('obj_chest_gold_500', noTex)).toEqual({ key: 'deco_treasure_chest' });
  });
  it('種・断章も宝箱グラフィック', () => {
    expect(resolveNpcVisual('obj_seed_hp', noTex)).toEqual({ key: 'deco_treasure_chest' });
    expect(resolveNpcVisual('obj_tome_arc_1', noTex)).toEqual({ key: 'deco_treasure_chest' });
  });
});

describe('id一致テクスチャ(hasTexture=true)', () => {
  it('npc_elder等はid自体をキーに使う', () => {
    expect(resolveNpcVisual('npc_casino_bunny', (k) => k === 'npc_casino_bunny')).toEqual({ key: 'npc_casino_bunny' });
  });
});

describe('DECO_REAL_IMAGEの健全性', () => {
  it('全エントリがdeco_プレフィックスの素材を指す', () => {
    for (const [objId, realKey] of Object.entries(DECO_REAL_IMAGE)) {
      expect(realKey.startsWith('deco_'), `${objId} → ${realKey}`).toBe(true);
    }
  });
});
