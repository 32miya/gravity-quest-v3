import { ENTITY_DIALOGUE } from './entityDialogue';
import { NPC_DIALOGUE } from './npcDialogue';
import type { FieldMapDef, RawMapFile } from './types';

// 旧版を実機起動して集めた本物のマップデータ(public/data/maps.json)を
// 一度だけ読み込み、FieldMapDefへ変換してキャッシュするレジストリ。
// NPCの台詞は優先順位付きで実際のテキストを引く:
//   1. NPC_DIALOGUE — checkAction()を実機で直接叩いて収集した、そのid固有の
//      本物の台詞(複数ページの場合あり)。513件中207件をカバー。
//   2. ENTITY_DIALOGUE — 上記の個別分岐に該当しない場合に旧版自身が使う
//      汎用フォールバック台詞(externalEntitiesData由来、45件)。
//   3. どちらにも無い場合のみ、プレースホルダーの仮メッセージ。
class MapRegistryImpl {
  private raw: RawMapFile | null = null;
  private cache = new Map<string, FieldMapDef>();

  setRawData(raw: RawMapFile): void {
    this.raw = raw;
    this.cache.clear();
  }

  has(mapId: string): boolean {
    return !!this.raw && (mapId in this.raw || this.resolveAlias(mapId) !== null);
  }

  // 旧版のloadExternalData()と同じ緩いID解決(map_接頭辞の有無を吸収する)
  private resolveAlias(mapId: string): string | null {
    if (!this.raw) return null;
    if (this.raw[mapId]) return mapId;
    if (this.raw['map_' + mapId]) return 'map_' + mapId;
    if (mapId.startsWith('map_') && this.raw[mapId.slice(4)]) return mapId.slice(4);
    return null;
  }

  get(mapId: string): FieldMapDef | null {
    if (!this.raw) return null;
    const resolved = this.resolveAlias(mapId) ?? (this.raw[mapId] ? mapId : null);
    if (!resolved) return null;
    const cached = this.cache.get(resolved);
    if (cached) return cached;

    const entry = this.raw[resolved];
    const def: FieldMapDef = {
      id: entry.id,
      name: entry.name,
      widthTiles: entry.width,
      heightTiles: entry.height,
      tiles: entry.tiles,
      npcs: entry.npcs.map((n) => {
        const specific = NPC_DIALOGUE[n.id];
        const generic = ENTITY_DIALOGUE[n.id];
        const name = specific?.name ?? generic?.name ?? n.name;
        // NPC_DIALOGUEは実機表示をそのままキャプチャしたもので、【名前】表記の
        // 有無も含めて旧版と同一の見た目になっている。ENTITY_DIALOGUE/
        // プレースホルダーは名前表記が含まれていないため、ここで付与して揃える。
        const messages = specific?.messages ?? [`【${name}】\n${generic?.msg ?? '……。'}`];
        return { id: n.id, name, tileX: n.tileX, tileY: n.tileY, messages };
      }),
      exits: entry.exits,
      encounterMonsterIds: entry.encounters,
    };
    this.cache.set(resolved, def);
    return def;
  }
}

export const MapRegistry = new MapRegistryImpl();
