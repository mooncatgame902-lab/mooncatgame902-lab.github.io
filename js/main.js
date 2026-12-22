/* 啟動：縮放、預載、遊玩時間 */
(function () {
'use strict';
const st = document.getElementById('stage');
function fit() { const w = innerWidth, h = innerHeight, k = Math.min(w / 1600, h / 900); st.style.transform = `translate(${(w - 1600 * k) / 2}px,${(h - 900 * k) / 2}px) scale(${k})`; }
addEventListener('resize', fit); fit();
document.addEventListener('pointerdown', () => SND.init()); document.addEventListener('keydown', () => SND.init());
SND.set(UI.set.m, UI.set.s);
setInterval(() => { if (UI.meta && !document.hidden) UI.meta.stats.time += 5; }, 5000);
/* 預載：先載入人物比例，標題才能正確裁切頭像 */
const first = ['paper', 't_left', 't_right', 'skull', 'e_player', 'f_panel.png', 'f_btn.png', 'f_btnd.png'], heads = Object.values(DATA.ENEMIES).map(e => e.img);
const rest = [...new Set(['bg4', 'bg1', 'bg2', 'bg3', ...Object.values(DATA.STATUS).map(s => s[1]), ...Object.values(DATA.RELICS).map(r => r.img), ...Object.values(DATA.POTIONS).map(r => r.img), ...Object.values(DATA.EQUIP).map(r => r.img), ...Object.values(UI.NODE).map(n => 'n_' + n[0]), ...Object.values(CARD_ART).map(i => 'card/' + String(i).padStart(2, '0')), 'f_btnb.png', 'f_btnr.png', 'f_dark.png', 'f_slot.png', 'f_ribbon.png'])];
const ld = n => new Promise(r => { const i = new Image(); i.onload = () => { UI.RATIO[n] = i.naturalHeight / i.naturalWidth; r(); }; i.onerror = r; i.src = 'img/' + (n.includes('.') ? n : n + '.webp'); });
document.getElementById('screen').innerHTML = '<div class="page"><div class="col mid" style="inset:0"><h1 style="font-size:64px;letter-spacing:20px">輪迴尖塔</h1><p class="dim">載入中</p><div class="bar" style="width:360px;margin-top:12px"><i id="ldb" style="width:0;transition:width .2s"></i></div></div></div>';
let n = 0; const A = [...first, ...heads]; const tick = () => { const b = document.getElementById('ldb'); if (b) b.style.width = ++n / A.length * 100 + '%'; };
Promise.all([...A.map(x => ld(x).then(tick)), document.fonts ? Promise.race([document.fonts.load('900 20px "RT Serif"', '輪').then(() => Promise.all([document.fonts.load('500 20px "RT Sans"', '輪'), document.fonts.load('700 20px "RT Sans"', '輪')])), UI.sleep(4000)]).catch(() => { }) : 0]).then(() => { UI.title(); rest.reduce((p, x) => p.then(() => ld(x)), Promise.resolve()); });
addEventListener('beforeunload', e => { if (UI.combat && !UI.combat.over) { e.preventDefault(); e.returnValue = ''; } });
})();
