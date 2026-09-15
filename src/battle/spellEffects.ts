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

// 「一瞬すぎて何が起きたか分からない」という実機フィードバックへの対応。
// 旧版もawait hitStop()+await playSpellEffect()で「溜め→発動」を挟んでから
// 結果メッセージを表示していた(index.html 2646〜2647行)。ここでも同じく
// 着弾点に予告のリングを一拍置いてから本エフェクトを出し、全体の尺も
// 読み取れる長さまで伸ばす。onCompleteはエフェクトが完全に終わった
// タイミングで呼ばれ、呼び出し側(BattleScene)はこれを待ってから
// ダメージ数値やHP減少を反映することで、「効果が見えてから結果が出る」
// 順序を保証する。
export function playSpellEffect(scene: Phaser.Scene, spell: SpellDef, x: number, y: number, onComplete?: () => void): void {
  const etype = elementType(spell);
  const tier = spellTier(spell);
  const color = ETYPE_COLOR[etype];
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;

  const windup = [220, 260, 320, 380][tier - 1];
  const count = [16, 26, 40, 56][tier - 1];
  const spread = [40, 60, 84, 112][tier - 1];
  const life = [650, 850, 1050, 1300][tier - 1];

  // 溜め: 着弾点にリングが一瞬で収束していく予告演出。何かが起きる直前だと
  // 分かるようにしてから本エフェクトへ繋げる。tweenのonCompleteから直接
  // 本エフェクトへ繋ぐことで、別系統のdelayedCallと競合して破棄済み
  // オブジェクトのプロパティを更新しようとする競合状態を避ける。
  const chargeRing = scene.add.circle(x, y, spread * 0.9, color, 0).setStrokeStyle(2, color, 0.9).setDepth(49);
  scene.tweens.add({
    targets: chargeRing,
    radius: 5,
    alpha: 1,
    duration: windup,
    ease: 'Sine.easeIn',
    onComplete: () => {
      chargeRing.destroy();
      const cam = scene.cameras.main;
      // 強力な魔法ほど発動時にカメラをわずかに寄せて重みを出す(旧版のcameraPunch())。
      if (tier >= 3) {
        cam.zoom = 1;
        scene.tweens.add({
          targets: cam,
          zoom: tier >= 4 ? 1.07 : 1.04,
          duration: tier >= 4 ? 180 : 130,
          yoyo: true,
          ease: 'Sine.easeOut',
          onComplete: () => cam.setZoom(1),
        });
      }
      cam.flash(tier >= 4 ? 320 : tier >= 3 ? 260 : 200, r, g, b);

      if (scene.textures.exists('fx_particle')) {
        const emitter = scene.add.particles(x, y, 'fx_particle', {
          speed: { min: spread * 0.5, max: spread * 1.6 },
          angle: { min: 0, max: 360 },
          scale: { start: tier >= 4 ? 1.7 : 1.15, end: 0 },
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
        radius: spread * 1.6,
        alpha: 0,
        duration: life,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });

      scene.time.delayedCall(life, () => onComplete?.());
    },
  });
}
