/* 戰鬥畫面：接收引擎事件，負責動畫、手牌與輸入 */
(function () {
'use strict';
const D = DATA, E = ENGINE, { $, $$, el, img, face, sleep, click } = UI;
const GY = 566, PX = 330; let C, root, units, cards, sel, drag, choose, logs, speedK = 1, hov = null, alive = 0;
const T = ms => sleep(ms * UI.set.speed);

/* ── 粒子 ── */
const FXC = window.FXC = (() => { let cx, P = [], on = 0, last = 0; const run = t => { const dt = Math.min(.04, (t - last) / 1000); last = t; cx.clearRect(0, 0, 1600, 900); P = P.filter(p => (p.l -= dt) > 0); for (const p of P) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= .985; cx.globalAlpha = Math.min(1, p.l / p.m * 1.6); cx.fillStyle = p.c; cx.beginPath(); if (p.k === 'line') { cx.lineWidth = p.r * .6; cx.strokeStyle = p.c; cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); cx.stroke(); } else { cx.arc(p.x, p.y, p.r * (p.k === 'smoke' ? 2 - p.l / p.m : p.l / p.m * .6 + .4), 0, 7); cx.fill(); } } cx.globalAlpha = 1; if (P.length) requestAnimationFrame(run); else on = 0; };
  const go = () => { if (!cx) cx = $('#fx').getContext('2d'); if (!on) { on = 1; last = performance.now(); requestAnimationFrame(run); } };
  return { burst(x, y, n, cs, sp = 6, o = {}) { for (let i = 0; i < n && P.length < 500; i++) { const a = o.a !== undefined ? o.a + (Math.random() - .5) * (o.w || 1) : Math.random() * 6.28, v = sp * 40 * (.3 + Math.random()); const m = (o.l || .7) * (.6 + Math.random() * .7); P.push({ x: x + (Math.random() - .5) * (o.sx || 20), y: y + (Math.random() - .5) * (o.sy || 20), vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), g: o.g === undefined ? 620 : o.g, r: (o.r || 4) * (.5 + Math.random()), c: cs[i % cs.length], l: m, m, k: o.k }); } go(); } }; })();
const BLOOD = ['#9a2f25', '#6f1c16', '#b8473a'], STEEL = ['#f4e6bd', '#dfe7ea', '#8fb0c4'];

UI.battle = async () => {
  const r = UI.run, p = r.pending; const me = ++alive; UI.meta.foes = UI.meta.foes || {}; units = new Map(); cards = new Map(); sel = drag = choose = null; logs = []; speedK = UI.set.speed;
  C = UI.combat = new E.Combat(r, p.e, p.tier, io); const c = C; root = UI.screen(`<div class="battle" style="background-image:url(img/${D.ACTS[r.act].bg}.webp)">${UI.topbar()}<div class="relics">${r.relics.map(n => `<div class="rl" data-n="${n}" ${UI.relicTip(n)}>${img(D.RELICS[n].img, 42, 42)}</div>`).join('')}</div>
  <div class="track"><div class="ln"></div><div class="fl">行動</div></div><div class="fc" id="fc"></div>
  <div class="vital" style="left:92px" ${UI.tip('飽食度', '70 以上：每回合能量 +1。低於 30：能量 -1。')}><i id="vf" style="background:#c79a4a"></i><span>飽食</span></div><div class="vital" style="left:128px" ${UI.tip('口渴值', '70 以上：每回合多抽 1 張牌。低於 30：能量 -1。')}><i id="vw" style="background:#6d9ab5"></i><span>口渴</span></div>
  <div id="units"></div><div class="energy" id="en" ${UI.tip('能量', '打出卡牌所需的資源，每回合重新計算。')}></div><div class="mana" id="mana" ${UI.tip('魔力', '魔法牌所需的資源。每回合恢復等同智力的魔力。')}></div>
  <button class="pile" id="pd" style="left:36px;top:780px" ${UI.tip('抽牌堆（A）', '點擊檢視，順序已打亂。')}><div class="bk">0</div>抽牌堆</button><button class="pile exh" id="pe" style="right:126px;top:780px" ${UI.tip('消耗牌堆（D）', '這場戰鬥不會再出現的牌。')}><div class="bk">0</div>消耗</button><button class="pile dis" id="ps" style="right:26px;top:780px" ${UI.tip('棄牌堆（S）', '抽牌堆用盡時洗回。')}><div class="bk">0</div>棄牌堆</button>
  <button class="btn r endt" id="et" disabled>結束回合</button><div class="hand" id="hand"></div><div class="logbox" id="lb" style="display:none"></div></div>`);
  UI.bindTop(); build(); sync(); click('#et', endTurn); click('#pd', () => UI.viewPile('抽牌堆', C.drawPile, '顯示順序不代表抽牌順序')); click('#ps', () => UI.viewPile('棄牌堆', C.discardPile)); click('#pe', () => UI.viewPile('消耗牌堆', C.exhaustPile));
  const boss = p.tier === 'BOSS'; SND.music(boss ? 'boss' : p.tier === '菁英' ? 'boss' : 'battle'); if (boss) SND.play('boss'); banner(boss ? p.e[0] : p.tier === '菁英' ? '強敵' : '戰鬥開始', boss); await T(boss ? 1500 : 800);
  if (me !== alive || c.dead) return; const res = await c.start(); if (c.dead || me !== alive) return;
  for (const e of c.enemies) if (!e.fled) UI.meta.foes[e.key] = (UI.meta.foes[e.key] || 0) + 1;
  if (res === 'win') { SND.play('win'); banner('勝利', false); if (c.dmgTaken === 0 && p.tier !== '小怪') UI.ach('flawless'); if (boss) UI.ach('boss1'); await T(1200); if (c.dead) return; r.pending = { type: 'reward', data: E.victory(r, p.tier, { bonus: p.bonus }) }; UI.save(); UI.go(UI.reward); }
  else { await T(1300); if (c.dead) return; UI.finish(false); }
};
function banner(t, long) { const b = el(`<div class="banner ${long ? 'long' : ''} ${t === '你的回合' ? 'thin' : ''}">${t}</div>`); root.append(b); setTimeout(() => b.remove(), long ? 2200 : 1150); }

/* ── 單位 ── */
const SPOT = [[1130], [980, 1320], [880, 1130, 1385], [830, 1040, 1250, 1450]];
function build() {
  const box = $('#units'); const es = C.enemies; const n = es.length; const scale = n >= 4 ? .78 : n === 3 ? .88 : 1;
  if (!units.has(C.p)) units.set(C.p, unit(C.p, PX, 'e_player', 300, box));
  es.forEach((e, i) => { const x = (SPOT[n - 1] || SPOT[3])[i]; let u = units.get(e); if (!u) { const h = Math.round(e.d.h * (e.d.tier === 'BOSS' ? 1 : scale)); u = unit(e, x, e.d.img, h, box, e.d.float); units.set(e, u); if (C.turn) u.el.classList.add('new'); const sp = $('.sp', u.el); sp.onpointerenter = () => { if (sel || drag) aim(e); }; sp.onpointerleave = () => { if (sel || drag) aim(null); }; sp.onclick = () => clickEnemy(e); } u.x = x; u.el.style.left = x + 'px'; u.el.style.transition = 'left .4s'; });
  for (const [k, u] of units) if (!k.isP && !es.includes(k)) { u.el.remove(); units.delete(k); }
  const tr = $('.track'); $$('.tk', tr).forEach(x => x.remove()); for (const [k, u] of units) { u.tk = el(face(k.isP ? 'e_player' : k.d.img, 44, 'tk ' + (k.isP ? 'p' : 'en'))); tr.append(u.tk); }
}
function unit(o, x, im, h, box, fl) {
  const w = Math.max(150, Math.min(230, h * .62)); const e = el(`<div class="unit ${fl ? 'float' : ''}" style="left:${x}px;top:${GY - (fl ? 22 : 0)}px"><div class="sh" style="width:${h * .72}px;margin-top:${fl ? 22 : 0}px"></div><div class="sp">${img(im, 0, h)}</div><div class="hp" style="width:${w}px;margin-top:${fl ? 22 : 0}px"><u></u><i></i><span></span></div><div class="blk" style="left:${-w / 2 - 28}px;margin-top:${fl ? 22 : 0}px;display:none"></div>${o.isP ? '' : `<div class="nmz" style="margin-top:${fl ? 22 : 0}px">${o.key}</div>`}<div class="sts" style="top:${(o.isP ? 44 : 66) + (fl ? 22 : 0)}px"></div>${o.isP ? '' : `<div class="int" style="top:${Math.max(-h - 56, 128 - GY)}px"></div>`}</div>`); box.append(e); return { el: e, h, x, fl };
}
const INT = { atk: 'sword', def: 'shield', heal: 'heart', steal: 'dagger', sum: 'skull' };
function sync() {
  if (!C || !root.isConnected) return; const c = C, p = c.p;
  for (const [o, u] of units) {
    const e = u.el, pct = Math.max(0, o.hp / o.maxHp * 100) + '%'; $('.hp i', e).style.width = pct; $('.hp u', e).style.width = pct; $('.hp span', e).textContent = `${Math.max(0, o.hp)}/${o.maxHp}`; $('.hp', e).classList.toggle('arm', o.block > 0); const b = $('.blk', e); b.style.display = o.block > 0 ? 'grid' : 'none'; b.textContent = o.block;
    const key = JSON.stringify(o.st) + (c.f.trap || ''); if (u.key !== key) { u.key = key; $('.sts', e).innerHTML = Object.keys(o.st).filter(k => o.st[k]).map(k => { let t = UI.stTip(k, o.st[k]); if (k === '陷阱') t = t.replace('被標記類型', `<b>${c.f.trap}</b>類型`.replace(/"/g, '&quot;')); return `<div class="stx ${D.STATUS[k][0]}" ${t}>${img(D.STATUS[k][1], 28, 28)}<b>${o.st[k]}</b></div>`; }).join(''); }
    if (!o.isP) { e.classList.toggle('dead', o.hp <= 0); if (o.hp > 0) { const it = c.intent(o), k2 = JSON.stringify(it); if (u.ik !== k2) { u.ik = k2; const d = $('.int', e); d.className = 'int ' + (it.some(x => x.k === 'atk') ? 'atk' : ''); d.innerHTML = it.slice(0, 4).map(x => `${img(INT[x.k] || (D.STATUS[x.n] || [])[1] || 'gem_y', 34, 34, 'object-fit:contain')}${x.k === 'atk' ? `<span>${x.v}${x.x > 1 ? `×${x.x}` : ''}</span>` : x.v ? `<small>${x.v}</small>` : ''}`).join(''); } const tip = `<h4>${o.key}</h4><b>意圖</b>　${c.intentText(o)}${o.stolen ? `<br><b>持有贓物</b>　${o.stolen.n}` : ''}<i>${o.d.trait}<br>敏捷 ${c.stat('敏捷', o)}</i>`; $('.sp', e).dataset.tip = tip; $('.int', e).dataset.tip = tip; } }
    else $('.sp', e).dataset.tip = `<h4>${UI.run.branch || '戰士'}</h4>力量 ${c.stat('力量')}・敏捷 ${c.stat('敏捷')}・體質 ${c.stat('體質')}<br>意志 ${c.stat('意志')}・智力 ${c.stat('智力')}・武器 +${c.weapon()}${UI.run.branch ? `<i>${D.BRANCH[UI.run.branch].pas}</i>` : ''}`;
    if (u.tk) { u.tk.style.left = Math.min(100, o.pos) * 6.4 + 'px'; u.tk.style.display = o.hp > 0 ? '' : 'none'; u.tk.classList.toggle('act', c.cur === o); }
  }
  $('#vf').style.height = p.food + '%'; $('#vw').style.height = p.water + '%'; $('#thp').textContent = `${p.hp}/${p.maxHp}`; $('#en').textContent = `${c.energy}/${c.energyMax || 0}`; $('#en').classList.toggle('z', !c.energy);
  const mg = UI.run.branch === '魔劍士' || c.p.mana < 50 || [...c.hand, ...c.drawPile].some(k => D.CARDS[k.n].mana); $('#mana').style.display = mg ? '' : 'none'; $('#mana').innerHTML = `魔力 ${p.mana}/${p.maxMana}<div class="bar"><i style="width:${p.mana / p.maxMana * 100}%"></i></div>`;
  $('#pd .bk').textContent = c.drawPile.length; $('#ps .bk').textContent = c.discardPile.length; $('#pe .bk').textContent = c.exhaustPile.length;
  const peek = UI.run.relics.includes('手鏡') && c.drawPile[c.drawPile.length - 1]; $('#pd').dataset.tip = `<h4>抽牌堆（A）</h4>${peek ? `手鏡：下一張是 <b>${peek.n}${peek.u ? '＋' : ''}</b>` : '點擊檢視，順序已打亂。'}`;
  const f = c.forecast(7); const fk = f.map(a => a.isP ? 'p' : a.uid).join(); if ($('#fc').dataset.k !== fk) { $('#fc').dataset.k = fk; $('#fc').innerHTML = '<span>接下來</span>' + f.map(a => face(a.isP ? 'e_player' : a.d.img, 30, a.isP ? 'p' : 'en')).join(''); }
  const act = c.phase === 'player' && !c.busy; const et = $('#et'); et.disabled = !act; et.classList.toggle('glow', act && !c.hand.some(k => !c.can(k)));
}

/* ── 手牌 ── */
function cardEl(k) { let e = cards.get(k.id); if (!e) { e = UI.card(k, C); e.classList.add('new'); e.style.transform = 'translate(20px,760px) scale(.3) rotate(-20deg)'; e.style.opacity = 0; cards.set(k.id, e); $('#hand').append(e); e.onpointerdown = ev => down(ev, k); e.onpointerenter = () => { if (!drag && !sel) { hov = k; lay(); } }; e.onpointerleave = () => { if (hov === k) { hov = null; lay(); } }; UI.see(k); void e.offsetWidth; } return e; }
function fresh(e, k, t) { const n = UI.card(k, C, t); $('.tx', e).innerHTML = $('.tx', n).innerHTML; $('.tx', e).className = $('.tx', n).className; const co = $('.co', e); co.className = $('.co', n).className + (C.can(k) === '能量不足' ? ' no' : ''); co.innerHTML = $('.co', n).innerHTML; }
function lay() {
  const H = C.hand, n = H.length, gap = Math.min(138, 900 / Math.max(1, n)), hi = hov ? H.indexOf(hov) : -1; const act = C.phase === 'player' && !C.busy;
  for (const [id, e] of cards) if (!H.some(k => k.id === id) && !e.classList.contains('out')) fly(e, id, 'dis');
  H.forEach((k, i) => { const e = cardEl(k); if (drag && drag.k === k && drag.moved && !drag.arrow) return; const m = i - (n - 1) / 2; let x = 800 + m * gap - 78, y = 674 + m * m * Math.min(2.6, 26 / Math.max(1, n)), r = m * Math.min(2.4, 22 / Math.max(1, n)), s = 1; const on = i === hi || (sel && sel.k === k) || (drag && drag.k === k); if (on) { y = 652; r = 0; s = 1.36; if (sel || drag) { y = 676; s = 1.16; } } else if (hi >= 0) x += (i < hi ? -1 : 1) * 32 * Math.max(.3, 1 - Math.abs(i - hi) * .3); e.style.opacity = 1; e.style.transform = `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`; e.style.zIndex = on ? 39 : 14 + i; e.classList.toggle('hov', !!on); e.classList.toggle('un', act && !!C.can(k) && !choose); e.classList.toggle('ok', act && !C.can(k) && !choose); e.classList.toggle('pick2', !!choose && choose.sel.includes(k)); });
}
function refresh() { for (const k of C.hand) { const e = cards.get(k.id); if (e) fresh(e, k); } }
function fly(e, id, to) { e.classList.add('out'); cards.delete(id); const P = { dis: [1440, 750, .3, 30], exh: [1340, 740, .3, 0], up: [722, 300, .9, 0] }[to] || [1440, 750, .3, 30]; e.style.zIndex = 41; e.style.transitionDuration = '.3s'; e.style.transform = `translate(${P[0]}px,${P[1]}px) rotate(${P[3]}deg) scale(${P[2]})`; e.style.opacity = 0; setTimeout(() => e.remove(), 320); }

/* ── 輸入 ── */
const pt = ev => { const s = $('#stage').getBoundingClientRect(), k = s.width / 1600; return [(ev.clientX - s.left) / k, (ev.clientY - s.top) / k]; };
const needs = k => D.CARDS[k.n].target === 'enemy';
function down(ev, k) {
  if (ev.button) return; ev.preventDefault(); UI.hideTip(); if (choose) return pickHand(k); if (C.phase !== 'player' || C.busy) return; if (sel && sel.k === k) return cancel(); const why = C.can(k); if (why) { UI.toast(why); SND.play('debuff'); return; } cancel();
  const [x, y] = pt(ev); drag = { k, x, y, moved: false, arrow: needs(k) }; UI.dragging = 1; hov = k; lay();
}
document.addEventListener('pointermove', ev => {
  if (!C || !UI.combat) return; const [x, y] = pt(ev); if (sel) { arrow(x, y); return; } if (!drag) return; if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) > 10) drag.moved = true; if (!drag.moved) return;
  if (drag.arrow) { arrow(x, y); targets(drag.k); const u = under(ev); aim(u); } else { const e = cards.get(drag.k.id); if (e) { e.classList.add('drag'); e.style.zIndex = 40; e.style.transform = `translate(${x - 78}px,${y - 110}px) scale(${y < 640 ? 1.12 : 1})`; } }
});
const under = ev => { for (const t of document.elementsFromPoint(ev.clientX, ev.clientY)) { const u = t.closest && t.closest('.unit'); if (u) for (const [o, x] of units) if (x.el === u && !o.isP && o.hp > 0) return o; } return null; };
document.addEventListener('pointerup', ev => {
  UI.dragging = 0; if (!drag || !C) return; const d = drag; drag = null; const e = cards.get(d.k.id); if (e) e.classList.remove('drag'); const [, y] = pt(ev);
  if (d.moved) { $('#arrow').innerHTML = ''; targets(null); if (d.arrow) { const t = under(ev); if (t) return go(d.k, t); } else if (y < 640) return go(d.k, null); hov = null; lay(); return; }
  if (d.arrow) { sel = { k: d.k }; hov = null; targets(d.k); lay(); const [x, y2] = pt(ev); arrow(x, y2); } else go(d.k, null);
});
document.addEventListener('contextmenu', ev => { if (UI.combat) { ev.preventDefault(); cancel(); } });
function cancel() { sel = null; drag = null; hov = null; $('#arrow').innerHTML = ''; targets(null); if (C && root.isConnected) lay(); }
function targets(k) { for (const [o, u] of units) if (!o.isP) { const ok = k && o.hp > 0; u.el.classList.toggle('tgt', !!(ok && C.validTarget(k, o))); u.el.classList.toggle('no', !!(ok && !C.validTarget(k, o))); if (!k) u.el.classList.remove('aim'); } }
function aim(e) { const k = (sel || drag || {}).k; if (UI._aim === e) return; UI._aim = e; for (const [o, u] of units) u.el.classList.toggle('aim', o === e && !!k); if (k && k.n) { const ce = cards.get(k.id); if (ce) fresh(ce, k, e || undefined); } }
function arrow(x, y) { const k = (sel || drag).k, i = C.hand.indexOf(k), n = C.hand.length, sx = 800 + (i - (n - 1) / 2) * Math.min(138, 900 / n), sy = 690, hit = !!UI._aim; const mx = sx + (x - sx) * .15, my = Math.min(y, sy) - 60; let s = ''; for (let t = 0; t < 1; t += .055) { const a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; const px = a * sx + b * mx + c * x, py = a * sy + b * my + c * y; s += `<circle cx="${px}" cy="${py}" r="${4 + t * 6}" fill="${hit ? '#b5392d' : '#4a423a'}" stroke="#f3ecdc" stroke-width="2"/>`; } const an = Math.atan2(y - my, x - mx) * 57.3; $('#arrow').innerHTML = s + `<g transform="translate(${x} ${y}) rotate(${an})"><path d="M8 0L-26 -20L-16 0L-26 20Z" fill="${hit ? '#b5392d' : '#4a423a'}" stroke="#f3ecdc" stroke-width="3"/></g>`; }
function clickEnemy(e) { if (UI._potion !== undefined && UI._potion !== null) { const i = UI._potion; UI._potion = null; targets(null); return doPotion(i, e); } if (sel) go(sel.k, e); }
async function go(k, t) { sel = null; hov = null; UI._aim = null; $('#arrow').innerHTML = ''; targets(null); if (t && !C.validTarget(k, t)) { UI.toast('你受到嘲諷，必須先攻擊嘲諷你的敵人'); lay(); return; } const c = C; const ok = await c.play(k, t); if (!c.dead && C === c) { lay(); refresh(); sync(); if (ok) coachNext('play'); } }
function endTurn() { cancel(); if (C.endTurn()) { SND.play('turn'); coachNext('end'); lay(); sync(); } }
UI.usePotion = i => { const p = D.POTIONS[UI.run.potions[i]]; if (p.target && C.alive().length > 1) { UI._potion = i; UI.toast('選擇一名敵人'); for (const [o, u] of units) if (!o.isP && o.hp > 0) u.el.classList.add('tgt'); } else doPotion(i, C.alive()[0]); };
async function doPotion(i, t) { await C.usePotion(i, t); lay(); refresh(); sync(); UI.potions(); }
function pickHand(k) { const o = choose, i = o.sel.indexOf(k); SND.play('click'); if (i >= 0) o.sel.splice(i, 1); else { if (o.sel.length >= o.n) o.sel.shift(); o.sel.push(k); } $('#chok').disabled = !(o.sel.length === o.n || o.opt); lay(); }

document.addEventListener('keydown', ev => {
  if (ev.target.tagName === 'INPUT') return; const vs = $$('#over .veil'), top = vs[vs.length - 1]; const K = ev.key.toLowerCase();
  if (K === 'escape') { if (top) { if (top.dataset.esc) top.close(); return; } if (UI.combat && (sel || drag || UI._potion != null)) { UI._potion = null; return cancel(); } if (UI.run && $('.top')) UI.options(true); return; }
  if (top || !UI.run) return; if (K === 'm' && UI.combat) return UI.peekMap(); if (K === 'b' && $('.top')) return UI.bag(); if (!UI.combat || !root.isConnected) return;
  if (K === 'a') return UI.viewPile('抽牌堆', C.drawPile, '顯示順序不代表抽牌順序'); if (K === 's') return UI.viewPile('棄牌堆', C.discardPile); if (K === 'd') return UI.viewPile('消耗牌堆', C.exhaustPile); if (K === 'l') { const b = $('#lb'); b.style.display = b.style.display === 'none' ? '' : 'none'; b.scrollTop = 1e6; return; }
  if (C.phase !== 'player' || C.busy) return; if (K === 'e' && !ev.repeat) return endTurn();
  if (/^[0-9]$/.test(K)) { const i = K === '0' ? 9 : K - 1; if (sel) { const e = C.enemies.filter(x => x.hp > 0)[i]; if (e) go(sel.k, e); return; } const k = C.hand[i]; if (!k) return; const why = C.can(k); if (why) return UI.toast(why); if (needs(k)) { const al = C.alive(); if (al.length === 1) return go(k, al[0]); sel = { k }; targets(k); lay(); arrow(al[0] ? units.get(al[0]).x : 1100, 420); } else go(k, null); }
});

/* ── 數字與特效 ── */
function num(o, t, cls = '', dy = 0) { const u = units.get(o); if (!u || !root.isConnected) return; const e = el(`<div class="num ${cls}" style="left:${u.x + (Math.random() - .5) * 50}px;top:${GY - u.h * .62 + dy}px">${t}</div>`); root.append(e); setTimeout(() => e.remove(), 950); }
const kick = (o, c, ms) => { const u = units.get(o); if (!u) return; u.el.classList.remove(c); void u.el.offsetWidth; u.el.classList.add(c); setTimeout(() => u.el.classList.remove(c), ms); };
function shake() { if (!UI.set.shake) return; root.firstElementChild.classList.remove('shake'); void root.offsetWidth; root.firstElementChild.classList.add('shake'); }
function slash(o, magic) { const u = units.get(o), y = GY - u.h * .5, a = (Math.random() - .5) * 60 - 35, L = 150; const s = el(`<svg class="vfx" viewBox="0 0 1 1"><g transform="translate(${u.x} ${y}) rotate(${a})"><path pathLength="1" d="M${-L} 14Q0 -34 ${L} 6" fill="none" stroke="#2a2622" stroke-width="20" stroke-linecap="round" stroke-dasharray="1"/><path pathLength="1" d="M${-L} 14Q0 -34 ${L} 6" fill="none" stroke="${magic ? '#c9a9ec' : '#fffaf0'}" stroke-width="10" stroke-linecap="round" stroke-dasharray="1"/></g></svg>`); s.setAttribute('viewBox', '0 0 1600 900'); s.style.width = '1600px'; s.style.height = '900px'; root.append(s); setTimeout(() => s.remove(), 320); }
const log = t => { logs.push(t); const b = $('#lb'); if (!b) return; if (logs.length > 80) logs.shift(); b.innerHTML = logs.map(x => `<div>${x}</div>`).join(''); b.scrollTop = 1e6; };
const nameOf = o => o.isP ? '你' : o.key; let lastN = 0, stack = 0; const off = () => { const n = performance.now(); stack = n - lastN < 260 ? stack + 1 : 0; lastN = n; return (stack % 5) * 26; };

const EV = {
  begin() { build(); sync(); },
  async advance({ a }) { sync(); await T(430); },
  async turn() { SND.play('turn'); banner('你的回合'); kick(C.p, 'cast', 300); log('<b>── 你的回合 ──</b>'); sync(); await T(420); },
  ready() { hov = null; lay(); refresh(); sync(); tutorial(); },
  async endturn() { lay(); sync(); await T(240); },
  async draw() { SND.play('draw'); lay(); sync(); await T(85); },
  async shuffle() { UI.toast('重新洗牌'); SND.play('draw'); sync(); await T(200); },
  async discard(k) { const e = cards.get(k.id); if (e) fly(e, k.id, 'dis'); SND.play('draw'); lay(); await T(110); },
  async exhaust(k) { const e = cards.get(k.id); if (e) { const r = UI.rect(e); FXC.burst(r.x + 80, r.y + 100, 22, ['#55515a', '#8c8070', '#d99a58'], 3, { g: -160, l: .8, k: 'smoke' }); fly(e, k.id, 'exh'); } sync(); await T(100); },
  async burn(k) { UI.toast(`「${k.n}」燃燒殆盡`); SND.play('fire'); FXC.burst(90, 820, 20, ['#ee963c', '#f3cf60', '#5a5458'], 4, { g: -300 }); sync(); await T(220); },
  async play({ c, t }) { const e = cards.get(c.id); if (e) fly(e, c.id, 'up'); SND.play('play'); log(`打出「${c.n}${c.u ? '＋' : ''}」${t && needs(c) ? ` → ${t.key}` : ''}`); lay(); sync(); if (!D.CARDS[c.n].type.includes('攻擊')) kick(C.p, 'cast', 360); await T(110); },
  played() { sync(); lay(); refresh(); },
  async strike({ from, to, magic, d, blocked, big, fast }) {
    const u = units.get(to); if (!u) return; if (!magic || !from.isP) kick(from, from.isP ? 'lungeR' : 'lungeL', 300); else kick(from, 'cast', 300); await T(fast ? 35 : 95); if (!root.isConnected) return;
    const y = GY - u.h * .5; slash(to, magic); if (d > 0) { SND.play(big ? 'heavy' : magic ? 'magic' : 'slash'); FXC.burst(u.x, y, big ? 34 : 16, magic ? ['#8a68a8', '#c9a9ec', '#4f3a66'] : to.key === '石頭人' || to.key === '古怪的石像' ? ['#8b857c', '#b3aca2', '#5b554e'] : BLOOD, big ? 11 : 7, { a: from.isP ? -.5 : 3.6, w: 1.8 }); kick(to, 'hit', 240); if (big) shake(); } if (blocked > 0) { FXC.burst(u.x, y, 14, STEEL, 10, { k: 'line', l: .4 }); if (d <= 0) { SND.play('block'); num(to, '格擋', 'block', off()); } kick(to, 'x', 10); } sync(); await T(fast ? 50 : 150);
  },
  hurt({ u, n, src }) { const s = { bleed: 'bleed', poison: 'poison', burn: 'burn' }[src]; num(u, n, (s || '') + (n >= 25 ? ' big' : ''), off()); if (s) { const q = units.get(u); SND.play(s === 'burn' ? 'fire' : 'slash'); if (q) FXC.burst(q.x, GY - q.h * .4, 14, s === 'burn' ? ['#ee963c', '#f3cf60'] : s === 'poison' ? ['#7a9e58', '#4a6a34'] : BLOOD, 5, s === 'burn' ? { g: -300 } : {}); kick(u, 'hit', 240); } if (src === 'self') { SND.play('slash'); kick(u, 'hit', 240); } log(`${nameOf(u)}受到 ${n} 點${{ bleed: '流血', poison: '中毒', burn: '燃燒' }[src] || ''}傷害`); if (u.isP && u.hp > 0 && u.hp < u.maxHp * .3 && src !== 'self') shake(); sync(); },
  heal({ u, n }) { num(u, '+' + n, 'heal', off()); SND.play('heal'); const q = units.get(u); if (q) FXC.burst(q.x, GY - 60, 16, ['#8fc07a', '#d9ecc8'], 3, { g: -260, sx: 90, l: 1 }); sync(); },
  block({ u, n }) { if (n > 0) { num(u, `+${n}`, 'block', off()); SND.play('armor'); } sync(); const q = units.get(u); if (q) { const b = $('.blk', q.el); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } },
  status({ u, n, amt, kind }) { num(u, `${n}${amt ? ` +${amt}` : ''}`, `st ${kind}`, 70 + off()); SND.play(kind === 'debuff' ? 'debuff' : 'buff'); if (!u.isP || kind === 'debuff') log(`${nameOf(u)}獲得 ${amt} 層${n}`); sync(); },
  resist({ u, n }) { num(u, `抵抗${n}`, 'st', 70 + off()); log(`意志抵抗了${n}`); },
  say({ u, t }) { const q = units.get(u); if (!q) return; const s = el(`<div class="say" style="top:${-q.h - 98}px">${t}</div>`); q.el.append(s); setTimeout(() => s.remove(), 1700); log(`${nameOf(u)}：${t}`); },
  die({ u }) { SND.play('die'); const q = units.get(u); if (q) FXC.burst(q.x, GY - q.h * .45, 46, ['#2a2622', '#6b6156', '#a3967f'], 6, { sx: q.h * .4, sy: q.h * .6, g: -120, l: 1.1, k: 'smoke', r: 7 }); log(`${u.key}倒下了`); sync(); },
  async flee({ u }) { const q = units.get(u); if (q) q.el.classList.add('fled'); sync(); await T(500); },
  summon({ u }) { build(); sync(); const q = units.get(u); if (q) FXC.burst(q.x, GY - 40, 30, ['#6d4f86', '#3a3040', '#93ad78'], 5, { g: -200, sx: 100, k: 'smoke', l: 1 }); SND.play('magic'); log(`${u.key}現身`); },
  async eturn({ u, a }) { sync(); log(`<b>${u.key}</b>：${C.intentText(u)}`); const q = units.get(u); if (!a.atk) { kick(u, 'cast', 360); if (a.block) SND.play('armor'); } await T(260); },
  async eend() { sync(); await T(230); },
  async thunder() { SND.play('thunder'); shake(); for (const e of C.alive()) { const q = units.get(e); FXC.burst(q.x, GY - q.h * .8, 26, ['#f6dc72', '#fffbe0', '#c9a02c'], 13, { a: 1.57, w: .9, k: 'line' }); } await T(160); },
  async boom({ u }) { const q = units.get(u); SND.play('boom'); shake(); FXC.burst(q.x, GY - 100, 90, ['#ee963c', '#f3cf60', '#6f8a48', '#3a3633'], 14, { r: 7, l: 1 }); await T(250); },
  relic(n) { const e = $(`.rl[data-n="${n}"]`); if (e) { e.classList.remove('fire'); void e.offsetWidth; e.classList.add('fire'); } sync(); },
  potion() { UI.potions(); SND.play('heal'); }, note(t) { UI.toast(t); }, ach(k) { UI.ach(k); },
  over(r) { sync(); lay(); if (r === 'lose') { SND.play('lose'); shake(); const u = units.get(C.p); u.el.classList.add('dead'); banner('倒下', true); } },
};
const io = {
  emit(t, d, c) { if (c.dead) return new Promise(() => { }); if (c !== C || !root.isConnected) return; return EV[t] ? EV[t](d) : undefined; },
  chooseCards(o, c) {
    if (o.where !== 'hand') return UI.pickCards({ title: o.title, cards: o.cards, n: o.n, opt: o.opt, combat: c });
    return new Promise(res => { choose = { n: Math.min(o.n, o.cards.length), opt: o.opt, sel: [] }; const v = el(`<div class="panel dark col mid" style="position:absolute;left:480px;top:440px;width:640px;text-align:center;z-index:50"><h3 style="margin-bottom:10px">${o.title}</h3><div class="row g14">${o.opt ? '<button class="btn" id="chsk">略過</button>' : ''}<button class="btn b" id="chok" ${o.opt ? '' : 'disabled'}>確認</button></div></div>`); $('#over').append(v); hov = null; lay(); const end = L => { v.remove(); choose = null; lay(); res(L); }; click('#chok', () => end(choose.sel.slice()), v); click('#chsk', () => end([]), v); });
  },
  chooseOption(title, L) { return new Promise(res => { const v = UI.modal(`<div class="col mid" style="text-align:center"><h2 style="font-size:28px">${title}</h2><div class="row g14" style="margin-top:14px">${L.map((x, i) => `<button class="panel sign" data-i="${i}" style="width:236px;border-width:26px">${img(x.img, 104)}<b style="font-size:17px;line-height:1.4">${x.t}</b></button>`).join('')}</div></div>`, { w: 880 }); click('[data-i]', b => { v.close(); res(+b.dataset.i); }, v); }); },
};
UI.combatRef = () => C;

/* ── 新手教學 ── */
let tut = null; const STEPS = [
  [[470, 72, 1110, 48], [585, 150], '速度條', '每個人都在這條線上前進，先抵達右端的先行動。右邊列出接下來的行動順序，敏捷越高跑得越快。'],
  [[860, 190, 660, 150], [400, 300], '敵人意圖', '敵人頭上是牠下一步要做的事。劍代表攻擊，數字就是傷害。把游標移上去可以看完整說明。'],
  [[24, 646, 130, 128], [180, 560], '能量', '出牌要花能量，每張牌左上角是它的消耗。吃飽（飽食度 70 以上）時每回合會多 1 點。'],
  [[360, 660, 880, 236], [585, 440], '打出一張牌', '把攻擊牌拖到敵人身上，或點牌再點敵人。防禦牌點一下就會打出。試著打出一張吧。', 'play'],
  [[1370, 682, 220, 82], [900, 500], '結束回合', '能量用完後按這裡，或按 E 鍵。剩下的手牌會捨棄，下回合重新抽牌。', 'end'],
];
function tutorial() { if (UI.meta.tut || tut !== null) return; tut = 0; step(); }
function step() { const c = $('#coach'); if (tut === null) return; if (tut >= STEPS.length) { c.innerHTML = ''; tut = null; UI.meta.tut = 1; const k = 'rht1_slot' + UI.slot; const s = UI.load('slot' + UI.slot); if (s) { s.meta.tut = 1; UI.store('slot' + UI.slot, s); } return; } const [h, p, t, b, wait] = STEPS[tut]; c.innerHTML = `<div class="hole" style="left:${h[0]}px;top:${h[1]}px;width:${h[2]}px;height:${h[3]}px;${wait ? 'box-shadow:0 0 0 5px #e8c25c88' : ''}"></div><div class="panel say2" style="left:${p[0]}px;top:${p[1]}px"><h3>${t}</h3><p style="font-size:16.5px">${b}</p><div class="row g14" style="margin-top:8px;justify-content:flex-end"><button class="btn sm" id="tsk">略過教學</button>${wait ? '' : '<button class="btn sm d" id="tnx">下一步</button>'}</div></div>`; click('#tnx', () => { tut++; step(); }); click('#tsk', () => { tut = STEPS.length; step(); }); }
function coachNext(w) { if (tut === null) return; const s = STEPS[tut]; if (w === 'end') { tut = STEPS.length; step(); } else if (s && s[4] === w) { tut++; step(); } }
})();
