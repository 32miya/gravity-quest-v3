import { GameState } from '../state/GameState';
import type { TownNpc } from './types';

// 偽王討伐編クリア後、旧版が_placeNpc()で実行時に各マップへ動的追加していた
// 専用NPC(index.html 7271〜7273/7423〜7425/8110〜8112行付近)。
// v3のマップデータ(public/data/maps.json)は旧版を実機起動して抽出した
// スナップショットのため、この動的追加はflag成立前の状態しか捉えておらず、
// 座標が含まれていない。そのため、旧版の_placeNpc()/_npcOk()/_npcWalk()
// (プレイヤーの通行判定と同じ壁判定+隣接NPC/出口を避けるスパイラル探索)を
// 実際のマップタイル/NPC配置データに対してそのまま走らせて座標を算出し直した
// (捏造ではなく、実アルゴリズム+実マップデータからの再導出)。
// npc_2nd_survivor(退役騎士ガリード)は旧版の静的マップデータ内に既に
// 実座標(map_town_01の56,30)として存在するため、この一覧には含めない。
export function getPostgameNpcs(mapId: string): TownNpc[] {
  const state = GameState.instance;
  const result: TownNpc[] = [];

  if (mapId === 'map_town_01') {
    // 異世界の旅人(npc_sub_2ndloop)。旧版は座標を(9,6)に固定していた
    // (index.html 8111行: mapCopy.npcs["9,6"] = {...})。
    if (state.flags.flag_2nd_maou_cleared && !state.flags.flag_beaten_secret_boss) {
      result.push({ id: 'npc_sub_2ndloop', name: '異世界の旅人', tileX: 9, tileY: 6, messages: [] });
    }
  }

  if (mapId === 'map_town_02' && state.flags.flag_2nd_maou_cleared) {
    result.push({ id: 'npc_2nd_village_elder', name: '語り部の老婦', tileX: 6, tileY: 1, messages: [] });
  }

  if (mapId === 'map_dharma_temple_north' && state.flags.flag_2nd_maou_cleared) {
    result.push({ id: 'npc_2nd_oracle', name: '予言の修道女', tileX: 14, tileY: 13, messages: [] });
  }

  return result;
}
