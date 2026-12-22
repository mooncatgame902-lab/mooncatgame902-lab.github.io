/* 輪迴尖塔 — 規則引擎。完全不接觸 DOM：畫面透過 io.emit / io.chooseCards / io.chooseOption 與引擎溝通，因此可在 Node 自動對戰測試。 */
(function (root) {
'use strict';
const D = root.DATA || require('./data.js');
const T = D.CARDS;

/* 可存檔的亂數 */
function rngStep(o) { o.rs = (o.rs + 0x6D2B79F5) | 0; let t = Math.imul(o.rs ^ (o.rs >>> 15), 1 | o.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const val = (x, u) => Array.isArray(x) ? x[u ? 1 : 0] : x;
const DECAY_E = ['虛弱', '易損', '裂甲', '狩獵標記', '泥濘'];
const TUNE = { actHp: [1, 1.6, 2.3], actStr: [0, 2, 4], bossHp: [1, 1.45, 2.3], bossStr: [0, 1, 2] };

/* ═════════════ 戰鬥 ═════════════ */
class Combat {
  constructor(run, keys, tier, io) {
    this.run = run; this.tier = tier; this.io = io; this.over = null; this.turn = 0; this.energy = 0; this.f = {}; this.faith = 0; this.lostHp = 0; this.dmgTaken = 0; this.busy = false; this.phase = 'wait'; this.uid = 1; this.temps = {};
    this.p = { isP: 1, hp: run.hp, maxHp: run.maxHp, block: 0, st: {}, mana: 50, maxMana: 50, pos: 35, get food() { return run.food; }, set food(v) { run.food = v; }, get water() { return run.water; }, set water(v) { run.water = v; } };
    this.hand = []; this.discardPile = []; this.exhaustPile = []; this.enemies = [];
    this.drawPile = this.shuffle(run.deck.map(c => ({ id: c.id, n: c.n, u: c.u })));
    keys.forEach(k => this.spawn(k, keys.length));
  }
  rng() { return rngStep(this.run); }
  ri(n) { return Math.floor(this.rng() * n); }
  pick(a) { return a.length ? a[this.ri(a.length)] : undefined; }
  shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = this.ri(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; }
  emit(t, d) { return this.io.emit ? this.io.emit(t, d, this) : undefined; }
  mk(n, u) { return { id: 't' + (this.uid++), n, u: u ? 1 : 0 }; }
  say(e, t) { this.emit('say', { u: e, t }); }

  spawn(key, count) {
    const d = D.ENEMIES[key], df = D.DIFF[this.run.diff], a = this.run.act;
    const hp = Math.round(d.hp * df.hp * (key === '鷹身女妖的分身' ? 1 + a * .15 : (d.tier === 'BOSS' ? TUNE.bossHp : TUNE.actHp)[a]));
    const e = { uid: 'e' + (this.uid++), key, d, hp, maxHp: hp, block: 0, st: {}, pos: this.ri(16), act: 0, f: {} };
    const boss = d.tier === 'BOSS' || key === '鷹身女妖的分身', s = (boss ? TUNE.bossStr : TUNE.actStr)[a] + df.str; if (s) e.st.力量 = s;
    if (d.rand || (d.randMulti && count > 1)) e.act = this.ri(d.acts.length);
    if (d.spawn) d.spawn(this, e);
    this.enemies.push(e); return e;
  }
  summon(key, n, by) { for (let i = 0; i < n; i++) { if (this.alive().length >= 4) break; const dead = this.enemies.findIndex(x => x.hp <= 0); const e = this.spawn(key, n); if (dead >= 0) { this.enemies.pop(); this.enemies[dead] = e; } this.emit('summon', { u: e }); } }
  alive() { return this.enemies.filter(e => e.hp > 0); }

  /* 屬性 */
  stat(n, u = this.p) {
    let v = u.st[n] || 0;
    if (u.isP) {
      v += this.run.base[n] || 0;
      for (const s in this.run.equip) { const q = this.run.equip[s]; if (q && q.dur > 0) { const x = D.EQUIP[q.n].stat; if (x && x[n]) v += x[n]; } }
      if (n === '敏捷' && overweight(this.run)) v -= 2;
    }
    if (n === '力量') v += (u.st.激怒 || 0) * 5 + (u.st.頭顱 || 0) * 3;
    if (n === '敏捷') { v += (u.st.頭顱 || 0) * 3; if (u.d) v += u.d.agi; v -= (u.st.泥濘 || 0) + (u.st.遲滯 || 0); if (u.st.行動緩慢) v = 1; v = Math.max(0, v); }
    return v;
  }
  speed(u) { return 20 + 3.2 * this.stat('敏捷', u); }
  actors() { return [this.p, ...this.alive()]; }
  next() { let b = null, bt = 1e9; for (const a of this.actors()) { const t = (100 - a.pos) / this.speed(a); if (t < bt - 1e-9) { bt = t; b = a; } } return [b, Math.max(0, bt)]; }
  forecast(n) { const L = this.actors().map(a => ({ a, pos: a === this.cur ? 0 : a.pos, s: this.speed(a) })), out = this.cur ? [this.cur] : []; while (out.length < n && L.length) { let b = null, bt = 1e9; for (const x of L) { const t = (100 - x.pos) / x.s; if (t < bt - 1e-9) { bt = t; b = x; } } L.forEach(x => { x.pos += x.s * bt; }); b.pos = 0; out.push(b.a); } return out; }

  /* 狀態 */
  apply(u, n, amt) {
    if (!u || amt <= 0 || (u.hp <= 0)) return false;
    const def = D.STATUS[n];
    if (u.isP && def[0] === 'debuff' && this.rng() * 100 < Math.min(75, this.stat('意志') * 5)) { this.emit('resist', { u, n }); return false; }
    u.st[n] = (u.st[n] || 0) + amt; if (n === '穿刺羽毛') u.st[n] = Math.min(4, u.st[n]);
    if (n === '陷阱' && u.isP) this.f.trap = this.pick(['攻擊', '防禦', '技能']);
    if (n === '流血' && !u.isP && u.st[n] >= 60) this.emit('ach', 'bleed');
    this.emit('status', { u, n, amt, kind: def[0] }); return true;
  }
  gain(n, amt) { return this.apply(this.p, n, amt); }
  temp(n, amt) { this.apply(this.p, n, amt); const k = n === '力量' ? 'end' : 'start'; this.temps[k + n] = (this.temps[k + n] || 0) + amt; }
  clearTemp(when) { for (const k in this.temps) if (k.startsWith(when)) { const n = k.slice(when.length); this.p.st[n] = (this.p.st[n] || 0) - this.temps[k]; if (!this.p.st[n]) delete this.p.st[n]; delete this.temps[k]; } }
  cleanse() { for (const n in this.p.st) if (D.STATUS[n][0] === 'debuff') delete this.p.st[n]; this.emit('status', { u: this.p, n: '淨化', amt: 0, kind: 'buff' }); }
  dec(u, n, by = 1) { if (u.st[n] > 0) { u.st[n] -= by; if (u.st[n] <= 0) delete u.st[n]; } }

  /* 裝甲、生命 */
  block(n) { n = Math.max(0, Math.round(n)); this.p.block += n; this.emit('block', { u: this.p, n }); if (this.p.block >= 60) this.emit('ach', 'wall'); return n; }
  blockCon(n) { return this.block(n + this.stat('體質')); }
  blockAgi(n) { return this.block(n + this.stat('敏捷')); }
  blockE(e, n) { e.block += n; this.emit('block', { u: e, n }); }
  heal(n) { n = Math.min(Math.round(n), this.p.maxHp - this.p.hp); if (n > 0) { this.p.hp += n; this.emit('heal', { u: this.p, n }); } return n; }
  healE(e, n) { if (e.hp <= 0) return; n = Math.min(n, e.maxHp - e.hp); if (n > 0) { e.hp += n; this.emit('heal', { u: e, n }); } }
  addMana(n) { this.p.mana = Math.min(this.p.maxMana, this.p.mana + n); }
  hurtP(n, src) {
    if (n <= 0) return 0;
    if (this.p.hp - n < 1 && !this.f.saved && this.run.relics.some(r => D.RELICS[r].deathSave)) { this.f.saved = 1; this.emit('relic', '月貓的抱枕'); this.say(this.p, '月貓的抱枕！'); return 0; }
    this.p.hp = Math.max(0, this.p.hp - n); this.lostHp += n; this.dmgTaken += n;
    this.emit('hurt', { u: this.p, n, src });
    for (const r of this.run.relics) if (D.RELICS[r].hurt) D.RELICS[r].hurt(this);
    if (this.p.hp <= 0) this.finish('lose');
    return n;
  }
  loseHp(n, min1) { if (min1) n = Math.min(n, this.p.hp - 1); this.hurtP(n, 'self'); }
  hurtE(e, n, src) {
    if (n <= 0 || e.hp <= 0) return 0;
    e.hp = Math.max(0, e.hp - n); this.emit('hurt', { u: e, n, src });
    if (e.hp > 0) { if (e.d.onHp) e.d.onHp(this, e); } else this.killE(e);
    return n;
  }
  killE(e) {
    e.hp = 0; e.block = 0; this.emit('die', { u: e });
    if (e.stolen) { this.drawPile.push(e.stolen); e.stolen = null; this.emit('ach', 'thief'); }
    if (e.d.onDeath) e.d.onDeath(this, e);
    for (const o of this.alive()) if (o.d.onAllyDeath) o.d.onAllyDeath(this, o);
    const w = this.run.equip.武器; if (w && w.dur > 0 && D.EQUIP[w.n].kill) D.EQUIP[w.n].kill(this);
    if (!this.alive().length) this.finish('win');
  }
  finish(r) { if (this.over) return; this.over = r; if (this._end) { const f = this._end; this._end = null; f(); } }

  /* 玩家攻擊 */
  weapon() { const w = this.run.equip.武器; return w && w.dur > 0 ? D.EQUIP[w.n].dmg + (w.lv || 0) : 0; }
  calc(t, base, o = {}) {
    let d = base;
    if (!o.flat) d += o.magic ? this.stat('智力') : Math.floor(this.stat('力量') * (o.stat === undefined ? 1 : o.stat)) + this.weapon();
    if (!o.magic && !o.flat && this.run.branch === '劍豪') d += Math.floor(this.stat('劍氣') / 4);
    if (o.first !== false && this.f.firstAtk) d += this.f.firstAtk;
    let m = o.mul || 1;
    if (this.p.st.心眼) m *= 1 + .4 * this.p.st.心眼;
    if (this.p.st.虛弱) m *= .75;
    if (t) { if (t.st.易損) m *= 1.5; if (t.st.狩獵標記) m *= 1.4; if (t.st.沉眠) m *= .8; if (t.st.失去的頭顱) m *= .75; if (t.st.生存本能) m *= .6; if (t.ward && !o.magic) m *= .1; }
    return Math.max(0, Math.round(d * m));
  }
  async attack(t, base, o = {}) {
    if (!t || t.hp <= 0 || this.over) return 0;
    const d = this.calc(t, base, o); if (this.f.firstAtk) this.f.firstAtk = 0; if (t.ward && !o.magic) t.ward = false;
    const pierce = o.pierce || this.p.st.穿甲; let hp = d, blocked = 0;
    if (!pierce && t.block > 0) { let b = d; if (t.st.裂甲) b = Math.round(b * 1.25); b += this.stat('破甲'); if (b >= t.block) { blocked = t.block; hp = Math.max(0, d - t.block); t.block = 0; } else { t.block -= b; blocked = b; hp = 0; } }
    if (this.p.st.穿甲 && !o.pierce) this.dec(this.p, '穿甲');
    await this.emit('strike', { from: this.p, to: t, magic: o.magic, d: hp, blocked, big: hp >= 25 });
    if (d >= 60) this.emit('ach', 'hit60');
    if (this.f.blade && !this.f.bladeHit.includes(t.uid)) { this.f.bladeHit.push(t.uid); this.apply(t, '燃燒', this.f.blade); }
    if (hp > 0) { this.hurtE(t, hp, 'atk'); if (t.hp > 0) { if (this.p.st.刁鑽) this.apply(t, '流血', this.p.st.刁鑽); if (this.p.st.淬毒) this.apply(t, '中毒', this.p.st.淬毒); if (t.st.千刀萬剮) this.apply(t, '流血', t.st.千刀萬剮 * 2); } }
    return hp;
  }
  magic(t, base) { return this.attack(t, base, { magic: 1 }); }
  async rawHit(t, n) { if (t.hp <= 0) return; let hp = n; if (t.block > 0) { hp = Math.max(0, n - t.block); t.block = Math.max(0, t.block - n); } await this.emit('strike', { from: this.p, to: t, magic: 1, d: hp, blocked: n - hp }); this.hurtE(t, hp, 'atk'); }

  /* 敵人攻擊 */
  calcE(e, base) { let d = base + this.stat('力量', e), m = 1; if (e.st.虛弱) m *= .75; if (e.st.失去的頭顱) m *= .5; if (e.st.瞄準) m *= 1.5; if (this.p.st.易損) m *= 1.5; if (this.p.st.狩獵標記) m *= 1.4; if (this.p.st.舉盾) m *= .5; return Math.max(0, Math.round(d * m)); }
  async eAttack(e, base, times = 1, o = {}) {
    let total = 0; const pierce = o.pierce || e.st.穿甲;
    for (let i = 0; i < times; i++) {
      if (this.over || e.hp <= 0) break;
      const d = this.calcE(e, base); let hp = d, blocked = 0; const p = this.p;
      if (!pierce && p.block > 0) { let b = d; if (p.st.裂甲) b = Math.round(b * 1.25); b += this.stat('破甲', e); if (b >= p.block) { blocked = p.block; hp = Math.max(0, d - p.block); p.block = 0; } else { p.block -= b; blocked = b; hp = 0; } }
      if (hp > 0) hp = Math.max(1, hp - this.stat('體質'));
      await this.emit('strike', { from: e, to: p, d: hp, blocked, fast: times > 3, big: hp >= 15 });
      if (p.st.反擊) this.apply(e, '流血', p.st.反擊);
      if (hp > 0) total += this.hurtP(hp, 'atk');
    }
    this.dec(this.p, '舉盾'); this.dec(e, '瞄準'); if (!o.pierce) this.dec(e, '穿甲');
    if (total > 0 && !this.over && e.hp > 0 && e.d.onHurt) e.d.onHurt(this, e);
    return total;
  }
  async boom(e) { const n = e.hp; await this.emit('boom', { u: e }); const s = e.st.力量; delete e.st.力量; await this.eAttack(e, n, 1); if (s) e.st.力量 = s; const q = Object.values(this.run.equip).filter(x => x && x.dur > 0); const w = this.pick(q); if (w) { w.dur = Math.max(0, w.dur - 5); this.say(this.p, `${w.n} 耐久 -5`); } if (e.hp > 0) this.killE(e); }

  /* 意圖 */
  act(e) { return e.d.acts[e.act]; }
  intentKinds(e) { const a = this.act(e); return { atk: !!a.atk || a.kind === 'atk', def: !!a.block, deb: !!a.st, buf: !!a.self || a.kind === 'buff' }; }
  intent(e) {
    const a = this.act(e), out = [];
    if (a.atk) { let x = a.atk[1]; if (a.repeat) x *= 1 + this.stat(a.repeat); out.push({ k: 'atk', v: this.calcE(e, a.atk[0]), x, t: a.pierce ? '無視裝甲' : '' }); }
    if (a.boom) out.push({ k: 'atk', v: e.hp, x: 1, t: '自爆' });
    if (a.plume) out.push({ k: 'atk', v: this.calcE(e, 20 + this.stat('穿刺羽毛') * 3), x: 1, t: '引爆羽毛' });
    if (a.block) out.push({ k: 'def', v: a.block });
    if (a.bleed) out.push({ k: 'deb', n: '流血', v: '' });
    for (const n in a.st || {}) out.push({ k: 'deb', n, v: a.st[n] });
    for (const n in a.self || {}) out.push({ k: 'buf', n, v: a.self[n] });
    if (a.later) for (const n in a.later) out.push({ k: 'buf', n, v: a.later[n] });
    if (a.heal) out.push({ k: 'heal', v: a.heal });
    if (a.steal) out.push({ k: 'steal', v: '' });
    if (a.special && !a.boom && !a.plume) out.push({ k: a.kind === 'sum' ? 'sum' : 'buf', n: '力量', v: '' });
    return out;
  }
  intentText(e) {
    const a = this.act(e), L = [];
    if (a.name) L.push(`【${a.name}】`);
    for (const i of this.intent(e)) {
      if (i.k === 'atk') L.push(`造成 ${i.v} 點傷害${i.x > 1 ? ` × ${i.x}` : ''}${i.t ? `（${i.t}）` : ''}`);
      else if (i.k === 'def') L.push(`獲得 ${i.v} 點裝甲`);
      else if (i.k === 'deb') L.push(i.v === '' ? '附加等同傷害的流血' : `施加 ${i.v} 層${i.n}`);
      else if (i.k === 'buf' && !a.special) L.push(`獲得 ${i.v} 層${i.n}`);
      else if (i.k === 'heal') L.push(`回復 ${i.v} 點生命`);
      else if (i.k === 'steal') L.push('偷走你的一張牌');
    }
    if (a.special && !a.boom && !a.plume) L.push(a.special);
    if (a.wear) L.push('裝備耐久 -1');
    return L.join('，');
  }

  /* 牌 */
  baseCost(c) { return val(T[c.n].cost, c.u); }
  cost(c) { const d = T[c.n]; let n = this.baseCost(c); if (d.costMod) n += d.costMod(this, c.u); if (this.p.st.減費) n -= this.p.st.減費; return Math.max(0, n); }
  manaCost(c) { const m = T[c.n].mana; return m ? val(m, c.u) : 0; }
  can(c) { if (this.cost(c) > this.energy) return '能量不足'; if (this.manaCost(c) > this.p.mana) return '魔力不足'; return ''; }
  validTarget(c, e) { if (!e || e.hp <= 0) return false; if (this.p.st.嘲諷 && T[c.n].type.includes('攻擊')) { const taunt = this.alive().filter(x => x.d.acts.some(a => a.st && a.st.嘲諷)); if (taunt.length && !taunt.includes(e)) return false; } return true; }
  handMax() { return 10 + this.run.relics.reduce((s, r) => s + (D.RELICS[r].hand || 0), 0); }
  async draw(n) {
    for (let i = 0; i < n && !this.over; i++) {
      if (this.hand.length >= this.handMax()) { this.emit('note', '手牌已滿'); break; }
      if (!this.drawPile.length) { if (!this.discardPile.length) break; this.drawPile = this.shuffle(this.discardPile); this.discardPile = []; await this.emit('shuffle'); for (const r of this.run.relics) if (D.RELICS[r].reshuffle) await D.RELICS[r].reshuffle(this); }
      const c = this.drawPile.pop(); this.hand.push(c); await this.emit('draw', c);
    }
  }
  async addHand(n, u) { const c = typeof n === 'string' ? this.mk(n, u) : n; if (this.hand.length >= this.handMax()) this.discardPile.push(c); else { this.hand.push(c); await this.emit('draw', c); } }
  async discard(c) { const i = this.hand.indexOf(c); if (i < 0) return; this.hand.splice(i, 1); this.discardPile.push(c); if (c.n === '埋伏') (this.f.ambush = this.f.ambush || []).push(c); await this.emit('discard', c); }
  async discardRandom(n) { for (let i = 0; i < n && this.hand.length; i++) await this.discard(this.pick(this.hand)); }
  async discardChoose(n) { n = Math.min(n, this.hand.length); if (!n) return; for (const c of await this.chooseHand(`選擇 ${n} 張手牌捨棄`, n)) await this.discard(c); }
  async exhaust(c) { const i = this.hand.indexOf(c); if (i >= 0) this.hand.splice(i, 1); this.exhaustPile.push(c); await this.emit('exhaust', c); }
  async burnPiles(n) { for (let i = 0; i < n; i++) { const all = [...this.drawPile, ...this.discardPile]; const c = this.pick(all); if (!c) break; for (const P of [this.drawPile, this.discardPile]) { const j = P.indexOf(c); if (j >= 0) P.splice(j, 1); } this.exhaustPile.push(c); await this.emit('burn', c); } }
  async chooseHand(title, n, opt) { if (!this.hand.length) return []; if (this.hand.length <= n && !opt) return this.hand.slice(); return this.io.chooseCards({ title, cards: this.hand.slice(), n, opt, where: 'hand' }, this); }
  async choosePile(title, pile, n) { if (!pile.length) return []; return this.io.chooseCards({ title, cards: pile.slice().sort((a, b) => a.n < b.n ? -1 : 1), n, where: 'pile' }, this); }
  async chooseOption(title, list) { const i = await this.io.chooseOption(title, list.map(x => ({ t: x[0], img: x[1] })), this); await list[i][2](); }

  async play(c, t, free) {
    if (this.over || (!free && (this.phase !== 'player' || this.busy))) return false;
    const d = T[c.n];
    if (!free) { if (this.can(c)) return false; if (d.target === 'enemy' && !this.validTarget(c, t)) return false; }
    this.busy = true;
    if (!free) { const cost = this.cost(c); this.energy -= cost; if (this.p.st.減費) delete this.p.st.減費; if (!d.xmana) this.p.mana -= this.manaCost(c); }
    const i = this.hand.indexOf(c); if (i >= 0) this.hand.splice(i, 1);
    if (d.target === 'enemy' && (!t || t.hp <= 0)) t = this.pick(this.alive());
    const isAtk = d.type.includes('攻擊');
    if (isAtk && this.p.st.燃燒之刃) { this.f.blade = this.p.st.燃燒之刃; this.f.bladeHit = []; }
    await this.emit('play', { c, t });
    if (d.faith) this.faith++;
    const eye = this.p.st.心眼;
    await d.play(this, t, c.u);
    if (isAtk) {
      if (this.f.blade) { this.f.blade = 0; delete this.p.st.燃燒之刃; }
      if (this.p.st.心眼 && eye) { this.p.st.心眼 -= eye; if (this.p.st.心眼 <= 0) delete this.p.st.心眼; }
      if (this.p.st.雷霆之刃 && !this.over) { this.dec(this.p, '雷霆之刃'); const n = 6 + this.stat('智力') * 2; await this.emit('thunder'); for (const e of this.alive()) await this.rawHit(e, n); }
    }
    if (this.p.st.穿刺羽毛 && !this.over) this.apply(this.p, '流血', this.p.st.穿刺羽毛);
    if (this.p.st.陷阱 && this.f.trap && d.type.includes(this.f.trap) && !this.over) this.apply(this.p, '流血', 10);
    const di = this.discardPile.indexOf(c); if (di >= 0) this.discardPile.splice(di, 1);
    if (d.type.includes('能力')) { /* 能力牌離場 */ } else if (val(d.ex, c.u)) { this.exhaustPile.push(c); this.emit('exhaust', c); } else this.discardPile.push(c);
    this.busy = false; await this.emit('played', { c }); return true;
  }
  async usePotion(i, t) {
    if (this.phase !== 'player' || this.busy || this.over) return false; const n = this.run.potions[i]; if (!n) return false;
    this.busy = true; this.run.potions.splice(i, 1); await this.emit('potion', n); await D.POTIONS[n].use(this, t); this.busy = false; await this.emit('played', {}); return true;
  }

  /* 流程 */
  async start() {
    for (const r of this.run.relics) { const d = D.RELICS[r]; if (d.startPos) this.p.pos = d.startPos; }
    let armor = 0; for (const s in this.run.equip) { const q = this.run.equip[s]; if (!q || q.dur <= 0) continue; const x = D.EQUIP[q.n]; if (x.armor) armor += x.armor + (q.lv || 0) * 2; if (x.start) x.start(this); }
    this.startArmor = armor; if (armor) this.block(armor);
    if (this.run.branch === '劍豪') this.gain('劍氣', 3); if (this.run.branch === '鐵衛') this.gain('持續護甲', 2);
    await this.emit('begin');
    for (const r of this.run.relics) if (D.RELICS[r].start && !this.over) { this.emit('relic', r); await D.RELICS[r].start(this); }
    while (!this.over) {
      const [a, dt] = this.next(); this.cur = null;
      for (const x of this.actors()) x.pos = Math.min(100, x.pos + this.speed(x) * dt);
      await this.emit('advance', { a }); this.cur = a; a.pos = 0;
      if (a.isP) await this.playerTurn(); else await this.enemyTurn(a);
      this.cur = null; if (this.turn > 150) this.finish('lose');
    }
    this.phase = 'over'; this.run.hp = Math.max(0, this.p.hp); await this.emit('over', this.over); return this.over;
  }
  async playerTurn() {
    const p = this.p; this.turn++; this.lostHp = 0; this.clearTemp('start');
    let keep = this.turn === 1 ? p.block : (p.st.裝甲整備 ? Math.floor(p.block * .5) : 0); p.block = keep;
    if (p.st.持續護甲) this.block(p.st.持續護甲); if (p.st.疊甲) { this.block(p.st.疊甲); delete p.st.疊甲; }
    delete p.st.反擊; ['易損', '裂甲', '狩獵標記'].forEach(n => this.dec(p, n));
    if (p.st.中毒) { this.hurtP(p.st.中毒, 'poison'); this.dec(p, '中毒'); if (this.over) return; }
    this.energy = 3 + (p.food >= 70 ? 1 : 0) - (p.food < 30 ? 1 : 0) - (p.water < 30 ? 1 : 0) + (p.st.蓄能 || 0); this.energyMax = Math.max(0, this.energy); this.energy = this.energyMax; delete p.st.蓄能;
    if (this.turn > 1) this.addMana(this.stat('智力') + (this.run.branch === '魔劍士' ? 5 : 0));
    if (p.st.魔力呼吸) this.addMana(p.st.魔力呼吸);
    if (p.st.魔力護甲 && p.mana >= 10) { p.mana -= 10; this.block(p.st.魔力護甲); }
    if (p.st.心眼流轉) this.gain('心眼', p.st.心眼流轉); if (p.st.劍氣場) this.gain('劍氣', p.st.劍氣場);
    if (p.st.嗜血) this.heal(this.alive().reduce((s, e) => s + (e.st.流血 || 0), 0) * p.st.嗜血 / 100);
    await this.emit('turn', { a: p });
    let n = 5 + (p.water >= 70 ? 1 : 0) - (p.st.恐懼 ? 1 : 0) - (p.st.抽牌減少 || 0); delete p.st.抽牌減少;
    if (this.turn === 1) { for (const c of this.drawPile.filter(c => val(T[c.n].inn, c.u))) { this.drawPile.splice(this.drawPile.indexOf(c), 1); this.drawPile.push(c); } for (const r of this.run.relics) n += D.RELICS[r].openDraw || 0; }
    await this.draw(Math.max(1, n));
    for (let i = 0; i < (p.st.信念凝聚 || 0); i++) await this.addHand('信念');
    for (const r of this.run.relics) if (D.RELICS[r].turn && !this.over) await D.RELICS[r].turn(this);
    if (this.turn === 1) for (const r of this.run.relics) if (D.RELICS[r].opening && !this.over) await D.RELICS[r].opening(this);
    if (this.over) return;
    this.phase = 'player'; this.emit('ready');
    await new Promise(res => { this._end = res; if (this.over) { this._end = null; res(); } else if (this.io.ready) this.io.ready(this); });
    this.phase = 'wait'; if (this.over) return;
    if (this.turn === 1) for (const r of this.run.relics) if (D.RELICS[r].firstEnd) await D.RELICS[r].firstEnd(this);
    if (this.f.ambush) { const L = this.f.ambush; this.f.ambush = null; for (const c of L) if (!this.over && this.discardPile.includes(c)) await this.play(c, null, true); }
    if (this.over) return;
    const stay = this.hand.filter(c => val(T[c.n].ret, c.u) || c.keep); stay.forEach(c => delete c.keep);
    this.discardPile.push(...this.hand.filter(c => !stay.includes(c))); this.hand = stay; await this.emit('endturn');
    this.clearTemp('end'); this.tickEnd(p); if (this.over) return;
    ['虛弱', '恐懼', '泥濘', '嘲諷', '陷阱'].forEach(n => this.dec(p, n)); if (p.st.穿刺羽毛) this.dec(p, '穿刺羽毛', Math.ceil(p.st.穿刺羽毛 / 2));
  }
  endTurn() { if (this.phase !== 'player' || this.busy || !this._end) return false; this.phase = 'wait'; const f = this._end; this._end = null; f(); return true; }
  tickEnd(u) {
    const hit = (n, s) => u.isP ? this.hurtP(n, s) : this.hurtE(u, n, s);
    if (u.st.流血) { const n = u.st.流血; u.st.流血 = Math.floor(n / 2); if (!u.st.流血) delete u.st.流血; hit(n, 'bleed'); }
    if (u.hp > 0 && u.st.燃燒 && !this.over) { let n = u.st.燃燒; u.st.燃燒 = Math.floor(n / 2); if (!u.st.燃燒) delete u.st.燃燒; if (u.d && u.d.half === '燃燒') n = Math.ceil(n / 2); const b = Math.min(u.block, n); u.block -= b; if (n - b > 0) hit(n - b, 'burn'); else this.emit('block', { u, n: 0 }); }
  }
  async enemyTurn(e) {
    e.block = 0; if (e.st.持續護甲) e.block = e.st.持續護甲; delete e.st.生存本能;
    if (e.st.中毒) { let n = e.st.中毒; if (e.d.half === '中毒') n = Math.ceil(n / 2); this.dec(e, '中毒'); this.hurtE(e, n, 'poison'); if (e.hp <= 0) return; }
    if (e.d.onTurn) e.d.onTurn(this, e); if (e.later) { for (const n in e.later) this.apply(e, n, e.later[n]); e.later = null; }
    const i = e.act, a = e.d.acts[i]; await this.emit('eturn', { u: e, a });
    if (a.name) this.say(e, a.name);
    if (a.run) await a.run(this, e);
    let dealt = 0;
    if (a.atk) { const rep = a.repeat ? 1 + this.stat(a.repeat) : 1; for (let k = 0; k < rep && !this.over && e.hp > 0; k++) { const d = await this.eAttack(e, a.atk[0], a.atk[1], { pierce: a.pierce }); dealt += d; if (a.bleed && d > 0) this.apply(this.p, '流血', d); } }
    if (this.over) return;
    if (e.hp > 0) {
      if (a.block) this.blockE(e, a.block); if (a.heal) this.healE(e, a.heal);
      for (const n in a.st || {}) this.apply(this.p, n, a.st[n]); for (const n in a.self || {}) this.apply(e, n, a.self[n]); if (a.later) e.later = a.later;
      if (a.steal) { const L = this.drawPile.length ? this.drawPile : this.discardPile, c = this.pick(L.filter(x => x.id[0] !== 't')); if (c) { L.splice(L.indexOf(c), 1); e.stolen = c; this.say(e, `偷走了「${c.n}」`); } }
      if (a.wear) { const w = this.pick(Object.values(this.run.equip).filter(x => x && x.dur > 0)); if (w) w.dur--; }
      e.act = e.d.next ? e.d.next(this, e, i) : (i + 1) % e.d.acts.length;
      if (e.d.onEnd) e.d.onEnd(this, e);
      if (e.st.逃走 && !(a.self && a.self.逃走) && --e.st.逃走 <= 0) { delete e.st.逃走; if (e.stolen) { const j = this.run.deck.findIndex(c => c.id === e.stolen.id); if (j >= 0) this.run.deck.splice(j, 1); this.say(e, `帶著「${e.stolen.n}」逃走了`); } e.stolen = null; e.hp = 0; e.fled = true; await this.emit('flee', { u: e }); if (!this.alive().length) this.finish('win'); return; }
      this.tickEnd(e); if (e.hp > 0) { DECAY_E.forEach(n => this.dec(e, n)); delete e.st.遲滯; }
    }
    await this.emit('eend', { u: e });
  }
}

/* ═════════════ 卡牌文字 ═════════════ */
function kit(c, target, run) {
  const live = !!c; const n = (v, b) => `<b class="${v > b ? 'up' : v < b ? 'dn' : ''}">${v}</b>`; const plain = s => `<b>${s}</b>`;
  return {
    live, faith: () => live ? c.faith : 0, st: s => live ? c.stat(s) : 0, block: () => live ? c.p.block : 0,
    a: (b, s = 1) => { if (live) return n(c.calc(target, b, { stat: s }), b + Math.floor(c.run.base.力量 * s) + c.weapon()); return plain(b) + (s === 1 ? '<i>＋力量</i>' : '<i>＋力量½</i>'); },
    m: b => live ? n(c.calc(target, b, { magic: 1 }), b + c.run.base.智力) : plain(b) + '<i>＋智力</i>',
    b: b => live ? n(b + c.stat('體質'), b + c.run.base.體質) : plain(b) + '<i>＋體質</i>',
    g: b => live ? n(b + c.stat('敏捷'), b + c.run.base.敏捷) : plain(b) + '<i>＋敏捷</i>',
    w: b => live ? n(b + c.stat('智力'), b + c.run.base.智力) : plain(b) + '<i>＋智力</i>',
    h: b => live ? n(b + c.stat('意志'), b + c.run.base.意志) : plain(b) + '<i>＋意志</i>',
  };
}
function cardText(card, c, target) {
  const d = T[card.n], kw = []; if (val(d.inn, card.u)) kw.push('固有'); if (val(d.ret, card.u)) kw.push('保留'); if (val(d.ex, card.u)) kw.push('消耗');
  let t = d.text(card.u, kit(c, target)); if (d.slam && c) t = `造成等同目前裝甲值的傷害（<b>${c.calc(target, c.p.block, { flat: 1 })}</b>）。`;
  return t + (kw.length ? `<em>${kw.join('・')}</em>` : '');
}

/* ═════════════ 冒險 ═════════════ */
function overweight(r) { return weight(r) > maxWeight(r); }
const weight = r => r.relics.reduce((s, n) => s + D.RELICS[n].w, 0);
const maxWeight = r => 10 + r.base.力量 * 5;
const uidc = r => 'c' + (r.cid++);
const pickR = (r, a) => a[Math.floor(rngStep(r) * a.length)];
const shuf = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rngStep(r) * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };

function newRun(meta, diff, seed) {
  const C = D.CLASS, s = meta.soul || {}; const L = k => s[k] || 0;
  const r = { v: 1, seed: seed || (Math.random() * 1e9 | 0), diff, act: 0, cid: 1, hp: C.hp, maxHp: C.hp, gold: 50 + L('purse') * 25, food: 100, water: 100, base: Object.assign({}, C.base), level: 1, exp: 0, expNeed: 45, deck: [], relics: ['被遺忘的吊墜'], equip: {}, potions: [], potionMax: 3 + L('belt'), branch: null, map: null, at: null, route: [], stars: [], kills: { 小怪: 0, 菁英: 0, BOSS: 0 }, nodes: 0, soulGain: 0, rerolls: L('reroll'), bosses: null, pending: null, seen: [], fights: 0, time: 0, removed: 0 };
  r.rs = r.seed; r.bosses = shuf(r, D.BOSSES.slice()); if (r.bosses[0] === '鷹身女妖') { const j = rngStep(r) < .5 ? 1 : 2; [r.bosses[0], r.bosses[j]] = [r.bosses[j], r.bosses[0]]; }
  for (const n of D.STARTER) r.deck.push({ id: uidc(r), n, u: 0 });
  for (const k in C.equip) r.equip[k] = { n: C.equip[k], dur: D.EQUIP[C.equip[k]].dur, lv: 0 };
  r.maxHp += L('vigor') * 4; r.hp = r.maxHp; r.base.力量 += L('might'); r.base.敏捷 += L('swift'); r.base.體質 += L('guard');
  if (L('relic')) gainRelic(r, pickRelic(r, '普通')); if (L('forge')) shuf(r, r.deck).slice(0, 2).forEach(c => { c.u = 1; });
  genMap(r); return r;
}

/* 地圖：15 層，路徑不交叉。第 1 層小怪、第 8 層寶箱、第 14 層營火、第 15 層 BOSS */
function genMap(r) {
  const LN = D.LAYERS, COLS = 5; let layers;
  for (let tries = 0; tries < 60; tries++) {
    const g = Array.from({ length: LN }, () => ({})); const link = (l, a, b) => { g[l][a].next.add(b); if (!g[l + 1][b]) g[l + 1][b] = { next: new Set() }; };
    g[0][2] = { next: new Set() }; const starts = shuf(r, [0, 1, 2, 3, 4]).slice(0, 3).sort(); starts.forEach(s => link(0, 2, s));
    for (let p = 0; p < 5; p++) { let c = starts[p % 3]; for (let l = 1; l < LN - 2; l++) { let opts = [c - 1, c, c + 1].filter(x => x >= 0 && x < COLS).filter(x => { if (x === c) return true; const o = g[l][x]; return !(o && o.next.has(c)); }); const n = pickR(r, opts); link(l, c, n); c = n; } }
    for (const c in g[LN - 2]) link(LN - 2, +c, 2);
    layers = g.map((o, l) => Object.keys(o).map(Number).sort((a, b) => a - b).map(c => ({ l, c, next: [...o[c].next].sort((a, b) => a - b), t: null, v: 0 })));
    const node = (l, c) => layers[l].find(n => n.c === c), solo = ['營火', '商人', '鍛造', '菁英'];
    layers.forEach((L, l) => L.forEach(n => {
      if (l === 0) n.t = '小怪'; else if (l === 7) n.t = '寶箱'; else if (l === LN - 2) n.t = '營火'; else if (l === LN - 1) n.t = 'BOSS';
      else { const par = layers[l - 1].filter(x => x.next.includes(n.c)); for (let k = 0; k < 30; k++) { const q = rngStep(r); const t = q < .46 ? '小怪' : q < .66 ? '事件' : q < .78 ? '菁英' : q < .87 ? '營火' : q < .94 ? '商人' : '鍛造'; if (t === '菁英' && l < 4) continue; if (t === '營火' && (l < 4 || l === LN - 3)) continue; if (solo.includes(t) && par.some(x => x.t === t)) continue; n.t = t; break; } n.t = n.t || '小怪'; }
    }));
    const cnt = t => layers.flat().filter(n => n.t === t).length; if (cnt('商人') >= 1 && cnt('鍛造') >= 1 && cnt('菁英') >= 2 && cnt('營火') >= 4) break;
  }
  const E = D.ENCOUNTERS[r.act]; let bagN = [], bagE = [];
  const bag = (b, src) => { if (!b.length) b.push(...shuf(r, src)); return b.pop(); };
  layers.forEach((L, l) => L.forEach(n => { if (n.t === '小怪') n.e = l < 3 ? pickR(r, E.weak) : bag(bagN, E.normal); if (n.t === '菁英') n.e = bag(bagE, E.elite); if (n.t === 'BOSS') n.e = [r.bosses[r.act]]; }));
  r.map = layers; r.at = null; r.route = []; r.stars = [];
}
const nodeAt = (r, p) => p && r.map[p[0]].find(n => n.c === p[1]);
function nextNodes(r) { if (!r.at) return r.map[0]; const n = nodeAt(r, r.at); return (r.map[n.l + 1] || []).filter(x => n.next.includes(x.c)); }
/* 從目前位置（或已規劃路線末端）找一條到目標的路 */
function pathTo(r, from, target) { const goal = target.l + ',' + target.c; const q = from.map(n => [n]); const seen = new Set(); while (q.length) { const p = q.shift(), n = p[p.length - 1], k = n.l + ',' + n.c; if (k === goal) return p; if (seen.has(k) || n.l >= target.l) continue; seen.add(k); for (const x of (r.map[n.l + 1] || [])) if (n.next.includes(x.c)) q.push([...p, x]); } return null; }

/* 取得物品 */
function pickRelic(r, rar) { const own = new Set(r.relics); let P = Object.values(D.RELICS).filter(x => x.rar !== '初始' && !own.has(x.name) && (!rar || (rar === '罕見' ? x.rar !== '普通' : x.rar === rar))); if (!P.length) P = Object.values(D.RELICS).filter(x => x.rar !== '初始' && !own.has(x.name)); if (!P.length) return null; if (!rar) { const q = rngStep(r), w = q < .6 ? '普通' : q < .88 ? '罕見' : '稀有'; const Q = P.filter(x => x.rar === w); if (Q.length) P = Q; } return pickR(r, P).name; }
function gainRelic(r, n) { if (!n || r.relics.includes(n)) return; r.relics.push(n); const d = D.RELICS[n]; if (d.got) d.got(r); }
function cardPool(r, rare) { return Object.values(T).filter(c => c.rar !== '唯一' && !['斬擊', '格擋'].includes(c.name) && (c.pool === '初始' || c.pool === r.branch) && (!rare || c.rar !== '普通')); }
function rollCards(r, n, rare) { const out = []; let guard = 0; while (out.length < n && guard++ < 200) { const q = rngStep(r), rar = rare ? (q < .7 ? '罕見' : '稀有') : q < .62 ? '普通' : q < .91 ? '罕見' : '稀有'; let P = cardPool(r).filter(c => c.rar === rar); if (r.branch && rngStep(r) < .5) { const B = P.filter(c => c.pool === r.branch); if (B.length) P = B; } if (!P.length) continue; const c = pickR(r, P); if (!out.some(x => x.n === c.name)) out.push({ n: c.name, u: !c.noUp && rngStep(r) < .06 + r.act * .1 ? 1 : 0 }); } return out; }
function addCard(r, c) { const k = { id: uidc(r), n: c.n, u: c.u ? 1 : 0 }; r.deck.push(k); return k; }
function rollEquip(r, min) { let P = Object.values(D.EQUIP).filter(e => (!min || e.rar !== '普通') && !Object.values(r.equip).some(q => q && q.n === e.name)); const q = rngStep(r); const Q = P.filter(e => e.rar === (min ? (q < .55 ? '罕見' : '稀有') : q < .35 ? '普通' : q < .85 ? '罕見' : '稀有')); return pickR(r, Q.length ? Q : P).name; }
function rollPotion(r) { const q = rngStep(r); return pickR(r, Object.keys(D.POTIONS).filter(k => D.POTIONS[k].rar === (q < .68 ? '普通' : '罕見'))); }
function gainPotion(r) { if (r.potions.length >= r.potionMax) return null; const p = rollPotion(r); r.potions.push(p); return p; }
function wear(r, tier) { const n = tier === 'BOSS' ? 4 : tier === '菁英' ? 3 : 2, br = []; for (const s in r.equip) { const q = r.equip[s]; if (q && q.dur > 0) { q.dur = Math.max(0, q.dur - n); if (!q.dur) br.push(q.n); } } return br; }
function gainExp(r, n) { r.exp += n; let up = 0; while (r.exp >= r.expNeed) { r.exp -= r.expNeed; r.level++; r.expNeed = Math.round(r.expNeed * 1.3); up++; } return up; }

/* 戰後獎勵 */
function victory(r, tier, opt = {}) {
  const df = D.DIFF[r.diff], b = (a, w) => a + Math.floor(rngStep(r) * w); r.kills[tier]++; r.fights++;
  const cost = tier === 'BOSS' ? 30 : 10; r.food = Math.max(0, r.food - cost); r.water = Math.max(0, r.water - cost);
  let gold = tier === 'BOSS' ? b(120, 41) : tier === '菁英' ? b(65, 31) : b(40, 31); gold = Math.round(gold * df.gold); for (const n of r.relics) gold += D.RELICS[n].goldBonus || 0; for (const n of r.relics) if (D.RELICS[n].end) D.RELICS[n].end(r);
  const soul = Math.round((tier === 'BOSS' ? 40 : tier === '菁英' ? 18 : b(8, 5)) * df.soul), exp = tier === 'BOSS' ? 60 : tier === '菁英' ? 32 : 18;
  const w = { tier, gold, soul, exp, broke: wear(r, tier), cards: rollCards(r, 3, tier === 'BOSS'), items: [] };
  r.gold += gold; r.soulGain += soul; w.ups = gainExp(r, exp); w.branch = !r.branch && r.level >= 3;
  if (tier !== '小怪' || opt.bonus) w.items.push({ k: 'relic', n: pickRelic(r, tier === 'BOSS' ? '罕見' : undefined) });
  if (tier === 'BOSS' || rngStep(r) < (tier === '菁英' ? .35 : .1)) w.items.push({ k: 'equip', n: rollEquip(r, tier !== '小怪') });
  if (rngStep(r) < (tier === '小怪' ? .32 : .5)) w.items.push({ k: 'potion', n: rollPotion(r) });
  w.items = w.items.filter(x => x.n); return w;
}
const LEVEL = { 力量: '攻擊傷害 +1、負重上限 +5', 敏捷: '行動更快，迴避裝甲 +1', 體質: '防禦裝甲 +1，承受傷害 -1', 意志: '抵抗負面狀態 +5%，治療 +1', 智力: '魔法 +1，每回合魔力 +1', 生命: '最大生命 +8 並恢復 8 點' };
function levelOpts(r) { return shuf(r, Object.keys(LEVEL)).slice(0, 3); }
function levelUp(r, k) { if (k === '生命') { r.maxHp += 8; r.hp += 8; } else r.base[k]++; r.maxHp += 3; r.hp = Math.min(r.maxHp, r.hp + 6); }
function setBranch(r, b) { r.branch = b; if (b === '鐵衛') r.base.體質++; if (b === '魔劍士') r.base.智力 += 3; addCard(r, { n: D.BRANCH[b].card, u: 1 }); }
/* 依牌組推薦轉職 */
function suggest(r) { const s = { 劍豪: 0, 鐵衛: 0, 魔劍士: 0 }; for (const c of r.deck) { const d = T[c.n]; if (['斬擊', '格擋'].includes(c.n)) continue; if (d.type.includes('攻擊')) s.劍豪++; if (d.type.includes('防禦')) s.鐵衛 += 1.6; if (d.type.includes('技能') || d.type.includes('能力')) s.魔劍士 += .9; } s.鐵衛 += Math.max(0, r.base.體質 - 3) * 2; s.魔劍士 += Math.max(0, r.base.智力 - 1) * 2.5; s.劍豪 += Math.max(0, r.base.力量 - 3) + Math.max(0, r.base.敏捷 - 2); return Object.keys(s).sort((a, b) => s[b] - s[a])[0]; }

const PRICE = { 普通: 50, 罕見: 85, 稀有: 140 }, RP = { 普通: 130, 罕見: 190, 稀有: 270 }, PP = { 普通: 40, 罕見: 65 };
function shop(r) { const j = p => Math.round(p * (.9 + rngStep(r) * .2)); const rel = []; for (let i = 0; i < 3; i++) { const n = pickRelic(r); if (n && !rel.some(x => x.n === n)) rel.push({ n, p: j(RP[D.RELICS[n].rar]) }); } const e = rollEquip(r); return { cards: rollCards(r, 5).map(c => ({ n: c.n, u: c.u, p: j(PRICE[T[c.n].rar] + (c.u ? 25 : 0)) })), relics: rel, potions: [0, 1, 2].map(() => { const n = rollPotion(r); return { n, p: j(PP[D.POTIONS[n].rar]) }; }), equip: [{ n: e, p: j(D.EQUIP[e].price) }], up: 60, ups: 0 }; }
function smith(r) { const a = rollEquip(r), L = [{ n: a, p: Math.round(D.EQUIP[a].price * .9) }]; for (let i = 0; i < 8 && L.length < 3; i++) { const b = rollEquip(r, i > 2); if (!L.some(x => x.n === b)) L.push({ n: b, p: Math.round(D.EQUIP[b].price * .9) }); } return { equip: L, up: 50, forge: 60 }; }
const removeCost = r => 60 + r.removed * 20;
function sellPrice(n) { return Math.round(D.EQUIP[n].price * .35); }
function rollEvent(r) { let P = D.EVENTS.filter(e => !r.seen.includes(e.id)); if (!P.length) { r.seen = []; P = D.EVENTS; } const e = pickR(r, P); r.seen.push(e.id); return e.id; }
function score(r, win) { const k = r.kills; return Math.round((k.小怪 * 10 + k.菁英 * 40 + k.BOSS * 120 + r.nodes * 4 + r.relics.length * 5 + (win ? 400 : 0)) * D.DIFF[r.diff].soul); }

/* 事件工具：ask 由畫面層提供 pickCard / pickReward */
function toolkit(r, ask) {
  return {
    r, rng: () => rngStep(r), gold: n => { r.gold = Math.max(0, r.gold + n); }, hp: n => { r.hp = n > 0 ? Math.min(r.maxHp, r.hp + n) : Math.max(1, r.hp + n); }, hpUp: n => { r.maxHp += n; r.hp += n; }, soul: n => { r.soulGain += n; }, exp: n => { r.exp = Math.min(r.expNeed - 1, r.exp + n); },
    relic: rar => { const n = pickRelic(r, rar); if (!n) { r.gold += 80; return '80 金幣'; } gainRelic(r, n); if (ask.got) ask.got('relic', n); return `「${n}」`; }, relicBy: n => gainRelic(r, n), potion: () => { const p = gainPotion(r); return p ? `「${p}」` : null; },
    equip: () => { const n = rollEquip(r, true), d = D.EQUIP[n], old = r.equip[d.slot]; r.equip[d.slot] = { n, dur: d.dur, lv: 0 }; if (old) r.gold += sellPrice(old.n); return `「${n}」（已裝備，舊裝備換成 ${old ? sellPrice(old.n) : 0} 金幣）`; }, repair: () => { for (const s in r.equip) if (r.equip[s]) r.equip[s].dur = D.EQUIP[r.equip[s].n].dur; },
    upgrade: async () => { const c = await ask.pickCard('選擇要強化的牌', r.deck.filter(canUp), 'up'); if (c) c.u = 1; return !!c; }, remove: async () => { const c = await ask.pickCard('選擇要移除的牌', r.deck.slice(), 'rm'); if (c) r.deck.splice(r.deck.indexOf(c), 1); return !!c; },
    dupe: async () => { const c = await ask.pickCard('選擇要複製的牌', r.deck.slice()); if (!c) return null; addCard(r, c); return `你學會了他的「${c.n}」。`; },
    transform: async () => { const c = await ask.pickCard('選擇要變化的牌', r.deck.slice()); if (!c) return null; const [n] = rollCards(r, 1); c.n = n.n; const o = c.u; c.u = n.u; return `那張牌變成了「${n.n}」。`; },
    card: async rare => { const c = await ask.pickReward(rollCards(r, 3, rare)); if (!c) return null; addCard(r, c); return `你習得了「${c.n}」。`; },
  };
}
const canUp = c => !c.u && !T[c.n].noUp;

const ENGINE = { Combat, TUNE, rngStep, val, kit, cardText, newRun, genMap, nodeAt, nextNodes, pathTo, overweight, weight, maxWeight, pickRelic, gainRelic, rollCards, addCard, rollEquip, gainPotion, victory, LEVEL, levelOpts, levelUp, setBranch, suggest, shop, smith, removeCost, sellPrice, rollEvent, score, toolkit, canUp };
root.ENGINE = ENGINE; if (typeof module !== 'undefined') module.exports = ENGINE;
})(typeof window !== 'undefined' ? window : globalThis);
