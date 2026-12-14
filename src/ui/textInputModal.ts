import Phaser from 'phaser';

// 名前入力/ふっかつのじゅもん入力用のモーダル。
// 以前はPhaserのDOM要素(scene.add.dom)で実装していたが、Phaser.Scale.FITの
// スケール・レターボックスのオフセットがDOM要素の配置に正しく反映されず、
// モーダルが画面中央より上寄りに表示される不具合があった(2026-12-14、ユーザー報告)。
// ここではゲーム描画領域(#app、キャンバスの親)の矩形を基準にした固定配置の
// HTMLオーバーレイにすることで、どの端末でもゲーム画面の中央に確実に表示する。
export function showTextInputModal(
  _scene: Phaser.Scene,
  message: string,
  defaultValue = '',
  maxLength?: number
): Promise<string | null> {
  return new Promise((resolve) => {
    // ゲーム描画領域(#app)。見つからなければ画面全体を基準にする。
    const appEl = document.getElementById('app') ?? document.body;
    const rect = appEl.getBoundingClientRect();

    // 画面全体を覆う半透明の背景(クリックでキャンセルはしない。誤操作防止)。
    const backdrop = document.createElement('div');
    backdrop.style.cssText = `
      position: fixed; inset: 0; z-index: 10000;
      background: rgba(0, 0, 0, 0.45);
      pointer-events: auto;
    `;

    const container = document.createElement('div');
    // #appの中央に固定配置する。
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    container.style.cssText = `
      position: fixed;
      left: ${centerX}px;
      top: ${centerY}px;
      transform: translate(-50%, -50%);
      width: ${Math.round(Math.min(rect.width, 420) * 0.84)}px;
      background: rgba(10, 10, 20, 0.97);
      border: 2px solid #ffe080;
      border-radius: 10px;
      padding: 20px 22px;
      box-sizing: border-box;
      font-family: sans-serif;
      display: flex;
      flex-direction: column;
      gap: 14px;
      z-index: 10001;
    `;

    const msgEl = document.createElement('div');
    msgEl.textContent = message;
    msgEl.style.cssText = `
      color: #ffffff;
      font-size: 16px;
      white-space: pre-line;
      text-align: center;
      line-height: 1.6;
    `;
    container.appendChild(msgEl);

    const input = document.createElement('input');
    input.type = 'text';
    input.value = defaultValue;
    if (maxLength) input.maxLength = maxLength;
    input.style.cssText = `
      font-size: 18px;
      padding: 10px 12px;
      border-radius: 6px;
      border: 1px solid #ffe080;
      background: #ffffff;
      color: #000000;
      text-align: center;
      box-sizing: border-box;
      width: 100%;
    `;
    container.appendChild(input);

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display: flex; gap: 12px; justify-content: center;';
    const okBtn = document.createElement('button');
    okBtn.textContent = 'けってい';
    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = 'やめる';
    [okBtn, cancelBtn].forEach((btn) => {
      btn.style.cssText = `
        font-size: 16px;
        padding: 10px 22px;
        border-radius: 6px;
        border: 1px solid #ffffff;
        background: rgba(255,255,255,0.15);
        color: #ffffff;
        cursor: pointer;
      `;
    });
    btnRow.appendChild(okBtn);
    btnRow.appendChild(cancelBtn);
    container.appendChild(btnRow);

    backdrop.appendChild(container);
    document.body.appendChild(backdrop);

    const finish = (value: string | null) => {
      backdrop.remove();
      resolve(value);
    };

    okBtn.addEventListener('click', () => finish(input.value));
    cancelBtn.addEventListener('click', () => finish(null));
    input.addEventListener('keydown', (e) => {
      // Phaserのシーンキーボードへ矢印キー等が伝播して裏でカーソルが動かないよう、
      // モーダル操作中は伝播を止める。
      e.stopPropagation();
      if (e.key === 'Enter') finish(input.value);
      else if (e.key === 'Escape') finish(null);
    });

    input.focus();
    input.select();
  });
}
