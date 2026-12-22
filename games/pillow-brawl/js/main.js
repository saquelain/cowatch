/* Pillow Brawl: menus, career, shop, daily stuff, two-player, input. The fight itself is sim.js + stage.js. */
import { Stage } from './stage.js';
import { Fighter, Match, BASE, TAP } from './sim.js';
import { loadMoves } from './body.js';
import { fetchModel } from './model.js';
import { sfx, music } from './audio.js';
import { ARENAS, OPPONENTS, UPGRADES, MAX_LEVEL, upgradeCost, playerStats, opponentStats, PILLOWS, SUPERS, OUTFITS, playerLook, MODELS, PLAYER2_LOOK, winCoins, DAILY, TWISTS, QUESTS, trickOf, PRIZES } from './data.js';

const { $, $$ } = Kit, ico = icon, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KEY = 'pillow-brawl-1', END = OPPONENTS.length;
const FRESH = { coins: 0, at: 0, up: {}, pillow: 'classic', pillows: ['classic'], sup: 'mega', sups: ['mega'], outfit: 'pj', outfits: ['pj'], taught: false, taughtSuper: false, losses: 0, daily: { last: '', streak: 0 }, chal: '', quests: { day: '', list: [] }, streak: 0, best: 0, sound: true, music: true, fights: 0, met: 0, stars: {}, prizes: [], snackTold: false };
let S = FRESH, stage, game = null, touch = matchMedia('(pointer: coarse)').matches, screenName = '', guard = 0, shopTab = 'up', landscape = true;

// ---- small helpers ------------------------------------------------------------------------------------------
const num = n => Math.round(n).toLocaleString('en-US');
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const seedOf = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const find = (L, id) => L.find(x => x.id === id) || L[0];
const outfit = () => find(OUTFITS, S.outfit), pillow = () => find(PILLOWS, S.pillow);
const FACE = { outfit: i => (i < 10 ? 30 + i : 42 + i), me: () => FACE.outfit(OUTFITS.indexOf(outfit())), p2: () => 51 };
const pillowPic = (i, px) => pic(i < 11 ? 40 + i : 43 + i, px);
const pic = (i, px) => `<span class="face" style="width:${px}px;height:${px}px;background-size:${px * 10}px ${px * 6}px;background-position:${-(i % 10) * px}px ${-Math.floor(i / 10) * px}px"></span>`;
const bed = (i, w) => `<i class="bed" style="width:${w}px;height:${w * 0.5}px;background-size:${w}px ${w * 3}px;background-position:0 ${-i * w * 0.5}px"></i>`;
const coin = n => `${ico('two-coins')} ${num(n)}`, coins = () => `<span class="coins">${ico('two-coins')}<span id="coins">${num(S.coins)}</span></span>`;
const canUpgrade = () => UPGRADES.some(u => (S.up[u.id] || 0) < MAX_LEVEL && upgradeCost(S.up[u.id] || 0) <= S.coins);
const save = () => Kit.save();
// stars: S.stars[i] is a set of bits (1 won, 2 without losing a round, 4 the trick)
const bits = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1), starCount = () => Object.values(S.stars).reduce((a, b) => a + bits(b), 0), star = on => `<i class="st ${on ? 'on' : ''}">${ico('round-star')}</i>`;
const starRow = i => { const b = S.stars[i] || 0; return `<span class="stars">${[1, 2, 4].map(k => star(b & k)).join('')}</span>`; }, prizeName = p => (p.coins ? `${num(p.coins)} coins` : find(PILLOWS, p.pillow).name);
/** Pull a blanket over the screen, change what is behind it, pull it away. */
let covering = false;
function cover(fn) { if (covering) return; covering = true; const b = $('#blanket'); sfx('blanket'); b.className = 'up'; setTimeout(() => { fn(); requestAnimationFrame(() => requestAnimationFrame(() => { b.className = 'off'; setTimeout(() => { b.className = ''; covering = false; }, 380); })); }, 300); }
const HOP = () => (touch ? '<kbd>Tap</kbd>' : '<kbd>Tap SPACE</kbd>'), HOLD = () => (touch ? '<kbd>Hold</kbd>' : '<kbd>Hold SPACE</kbd>');
function show(name, html, { solid = false } = {}) {
  const el = $('#screen'); screenName = name; el.className = solid ? 'solid' : ''; el.innerHTML = html; el.scrollTop = 0; $('#hud').classList.add('hidden'); $('#words').innerHTML = ''; guard = performance.now() + 450;
  if (!game) Platform.gameplayStop();
}
function hideScreen() { screenName = ''; $('#screen').className = 'hidden'; $('#screen').innerHTML = ''; }
const on = (sel, fn, snd = 'ui') => $$(sel, $('#screen')).forEach(b => b.addEventListener('click', e => { b.blur(); if (snd) sfx(snd); fn(b.dataset.id, b, e); }));

// ---- days, quests --------------------------------------------------------------------------------------------
function rollDay() {
  const d = day(); if (S.quests.day === d) return; let h = seedOf(d + 'q'); const pool = QUESTS.slice(), list = [];
  for (let i = 0; i < 3; i++) { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; list.push({ id: pool.splice(h % pool.length, 1)[0].id, p: 0, got: false }); }
  S.quests = { day: d, list };
}
function quest(id, n = 1) { rollDay(); for (const q of S.quests.list) if (q.id === id && !q.got) { const def = find(QUESTS, id), was = q.p; q.p = Math.min(def.n, q.p + n); if (q.p >= def.n && was < def.n) news.push(def.text(def.n)); } }
const news = [];   // told after the fight, so nothing covers the action
function tellNews() { if (news.length) Kit.toast(ico('trophy'), news.length > 1 ? `${news.length} goals done!` : 'Goal done!', `${news.join('. ')}. Collect it under Today.`); news.length = 0; }
const dailyReady = () => S.daily.last !== day();
function dailyIndex() { const y = new Date(); y.setDate(y.getDate() - 1); return S.daily.last === day(y) || S.daily.last === day() ? S.daily.streak : 0; } // days in a row before today's gift
const todayDot = () => S.taught && (dailyReady() || S.quests.list.some(q => !q.got && q.p >= find(QUESTS, q.id).n) || (S.at >= 2 && S.chal !== day()));
function challenge() { const h = seedOf(day() + 'c'), top = Math.min(END, S.at + 1); return { i: h % top, twist: TWISTS[(h >>> 8) % TWISTS.length], arena: ARENAS[(h >>> 16) % ARENAS.length], reward: 150 + S.at * 22 }; }

// ---- title ----------------------------------------------------------------------------------------------------
let sulk = false;   // lost the last fight: hang your head on the menu
function menu() {
  game = null; stage.paused = false; rollDay(); stage.pokes = 0; $('#low').className = ''; music.play('menu'); landscape = innerWidth / innerHeight > 1.05; stage.showcase(playerLook(outfit()), pillow(), { shift: -1, move: sulk ? 'rejected' : null }); sulk = false;
  const o = OPPONENTS[S.at], end = !o;
  show('menu', `<div class="top"><span class="grow"></span>${coins()}<button class="round" id="b-set" aria-label="Settings">${ico('cog')}</button></div>
    <div class="title"><div class="logo"><span>Pillow</span><span class="l2">Brawl</span></div><div class="acts" style="display:grid;gap:13px">
      <button class="btn main" data-main id="b-go"><span class="next">${end ? `${pic(29, 58)}<span>Endless Night<small>Best streak: ${S.best}</small></span>` : `${pic(o.i, 58)}<span>${S.at || S.fights ? 'Fight' : 'Play'}<small>Next: ${o.name}</small></span>`}</span></button>
      <div class="row"><button class="btn rel" id="b-shop">${ico('biceps')} Upgrades${canUpgrade() ? '<i class="dot"></i>' : ''}</button><button class="btn" id="b-map">${ico('treasure-map')} Career <span class="mini">${ico('round-star')}${starCount()}</span></button></div>
      <div class="row"><button class="btn rel" id="b-today">${ico('calendar')} Today${todayDot() ? '<i class="dot"></i>' : ''}</button><button class="btn" id="b-two">${ico('duel')} 2 Players</button></div></div></div>`);
  on('#b-go', () => cover(() => (end ? endless() : career(S.at)))); on('#b-shop', () => shop('up')); on('#b-map', map); on('#b-today', today); on('#b-two', twoPlayers); on('#b-set', settings, null);
}
const topbar = title => `<div class="top"><button class="round" id="b-back" aria-label="Back">${ico('return-arrow')}</button><h2>${title}</h2><span class="grow"></span>${coins()}</div>`;

function prizeCard() {
  const n = starCount(), p = PRIZES.find(x => x.at > n), prev = PRIZES.filter(x => x.at <= n).pop(), from = prev ? prev.at : 0;
  return `<div class="card prize"><i class="st on big">${ico('round-star')}</i><div class="grow"><h3>${n} of 90 stars</h3>${p ? `<p>${p.at - n} more for: <b>${prizeName(p)}</b></p><div class="prog"><i style="width:${(n - from) / (p.at - from) * 100}%"></i></div>` : '<p>Every single star. You never sleep, do you?</p>'}</div>${p ? (p.pillow ? pillowPic(PILLOWS.findIndex(x => x.id === p.pillow), 64) : `<span class="bigcoin">${ico('two-coins')}</span>`) : ''}</div>`;
}
// ---- the ladder -----------------------------------------------------------------------------------------------
function map() {
  stage.paused = true;
  show('map', topbar('Career') + `<div class="leagues">${prizeCard()}${ARENAS.map((a, l) => { const open = S.at >= l * 5; return `<div class="card league ${open ? '' : 'locked'}">${bed(l, innerWidth < 620 ? 92 : 128)}<h3>${l + 1}. ${a.name}</h3><p>${open ? a.trick : `Beat ${OPPONENTS[l * 5 - 1].name} to get in.`}</p><div class="opps">${OPPONENTS.slice(l * 5, l * 5 + 5).map(o => { const st = o.i < S.at ? 'done' : o.i === S.at ? 'now' : 'lock', px = innerWidth < 620 ? Math.min(58, Math.floor((innerWidth - 90) / 5)) : 88; return `<button class="opp ${st}" data-id="${o.i}" ${st === 'lock' ? 'disabled' : ''}>${pic(o.i, px)}${st === 'done' ? `<i class="tick">${ico('check-mark')}</i>` : ''}${o.boss ? `<i class="tick boss">${ico('crown')}</i>` : ''}${st === 'lock' ? '' : starRow(o.i)}<span>${st === 'lock' ? '???' : o.name}</span></button>`; }).join('')}</div></div>`; }).join('')}
    ${S.at >= END ? `<div class="card"><h3>Endless Night</h3><p>They keep coming, and they keep getting stronger. Best streak: ${S.best}.</p><button class="btn main" id="b-end">Start</button></div>` : ''}</div>`, { solid: true });
  on('#b-back', menu); on('.opp:not(.lock)', id => cover(() => career(+id))); on('#b-end', () => cover(endless)); const n = $('.opp.now'); if (n) n.closest('.league').scrollIntoView({ block: 'center' });
}

// ---- shop -----------------------------------------------------------------------------------------------------
function shop(tab, back = menu) {
  shopTab = tab; const fresh = screenName !== 'shop'; stage.paused = false; if (fresh || !stage.show || stage.mode !== 'show') stage.showcase(playerLook(outfit()), pillow(), { shift: 1.05 });
  const T = [['up', 'Upgrades'], ['pillow', 'Pillows'], ['sup', 'Supers'], ['outfit', 'Outfits']], old = fresh ? 0 : ($('.items') || {}).scrollTop || 0;
  const buy = (own, eq, price, id) => (eq ? '<button class="btn eq" disabled>In use</button>' : own ? `<button class="btn off" data-buy="${id}">Use</button>` : `<button class="btn ${price <= S.coins ? '' : 'off'}" data-buy="${id}">${coin(price)}</button>`);
  const pct = (v, w, inv) => { const k = Math.round((v - 1) * 100); return k ? `<em class="${(inv ? -k : k) < 0 ? 'bad' : ''}">${k > 0 ? '+' : ''}${k}% ${w}</em>` : ''; };
  const L = {
    up: () => UPGRADES.map(u => { const l = S.up[u.id] || 0, c = upgradeCost(l); return `<div class="item"><span class="ic">${ico(u.icon)}</span><div class="txt"><b>${u.name}</b><span>${u.what}</span><div class="lv">${Array.from({ length: MAX_LEVEL }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div>${l >= MAX_LEVEL ? '<button class="btn eq" disabled>Max</button>' : `<button class="btn ${c <= S.coins ? '' : 'off'}" data-buy="${u.id}">${coin(c)}</button>`}</div>`; }),
    pillow: () => PILLOWS.map((p, i) => `<div class="item ${S.pillow === p.id ? 'on' : ''}">${pillowPic(i, 54)}<div class="txt"><b>${p.name}</b><div class="chips">${pct(p.power, 'power') + pct(p.reach, 'reach') + pct(2 - p.wind, 'speed') + pct(p.kb, 'knockback') || '<em>Good old pillow</em>'}</div></div>${p.stars && !S.pillows.includes(p.id) ? `<button class="btn off" disabled>${ico('round-star')} ${p.stars}</button>` : buy(S.pillows.includes(p.id), S.pillow === p.id, p.price, p.id)}</div>`),
    sup: () => SUPERS.map(p => `<div class="item ${S.sup === p.id ? 'on' : ''}"><span class="ic">${ico(p.icon)}</span><div class="txt"><b>${p.name}</b><span>${p.what}</span></div>${buy(S.sups.includes(p.id), S.sup === p.id, p.price, p.id)}</div>`),
    outfit: () => OUTFITS.map((p, i) => `<div class="item ${S.outfit === p.id ? 'on' : ''}">${pic(FACE.outfit(i), 54)}<div class="txt"><b>${p.name}</b><span>Just for looks</span></div>${buy(S.outfits.includes(p.id), S.outfit === p.id, p.price, p.id)}</div>`),
  }[tab]();
  show('shop', topbar('Shop') + `<div class="shop"><div class="card panel"><div class="tabs">${T.map(([k, n]) => `<button class="tab ${k === tab ? 'on' : ''}" data-id="${k}">${n}</button>`).join('')}</div><div class="items">${L.join('')}</div></div></div>`);
  if (!fresh && old) $('.items').scrollTop = old; guard = 0; $('#b-back').onclick = () => { sfx('ui'); back(); }; on('.tab', id => shop(id, back));
  $$('[data-buy]').forEach(b => { b.onclick = () => {
    const id = b.dataset.buy, [list, own, eq] = { up: [UPGRADES], pillow: [PILLOWS, 'pillows', 'pillow'], sup: [SUPERS, 'sups', 'sup'], outfit: [OUTFITS, 'outfits', 'outfit'] }[tab], it = find(list, id);
    if (tab === 'up') { if (!upgrade(id)) return Kit.shake(b); stage.bodies[0].squashV = -5; stage.fx.puff(0, 0.8, 0.2, 10, 0.8); } else {
      if (!S[own].includes(id)) { if (S.coins < it.price) { sfx('nope'); return Kit.shake(b); } S.coins -= it.price; S[own].push(id); sfx('buy'); stage.fx.confetti(0, 0.6, 0.3, 40); } else sfx('ui');
      S[eq] = id; if (tab !== 'sup') stage.showDress(playerLook(outfit()), pillow());
    }
    save(); shop(tab, back);
  }; });
}
function upgrade(id) { const l = S.up[id] || 0, c = upgradeCost(l); if (l >= MAX_LEVEL || c > S.coins) { sfx('nope'); return false; } S.coins -= c; S.up[id] = l + 1; sfx('buy'); save(); return true; }

// ---- today: gift, challenge, goals ---------------------------------------------------------------------------------
function today() {
  rollDay(); stage.paused = true; const di = dailyIndex(), ready = dailyReady(), base = Math.floor(ready ? di : Math.max(0, di - 1)) % 7, C = challenge(), done = S.chal === day(), o = OPPONENTS[C.i];
  const pos = ready ? base : base + 1;
  show('today', topbar('Today') + `<div class="today"><div class="card"><h3>Daily gift</h3><p>Come back every day. Miss one and it starts over.</p><div class="days">${DAILY.map((v, i) => `<div class="day ${i < pos ? 'got' : i === pos && ready ? 'now' : ''}">Day ${i + 1}<b>${v}</b></div>`).join('')}</div>${ready ? `<button class="btn main" data-main id="b-gift">${ico('present')} Collect ${DAILY[base]}</button>` : '<p>Collected. The next one is ready tomorrow.</p>'}</div>
    <div class="card chal">${pic(C.i, 78)}<div class="grow"><h3>Challenge: ${C.twist.name}</h3>${S.at < 2 ? '<p>Beat two opponents in the career to unlock.</p>' : `<p>${C.twist.what} Against ${o.name} at ${C.arena.name}.</p>${done ? '<p><b>Beaten!</b> A new one comes tomorrow.</p>' : `<button class="btn main" id="b-chal">Fight for ${coin(C.reward)}</button>`}`}</div></div>
    <div class="card"><h3>Goals</h3>${S.quests.list.map((q, i) => { const d = find(QUESTS, q.id); return `<div class="quest"><div class="txt">${d.text(d.n)}<div class="prog"><i style="width:${q.p / d.n * 100}%"></i></div></div>${q.got ? `<b>${ico('check-mark')}</b>` : q.p >= d.n ? `<button class="btn ok" data-id="${i}">${coin(d.r)}</button>` : `<b>${Math.floor(q.p)}/${d.n}</b>`}</div>`; }).join('')}</div></div>`, { solid: true });
  on('#b-back', menu); on('#b-gift', () => { S.coins += DAILY[base]; S.daily = { last: day(), streak: di + 1 }; sfx('coin'); setTimeout(() => sfx('coin'), 90); save(); today(); }, 'buy');
  on('.quest .btn', i => { const q = S.quests.list[i]; if (q.got) return; q.got = true; S.coins += find(QUESTS, q.id).r; save(); today(); }, 'coin'); on('#b-chal', () => cover(() => fightChallenge(C)));
}

// ---- two players -------------------------------------------------------------------------------------------------
function twoPlayers() {
  stage.paused = true; const px = 60;
  show('two', topbar('2 Players') + `<div class="keys"><div class="card">${pic(FACE.me(), px)}<div><b>Blue</b><br>${touch ? 'Left half of the screen' : '<kbd>W</kbd>'}</div></div><div class="card">${pic(FACE.p2(), px)}<div><b>Red</b><br>${touch ? 'Right half of the screen' : '<kbd>↑</kbd>'}</div></div></div>
    <div class="arenas">${ARENAS.map((a, k) => `<button class="card" data-id="${a.id}">${bed(k, 238)}<b>${a.name}</b>${a.trick}</button>`).join('')}</div>`, { solid: true });
  on('#b-back', menu); on('.arenas .card', id => { const a = find(ARENAS, id), pool = PILLOWS.slice(1); cover(() => fight({ kind: 'two', need: 3, arena: a, names: ['Blue', 'Red'], faces: [FACE.me(), FACE.p2()], stats: [{ ...BASE }, { ...BASE }], opts: [{ superKind: 'mega' }, { superKind: 'mega' }], looks: [{ look: playerLook(outfit()), pillow: pillow() }, { look: PLAYER2_LOOK, pillow: pool[(Math.random() * pool.length) | 0] }], intro: 0.7 })); });
}

// ---- settings, pause -----------------------------------------------------------------------------------------------
const optRow = (k, name) => `<div class="opt">${name}<button data-opt="${k}" class="${S[k] ? 'on' : ''}">${S[k] ? 'On' : 'Off'}</button></div>`;
function bindOpts(m) { $$('[data-opt]', m).forEach(b => { b.onclick = () => { const k = b.dataset.opt; S[k] = !S[k]; b.className = S[k] ? 'on' : ''; b.textContent = S[k] ? 'On' : 'Off'; applySound(); sfx('ui'); save(); }; }); }
function applySound() { Synth.setEnabled(S.sound); music.setEnabled(S.music); }
function settings() {
  sfx('ui'); bindOpts(Kit.modal({ title: 'Settings', body: optRow('sound', 'Sounds') + optRow('music', 'Music') + '<p style="font-size:13px;color:var(--soft)">Icons: Lucide (ISC). Font: Outfit (OFL). Dance and gesture animations from Mixamo.</p>', buttons: [{ label: 'Reset progress', cls: 'danger', onClick() { setTimeout(() => Kit.modal({ title: 'Start over?', body: 'This deletes your coins, upgrades and career. It cannot be undone.', buttons: [{ label: 'Keep playing', cls: 'ok' }, { label: 'Delete it all', cls: 'danger', onClick() { S = JSON.parse(JSON.stringify(FRESH)); S.taught = true; save(); menu(); } }] }), 0); } }] }));
}
function pause() {
  if (!game || game.done || stage.paused || Kit.modalOpen) return; stage.paused = true; Platform.gameplayStop(); let quit = false; [0, 1].forEach(i => { if (game.human[i]) { stage.match.release(i); } });
  bindOpts(Kit.modal({ title: 'Paused', body: `<p>${HOP()} to hop. ${HOLD()} to wind up, let go to smack. Let go at the flash for a <b>perfect</b>.</p>` + optRow('sound', 'Sounds') + optRow('music', 'Music'), buttons: [{ label: 'Give up', onClick() { quit = true; } }, { label: 'Keep fighting', cls: 'ok' }], onClose() { stage.paused = false; if (quit) { S.taught = true; if (game.kind === 'two') twoBack(); else menu(); } else Platform.gameplayStart(); } }));
}
const twoBack = () => { menu(); twoPlayers(); }, home = () => cover(menu);

// ---- setting up fights ----------------------------------------------------------------------------------------------
const me = () => ({ look: playerLook(outfit()), pillow: pillow() });
const theirPillow = i => (OPPONENTS[i].boss ? PILLOWS[3 + (i * 3) % 7] : PILLOWS[(i * 7 + 2) % 10]);
function career(i) {
  const o = OPPONENTS[i], teach = i === 0 && !S.taught, first = i >= S.met; S.met = Math.max(S.met, i + 1);
  fight({ kind: 'career', i, need: 2, arena: ARENAS[o.league], names: ['You', o.name], faces: [FACE.me(), i], stats: [playerStats(S), opponentStats(i)], opts: [{ superKind: S.sup }, { ai: o.ai, quirk: o.quirk, superKind: o.super }], looks: [me(), { look: o.look, taunt: o.taunt, say: o.say, pillow: theirPillow(i) }], intro: teach ? 0.35 : first ? 3 : 1.5, teach, plate: teach ? null : first ? o : { ...o, line: '', again: true } });
}
function fightChallenge(C) {
  const o = OPPONENTS[C.i], t = C.twist, a = { ...C.arena, sim: { ...C.arena.sim, ...t.arena } }, both = s => { const r = { ...s }; for (const k in t.both || {}) r[k] = (r[k] === undefined ? 1 : r[k]) * t.both[k]; if (t.both && t.both.hop) r.hopX *= 1.1; return r; };
  fight({ kind: 'chal', C, i: C.i, need: 2, arena: a, names: ['You', o.name], faces: [FACE.me(), C.i], stats: [both(playerStats(S)), both(opponentStats(C.i, Math.min(29, S.at)))], opts: [{ superKind: S.sup }, { ai: o.ai, quirk: o.quirk, superKind: o.super }], looks: [me(), { look: o.look, taunt: o.taunt, say: o.say, pillow: theirPillow(C.i) }], intro: 2.4, plate: { ...o, line: `${t.name}: ${t.what}` } });
}
function endless() {
  const n = S.streak, i = seedOf(`${S.fights}e${n}`) % END, o = OPPONENTS[i];
  fight({ kind: 'endless', i, need: 1, arena: ARENAS[(n + S.fights) % 6], names: ['You', o.name], faces: [FACE.me(), i], stats: [playerStats(S), opponentStats(i, 26 + n * 1.6)], opts: [{ superKind: S.sup }, { ai: { ...o.ai, react: Math.min(o.ai.react, 0.3), aim: Math.max(o.ai.aim, 0.6) }, quirk: o.quirk, superKind: o.super }], looks: [me(), { look: o.look, taunt: o.taunt, say: o.say, pillow: theirPillow(i) }], intro: 1.8, plate: { ...o, line: n ? `${n} in a row. Keep going!` : 'One round each. How long can you stay awake?' } });
}

const goalList = (i, b, fresh = 0) => `<ul class="goals">${[[1, 'Win'], [2, 'Do not lose a round'], [4, trickOf(i).text]].map(([k, t], n) => `<li class="${b & k ? 'on' : ''} ${fresh & k ? 'fresh' : ''}" style="--n:${n}">${star(b & k)}${t}</li>`).join('')}</ul>`;
const lag = [1, 1], cache = {};
function set(sel, prop, v) { if (cache[sel + prop] !== v) { cache[sel + prop] = v; const e = $(sel); if (prop === 'cls') e.className = v; else e.style[prop] = v; } }
function fight(o) {
  hideScreen(); stage.paused = false; { const boss = o.i !== undefined && OPPONENTS[o.i].boss; music.play(boss ? 'boss' : 'fight', [0, 2, -3, 4, 5, -2][ARENAS.findIndex(a => a.id === o.arena.id)] || 0); } const F = o.stats.map((s, i) => new Fighter(i ? 1 : -1, s, { ...o.opts[i], name: o.names[i] })), m = new Match(F[0], F[1], { snacks: o.kind === 'career' && o.i < 2 ? 0 : 1, ...o.arena.sim });
  game = { ...o, m, human: [true, o.kind === 'two'], coins: 0, dmg: 0, done: false, step: -1, t: 0 }; if (o.kind !== 'two') S.fights++;
  for (const k in cache) delete cache[k]; lag[0] = lag[1] = 1;
  [0, 1].forEach(i => { $(`#side${i}`).innerHTML = `<div class="pic">${pic(o.faces[i], innerWidth < 620 ? 40 : innerHeight < 460 ? 42 : 60)}</div><div class="nm"><span>${o.names[i]}</span></div><div class="bar"><i class="lag"></i><i class="now"></i></div><div class="low3"><div class="sup"><i></i></div><span class="pips">${'<i></i>'.repeat(o.need)}</span><span class="buff"></span></div><div class="run"></div>`; });
  $('#need').textContent = o.need > 1 ? `First to ${o.need}` : 'One round'; ['note', 'call', 'hint', 'intro'].forEach(k => { $(`#${k}`).innerHTML = ''; }); $('#hud').classList.remove('hidden');
  if (o.plate) { const p = o.plate; $('#intro').innerHTML = `<div class="plate"><small>${p.boss ? '<span class="boss">BOSS</span>' : ''}${o.arena.name}</small><b>${p.name}</b>${p.line ? `<p>“${p.line}”</p>` : ''}${o.kind === 'career' ? goalList(o.i, S.stars[o.i] || 0) : ''}</div>`; }
  if (o.teach) { game.ai = F[1].ai; F[1].ai = null; }
  stage.startMatch(m, { arena: o.arena.id, looks: o.looks, intro: o.intro, need: o.need, onNote: note, onEvent, onRound, onReady() { $('#intro').innerHTML = ''; ready(1); }, onGo() { call('Fight'); sfx('bell'); if (game.teach && game.step < 0) lesson(0); else if (game.m.round === 1 && S.fights < 5 && game.kind !== 'two') hint(`${HOP()} to hop &nbsp; ${HOLD()} to smack`, 4); } });
  Platform.gameplayStart();
}
function ready(r) { const g = game, mp = g.m.wins.some(w => w === g.need - 1) && g.need > 1; call(g.need === 1 ? 'Ready?' : mp && g.m.wins[0] === g.m.wins[1] ? 'Last round!' : `Round ${r}`, 800); sfx('tick'); }
let callT = 0, noteT = 0, hintT = 0;
function call(t, ms = 700) { $('#call').innerHTML = `<span>${t}</span>`; clearTimeout(callT); callT = setTimeout(() => { $('#call').innerHTML = ''; }, ms); }
function note(t, big) { $('#note').innerHTML = `<span class="${big ? 'big' : ''}">${t}</span>`; clearTimeout(noteT); noteT = setTimeout(() => { $('#note').innerHTML = ''; }, big ? 2200 : 1500); }
function hint(t, sec = 0, cls = '') { $('#hint').innerHTML = t ? `<span class="${cls}">${t}</span>` : ''; clearTimeout(hintT); if (sec) hintT = setTimeout(() => { $('#hint').innerHTML = ''; }, sec * 1000); }

// ---- learning by doing: Benny waits until he has been smacked twice ---------------------------------------------------------
function lesson(n) { const g = game; g.step = n; if (n === 0) hint(`${HOP()} to hop closer!`); if (n === 1) hint(`${HOLD()} to wind up, then <b>let go</b> to smack!`, 0, 'hold'); if (n === 2) hint('Again! Let go when the ring turns <b>gold</b> for a perfect smack.', 0, 'hold'); if (n === 3) { hint('He is awake now. Knock him out, or knock him off the bed!', 4.5); g.m.f[1].ai = g.ai; g.teach = false; S.taught = true; save(); } }

function onEvent(e, i) {
  const g = game; if (!g || g.done) return; const solo = g.kind !== 'two';
  if (g.teach) { const [a, b] = g.m.f; if (g.step === 0 && e.type === 'land' && i === 0 && Math.abs(a.x - b.x) < 1.5) lesson(1); if (e.type === 'hit' && i === 0) lesson(g.step < 2 ? 2 : 3); if (e.type === 'round') { g.step = 2; lesson(3); } }
  // the energy bars react: a jolt for the one who got hit, a counter for hits in a row
  if (e.type === 'hit' || e.type === 'stomp') { const k = g.m.f.indexOf(e.o), pc = $(`#side${k} .pic`); pc.classList.remove('jolt'); void pc.offsetWidth; pc.classList.add('jolt'); if (e.type === 'hit') { $(`#side${k} .run`).innerHTML = ''; if (e.run > 1) $(`#side${i} .run`).innerHTML = `<b>${e.run}</b> in a row`; if (i === 0 && e.run > 2) g.coins += 2; } }
  if (e.type === 'round') [0, 1].forEach(k => { $(`#side${k} .run`).innerHTML = ''; });
  if (g.kind === 'career' && !g.trickTold && !((S.stars[g.i] || 0) & 4) && trickOf(g.i).got(g.m.f[0].stats)) { g.trickTold = true; note(`${ico('round-star')} ${trickOf(g.i).text}!`, true); sfx('star'); }
  if (e.type === 'snack' && !S.snackTold && solo) { S.snackTold = true; note('A snack! Grab it first!', true); }
  if (e.type === 'full' && i === 0 && g.m.f[0].superReady && solo && !S.taughtSuper) hint('SUPER! Let go now!', 1.2);
  if (!solo) return;
  if (i === 0) { if (e.type === 'hit') { quest('dmg', e.dmg); if (e.perfect) { quest('perfect'); g.coins += 3; } if (e.counter) quest('counter'); } else if (e.type === 'stomp') { quest('stomp'); g.coins += 5; } else if (e.type === 'super') { quest('supers'); S.taughtSuper = true; hint(''); } }
  if (e.type === 'off' && i === 1) quest('off');
}
function onRound(over) {
  const g = game, m = g.m; if (!g || g.done) return;
  if (Math.max(...m.wins) >= g.need) return finish(); hint(''); stage.nextRound(); lag[0] = lag[1] = 1; ready(m.round); void over;
}

// ---- after the fight ------------------------------------------------------------------------------------------------------
const TIPS = ['Let go right when the ring flashes gold: that is a perfect smack.', 'Smack someone while they wind up and they take extra damage.', 'Hop just as you land to bounce higher and higher.', 'Land on a head for a free bonk.', 'Too close to the edge? Hop back to the middle.', 'Fill the blue bar, then charge all the way for your super move.', 'A few upgrades go a long way.', 'Hop over a swing: they get tired, your super bar fills up.', 'A brick in the pillow makes your next smack enormous.', 'The alarm clock startles the other one. Smack them right away!'];
function finish() {
  const g = game, m = g.m, win = m.wins[0] >= g.need; g.done = true; Platform.gameplayStop(); $('#low').className = ''; setTimeout(tellNews, 1200); hint(''); [0, 1].forEach(i => m.release(i));
  if (g.kind === 'two') {
    sfx('victory'); stage.fx.confetti(0, 1, 0.3, 90);
    show('result', `<div class="result"><div class="card"><h1>${win ? 'Blue' : 'Red'} wins!</h1><p>${m.wins[0]} : ${m.wins[1]}. Time for a rematch?</p><div class="row"><button class="btn main" data-main id="b-re">${ico('clockwise-rotation')} Rematch</button><button class="btn" id="b-other">Other bed</button><button class="btn" id="b-home" aria-label="Menu">${ico('house')}</button></div></div></div>`);
    on('#b-re', () => cover(() => fight(g))); on('#b-other', () => cover(twoBack)); on('#b-home', home); return;
  }
  const i = g.i, o = OPPONENTS[i], news = g.kind === 'career' && win && i === S.at; let earn, title, text, nextL = '', next = null;
  sulk = !win; let had = 0, fresh = 0, prize = null;
  if (g.kind === 'career') { // stars, and what they buy
    had = S.stars[i] || 0; const before = starCount(), now = (win ? 1 | (m.wins[1] ? 0 : 2) : 0) | (win && trickOf(i).got(m.f[0].stats) ? 4 : 0); fresh = now & ~had; S.stars[i] = had | now; if (!S.stars[i]) delete S.stars[i];
    g.coins += bits(fresh) * (20 + i * 3); const after = starCount(); prize = PRIZES.find(p => p.at > before && p.at <= after && !S.prizes.includes(p.at)) || null;
    if (prize) { S.prizes.push(prize.at); if (prize.coins) S.coins += prize.coins; else { S.pillows.push(prize.pillow); S.pillow = prize.pillow; } }
  }
  if (g.kind === 'career') {
    earn = Math.round((winCoins(i) * (win ? (i < S.at && !news ? 0.5 : 1) : 0.3)) / 5) * 5 + g.coins; if (news) { S.at++; S.losses = 0; }
    const n = OPPONENTS[Math.min(S.at, END - 1)], leagueUp = news && o.boss;
    title = win ? (o.boss ? 'Boss asleep' : 'Sweet dreams') : 'You dozed off'; text = win ? (leagueUp ? (S.at < END ? `${ARENAS[o.league + 1].name} is open! ${ARENAS[o.league + 1].trick}` : 'You are the champion of all beds. Endless Night is open!') : `${o.name} is out cold.`) : TIPS[S.losses++ % TIPS.length];
    if (win && S.at < END) { nextL = `Next: ${n.name}`; next = () => cover(() => career(S.at)); } else if (win) { nextL = 'Endless Night'; next = () => cover(endless); } else { nextL = 'Rematch'; next = () => cover(() => career(i)); }
    if (win) quest('win'); if (leagueUp || (win && i === END - 1)) Platform.happytime();
  } else if (g.kind === 'chal') { earn = (win ? g.C.reward : 20) + g.coins; title = win ? 'Challenge beaten' : 'So close!'; text = win ? 'A new challenge comes tomorrow.' : 'You can try as often as you like.'; if (win) { S.chal = day(); quest('win'); Platform.happytime(); } nextL = win ? 'Back to career' : 'Try again'; next = win ? home : () => cover(() => fightChallenge(g.C)); }
  else { S.streak = win ? S.streak + 1 : 0; const rec = S.streak > S.best; if (rec) S.best = S.streak; earn = (win ? 120 + S.streak * 25 : 60) + g.coins; title = win ? `${S.streak} in a row!` : 'Good night'; text = win ? (rec ? 'That is your new record!' : `Your record is ${S.best}.`) : `Your record is ${S.best} in a row.`; nextL = win ? 'Next' : 'Try again'; next = () => cover(endless); if (win) quest('win'); }
  S.coins += earn; save(); sfx(win ? 'victory' : 'defeat'); if (win) stage.fx.confetti(clamp(m.f[0].x, -2, 2), 1, 0.3, 100);
  let doubled = false;
  const draw = first => {
    const st = first ? 0 : 1; const keep = $('#screen .card'); void keep;
    show('result', `<div class="result"><div class="card" style="${st ? 'animation:none' : ''}"><h1>${title}</h1><p>${text}</p>${g.kind === 'career' ? `<div class="${first ? 'pop3' : ''}">${goalList(i, had | fresh, first ? fresh : 0)}</div>` : ''}${prize ? `<div class="won">${prize.pillow ? pillowPic(PILLOWS.findIndex(x => x.id === prize.pillow), 46) : ico('present')}<span>${prize.at} stars! You win: <b>${prizeName(prize)}</b></span></div>` : ''}<div class="earn">${ico('two-coins')} +<span id="earn">${doubled ? earn * 2 : earn}</span></div>
      <div class="quick">${UPGRADES.map(u => { const l = S.up[u.id] || 0, c = upgradeCost(l), max = l >= MAX_LEVEL; return `<button data-id="${u.id}" class="${!max && c <= S.coins ? 'can' : ''}" ${max ? 'disabled' : ''}>${ico(u.icon)}${u.name}<b>${max ? 'Max' : c}</b></button>`; }).join('')}</div>
      <div class="row"><button class="btn main" data-main id="b-next">${nextL}</button></div><div class="row"><button class="btn ad" id="b-ad" ${doubled ? 'disabled' : ''}>${ico('clapperboard')} ${doubled ? 'Doubled!' : `+${earn} coins`}</button><button class="btn" id="b-shop">Shop</button><button class="btn" id="b-home" aria-label="Menu">${ico('house')}</button>${coins()}</div></div></div>`);
    if (first) { // count the coins, ring in the stars
      const el = $('#earn'), t0 = performance.now(), len = 750; el.textContent = 0; (function up() { if (!el.isConnected) return; const u = Math.min(1, (performance.now() - t0) / len); el.textContent = Math.round(earn * (1 - (1 - u) ** 2)); sfx('count'); if (u < 1) requestAnimationFrame(up); else sfx('coin'); })();
      [1, 2, 4].filter(k => fresh & k).forEach((k, n) => setTimeout(() => { if (screenName === 'result' && game === g) sfx('star'); }, 350 + n * 260)); if (prize) setTimeout(() => { if (game === g) sfx('victory'); }, 1300);
    }
    if (!first) guard = 0; on('.quick button', (id, b) => { if (upgrade(id)) draw(false); else Kit.shake(b); }, null);
    on('#b-next', async () => { if (win) await Platform.midgame(); next(); }); on('#b-home', home); on('#b-shop', () => cover(() => shop('up')));
    on('#b-ad', async () => { if (doubled) return; const ok = await Platform.rewarded(); Platform.gameplayStop(); if (ok) { doubled = true; S.coins += earn; sfx('coin'); save(); } else Kit.toast(ico('clapperboard'), 'No video right now', 'Try again in a moment.'); if (screenName === 'result') draw(false); }, 'ui');
  };
  setTimeout(() => { if (game === g) draw(true); }, 250);
}

// ---- display ---------------------------------------------------------------------------------------------------------
const BUFF = f => (f.brick ? `<i>${ico('brick')}</i>` : '') + (f.coffee > 0 ? `<i>${ico('coffee-cup')}</i>` : '');
function hud(dt) {
  const m = game.m; set('#low', 'cls', game.kind !== 'two' && m.live && m.f[0].frac < 0.28 ? 'on' : ''); m.f.forEach((f, i) => {
    const v = f.frac; lag[i] = v > lag[i] ? v : lag[i] + (v - lag[i]) * Math.min(1, dt * 3.5); const s = `#side${i} `;
    set(`${s}.now`, 'transform', `scaleX(${v.toFixed(3)})`); set(`${s}.now`, 'cls', v < 0.3 ? 'now low' : 'now'); set(`${s}.lag`, 'transform', `scaleX(${lag[i].toFixed(3)})`); set(`${s}.sup i`, 'transform', `scaleX(${clamp(f.superM, 0, 1).toFixed(3)})`); set(`${s}.sup`, 'cls', f.superReady ? 'sup full' : 'sup');
    const w = m.wins[i]; if (game[`w${i}`] !== w) { game[`w${i}`] = w; $$(`${s}.pips i`).forEach((p, k) => p.classList.toggle('on', k < w)); }
    const bf = BUFF(f); if (game[`b${i}`] !== bf) { game[`b${i}`] = bf; $(`${s}.buff`).innerHTML = bf; }
    if (i === 0 && f.superReady && !game.supTold && game.kind !== 'two' && m.live) { game.supTold = true; note('Super ready! Charge all the way.', true); }
  });
}

// ---- input: one button each ------------------------------------------------------------------------------------------------
function setupInput() {
  const live = () => game && !game.done && !stage.paused && !Kit.modalOpen, down = i => { if (live()) stage.match.press(i); }, up = i => { if (game && stage.match && !stage.paused) stage.match.release(i); };
  const keyOf = e => { const two = game && game.kind === 'two'; if (two) return e.code === 'KeyW' || e.code === 'Space' ? 0 : e.code === 'ArrowUp' || e.code === 'Enter' ? 1 : -1; return ['Space', 'KeyW', 'ArrowUp', 'Enter', 'KeyJ', 'KeyX'].includes(e.code) ? 0 : -1; };
  addEventListener('keydown', e => {
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.repeat) return; touch = false; music.wake();
    if (e.code === 'Escape' || e.code === 'KeyP') { if (Kit.modalOpen) Kit.closeModal(); else if (live()) pause(); else { const b = $('#b-back'); if (b) b.click(); } return; }
    if (Kit.modalOpen) return; if (screenName) { if ((e.code === 'Space' || e.code === 'Enter') && performance.now() > guard && !(document.activeElement && document.activeElement.tagName === 'BUTTON')) { const b = $('#screen [data-main]'); if (b) { e.preventDefault(); b.click(); } } return; }
    const k = keyOf(e); if (k >= 0) { e.preventDefault(); down(k); }
  });
  addEventListener('keyup', e => { const k = keyOf(e); if (k >= 0) up(k); });
  const cv = $('#cv'), own = {}, side = e => (game && game.kind === 'two' ? (e.clientX > innerWidth / 2 ? 1 : 0) : 0);
  cv.addEventListener('pointerdown', e => { e.preventDefault(); touch = e.pointerType !== 'mouse'; music.wake(); const s = side(e); own[e.pointerId] = s; down(s); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (own[e.pointerId] !== undefined) { up(own[e.pointerId]); delete own[e.pointerId]; } });
  $('#screen').addEventListener('pointerdown', e => { if ((screenName !== 'menu' && screenName !== 'shop') || !/^(screen|)$/.test(e.target.id) || e.target.closest('button,.card,.logo')) return; const [x, y] = stage.screenOf(0); if (Math.abs(e.clientX - x) < innerHeight * 0.17 && e.clientY > y - 20 && e.clientY < y + innerHeight * 0.5) stage.poke(); });
  addEventListener('pointerdown', () => music.wake()); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => { [0, 1].forEach(i => { if (game && game.human[i] && stage.match) stage.match.release(i); }); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (live()) pause(); Synth.suspend(); } else if (!Kit.paused) Synth.resume(); });
  $('#btn-pause').onclick = () => { $('#btn-pause').blur(); pause(); };
  addEventListener('resize', () => { const l = innerWidth / innerHeight > 1.05; if (l !== landscape) { landscape = l; if (screenName === 'menu') menu(); else if (screenName === 'map') map(); } });
}

// ---- go -------------------------------------------------------------------------------------------------------------------------
Kit.boot({
  saveKey: KEY, save: () => S,
  async init() {
    S = Kit.loadSave(KEY, FRESH); if (!Object.keys(S.stars).length) for (let i = 0; i < S.at; i++) S.stars[i] = 1;   // saves from before there were stars
    for (const id of ['low', 'blanket']) { const d = document.createElement('div'); d.id = id; $('#app').appendChild(d); } applySound(); $$('[data-icon]').forEach(e => { e.innerHTML = ico(e.dataset.icon); });
    await loadMoves(window.PB_MOVES || new URL('../assets/moves.bin', import.meta.url).href); try { await Promise.race([Promise.all([document.fonts.load('700 40px Outfit'), document.fonts.load('500 16px Outfit')]), new Promise(r => setTimeout(r, 2500))]); } catch (_) { /* system font */ }
    // characters needed right away first; the others load behind the menu
    await Promise.all([outfit().model, OPPONENTS[Math.min(S.at, OPPONENTS.length - 1)].look.model].filter(Boolean).map(fetchModel)); setTimeout(() => MODELS.forEach(fetchModel), 400);
    stage = new Stage($('#cv'), $('#words')); setupInput(); rollDay(); if (S.taught) menu(); else career(0);
    window.PB = { stage, get game() { return game; }, get save() { return S; }, career, menu, shop, map, today, twoPlayers, endless, tick, TAP };
  },
  frame(dt) { if (!window.PB.hold) tick(dt); },
});
function tick(dt) { stage.frame(dt); if (game && !stage.paused) hud(dt); if (!game || game.done) Platform.gameplayStop(); }
