/* Dead City: menu, controls and the loop that ties the match to the picture and the sound. */
import * as Stage from './stage.js';
import { THREE, camera, load, scene, touch, town, light } from './stage.js';
import { Soldier, loadSoldier } from './soldiers.js';
import { Hands } from './hands.js';
import * as Fx from './fx.js';
import * as Smoke from './smoke.js';
import * as Sound from './sound.js';
import * as Hud from './hud.js';
import { icon } from './icons.js';
import { botGun, CHALLENGES, GUNS, LEVELS, PAINTS, PARTS, PLAIN, PRIMARY, MAPS, PRIZE, RANKS, RANK_GIFTS, RULES, SIZES, SLOTS, SOLDIERS, SQUADS, rank, ruleText, sizeName, sizes, tuned } from './data.js';
import * as Career from './career.js';
import { outfit, swatch } from './parts.js';
import { clone } from '../../shared/3d/vendor/utils/SkeletonUtils.js';
import { makeWorld } from './world.js';
import { EYE, glare, gun, hidden, newMatch, nums, points, step, stepGuest, target, wrap } from './sim.js';
import * as Lobby from './lobby.js';
import * as Crowd from './crowd.js';
import { buy, fallen } from './horde.js';
import { MOVES } from './moves.js';
const { abs, atan2, cos, exp, floor, hypot, max, min, PI, random, round, sin, tan } = Math, { $, $$ } = Kit, KEY = 'dead-city-1', v = new THREE.Vector3(), w = new THREE.Vector3(), clamp = (x, a, b) => max(a, min(b, x));
const FRESH = { who: 'ghost', gun: 'ar', size: '3v3', crew: 'z3', wave: {}, map: 'city', rules: 'dm', level: 'easy', nick: '', xp: 0, played: 0, won: 0, kills: 0, deaths: 0, heads: 0, best: 0, side: 0, sens: 1, aimSens: .8, vol: .8, sound: true, music: true, fov: 75, quality: 'auto', invert: false, holdAim: true, holdDuck: true, autoFire: true, edges: true, told: 0, guns: {}, day: null, fresh: [] };
let net = null, cfg = null;   // a match with friends; what is played
let P, mode = 'load', M = null, me = null, worlds = {}, crew = [], hands, model = null, modelKey = '', ready = null, K = {}, look = [0, 0], free = false, edge = 0, stick = [0, 0], pads = {}, lens = 75, bobT = 0, tilt = 0, shake = 0, deathT = 0, killer = null, watchI = 0, aimed = null, seen = new Map(), slow = 0, board = false, prevAim = 0, busyMenu = 0, assist = 0;

// ---------------------------------------------------------------- the soldier in the menu
const SPOT = { ...MAPS.city.spot };
async function dressModel() {
  const { who, gun: k } = Lobby.on() ? Lobby.look() : P, key = who + k + JSON.stringify(P.guns[k], (k, x) => k === 'xp' ? undefined : x); if (key === modelKey) return; modelKey = key; const id = ++busyMenu; const file = await loadSoldier(who); if (id !== busyMenu) return;
  let s = model; if (!s || s.who !== who) { s = new Soldier(file, who, { fine: true }); s.root.visible = false; } await s.outfit(k, P.guns[k]); if (id !== busyMenu) { if (s !== model) s.dispose(); return; } if (model && model !== s) model.dispose(); model = s; s.hold(k); s.root.visible = mode === 'menu' || mode === 'lobby'; s.reset();
}
const still = { x: SPOT.x, y: 0, z: SPOT.z, vx: 0, vz: 0, yaw: SPOT.yaw, pitch: 0, ground: true, aim: 0, step: 0, slide: 0 }; let turnBy = 0, menuT = 0;
function menuFrame(dt) {
  menuT += dt; const tall = innerWidth < innerHeight, dist = tall ? 3.9 : 3.05, a = SPOT.yaw + PI + .32 + sin(menuT * .13) * .06, side = tall ? 0 : min(.95, innerWidth / innerHeight * .42), h = tall ? 1.05 : 1.32;
  still.yaw = SPOT.yaw + turnBy; if (model) { model.root.visible = true; model.update(dt, still); model.shade.value = 1; }
  // camera in front of the soldier, who stands right of the middle
  const fx = -sin(a), fz = -cos(a), rx = -fz, rz = fx; camera.position.set(SPOT.x - fx * dist - rx * side, h + .12, SPOT.z - fz * dist - rz * side); camera.lookAt(v.set(SPOT.x - rx * side, tall ? .72 : h - .16, SPOT.z - rz * side)); Stage.lens(tall ? 40 : 42);
}

// ---------------------------------------------------------------- menu
const chips = (el, list, now, set, after = drawMenu) => { el.innerHTML = list.map(([k, html]) => `<button data-k="${k}" aria-pressed="${k === now}">${html}</button>`).join(''); el.onclick = e => { const b = e.target.closest('button'); if (!b) return; Synth.play('ui'); set(b.dataset.k); after(); Kit.save(); }; };
const thing = id => SOLDIERS[id]?.name || GUNS[id]?.name || (PAINTS[id] ? PAINTS[id] + ' paint' : PARTS[id]?.name), list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const lockOn = (id, html) => { const open = Career.has(P, id), r = RANK_GIFTS.findIndex(g => g.includes(id)); return [id, html + (open ? P.fresh.includes(id) ? '<u class="new"></u>' : '' : `<em class="lk">${icon('lock')}${RANKS[r][1]}</em>`)]; };
/** a tap on something locked says when it opens */
const mine = (id, set) => { P.fresh = P.fresh.filter(x => x !== id); if (Career.has(P, id)) return set(); const r = RANK_GIFTS.findIndex(g => g.includes(id)); Kit.toast(icon('lock'), `${thing(id)} opens at the rank ${RANKS[r][1]}`, `${RANKS[r][0] - P.xp} points to go. Every match and every challenge brings points.`); };
function drawMenu() {
  chips($('#m-who'), Object.keys(SOLDIERS).map(k => lockOn(k, Hud.face(k) + `<span>${SOLDIERS[k].name}</span>`)), P.who, k => mine(k, () => { P.who = k; turnBy = 0; dressModel(); }));
  chips($('#m-gun'), [...PRIMARY.map(k => lockOn(k, Hud.gunPic(k) + `<span>${GUNS[k].name.replace(/ (.*)/, '<s> $1</s>')}</span>`)), ['bench', icon('wrench') + `<span>Upgrade</span>${P.fresh.some(f => f.includes(':')) ? '<u class="new"></u>' : ''}`]], P.gun, k => k === 'bench' ? setTimeout(() => openBench(P.gun)) : mine(k, () => { P.gun = k; dressModel(); }));
  chips($('#m-map'), Object.keys(MAPS).map(k => [k, `<img src="${MAPS[k].dir}thumb.webp" alt=""><span>${MAPS[k].name}</span>`]), P.map, k => { P.map = k; pickMap(); });
  const zs = !!RULES[P.rules].crew, now = zs ? P.crew : P.size; if (zs) Crowd.init(); chips($('#m-size'), sizes(P.rules).map(k => [k, sizeName(k)]), now, k => P[zs ? 'crew' : 'size'] = k); chips($('#m-rules'), Object.keys(RULES).map(k => [k, ruleText(k, P.map).name]), P.rules, k => P.rules = k); chips($('#m-level'), Object.keys(LEVELS).map(k => [k, LEVELS[k].name]), P.level, k => P.level = k);
  $('#w-name').textContent = SOLDIERS[P.who].name; $('#w-role').textContent = `${SQUADS[SOLDIERS[P.who].squad].name} squad. ${SOLDIERS[P.who].role}.`; $('#m-text').textContent = `${SIZES[now].text} ${ruleText(P.rules, P.map).text}${zs && P.wave[P.map] ? ` Your best here: wave ${P.wave[P.map]}.` : ''}${!zs && P.size === '2v3' && P.rules === 'hold' ? ' For you it counts double.' : ''}`;
  const r = rank(P.xp); $('#rk').innerHTML = `${r.name}<i><em style="width:${r.part * 100}%"></em></i><span>${r.next ? `${r.left} points to ${r.next}.<br> It opens ${list(RANK_GIFTS[r.i + 1].map(thing))}` : 'Highest rank'}</span>`; $('#b-sound').innerHTML = icon(P.sound ? 'volume-2' : 'volume-x'); $('#b-set').innerHTML = icon('settings-2');
  $('#b-day').innerHTML = `${icon('calendar-check')}<span>${Career.doneToday(P)}/3</span>`; $('#m-day').innerHTML = dayHtml();
}

// ---------------------------------------------------------------- challenges of the day
const dayRows = () => P.day.list.map(([id, n]) => { const C = CHALLENGES[id], ok = n >= C.n; return `<li class="${ok ? 'ok' : ''}"><span>${C.text}</span><b>${ok ? icon('check') : `${n}/${C.n}`}</b><i><em style="width:${n / C.n * 100}%"></em></i><small>+${PRIZE[C.t]} points</small></li>`; }).join('');
const dayLeft = () => { const d = new Date(), e = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), h = Math.ceil((e - d) / 36e5); return h > 1 ? `New ones in ${h} hours` : 'New ones within the hour'; };
const dayHtml = () => `<h3>Challenges today</h3><ul>${dayRows()}</ul><p>${P.day.all ? 'All three done, +' + PRIZE.all + ' extra points.' : `All three together bring ${PRIZE.all} extra points.`} ${dayLeft()}.</p>`;
/** something happened in the match that a challenge may count */
function did(what, gun = null, n = 1) {
  for (const { id, prize } of Career.count(P, what, gun, n)) { const got = Career.promote(P, prize); run.prize += prize; run.got.push(...got.map(id => ({ id }))); Hud.note('calendar-check', id === 'all' ? 'All three challenges done' : 'Challenge done', `${id === 'all' ? 'Come back tomorrow for new ones' : CHALLENGES[id].text}, +${prize} points`); Sound.sting(true); Kit.save(); }
}
/** points for the gun that did it */
function trainGun(k, n) { if (!P.guns[k]) return; for (const g of Career.feed(P, k, n)) { run.got.push(g); Hud.note('wrench', `${GUNS[k].name}: level ${g.level}`, `${thing(g.id)} unlocked`); } }
let run = { prize: 0, got: [], xp: 0, guns: {}, slideT: -9 };

// ---------------------------------------------------------------- the gunsmith: parts and paint for each gun
const B = { k: 'ar', slot: 'sight', test: null, group: new THREE.Group(), gun: {}, t: 0, turn: 0, tip: 0, to: 0 }; scene.add(B.group); B.group.visible = false; B.group.rotation.order = 'XYZ';
const LONG = { ar: [.9, .13, .02], smg: [.72, .09, .02], shotgun: [1.05, .19, .02], sniper: [1.25, .3, .03], scout: [1.08, .2, .03], pistol: [.34, .06, .0] }, FACE = { sight: .34, muzzle: -.62, mag: .1, side: PI - .45, paint: 0 };
const partName = (k, slot, id) => id === 'std' ? (slot === 'sight' ? PLAIN.sight[k] : PLAIN[slot]) : slot === 'paint' ? PAINTS[id] : PARTS[id].name;
async function openBench(k) { mode = 'bench'; show('bench'); B.t = 0; B.turn = 0; B.tip = 0; $('#bn-back').innerHTML = icon('arrow-left') + 'Back'; await pickGun(k); }
function closeBench() { B.group.visible = false; menu(); }
async function pickGun(k) {
  B.k = k; B.test = null; if (!Career.choices(k, B.slot).length) B.slot = 'sight'; drawBench(); const f = await load(`assets/guns/${k}.glb`); if (!B.gun[k]) { const g = B.gun[k] = clone(f.scene); g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.frustumCulled = false; if (/^(Round|EmptyCase|HandShell|EmptyShell|TubeShell)$/.test(o.name)) o.visible = false; } }); } if (B.k !== k || mode !== 'bench') return;
  B.group.clear(); B.group.add(B.gun[k]); B.group.visible = true; B.gun[k].position.set(0, -LONG[k][2] - .03, -LONG[k][1]); dressBench();
}
const kitNow = () => ({ ...P.guns[B.k], ...B.test && { [B.slot]: B.test } });
const dressBench = () => { if (B.gun[B.k]) outfit(B.gun[B.k], B.k, kitNow()); };
function drawBench() {
  const k = B.k, G = P.guns[k], L = Career.level(G.xp), next = Career.upcoming(P, k), isNew = (g, id) => P.fresh.includes(g + ':' + id), slotNew = s => Career.choices(k, s).some(id => isNew(k, id));
  // looked at: no longer new
  const newHere = new Set(Career.choices(k, B.slot).filter(id => isNew(k, id))); P.fresh = P.fresh.filter(f => !(f.startsWith(k + ':') && newHere.has(f.split(':')[1])));
  chips($('#bn-guns'), Object.keys(GUNS).map(g => [g, Hud.gunPic(g) + `<span>${GUNS[g].name.split(' ')[0]}</span>${P.fresh.some(f => f.startsWith(g + ':')) ? '<u class="new"></u>' : ''}`]), k, g => pickGun(g), drawBench);
  $('#bn-lv').innerHTML = `<b>${GUNS[k].name}</b><span>Level ${L.l}</span><i><em style="width:${L.part * 100}%"></em></i><small>${next ? `${L.need - L.have} more points: level ${next[1]} opens ${thing(next[0])}` : 'Highest level'}${Career.has(P, k) || k === 'pistol' ? '' : `. The gun itself opens at the rank ${RANKS[RANK_GIFTS.findIndex(g => g.includes(k))][1]}`}</small>`;
  chips($('#bn-slots'), Object.keys(SLOTS).filter(s => Career.choices(k, s).length > 1).map(s => [s, SLOTS[s] + (s !== B.slot && slotNew(s) ? '<u class="new"></u>' : '')]), B.slot, s => { B.slot = s; B.test = null; B.turn = 0; B.tip = 0; dressBench(); }, drawBench);
  const now = B.test || G[B.slot]; chips($('#bn-parts'), Career.choices(k, B.slot).map(id => { const n = Career.needs(P, k, id); return [id, `${B.slot === 'paint' ? `<i style="background:${swatch(id)}"></i>` : ''}<span>${partName(k, B.slot, id)}</span>${n ? `<em class="lk">${icon('lock')}${n}</em>` : id === G[B.slot] ? `<em>${icon('check')}On</em>` : newHere.has(id) ? '<em class="nw">New</em>' : '<em>Yours</em>'}`]; }), now, id => { if (Career.needs(P, k, id)) B.test = id; else { B.test = null; G[B.slot] = id; } dressBench(); }, drawBench); $('#bn-parts').classList.toggle('paints', B.slot === 'paint');
  const need = B.test && Career.needs(P, k, B.test), part = PARTS[now]; $('#bn-text').innerHTML = `${need ? `<b>${/^Level/.test(need) ? `Opens at level ${need.slice(6)} of this gun` : `Opens at the rank ${need}`}.</b> ` : ''}${part ? part.text : B.slot === 'paint' ? 'Paint changes only the look.' : 'As it came from the factory.'}`;
  const a = tuned(k), b = tuned(k, kitNow()), one = x => max(.03, min(1, x)), S = { Damage: g => Math.sqrt(g.damage * (g.pellets || 1) / 160), Range: g => g.far / 100, 'Rate of fire': g => Math.sqrt(1 / g.rate / 15), Steady: g => Math.pow(.0062 / g.kick[0], .4), 'Hip fire': g => Math.sqrt(.011 / g.hip), 'Aim speed': g => .11 / g.aimTime, Rounds: g => Math.sqrt(g.mag / 45), Reload: g => 1.3 / (g.reload || g.shell * 4) };
  $('#bn-stats').innerHTML = Object.entries(S).map(([n, f]) => { const x = one(f(a)), y = one(f(b)), up = y > x + .004, dn = y < x - .004; return `<span>${n}</span><i><em style="width:${min(x, y) * 100}%"></em>${up || dn ? `<u class="${up ? 'up' : 'dn'}" style="left:${min(x, y) * 100}%;width:${abs(y - x) * 100}%"></u>` : ''}</i>`; }).join('');
}
function benchFrame(dt) {
  B.t += dt; const tall = innerWidth < innerHeight, asp = innerWidth / innerHeight, [len, , ] = LONG[B.k], a = SPOT.yaw + PI + .32, F = tall ? 34 : 30, wide = 2 * tan(F * PI / 360) * asp, d = min(len * (tall ? 1.15 : 1.0) / (wide * (tall ? .86 : .46)), 3.2), fx = -sin(a), fz = -cos(a), rx = -fz, rz = fx, side = tall ? 0 : d * wide * .235, up = tall ? d * 2 * tan(F * PI / 360) * .27 : d * .015, y = 1.32;
  camera.position.set(SPOT.x - fx * d - rx * side, y - up, SPOT.z - fz * d - rz * side); camera.lookAt(v.set(SPOT.x - rx * side, y - up, SPOT.z - rz * side)); Stage.lens(F);
  B.to += ((B.slot === 'side' && GUNS[B.k].scope ? -.3 : FACE[B.slot] || 0) + B.turn + sin(B.t * .5) * .12 - B.to) * (1 - exp(-dt * 7)); B.lean = (B.lean || 0) + (B.tip - .12 - (B.lean || 0)) * (1 - exp(-dt * 9)); B.group.position.set(SPOT.x, y, SPOT.z);
  // the left side of the gun looks at the camera; dragging turns it round, up and down tips it
  B.group.quaternion.setFromAxisAngle(v.set(rx, 0, rz), -B.lean).multiply(q0.setFromAxisAngle(w.set(0, 1, 0), a - PI / 2 + PI + B.to));
}
const q0 = new THREE.Quaternion();
const stand = () => { Object.assign(SPOT, (Stage.town?.map || MAPS[P.map]).spot); still.x = SPOT.x; still.z = SPOT.z; still.yaw = SPOT.yaw; };
/** takes the other map in; the menu waits with the old picture until it is there */
let moveOn = null;
async function changeMap(k) { await Stage.loadMap(MAPS[k]); worlds = {}; stand(); if (model) model.reset(); Stage.setGates([]); }
async function pickMap() {
  if (moveOn) return; const b = $('#b-go'); try { while (Stage.town.map !== MAPS[P.map]) { const k = P.map; b.disabled = true; b.textContent = `Loading ${MAPS[k].name}`; Stage.progress.on = q => { b.textContent = `Loading ${MAPS[k].name} ${floor(q * 100)}%`; }; await (moveOn = changeMap(k)); drawMenu(); } } catch (e) { console.error(e); P.map = Object.keys(MAPS).find(k => MAPS[k] === Stage.town.map); drawMenu(); Kit.toast(icon('x'), 'The map could not be loaded', 'Check your connection and try again.'); } moveOn = null; Stage.progress.on = null; b.disabled = false; goLabel();
}
function menu() { mode = 'menu'; net = null; Career.newDay(P); if (ready && Stage.town.map !== MAPS[P.map]) pickMap(); B.group.visible = false; clearCrew(); Stage.setGates([]); show('menu'); drawMenu(); dressModel(); Sound.tune('menu'); Sound.scenery(false); Platform.gameplayStop(); if (document.pointerLockElement) document.exitPointerLock(); }
const show = id => { for (const s of ['hud', 'menu', 'bench', 'lobby', 'end']) $('#' + s).classList.toggle('hidden', s !== id); $('#look').classList.toggle('hidden', id !== 'hud'); $('#pads').classList.toggle('hidden', !touch); if (id !== 'hud') { $('#vig').style.opacity = $('#white').style.opacity = 0; $('#scope').classList.add('hidden'); } if (model) model.root.visible = id === 'menu' || id === 'lobby'; };

// ---------------------------------------------------------------- match
const clearCrew = () => { crew.forEach(s => s.dispose()); crew = []; Crowd.clear(); Fx.clear(); Smoke.update(null); };
async function play() {
  if (mode === 'wait' || moveOn) return; Sound.wake(); lock(); mode = 'wait'; const b = $('#b-go'); b.disabled = true; b.innerHTML = 'Getting ready'; try { await ready; await build(); } catch (e) { console.error(e); mode = 'menu'; b.disabled = false; goLabel(); Kit.toast(icon('x'), 'The match could not be loaded', 'Check your connection and try again.'); return; } b.disabled = false; goLabel(); start();
}
const goLabel = () => $('#b-go').innerHTML = `${icon('play')}Play`;
/** what one player and bots play: the same form as the host of a game with friends sends it */
function solo() {
  const zs = !!RULES[P.rules].crew, size = zs ? P.crew : P.size, S = SIZES[size], mine = SOLDIERS[P.who].squad, other = mine === 'night' ? 'iron' : 'night', shuffle = a => a.map(x => [random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const A = [P.who, ...shuffle((zs ? Object.keys(SOLDIERS) : SQUADS[mine].soldiers).filter(x => x !== P.who))].slice(0, S.teams[0]), B = shuffle(SQUADS[other].soldiers).slice(0, S.teams[1]), light = random() < .5, man = (w, i, t) => ({ who: w, name: SOLDIERS[w].name, gun: !t && !i ? P.gun : botGun(w, light), human: !t && !i, kits: !t && !i ? P.guns : null, level: t || !i ? undefined : LEVELS.normal });
  P.side ^= 1; return { size, map: P.map, rules: P.rules, level: P.level, side: P.side, seed: random() * 1e9 | 0, players: [A.map((w, i) => man(w, i, 0)), B.map((w, i) => man(w, i, 1))] };
}
async function build(c = solo(), mine = 0) {
  cfg = c; net = null; if (Stage.town.map !== MAPS[c.map]) { while (moveOn) await moveOn.catch(() => {}); if (Stage.town.map !== MAPS[c.map]) await changeMap(c.map); }
  if (RULES[c.rules].crew) await Crowd.init();
  const W = worlds[c.map + SIZES[c.size].map] ||= makeWorld(town.data, SIZES[c.size].map); M = newMatch(W, { ...c, players: c.players.map(t => t.map(p => ({ ...p, kit: p.kits ? { [p.gun]: tuned(p.gun, p.kits[p.gun]), pistol: tuned('pistol', p.kits.pistol) } : null, level: p.level || LEVELS[c.level] }))) }); me = M.people[mine]; me.kit = Object.fromEntries([me.primary, 'pistol', ...M.horde ? PRIMARY : []].map(k => [k, tuned(k, P.guns[k])])); for (const g of me.guns) Object.assign(g, { g: me.kit[g.k], mag: me.kit[g.k].mag, spare: me.kit[g.k].spare }); M.rule = { ...M.rule, ...ruleText(c.rules, c.map) }; const kits = c.players.flat().map(p => p.kits);
  clearCrew(); for (const p of M.people) { const s = new Soldier(await loadSoldier(p.who), p.who, { rim: edgeOf(p) }), K = p === me ? P.guns : kits[p.id]; for (const k of [p.primary, 'pistol']) { await s.arm(k, p === me || !!K && ['sight', 'muzzle', 'mag', 'side'].some(x => K[k]?.[x] && K[k][x] !== 'std')); if (K) await s.outfit(k, K[k]); } s.onStep = foot => boot(p, foot); crew.push(s); }
  await hands.dress(me.who, [me.primary, 'pistol'], P.guns); mate().ghost(true); Stage.setGates(W.mode.gatesClosed);
}
const mate = () => crew[me.id], edgeOf = p => !P.edges ? new THREE.Color(0, 0, 0) : p.team !== me.team ? new THREE.Color(.7, .13, .04) : new THREE.Color(.03, .11, .24);
/** a match with friends is loaded; it begins when everybody is there */
async function buildNet(c, mine) { if (Kit.modalOpen) Kit.closeModal(); mode = 'wait'; slow = 0; document.exitPointerLock?.(); show('lobby'); waitFor('Loading the match'); try { await ready; await build(c, mine); if (!Lobby.on()) { clearCrew(); Stage.setGates([]); } return true; } catch (e) { console.error(e); return false; } }
const waitFor = text => { $('#lo-body').innerHTML = `<p class="lo-text lo-wait"><i></i>${text}</p>`; };
function beginNet(n, snap) { net = n; if (snap) net.catchUp(snap); start(); crew.forEach((s, i) => { if (!M.people[i].alive) s.root.visible = false; }); beatWhenHidden(); }
/* a page in the background gets no pictures and only slow clocks: a small worker keeps the time, so that the match goes on for the others */
let beater = null; function beatWhenHidden() { if (beater) return; try { beater = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)'], { type: 'text/javascript' }))); beater.onmessage = () => { if (net && document.hidden && mode === 'play') frame(.04); }; } catch (e) { console.warn(e); } }
function start() {
  mode = 'play'; Career.newDay(P); run = { prize: 0, got: [], xp: P.xp, guns: Object.fromEntries([me.primary, 'pistol'].map(k => [k, P.guns[k].xp])), slideT: -9 }; seen.clear(); show('hud'); Hud.begin(M, me); Hud.dead(''); K = {}; killer = null; aimed = null; lens = P.fov; look = [0, 0]; edge = 0; calm = performance.now() + 250; Sound.tune('off'); Sound.scenery(true); Platform.gameplayStart(); board = false; Hud.board(false); hands.take(me.primary); lock(); shop.on = false; shop.page = ''; shop.told = 0; feetOf.clear();
  if (M.horde) { for (const k of PRIMARY) for (const f of [`assets/arms/anim-${k === 'scout' ? 'sniper' : k}.glb`, `assets/guns/${k}.glb`]) load(f).catch(() => {});   // so that a bought gun is there at once
    if ((P.nights = (P.nights || 0) + 1) < 4) Hud.tip(touch ? 'Everybody against the dead. Shoot them for points, and buy ammunition and more with the bag button.' : 'Everybody against the dead. Every zombie you stop brings points. <kbd>B</kbd> opens the list of things to buy, <kbd>N</kbd> starts the wave at once.', 9); return; }
  if (P.told >= 4 && !P.smoked) { P.smoked = 1; Hud.tip(touch ? 'New: the cloud button throws a smoke grenade. Nobody sees through it.' : 'New: <kbd>E</kbd> throws a smoke grenade. Nobody sees through it.', 7); }
  else if (P.told >= 4 && !P.vested) { P.vested = 1; Hud.tip('New: everybody wears a vest. It takes half of every hit in the chest and stomach until it is torn. Head, arms and legs are open, and the Longreach goes straight through it.', 10); }
  if (P.told < 4) { if (++P.told > 2) P.smoked = 1; Hud.tip(P.told > 2 ? (touch ? 'Three grenades: the bomb hurts, the sun blinds, the cloud hides you. A flash on the screen blinds you too, so look away.' : '<kbd>G</kbd> frag grenade, <kbd>F</kbd> flash grenade, <kbd>E</kbd> smoke grenade. A flash on your screen blinds you too, so look away.') : touch ? 'Left thumb walks, right thumb looks. Push the stick to the edge to sprint.' : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, <kbd>Shift</kbd> sprint, right mouse button aims, <kbd>C</kbd> while sprinting slides, <kbd>Space</kbd> vaults a window or climbs a crate', 9); }
}
function finish() {
  if (M.horde) { finishNight(); return; }
  mode = 'end'; if (document.pointerLockElement) document.exitPointerLock(); Platform.gameplayStop(); const won = M.over === me.team, draw = M.over === 2, before = rank(run.xp), base = points(M, me); trainGun(me.primary, won ? 25 : 12); did('match'); if (won) { did('win'); did('win:' + cfg.map); did('win:' + cfg.rules); did('win:' + cfg.size); if (me.deaths <= 3) did('win:careful'); } run.got.push(...Career.promote(P, base).map(id => ({ id }))); const pts = base + run.prize; P.played++; if (won) P.won++; P.kills += me.kills; P.deaths += me.deaths; P.heads += me.heads; P.best = max(P.best, me.kills); const after = rank(P.xp); if (won) Platform.happytime(); Kit.save(); show('end'); Sound.sting(won);
  $('#e-body').innerHTML = `<div class="res"><h2 class="${won ? 'us' : draw ? '' : 'them'}">${won ? 'You won' : draw ? 'Draw' : 'You lost'}</h2><span><b class="us">${floor(M.score[me.team])}</b> : <b class="them">${floor(M.score[1 - me.team])}</b></span></div>${Hud.table(M, me)}<div class="xp"><b>+${pts}</b><i><em style="width:${(after.i > before.i ? 0 : before.part) * 100}%"></em></i>${after.i > before.i ? `New rank: ${after.name}` : after.name}</div>${after.next ? `<p class="nx">${after.left} points to ${after.next}, which opens ${list(RANK_GIFTS[after.i + 1].map(thing))}</p>` : ''}${gotHtml()}${gunsHtml()}<div class="today">${dayHtml()}</div><div class="btns"><button class="go" id="e-again">${net ? icon('users') + 'Back to your friends' : icon('rotate-cw') + 'Play again'}</button><button class="plain" id="e-menu">${net ? 'Leave' : icon('house') + 'Menu'}</button></div>`; endButtons(after);
  // the winners stand at the fountain or under the crane
  const W = draw ? 0 : M.over, team = M.people.filter(p => p.team === W); crew.forEach(s => { s.root.visible = false; s.ghost(false); }); team.forEach((p, i) => { const s = crew[p.id], x = (i - (team.length - 1) / 2) * 1.15; s.reset(); s.gun && s.hold(p.primary); s.root.visible = true; s.rim.value.setRGB(0, 0, 0); s.play(draw ? 'RifleIdle' : 'Victory', { whole: true, loop: true }); s.pose = { ...still, x: SPOT.x + x * cos(SPOT.yaw), z: SPOT.z - x * sin(SPOT.yaw), yaw: SPOT.yaw }; }); Stage.setGates([]); menuT = 0;
}
/** the evening is over: how far you came */
function finishNight() {
  mode = 'end'; if (document.pointerLockElement) document.exitPointerLock(); Platform.gameplayStop(); const w = M.horde.wave, old = P.wave[cfg.map] || 0, best = w > old, before = rank(run.xp), base = points(M, me); trainGun(me.primary, min(25, w * 2)); if (w >= 3) did('match'); run.got.push(...Career.promote(P, base).map(id => ({ id }))); const pts = base + run.prize; P.played++; P.heads += me.heads; if (best) P.wave[cfg.map] = w; const after = rank(P.xp); if (best && w > 4) Platform.happytime(); Kit.save(); show('end'); Sound.sting(best);
  $('#e-body').innerHTML = `<div class="res"><h2>Wave ${w}</h2><span class="nb">${best ? old ? `Your best so far, it was ${old}` : 'Your first result here' : `Your best here: ${old}`}</span></div>${Hud.table(M, me)}<div class="xp"><b>+${pts}</b><i><em style="width:${(after.i > before.i ? 0 : before.part) * 100}%"></em></i>${after.i > before.i ? `New rank: ${after.name}` : after.name}</div>${after.next ? `<p class="nx">${after.left} points to ${after.next}, which opens ${list(RANK_GIFTS[after.i + 1].map(thing))}</p>` : ''}${gotHtml()}${gunsHtml()}<div class="btns"><button class="go" id="e-again">${net ? icon('users') + 'Back to your friends' : icon('rotate-cw') + 'Play again'}</button><button class="plain" id="e-menu">${net ? 'Leave' : icon('house') + 'Menu'}</button></div>`; endButtons(after);
  Crowd.clear(); const n = M.people.length, gap = n > 4 ? .82 : 1.05; crew.forEach((s, i) => { const p = M.people[i], x = (i - (n - 1) / 2) * gap; s.reset(); s.ghost(false); s.gun && s.hold(gun(p).k); s.root.visible = true; s.rim.value.setRGB(0, 0, 0); s.play('RifleIdle', { whole: true, loop: true }); s.pose = { ...still, x: SPOT.x + x * cos(SPOT.yaw), z: SPOT.z - x * sin(SPOT.yaw), yaw: SPOT.yaw }; }); Stage.setGates([]); menuT = 0;
}
function endButtons(after) {
  const friends = !!net; net = null;
  requestAnimationFrame(() => requestAnimationFrame(() => { const x = $('.xp em'); if (x) x.style.width = after.part * 100 + '%'; })); $('#e-body').scrollTop = 0; for (const b of $$('#e-body [data-use]')) b.onclick = () => useIt(b); requestAnimationFrame(() => requestAnimationFrame(() => { for (const x of $$('#e-body .gl em')) x.style.width = x.dataset.to; })); $('#e-again').onclick = () => { Synth.play('ui'); if (friends) { clearCrew(); Stage.setGates([]); Lobby.room(); } else Platform.midgame().then(play); }; $('#e-menu').onclick = () => { Synth.play('ui'); if (friends) Lobby.leave(); Platform.midgame().then(menu); };
}
/* what this match brought: new parts, guns, soldiers, paints. The strongest first, one tap puts it on. */
function gotHtml() {
  if (!run.got.length) return ''; const L = [...run.got].sort((a, b) => (a.gun ? 1 : 0) - (b.gun ? 1 : 0));
  return `<div class="got">${L.map(({ gun, id, level }) => { const paint = PAINTS[id], g = gun || P.gun; return `<div>${SOLDIERS[id] ? Hud.face(id) : paint ? `<i style="background:${swatch(id)}"></i>` : Hud.gunPic(gun || id)}<span><b>${thing(id)}</b>${gun ? `${GUNS[gun].name}, level ${level}` : SOLDIERS[id] ? 'New soldier' : paint ? 'New paint for all guns' : 'New gun'}</span><button data-use="${id}" data-gun="${g}">Use it</button></div>`; }).join('')}</div>`;
}
function useIt(b) { const id = b.dataset.use, k = b.dataset.gun; Synth.play('ui'); if (SOLDIERS[id]) P.who = id; else if (GUNS[id]) P.gun = id; else P.guns[k][PAINTS[id] ? 'paint' : PARTS[id].slot] = id; P.fresh = P.fresh.filter(f => f !== id && f !== k + ':' + id); b.innerHTML = icon('check') + 'On'; b.disabled = true; for (const o of $$('#e-body [data-use]')) if (o !== b && o.disabled && !(P.who === o.dataset.use || P.gun === o.dataset.use || Object.values(P.guns[o.dataset.gun]).includes(o.dataset.use))) { o.disabled = false; o.textContent = 'Use it'; } Kit.save(); }
const gunsHtml = () => `<div class="gls">${Object.keys(run.guns).filter(k => P.guns[k].xp > run.guns[k]).map(k => { const a = Career.level(run.guns[k]), b = Career.level(P.guns[k].xp), n = Career.upcoming(P, k); return `<div class="gl"><b>${GUNS[k].name}</b><span>Level ${b.l}</span><i><em style="width:${b.l > a.l ? 0 : a.part * 100}%" data-to="${b.part * 100}%"></em></i><small>+${P.guns[k].xp - run.guns[k]}${n ? `, next: ${thing(n[0])}` : ''}</small></div>`; }).join('')}</div>`;
function endFrame(dt) { for (const s of crew) if (s.root.visible) { s.shade.value = 1; s.update(dt, s.pose); } menuT += dt; const tall = innerWidth < innerHeight, a = SPOT.yaw + PI + .42 - min(1, menuT / 14) * .4, d = tall ? 7.4 : 5.2, off = tall ? 0 : d * tan(.4) * innerWidth / innerHeight * .5, fx = -sin(a), fz = -cos(a), ox = fz * off, oz = -fx * off; camera.position.set(SPOT.x - fx * d + ox, 1.4, SPOT.z - fz * d + oz); camera.lookAt(v.set(SPOT.x + ox, tall ? -.35 : 1.02, SPOT.z + oz)); Stage.lens(46); }

// ---------------------------------------------------------------- what happened in the match
function events() {
  for (const e of M.events) {
    const p = e.id != null ? M.people[e.id] : null, s = p && crew[p.id], mine = p === me;
    switch (e.type) {
      case 'spawn': s.reset(); s.hold(gun(p).k); s.root.visible = true; if (mine) { hands.take(gun(p).k); killer = null; Hud.dead(''); lens = P.fov; look = [0, 0]; K.fire = K.aim = K.duck = false; pads.aim = pads.duck = false; paintPads(); } break;
      case 'round': if (M.horde) Hud.say('Zombies', M.people.length > 1 ? 'All of you against the dead. Help each other up.' : 'You alone against the dead. You get up by yourself once.', 2.6); else if (M.rules === 'rounds') Hud.say(`Round ${e.n}`, M.world.small ? 'One against one. The barred gates stay closed.' : 'Stay alive. One life each.', 2.2); else Hud.say(M.rule.name, M.rules === 'dm' ? `First side to ${M.limit} wins${M.world.small ? '. The barred gates stay closed.' : ''}` : `Stand at the ${MAPS[cfg.map].hold} to score`, 2.4); break;
      case 'go': if (M.horde) { if (!touch) openShop(true); break; } if (M.rules !== 'rounds' || M.round === 1) Hud.say('Go', '', .8); Sound.cue('tick', .7); break;
      case 'shot': shotFx(e, p, s, mine); break;
      case 'hurt': if (e.by === me.id && !mine) { Hud.hit(e.dead ? 'dead' : e.head ? 'head' : e.torn ? 'torn' : e.held ? 'vest-on' : ''); Sound.cue(e.dead ? 'kill' : e.head ? 'head' : e.torn ? 'torn' : e.held ? 'plate' : 'hit', e.dead ? .75 : .55); } if (mine) { Sound.cue('hurt', e.held ? .4 : .6); if (e.held) { Hud.vest(e.torn); Sound.cue(e.torn ? 'torn' : 'plate', e.torn ? .8 : .5); } shake = min(1, shake + e.dmg / 60); const q = M.people[e.by]; if (q) Hud.from(atan2(-(q.x - me.x), -(q.z - me.z))); else if (e.x != null) { Hud.from(atan2(-(e.x - me.x), -(e.z - me.z))); Sound.cue('land', e.big ? .9 : .5); } } else if (e.by < 0) Sound.hear('hurt', p.x, p.y + 1.2, p.z, { g: .7, far: 18 }); break;
      case 'kill': killed(e, p, s, mine); break;
      case 'jump': boot(p, 0, .45); break;
      case 'land': if (e.hard > 3) { const k = min(1, .5 + e.hard * .06); boot(p, 0, k); setTimeout(() => M && boot(p, 1, k * .9), 45); mine ? Sound.cue('land', min(.7, e.hard * .07)) : Sound.hear('land', p.x, p.y, p.z, { g: .7, far: 24 }); if (mine) hands.land = min(1, e.hard / 8); Fx.dust(p.x, p.y, p.z, 2); } break;
      case 'vault': mine ? (Sound.cue('slide', .3), Sound.cue('land', .3)) : Sound.hear('slide', p.x, p.y, p.z, { g: .55, far: 20 }); if (mine) { hands.stop(); P[e.v.climb ? 'climbs' : 'vaults'] = (P[e.v.climb ? 'climbs' : 'vaults'] || 0) + 1; } Fx.dust(e.v.hand[0], e.v.hand[1], e.v.hand[2], 1); if (mine && e.v.climb) did('climb'); break;
      case 'slide': mine ? Sound.cue('slide', .6) : Sound.hear('slide', p.x, p.y, p.z, { g: .8, far: 26 }); if (mine) { hands.play('Slide', { fade: .1 }); run.slideT = M.t; } break;
      case 'reload': if (mine) { K.aim = pads.aim = false; paintPads(); } if (!mine) { s.play(gun(p).k === 'pistol' ? 'PistolReload' : e.empty && !e.shells ? 'RifleReloadEmpty' : 'RifleReload', { loop: false }); Sound.hear(gun(p).k === 'shotgun' ? 'shotgun-shell-in' : gun(p).k + '-magazine-out', p.x, p.y + 1.3, p.z, { g: .5, far: 16 }); } else if (e.shells) hands.play(e.empty ? 'ReloadStartOpen' : 'ReloadStart', { keep: true }); else hands.play(e.empty ? 'ReloadEmpty' : 'Reload', { fade: .12, speed: nums(me).hurry || 1 }); break;
      case 'shell': if (mine) hands.play(e.open ? 'LoadShellOpen' : 'LoadShell', { fade: .02, keep: true }); break;
      case 'shellEnd': if (mine) hands.play(e.open ? 'PumpClose' : 'ReloadEnd', { fade: .03 }); break;
      case 'put': if (mine) hands.play('PutAway', { speed: 2.1, keep: true, fade: .04 }); break;
      case 'draw': s.hold(gun(p).k); if (mine) hands.take(gun(p).k); break;
      case 'dry': if (mine) { hands.play('DryFire'); Sound.cue('empty-click', .5); } break;
      case 'nade': if (mine) { hands.play('PutAway', { speed: 2.1, keep: true, fade: .04 }); hands.later(.2, () => hands.toss(e.kind)); } else s.play('RifleThrow'); break;
      case 'thrown': if (!mine) Sound.hear('pin', p.x, p.y + 1.5, p.z, { g: .5, far: 14 }); break;
      case 'bounce': Sound.hear('metal', e.x, e.y, e.z, { g: .3 + .5 * e.loud, far: 24 }); break;
      case 'smoke': Sound.hear('smoke', e.x, e.y, e.z, { g: .9, near: 4, far: 40, wet: .3 }); break;
      case 'bang': Sound.hear('bang', e.x, e.y, e.z, { g: 1.5, near: 6, far: 90, wet: .7 }); Fx.bang(e.x, e.y, e.z); shake = min(1, shake + 3 / (3 + hypot(e.x - me.x, e.z - me.z))); break;
      case 'blast': { const d = hypot(e.x - camera.position.x, e.y - camera.position.y, e.z - camera.position.z); Sound.hear('blast', e.x, e.y, e.z, { g: 1.9, near: 8, far: 130, wet: .8 }); Sound.hear('rubble', e.x, e.y, e.z, { g: .8, near: 5, far: 40, wet: .3 }); Fx.blast(e.x, e.y, e.z, e.floor); shake = min(1.7, shake + 9 / (3 + d)); if (me.alive && d < 9) Sound.stun(1 - d / 9); break; }
      case 'blind': if (mine) Sound.flash(e.k); else if (e.by === me.id && e.k > .3) { Hud.medal(p.team === me.team ? `You blinded ${p.name}` : `${p.name} blinded`, 0); if (p.team !== me.team) did('blind'); } break;
      case 'roundEnd': { const won = e.win === me.team; Hud.say(e.win === 2 ? 'No one wins the round' : won ? 'Round won' : 'Round lost', `${M.score[me.team]} : ${M.score[1 - me.team]}`, 3); Sound.sting(won); break; }
      case 'who': Hud.rename(p); if (!mine) Hud.note('users', `${e.human ? p.name : e.was} ${e.human ? 'joined' : 'left'}`, e.human ? `Goes on for ${e.was}` : 'A bot goes on in the same place'); break;
      case 'wave': shop.told = 0; openShop(false); Hud.say(`Wave ${e.n}`, WAVE_TEXT[e.n] || (e.n % 5 === 0 ? 'The big ones are back' : ''), 2.6); Sound.omen(); break;
      case 'calm': Hud.say(`Wave ${e.n} is over`, `+${e.bonus} points for everybody`, 2.8); Sound.omen(true); if (!touch) openShop(true); break;
      case 'rise': { const d = hypot(e.x - me.x, e.z_ - me.z); for (let i = 0; i < 3; i++) Fx.dust(e.x + (random() - .5) * .7, e.y, e.z_ + (random() - .5) * .7, 1.6); if (d < 26) Sound.hear('slide', e.x, e.y, e.z_, { g: .5, rate: .6, far: 26 }); break; }
      case 'swipe': Sound.hear('whoosh', e.x, e.y + 1.3, e.z_, { g: e.big ? 1.2 : .8, rate: e.big ? .7 : 1.1, far: 16 }); if (e.big) { Sound.hear('land', e.x, e.y, e.z_, { g: 1, far: 30 }); shake = min(1, shake + 1.2 / (2 + hypot(e.x - me.x, e.z_ - me.z))); } break;
      case 'haul': Sound.hear('slide', e.x, e.y + 1, e.z_, { g: .6, far: 20 }); break;
      case 'zhit': if (mine) { Hud.hit(e.dead ? 'dead' : e.head ? 'head' : ''); Sound.cue(e.dead ? 'kill' : e.head ? 'head' : 'hit', e.dead ? .6 : .5); } break;
      case 'zdead': Crowd.fall({ id: e.z, kind: e.kind, x: e.x, y: e.y, z: e.z_, yaw: e.yaw }, e.back); setTimeout(() => mode === 'play' && Sound.hear('land', e.x, e.y, e.z_, { g: e.kind === 'brute' ? 1.2 : .7, rate: e.kind === 'brute' ? .7 : 1, far: 24 }), 480); seen.delete(e.z);
        if (mine) { Hud.medal(e.kind === 'brute' ? 'Brute down' : e.head ? 'Headshot' : 'Down', e.pts, e.kind === 'brute'); if (GUNS[e.how]) trainGun(e.how, e.kind === 'brute' ? 12 : e.head ? 3 : 2); if (e.multi > 2 && e.how === 'frag') Hud.medal(`${e.multi} with one grenade`, 0, true); } else if (e.help?.includes(me.id)) Hud.medal('Assist', 25); break;
      case 'down': s.play('PistolIdle', { speed: 1, fade: .1 }); Sound.hear('land', p.x, p.y, p.z, { g: .8, far: 40 }); if (mine) { K.aim = pads.aim = false; paintPads(); openShop(false); Sound.stun(.5); } else { Hud.medal(`${p.name} is down`, 0, true); Sound.cue('torn', .5); } break;
      case 'up': if (mine) { Hud.medal(e.by >= 0 && e.by !== me.id ? `${M.people[e.by].name} helped you up` : 'Up again', 0, true); Sound.cue('kill', .5); } else if (e.by === me.id) { Hud.medal(`You helped ${p.name} up`, 100, true); Sound.cue('kill', .5); } break;
      case 'bought': if (mine) { Sound.cue('ar-magazine-in', .5); if (e.item.startsWith('gun:')) newGun(me); if (e.item === 'power') Hud.medal('Stronger rounds', 0, true); } else if (e.item.startsWith('gun:')) newGun(p); break;
      case 'over': if (M.horde) { Hud.say('Nobody is left standing', `You reached wave ${M.horde.wave}`, 2.4); slow = 2.2; break; } Hud.say(M.over === 2 ? 'Draw' : M.over === me.team ? 'Victory' : 'Defeat', '', 2.4); slow = 2.2; break;
    }
  }
  M.events.length = 0;
}
const WAVE_TEXT = { 1: 'Aim at the heads', 3: 'Some of them run now', 5: 'The first big one. Keep away from its arms' };
// ---- buying
const shop = { on: false, page: '', told: 0 };
function openShop(on) { shop.on = on && !!M?.horde && M.phase === 'live' && me.alive && !(me.down > 0); shop.page = ''; Hud.shop(shop.on, M, me, ''); }
function order(id) {
  if (!id || !M?.horde) return; if (id === 'x') return openShop(false); if (id === 'back' || id === 'gun') { shop.page = id === 'gun' ? 'gun' : ''; Synth.play('ui'); return; } if (id === 'ready') { if (M.horde.state === 'break' && !me.ready) { me.ready = true; M.events.push({ type: 'ready', id: me.id, on: true }); Synth.play('ui'); } return; }
  if (buy(M, me, id)) { if (id.startsWith('gun:')) shop.page = ''; } else Sound.cue('empty-click', .5);
}
/** another gun in the hands, for yourself or for somebody else */
async function newGun(p) { const k = p.primary, s = crew[p.id], m = M; try { await s.arm(k, p === me); if (p === me) { await s.outfit(k, P.guns[k]); await hands.dress(me.who, [k, 'pistol'], P.guns); run.guns[k] ??= P.guns[k].xp; } } catch (e) { console.error(e); return; } if (m !== M || p.primary !== k) return; if (p.cur === 0) { s.hold(k); if (p === me) hands.take(k); } if (p === me && me.alive) s.ghost(true); }
/* their feet: a heavy sole that drags over the stones. The nearest ones only */
const feetOf = new Map(); function shuffles() {
  let n = 0; for (const z of M.zeds) { const m = MOVES[z.kind][z.clip]; if (!m.loop || z.clip === 'Idle') continue; const f = floor(z.ph / m.n * 2), o = feetOf.get(z.id); feetOf.set(z.id, f); if (o == null || o === f || n > 3) continue; const d = hypot(z.x - camera.position.x, z.y - camera.position.y, z.z - camera.position.z); if (d > 24) continue; n++; if (z.kind === 'brute') { Sound.hear('land', z.x, z.y, z.z, { g: .9, rate: .8, far: 26 }); if (d < 8) shake = min(1, shake + .12 * (1 - d / 8)); } else { M.world.cast(z.x, z.y + .3, z.z, 0, -1, 0, .7); const b = M.world.ray.box; Sound.stepAt(z.x, z.y, z.z, b >= -1 ? M.world.surface(b) : 'ground', z.clip === 'Run' ? .95 : .7, false, false, f & 1); if (z.clip === 'Limp' && f & 1) Sound.hear('slide', z.x, z.y, z.z, { g: .16, rate: .8, far: 14 }); } }
  if (feetOf.size > 90) for (const k of feetOf.keys()) if (!M.zeds.some(z => z.id === k)) feetOf.delete(k);
}
const cloudy = q => { const c = camera.position; return hidden(M, c.x, c.y, c.z, q.x, q.y, q.z); };
function shotFx(e, p, s, mine) {
  let fogged = false;   // the shooter is behind smoke: no muzzle flash, no line that gives them away
  const g = gun(p).k === e.gun ? nums(p) : GUNS[e.gun], hidden = mine && !watching(); Sound.shot(e.gun, mine, p.x, p.y + 1.4, p.z, g.quiet); s.shot(); if (p.team !== me.team) seen.set(p.id, M.t); const dir = v.set(-sin(p.yaw) * cos(p.pitch), sin(p.pitch), -cos(p.yaw) * cos(p.pitch)).clone(), from = new THREE.Vector3();
  if (hidden) { hands.shot(e.last, g); hands.muzzle(from); if (!(g.scope && p.aim > .8) && !g.quiet) Fx.muzzle(from, dir, g.pellets ? 1.5 : 1, true); shake = min(1, shake + (g.pellets || g.scope ? .22 : .035)); } else { s.muzzleAt(from); fogged = cloudy(from); if (!fogged) Fx.muzzle(from, dir, g.pellets ? 1.4 : 1); }
  const side = { x: cos(p.yaw), z: -sin(p.yaw) }; if (!g.pellets && !g.scope && (hidden || from.distanceTo(camera.position) < 16)) Fx.shell({ x: from.x - dir.x * .35 + side.x * .06, y: from.y, z: from.z - dir.z * .35 + side.z * .06, floor: p.y }, side, C => Sound.hear('case-hits-ground', C.x, C.y, C.z, { g: .22, near: 2, far: 9, wet: .05 }));
  e.ends.forEach((q, i) => { if ((!g.pellets || i % 2 === 0) && !(fogged && cloudy(q))) Fx.tracer(from, q); if (q.who >= 0) { if (q.who !== me.id) { Fx.struck(q, q.part === 'head'); if (i === 0 && p.id !== me.id) Sound.hear('thud', q.x, q.y, q.z, { g: .5, far: 20 }); } } else if (q.surface !== 'sky') { Fx.impact(q, g.pellets ? .5 : 1); if (i < 2) Sound.hear('thud', q.x, q.y, q.z, { g: .45, far: 22, spread: .2 }); }
    if (!mine && i === 0 && p.team !== me.team && me.alive) { const ax = q.x - p.x, ay = q.y - p.y - p.eye, az = q.z - p.z, l = hypot(ax, ay, az) || 1, t = clamp(((me.x - p.x) * ax + (me.y + me.eye - p.y - p.eye) * ay + (me.z - p.z) * az) / l, 0, l), d = hypot(p.x + ax / l * t - me.x, p.y + p.eye + ay / l * t - me.y - me.eye, p.z + az / l * t - me.z); if (d < 1.6 && t > 2) Sound.hear('snap', p.x + ax / l * t, p.y + p.eye + ay / l * t, p.z + az / l * t, { g: .8, near: 1.2, far: 5, spread: .15, late: false }); } });
}
const MULTI = ['', '', 'Double kill', 'Triple kill', 'Four in a row', 'Unstoppable'];
function killed(e, p, s, mine) {
  const by = M.people[e.by]; Hud.feed(M, e, me); p.face = by ? atan2(-(by.x - p.x), -(by.z - p.z)) : null; s.play('Death', { whole: true, speed: 1.35, fade: .1 }); Sound.hear('land', p.x, p.y, p.z, { g: .8, far: 26 }); seen.delete(p.id);
  if (by === me && !mine) { Hud.medal(e.head ? 'Headshot' : `${p.name} down`, e.head ? 65 : 50, e.head); if (GUNS[e.how]) trainGun(e.how, e.head ? 15 : 10); did('kill', e.how); if (e.head) did('head'); if (p.y < me.y - .9) did('high'); if (e.multi === 2) did('double'); if (e.multi === 3) did('triple'); if (e.streak === 5) did('row'); if (me.slide > 0 || M.t - run.slideT < 1.6) did('slide');
    if (e.multi > 1) Hud.medal(MULTI[min(5, e.multi)], 0, true); else if (e.streak === 5 || e.streak === 10) Hud.medal(`${e.streak} without dying`, 0, true); } else if (e.assist.includes(me.id)) { Hud.medal('Assist', 20); trainGun(gun(me).k, 4); did('assist'); }
  if (mine) { killer = by; deathT = 0; s.ghost(false); hands.stop(); K.fire = false; Hud.dead('x'); $('#dead').innerHTML = by ? `<b>${by.name}</b>${Hud.gunPic(e.how)} ${ceilHp(by)} health left<div id="wait"></div>` : M.horde ? '<b>You bled out</b><div id="wait"></div>' : '<b>Own mistake</b><div id="wait"></div>'; }
}
const ceilHp = p => Math.ceil(max(0, p.hp)), watching = () => !me.alive;

/** a boot lands: called by the soldier's own legs, so what you hear is what the feet do */
function boot(p, foot, loud = p.crouch || p.input.walk ? .25 : p.sprint ? 1 : p.aim > .5 ? .5 : .75) {
  if (!M || !p.alive || M.phase === 'over') return; const W = M.world, under = W.cast(p.x, p.y + .3, p.z, 0, -1, 0, .7), floor = W.ray.box >= -1 && under < .7 ? W.surface(W.ray.box) : 'ground', soft = !/wood|metal/.test(floor); Sound.stepAt(p.x, p.y, p.z, floor, loud, p === me, p.team === me.team, foot); if (loud > .9 && soft) Fx.dust(p.x, p.y, p.z, .8);
}
// ---------------------------------------------------------------- each frame of a match
const RAD = PI / 180; let gateT = 0;
/** walking up to a closed gate: say why there is no way through */
function gateHint(dt) {
  if ((gateT -= dt) > 0 || !me.alive || !M.world.mode.gatesClosed.length || M.phase !== 'live') return;
  for (const g of town.data.gates) if (M.world.mode.gatesClosed.includes(g.name) && abs(me.x - (g.min[0] + g.max[0]) / 2) < 1.7 && me.z > g.min[2] - .3 && me.z < g.max[2] + .3 && me.y < g.max[1] && me.y + 1.8 > g.min[1] && -sin(me.yaw) * Math.sign(g.min[0]) > .5) { Hud.tip(/^window/.test(g.name) ? 'This window is boarded up. A small match is fought between the barred gates.' : 'This gate is closed. A small match is fought between the barred gates.', 2.6); gateT = 6; Sound.cue('empty-click', .35); return; }
}
/** a small sign while something can be vaulted, until you know it */
let hopT = 0, hopOn = false;
function hopHint(dt) {
  if ((hopT -= dt) > 0) return; hopT = .1; const W = M.world; let twice = false, l = me.alive && !me.vault && me.slide <= 0 && M.phase === 'live' && (touch || (P.vaults || 0) < 10 || (P.climbs || 0) < 10) && W.ledge(me.x, me.y, me.z, me.yaw, false, !me.ground); if (l === null && me.ground && (l = W.ledge(me.x, me.y + .8, me.z, me.yaw, false, true))) { if (l.top - me.y > 1.4) twice = true; else l = null; } const on = !!l;
  const kind = on ? twice ? 3 : l.climb ? 2 : 1 : 0; if (kind !== hopOn) { hopOn = kind; if (on) $('#hop').innerHTML = (twice ? '<kbd>Space</kbd><kbd>Space</kbd>' : '<kbd>Space</kbd>') + `<span>${l.climb ? 'Climb' : 'Vault'}</span>`; $('#hop').classList.toggle('on', on && (P[l.climb ? 'climbs' : 'vaults'] || 0) < 10); $('#t-jump').classList.toggle('hop', on); }
}
function control(dt) {
  const I = me.input, g = nums(me), ads = me.aim > .4; let f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + stick[1], s = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + stick[0];
  I.f = clamp(f, -1, 1); I.s = clamp(s, -1, 1); I.aim = !!(K.aim || pads.aim); I.sprint = !!(K.ShiftLeft || K.ShiftRight) || (touch && hypot(...stick) > .96 && stick[1] > .7 && !pads.fire); I.use = !!(K.KeyE || pads.help) && !!M.horde; I.crouch = !!(K.KeyC || K.duck || pads.duck || K.ControlLeft); if (K.jump || pads.jump) { I.jump = true; K.jump = pads.jump = false; if (K.duck || pads.duck) { K.duck = pads.duck = false; I.crouch = false; paintPads(); } } if (K.load || pads.load) { I.reload = true; K.load = pads.load = false; } if (K.swap) { I.swap = true; K.swap = false; } if (K.nade) { I.nade = K.nade; K.nade = ''; } I.fire = !!(K.fire || K.tap || pads.fire); K.tap = false;
  // the view follows the hand; far zoom turns slower
  const zoom = tan(lens * RAD / 2) / tan(P.fov * RAD / 2); let k = (ads ? P.aimSens / .8 * (.25 + .75 * zoom) * (g.scope ? .95 : 1) : 1) * P.sens; const turn = [look[0] * k, look[1] * k * (P.invert ? -1 : 1)]; look[0] = look[1] = 0; if (free && !document.pointerLockElement) turn[0] += edge * dt * -1.7;
  { const h = camera.fov * RAD / 2; me.view = [Math.atan(tan(h) * camera.aspect), h]; }   // what is on your screen counts for flash grenades
  const oy = me.y + me.eye - me.step, yaw = I.yaw + me.kickY, pitch = I.pitch + me.kickP, dx = -sin(yaw) * cos(pitch), dy = sin(pitch), dz = -cos(yaw) * cos(pitch), far = M.world.cast(me.x, oy, me.z, dx, dy, dz, 90); aimed = me.alive && glare(me) < .5 ? target(M, me, me.x, oy, me.z, dx, dy, dz, far) : null; if (aimed && hidden(M, me.x, oy, me.z, me.x + dx * aimed.d, oy + dy * aimed.d, me.z + dz * aimed.d)) aimed = null; if (aimed && M.phase === 'live') seen.set(aimed.who.id, M.t);
  if (touch && me.alive) { // thumbs get a little help: the view slows near an enemy and follows him softly
    const wide = target(M, me, me.x, oy, me.z, dx, dy, dz, far + 2, .32); if (wide && glare(me) < .5 && M.world.sees(me.x, oy, me.z, wide.who.x, wide.who.y + 1.2, wide.who.z) && !hidden(M, me.x, oy, me.z, wide.who.x, wide.who.y + 1.2, wide.who.z)) { turn[0] *= .58; turn[1] *= .58; const q = wide.who, yy = wrap(atan2(-(q.x - me.x), -(q.z - me.z)) - yaw), pp = atan2(q.y + (q.crouch ? .85 : 1.25) - oy, hypot(q.x - me.x, q.z - me.z)) - pitch, a = (1 - exp(-dt * (I.fire || ads ? 4.2 : 1.6))); turn[0] -= yy * a; turn[1] -= pp * a * .8; }
    if (P.autoFire && aimed && aimed.d < g.far * 1.1 && !(g.scope && me.aim < .9)) { if ((assist += dt) > .07) I.fire = g.auto ? true : !me.trigger; } else assist = 0; }
  I.yaw = wrap(I.yaw - turn[0]); I.pitch = clamp(I.pitch - turn[1], -1.5, 1.5); return turn;
}
function cameraFrame(dt, turn) {
  const g = nums(me); shake *= exp(-dt * 7); const sx = (random() - .5) * shake * .035, sy = (random() - .5) * shake * .035;
  if (me.alive) {
    deathT = 0; const sp = hypot(me.vx, me.vz), mv = me.ground && me.slide <= 0 ? min(1, sp / 5) : 0; if (mv > .1) { const c = mate(), to = (c.foot + c.stride + .35) * PI; bobT += c.pace * PI * dt; const d = (to - bobT) % (2 * PI); bobT += atan2(sin(d), cos(d)) * (1 - exp(-dt * 16)); } const b = mv * (1 - me.aim * .85), by = abs(sin(bobT)) * -.032 * b + .016 * b, bx = cos(bobT) * .014 * b, side = (me.vx * cos(me.yaw) - me.vz * sin(me.yaw)) / 5; tilt += ((me.down > 0 ? .13 : me.vault ? .1 * me.vault.k : me.slide > 0 ? .055 : -side * .011) - tilt) * (1 - exp(-dt * 9));
    camera.position.set(me.x + cos(me.yaw) * bx, me.y + me.eye - me.step + by - (hands.land || 0) * .06, me.z - sin(me.yaw) * bx); camera.rotation.set(clamp(me.pitch + me.kickP + sy - (me.vault ? .16 * me.vault.k : 0), -1.55, 1.55), me.yaw + me.kickY + sx, tilt + sx * .4);
    const want = me.aim > 0 ? P.fov + (g.fov * (P.fov / 75) - P.fov) * me.aim * me.aim * (3 - 2 * me.aim) : P.fov + (me.sprint && sp > 5 ? 5 : 0); lens = me.aim > 0 && me.aim >= prevAim - .2 ? want : lens + (want - lens) * (1 - exp(-dt * 10)); prevAim = me.aim; Stage.lens(lens, 58 - (g.tube ? 20 : 6) * me.aim); return;
  }
  deathT += dt; let q = me, back = 3, up = 1.9, yaw = me.yaw; const mates = M.people.filter(p => p.team === me.team && p.alive), other = (M.horde || M.rules === 'rounds') && deathT > 2.4 && mates.length;
  if (other) { q = mates[watchI % mates.length]; yaw = q.yaw; back = 2.6; up = q.crouch ? 1.45 : 2; } const lx = q.x, ly = q.y + (other ? 1.55 : .7), lz = q.z; let dx, dz; if (!other && killer && killer !== me) { dx = me.x - killer.x; dz = me.z - killer.z; const l = hypot(dx, dz) || 1; dx /= l; dz /= l; } else { dx = sin(yaw); dz = cos(yaw); }
  const vx = dx * back, vy = up - (ly - q.y), vz = dz * back, l = hypot(vx, vy, vz), d = max(.4, M.world.cast(lx, ly, lz, vx / l, vy / l, vz / l, l) - .25), k = other ? 1 : 1 - exp(-dt * 8); w.set(lx + vx / l * d, max(.3, ly + vy / l * d), lz + vz / l * d); if (deathT <= dt * 1.5) camera.position.set(me.x + dx * .5, me.y + 1.75, me.z + dz * .5); mate().root.visible = other || camera.position.distanceTo(v.set(me.x, me.y + .9, me.z)) > 1.25; camera.position.lerp(w, k); if (other) { camera.position.copy(w); camera.rotation.set(q.pitch * .7 - .06, q.yaw, 0); } else { v.set(lx, ly - .2, lz); if (killer && deathT > .7) { v.lerp(w.set(killer.x, killer.y + 1.2, killer.z), min(.8, (deathT - .7) * 1.2)); } const o = camera.quaternion.clone(); camera.lookAt(v); const n = camera.quaternion.clone(); camera.quaternion.copy(o).slerp(n, 1 - exp(-dt * 9)); }
  Stage.lens(P.fov); const wt = $('#wait'); if (wt) { const tx = M.phase === 'over' ? '' : M.rule.respawn ? `Back in ${Math.ceil(max(0, me.back))}` : M.horde ? 'You come back when the wave is over' : other ? `Watching ${q.name}` : 'Out until the next round'; if (wt.textContent !== tx) wt.textContent = tx; }
  return other ? q : null;
}
/* sun and shade on the gun in your hands */
function lighting(dt, p, h) { const D = light.sunDir, W = M.world, z = W.zone(p.x, p.y + .6, p.z), dim = z?.indoor ? (z.ambient || .45) : 1, k = 1 - exp(-dt * 7); if (h) { const o = [[0, 0], [.25, 0], [-.25, 0]]; let s = 0; for (const [a] of o) if (W.sees(p.x + a, p.y + p.eye - .15, p.z + a, p.x + a + D.x * 40, p.y + p.eye + D.y * 40, p.z + a + D.z * 40)) s += 1 / 3; h.lit += (s - h.lit) * k; h.shade.value += (dim - h.shade.value) * k; } return dim; }
function matchFrame(dt) {
  let t = dt; if (slow > 0) { slow -= dt; t = dt * .35; if (slow <= 0) { finish(); return; } } const turn = control(dt);
  net?.before(); const n = max(1, Math.ceil(t * 62)); for (let i = 0; i < n; i++) { if (net && !net.host) stepGuest(M, me, t / n); else step(M, t / n); net?.take(); if (M.events.length) events(); if (mode !== 'play') return; } net?.send(); if (net && !net.host && net.silent > 1.5) Hud.tip('Waiting for the host', .5);
  const watch = cameraFrame(dt, turn), scoped = me.alive && nums(me).scope && me.aim > .93; laserFrame(scoped); crew.forEach((s, i) => { const p = M.people[i]; if (p === me) { if (me.alive !== s.hiddenNow) { s.hiddenNow = me.alive; s.ghost(me.alive); s.root.visible = true; } } s.near = camera.position.distanceTo(s.root.position) < 24; s.update(t, p); s.shade.value += (lighting(dt, p) - s.shade.value) * (1 - exp(-dt * 6)); s.rim.value.multiplyScalar(1); });
  for (const p of M.people) if (p.bot?.know && p.team === me.team && p.alive) for (const k of p.bot.know.values()) if (k.see) seen.set(k.id, M.t);
  lighting(dt, me, hands); gateHint(dt); hopHint(dt); if (me.alive) hands.update(t, me, turn, mate()); Fx.update(t, M.nades, M.clouds); Smoke.update(M, (x, y, z) => { const o = M.world.zone(x, y, z); return o?.indoor ? .3 + .5 * (o.ambient || .45) : 1; }); const z = M.world.zone(me.x, me.y + .6, me.z); Sound.place({ x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: me.alive ? me.yaw : camera.rotation.y, indoor: z?.indoor ? 1 : 0, sees: M.world.sees });
  if (me.alive && me.hp < me.maxHp * .3 && (beat -= dt) <= 0) { beat = .85; Sound.cue('beat', .5); }
  if (M.horde) { Crowd.update(t, M.zeds, camera.position, (x, y, z) => { const o = M.world.zone(x, y, z); return o?.indoor ? o.ambient || .45 : 1; }); shuffles(); if (shop.on && (!me.alive || me.down > 0)) shop.on = false; Hud.shop(shop.on, M, me, shop.page); }
  Hud.update(dt, M, me, { aimed, watch, seen, scoped }); if (board) Hud.board(true, M, me); hands.rig.visible = me.alive && !scoped; if (!test.skip && !document.hidden) Stage.draw(me.alive && !scoped && M.phase !== 'over' || me.alive && M.phase === 'over' && !scoped);
}
/* the red point of the laser on whatever is in front of the gun */
let dot = null; function laserFrame(scoped) {
  const on = me.alive && nums(me).laser && !scoped && me.aim < .85 && !me.act && !me.vault && !(me.sprint && hypot(me.vx, me.vz) > 4) && M.phase !== 'over'; if (!on) { if (dot) dot.visible = false; return; }
  if (!dot) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.16, '#ff5a40'); g.addColorStop(.34, 'rgba(255,30,12,.5)'); g.addColorStop(1, 'rgba(255,20,8,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); scene.add(dot); }
  const o = camera.position, d = v.set(0, 0, -1).applyQuaternion(camera.quaternion), l = min(aimed?.d ?? 99, M.world.cast(o.x, o.y, o.z, d.x, d.y, d.z, 60)); dot.visible = l < 59; dot.position.copy(o).addScaledVector(d, max(.2, l - .05)); dot.scale.setScalar((.02 + l * .011) * tan(camera.fov * PI / 360) / .767);
}
let beat = 0;

// ---------------------------------------------------------------- picture quality follows the speed of the device
let ft = 0, fn = 0, bad = 0, good = 0; const quality = dt => { if (P.quality !== 'auto') return; ft += dt; if (++fn < 45) return; const ms = ft / fn * 1000; ft = fn = 0; if (ms > 21) { good = 0; if (++bad >= 2) { bad = 0; Stage.setScale(Stage.view.scale * (ms > 34 ? .78 : .88)); } } else if (ms < 14.5) { bad = 0; if (++good >= 6) { good = 0; if (Stage.view.scale < 1) Stage.setScale(Stage.view.scale * 1.08); } } else bad = good = 0; };
const applyQuality = () => { if (P.quality !== 'auto') Stage.setScale({ low: .55, medium: .78, high: 1 }[P.quality]); };
const test = { hold: false, skip: false };   // for the automatic checks: stop the loop, do not draw
let real = 0; function frame(dt) {
  if (test.hold) return;
  const now = performance.now(), raw = min(.1, (now - real) / 1000 || dt); real = now; Sound.tick(); if (mode === 'load' || mode === 'wait') return; if (mode === 'play') { if (Kit.modalOpen && !net) return; quality(raw); matchFrame(min(.06, max(dt, .001))); return; }
  if (mode === 'menu' || mode === 'lobby') menuFrame(dt); else if (mode === 'bench') benchFrame(dt); else endFrame(dt); Fx.update(dt); Stage.draw(false);
}

// ---------------------------------------------------------------- controls
const lock = async () => { if (touch || document.pointerLockElement) return; try { const r = $('#view').requestPointerLock({ unadjustedMovement: true }); await r; free = false; } catch { try { await $('#view').requestPointerLock(); free = false; } catch { free = true; } } };
function pause() { if (mode !== 'play' || Kit.modalOpen || slow > 0) return; if (document.pointerLockElement) document.exitPointerLock(); for (const k in K) K[k] = false; edge = 0; settings(true); }
let calm = 0;   // right after the mouse is caught or let go its first jump means nothing
const paintPads = () => { for (const [id, k] of [['t-aim', 'aim'], ['t-duck', 'duck'], ['t-fire', 'fire'], ['t-fire2', 'fire']]) $('#' + id).classList.toggle('on', !!pads[k]); };
/** keys that mean something else against the dead; true: used up */
function horde(c) {
  if (c === 'KeyB') { openShop(!shop.on); return true; } if (c === 'KeyN') { order('ready'); return true; } if (c === 'KeyE' && fallen(M, me)) return true;
  if (shop.on && /^Digit[1-6]$/.test(c)) { const i = +c[5] - 1; order(shop.page && i === 5 ? 'back' : Hud.goods(shop.page, me)[i]); return true; } return false;
}
function input() {
  const on = () => mode === 'play' && !Kit.modalOpen;
  addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (Kit.modalOpen) { Kit.closeModal(); } else if (mode === 'bench') closeBench(); else pause(); return; } if (e.target.matches?.('input')) return; if (!on()) { if (e.code === 'Enter' && !Kit.modalOpen && !e.repeat) { if (mode === 'menu') play(); else if (mode === 'end') $('#e-again')?.click(); } return; } if (/^(Space|Arrow|Tab|Key|Digit|Shift|Control|Quote|Slash)/.test(e.code) && !(e.ctrlKey && e.code !== 'ControlLeft') && !e.metaKey) e.preventDefault(); if (e.repeat) return; K[e.code] = true; if (M.horde && horde(e.code)) return; if (e.code === 'KeyR') K.load = true; if (e.code === 'Space') K.jump = true;
    if (e.code === 'KeyQ' || (e.code === 'Digit1' && me.cur === 1) || (e.code === 'Digit2' && me.cur === 0)) K.swap = true; if (e.code === 'KeyG' || e.code === 'Digit3') K.nade = 'frag'; if (e.code === 'KeyF' || e.code === 'Digit4') K.nade = 'flash'; if (e.code === 'KeyE' || e.code === 'Digit5') K.nade = 'smoke'; if (e.code === 'KeyC' && !P.holdDuck) { K.duck = !K.duck; K.KeyC = false; } if (e.code === 'Tab') { board = true; } });
  addEventListener('keyup', e => { K[e.code] = false; if (e.code === 'Tab') { board = false; Hud.board(false); } }); addEventListener('blur', () => { for (const k in K) K[k] = false; if (mode === 'play') pause(); });
  addEventListener('mousedown', e => { Sound.wake(); if (!on() || touch || e.target.closest('button')) return; if (!document.pointerLockElement && !free) { lock(); return; } if (e.button === 0) { if (!me.alive) watchI++; K.fire = K.tap = true; } if (e.button === 2) { if (P.holdAim) K.aim = true; else K.aim = !K.aim; } e.preventDefault(); });
  addEventListener('mouseup', e => { if (e.button === 0) K.fire = false; if (e.button === 2 && P.holdAim) K.aim = false; }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('wheel', e => { if (on() && abs(e.deltaY) > 3 && !me.act && !K.swap) K.swap = true; }, { passive: true });
  addEventListener('mousemove', e => { if (!on() || touch || performance.now() < calm || abs(e.movementX) > 400 || abs(e.movementY) > 400) return; if (document.pointerLockElement) { { look[0] += e.movementX * .0021; look[1] += e.movementY * .0021; } } else if (free) { look[0] += e.movementX * .0034; look[1] += e.movementY * .0034; const q = e.clientX / innerWidth; edge = q < .05 ? 1 : q > .95 ? -1 : 0; } });
  document.addEventListener('mouseleave', () => edge = 0); document.addEventListener('pointerlockerror', () => { free = true; }); document.addEventListener('pointerlockchange', () => { calm = performance.now() + 120; edge = 0; if (document.pointerLockElement) free = false; if (!document.pointerLockElement && mode === 'play' && !free) pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  // thumbs
  const T = new Map(), st = $('#stick'), nub = st.firstElementChild, move = t => { const b = st.getBoundingClientRect(); let x = (t.clientX - b.left - b.width / 2) / 50, y = (t.clientY - b.top - b.height / 2) / 50; const l = hypot(x, y); if (l > 1) { x /= l; y /= l; } stick = [x, -y]; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
  const down = e => { if (!on()) return; for (const t of e.changedTouches) { const b = t.target.closest?.('.pad'), id = t.identifier; if (b) { const k = { 't-fire': 'fire', 't-fire2': 'fire', 't-aim': 'aim', 't-jump': 'jump', 't-duck': 'duck', 't-load': 'load', 't-swap': 'swap', 't-flash': 'flash', 't-frag': 'frag', 't-smoke': 'smoke', 't-help': 'help', 't-shop': 'shop' }[b.id]; if (k === 'shop') { openShop(!shop.on); continue; } if (k === 'aim' || k === 'duck') pads[k] = !pads[k]; else if (k === 'swap') K.swap = true; else if (k === 'flash' || k === 'frag' || k === 'smoke') K.nade = k; else pads[k] = true; T.set(id, { k, x: t.clientX, y: t.clientY, look: k === 'fire' && b.id === 't-fire' || k === 'aim' }); paintPads(); } else if (t.target.closest?.('button')) continue; else if (t.clientX < innerWidth * .42 && t.clientY > innerHeight * .35) { T.set(id, { stick: true }); move(t); } else T.set(id, { look: true, x: t.clientX, y: t.clientY }); if (!me.alive) watchI++; } if (e.cancelable) e.preventDefault(); };
  const drag = e => { for (const t of e.changedTouches) { const a = T.get(t.identifier); if (!a) continue; if (a.stick) move(t); else if (a.look) { const k = .0052 * min(1.5, 700 / min(innerWidth, 900)) ; look[0] += (t.clientX - a.x) * k; look[1] += (t.clientY - a.y) * k * .85; a.x = t.clientX; a.y = t.clientY; } } if (on() && e.cancelable) e.preventDefault(); };
  const up = e => { for (const t of e.changedTouches) { const a = T.get(t.identifier); if (!a) continue; T.delete(t.identifier); if (a.stick) { stick = [0, 0]; nub.style.transform = ''; } if (a.k === 'help') pads.help = false; if (a.k === 'fire') pads.fire = [...T.values()].some(q => q.k === 'fire'); paintPads(); } }; const Hd = $('#hud'), L = $('#look'); for (const n of [L, $('#pads')]) { n.addEventListener('touchstart', down, { passive: false }); n.addEventListener('touchmove', drag, { passive: false }); n.addEventListener('touchend', up); n.addEventListener('touchcancel', up); }
  for (const [id, ic] of [['t-fire', 'crosshair'], ['t-fire2', 'crosshair'], ['t-aim', 'target'], ['t-jump', 'chevrons-up'], ['t-duck', 'chevrons-down'], ['t-load', 'rotate-cw'], ['t-swap', 'repeat-2'], ['t-flash', 'sun'], ['t-frag', 'bomb'], ['t-smoke', 'cloud'], ['t-help', 'hand-helping'], ['t-shop', 'shopping-bag']]) { const b = $('#' + id); b.innerHTML = icon(ic); b.setAttribute('aria-label', id.slice(2)); }
  $('#shop').addEventListener('click', e => { const b = e.target.closest('button'); if (b && on()) order(b.dataset.buy); });
  // turning the soldier in the menu
  let px = null, py = 0; const V = $('#view'); V.addEventListener('pointerdown', e => { Sound.wake(); Sound.tune(mode === 'menu' || mode === 'bench' || mode === 'lobby' ? 'menu' : 'off'); if (mode === 'menu' || mode === 'bench' || mode === 'lobby') { px = e.clientX; py = e.clientY; V.setPointerCapture(e.pointerId); } }); V.addEventListener('pointermove', e => { if (px == null) return; if (mode === 'bench') { B.turn += (e.clientX - px) * .011; B.tip = clamp(B.tip + (e.clientY - py) * .008, -1.1, 1.1); } else turnBy += (e.clientX - px) * .009; px = e.clientX; py = e.clientY; }); for (const n of ['pointerup', 'pointercancel']) V.addEventListener(n, () => px = null);
  addEventListener('pointerdown', () => { Sound.wake(); if (mode === 'menu' || mode === 'lobby') Sound.tune('menu'); }, { capture: true }); $('#b-go').onclick = () => { Synth.play('ui'); play(); }; $('#b-pause').onclick = pause; $('#bn-back').onclick = () => { Synth.play('ui'); closeBench(); }; $('#b-day').onclick = () => { Synth.play('ui'); Kit.modal({ title: 'Challenges today', body: `<div class="today">${dayHtml()}</div>`, buttons: [{ label: 'Close' }] }); }; $('#b-set').onclick = () => { Synth.play('ui'); settings(false); }; $('#b-sound').onclick = () => { P.sound = !P.sound; Sound.mute(!P.sound); Synth.play('ui'); drawMenu(); Kit.save(); }; $('#b-pause').innerHTML = icon('pause');
}
function settings(inGame) {
  const yes = [['1', 'On'], ['', 'Off']], seg = (id, list, now) => `<div class="seg" data-s="${id}">${list.map(([k, n]) => `<button data-k="${k}" aria-pressed="${String(k) === String(now)}">${n}</button>`).join('')}</div>`, range = (id, a, b, s) => `<input type="range" data-r="${id}" min="${a}" max="${b}" step="${s}" value="${P[id]}" aria-label="${id}">`, on = v => v ? '1' : '';
  const rows = [[touch ? 'Turning speed' : 'Mouse speed', range('sens', .2, 3, .05)], ['Speed while aiming', range('aimSens', .2, 1.6, .05)], ['Field of view', range('fov', 60, 95, 1)], ['Volume', range('vol', 0, 1, .05)], ['Music', seg('music', yes, on(P.music))], ['Picture', seg('quality', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Mid'], ['high', 'High']], P.quality)], ['Coloured edges', seg('edges', yes, on(P.edges))], touch ? ['Shoot by itself', seg('autoFire', yes, on(P.autoFire))] : ['Aim', seg('holdAim', [['1', 'Hold'], ['', 'Press']], on(P.holdAim))], ...(touch ? [] : [['Crouch', seg('holdDuck', [['1', 'Hold'], ['', 'Press']], on(P.holdDuck))]]), ['Look up and down', seg('invert', [['', 'Normal'], ['1', 'Reversed']], on(P.invert))]];
  const keys = touch ? '' : `<div class="keys"><kbd>W A S D</kbd>Walk<kbd>Shift</kbd>Sprint<kbd>C</kbd>Crouch, slide out of a sprint<kbd>Space</kbd>Jump, vault over or climb onto things from waist height<kbd>R</kbd>Reload<kbd>Q</kbd>Change gun<kbd>G</kbd>Frag grenade<kbd>F</kbd>Flash grenade<kbd>E</kbd>Smoke grenade<kbd>Tab</kbd>Scores<kbd>B</kbd>Zombies: buy things, with the number keys<kbd>N</kbd>Zombies: start the wave at once<kbd>E</kbd>Zombies: hold to help a friend up</div>`;
  const m = Kit.modal({ title: inGame ? net ? 'The match goes on' : 'Paused' : 'Settings', cls: 'wide', body: `<div class="set">${rows.map(([a, b]) => `<span>${a}</span>${b}`).join('')}</div>${keys}${inGame ? '' : '<p class="fine">Font: Archivo (OFL). Icons: Lucide (ISC). 3D: three.js and meshoptimizer (MIT).</p>'}`, buttons: inGame ? [{ label: net?.host ? 'End it for everybody' : 'Leave match', cls: 'ghost', onClick: () => { leaving = true; } }, { label: 'Continue' }] : [], onClose: () => { Kit.save(); Sound.hold(false); if (leaving) { leaving = false; Lobby.leave(); menu(); } else if (inGame && mode === 'play') { Platform.gameplayStart(); last(); lock(); } } });
  if (inGame) { if (!net) Sound.hold(true); Platform.gameplayStop(); } m.oninput = e => { const id = e.target.dataset.r; if (id) { P[id] = +e.target.value; if (id === 'vol') Sound.volume(P.vol); } }; m.onclick = e => { const b = e.target.closest('.seg button'); if (!b) return; const id = b.parentElement.dataset.s, k = b.dataset.k; P[id] = typeof P[id] === 'boolean' ? !!k : k; for (const c of b.parentElement.children) c.setAttribute('aria-pressed', c === b); Synth.play('ui'); if (id === 'quality') { if (k === 'auto') Stage.setScale(1); applyQuality(); } if (id === 'music') { Sound.songOn(P.music); Sound.tune(mode === 'menu' ? 'menu' : 'off'); } if (id === 'edges') crew.forEach((s, i) => { if (M?.people[i]) s.rim.value.copy(edgeOf(M.people[i])); }); };
}
let leaving = false; const last = () => { real = performance.now(); };

Kit.boot({
  saveKey: KEY, save: () => P && JSON.stringify(P), frame,
  async init() {
    P = Kit.loadSave(KEY, FRESH); Career.mend(P); Career.newDay(P); if (!SIZES[P.size] || SIZES[P.size].crew) P.size = '3v3'; if (!SIZES[P.crew]?.crew) P.crew = 'z3'; if (!P.wave || typeof P.wave !== 'object') P.wave = {}; if (!MAPS[P.map]) P.map = 'city'; stand(); if (!RULES[P.rules]) P.rules = 'dm'; if (!LEVELS[P.level]) P.level = 'easy'; if (touch) document.body.classList.add('touch');
    Stage.progress.on = k => { if (!$('#l-bar')) return; $('#l-bar').style.width = k * 100 + '%'; if (k >= 1) $('#l-sub').textContent = 'Building the map'; }; await Promise.all([Stage.init($('#view'), MAPS[P.map]), document.fonts.load('800 100px Archivo').catch(() => {})]); await Fx.init().then(Smoke.init); hands = new Hands();
    Sound.volume(P.vol); Sound.mute(!P.sound); Sound.songOn(P.music); applyQuality(); input(); goLabel(); $('#b-net').innerHTML = `${icon('users')}<span>With friends</span>`; $('#lo-back').innerHTML = icon('arrow-left') + 'Back';
    Lobby.setup({ get P() { return P; }, get M() { return M; }, get me() { return me; }, get net() { return net; }, mode: m => m ? mode = m : mode, show, menu, chips, dress: dressModel, pickMap, loading: () => !!moveOn, preload: k => { if (!moveOn && Stage.town.map !== MAPS[k] && mode === 'lobby') (moveOn = changeMap(k)).catch(e => console.warn(e)).then(() => { moveOn = null; }); }, build: buildNet, waitFor, begin: beginNet, events }); Stage.setGates([]); show('menu'); await dressModel(); menu(); menuFrame(.016); Stage.draw(false);
    // the rest arrives while you choose
    ready = Promise.all([Sound.fetchAll(), ...Object.keys(SOLDIERS).map(k => loadSoldier(k)), ...Object.keys(GUNS).map(k => load(`assets/guns/${k}-far.glb`)), load(`assets/arms/${P.who}.glb`), load('assets/arms/anim-gadget.glb'), load('assets/arms/anim-pistol.glb'), load('assets/guns/pistol.glb'), load(`assets/arms/anim-${P.gun}.glb`)]); ready.catch(e => console.error(e)); const code = /^#join-([a-z]{5})$/i.exec(location.hash); if (code) Lobby.open(code[1].toUpperCase()); addEventListener('hashchange', () => { const c = /^#join-([a-z]{5})$/i.exec(location.hash); if (c && (mode === 'menu' || mode === 'lobby' && Lobby.S.state === 'door')) Lobby.open(c[1].toUpperCase()); });
    if (/^(localhost|127\.)/.test(location.hostname)) window.GAME = { test, Crowd, shop, order, openShop, Lobby, get net() { return net; }, Career, openBench, pickGun, drawBench, drawMenu, B, did, trainGun, get run() { return run; }, play, menu, finish, Stage, Fx, Sound, Hud, get M() { return M; }, get me() { return me; }, get P() { return P; }, get mode() { return mode; }, get crew() { return crew; }, get hands() { return hands; }, get model() { return model; }, K, get keys() { return K; }, SPOT, still, frame, events, matchFrame, benchFrame, makeWorld, dressModel, THREE, scene, camera, set look(x) { look = x; } };
  },
});
