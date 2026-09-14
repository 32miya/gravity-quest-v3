// 旧版の仮想コントローラー(index.html #gamepad、pressBtn()/releaseBtn()/
// simKey())を移植したもの。モバイル(タッチ操作)でキーボードが無い環境でも
// 遊べるよう、画面下部に常設のD-pad(方向キー)とA/Bボタンを表示する。
// v3はPhaser側でwindowのKeyboardEventを購読しているため、ここでは実際の
// KeyboardEventを合成してdispatchすることで、既存のキー入力処理
// (FieldScene/BattleScene/TitleSceneのkeyboard.on('keydown-...'))を
// そのまま再利用する。
const ARROW_REPEAT_MS = 150;

// Phaser(3.90)のKeyboardManagerはevent.key/codeではなくevent.keyCodeで
// キーを識別しているため、`new KeyboardEvent()`だけではkeyCodeが0のままで
// 一切反応しない(実機検証で判明した不具合)。旧版がsimKey()内でkeyCodeを
// 明示的に持つイベントを合成していたのと同じく、ここでも明示的に指定する。
const KEY_CODES: Record<string, number> = {
  ArrowUp: 38,
  ArrowDown: 40,
  ArrowLeft: 37,
  ArrowRight: 39,
  Enter: 13,
  Escape: 27,
};

function dispatchKey(type: 'keydown' | 'keyup', key: string): void {
  const keyCode = KEY_CODES[key] ?? 0;
  const event = new KeyboardEvent(type, { key, code: key, keyCode, which: keyCode, bubbles: true, cancelable: true });
  window.dispatchEvent(event);
}

export function initVirtualGamepad(): void {
  const pressed = new Set<string>();
  let arrowRepeatTimer: number | null = null;

  const arrowKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

  const stopArrowRepeat = () => {
    if (arrowRepeatTimer !== null) {
      window.clearInterval(arrowRepeatTimer);
      arrowRepeatTimer = null;
    }
  };

  const press = (key: string) => {
    if (pressed.has(key)) return;
    pressed.add(key);
    dispatchKey('keydown', key);
    if (arrowKeys.includes(key) && arrowRepeatTimer === null) {
      // 旧版のpressBtn()と同じ「押しっぱなしで移動キーを一定間隔で再送」する挙動。
      arrowRepeatTimer = window.setInterval(() => {
        const held = arrowKeys.find((k) => pressed.has(k));
        if (held) dispatchKey('keydown', held);
        else stopArrowRepeat();
      }, ARROW_REPEAT_MS);
    }
  };

  const release = (key: string) => {
    if (!pressed.has(key)) return;
    pressed.delete(key);
    dispatchKey('keyup', key);
    if (arrowKeys.every((k) => !pressed.has(k))) stopArrowRepeat();
  };

  document.querySelectorAll<HTMLElement>('#gamepad [data-key]').forEach((el) => {
    const key = el.dataset.key;
    if (!key) return;
    const onDown = (e: Event) => {
      e.preventDefault();
      press(key);
    };
    const onUp = (e: Event) => {
      e.preventDefault();
      release(key);
    };
    el.addEventListener('mousedown', onDown);
    el.addEventListener('touchstart', onDown, { passive: false });
    el.addEventListener('mouseup', onUp);
    el.addEventListener('touchend', onUp);
    el.addEventListener('mouseleave', onUp);
    el.addEventListener('touchcancel', onUp);
  });
}
