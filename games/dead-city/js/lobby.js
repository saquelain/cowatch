/* Playing with friends: the way in, the lobby, and who sits where in the match. The host's word counts; guests send only their wishes.
 * main.js gives the pieces of the game (`game`), js/link.js the line, js/net.js the match itself. */
import * as Link from './link.js';
import * as Hud from './hud.js';
import { icon } from './icons.js';
import { botGun, GUNS, LEVELS, MAPS, PAINTS, PARTS, PRIMARY, RULES, SIZES, sizes, SOLDIERS, SQUADS, ruleText } from './data.js';
import { Net, cleanName } from './net.js';
const { $ } = Kit, TEAM = ['night', 'iron'], VERSION = 2, random = Math.random, own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export const S = { state: 'off', link: null, host: false, list: [], me: null, set: null, n: 0, cfg: null, ready: new Set(), kept: new Map(), busy: false, note: '' };
let G;   // the game
export const setup = game => { G = game; $('#lo-back').onclick = () => { Synth.play('ui'); leave(); G.menu(); }; $('#b-net').onclick = () => { Synth.play('ui'); open(); }; addEventListener('pagehide', () => { if (S.link && !S.host) S.link.sure({ k: 'bye' }); }); };
export const on = () => S.state !== 'off';
/** soldier and gun for the picture in the lobby */
export const look = () => S.me || G.P;

const kitOf = k => { const { sight, muzzle, mag, side, paint } = G.P.guns[k]; return { sight, muzzle, mag, side, paint }; };
const cleanKit = o => { const r = {}; for (const s of ['sight', 'muzzle', 'mag', 'side']) r[s] = own(PARTS, o?.[s]) && PARTS[o[s]].slot === s ? o[s] : 'std'; r.paint = own(PAINTS, o?.paint) ? o.paint : 'std'; return r; };
/* against the dead everybody is on one side, and every soldier may come */
const crew = () => !!RULES[S.host ? G.P.rules : S.set?.rules]?.crew, sizeNow = () => crew() ? 'z' + Math.max(2, S.list.length, SIZES[G.P.crew].crew) : G.P.size;
const inSquad = (who, team) => own(SOLDIERS, who) && (crew() || SOLDIERS[who].squad === TEAM[team]), freeFace = (team, but) => SQUADS[TEAM[team]].soldiers.find(w => !S.list.some(q => q !== but && q.team === team && q.who === w)) || SQUADS[TEAM[team]].soldiers[0];
const link = () => location.href.split('#')[0].split('?')[0] + '#join-' + S.link.code.toLowerCase();

// ---------------------------------------------------------------- the way in
export function open(code = '') {
  S.state = 'door'; S.note = ''; G.show('lobby'); G.mode('lobby'); G.dress(); const P = G.P, b = $('#lo-body');
  const away = document.querySelector('meta[name="friends"]')?.content; if (away) { b.innerHTML = `<p class="lo-text">On this page browsers may not talk to each other. Playing with friends works at the game's own address:</p><a class="go lo-away" href="${away}" target="_blank" rel="noopener">Open it there</a><p class="lo-text">${away.replace('https://', '')}</p>`; return; }
  if (!Link.works()) { b.innerHTML = '<p class="lo-text">This page does not allow lines between browsers. Open the game at its own address to play with friends.</p>'; return; }
  b.innerHTML = `<label class="lo-f">Your name<input id="lo-name" maxlength="14" autocomplete="off" spellcheck="false" placeholder="Name"></label>
    <button class="go" id="lo-make">${icon('users')}Create a game</button>
    <div class="lo-or"><span>or join a friend</span></div>
    <form class="lo-join" id="lo-form"><input id="lo-code" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code" aria-label="Code"><button class="go" id="lo-go">Join</button></form>
    <p class="lo-text" id="lo-note"></p><p class="lo-text">One of you creates the game and sends the code or the link to the others. Up to six can play, bots take the empty places. Whoever creates the game keeps it open on the screen.</p>`;
  $('#lo-name').value = P.nick || ''; $('#lo-code').value = code; const named = () => { const n = cleanName($('#lo-name').value); if (!n) { Kit.shake($('#lo-name')); $('#lo-name').focus(); $('#lo-note').textContent = 'Type a name first, so that your friends know who you are.'; return false; } P.nick = n; Kit.save(); return true; };
  $('#lo-make').onclick = () => { Synth.play('ui'); if (named()) make(); }; $('#lo-form').onsubmit = e => { e.preventDefault(); Synth.play('ui'); const c = Link.cleanCode($('#lo-code').value); if (!named()) return; if (c.length < 5) { Kit.shake($('#lo-code')); $('#lo-note').textContent = 'The code has five letters.'; return; } enter(c); };
  if (code) (P.nick ? $('#lo-go') : $('#lo-name')).focus();
}
const waiting = text => { S.state = 'wait'; $('#lo-body').innerHTML = `<p class="lo-text lo-wait"><i></i>${text}</p>`; };
const WHY = { server: 'The meeting point cannot be reached. Check your connection and try again.', code: 'There is no open game with this code. Check the letters. Whoever created the game needs to have it open on the screen.', line: 'The game was found, but no connection came about. Try once more. If it fails again, one of you should change the network: home Wi-Fi works best, office networks often block games.', lost: 'The line to the host is gone. The game is over.', old: 'You two have different versions of the game. Reload the page on both sides.', full: 'This game is full.' };
function failed(why, code = '') { if (!S.link) return; const played = S.state === 'room'; leave(); if (played) { G.menu(); Kit.toast(icon('users'), 'The game has ended', WHY[why]); } else { open(code); $('#lo-note').textContent = WHY[why]; } }

function make() {
  waiting('Opening a game'); S.host = true; const P = G.P; S.me = { line: '', name: P.nick, team: SOLDIERS[P.who].squad === 'night' ? 0 : 1, who: P.who, gun: P.gun, kits: null }; S.list = [S.me]; S.n = random() * 1e6 | 0;
  S.link = Link.host({ open: () => { S.state = 'room'; tell(); }, fail: failed, join: id => S.kept.set(id, 'new'), leave: gone, message: hear });
}
function enter(code) {
  waiting('Looking for your friend'); S.host = false; const P = G.P; S.me = { name: P.nick, team: -1, who: P.who, gun: P.gun };
  S.link = Link.join(code, { found: () => waiting('Found the game. Connecting'), away: () => waiting('Nobody answers yet. Is the code right, and does your friend have the game open on the screen? Still trying'), open: () => { waiting('Coming in'); wish(); }, fail: why => failed(why, code), message: (from, m) => hear('host', m) });
}
/** out of the game, whatever is going on */
export function leave() { const l = S.link; S.link = null; Object.assign(S, { state: 'off', list: [], me: null, set: null, cfg: null, busy: false }); S.ready.clear(); S.kept.clear(); if (l) { if (!S.host) l.sure({ k: 'bye' }); setTimeout(() => l.close(), 60); } if (/^#join-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); }

// ---------------------------------------------------------------- messages
const wish = () => S.link.sure({ k: 'me', v: VERSION, name: S.me.name, team: S.me.team, who: S.me.who, gun: S.me.gun, kits: { [S.me.gun]: kitOf(S.me.gun), pistol: kitOf('pistol') } });
function hear(from, m) {
  if (!S.link) return; if (!m.k) { G.net?.hear(from, m); return; }
  if (S.host) return m.k === 'me' ? welcome(from, m) : m.k === 'ready' ? isReady(from, m.n) : m.k === 'bye' ? S.link.drop(from) : null;
  switch (m.k) {
    case 'no': failed(own(WHY, m.why) ? m.why : 'full'); break;
    case 'lobby': { if (!Array.isArray(m.list) || !own(SIZES, m.set?.size) || !own(MAPS, m.set.map) || !own(RULES, m.set.rules) || !own(LEVELS, m.set.level)) return; S.list = m.list.slice(0, 8).map(q => ({ name: cleanName(q.name) || '?', team: q.team ? 1 : 0, who: own(SOLDIERS, q.who) ? q.who : 'ghost', gun: PRIMARY.includes(q.gun) ? q.gun : 'ar', host: !!q.host })); S.set = m.set; S.busy = !!m.busy; const q = S.list[m.you]; if (q) { const was = S.me; S.me = q; if (was.who !== q.who || was.gun !== q.gun) G.dress(); } const first = S.state !== 'room'; S.state = 'room'; if (first) G.dress(); if (!S.busy) G.preload(m.set.map); draw(); break; }
    case 'go': { const c = cleanCfg(m.cfg); if (!c) return failed('old'); S.cfg = c; S.n = m.n; G.build(c, m.you | 0).then(ok => { if (!S.link || S.n !== m.n) return; if (!ok) return failed('lost'); S.link.sure({ k: 'ready', n: m.n }); G.waitFor('Waiting for the others'); }); break; }
    case 'begin': if (m.n !== S.n || !G.M) return; G.begin(new Net(G.M, G.me, S.link, false), m.snap); break;
  }
}
function cleanCfg(c) {
  if (!c || !own(SIZES, c.size) || !own(MAPS, c.map) || !own(RULES, c.rules) || !own(LEVELS, c.level) || !Array.isArray(c.players) || c.players.length !== 2 || !!SIZES[c.size].crew !== !!RULES[c.rules].crew) return null; const most = SIZES[c.size].crew ? 6 : 3;
  return { size: c.size, map: c.map, rules: c.rules, level: c.level, seed: +c.seed || 1, side: c.side ? 1 : 0, players: c.players.map((t, i) => t.slice(0, most).map(p => { const who = own(SOLDIERS, p.who) ? p.who : SQUADS[TEAM[i]].soldiers[0], gun = PRIMARY.includes(p.gun) ? p.gun : 'ar'; return { who, gun, name: cleanName(p.name) || SOLDIERS[who].name, human: !!p.human, kits: p.kits ? { [gun]: cleanKit(p.kits[gun]), pistol: cleanKit(p.kits.pistol) } : null }; })) };
}

// ---------------------------------------------------------------- the host's side
function welcome(id, m) {
  if (m.v !== VERSION) { S.link.sure({ k: 'no', why: 'old' }, id); return; } let q = S.list.find(q => q.line === id); const n = t => S.list.filter(q => q.team === t).length;
  if (!q) { if (S.list.length >= 6) { S.link.sure({ k: 'no', why: 'full' }, id); return; } q = { line: id, team: n(0) <= n(1) ? 0 : 1 }; if (n(0) === n(1)) q.team = 1 - S.me.team; S.list.push(q); Synth.play('ui'); S.fresh = true; if (G.mode() === 'end' || G.mode() === 'play') Kit.toast(icon('users'), `${cleanName(m.name) || '?'} is here`); }
  else if (m.team === 0 || m.team === 1) q.team = m.team;
  q.name = cleanName(m.name) || '?'; q.gun = PRIMARY.includes(m.gun) ? m.gun : 'ar'; q.who = inSquad(m.who, q.team) ? m.who : inSquad(q.who, q.team) ? q.who : freeFace(q.team, q); q.kits = { [q.gun]: cleanKit(m.kits?.[q.gun]), pistol: cleanKit(m.kits?.pistol) }; S.kept.delete(id); tell();
  if (S.fresh) { S.fresh = false; if (G.net && G.M.phase !== 'over') late(q); }
}
function gone(id) { if (!S.link) return; const q = S.list.find(q => q.line === id); S.list = S.list.filter(q => q.line !== id); S.ready.delete(id); S.kept.delete(id); if (!q) return; if (G.net) G.net.leave(id); else if (S.cfg) allHere(); if (!G.net) Kit.toast(icon('users'), `${q.name} left`); tell(); }
const busy = () => !!G.net && G.M.phase !== 'over';
/** the lobby as it is, to everybody */
function tell() {
  if (!S.link) return;
  const P = G.P; for (const q of S.list) if (!inSquad(q.who, q.team)) { q.who = freeFace(q.team, q); if (q === S.me) G.dress(); } S.set = { size: sizeNow(), map: P.map, rules: P.rules, level: P.level }; const list = S.list.map(q => ({ name: q.name, team: q.team, who: q.who, gun: q.gun, host: q === S.me }));
  S.list.forEach((q, i) => { if (q.line) S.link.sure({ k: 'lobby', list, set: S.set, you: i, busy: busy() }, q.line); }); if (S.state === 'room') draw();
}
const problem = () => { if (crew()) return ''; const T = SIZES[G.P.size].teams, n = t => S.list.filter(q => q.team === t).length, big = T[0] === T[1] || n(0) <= T[0] && n(1) <= T[1] ? T : [T[1], T[0]]; for (const t of [0, 1]) if (n(t) > big[t]) return `${n(t)} on one side is too many for ${G.P.size}. Choose a bigger match or switch sides.`; return ''; };
/** how many places each side has; in 2v3 the side with more friends gets three */
const places = (size, list) => { const T = SIZES[size].teams; if (SIZES[size].crew) return T; const n = t => list.filter(q => q.team === t).length; return T[0] !== T[1] && n(0) > n(1) ? [T[1], T[0]] : T; };
function start() {
  if (problem() || G.loading()) return; const P = G.P, size = sizeNow(), all = crew(), T = places(size, S.list), light = random() < .5; P.side ^= 1; S.n++; S.ready.clear(); S.seat = new Map();
  const players = [0, 1].map(t => { const L = S.list.filter(q => all ? t === 0 : q.team === t), faces = (all ? Object.keys(SOLDIERS).sort(() => random() - .5) : SQUADS[TEAM[t]].soldiers).filter(w => !L.some(q => q.who === w)); return Array.from({ length: T[t] }, (_, i) => { const q = L[i]; if (q) { q.at = [t, i]; return { who: q.who, name: q.name, gun: q.gun, human: true, kits: q === S.me ? { [q.gun]: kitOf(q.gun), pistol: kitOf('pistol') } : q.kits }; } const w = faces.shift() || SQUADS[TEAM[t]].soldiers[i % 3]; return { who: w, name: SOLDIERS[w].name, gun: botGun(w, light), human: false, kits: null }; }); });
  S.cfg = { size, map: P.map, rules: P.rules, level: P.level, seed: random() * 1e9 | 0, side: P.side, players }; const at = q => q.at[0] * T[0] + q.at[1]; for (const q of S.list) q.seat = at(q);
  for (const q of S.list) if (q.line) S.link.sure({ k: 'go', n: S.n, cfg: S.cfg, you: q.seat }, q.line);
  const n = S.n; G.build(S.cfg, S.me.seat).then(ok => { if (!S.link || S.n !== n) return; if (!ok) { leave(); G.menu(); return; } S.built = n; G.waitFor('Waiting for your friends'); S.limit = setTimeout(() => allHere(true), 45000); allHere(); });
}
function isReady(id, n) { if (n !== S.n) return; S.ready.add(id); if (!G.net) allHere(); else if (S.kept.has(id)) { const q = S.list.find(q => q.line === id), at = S.kept.get(id); S.kept.delete(id); if (!q || G.M.phase === 'over') return; G.net.send(true); if (!G.net.enter(id, at, q.name)) return; G.net.take(); G.events(); S.link.sure({ k: 'begin', n: S.n, snap: G.net.snap() }, id); } }
/** everybody has loaded the match (or 45 seconds are over: then the rest comes in later) */
function allHere(anyway = false) {
  if (S.built !== S.n || G.net || !S.cfg) return; const L = S.list.filter(q => q.line && q.seat != null), slow = L.filter(q => !S.ready.has(q.line)); if (slow.length && !anyway) return; clearTimeout(S.limit); const M = G.M, seats = new Map(L.filter(q => S.ready.has(q.line)).map(q => [q.line, q.seat]));
  M.people.forEach(p => { if (p !== G.me && p.human && ![...seats.values()].includes(p.id)) { p.human = false; p.level = M.level; const q = slow.find(q => q.seat === p.id); if (q) S.kept.set(q.line, p.id); } });
  const net = new Net(M, G.me, S.link, true, seats); for (const id of seats.keys()) S.link.sure({ k: 'begin', n: S.n }, id); G.begin(net); for (const q of S.list) q.seat = null; tell();
}
/** somebody comes in the middle of a match: a bot makes room as soon as they have loaded it */
function late(q) { const M = G.M, taken = [...S.kept.values()], n = t => M.people.filter(p => p.team === t && p.human).length, b = M.people.filter(p => !p.human && !taken.includes(p.id)).sort((a, b) => n(a.team) - n(b.team))[0]; if (!b) return; S.kept.set(q.line, b.id); S.link.sure({ k: 'go', n: S.n, cfg: S.cfg, you: b.id }, q.line); }

// ---------------------------------------------------------------- the picture of the lobby
/** back from a match */
export function room() { S.state = 'room'; G.show('lobby'); G.mode('lobby'); G.dress(); if (S.host) tell(); else draw(); }
function change(o) { Object.assign(S.me, o); if (!inSquad(S.me.who, S.me.team)) S.me.who = freeFace(S.me.team, S.me); G.dress(); if (S.host) tell(); else { wish(); draw(); } }
function draw() {
  if (G.mode() !== 'lobby' || S.state !== 'room') return; const b = $('#lo-body'), set = S.set, T = places(set.size, S.list), me = S.me, host = S.list.find(q => q.host || q === me && S.host), why = S.host ? problem() : '';
  const all = !!RULES[set.rules].crew, side = t => { const L = S.list.filter(q => all || q.team === t); return `<div class="lo-side s${t}${all ? ' all' : ''}"><h3>${all ? 'All of you against the dead' : SQUADS[TEAM[t]].name}</h3>${Array.from({ length: Math.max(T[t], L.length) }, (_, i) => L[i] ? `<div class="lo-p${L[i] === me ? ' me' : ''}${i >= T[t] ? ' over' : ''}">${Hud.face(L[i].who)}<span>${L[i].name}</span>${Hud.gunPic(L[i].gun)}</div>` : '<div class="lo-p bot"><i></i><span>Bot</span></div>').join('')}${all || me.team === t ? '' : `<button class="plain" id="lo-side">${icon('repeat-2')}Switch to this side</button>`}</div>`; };
  const top = b.scrollTop; b.innerHTML = `<div class="lo-all"><div class="lo-a"><div class="lo-code"><span>Code</span><b>${S.link.code}</b><button class="plain" id="lo-copy">Copy link</button></div><div class="lo-sides">${side(0)}${all ? '' : side(1)}</div>
    <p class="lo-text lo-end" id="lo-note">${why || (S.host ? S.list.length < 2 ? 'Send the link or the code to your friends. You can start at any time, and they can still come in later.' : 'All guns are open here. Your own upgrades count.' : S.busy ? 'A match is running. You come in with the next one.' : 'All guns are open here. Your own upgrades count.')}</p>
    <button class="go lo-end" id="lo-start" ${S.host && !why ? '' : 'disabled'}>${S.host ? icon('play') + 'Start' : `Waiting for ${host?.name || 'the host'}`}</button></div>
    <div class="lo-b"><div class="lo-mine"><div id="lo-who" class="faces"></div><div id="lo-gun" class="guns"></div></div>
    ${S.host ? '<div id="lo-map" class="places"></div><div id="lo-size" class="seg"></div><div id="lo-rules" class="seg"></div><div id="lo-level" class="seg"></div>' : `<p class="lo-text">${MAPS[set.map].name}, ${ruleText(set.rules, set.map).name}${all ? '' : ', ' + set.size}. ${all ? 'Difficulty' : 'Bots'}: ${LEVELS[set.level].name}.</p>`}</div></div>`; b.scrollTop = top;
  G.chips($('#lo-who'), (all ? Object.keys(SOLDIERS) : SQUADS[TEAM[me.team]].soldiers).map(k => [k, Hud.face(k) + `<span>${SOLDIERS[k].name}</span>`]), me.who, who => change({ who }), () => {});
  G.chips($('#lo-gun'), PRIMARY.map(k => [k, Hud.gunPic(k) + `<span>${GUNS[k].name.split(' ')[0]}</span>`]), me.gun, gun => change({ gun }), () => {});
  if (S.host) { const P = G.P; G.chips($('#lo-map'), Object.keys(MAPS).map(k => [k, `<img src="${MAPS[k].dir}thumb.webp" alt=""><span>${MAPS[k].name}</span>`]), P.map, k => { P.map = k; G.pickMap(); }, tell); G.chips($('#lo-size'), sizes(P.rules).filter(k => SIZES[k].crew !== 1).map(k => [k, SIZES[k].crew ? k.slice(1) + ' soldiers' : k]), sizeNow(), k => P[all ? 'crew' : 'size'] = k, tell); G.chips($('#lo-rules'), Object.keys(RULES).map(k => [k, ruleText(k, P.map).name]), P.rules, k => P.rules = k, tell); G.chips($('#lo-level'), Object.keys(LEVELS).map(k => [k, all ? LEVELS[k].name : `${LEVELS[k].name} bots`]), P.level, k => P.level = k, tell); }
  const sw = $('#lo-side'); if (sw) sw.onclick = () => { Synth.play('ui'); change({ team: 1 - me.team }); }; $('#lo-start').onclick = () => { Synth.play('ui'); start(); };
  $('#lo-copy').onclick = async () => { Synth.play('ui'); const t = link(); let ok = true; try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } a.remove(); } const c = $('#lo-copy'); if (c) c.textContent = ok ? 'Copied' : 'Send the code'; };
}
