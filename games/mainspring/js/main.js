/* Puts the game together: input, buying, the panel, messages and the main loop. */
import { AWARDS, CALIBRES, FITS, PARTS, PIECES, PERKS, UPGRADES, WATCHES } from './data.js';
import { icon } from './icons.js';
import * as G from './sim.js';
import * as Snd from './sound.js';
import * as Stage from './stage.js';

const { $, $$, el, toast, modal } = Kit, KEY = 'mainspring-v1', num = v => Fmt.num(v, v < 100 ? 1 : 0); const S = {}; let R, pics = [], tab = 'parts', cab = 'watches', cal = -1, uiT = 0, slowT = 0, busy = false, seen = -1, awayGain = null;
const set = (n, v) => { if (n && n.textContent !== v) n.textContent = v; }, html = (n, v) => { if (n && n._h !== v) { n._h = v; n.innerHTML = v; } }, mark = (n, c, v) => n && n.classList.toggle(c, !!v), able = (n, v) => { if (n && n.disabled === v) n.disabled = !v; };
const own = n => Object.keys(n).length, awards = () => AWARDS.filter(a => Platform.ads || !a.ad || S.awards[a.id]);

// ---- floating numbers ----
const pops = []; let popI = 0;
function pop(text, x, y, big) { const p = pops[popI++ % pops.length]; p.textContent = text; p.className = big ? 'big' : ''; const dx = (Math.random() - 0.5) * 40; p.animate([{ opacity: 0, transform: `translate(${x + dx * 0.3}px, ${y - 24}px) translate(-50%, -50%)` }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.6 }, { opacity: 0, transform: `translate(${x + dx}px, ${y - 92}px) translate(-50%, -50%)` }], { duration: big ? 1500 : 900, easing: 'ease-out' }); }

// ---- playing ----
function wind(x, y) { if (busy || seen >= 0) return; const r = G.wind(S, R); Stage.wound(); Snd.play(r.lucky ? 'lucky' : 'wind'); pop('+' + num(r.v), x, y, r.lucky); if (!hintDone && S.stats.taps > 4) hint(); }
function gem() { const p = Stage.jewelPos(), r = G.catchJewel(S, R); Stage.takeJewel(); Snd.play('jewel'); if (r.kind === 'ticks') pop('+' + num(r.v), ...p, true); else pop(r.kind === 'rush' ? `Everything ×${r.v}` : `Winding ×${r.v}`, ...p, true); R = G.rates(S); }
/** How many one press on a part buys. The first one is always bought alone, because it puts a new part into the watch. */
const amount = i => !S.parts[i] ? 1 : S.buy === 0 ? Math.max(1, G.canBuy(S, i)) : S.buy === -1 ? (G.nextStep(S.parts[i]) || S.parts[i] + 50) - S.parts[i] : S.buy;
function buy(i, k = amount(i)) { const was = S.parts[i], got = G.buyPart(S, i, k); if (!got) { Snd.play('no'); return false; } Snd.play('buy'); const st = G.steps(S.parts[i]) - G.steps(was), a = G.fitted(was), b = G.fitted(S.parts[i]); const first = i === 4 && !was && !S.stats.finished && !S.saw.heart; if (first) { S.saw.heart = 1; tip = null; Stage.heartbeat(); }
  for (let p = a; p < b; p++) news.push({ part: i, piece: p, long: first, text: first ? 'Your watch has a heartbeat' : !p ? PARTS[i].gift || `${PARTS[i].many} tick for you now` : `${PARTS[i].many} tick twice as fast` }); if (first) { news.splice(0, news.length - 1); tagT = 1; tagOn = null; } else if (b > a) tagT = Math.min(tagT, 0.4); after(); if (st > 0) Snd.play('upgrade'); if (st > 0 && a === b) toast(pic(i), `${S.parts[i]} ${PARTS[i].many}`, `They tick ${2 ** st} times as fast now`); return true; }
const piece = n => PARTS[n.i === undefined ? n.part : n.i].pieces[n.piece];
const pic = i => `<img src="${pics[i]}" alt="">`;
function after() { R = G.rates(S); Stage.sync(S); draw(); }

// ---- the name tag on the watch: what was just fitted, or what comes next ----
const news = []; let tagT = 0, tagOn = null, goal = null;
function goalNow() { const far = farOf(); goal = G.nextPiece(S, far < 0 ? PARTS.length : far + 1); }
const farOf = () => S.parts.findIndex((n, i) => i && !n && S.run < PARTS[i].cost * 0.35), needText = g => `${g.need === 1 && S.parts[g.i] === 0 ? 'Buy your first' : `Buy ${g.need} more`} ${g.need === 1 ? PARTS[g.i].name : PARTS[g.i].many}`;
function tagFrame(dt) {
  const n = $('#tag'); tagT -= dt; if (tagT <= 0) { const w = news.shift(); if (w) { tagOn = w; tagT = w.long ? 4.5 : news.length ? 1.3 : 3; n.classList.remove('new'); void n.offsetWidth; } else tagOn = null; }
  const g = tagOn || goal, hide = busy || seen >= 0 || !hintDone || !g || Kit.modalOpen || (!tagOn && ((tip && tip.gone) || (news[0] && news[0].long))); mark(n, 'hidden', hide); if (hide) return; mark(n, 'new', tagOn); html(n.firstChild, tagOn ? `<small>Fitted</small><b>${piece(tagOn)}</b><span>${tagOn.text}</span>` : `<small>Next piece</small><b>${piece(g)}</b><span>${needText(g).replace('Buy ', '').replace('your first', 'First')}</span>`);
  const p = Stage.pinPos(tagOn ? tagOn.part : g.i, g.piece); if (!p) return; const q = $('#stage').getBoundingClientRect(), w = n.firstChild.offsetWidth, h = n.firstChild.offsetHeight, x = p[0] - q.left, y = p[1] - q.top, low = $('#count').offsetHeight + $('#count').offsetTop + 6, right = x > q.width * 0.5; let bx = right ? x - w - 34 : x + 34, by = y - h - 30; if (by < low) by = Math.min(y + 26, q.height - h - 8); bx = Math.max(10, Math.min(q.width - w - 10, bx)); by = Math.max(low, Math.min(q.height - h - 8, by));
  n.firstChild.style.transform = `translate(${bx}px, ${by}px)`; const ex = right ? Math.min(bx + w, Math.max(bx, x)) : Math.max(bx, Math.min(bx + w, x)), ey = by + h < y ? by + h : by > y ? by : by + h / 2; $('#tag line').setAttribute('x1', ex); $('#tag line').setAttribute('y1', ey); $('#tag line').setAttribute('x2', x); $('#tag line').setAttribute('y2', y); $('#tag circle').setAttribute('cx', x); $('#tag circle').setAttribute('cy', y);
}
/** All sixty pieces with the count that brings each one. */
function buildList() {
  const m = modal({ title: 'Build list', cls: 'wide', body: `<p>Each part puts <b>five pieces</b> into the watch: when you own <b>1, 10, 25, 50 and 100</b> of it. From the second piece on, that part also ticks twice as fast.</p><div class="blist">${PARTS.map((p, i) => { const n = S.parts[i], f = G.fitted(n); return `<section><h3>${p.name}<span>${n ? `You own ${n}` : `From ${Fmt.num(G.priceOf(S, i))}`}</span></h3><div>${p.pieces.map((t, k) => `<figure class="${k < f ? 'on' : k === f ? 'nx' : ''}"><i data-k="${i}/${k}"></i><b>${k < f ? icon('check') : FITS[k]}</b><figcaption>${t}</figcaption></figure>`).join('')}</div></section>`; }).join('')}</div>`, buttons: [{ label: 'Back to the bench' }] });
  const l = $$('.blist i', m); (function some() { if (!l.length || !document.contains(l[0])) return; for (const e of l.splice(0, 5)) { const [a, b] = e.dataset.k.split('/'); e.style.backgroundImage = `url(${Stage.piecePicture(+a, +b)})`; } Stage.redraw(); requestAnimationFrame(some); })();
}

// ---- first steps ----
let hintDone = false;
function hint() { const h = $('#hint'), n = S.parts.reduce((a, b) => a + b, 0); hintDone = n > 0 || S.stats.finished > 0; mark(h, 'hidden', hintDone); if (hintDone) return; set(h, S.ticks >= G.priceOf(S, 0) ? 'Now buy your first pinion' : matchMedia('(pointer: coarse)').matches ? 'Tap the watch to wind it' : 'Click the watch to wind it'); }

// ---- three short tips during the very first watch, each when it is useful ----
const touch = matchMedia('(pointer: coarse)').matches; let tip = null, tipT = 0, tipGap = 6;
const TIPS = [
  { id: 'jewel', sec: 14, now: () => Stage.jewelOut(), done: () => S.stats.jewels > 0, gone: () => !Stage.jewelOut(), text: touch ? 'Tap the jewel to catch it' : 'Click the jewel to catch it' },
  { id: 'wind', sec: 14, now: n => n > 1 && n < 14 && S.power < 45, done: () => S.power > 85, text: 'Keep winding to speed it up' },
  { id: 'look', sec: 11, now: n => n > 4 && n < 20, done: () => S.saw.look, text: `Drag to look around, ${touch ? 'pinch' : 'scroll'} to zoom` },
];
function tips(dt) {
  const h = $('#hint'); if (!hintDone || S.stats.finished) { if (tip) { tip = null; mark(h, 'hidden', true); mark($('#power'), 'call', false); } return; } const n = G.pieces(S), off = busy || seen >= 0 || Kit.modalOpen;
  for (const q of TIPS) if (!S.saw[q.id] && q.done()) S.saw[q.id] = 1;
  if (tip) { tipT -= dt; if (S.saw[tip.id] || tipT <= 0 || (tip.gone && tip.gone())) { if (!tip.gone) S.saw[tip.id] = 1; tip = null; tipGap = 7; } }
  else if ((tipGap -= dt) <= 0 || Stage.jewelOut()) { const q = TIPS.find(q => !S.saw[q.id] && q.now(n)); if (q && !off && (q.gone || !tagOn)) { tip = q; tipT = q.sec; set(h, q.text); } }
  mark(h, 'hidden', !tip || off); const p = tip && tip.gone && Stage.jewelPos(); mark(h, 'by', p);
  if (p) { const q = $('#stage').getBoundingClientRect(), w = h.offsetWidth / 2 + 10, y = p[1] - q.top; h.style.transform = `translate(${Math.max(w, Math.min(q.width - w, p[0] - q.left))}px, ${y > q.height * 0.55 ? y - 48 : y + 48}px) translate(-50%, -50%)`; } else h.style.transform = '';
  mark($('#power'), 'call', tip && tip.id === 'wind' && !off);
}

// ---- what all this becomes: the watch that is being built ----
function dream() {
  const b = $('#dream'), g = G.hallmarks(S), worth = g && (!S.stats.finished || g >= Math.max(8, S.marksAll * 0.4)), on = G.pieces(S) > 2 && (!g || worth); mark(b, 'hidden', !on); if (!on) return;
  const w = G.nextWatch(S); if (!b._) { b.innerHTML = '<img alt=""><span><small></small><b></b><i><s></s></i></span>'; b._ = { img: $('img', b), s: $('small', b), n: $('b', b), bar: $('s', b) }; b.onclick = () => { Snd.play('ui'); open('workshop'); b.blur(); }; }
  if (b._id !== w.id) { b._id = w.id; b._.img.src = Stage.watchPicture(w.id); Stage.redraw(); } mark(b, 'done', worth); set(b._.s, worth ? 'Ready to finish' : 'You are building the'); set(b._.n, w.name); b._.bar.style.width = G.way(S) * 100 + '%';
}

// ---- panel ----
const TABS = [['parts', 'Parts', 'cog'], ['upgrades', 'Upgrades', 'chevrons-up'], ['orders', 'Orders', 'clipboard-list'], ['workshop', 'Workshop', 'hammer'], ['cabinet', 'Cabinet', 'watch']], page = {}, badge = {};
function buildPanel() {
  TABS.forEach(([id, name, ic]) => { const b = el('button', '', `${icon(ic)}<span>${name}</span><i></i>`); b.onclick = () => { Snd.play('ui'); open(id); }; $('#tabs').append(b); badge[id] = b.lastChild; const p = el('div', 'page'); p.id = 'p-' + id; $('#pages').append(p); page[id] = { p, b }; });
  const go = el('div', '', `<div class="gtop"><span>Next piece</span><button class="blink">${icon('layout-grid')}<em></em>${icon('chevron-right')}</button></div><div class="gmid"><button class="gpic" aria-label="Show me where it goes"><img alt="">${icon('scan-search')}</button><div><h2></h2><p></p></div><button class="buy"><small></small><b></b></button></div><div class="bar"><i></i></div><p class="gsub"></p>`); go.id = 'goal'; page.parts.p.append(go);
  go._ = { all: $('em', go), pic: $('.gpic img', go), h: $('h2', go), p: $('.gmid p', go), b: $('.buy', go), s: $('.buy small', go), c: $('.buy b', go), bar: $('.bar i', go), sub: $('.gsub', go) }; hold(go._.b, () => { goalNow(); if (goal) buy(goal.i, goal.need); return false; }); $('.blink', go).onclick = () => { Snd.play('ui'); buildList(); }; $('.gpic', go).onclick = () => { if (goal) { Snd.play('ui'); Stage.visit(goal.i, goal.piece); } };
  const seg = el('div', 'seg'); [[1, '×1'], [10, '×10'], [100, '×100'], [-1, 'Next ×2'], [0, 'Max']].forEach(([n, t]) => { const b = el('button', '', t); b.dataset.n = n; b.onclick = () => { S.buy = n; Snd.play('ui'); draw(); }; seg.append(b); }); page.parts.p.append(seg);
  PARTS.forEach((p, i) => { const r = el('div', 'row', `<img src="${pics[i]}" alt=""><div><h3>${p.name}<span></span></h3><p class="d"></p><div class="five">${FITS.map(() => '<i><s></s></i>').join('')}</div><p class="nx"></p></div><button class="buy"><small></small><b></b></button>`); r._ = { n: r.querySelector('h3 span'), d: r.querySelector('.d'), five: [...r.querySelectorAll('.five s')], nx: r.querySelector('.nx'), b: r.querySelector('.buy'), s: r.querySelector('.buy small'), c: r.querySelector('.buy b') }; hold(r._.b, () => buy(i)); page.parts.p.append(r); rows.push(r); });
  page.upgrades.p.append(el('button', 'main plain hidden', 'Buy everything I can afford'), el('div', 'list'), el('h2', 'head', 'Coming up'), el('div', 'soon')); page.upgrades.p.children[0].style.marginBottom = '8px'; page.upgrades.p.children[0].onclick = () => { let n = 0; for (;;) { const u = openUps().find(q => q.cost <= S.ticks); if (!u || !G.buyUpgrade(S, u.id)) break; n++; } if (n) { Snd.play('upgrade'); after(); } };
  page.orders.p.innerHTML = '<h2 class="head">Customer orders</h2><p class="note">Small jobs that pay right away. A new one comes in about a minute after you finish one.</p><div class="list"></div>';
  $('#order').onclick = () => { const i = S.orders.findIndex(o => G.orderAt(S, o) >= o.n); if (i >= 0) pay(i, $('#order')); else open('orders'); };
}
const rows = [];
/** Buys once on press, then again and again while held. */
function hold(b, f) { let t = 0; const stop = () => { clearTimeout(t); t = 0; }; b.addEventListener('pointerdown', e => { if (e.button) return; stop(); if (e.pointerType === 'touch') { t = setTimeout(function go() { if (f()) t = setTimeout(go, 90); }, 420); b._held = 0; return; } f(); b._skip = true; let d = 380; t = setTimeout(function go() { if (f()) { d = Math.max(50, d * 0.6); t = setTimeout(go, d); } }, d); }); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, stop); b.addEventListener('click', () => { if (b._skip) { b._skip = false; return; } f(); }); }
function open(id) { tab = id; TABS.forEach(([k]) => { mark(page[k].p, 'on', k === id); mark(page[k].b, 'on', k === id); }); $('#pages').scrollTop = 0; draw(); }
const openUps = () => UPGRADES.filter(u => G.upgradeOpen(S, u)).sort((a, b) => a.cost - b.cost);
const UPIC = { w: 'hand', a: 'gauge', r: 'zap', j: 'gem' };
let shownUps = '';
function draw() {
  R = G.rates(S); set($('#ticks'), Fmt.num(S.ticks)); set($('#cps'), R.cps ? `${num(R.cps)} per second` : '');
  const ups = openUps(), can = ups.filter(u => u.cost <= S.ticks).length, done = S.orders.filter(o => G.orderAt(S, o) >= o.n).length, g = G.hallmarks(S), perks = PERKS.filter(p => (S.perks[p.id] || 0) < p.max && G.perkCost(S, p) <= S.marks).length; set(badge.upgrades, can ? String(can) : ''); set(badge.orders, done ? String(done) : ''); set(badge.workshop, perks ? String(perks) : g && g >= Math.max(8, S.marksAll * 0.4) ? '!' : '');
  const c = G.calibre(S), nx = CALIBRES[c + 1]; set($('#cal-name'), `${CALIBRES[c].name} calibre`); $('#cal-bar').style.width = nx ? Math.min(100, Math.log(1 + S.run / (CALIBRES[c].at || 1)) / Math.log(1 + nx.at / (CALIBRES[c].at || 1)) * 100) + '%' : '100%'; set($('#cal-next'), nx ? `${nx.name} at ${Fmt.num(nx.at)}` : 'The finest there is');
  set($('#pw-n'), Math.round(S.power) + '%'); html($('#pw-s'), `+${Math.round((R.speed - 1) * 100)}%<br>speed`); $('#pw').style.strokeDasharray = `${Math.max(0.01, S.power)} 100`;
  chips(); dream(); orderCard();
  mark($('#stage'), 'near', Stage.near()); goalNow(); Stage.setNext(busy || seen >= 0 || !hintDone || news.length || (tagOn && tagT > 0.5) ? null : goal);
  if (tab === 'parts') {
    goalCard(); $$('.seg button', page.parts.p).forEach(b => mark(b, 'on', +b.dataset.n === S.buy)); const far = farOf();
    rows.forEach((r, i) => {
      const n = S.parts[i], q = r._, gone = far >= 0 && i > far && !n; mark(r, 'hidden', gone); mark(r, 'far', !n && far === i); if (gone) return;
      const k = amount(i), cost = G.priceOf(S, i, k), f = G.fitted(n), at = G.nextFit(n), nxt = G.nextStep(n); set(q.n, n ? String(n) : '');
      html(q.d, n ? `${num(R.each[i] * n * R.speed * R.burst)} per second` : PARTS[i].gift ? `<span class="gift">${PARTS[i].gift}</span>` : PARTS[i].desc);
      q.five.forEach((s, j) => { const lo = j ? FITS[j - 1] : 0, w = j < f ? 100 : j > f ? 0 : (n - lo) / (FITS[j] - lo) * 100; if (s._w !== w) { s._w = w; s.style.width = w + '%'; } });
      html(q.nx, !n ? `Buy 1 to fit the <b>${PARTS[i].pieces[0].toLowerCase()}</b>` : at ? `<b>${PARTS[i].pieces[f]}</b> at ${at}, ×2` : `All five fitted${nxt ? `, ×2 at ${nxt}` : ''}`);
      set(q.s, k > 1 ? `Buy ${k}` : 'Buy'); set(q.c, Fmt.num(Math.ceil(cost))); able(q.b, S.ticks >= cost); mark(q.b, 'first', i === 0 && !S.parts[0] && S.ticks >= cost);
    });
  }
  if (tab === 'upgrades') { const key = ups.map(u => u.id).join(); mark(page.upgrades.p.children[0], 'hidden', can < 2); if (key !== shownUps) { shownUps = key; const box = $('.list', page.upgrades.p), soon = $('.soon', page.upgrades.p), row = u => { const r = el('div', 'row up', `<div class="lead">${u.kind === 'part' ? pic(u.part) : icon(UPIC[u.kind])}</div><div><h3>${u.name}</h3><p>${u.text}</p></div>`); return r; }; box.replaceChildren(...(ups.length ? ups.map(u => { const r = row(u), b = el('button', 'buy', Fmt.num(u.cost)); b.onclick = () => { if (G.buyUpgrade(S, u.id)) { Snd.play('upgrade'); after(); } else Snd.play('no'); }; b._cost = u.cost; r.append(b); return r; }) : [el('p', 'note', 'Nothing new right now. More parts bring more upgrades.')])); const later = UPGRADES.filter(u => !S.upg[u.id] && !G.upgradeOpen(S, u) && (u.kind !== 'part' || S.parts[u.part] || u.part === 0) && (!u.need || S.upg[u.need])).filter((u, i, l) => u.kind !== 'part' || l.findIndex(q => q.part === u.part) === i).sort((a, b) => a.cost - b.cost).slice(0, 5); soon.replaceChildren(...later.map(u => { const r = row(u); r.classList.add('far'); r.append(el('p', '', u.kind === 'part' ? `Own ${u.own}` : `At ${Fmt.num(u.cost * 0.25)}`)); return r; })); } $$('.buy', page.upgrades.p).forEach(b => able(b, S.ticks >= b._cost)); }
  if (tab === 'orders') { const box = $('.list', page.orders.p), key = S.orders.map(o => G.orderText(o)).join('|') + (S.orders.length < 3); if (box._k !== key) { box._k = key; box.replaceChildren(...S.orders.map((o, i) => { const r = el('div', 'row', `${o.k === 'own' ? pic(o.i) : `<div class="lead">${icon({ wind: 'hand', jewel: 'gem', upg: 'chevrons-up', full: 'gauge' }[o.k])}</div>`}<div><h3>${G.orderText(o)}</h3><p></p><div class="bar"><i></i></div></div><button class="buy"><small>Pays</small><b></b></button>`); r.querySelector('.buy').onclick = e => pay(i, e.currentTarget); return r; }), ...(S.orders.length < 3 ? [el('p', 'note', 'Waiting for the next customer.')] : [])); } S.orders.forEach((o, i) => { const r = box.children[i], a = G.orderAt(S, o); set(r.querySelector('p'), `${a} of ${o.n}`); r.querySelector('.bar i').style.width = a / o.n * 100 + '%'; set(r.querySelector('.buy b'), Fmt.num(G.orderPay(S, R))); able(r.querySelector('.buy'), a >= o.n); }); }
  if (tab === 'workshop') workshop(g); if (tab === 'cabinet') cabinet();
}
function goalCard() {
  const q = page.parts.p.firstChild._, g = goal, n = G.pieces(S); set(q.all, `${n} of ${PIECES} fitted`); mark($('#goal'), 'full', !g); if (!g) { set(q.sub, 'Every piece is in. This watch is complete.'); return; }
  const key = g.i + '/' + g.piece; if (q.pic._k !== key) { q.pic._k = key; q.pic.src = Stage.piecePicture(g.i, g.piece); Stage.redraw(); } const ok = S.ticks >= g.cost; mark(q.b, 'ready', ok); set(q.h, piece(g)); set(q.p, needText(g)); set(q.s, ok ? 'Fit it' : 'Needs'); set(q.c, Fmt.num(Math.ceil(g.cost))); able(q.b, ok);
  q.bar.style.width = Math.min(1, S.ticks / g.cost) * 100 + '%'; const wait = (g.cost - S.ticks) / (R.cps || 1e-9); set(q.sub, ok ? 'Ready to fit' : wait < 86400 * 3 ? `Ready in about ${Fmt.time(Math.max(1, wait))}${wait > 15 && R.tap * 2 > R.cps ? ', sooner if you wind' : ''}` : 'Wind the watch to earn ticks');
}
function pay(i, from) { const v = G.payOrder(S, i, R); if (!v) return; const b = from.getBoundingClientRect(); Snd.play('order'); pop('+' + num(v), b.left + b.width / 2, b.top, true); draw(); }
function chips() { const l = []; if (S.boost > 0) l.push(['timer', 'Overtime ×2', S.boost]); if (S.rush > 0) l.push(['gem', `Everything ×${S.rushX}`, S.rush]); if (S.hot > 0) l.push(['hand', 'Winding ×5', S.hot]); const box = $('#chips'), k = l.map(q => q[1]).join(); if (box._k !== k) { box._k = k; box.innerHTML = l.map(q => `<div class="chip">${icon(q[0])}${q[1]}<b></b></div>`).join(''); } l.forEach((q, i) => set(box.children[i].lastChild, Fmt.clock(q[2]))); html($('#boost'), `${icon('clapperboard')}<span>${S.boost > 0 ? 'Add 10 minutes' : 'Overtime ×2'}<small>${S.boost > 1190 ? 'Fully booked' : 'Watch an ad, 10 min'}</small></span>`); }
function orderCard() { const b = $('#order'), o = S.orders.map(q => [G.orderAt(S, q) / q.n, q]).sort((x, y) => y[0] - x[0])[0]; mark(b, 'hidden', !o || S.run < 40); if (!o) return; const ok = o[0] >= 1; mark(b, 'done', ok); html(b, `${icon(ok ? 'check' : 'clipboard-list')}<span>${G.orderText(o[1])}<small>${ok ? `Collect ${Fmt.num(G.orderPay(S, R))}` : `${G.orderAt(S, o[1])} of ${o[1].n}`}</small></span>`); }

function workshop(g) {
  const p = page.workshop.p, w = G.nextWatch(S), isNew = !S.watches[w.id]; if (!p._b) { p._b = 1; p.innerHTML = '<div class="next"><img alt=""><div><h2></h2><p></p><strong></strong></div></div><button class="main"></button><p class="note" style="margin-top:8px"></p><h2 class="head"></h2><p class="note"></p><div class="list"></div>'; p.querySelector('.main').onclick = askFinish; PERKS.forEach(k => { const r = el('div', 'row', `<div class="lead">${icon(k.icon)}</div><div><h3>${k.name}<span></span></h3><p>${k.text}</p><p class="gift"></p></div><button class="buy"></button>`); r.querySelector('.buy').onclick = () => { if (G.buyPerk(S, k.id)) { Snd.play('upgrade'); after(); } }; p.querySelector('.list').append(r); }); }
  const img = p.querySelector('.next img'); if (img._id !== w.id) { img._id = w.id; img.src = Stage.watchPicture(w.id); } mark(p.querySelector('.next'), 'no', !g); set(p.querySelector('.next h2'), w.name); const mk = 0.03 + (S.perks.mark || 0) * 0.01; set(p.querySelector('.next p'), isNew ? 'New for your cabinet: +4% speed forever' : `You have ${S.watches[w.id]} of these. Reach the next calibre for a new one.`); set(p.querySelector('.next strong'), g ? `+${Fmt.num(g)} Hallmarks` : `Ready at ${Fmt.num(1e10)} ticks`);
  const b = p.querySelector('.main'); html(b, g ? `${icon('stamp')}Finish this watch` : `${Fmt.pct(G.way(S))} of the way`); able(b, g > 0); const n = p.querySelectorAll('.note'); set(n[0], g ? `Next Hallmark at ${Fmt.num(G.hallmarkAt(g + 1))} ticks. You start again with an empty plate, much faster than before.` : 'A finished watch goes into your cabinet and earns Hallmarks, which make every later watch faster.');
  html(p.querySelector('.head'), `${Fmt.num(S.marks)} Hallmarks to spend`); set(n[1], `You earned ${Fmt.num(S.marksAll)} in total. Each one adds ${Math.round(mk * 100)}% speed, even after you spend it: +${Fmt.num(S.marksAll * mk * 100)}%.`);
  PERKS.forEach((k, i) => { const r = p.querySelector('.list').children[i], l = S.perks[k.id] || 0, c = G.perkCost(S, k), max = l >= k.max; set(r.querySelector('h3 span'), l ? String(l) : ''); set(r.querySelector('.gift'), k.now(l)); html(r.querySelector('.buy'), max ? 'Complete' : `${icon('stamp')} ${Fmt.num(c)}`); able(r.querySelector('.buy'), !max && S.marks >= c); });
}
function cabinet() {
  const p = page.cabinet.p, key = cab + own(S.watches) + '/' + own(S.awards) + Object.values(S.watches).join(''); if (p._k === key) return; p._k = key; p.replaceChildren(); const seg = el('div', 'seg'); [['watches', `Watches ${own(S.watches)}/${WATCHES.length}`], ['awards', `Awards ${own(S.awards)}/${awards().length}`]].forEach(([k, t]) => { const b = el('button', cab === k ? 'on' : '', t); b.onclick = () => { cab = k; Snd.play('ui'); draw(); }; seg.append(b); }); p.append(seg);
  if (cab === 'watches') { p.append(el('p', 'note', `Every different watch adds 4% speed, a full shelf 20% more. Yours add <b>${Math.round(G.watchBonus(S) * 100)}%</b>. Your calibre picks the shelf. Once it is full, you get missing watches from lower shelves.`)); CALIBRES.forEach((c, i) => { p.append(el('h2', 'head', `${c.name}<small>${WATCHES.filter(w => w.cal === i && S.watches[w.id]).length} of 4</small>`)); const s = el('div', 'shelf'); WATCHES.filter(w => w.cal === i).forEach(w => { const n = S.watches[w.id]; const b = el(n ? 'button' : 'div', '', n ? `<img src="${Stage.watchPicture(w.id)}" alt="">${icon('rotate-3d')}${w.name}${n > 1 ? ` <small>×${n}</small>` : ''}` : `<span class="pad">${icon('lock')}</span><small>${w.name}</small>`); if (n) { b.setAttribute('aria-label', `Look at the ${w.name}`); b.onclick = () => view(w.id); } s.append(b); }); p.append(s); }); }
  else { p.append(el('p', 'note', 'Every award adds 1% speed, forever.')); awards().sort((a, b) => (S.awards[b.id] || 0) - (S.awards[a.id] || 0)).forEach(a => p.append(el('div', 'aw' + (S.awards[a.id] ? ' on' : ''), `${icon(S.awards[a.id] ? 'award' : 'lock')}<div>${a.name}<small>${a.v ? `Earn ${Fmt.num(a.v)} ticks in total` : a.text}</small></div>`))); }
}

// ---- a watch from the cabinet, up close ----
const mine = () => WATCHES.filter(w => S.watches[w.id]).map(w => w.id);
function view(id) {
  if (busy) return; const w = WATCHES[id], q = G.inside(S, id), c = CALIBRES[w.cal], v = $('#viewer'), all = mine(); seen = id; $('#app').classList.add('finish'); mark(v, 'hidden', false); Snd.play('turn'); mark($('#stage'), 'light', !c.dark); document.documentElement.style.setProperty('--acc', c.acc); $('#kit-toasts') && $('#kit-toasts').replaceChildren();
  Stage.openWatch(id, w.cal, q.parts, [w.name, `${c.name} calibre`, '17 rubies', q.n ? `No. ${q.n}` : 'Made by hand', `${q.pieces} pieces`, 'Mainspring'].map(t => t.toUpperCase()));
  set($('h2', v), w.name); html($('p', v), `${c.name} calibre${q.n ? `, watch no. ${q.n}` : ''}. ${q.old ? 'You finished it before the game wrote down the pieces, so this movement is a typical one.' : q.pieces === PIECES ? 'All 60 pieces are inside.' : `${q.pieces} of ${PIECES} pieces inside, just as you built it.`}`); for (const b of $$('.arrow', v)) mark(b, 'hidden', all.length < 2);
}
function leave() { if (seen < 0) return; seen = -1; $('#app').classList.remove('finish'); mark($('#viewer'), 'hidden', true); cal = -1; Stage.closeWatch(S, G.calibre(S)); calibre(true); Snd.play('ui'); draw(); }
const step = d => { const l = mine(); view(l[(l.indexOf(seen) + d + l.length) % l.length]); };
function buildViewer() {
  const v = el('div', 'hidden', `<button class="arrow prev" aria-label="Previous watch">${icon('chevron-left')}</button><button class="arrow next2" aria-label="Next watch">${icon('chevron-right')}</button><button class="shut" aria-label="Back to the bench">${icon('x')}</button><div class="card"><div><h2></h2><p></p></div><button class="main"></button></div>`); v.id = 'viewer'; $('#stage').append(v);
  $('.main', v).onclick = () => { Stage.turnOver(); Snd.play('flip'); }; $('.shut', v).onclick = leave; $('.prev', v).onclick = () => step(-1); $('.next2', v).onclick = () => step(1); $('.card', v).onpointerdown = e => e.stopPropagation();
  addEventListener('keydown', e => { if (seen < 0 || Kit.modalOpen) return; if (e.code === 'Escape') leave(); else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') mine().length > 1 && step(e.code === 'ArrowLeft' ? -1 : 1); else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { Stage.turnOver(); Snd.play('flip'); } } else return; if (document.activeElement) document.activeElement.blur(); });
}

// ---- finishing a watch ----
function askFinish() { const g = G.hallmarks(S), w = G.nextWatch(S); if (!g) return; modal({ title: `Finish the ${w.name}?`, body: `<p>You get <b>${Fmt.num(g)} Hallmarks</b> and the watch goes into your cabinet.</p><p>Ticks, parts and upgrades start again from zero. Hallmarks, workshop, watches and awards stay.</p>`, buttons: [{ label: 'Not yet', cls: 'ghost' }, { label: 'Finish it', onClick: () => { doFinish(); } }] }); }
function doFinish() {
  if (busy) return; busy = true; const f = G.finish(S); Kit.save(); $('#app').classList.add('finish'); Snd.play('turn'); Stage.takeJewel(); $('#kit-toasts') && $('#kit-toasts').replaceChildren();
  Stage.finishShow(f.w.id, () => { Snd.play('done'); Platform.happytime(); const extra = Math.max(1, Math.ceil(f.g * 0.5)), d = el('div', '', `<h2>${f.w.name}</h2><p>${CALIBRES[f.w.cal].name} calibre${f.isNew ? ', new in your cabinet' : ''}. You earned <b>${Fmt.num(f.g)} Hallmarks</b>.</p><div class="${Platform.ads ? 'two' : 'one'}"><button class="main">Start the next one</button></div>`); d.id = 'done'; d.onpointerdown = e => e.stopPropagation(); const go = d.querySelector('button'), ad = el('button', 'main plain', `${icon('clapperboard')}+${Fmt.num(extra)} for an ad`); if (Platform.ads) go.before(ad);
    ad.onclick = async () => { ad.disabled = true; if (await Platform.rewarded()) { S.marks += extra; S.marksAll += extra; Snd.play('order'); d.querySelector('p b').textContent = `${Fmt.num(f.g + extra)} Hallmarks`; ad.textContent = 'Added'; Kit.save(); } else { ad.disabled = false; toast(icon('clapperboard'), 'No ad right now', 'Please try again later'); } };
    go.onclick = async () => { d.remove(); await Platform.midgame(); Stage.sync(S, true); Stage.finishEnd(); busy = false; $('#app').classList.remove('finish'); cal = -1; shownUps = ''; news.length = 0; tagT = 0; open(S.marks ? 'workshop' : 'parts'); draw(); }; $('#stage').append(d); });
}

// ---- settings ----
function settings() {
  const m = modal({ title: 'Settings', cls: 'wide', body: `<div class="opts"><label>Sounds<input type="checkbox" data-k="sound"></label><label>Music<input type="checkbox" data-k="music"></label><label>Calmer camera<input type="checkbox" data-k="calm"></label><label>Scientific numbers<input type="checkbox" data-k="sci"></label><div class="stats"><span>Ticks earned in total</span><b>${Fmt.num(S.all)}</b><span>Best speed</span><b>${Fmt.num(S.stats.best)} per second</b><span>Times wound by hand</span><b>${S.stats.taps.toLocaleString('en')}</b><span>Stray jewels caught</span><b>${S.stats.jewels}</b><span>Orders completed</span><b>${S.stats.orders}</b><span>Time at the bench</span><b>${Fmt.time(S.stats.time)}</b></div><div class="trio"><button class="main plain" id="s-ex">Copy save</button><button class="main plain" id="s-im">Load save</button><button class="main plain" id="s-re">Start over</button></div><textarea class="hidden" aria-label="Save code"></textarea><p class="fine">Drag to look around, scroll or pinch to zoom, Space to wind. Icons: Lucide (ISC). Font: Jost (OFL). 3D: three.js (MIT).</p></div>` });
  $$('input', m).forEach(i => { i.checked = !!S[i.dataset.k]; i.onchange = () => { S[i.dataset.k] = i.checked; prefs(); Snd.play('ui'); draw(); }; }); const ta = $('textarea', m);
  $('#s-ex', m).onclick = () => { ta.classList.remove('hidden'); ta.value = btoa(unescape(encodeURIComponent(JSON.stringify(S)))); ta.select(); navigator.clipboard && navigator.clipboard.writeText(ta.value).then(() => toast(icon('check'), 'Copied', 'Keep the code somewhere safe'), () => {}); };
  $('#s-im', m).onclick = () => { if (ta.classList.contains('hidden') || !ta.value.trim()) { ta.classList.remove('hidden'); ta.value = ''; ta.placeholder = 'Paste your code here, then press Load save again'; ta.focus(); return; } try { const d = JSON.parse(decodeURIComponent(escape(atob(ta.value.trim())))); if (!d || d.v !== 1 || !Array.isArray(d.parts)) throw 0; Platform.save(KEY, JSON.stringify(d)); locked = true; location.reload(); } catch (e) { toast(icon('x'), 'That code does not work', 'Copy the whole code and try again'); } };
  $('#s-re', m).onclick = () => modal({ title: 'Start over?', body: '<p>This deletes everything, also Hallmarks, watches and awards. It cannot be undone.</p>', buttons: [{ label: 'Keep playing', cls: 'ghost' }, { label: 'Delete everything', cls: 'danger', onClick: () => { locked = true; Platform.remove(KEY); location.reload(); return false; } }] });
}
let locked = false;
function prefs() { Synth.setEnabled(S.sound); Snd.setMusic(S.music); Stage.setCalm(S.calm); Fmt.setNotation(S.sci ? 'sci' : 'short'); html($('#b-sound'), icon(S.sound ? 'volume-2' : 'volume-x')); $('#b-sound').setAttribute('aria-pressed', S.sound); }

// ---- input ----
function input() {
  const st = $('#stage'), pts = new Map(); let moved = 0, gap = 0, rep = 0; const stop = () => { clearInterval(rep); rep = 0; };
  st.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; stop(); if (pts.size === 2) { const [a, b] = [...pts.values()]; gap = Math.hypot(a.x - b.x, a.y - b.y); return; } if (e.button === 2) return; if (seen >= 0) return; if (Stage.jewelAt(e.clientX, e.clientY)) { gem(); return; } wind(e.clientX, e.clientY); rep = setInterval(() => { const p = pts.get(e.pointerId); if (!p || moved > 14) return stop(); if (Stage.jewelAt(p.x, p.y)) gem(); else wind(p.x, p.y); }, 230); });
  addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (pts.size === 2) { const [a, b] = [...pts.values()], g = Math.hypot(a.x - b.x, a.y - b.y); if (gap) Stage.zoom(gap / g); gap = g; return; } moved += Math.hypot(dx, dy); if (moved > 40) S.saw.look = 1; if (moved > 8) Stage.look(dx, dy); });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { pts.delete(e.pointerId); stop(); }); addEventListener('blur', () => { pts.clear(); stop(); }); st.addEventListener('contextmenu', e => e.preventDefault()); st.addEventListener('wheel', e => { e.preventDefault(); Stage.zoom(Math.exp(e.deltaY * 0.0011)); }, { passive: false });
  addEventListener('keydown', e => { if (e.code !== 'Space' || seen >= 0 || Kit.modalOpen || /TEXTAREA|INPUT|BUTTON/.test(document.activeElement.tagName)) return; e.preventDefault(); if (e.repeat && Math.random() < 0.7) return; wind(...Stage.toPage(7.8, 0, 0.5)); });
  $('#b-sound').onclick = e => { S.sound = !S.sound; prefs(); Snd.play('ui'); e.currentTarget.blur(); }; $('#b-home').innerHTML = icon('rotate-ccw'); $('#b-home').onclick = e => { Stage.home(); Snd.play('ui'); e.currentTarget.blur(); }; $('#b-set').innerHTML = icon('settings-2'); $('#b-set').onclick = () => { Snd.play('ui'); settings(); };
  mark($('#boost'), 'hidden', !Platform.ads); $('#boost').onclick = async e => { e.currentTarget.blur(); if (S.boost > 1190) return; if (await Platform.rewarded()) { S.boost = Math.min(1800, S.boost + 600); S.stats.boosts++; Snd.play('order'); Kit.save(); draw(); } else toast(icon('clapperboard'), 'No ad right now', 'Please try again later'); };
  new ResizeObserver(() => Stage.resize(st.clientWidth, st.clientHeight)).observe(st);
}
function calibre(quick) { const c = G.calibre(S); if (c === cal) return; const up = c > cal && cal >= 0 && !quick; cal = c; const k = CALIBRES[c]; Stage.setCalibre(c, quick); document.documentElement.style.setProperty('--acc', k.acc); mark($('#stage'), 'light', !k.dark); if (up) { Snd.play('calibre'); toast(icon('sparkles'), `${k.name} calibre`, 'New finish, all parts run 10% faster'); } }
function awayGift(sec) { if (sec < 60 || !R.base) return; const a = G.away(S, sec); if (a.v < 1) return; G.earn(S, a.v); awayGain = a; }
function showAway() { const a = awayGain; awayGain = null; if (!a) return; modal({ title: 'Welcome back', body: `<p>Your watch kept ticking for ${Fmt.time(a.t)} and earned <b>${Fmt.num(a.v)} ticks</b>.</p>`, buttons: !Platform.ads ? [{ label: 'Collect' }] : [{ label: 'Thanks', cls: 'ghost' }, { label: `${icon('clapperboard')} Double it`, onClick: () => { Platform.rewarded().then(ok => { if (ok) { G.earn(S, a.v); Snd.play('order'); toast(icon('check'), `+${Fmt.num(a.v)} ticks`); draw(); } }); } }] }); }

Kit.boot({ saveKey: KEY, save: () => { if (locked) return null; S.last = Date.now(); return JSON.stringify(S); },
  async init() {
    await Promise.all([document.fonts.load('500 20px Jost'), document.fonts.load('300 20px Jost')]); const raw = Platform.load(KEY); Object.assign(S, Kit.loadSave(KEY, G.fresh())); if (raw && !raw.includes('"saw"')) S.was = 1; while (S.parts.length < PARTS.length) S.parts.push(0); G.fillOrders(S); R = G.rates(S);
    await Stage.init($('#view')); pics = Stage.partPictures(); for (let i = 0; i < 16; i++) { const p = el('span'); $('#pops').append(p); pops.push(p); }
    buildPanel(); buildViewer(); prefs(); input(); Stage.resize($('#stage').clientWidth, $('#stage').clientHeight); calibre(true); Stage.sync(S, true); if (S.last) awayGift((Date.now() - S.last) / 1000); G.newAwards(S); open('parts'); hint();
    Stage.hooks.tick = k => { if (R.base) Snd.beat(k); }; Stage.hooks.land = (part, k) => { Snd.play('fit'); const n = tagOn || news[0]; if (part === 4 && !k && n && n.long) Snd.play('heart'); }; goalNow(); if (location.hostname === 'localhost') window.GAME = { S, G, Stage, draw, after, calibre, doFinish, open, gem, view, leave };
    setTimeout(showAway, 700);
  },
  onAway(sec) { awayGift(sec); showAway(); },
  frame(dt) {
    if (!busy) { const e = G.step(S, dt, R); if (e.jewel) { if (seen >= 0) S.jewelT = 5; else Stage.dropJewel(); } if (e.auto) Stage.wound(); if (e.chime && seen < 0) { Stage.chime(); Snd.play('chime'); pop('+' + num(e.chime), ...Stage.partPos(11), true); } if ((S.boost + S.rush + S.hot > 0) !== R.b) { R = G.rates(S); R.b = S.boost + S.rush + S.hot > 0; } if (seen < 0) calibre(); else html($('#viewer .main'), `${icon('rotate-3d')}${Stage.backShown() ? 'See the dial' : 'See the movement'}`); }
    Stage.frame(dt, S, S.rush > 0 ? 1.8 : 1); tagFrame(dt); tips(dt); Snd.musicFrame(); uiT += dt; slowT += dt; if (uiT > 0.1) { uiT = 0; if (!busy) draw(); if (!hintDone) hint(); }
    if (slowT > 1) { slowT = 0; if (!busy && seen < 0) { const l = G.newAwards(S); l.slice(0, 2).forEach(a => toast(icon('award'), a.name, '+1% speed, forever')); if (l.length) Snd.play('award'); } }
  } });
