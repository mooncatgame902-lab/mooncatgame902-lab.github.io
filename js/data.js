/* 輪迴尖塔 — 資料層。數值以三份設計表（第一層怪物／飾品效果／騎士牌組）為準；標「※」為設計表沒有定義、由程式補上的規則。 */
(function (root) {
'use strict';

/* ───────── 狀態 ───────── kind: buff / debuff / mark */
const STATUS = {
  力量: ['buff', 'fist', '攻擊造成的傷害 +{n}。'],
  敏捷: ['buff', 'boot', '在速度條上移動得更快，每點約快 11%。'],
  智力: ['buff', 'book', '魔法傷害與魔法裝甲 +{n}。'],
  意志: ['buff', 'pendant', '每點提高 5% 抵抗負面狀態的機率，並增加治療量。'],
  體質: ['buff', 'armor', '防禦牌獲得的裝甲 +{n}；扣到生命的每次傷害 -{n}（至少 1 點）。'],
  破甲: ['buff', 'whet', '攻擊命中裝甲時，額外削去 {n} 點裝甲。'],
  持續護甲: ['buff', 'mail', '每回合開始時獲得 {n} 點裝甲。'],
  劍氣: ['buff', 'qi', '劍氣流派的資源，供「劍氣外放」「劍氣護體」等牌使用。'],
  心眼: ['buff', 'eye', '下一張攻擊牌的傷害提高 {n}×40%。'],
  穿甲: ['buff', 'dagger', '下一次攻擊無視裝甲。'],
  瞄準: ['buff', 'eye', '下一次攻擊必定暴擊，傷害 +50%。'],
  激怒: ['buff', 'e_cyclops', '力量 +{n}×5。'],
  燃燒之刃: ['buff', 'flame', '下一張攻擊牌命中時附加 {n} 層燃燒。'],
  雷霆之刃: ['buff', 'bolt', '下 {n} 張攻擊牌會落雷，對所有敵人造成 6＋智力×2 點魔法傷害。'],
  舉盾: ['buff', 'shield', '下 {n} 次受到的攻擊，傷害降低 50%。'],
  反擊: ['buff', 'trap', '直到下回合，每次受到攻擊使對方增加 {n} 層流血。'],
  刁鑽: ['buff', 'dagger', '你的攻擊每次造成傷害，額外附加 {n} 層流血。'],
  淬毒: ['buff', 'p_green', '你的攻擊每次造成傷害，附加 {n} 層中毒。'],
  心眼流轉: ['buff', 'eye', '每回合開始時獲得 {n} 層心眼。'],
  信念凝聚: ['buff', 'pendant', '每回合開始時獲得 {n} 張「信念」。'],
  劍氣場: ['buff', 'qi', '每回合開始時獲得 {n} 層劍氣。'],
  嗜血: ['buff', 'heart', '每回合開始時，恢復所有敵人流血總和 {n}% 的生命。'],
  裝甲整備: ['buff', 'armor', '回合開始時保留 50% 的剩餘裝甲。'],
  魔力呼吸: ['buff', 'mana', '每回合開始時恢復 {n} 點魔力。'],
  魔力護甲: ['buff', 'gem_p', '每回合開始時消耗 10 點魔力，獲得 {n} 點裝甲。'],
  疊甲: ['buff', 'shield', '下回合開始時獲得 {n} 點裝甲。'],
  蓄能: ['buff', 'battery', '下回合開始時獲得 {n} 點能量。'],
  減費: ['buff', 'gem_y', '下一張牌的能量消耗降低 {n} 點。'],
  頭顱: ['buff', 'h_horn', '找回了頭顱：力量 +3，敏捷 +3。'],
  喚醒: ['buff', 'gem_y', '每回合開始時力量 +1、敏捷 +1。'],
  生存本能: ['buff', 'heart', '受到的傷害 -40%。'],
  逃走: ['buff', 'boot', '每次自己回合結束時 -1，歸零時帶著贓物逃離戰鬥。'],
  沉眠: ['mark', 'clock', '受到的傷害 -20%。每回合結束 -1，歸零時甦醒。'],
  失去的頭顱: ['mark', 'helmet', '造成的傷害 -50%，受到的傷害 -25%。每回合開始 -1。'],
  行動緩慢: ['mark', 'clock', '敏捷固定為 1。'],
  自爆倒數: ['mark', 'firebomb', '倒數歸零時自爆，造成等同剩餘生命的傷害。'],
  流血: ['debuff', 'drop', '回合結束時失去 {n} 點生命（無視裝甲），然後層數減半。'],
  中毒: ['debuff', 'skull', '回合開始時失去 {n} 點生命（無視裝甲），然後 -1 層。'],
  燃燒: ['debuff', 'flame', '回合結束時受到 {n} 點傷害（可用裝甲抵擋），然後層數減半。'],
  虛弱: ['debuff', 'feather', '造成的傷害 -25%。剩餘 {n} 回合。'],
  易損: ['debuff', 'shards', '受到的傷害 +50%。剩餘 {n} 回合。'],
  裂甲: ['debuff', 'hammer', '裝甲受到的傷害 +25%。剩餘 {n} 回合。'],
  恐懼: ['debuff', 'e_ghost', '回合開始時少抽 1 張牌。剩餘 {n} 回合。'],
  泥濘: ['debuff', 'boot', '敏捷 -{n}。每回合 -1 層。'],
  嘲諷: ['debuff', 'shield', '單體攻擊只能以嘲諷你的敵人為目標。剩餘 {n} 回合。'],
  破綻: ['debuff', 'eye', '決鬥家的連刺會依層數重複施放。'],
  穿刺羽毛: ['debuff', 'feather', '每打出一張牌，獲得 {n} 層流血。最多 4 層，回合結束時層數減半。'],
  狩獵標記: ['debuff', 'eye', '受到的傷害 +40%。剩餘 {n} 回合。'],
  陷阱: ['debuff', 'trap', '打出被標記類型的牌時，獲得 10 層流血。剩餘 {n} 回合。'],
  抽牌減少: ['debuff', 'book', '下回合少抽 {n} 張牌。'],
  千刀萬剮: ['debuff', 'w_blood', '每次受到攻擊傷害時，額外獲得 {n}×2 層流血。'],
  遲滯: ['debuff', 'trap', '敏捷 -{n}，直到自己的回合結束。'],
};

/* ───────── 卡牌 ─────────
 * k 是文字輔助：k.a(4)=攻擊傷害  k.b(4)=體質裝甲  k.g(4)=敏捷裝甲  k.m(6)=魔法傷害  k.w(6)=魔法裝甲  k.h(3)=治療 */
const CARDS = {};
const C = (name, type, rar, cost, target, text, play, o = {}) => { CARDS[name] = Object.assign({ name, type: type.split('/'), rar, cost: Array.isArray(cost) ? cost : [cost, cost], target, text, play, pool: '初始' }, o); };
const bleed = async (c, t, base, m = 1, o) => { const d = await c.attack(t, base, o); if (d > 0) c.apply(t, '流血', d * m); return d; };
const pickOne = (c, title, list) => c.chooseOption(title, list);

C('斬擊', '攻擊', '普通', 1, 'enemy', (u, k) => `造成 ${k.a(u ? 6 : 4)} 點傷害。`, (c, t, u) => c.attack(t, u ? 6 : 4));
C('格擋', '防禦', '普通', 1, 'self', (u, k) => `獲得 ${k.b(u ? 6 : 4)} 點裝甲。`, (c, t, u) => c.blockCon(u ? 6 : 4));
C('順劈斬', '攻擊', '普通', 2, 'all', (u, k) => `對所有敵人造成 ${k.a(u ? 10 : 6)} 點傷害，並附加等同傷害的流血。`, async (c, t, u) => { for (const e of c.alive()) await bleed(c, e, u ? 10 : 6, 1, { sweep: 1 }); });
C('袈裟斬', '攻擊', '普通', 2, 'enemy', (u, k) => `造成 ${k.a(u ? 8 : 6)} 點傷害。若敵人沒有裝甲，傷害 +${u ? 50 : 25}%。`, (c, t, u) => c.attack(t, u ? 8 : 6, { mul: t.block <= 0 ? (u ? 1.5 : 1.25) : 1 }));
C('近身搏擊', '攻擊', '普通', 0, 'enemy', (u, k) => `造成 ${k.a(2, .5)} 點傷害。被裝甲格擋則抽 1 張牌，否則施加 1 層易損。`, async (c, t) => { const had = t.block > 0; await c.attack(t, 2, { stat: .5 }); if (had) await c.draw(1); else c.apply(t, '易損', 1); }, { noUp: 1 });
C('緊急迴避', '防禦', '普通', 0, 'self', (u, k) => `獲得 ${k.g(4)} 點裝甲。`, (c) => c.blockAgi(4), { ex: 1, noUp: 1 });
C('磨利刀刃', '技能', '普通', 1, 'self', u => `獲得 ${u ? 5 : 3} 點破甲。`, (c, t, u) => c.gain('破甲', u ? 5 : 3));
C('二連斬', '攻擊', '普通', 1, 'enemy', (u, k) => `造成 ${k.a(u ? 5 : 3)} 點傷害兩次。`, async (c, t, u) => { for (let i = 0; i < 2; i++) await c.attack(t, u ? 5 : 3); });
C('刺擊', '攻擊', '普通', 1, 'enemy', (u, k) => `造成 ${k.a(u ? 6 : 4)} 點傷害，並附加等同傷害的流血。`, (c, t, u) => bleed(c, t, u ? 6 : 4));
C('千刀萬剮', '攻擊', '罕見', 2, 'enemy', (u, k) => `造成 ${k.a(u ? 12 : 8)} 點傷害，附加等同傷害的流血與 ${u ? 2 : 1} 層千刀萬剮。`, async (c, t, u) => { await bleed(c, t, u ? 12 : 8); c.apply(t, '千刀萬剮', u ? 2 : 1); });
C('慎重斬擊', '攻擊/防禦', '普通', 1, 'enemy', (u, k) => `造成 ${k.a(u ? 5 : 3)} 點傷害，獲得 ${k.b(u ? 5 : 3)} 點裝甲。`, async (c, t, u) => { await c.attack(t, u ? 5 : 3); c.blockCon(u ? 5 : 3); });
C('熱血沸騰', '技能', '普通', 0, 'self', u => `失去 6 點生命。獲得 ${u ? 3 : 2} 點能量，本回合力量 +${u ? 3 : 2}。`, (c, t, u) => { c.loseHp(6); c.energy += u ? 3 : 2; c.temp('力量', u ? 3 : 2); });
C('緊急包紮', '技能', '普通', 0, 'self', (u, k) => `恢復 ${k.h(u ? 5 : 3)} 點生命。`, (c, t, u) => c.heal((u ? 5 : 3) + c.stat('意志')), { ex: 1 });
C('魯莽衝鋒', '攻擊', '普通', 1, 'enemy', (u, k) => `造成 ${k.a(u ? 14 : 10)} 點傷害，隨機捨棄 2 張手牌。`, async (c, t, u) => { await c.attack(t, u ? 14 : 10); await c.discardRandom(2); });
C('深呼吸', '技能', '罕見', 1, 'self', u => `抽 ${u ? 3 : 2} 張牌，然後選擇 2 張手牌捨棄。`, async (c, t, u) => { await c.draw(u ? 3 : 2); await c.discardChoose(2); });
C('決死之劍', '攻擊', '罕見', 2, 'enemy', (u, k) => `失去 10 點生命${u ? '（不會低於 1）' : ''}，造成 ${k.a(u ? 14 : 10)} 點傷害。自身生命低於 50% 時傷害 +50%。`, async (c, t, u) => { c.loseHp(10, u); if (c.p.hp > 0) await c.attack(t, u ? 14 : 10, { mul: c.p.hp < c.p.maxHp * .5 ? 1.5 : 1 }); });
C('看穿', '技能', '普通', 1, 'enemy', u => `施加 ${u ? 3 : 2} 層易損。`, (c, t, u) => c.apply(t, '易損', u ? 3 : 2));
C('埋伏', '攻擊', '普通', 3, 'all', (u, k) => `對所有敵人造成 ${k.a(u ? 8 : 6)} 點傷害，施加 ${u ? 3 : 2} 層易損與虛弱。被卡牌效果捨棄時，回合結束自動打出。`, async (c, t, u) => { for (const e of c.alive()) { await c.attack(e, u ? 8 : 6, { sweep: 1 }); c.apply(e, '易損', u ? 3 : 2); c.apply(e, '虛弱', u ? 3 : 2); } });
C('刁鑽', '能力', '普通', 1, 'self', u => `本場戰鬥中，你的攻擊每次造成傷害額外附加 ${u ? 7 : 5} 層流血。`, (c, t, u) => c.gain('刁鑽', u ? 7 : 5));
C('戰鬥步伐', '能力', '普通', 1, 'self', u => `本場戰鬥中敏捷 +${u ? 3 : 2}。`, (c, t, u) => c.gain('敏捷', u ? 3 : 2));
C('先見之明', '攻擊/技能/防禦', '罕見', 2, 'enemy', (u, k) => `依敵人意圖──攻擊：獲得 ${k.b(u ? 8 : 6)} 裝甲；防禦：造成 ${k.a(u ? 8 : 6)} 傷害；減益：抽 ${u ? 3 : 2} 張牌。`, async (c, t, u) => { const i = c.intentKinds(t); if (i.atk) c.blockCon(u ? 8 : 6); if (i.def) await c.attack(t, u ? 8 : 6); if (i.deb) await c.draw(u ? 3 : 2); if (!i.atk && !i.def && !i.deb) await c.draw(1); }, { ex: 1, ret: [0, 1] });
C('防守反擊', '防禦', '罕見', 2, 'self', (u, k) => `獲得 ${k.b(u ? 12 : 8)} 點裝甲。直到下回合，每次受到攻擊使對方增加 ${u ? 5 : 3} 層流血。`, (c, t, u) => { c.blockCon(u ? 12 : 8); c.gain('反擊', u ? 5 : 3); });
C('燕返', '攻擊', '稀有', 1, 'enemy', (u, k) => `造成 ${k.a(6)} 點傷害 ${u ? 4 : 3} 次，並附加等同傷害的流血。`, async (c, t, u) => { for (let i = 0; i < (u ? 4 : 3); i++) await bleed(c, t, 6); });
C('犧牲奉獻', '技能', '普通', 1, 'self', u => `選擇一張手牌消耗，抽取等同其能量消耗${u ? ' +1 ' : '數'}的牌。`, async (c, t, u) => { const x = await c.chooseHand('選擇一張手牌消耗', 1); for (const k of x) { const n = c.baseCost(k); await c.exhaust(k); await c.draw(n + (u ? 1 : 0)); } }, { ex: 1 });
C('淬毒', '能力', '罕見', [2, 1], 'self', () => '本場戰鬥中，你的攻擊每次造成傷害附加 1 層中毒。', c => c.gain('淬毒', 1));
C('心眼', '能力', '稀有', 2, 'self', u => `每回合開始時獲得 ${u ? 2 : 1} 層心眼（下一張攻擊牌傷害提高）。`, (c, t, u) => { c.gain('心眼流轉', u ? 2 : 1); c.gain('心眼', 1); }, { inn: [0, 1] });
C('凝聚的信念', '能力', '稀有', [4, 3], 'self', u => `將 1 張「被凝聚的信念」與 ${u ? 2 : 1} 張「信念」加入手牌。每回合開始時獲得 1 張「信念」。`, async (c, t, u) => { await c.addHand('被凝聚的信念', u); for (let i = 0; i < (u ? 2 : 1); i++) await c.addHand('信念', u); c.gain('信念凝聚', 1); }, { faith: 1 });
C('被凝聚的信念', '攻擊', '唯一', 2, 'enemy', (u, k) => `無視裝甲，造成 ${k.a((u ? 8 : 5) + k.faith() * 3 + k.st('意志'))} 點傷害。本場戰鬥每打出一張帶有「信念」之名的牌，傷害 +3。`, (c, t, u) => c.attack(t, (u ? 8 : 5) + c.stat('意志') + c.faith * 3, { pierce: 1 }), { faith: 1 });
C('信念', '技能', '唯一', 0, 'self', () => '選擇一項：下回合獲得 1 點能量／抽 1 張牌／本回合力量 +3。', async c => pickOne(c, '信念', [['下回合獲得 1 點能量', 'battery', () => c.gain('蓄能', 1)], ['抽 1 張牌', 'book', () => c.draw(1)], ['本回合力量 +3', 'fist', () => c.temp('力量', 3)]]), { ex: 1, ret: [0, 1], faith: 1 });
C('剖腹', '攻擊', '普通', 2, 'enemy', (u, k) => `造成 ${k.a(8)} 點傷害，並附加等同傷害兩倍的流血。${u ? '本回合失去過生命時，消耗降低 1 點。' : ''}`, (c, t) => bleed(c, t, 8, 2), { costMod: (c, u) => (u && c.lostHp ? -1 : 0) });
C('死鬥', '技能', '普通', 0, 'self', u => `失去 5 點生命${u ? '（不會低於 1）' : ''}，本回合力量 +5。使用時生命低於 50%，效果持續到戰鬥結束。`, (c, t, u) => { const low = c.p.hp < c.p.maxHp * .5; c.loseHp(5, u); low ? c.gain('力量', 5) : c.temp('力量', 5); });

const B1 = { pool: '劍豪' }, B2 = { pool: '鐵衛' }, B3 = { pool: '魔劍士' };
C('劍氣斬', '攻擊', '普通', 1, 'enemy', (u, k) => `造成 ${k.a(u ? 10 : 8)} 點傷害，獲得 ${u ? 2 : 1} 層劍氣。`, async (c, t, u) => { await c.attack(t, u ? 10 : 8); c.gain('劍氣', u ? 2 : 1); }, B1);
C('弱點突刺', '攻擊', '普通', 1, 'enemy', (u, k) => `造成 ${k.a(u ? 8 : 6)} 點傷害，並附加等同傷害兩倍的流血。`, (c, t, u) => bleed(c, t, u ? 8 : 6, 2), B1);
C('迅捷斬擊', '攻擊', '普通', 1, 'enemy', (u, k) => `造成 ${k.a(u ? 8 : 6)} 點傷害並附加等同傷害的流血。直到下回合，敏捷 +${u ? 2 : 1}。`, async (c, t, u) => { await bleed(c, t, u ? 8 : 6); c.temp('敏捷', u ? 2 : 1); }, B1);
C('高速移動', '防禦', '普通', 0, 'self', (u, k) => `獲得 ${k.g(u ? 8 : 6)} 點裝甲，敏捷 +1。`, (c, t, u) => { c.blockAgi(u ? 8 : 6); c.gain('敏捷', 1); }, { ex: [1, 0], pool: '劍豪' });
C('劍氣護體', '防禦', '普通', 2, 'self', (u, k) => `獲得 ${k.b(u ? 8 : 6)} 點裝甲。每 ${u ? 1 : 2} 層劍氣再獲得 1 點裝甲。`, (c, t, u) => c.blockCon((u ? 8 : 6) + Math.floor(c.stat('劍氣') / (u ? 1 : 2))), B1);
C('凝聚劍氣', '技能', '罕見', 1, 'self', u => `獲得 ${u ? 5 : 3} 層劍氣。`, (c, t, u) => c.gain('劍氣', u ? 5 : 3), { ex: 1, pool: '劍豪' });
C('劍氣外放', '攻擊', '罕見', [3, 2], 'all', (u, k) => `消耗所有劍氣，對隨機敵人造成 ${k.a(u ? 8 : 6)} 點傷害。每消耗 1 層劍氣，重複施放 1 次。`, async (c, t, u) => { const n = c.stat('劍氣'); c.p.st.劍氣 = 0; for (let i = 0; i <= n; i++) { const e = c.pick(c.alive()); if (!e) break; await c.attack(e, u ? 8 : 6); } }, B1);
C('劍氣場', '能力', '普通', 1, 'self', () => '每回合開始時獲得 2 層劍氣。', c => c.gain('劍氣場', 2), { inn: [0, 1], pool: '劍豪' });
C('嗜血者', '能力', '稀有', [3, 2], 'self', u => `每回合開始時，恢復等同敵人流血總和 ${u ? 25 : 20}% 的生命。`, (c, t, u) => c.gain('嗜血', u ? 25 : 20), B1);
C('一往無前的信念', '技能', '罕見', [2, 1], 'self', () => '選擇一項：力量 +3／敏捷 +3／意志 +3。', c => pickOne(c, '一往無前的信念', [['力量 +3', 'fist', () => c.gain('力量', 3)], ['敏捷 +3', 'boot', () => c.gain('敏捷', 3)], ['意志 +3', 'pendant', () => c.gain('意志', 3)]]), { ex: 1, faith: 1, pool: '劍豪' });

C('強化防禦', '防禦', '普通', 1, 'self', (u, k) => `獲得 ${k.b(u ? 10 : 8)} 點裝甲。`, (c, t, u) => c.blockCon(u ? 10 : 8), B2);
C('鍛鍊肉體', '技能', '普通', 1, 'self', u => `體質 +${u ? 2 : 1}。`, (c, t, u) => c.gain('體質', u ? 2 : 1), { ex: 1, pool: '鐵衛' });
C('舉盾', '技能', '普通', 2, 'self', () => '下一次受到的攻擊，傷害降低 50%。', c => c.gain('舉盾', 1), { ret: [0, 1], pool: '鐵衛' });
C('疊甲術', '防禦', '普通', 1, 'self', (u, k) => `獲得 ${k.b(u ? 6 : 4)} 點裝甲，下回合開始時再獲得一次。`, (c, t, u) => { const n = c.blockCon(u ? 6 : 4); c.gain('疊甲', n); }, B2);
C('盾牌猛擊', '攻擊', '普通', [1, 0], 'enemy', (u, k) => `造成等同目前裝甲值的傷害${k.live ? `（${k.block()}）` : ''}。`, c => 0, { pool: '鐵衛', slam: 1 });
CARDS['盾牌猛擊'].play = (c, t) => c.attack(t, c.p.block, { stat: 0, flat: 1 });
C('周旋', '技能', '罕見', 1, 'enemy', u => `每有 ${u ? 7 : 10} 點裝甲，使對方敏捷 -1，直到對方回合結束。`, (c, t, u) => c.apply(t, '遲滯', Math.floor(c.p.block / (u ? 7 : 10))), B2);
C('鱗甲', '能力', '罕見', 1, 'self', u => `獲得 ${u ? 5 : 3} 點持續護甲。`, (c, t, u) => c.gain('持續護甲', u ? 5 : 3), B2);
C('裝甲整備', '能力', '稀有', [3, 2], 'self', () => '回合開始時裝甲不再歸零，改為保留 50%。', c => { c.p.st.裝甲整備 = 1; }, B2);
C('過度代謝', '技能', '罕見', [1, 0], 'self', () => '消耗 30 點飽食度與口渴值，獲得 2 點能量並抽 2 張牌。', async c => { c.p.food = Math.max(0, c.p.food - 30); c.p.water = Math.max(0, c.p.water - 30); c.energy += 2; await c.draw(2); }, { ex: 1, pool: '鐵衛' });
C('絕不倒下的信念', '技能', '稀有', 1, 'self', u => `選擇一項：恢復 ${u ? 12 : 10} 點生命／獲得 ${u ? 12 : 10} 點裝甲／體質 +${u ? 3 : 2}。`, (c, t, u) => pickOne(c, '絕不倒下的信念', [[`恢復 ${u ? 12 : 10} 點生命`, 'heart', () => c.heal(u ? 12 : 10)], [`獲得 ${u ? 12 : 10} 點裝甲`, 'shield', () => c.block(u ? 12 : 10)], [`體質 +${u ? 3 : 2}`, 'armor', () => c.gain('體質', u ? 3 : 2)]]), { ex: 1, faith: 1, pool: '鐵衛' });

C('魔力斬擊', '攻擊/魔法', '普通', 0, 'enemy', (u, k) => `造成 ${k.m(u ? 8 : 6)} 點魔法傷害。`, (c, t, u) => c.magic(t, u ? 8 : 6), { mana: [10, 10], pool: '魔劍士' });
C('魔力護盾', '防禦/魔法', '普通', 0, 'self', (u, k) => `獲得 ${k.w(u ? 8 : 6)} 點裝甲。`, (c, t, u) => c.block((u ? 8 : 6) + c.stat('智力')), { mana: [10, 10], pool: '魔劍士' });
C('點燃刀刃', '技能/魔法', '普通', 1, 'self', u => `獲得 ${u ? 20 : 15} 層燃燒之刃（下一張攻擊牌附加燃燒）。`, (c, t, u) => c.gain('燃燒之刃', u ? 20 : 15), { mana: [20, 15], pool: '魔劍士' });
C('賦予雷霆', '技能/魔法', '普通', 1, 'self', () => '獲得 1 層雷霆之刃（下一張攻擊牌落雷全體）。', c => c.gain('雷霆之刃', 1), { mana: [20, 10], pool: '魔劍士' });
C('風刀刃', '攻擊/魔法', '普通', 2, 'enemy', (u, k) => `消耗全部魔力。每消耗 ${u ? 5 : 10} 點，造成 ${k.m(u ? 5 : 4)} 點魔法傷害並附加等同傷害的流血。`, async (c, t, u) => { const n = Math.floor(c.p.mana / (u ? 5 : 10)); c.p.mana = 0; for (let i = 0; i < n; i++) { const d = await c.magic(t, u ? 5 : 4); if (d > 0) c.apply(t, '流血', d); } }, { mana: [10, 5], xmana: 1, pool: '魔劍士' });
C('魔力轉換', '技能/魔法', '普通', 1, 'self', u => `恢復 ${u ? 30 : 20} 點魔力。`, (c, t, u) => c.addMana(u ? 30 : 20), B3);
C('魔力呼吸', '能力/魔法', '普通', 1, 'self', u => `每回合開始時恢復 ${u ? 20 : 10} 點魔力。`, (c, t, u) => c.gain('魔力呼吸', u ? 20 : 10), B3);
C('暗燒', '技能/魔法', '罕見', [1, 0], 'self', () => '隨機消耗抽牌堆與棄牌堆中的 3 張牌，然後抽 2 張牌。', async c => { await c.burnPiles(3); await c.draw(2); }, { mana: [20, 20], pool: '魔劍士' });
C('魔力護甲', '能力/魔法', '稀有', 2, 'self', u => `每回合開始時消耗 10 點魔力，獲得 ${u ? 10 : 8} 點裝甲。`, (c, t, u) => c.gain('魔力護甲', u ? 10 : 8), B3);
C('求知的信念', '技能', '罕見', [2, 1], 'self', u => `選擇一項：抽 1 張牌／下一張牌消耗降低 1 點／智力 +${u ? 3 : 2}。`, (c, t, u) => pickOne(c, '求知的信念', [['抽 1 張牌', 'book', () => c.draw(1)], ['下一張牌消耗降低 1 點', 'gem_y', () => c.gain('減費', 1)], [`智力 +${u ? 3 : 2}`, 'gem_p', () => c.gain('智力', u ? 3 : 2)]]), { ex: 1, faith: 1, pool: '魔劍士' });

const STARTER = ['斬擊', '斬擊', '斬擊', '斬擊', '格擋', '格擋', '格擋', '格擋', '二連斬', '刺擊', '慎重斬擊'];

/* ───────── 敵人 ─────────
 * 行動：atk[傷害,次數] bleed附流血 st對玩家 self對自己 block裝甲 heal回復 run特殊 pierce無視裝甲 */
const E = {
  食屍鬼: { img: 'e_ghoul', h: 250, hp: 28, agi: 3, rand: 1, trait: '死亡時，使隨機一名同伴力量 +3。', acts: [{ atk: [10, 1] }, { atk: [4, 2] }, { st: { 虛弱: 1 } }], onDeath: (c, e) => { const o = c.pick(c.alive()); if (o) c.apply(o, '力量', 3); } },
  有毒蜥蜴: { img: 'e_lizg', h: 210, hp: 35, agi: 3, randMulti: 1, trait: '受到的中毒傷害 -50%。', half: '中毒', acts: [{ atk: [8, 1], st: { 中毒: 2 } }, { block: 10 }, { st: { 中毒: 5 } }, { self: { 力量: 3 } }] },
  噴火蜥蜴: { img: 'e_lizf', h: 210, hp: 30, agi: 3, randMulti: 1, trait: '受到的燃燒傷害 -50%。', half: '燃燒', acts: [{ atk: [8, 1], st: { 燃燒: 2 } }, { block: 10 }, { st: { 燃燒: 5 } }, { self: { 力量: 3 } }] },
  幽魂: { img: 'e_ghost', h: 270, float: 1, hp: 25, agi: 4, rand: 1, trait: '每回合受到的第一次非魔法攻擊，傷害 -90%。', acts: [{ atk: [10, 1] }, { atk: [2, 4] }, { st: { 恐懼: 1 } }, { self: { 敏捷: 1 } }], onTurn: (c, e) => { e.ward = true; }, spawn: (c, e) => { e.ward = true; } },
  掠奪者: { img: 'e_marauder', h: 300, hp: 41, agi: 3, trait: '戰鬥開始時擁有 15 點裝甲。', acts: [{ atk: [14, 1], bleed: 1 }, { block: 12, self: { 力量: 1 } }, { atk: [6, 2], st: { 裂甲: 2 } }], spawn: (c, e) => { e.block = 15; } },
  石頭人: { img: 'e_golem', h: 300, hp: 50, agi: 1, trait: '戰鬥開始時擁有 5 點持續護甲。', acts: [{ block: 20 }, { st: { 泥濘: 2 } }, { atk: [20, 1] }], spawn: (c, e) => { e.st.持續護甲 = 5; e.block = 5; } },
  落魄的傭兵: { img: 'e_merc', h: 295, hp: 43, agi: 2, trait: '開場擁有 20 點裝甲。生命低於 50% 時，力量與敏捷 +1。', acts: [{ st: { 嘲諷: 1 }, block: 15 }, { atk: [6, 2] }, { atk: [15, 1], bleed: 1 }], spawn: (c, e) => { e.block = 20; }, onHp: (c, e) => { if (!e.f.low && e.hp < e.maxHp * .5) { e.f.low = 1; c.apply(e, '力量', 1); c.apply(e, '敏捷', 1); } } },
  落魄的盜賊: { img: 'e_thief', h: 270, hp: 30, agi: 5, trait: '從速度條 50% 開始行動。會偷走你的牌並逃跑，擊敗牠可取回。', acts: [{ atk: [15, 1], steal: 1 }, { st: { 易損: 2 } }, { atk: [3, 3] }, { self: { 逃走: 2 } }, { block: 15 }], spawn: (c, e) => { e.pos = 50; }, next: (c, e, i) => { const n = (i + 1) % 5; return n === 0 ? 1 : n; } },
  落魄的獵手: { img: 'e_hunter', h: 280, hp: 22, agi: 3, trait: '戰鬥開始時擁有 10 點裝甲。', acts: [{ atk: [5, 2], st: { 裂甲: 2 } }, { self: { 瞄準: 1 } }, { atk: [14, 1] }], spawn: (c, e) => { e.block = 10; } },
  吸血蝙蝠: { img: 'e_bat', h: 185, float: 1, hp: 18, agi: 3, trait: '造成傷害時，回復 2 點生命。', acts: [{ atk: [5, 2], bleed: 1 }, { atk: [10, 1], heal: 5 }], onHurt: (c, e) => c.healE(e, 2) },
  決鬥家: { img: 'e_duel', h: 295, hp: 40, agi: 1, trait: '每次行動造成傷害後，敏捷 +1。', acts: [{ atk: [2, 4], st: { 破綻: 1 } }, { atk: [10, 1], st: { 破綻: 1 } }, { atk: [5, 1], bleed: 1, repeat: '破綻' }, { special: '獲得等同破綻層數的力量', kind: 'buff', run: (c, e) => c.apply(e, '力量', Math.max(1, c.stat('破綻'))) }], onHurt: (c, e) => c.apply(e, '敏捷', 1) },
  自爆史萊姆: { img: 'e_slime', h: 230, hp: 30, agi: 3, trait: '行動 3 次後自爆，造成等同剩餘生命的傷害，並使一件裝備耐久 -5。', acts: [{ st: { 虛弱: 2 } }, { atk: [10, 1], wear: 1 }, { block: 20 }, { special: '自爆', kind: 'atk', boom: 1, run: (c, e) => c.boom(e) }], spawn: (c, e) => { e.st.自爆倒數 = 3; }, onEnd: (c, e) => { if (e.st.自爆倒數 > 0) e.st.自爆倒數--; } },

  瘋狂的獵人: { img: 'e_mad', h: 340, tier: '菁英', hp: 80, agi: 4, trait: '每回合開始時，隨機對你施加狩獵標記，或使自己獲得生存本能。', acts: [{ st: { 燃燒: 20 } }, { atk: [20, 1] }, { st: { 陷阱: 1 } }, { block: 20, self: { 穿甲: 1 } }, { atk: [30, 1] }], onTurn: (c, e) => { c.rng() < .5 ? c.apply(c.p, '狩獵標記', 1) : c.apply(e, '生存本能', 1); } },
  死靈術師: { img: 'e_necro', h: 345, tier: '菁英', hp: 100, agi: 2, trait: '每有一名同伴死去，力量 +3。', acts: [{ special: '召喚 2 隻食屍鬼', kind: 'sum', run: (c, e) => c.summon('食屍鬼', 2, e) }, { st: { 恐懼: 1 } }, { atk: [10, 2] }], onAllyDeath: (c, e) => c.apply(e, '力量', 3) },
  嗜血的狼人: { img: 'e_wolf', h: 335, tier: '菁英', hp: 120, agi: 3, trait: '每失去 25% 生命，力量與敏捷 +1。', acts: [{ atk: [10, 2], bleed: 1 }, { atk: [15, 1], heal: 5 }, { block: 20, later: { 力量: 1 } }], onHp: (c, e) => { const q = Math.min(3, Math.floor((1 - e.hp / e.maxHp) * 4)); while ((e.f.q || 0) < q) { e.f.q = (e.f.q || 0) + 1; c.apply(e, '力量', 1); c.apply(e, '敏捷', 1); } } },
  無頭騎士: { img: 'e_headless', h: 370, tier: '菁英', hp: 80, agi: 3, trait: '開場擁有 3 層失去的頭顱。層數歸零後將找回頭顱，施展致命一擊。', acts: [{ st: { 恐懼: 1 }, block: 15 }, { atk: [20, 1], block: 10 }, { atk: [10, 3] }, { atk: [25, 1], pierce: 1, self: { 頭顱: 1 }, once: 1 }], spawn: (c, e) => { e.st.失去的頭顱 = 3; }, onTurn: (c, e) => { if (e.st.失去的頭顱 > 0 && --e.st.失去的頭顱 === 0) { e.f.head = 1; } }, next: (c, e, i) => { if (e.f.head) { e.f.head = 0; return 3; } return i === 3 ? 0 : (i + 1) % 3; } },

  獨眼巨人: { img: 'e_cyclops', h: 405, tier: 'BOSS', hp: 300, agi: 5, trait: '開場行動緩慢。生命低於 50% 時解除並激怒；低於 20% 時狂暴。', acts: [{ atk: [20, 1] }, { atk: [10, 1], block: 10, st: { 抽牌減少: 1 } }, { atk: [5, 3], self: { 破甲: 5 } }, { atk: [20, 1], st: { 裂甲: 2, 抽牌減少: 1 }, name: '震地重擊' }, { atk: [15, 3], name: '狂暴連打' }], spawn: (c, e) => { e.st.行動緩慢 = 1; }, onHp: (c, e) => { if (!e.f.a && e.hp < e.maxHp * .5) { e.f.a = 1; delete e.st.行動緩慢; c.apply(e, '激怒', 1); e.act = 3; c.say(e, '激怒！'); } if (!e.f.b && e.hp < e.maxHp * .2) { e.f.b = 1; e.act = 4; c.say(e, '狂暴！'); } }, next: (c, e, i) => i >= 3 ? 0 : (i + 1) % 3 },
  鷹身女妖: { img: 'e_harpy', h: 355, float: 1, tier: 'BOSS', hp: 200, agi: 5, trait: '攻擊造成傷害時附加穿刺羽毛。生命低於 50% 召喚分身；分身全滅或生命低於 20% 時引爆羽毛。', acts: [{ atk: [1, 15] }, { atk: [20, 1] }, { block: 20, st: { 穿刺羽毛: 3 } }, { atk: [4, 5], self: { 敏捷: 1 } }, { special: '引爆羽毛：造成 20 點傷害，每層穿刺羽毛 +3', kind: 'atk', plume: 1, name: '羽刃引爆', run: async (c, e) => { const n = c.stat('穿刺羽毛'); await c.eAttack(e, 20 + n * 3, 1); delete c.p.st.穿刺羽毛; } }], onHurt: (c, e) => c.apply(c.p, '穿刺羽毛', 1), onHp: (c, e) => { if (!e.f.a && e.hp > 0 && e.hp < e.maxHp * .5) { e.f.a = 1; c.summon('鷹身女妖的分身', 2, e); } if (!e.f.b && e.hp > 0 && e.hp < e.maxHp * .2) { e.f.b = 1; e.act = 4; } }, onAllyDeath: (c, e) => { if (!e.f.b && e.f.a && !c.alive().some(x => x.key === '鷹身女妖的分身')) { e.f.b = 1; e.act = 4; } }, next: (c, e, i) => i >= 4 ? 0 : (i + 1) % 4 },
  鷹身女妖的分身: { img: 'e_clone', h: 235, float: 1, tier: '召喚', hp: 50, agi: 5, trait: '攻擊造成傷害時附加穿刺羽毛。', acts: [{ atk: [1, 10] }, { atk: [10, 1] }], onHurt: (c, e) => c.apply(c.p, '穿刺羽毛', 1) },
  古怪的石像: { img: 'e_gargoyle', h: 375, tier: 'BOSS', hp: 220, agi: 3, trait: '開場沉眠 3 回合。甦醒後每回合力量與敏捷 +1。', acts: [{ block: 30 }, { atk: [15, 1], st: { 易損: 2 } }, { atk: [20, 1], block: 10, st: { 易損: 1 } }, { atk: [10, 3] }], spawn: (c, e) => { e.st.沉眠 = 3; }, onTurn: (c, e) => { if (e.st.喚醒) { c.apply(e, '力量', 1); c.apply(e, '敏捷', 1); } }, onEnd: (c, e) => { if (e.st.沉眠 > 0 && --e.st.沉眠 === 0) { e.st.喚醒 = 1; c.say(e, '甦醒！'); } }, next: (c, e, i) => e.st.沉眠 > 0 ? 0 : (i + 1) % 4 },
};
Object.keys(E).forEach(k => { E[k].name = k; E[k].tier = E[k].tier || '小怪'; });

const ENCOUNTERS = [
  { weak: [['食屍鬼', '食屍鬼'], ['有毒蜥蜴', '吸血蝙蝠'], ['噴火蜥蜴', '吸血蝙蝠'], ['自爆史萊姆', '食屍鬼'], ['決鬥家', '食屍鬼']], normal: [['食屍鬼', '食屍鬼', '食屍鬼'], ['幽魂', '吸血蝙蝠', '吸血蝙蝠'], ['掠奪者', '食屍鬼'], ['石頭人', '落魄的獵手'], ['落魄的獵手', '落魄的獵手', '落魄的盜賊'], ['有毒蜥蜴', '噴火蜥蜴'], ['決鬥家', '落魄的獵手'], ['落魄的傭兵', '自爆史萊姆'], ['落魄的盜賊', '掠奪者'], ['幽魂', '落魄的傭兵']], elite: [['無頭騎士'], ['死靈術師'], ['瘋狂的獵人'], ['嗜血的狼人']] },
  { weak: [['食屍鬼', '食屍鬼', '吸血蝙蝠'], ['有毒蜥蜴', '噴火蜥蜴'], ['幽魂', '落魄的獵手']], normal: [['落魄的傭兵', '落魄的獵手', '落魄的獵手'], ['掠奪者', '吸血蝙蝠', '吸血蝙蝠'], ['石頭人', '自爆史萊姆', '自爆史萊姆'], ['有毒蜥蜴', '有毒蜥蜴', '噴火蜥蜴'], ['決鬥家', '落魄的盜賊', '食屍鬼'], ['幽魂', '幽魂', '吸血蝙蝠'], ['掠奪者', '決鬥家']], elite: [['嗜血的狼人', '吸血蝙蝠'], ['死靈術師'], ['瘋狂的獵人', '落魄的獵手'], ['無頭騎士', '食屍鬼']] },
  { weak: [['掠奪者', '落魄的獵手', '落魄的獵手'], ['幽魂', '食屍鬼', '食屍鬼'], ['噴火蜥蜴', '噴火蜥蜴', '有毒蜥蜴']], normal: [['落魄的傭兵', '落魄的獵手', '落魄的盜賊'], ['石頭人', '石頭人', '落魄的獵手'], ['決鬥家', '決鬥家', '幽魂'], ['掠奪者', '落魄的傭兵', '落魄的盜賊'], ['自爆史萊姆', '自爆史萊姆', '自爆史萊姆'], ['幽魂', '幽魂', '掠奪者'], ['掠奪者', '掠奪者']], elite: [['嗜血的狼人', '食屍鬼', '食屍鬼'], ['死靈術師', '幽魂'], ['瘋狂的獵人', '落魄的獵手', '落魄的獵手'], ['無頭騎士', '無頭騎士']] },
];
const BOSSES = ['獨眼巨人', '古怪的石像', '鷹身女妖'];
const ACTS = [{ name: '幽暗地牢', sub: '第一層', bg: 'bg1' }, { name: '沉睡墓窖', sub: '第二層', bg: 'bg2' }, { name: '終末尖塔', sub: '第三層', bg: 'bg3' }];

/* ───────── 飾品 ───────── [稀有度, 負重, 圖, 效果, hooks, 風味] */
const R = {};
const rel = (n, rar, w, img, desc, h, lore) => { R[n] = Object.assign({ name: n, rar, w, img, desc, lore }, h); };
const stone = (s) => ({ got: r => { r.base[s]++; } });
rel('力量之石', '普通', 1, 'gem_r', '力量 +1。', stone('力量'), '握著它時，連心跳都變得沉重。');
rel('敏捷之石', '普通', 1, 'gem_g', '敏捷 +1。', stone('敏捷'), '總覺得它比放下的位置更靠前一點。');
rel('意志之石', '普通', 1, 'gem_y', '意志 +1。', stone('意志'), '冰冷，但從不碎裂。');
rel('智力之石', '普通', 1, 'gem_p', '智力 +1。', stone('智力'), '盯著看久了，會想起沒學過的字。');
rel('體質之石', '普通', 1, 'gem_b', '體質 +1。', stone('體質'), '鍛造師用它當鎮紙，用了三十年。');
rel('變幻之石', '普通', 1, 'gem_x', '每場戰鬥開始時，隨機一項屬性 +1。', { start: c => c.gain(c.pick(['力量', '敏捷', '意志', '智力', '體質']), 1) }, '每次眨眼，它都是另一種顏色。');
rel('風車', '普通', 1, 'pinwheel', '戰鬥開始時多抽 1 張牌，然後捨棄 1 張手牌。', { opening: async c => { await c.draw(1); await c.discardChoose(1); } }, '地下沒有風，它仍然在轉。');
rel('槌子', '普通', 1, 'hammer', '戰鬥開始時，對所有敵人施加 1 層裂甲。', { start: c => c.alive().forEach(e => c.apply(e, '裂甲', 1)) }, '解決問題的第一個選項。');
rel('漩渦', '罕見', 3, 'vortex', '每場戰鬥第一次重新洗牌時，選擇 1 張牌放到抽牌堆頂。', { reshuffle: async c => { if (c.f.vortex) return; c.f.vortex = 1; const [k] = await c.choosePile('選擇 1 張牌放到抽牌堆頂', c.drawPile, 1); if (k) { c.drawPile.splice(c.drawPile.indexOf(k), 1); c.drawPile.push(k); } } }, '把手伸進去，會先碰到自己的指尖。');
rel('老舊的勳章', '普通', 1, 'medal', '最大生命 +10。', { got: r => { r.maxHp += 10; r.hp += 10; } }, '背面的名字被磨掉了。');
rel('破舊的平底鍋', '普通', 1, 'pan', '戰鬥開始時獲得 10 點裝甲。', { start: c => c.block(10) }, '擋過的箭比煎過的蛋還多。');
rel('破舊的鍋鏟', '普通', 1, 'spatula', '每場戰鬥打出的第一張攻擊牌，傷害 +5。', { start: c => { c.f.firstAtk = 5; } }, '邊緣意外地鋒利。');
rel('劣質的調味料', '普通', 1, 'spice', '戰鬥開始時恢復 3 點生命。', { start: c => c.heal(3) }, '過期三年，但鹽不會過期。');
rel('破舊的碗', '普通', 1, 'bowl', '戰鬥結束時額外獲得 10 金幣。', { goldBonus: 10 }, '總有人往裡面丟硬幣。');
rel('損壞的餐具', '普通', 1, 'cutlery', '戰鬥結束時恢復 5 點飽食度與口渴值。', { end: r => { r.food = Math.min(100, r.food + 5); r.water = Math.min(100, r.water + 5); } }, '吃什麼不重要，儀式感重要。');
rel('手鏡', '罕見', 2, 'mirror', '可以看見抽牌堆的下一張牌。', { peek: 1 }, '鏡中的你，動作快了半拍。');
rel('煙霧彈', '罕見', 2, 'smoke', '戰鬥開始時，對所有敵人施加 2 層虛弱。', { start: c => c.alive().forEach(e => c.apply(e, '虛弱', 2)) }, '說明書上寫著：請勿在室內使用。');
rel('燃燒彈', '罕見', 2, 'firebomb', '戰鬥開始時，對所有敵人施加 10 層燃燒。', { start: c => c.alive().forEach(e => c.apply(e, '燃燒', 10)) }, '塞子拔掉之前，都算是飲料。');
rel('碎玻璃', '普通', 1, 'shards', '戰鬥開始時，對所有敵人施加 5 層流血。', { start: c => c.alive().forEach(e => c.apply(e, '流血', 5)) }, '拼起來像一扇窗，窗外不是這裡。');
rel('懷錶', '罕見', 2, 'watch', '第一次結束回合時，選擇一張手牌，那張牌獲得保留。', { firstEnd: async c => { const [k] = await c.chooseHand('懷錶：選擇一張牌保留到下回合', 1, true); if (k) k.keep = true; } }, '指針停在你第一次死去的時刻。');
rel('時光膠囊', '罕見', 2, 'capsule', '戰鬥開始時選擇牌組的一張牌，第 3 回合開始時加入手牌。', { start: async c => { const [k] = await c.choosePile('時光膠囊：選擇一張牌，第 3 回合加入手牌', c.drawPile, 1); if (k) { c.drawPile.splice(c.drawPile.indexOf(k), 1); c.f.capsule = k; } }, turn: async c => { if (c.turn === 3 && c.f.capsule) { await c.addHand(c.f.capsule); c.f.capsule = null; } } }, '寫給未來自己的信，字跡卻很陌生。');
rel('震盪的時鐘', '稀有', 3, 'clock', '戰鬥開始時，對所有敵人施加 2 層易損。', { start: c => c.alive().forEach(e => c.apply(e, '易損', 2)) }, '每一次鐘響，牆上都多一道裂痕。');
rel('蓄力電池', '稀有', 3, 'battery', '第 3 回合開始時，力量與敏捷 +1，直到戰鬥結束。', { turn: c => { if (c.turn === 3) { c.gain('力量', 1); c.gain('敏捷', 1); } } }, '不屬於這個時代的東西。');
rel('詭異的鍋', '罕見', 2, 'cauldron', '戰鬥開始時，若藥水欄有空位，隨機獲得 1 瓶低階藥水。', { start: c => { if (c.run.potions.length < c.run.potionMax) { const p = c.pick(Object.keys(POTIONS).filter(k => POTIONS[k].rar === '普通')); c.run.potions.push(p); c.emit('potion'); } } }, '它在笑。鍋子不該會笑。');
rel('磨刀石', '普通', 1, 'whet', '戰鬥開始時獲得 3 點破甲。', { start: c => c.gain('破甲', 3) }, '磨掉的那些，也是劍的一部分。');
rel('鎖子甲', '罕見', 2, 'mail', '戰鬥開始時獲得 4 點持續護甲。', { start: c => c.gain('持續護甲', 4) }, '少了一環，正好在心口。');
rel('士氣勳章', '罕見', 2, 'medal2', '最大生命 +20。', { got: r => { r.maxHp += 20; r.hp += 20; } }, '頒給最後一個離開戰場的人。');
rel('急救包', '罕見', 2, 'kit', '每場戰鬥第一次生命低於 50% 時，恢復 25% 最大生命。', { hurt: c => { if (!c.f.kit && c.p.hp > 0 && c.p.hp < c.p.maxHp * .5) { c.f.kit = 1; c.heal(Math.round(c.p.maxHp * .25)); } } }, '裡面有一張字條：「別再來了」。');
rel('月貓的抱枕', '稀有', 1, 'pillow', '每場戰鬥第一次生命即將低於 1 時，免疫那次傷害。', { deathSave: 1 }, '抱著它睡，會夢見滿月下的屋頂。');
rel('Gary的鍵盤', '稀有', 1, 'keyboard', '戰鬥開始時，從速度條的 80% 開始行動。', { startPos: 80 }, 'Esc 鍵磨損得特別嚴重。');
rel('Hubert的滑鼠', '稀有', 1, 'mouse', '手牌上限 +2，戰鬥開始時多抽 2 張牌。', { hand: 2, openDraw: 2 }, '左鍵的聲音清脆得像劍鳴。');
rel('被遺忘的吊墜', '初始', 0, 'pendant', '戰鬥開始時，把 2 張「信念」加入抽牌堆。', { start: c => { for (let i = 0; i < 2; i++) c.drawPile.splice(c.ri(c.drawPile.length + 1), 0, c.mk('信念')); } }, '裡面的畫像已經模糊，但你知道那是誰。');

/* ───────── 藥水 ※ ───────── */
const POTIONS = {
  治療藥水: { rar: '普通', img: 'p_red', desc: '恢復 20 點生命。', any: 1, use: c => c.heal(20) },
  狂戰藥水: { rar: '普通', img: 'p_orange', desc: '力量 +3，直到戰鬥結束。', use: c => c.gain('力量', 3) },
  鐵壁藥水: { rar: '普通', img: 'p_blue', desc: '獲得 15 點裝甲。', use: c => c.block(15) },
  劇毒瓶: { rar: '普通', img: 'p_green', desc: '對一名敵人施加 8 層中毒。', target: 1, use: (c, t) => c.apply(t, '中毒', 8) },
  疾風藥水: { rar: '普通', img: 'p_white', desc: '敏捷 +3，直到戰鬥結束。', use: c => c.gain('敏捷', 3) },
  能量藥水: { rar: '普通', img: 'p_gold', desc: '獲得 2 點能量。', use: c => { c.energy += 2; } },
  靈感藥水: { rar: '罕見', img: 'p_teal', desc: '抽 3 張牌。', use: c => c.draw(3) },
  魔力藥水: { rar: '罕見', img: 'p_purple', desc: '恢復 50 點魔力，智力 +2。', use: c => { c.addMana(50); c.gain('智力', 2); } },
  淨化藥水: { rar: '罕見', img: 'p_pink', desc: '移除自己身上的所有負面狀態。', use: c => c.cleanse() },
  爆裂瓶: { rar: '罕見', img: 'p_black', desc: '對所有敵人造成 18 點傷害。', use: async c => { for (const e of c.alive()) await c.rawHit(e, 18); } },
};

/* ───────── 裝備 ───────── */
const EQUIP = {
  生鏽的鐵劍: { slot: '武器', rar: '普通', dur: 30, dmg: 2, img: 'w_rust', price: 60 },
  騎士長劍: { slot: '武器', rar: '罕見', dur: 40, dmg: 4, img: 'sword', price: 140 },
  雙刃戰斧: { slot: '武器', rar: '罕見', dur: 35, dmg: 3, img: 'w_axe', price: 150, extra: '戰鬥開始時獲得 4 點破甲。', start: c => c.gain('破甲', 4) },
  符文劍: { slot: '武器', rar: '罕見', dur: 35, dmg: 2, img: 'w_rune', price: 150, extra: '智力 +2。', stat: { 智力: 2 } },
  飲血劍: { slot: '武器', rar: '稀有', dur: 40, dmg: 4, img: 'w_blood', price: 230, extra: '擊敗敵人時恢復 4 點生命。', kill: c => c.heal(4) },
  斬首大劍: { slot: '武器', rar: '稀有', dur: 50, dmg: 7, img: 'w_great', price: 240, extra: '敏捷 -1。', stat: { 敏捷: -1 } },
  破舊頭盔: { slot: '頭部', rar: '普通', dur: 25, armor: 4, img: 'h_old', price: 45 },
  鋼盔: { slot: '頭部', rar: '罕見', dur: 35, armor: 7, img: 'helmet', price: 110 },
  角盔: { slot: '頭部', rar: '稀有', dur: 40, armor: 7, img: 'h_horn', price: 190, extra: '力量 +1。', stat: { 力量: 1 } },
  皮甲: { slot: '身體', rar: '普通', dur: 30, armor: 6, img: 'b_leather', price: 55 },
  鎖鏈胸甲: { slot: '身體', rar: '罕見', dur: 40, armor: 10, img: 'armor', price: 130 },
  黑鋼重鎧: { slot: '身體', rar: '稀有', dur: 50, armor: 14, img: 'b_dark', price: 220, extra: '體質 +1。', stat: { 體質: 1 } },
  舊靴: { slot: '足部', rar: '普通', dur: 25, armor: 3, img: 'boot', price: 40 },
  鐵脛甲: { slot: '足部', rar: '罕見', dur: 35, armor: 6, img: 'f_iron', price: 100 },
  風行靴: { slot: '足部', rar: '稀有', dur: 35, armor: 4, img: 'f_wind', price: 190, extra: '敏捷 +2。', stat: { 敏捷: 2 } },
};
Object.keys(EQUIP).forEach(k => { EQUIP[k].name = k; });

/* ───────── 職業與轉職 ───────── */
const CLASS = { name: '戰士', desc: '擅長近戰攻擊與防禦，以強大的力量與堅韌的意志輾碎敵人。', hp: 80, base: { 力量: 3, 敏捷: 2, 智力: 1, 意志: 2, 體質: 3 }, equip: { 武器: '生鏽的鐵劍', 頭部: '破舊頭盔', 身體: '皮甲', 足部: '舊靴' } };
const BRANCH = {
  劍豪: { img: 'qi', color: '#36586e', desc: '以劍氣與流血撕開敵人。積蓄、加速，然後一次傾瀉。', pas: '戰鬥開始時獲得 3 層劍氣。每 4 層劍氣，攻擊傷害 +1。', card: '劍氣斬' },
  鐵衛: { img: 'shield', color: '#8a6a2a', desc: '以血肉與鋼鐵築牆。撐得越久，盾牌就越沉重。', pas: '體質 +1。戰鬥開始時獲得 2 點持續護甲。', card: '強化防禦' },
  魔劍士: { img: 'mana', color: '#6d4f86', desc: '將火焰與雷霆纏上劍鋒，讓魔力代替體力揮劍。', pas: '智力 +3。每回合額外恢復 5 點魔力。', card: '魔力斬擊' },
};

/* ───────── 輪迴祭壇（永久強化）※ ───────── */
const SOUL = {
  vigor: { name: '不滅之軀', img: 'heart', max: 5, cost: 40, desc: n => `最大生命 +${n * 4}` },
  purse: { name: '亡者的錢袋', img: 'purse', max: 4, cost: 30, desc: n => `起始金幣 +${n * 25}` },
  might: { name: '戰意烙印', img: 'fist', max: 2, cost: 150, desc: n => `力量 +${n}` },
  swift: { name: '疾行烙印', img: 'boot', max: 2, cost: 140, desc: n => `敏捷 +${n}` },
  guard: { name: '堅忍烙印', img: 'armor', max: 1, cost: 180, desc: n => `體質 +${n}` },
  relic: { name: '遺物共鳴', img: 'gem_x', max: 1, cost: 160, desc: () => '啟程時獲得 1 件隨機普通飾品' },
  belt: { name: '藥師腰帶', img: 'p_red', max: 2, cost: 70, desc: n => `藥水欄 +${n}` },
  reroll: { name: '命運微調', img: 'pinwheel', max: 3, cost: 60, desc: n => `每次輪迴可重選卡牌獎勵 ${n} 次` },
  forge: { name: '匠人的指點', img: 'whet', max: 1, cost: 120, desc: () => '啟程時隨機強化 2 張起始牌' },
};

/* ───────── 事件 ※ ───────── go(g) 回傳結果文字；g 提供 run 與工具 */
const EVENTS = [
  { id: 'well', name: '低語之井', img: 'o_altar', text: '乾涸的井底傳來你自己的聲音，正喊著一個你不記得的名字。', opts: [
    { t: '投入 30 金幣', need: r => r.gold >= 30, go: g => { g.gold(-30); if (g.rng() < .6) { return `井水翻湧，吐出了${g.relic()}。`; } g.hpUp(6); return '井裡傳來一聲嘆息，你感到一陣溫熱。最大生命 +6。'; } },
    { t: '喝一口井水', go: g => { g.r.water = 100; if (g.rng() < .4) { g.hp(-8); return '水是苦的。口渴值全滿，但失去 8 點生命。'; } g.hp(12); return '水意外地清甜。口渴值全滿，恢復 12 點生命。'; } },
    { t: '離開', go: () => '你沒有回頭。那聲音又喊了一次。' }] },
  { id: 'chest', name: '會呼吸的寶箱', img: 'o_chest', text: '房間中央放著一口寶箱。箱蓋正以緩慢而規律的節奏起伏。', opts: [
    { t: '用力撬開', go: g => { if (g.rng() < .5) { const x = g.relic(); return `裡面只是一隻睡著的老鼠，還有${x}。`; } g.hp(-14); g.gold(60); return '它咬住了你的手臂。你失去 14 點生命，但從它嘴裡挖出 60 金幣。'; } },
    { t: '輕輕放一點食物（飽食度 -20）', need: r => r.food >= 20, go: g => { g.r.food -= 20; g.gold(45); return '寶箱滿足地打了個嗝，吐出 45 金幣。'; } },
    { t: '別吵醒它', go: () => '你踮著腳尖離開。' }] },
  { id: 'smith', name: '沒有火的鍛爐', img: 'o_anvil', text: '一名鐵匠的幽影仍在敲打空無一物的鐵砧。他抬頭看著你的劍，伸出了手。', opts: [
    { t: '把牌交給他（強化 1 張牌）', go: async g => (await g.upgrade()) ? '他滿意地點頭，化成一縷煙。' : '他收回了手，繼續敲打虛空。' },
    { t: '請他修理裝備', go: g => { g.repair(); return '所有裝備的耐久度恢復全滿。'; } }] },
  { id: 'twin', name: '另一個你', img: 'e_player', text: '轉角處立著一名戰士。他的盔甲、他的傷疤，都和你一模一樣。只是他再也不會動了。', opts: [
    { t: '取走他的劍術（複製 1 張牌）', go: async g => (await g.dupe()) || '你最終什麼也沒拿。' },
    { t: '替他闔上面甲', go: g => { g.soul(20); g.r.base.意志++; return '靈魂能量 +20，意志 +1。'; } },
    { t: '拿走他的錢袋', go: g => { g.gold(70); g.hp(-6); return '獲得 70 金幣。冰冷的手抓了你一下，失去 6 點生命。'; } }] },
  { id: 'fire', name: '遊蕩者的營地', img: 'o_camp', text: '三名遊蕩者圍著火堆。鍋裡煮著說不出名字的東西，但聞起來很香。', opts: [
    { t: '分一碗湯', go: g => { g.r.food = Math.min(100, g.r.food + 50); g.r.water = Math.min(100, g.r.water + 30); return '飽食度 +50，口渴值 +30。沒有人問你從哪裡來。'; } },
    { t: '賭一把（40 金幣）', need: r => r.gold >= 40, go: g => { if (g.rng() < .5) { g.gold(50); return '你贏了 50 金幣。他們笑得比你還開心。'; } g.gold(-40); return '你輸了 40 金幣。骰子在火光下似乎有七個面。'; } },
    { t: '打劫他們', fight: ['落魄的獵手', '落魄的盜賊'], go: () => '他們早就在等你拔劍了。' }] },
  { id: 'altar', name: '血之祭壇', img: 'o_altar', text: '凹槽的形狀恰好容得下一隻手掌。石頭上刻著：「給予，然後獲得。」', opts: [
    { t: '獻出鮮血（失去 25% 目前生命）', go: g => { g.hp(-Math.max(1, Math.floor(g.r.hp * .25))); return `凹槽被填滿，浮現出${g.relic('罕見')}。`; } },
    { t: '獻出記憶（移除 1 張牌）', go: async g => (await g.remove()) ? '某個動作從你的身體裡消失了。你反而感到輕盈。' : '你捨不得忘記。' },
    { t: '砸碎祭壇', go: g => { g.r.base.力量++; g.r.maxHp = Math.max(10, g.r.maxHp - 8); g.r.hp = Math.min(g.r.hp, g.r.maxHp); return '力量 +1，最大生命 -8。某處傳來了怒吼。'; } }] },
  { id: 'lib', name: '倒塌的書庫', img: 'book', text: '書架像骨牌般傾倒。只有一本書仍然攤開著，墨跡未乾。', opts: [
    { t: '閱讀攤開的書（從 3 張罕見以上的牌選 1）', go: async g => (await g.card(true)) || '字跡在你眼前散去。' },
    { t: '搜刮書架', go: g => { g.r.base.智力++; g.exp(10); return '智力 +1，經驗值 +10。'; } }] },
  { id: 'cat', name: '月下的貓', img: 'pillow', text: '一隻貓坐在不可能照進來的月光裡。牠看著你，像在等你想起什麼。', opts: [
    { t: '摸摸牠', go: g => { g.hp(Math.round(g.r.maxHp * .25)); return '牠發出呼嚕聲。恢復 25% 生命。'; } },
    { t: '餵牠（飽食度 -30）', need: r => r.food >= 30, go: g => { g.r.food -= 30; if (g.rng() < .35 && !g.r.relics.includes('月貓的抱枕')) { g.relicBy('月貓的抱枕'); return '牠轉身鑽進黑暗，叼回了一個抱枕。獲得「月貓的抱枕」。'; } const p = g.potion(); return p ? `牠用爪子推來一瓶${p}。` : '牠蹭了蹭你的腳踝，然後消失了。'; } }] },
  { id: 'bridge', name: '斷橋', img: 'o_sword', text: '橋的中段早已塌陷。對岸插著一把劍，劍旁有閃光。', opts: [
    { t: '縱身一躍', go: g => { const a = g.r.base.敏捷; if (g.rng() < .45 + a * .08) { return `你穩穩落地，拔起了${g.equip()}。`; } g.hp(-12); return '你抓住了邊緣，狼狽地爬回來。失去 12 點生命。'; } },
    { t: '繞遠路', go: g => { g.r.food = Math.max(0, g.r.food - 10); g.r.water = Math.max(0, g.r.water - 10); g.gold(35); return '路上撿到 35 金幣。飽食度與口渴值 -10。'; } }] },
  { id: 'cage', name: '籠中的鍊金術士', img: 'o_merchant', text: '「別碰左邊的瓶子！」籠子裡的老人大喊，「不……也別碰右邊的。」', opts: [
    { t: '救他出來', go: g => { const a = g.potion(), b = g.potion(); return a ? `他塞給你${a}${b ? '和' + b : ''}，一溜煙跑了。` : '你的藥水欄已經滿了。他送你一個擁抱。'; } },
    { t: '兩瓶一起喝', go: g => { if (g.rng() < .5) { g.hpUp(8); return '骨頭喀喀作響。最大生命 +8。'; } g.hp(-10); g.r.base.力量++; return '你吐了一地，但手臂粗了一圈。失去 10 點生命，力量 +1。'; } }] },
  { id: 'mirror', name: '無面的雕像', img: 'e_gargoyle', text: '雕像沒有臉，只有一面磨得發亮的石板。你在上面看見自己老去的模樣。', opts: [
    { t: '凝視它（隨機變化 1 張牌）', go: async g => (await g.transform()) || '你移開了視線。' },
    { t: '喚醒它', fight: ['石頭人'], bonus: 1, go: () => '石屑紛紛落下。它動了。' },
    { t: '離開', go: () => '背後傳來石頭摩擦的聲音。你走得更快了。' }] },
  { id: 'debt', name: '記帳的死神', img: 'skull', text: '骷髏戴著老花眼鏡，翻著厚厚的帳本。「啊，又是你。這次想先付，還是後付？」', opts: [
    { t: '先付（80 金幣）', need: r => r.gold >= 80, go: g => { g.gold(-80); return `「爽快。」他從抽屜裡拿出${g.relic('罕見')}。`; } },
    { t: '後付（最大生命 -10）', go: g => { g.r.maxHp -= 10; g.r.hp = Math.min(g.r.hp, g.r.maxHp); g.gold(120); return '他在帳本上畫了一筆，遞給你 120 金幣。'; } },
    { t: '討價還價', go: g => { g.soul(12); return '他笑到下巴掉在桌上，請你喝了杯茶。靈魂能量 +12。'; } }] },
];

/* ───────── 啟程祝福 ※ ───────── */
const BLESS = [
  { t: '獲得 1 件隨機普通飾品', img: 'gem_x', go: g => { const x = g.relic('普通'); return x; } },
  { t: '最大生命 +10', img: 'heart', go: g => { g.hpUp(10); } },
  { t: '獲得 120 金幣', img: 'purse', go: g => { g.gold(120); } },
  { t: '強化 2 張牌', img: 'whet', go: async g => { await g.upgrade(); await g.upgrade(); } },
  { t: '移除 2 張牌', img: 'flame', go: async g => { await g.remove(); await g.remove(); } },
  { t: '從 3 張罕見以上的牌選 1', img: 'book', go: async g => { await g.card(true); } },
  { t: '獲得 3 瓶藥水', img: 'p_red', go: g => { for (let i = 0; i < 3; i++) g.potion(); } },
  { t: '力量 +1，但失去 12 點生命', img: 'fist', go: g => { g.r.base.力量++; g.hp(-12); } },
];

const DIFF = {
  普通: { hp: 1, str: 0, gold: 1, soul: 1, desc: '第一次踏入尖塔的旅人。' },
  困難: { hp: 1.18, str: 1, gold: .9, soul: 1.4, desc: '敵人生命 +18%、力量 +1。靈魂能量 +40%。通關普通後解鎖。' },
  惡夢: { hp: 1.35, str: 3, gold: .8, soul: 2, desc: '敵人生命 +35%、力量 +3，金幣減少。靈魂能量加倍。通關困難後解鎖。' },
};

const ACH = {
  first: ['初次輪迴', '完成一次冒險，無論勝敗。', 'skull'],
  boss1: ['巨影倒下', '擊敗任意一名 BOSS。', 'medal'],
  win: ['終點之後', '通關普通難度。', 'medal2'],
  winHard: ['仍不停步', '通關困難難度。', 'clock'],
  winHell: ['輪迴的盡頭', '通關惡夢難度。', 'e_gargoyle'],
  branch: ['三條道路', '以三種轉職各完成一次冒險。', 'gem_x'],
  bleed: ['血流成河', '使單一敵人身上累積 60 層流血。', 'drop'],
  hit60: ['一劍封喉', '單次命中造成 60 點以上傷害。', 'w_great'],
  wall: ['不動如山', '同時擁有 60 點裝甲。', 'shield'],
  relic10: ['收藏家', '一次冒險中持有 10 件飾品。', 'gem_p'],
  flawless: ['毫髮無傷', '在菁英或 BOSS 戰中沒有失去生命。', 'feather'],
  studio: ['工作室的贈禮', '取得 Gary的鍵盤、Hubert的滑鼠或月貓的抱枕。', 'keyboard'],
  codex: ['博覽', '在圖鑑中發現 40 張卡牌。', 'book'],
  thief: ['人贓俱獲', '在盜賊逃走前擊敗他，取回被偷的牌。', 'dagger'],
};

const TIPS = {
  消耗: '打出後移到消耗牌堆，這場戰鬥不會再出現。', 保留: '回合結束時留在手牌中。', 固有: '戰鬥開始時必定在起手手牌中。', 魔法: '傷害與裝甲受智力影響，並消耗魔力。',
};

const DATA = { STATUS, CARDS, STARTER, ENEMIES: E, ENCOUNTERS, BOSSES, ACTS, RELICS: R, POTIONS, EQUIP, CLASS, BRANCH, SOUL, EVENTS, BLESS, DIFF, ACH, TIPS, LAYERS: 15 };
root.DATA = DATA; if (typeof module !== 'undefined') module.exports = DATA;
})(typeof window !== 'undefined' ? window : globalThis);
