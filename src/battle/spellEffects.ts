import Phaser from 'phaser';
import type { SpellDef } from '../data/types';

// 旧版のplaySpellEffect()(index.html 2613行〜、属性別の色分けパーティクル+
// 詠唱の「溜め」演出)を移植したもの。旧版は数百行規模のCanvas演出(コズミック
// 背景差し替え等の最上位魔法専用演出も含む)だが、ここではPhaserの
// パーティクル+フラッシュ+カメラパンチで「属性ごとに見た目が変わる魔法効果が
// 実際に存在する」という核となる体験を忠実に再現する簡略版とする。

type Etype = 'heal' | 'fire' | 'ice' | 'lightning' | 'wind' | 'explosion' | 'dark' | 'buff' | 'debuff' | 'generic';

const ETYPE_COLOR: Record<Etype, number> = {
  heal: 0xfff2b0,
  fire: 0xff7a1a,
  ice: 0x7fd9ff,
  lightning: 0xfff066,
  wind: 0x7dffb8,
  explosion: 0xff5522,
  dark: 0x8a3fd6,
  buff: 0x7dffb8,
  debuff: 0xb85fd6,
  generic: 0xffffff,
};

// 旧版index.html 2627〜2629行のtier判定式をそのまま移植(src/audio/AudioManager.tsの
// spellTier()と同一ロジック。SE用とエフェクト用で重複するが依存を増やさないためここでも定義する)。
function spellTier(spell: SpellDef): number {
  const { id, mp, value } = spell;
  if (value >= 200 || mp >= 28 || /zun$|zoma$|mahyado|gon$|kuro$|naz$|zaorn$|deinn$|min$|ultima/.test(id)) return 4;
  if (value >= 100 || mp >= 16 || /ra$|zon$|behoma$|behoima$|begirama$/.test(id)) return 3;
  if (value >= 40 || mp >= 7 || /mi$|ma$|daruko|darko|behoimi$|imi$/.test(id)) return 2;
  return 1;
}

// 旧版index.html 2650〜2660行のetype判定をそのまま移植。
function elementType(spell: SpellDef): Etype {
  const id = spell.id.toLowerCase();
  const elem = (spell.element || '').toLowerCase();
  if (spell.type === 'heal' || /hoi|beho|zaorn|kiari|shana/.test(id) || (id.includes('zao') && !id.includes('zaorn'))) return 'heal';
  if (elem === 'fire' || id.includes('mera')) return 'fire';
  if (elem === 'ice' || id.includes('hya')) return 'ice';
  if (elem === 'lightning' || id.includes('gira') || id.includes('begi')) return 'lightning';
  if (elem === 'wind' || id.includes('bagi')) return 'wind';
  if (id.includes('io') || elem === 'explosion') return 'explosion';
  if (id.includes('doru') || id.includes('dol') || elem === 'dark') return 'dark';
  if (spell.type === 'support') return id === 'rukan' || id === 'manusa' ? 'debuff' : 'buff';
  return 'generic';
}

// ルカニ(守備低下)/マヌーサ(幻惑)は敵、スカラ/バイキルトは味方にかかる
// (旧版のBattleScene.castSpell()の分岐と同じ対象)。
export function isMonsterTargetedSpell(spell: SpellDef): boolean {
  return spell.type === 'attack' || spell.id === 'rukan' || spell.id === 'manusa';
}

export function playSpellEffect(scene: Phaser.Scene, spell: SpellDef, x: number, y: number): void {
  const etype = elementType(spell);
  const tier = spellTier(spell);
  const color = ETYPE_COLOR[etype];
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;

  const cam = scene.cameras.main;
  // 強力な魔法ほど発動前後にカメラをわずかに寄せて重みを出す(旧版のcameraPunch())。
  if (tier >= 3) {
    cam.zoom = 1;
    scene.tweens.add({
      targets: cam,
      zoom: tier >= 4 ? 1.06 : 1.03,
      duration: tier >= 4 ? 150 : 110,
      yoyo: true,
      ease: 'Sine.easeOut',
      onComplete: () => cam.setZoom(1),
    });
  }
  cam.flash(tier >= 4 ? 260 : tier >= 3 ? 200 : 140, r, g, b);

  const count = [14, 22, 34, 48][tier - 1];
  const spread = [36, 54, 74, 100][tier - 1];
  const life = [420, 560, 720, 900][tier - 1];

  if (scene.textures.exists('fx_particle')) {
    const emitter = scene.add.particles(x, y, 'fx_particle', {
      speed: { min: spread * 0.5, max: spread * 1.6 },
      angle: { min: 0, max: 360 },
      scale: { start: tier >= 4 ? 1.4 : 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: life,
      tint: color,
      blendMode: 'ADD',
    });
    emitter.explode(count, x, y);
    scene.time.delayedCall(life + 150, () => emitter.destroy());
  }

  // 詠唱魔法陣のフラッシュに相当する、中心から広がるリング。
  const ring = scene.add.circle(x, y, 6, color, 0.85).setBlendMode(Phaser.BlendModes.ADD).setDepth(50);
  scene.tweens.add({
    targets: ring,
    radius: spread * 1.5,
    alpha: 0,
    duration: life * 0.85,
    ease: 'Cubic.easeOut',
    onComplete: () => ring.destroy(),
  });
}
