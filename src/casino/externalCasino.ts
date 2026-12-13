// 旧版のeventCasino()(npc_casino_bunnyが起動するカジノ)を移植したもの。
// 旧版は外部UGCプラットフォーム(gravity.place)から実行時に取得したゲームを
// その場でiframe埋め込みしていたが、実行時に外部の未検証コードを取得して
// 実行する形は安全上望ましくないため、実際に配信されていたゲーム本体
// (「GRALER PERFECT MOBILE VER」というスロットマシン、外部API通信は
// 一切行わない自己完結型)を一度取得して検証し、画像もローカルへ保存した
// 上でpublic/assets/casino/graler.htmlとしてこのリポジトリに同梱している。
// これにより、他の全アセット(モンスター画像・音源等)と同じく「実データを
// 一度取得しローカル資産化してCDN依存を解消する」という一貫した方針を保ちつつ、
// 見た目・遊び心地は旧版と全く同じものを提供する。
//
// 所持金の同期は、実際のゲーム内DOM構造(#credit-val要素とcredits変数)を
// 確認した上で、その要素を対象にしたMutationObserver + 変数ポーリングの
// 二重の仕組みで検出し、postMessageで親(v3側)に伝える。

import { assetUrl } from '../util/assetManifest';

const CASINO_LOCAL_PATH = 'assets/casino/graler.html';
const CASINO_GAME_H = 900;
const CASINO_BAR_H = 44;

interface CasinoMessage {
  type?: string;
  gold?: number;
}

export function openExternalCasino(initialGold: number, onGoldChange: (gold: number) => void, onClose: (finalGold: number) => void): void {
  void (async () => {
    let casinoSrc = CASINO_LOCAL_PATH;
    try {
      const res = await fetch(assetUrl(CASINO_LOCAL_PATH));
      let casinoHtml = await res.text();
      const initG = initialGold;
      // ゲーム内の所持金変数(credits)の初期値をプレイヤーの実際の所持金に置き換える。
      casinoHtml = casinoHtml.replace(/let credits = 1000;/, `let credits = ${initG};`);
      casinoHtml = casinoHtml.replace('id="credit-val">1000<', `id="credit-val">${initG}<`);
      // blob:URLで開いたドキュメントはルート相対パス("/foo")を解決できないため、
      // 実際のオリジンを指す<base>タグを注入して画像パスが正しく解決されるようにする。
      const baseTag = `<base href="${window.location.origin}/">`;
      const injectionScript = `<script>
                window._sG=${initG};
                const _rG=(v)=>{if(typeof v==='number'&&!isNaN(v)&&v!==window._sG){window._sG=v;window.parent.postMessage({type:'syncGold',gold:v},'*');}};
                window.addEventListener('DOMContentLoaded',()=>{
                    const el=document.getElementById('credit-val');
                    if(el){
                        const sync=()=>{const n=parseInt(el.textContent,10);if(!isNaN(n))_rG(n);};
                        new MutationObserver(sync).observe(el,{childList:true,characterData:true,subtree:true});
                        sync();
                    }
                });
                setInterval(()=>{try{const v=eval('credits');if(typeof v==='number')_rG(v);}catch(e){}},500);
                window.addEventListener('message',e=>{if(e.data&&e.data.type==='initCasino')window._sG=e.data.gold;});
                (function(){var _o=localStorage.setItem.bind(localStorage);localStorage.setItem=function(k,v){_o(k,v);var n=parseInt(v,10);if(!isNaN(n))_rG(n);};})();
            <\/script>`;
      casinoHtml = casinoHtml.replace('<head>', `<head>\n${baseTag}\n${injectionScript}`);
      const blob = new Blob([casinoHtml], { type: 'text/html' });
      casinoSrc = URL.createObjectURL(blob);
    } catch (e) {
      console.error('Casino local load failed:', e);
    }

    let currentGold = initialGold;
    const vH = window.innerHeight;
    const casinoScale = Math.min(1, vH / CASINO_GAME_H);

    const overlay = document.createElement('div');
    overlay.id = 'casino-overlay';
    overlay.style.cssText = `position:fixed;top:0;left:0;width:100%;height:${vH}px;background-color:#000;z-index:9999;`;

    const iframe = document.createElement('iframe');
    iframe.src = casinoSrc;
    iframe.style.cssText = `position:absolute;top:0;left:0;width:100%;height:${CASINO_GAME_H}px;border:none;background-color:#000;z-index:10000;overflow:hidden;`;
    iframe.setAttribute('scrolling', 'no');
    if (casinoScale < 1) {
      iframe.style.transform = `scale(${casinoScale})`;
      iframe.style.transformOrigin = 'top center';
    }

    const topBar = document.createElement('div');
    topBar.style.cssText = `position:absolute;top:0;left:0;right:0;height:${CASINO_BAR_H}px;background-color:rgba(34,34,34,0.92);border-bottom:2px solid #fff;display:flex;justify-content:space-between;align-items:center;padding:0 15px;box-sizing:border-box;z-index:10001;pointer-events:auto;`;

    const goldDisplay = document.createElement('div');
    goldDisplay.innerText = `所持金: ${currentGold} G`;
    goldDisplay.style.cssText = "color:#ff0;font-weight:bold;font-family:'Courier New',monospace;";

    const closeBtn = document.createElement('div');
    closeBtn.innerText = 'カジノを出る';
    closeBtn.style.cssText =
      'font-size:14px;padding:5px 15px;min-height:30px;display:flex;align-items:center;justify-content:center;background:#446;color:#fff;border-radius:6px;cursor:pointer;';

    let closed = false;
    const closeCasino = () => {
      if (closed) return;
      closed = true;
      window.removeEventListener('message', messageHandler);
      overlay.remove();
      if (casinoSrc.startsWith('blob:')) URL.revokeObjectURL(casinoSrc);
      onClose(currentGold);
    };
    closeBtn.onclick = closeCasino;

    topBar.appendChild(goldDisplay);
    topBar.appendChild(closeBtn);
    overlay.appendChild(iframe);
    overlay.appendChild(topBar);
    document.body.appendChild(overlay);

    const messageHandler = (e: MessageEvent<CasinoMessage>) => {
      if (e.source !== iframe.contentWindow) return;
      const data = e.data;
      if (!data) return;
      if (data.type === 'syncGold' && typeof data.gold === 'number' && isFinite(data.gold)) {
        currentGold = Math.max(0, Math.floor(data.gold));
        goldDisplay.innerText = `所持金: ${currentGold} G`;
        onGoldChange(currentGold);
      }
    };
    window.addEventListener('message', messageHandler);

    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow?.postMessage({ type: 'initCasino', gold: currentGold }, '*');
      }, 500);
    };
  })();
}
