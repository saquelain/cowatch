/* A match with friends. One browser is the host: it plays the bots, counts and decides what a hit does.
 * Everybody moves, aims and shoots on their own computer, so the own soldier never waits for the network.
 *   fast: positions, 30 a second, may get lost.   sure: what happened, in order, nothing gets lost.
 * No graphics and no browser in here: tools/test/net.mjs plays matches over a bad line that is only made up. */
import { GUNS, NADES, SOLDIERS } from './data.js';
import { blast, born, gun, hurt, smoke, toss } from './sim.js';
const { max, min, PI, round, abs, hypot } = Math;
export const now = () => performance.now() / 1000;
const PHASE = ['ready', 'live', 'break', 'over'], PART = [undefined, 'head', 'body', 'arms', 'legs'], FACE = ['', 'sky', 'ground'];
/* who tells whom: a guest tells what the own soldier did, the host tells everything */
const MINE = new Set(['shot', 'jump', 'land', 'vault', 'slide', 'reload', 'draw', 'nade', 'thrown', 'hit']), ALL = new Set([...MINE, 'spawn', 'round', 'go', 'hurt', 'kill', 'blind', 'bang', 'blast', 'smoke', 'roundEnd', 'over', 'who']); ALL.delete('hit');
/* shown together with the late picture of the soldier; everything else counts at once */
const LATE = new Set(['shot', 'jump', 'land', 'vault', 'slide', 'reload', 'draw', 'nade']);
/** names come from other people: letters, digits and a few signs, nothing that could be markup */
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const num = x => Number.isFinite(x) ? x : 0, small = o => JSON.parse(JSON.stringify(o, (k, v) => typeof v === 'number' ? round(v * 1000) / 1000 : v));

function pack(e) {
  if (e.type !== 'shot') { const { net, ...o } = e; return small(o); }
  return ['s', e.id, e.gun, e.last ? 1 : 0, round(e.aim * 100), e.ends.map(q => [round(q.x * 50), round(q.y * 50), round(q.z * 50), q.who, max(0, PART.indexOf(q.part)), q.axis ?? 0, q.sign ?? 0, FACE.includes(q.surface) ? FACE.indexOf(q.surface) : q.surface])];
}
function unpack(e) {
  if (!Array.isArray(e)) return e && typeof e.type === 'string' ? e : null; const [, id, gun, last, aim, ends] = e; if (!GUNS[gun] || !Array.isArray(ends)) return null;
  return { type: 'shot', id, gun, last: !!last, aim: num(aim) / 100, ends: ends.slice(0, 16).map(q => ({ x: num(q[0]) / 50, y: num(q[1]) / 50, z: num(q[2]) / 50, who: q[3] | 0, part: PART[q[4]], axis: q[5] | 0, sign: q[6] | 0, surface: typeof q[7] === 'string' ? q[7] : FACE[q[7]] || '' })) };
}
const row = p => [p.id, p.life, (p.alive ? 1 : 0) | (p.ground ? 2 : 0) | (p.crouch ? 4 : 0) | (p.sprint ? 8 : 0) | (p.slide > 0 ? 16 : 0) | (p.cur ? 32 : 0), round(p.x * 100), round((p.y - p.step) * 100), round(p.z * 100), round(p.yaw * 1000), round(p.pitch * 1000), round(p.vx * 20), round(p.vz * 20), round(p.aim * 20)];
const more = p => [round(p.hp * 10), round(p.vest * 10), p.kills, p.deaths, p.assists, p.heads, round(p.damage), round(p.hold)];

/** the time of the other computer, seen from here, and how late its picture has to be shown so that it runs smoothly */
class Clock {
  constructor() { this.off = null; this.jit = .02; this.late = .09; this.last = 0; this.heard = now(); }
  hear(t) { const T = now(), o = T - t; if (this.off == null || abs(o - this.off) > 5) this.off = o; else this.off = o < this.off ? o : this.off + (o - this.off) * .004; this.jit = max(o - this.off, this.jit * .985); this.heard = T; }
  get t() { const want = min(.35, .055 + this.jit); this.late += (want - this.late) * .02; return now() - this.off - this.late; }
}
/** where somebody was at which moment */
class Track {
  constructor() { this.s = []; }
  put(t, r) { const s = this.s; if (s.length && t <= s[s.length - 1].t) return; s.push({ t, x: r[3] / 100, y: r[4] / 100, z: r[5] / 100, yaw: r[6] / 1000, pitch: r[7] / 1000, vx: r[8] / 20, vz: r[9] / 20, f: r[2], aim: r[10] / 20 }); if (s.length > 40) s.shift(); }
  apply(p, t) {
    const s = this.s; if (!s.length) return; let i = s.length - 1; while (i > 0 && s[i].t > t) i--; const a = s[i], b = s[i + 1]; let x = a.x, y = a.y, z = a.z, yaw = a.yaw, pitch = a.pitch, vx = a.vx, vz = a.vz, aim = a.aim;
    if (b && t > a.t && hypot(b.x - a.x, b.y - a.y, b.z - a.z) < 4) { const k = (t - a.t) / (b.t - a.t), m = (u, v) => u + (v - u) * k; let d = (b.yaw - a.yaw) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; x = m(a.x, b.x); y = m(a.y, b.y); z = m(a.z, b.z); yaw = a.yaw + d * k; pitch = m(a.pitch, b.pitch); vx = m(a.vx, b.vx); vz = m(a.vz, b.vz); aim = m(a.aim, b.aim); }
    else if (!b && t > a.t) { const e = min(.12, t - a.t); x += vx * e; z += vz * e; if (t - a.t > .5) vx = vz = 0; }   // nothing new: a small step further, then they wait
    if (i > 2) s.splice(0, i - 2); if (p.vault) return;
    Object.assign(p, { x, y, z, yaw, pitch, vx, vz, aim, step: 0, ground: !!(a.f & 2), crouch: !!(a.f & 4), sprint: !!(a.f & 8), slide: a.f & 16 ? .5 : 0 });
  }
}

export class Net {
  /** link: { sure(message, to), fast(message, to) }; seats: Map from the name of a line to the person who plays there (host only) */
  constructor(M, me, link, host, seats = new Map()) { Object.assign(this, { M, me, link, host, seats, out: [], late: [], tracks: M.people.map(() => new Track()), clocks: new Map(), sentT: 0, lastT: -1 }); M.net = host ? 'host' : 'guest'; for (const p of M.people) p.far = host ? [...seats.values()].includes(p.id) : p !== me; }
  clock(from) { let c = this.clocks.get(from); if (!c) this.clocks.set(from, c = new Clock()); return c; }
  /** seconds since the last word from the host (guest) */
  get silent() { const c = this.clocks.get('host'); return c ? now() - c.heard : now() - (this.born ||= now()); }
  head() { const M = this.M; return [PHASE.indexOf(M.phase), round(M.wait * 100) / 100, round(M.clock * 100) / 100, round(M.score[0] * 100) / 100, round(M.score[1] * 100) / 100, M.round, M.holder ?? -1, M.side]; }
  rules(t, h) { const M = this.M; if (t < this.lastT || !h) return; this.lastT = t; const ph = PHASE[h[0]]; if (ph && ph !== 'over' && M.phase !== 'over') M.phase = ph; if (abs(M.clock - h[2]) > .25) M.clock = h[2]; M.wait = h[1]; M.score[0] = h[3]; M.score[1] = h[4]; M.round = h[5]; M.holder = h[6]; M.side = h[7]; }

  // ---- what comes in --------------------------------------------------------------------------
  /** a message from the line `from` ('host' for a guest) */
  hear(from, m) {
    const M = this.M, c = this.clock(from), t = num(m.t); c.hear(t);
    if (this.host) {
      const id = this.seats.get(from), p = M.people[id]; if (!p?.far) return;
      if (m.r && m.r[1] === p.life) this.tracks[id].put(t, m.r);
      for (const x of m.e || []) { const e = unpack(x); if (e && e.id === id && MINE.has(e.type)) this.queue(c, t, e, from); }
      return;
    }
    this.rules(t, m.h);
    for (const r of m.p || []) { const p = M.people[r[0]]; if (!p || r[1] !== p.life) continue; if (p !== this.me) this.tracks[p.id].put(t, r); }
    if (m.q && !(t < this.statT)) { this.statT = t; m.q.forEach((q, i) => { const p = M.people[i]; if (!p) return; if (p.alive && m.p?.[i]?.[1] === p.life) { p.hp = max(.02, q[0] / 10); p.vest = q[1] / 10; } [, , p.kills, p.deaths, p.assists, p.heads, p.damage, p.hold] = q; }); }
    for (const x of m.e || []) { const e = unpack(x); if (e && ALL.has(e.type) && !(e.id === this.me.id && MINE.has(e.type))) this.queue(c, t, e, from); }
  }
  queue(c, t, e, from) { e.net = from; if (LATE.has(e.type)) this.late.push({ c, t, e }); else this.now(e); }
  /** it happened: change the match, and tell the picture and the sound */
  now(e) {
    const M = this.M, p = M.people[e.id], show = () => M.events.push(e), without = () => { const i = M.nades.findIndex(n => n.uid === e.uid); if (i >= 0) M.nades.splice(i, 1); };
    switch (e.type) {
      case 'hit': { const q = M.people[e.who]; if (!q || q.team === p.team || q.life !== e.life || !(e.dmg > 0) || !(GUNS[e.how] || NADES[e.how])) return; hurt(M, q, p, min(400, num(e.dmg)), !!e.head, e.how, max(0, num(e.vest)), !!e.sure && !!GUNS[e.how]?.sure); return; }
      case 'thrown': { const n = e.n; if (!n || !NADES[n.kind]) return; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 't']) n[k] = num(n[k]); n.id = p.id; n.team = p.team; toss(M, n); show(); return; }
      case 'spawn': this.tracks[p.id].s.length = 0; this.late = this.late.filter(l => l.e.id !== p.id); born(M, p, e, e.life); return;   // says it itself
      case 'round': M.nades.length = M.clouds.length = 0; show(); return;
      case 'go': if (M.phase !== 'over') M.phase = 'live'; show(); return;
      case 'hurt': if (!p) return; p.hp = num(e.hp); p.vest = max(0, p.vest - num(e.held)); p.hurtT = 0; show(); return;
      case 'kill': { if (!p) return; const by = M.people[e.by]; Object.assign(p, { alive: false, vault: null, hp: 0, back: M.rule.respawn, sprint: false, aim: 0, act: '', slide: 0 }); if (by && by === this.me) { const G = by.guns[0]; G.spare = min(G.g.spare, G.spare + G.g.mag); } if (!Array.isArray(e.assist)) e.assist = []; if (!(e.how in GUNS) && !(e.how in NADES)) e.how = 'ar'; show(); return; }
      case 'blind': if (!p) return; p.blind = max(p.blind, (NADES.flash.full + NADES.flash.fade) * num(e.k)); show(); return;
      case 'bang': without(); show(); return;
      case 'blast': without(); blast(M, e); return;
      case 'smoke': without(); smoke(M, e); return;
      case 'roundEnd': M.last = e.win; show(); return;
      case 'over': M.over = e.win; M.phase = 'over'; M.wait = 0; for (const q of M.people) { q.vx = q.vz = 0; q.aim = 0; q.sprint = false; } show(); return;
      case 'who': if (p) { p.name = cleanName(e.name); e.was = cleanName(e.was); p.human = !!e.human; show(); } return;
    }
  }
  /** before each picture: move the others, show what has come due */
  before() {
    const M = this.M, T = new Map(), at = c => { if (!T.has(c)) T.set(c, c.t); return T.get(c); };
    for (const p of M.people) { if (!p.far || !p.alive) continue; const c = this.host ? this.clocks.get([...this.seats].find(([, id]) => id === p.id)?.[0]) : this.clocks.get('host'); if (c?.off != null) this.tracks[p.id].apply(p, at(c)); }
    this.late = this.late.filter(({ c, t, e }) => {
      if (at(c) < t) return true; const p = M.people[e.id]; if (!p) return false; if (e.type === 'shot') { p.safe = 0; p.bloom = min(.03, p.bloom + GUNS[e.gun].bloom); const G = gun(p); G.mag = max(0, G.mag - 1); if (this.host) M.noises.push({ x: p.x, y: p.y, z: p.z, team: p.team, id: p.id, r: G.g.quiet || 45, t: M.t }); M.events.push(e); return false; }
      if (!p.alive) return false; if (e.type === 'draw') p.cur = e.cur ? 1 : 0; if (e.type === 'reload') { const G = gun(p); G.mag = G.g.mag; } if (e.type === 'vault') { if (!e.v?.hand) return false; p.vault = { ...e.v, t: 0, u: 0, k: 0 }; }
      M.events.push(e); return false;
    });
  }

  // ---- what goes out --------------------------------------------------------------------------
  /** after each step: note what the others have to know */
  take() { const M = this.M; for (const e of M.events) { if (e.told) continue; e.told = true; if (this.host ? ALL.has(e.type) : !e.net && e.id === this.me.id && MINE.has(e.type)) { if (e.type === 'draw' && !e.net) e.cur = M.people[e.id].cur; this.out.push(pack(e)); } } }
  send(now_ = false) {
    const t = round(now() * 1000) / 1000, M = this.M; if (this.out.length) { this.link.sure({ t, h: this.host ? this.head() : undefined, e: this.out }); this.out = []; }
    if (now_ || t - this.sentT < .03) return; this.sentT = t; if (this.host) this.link.fast({ t, h: this.head(), p: M.people.map(row), q: (this.n = (this.n || 0) + 1) % 3 ? undefined : M.people.map(more) }); else if (this.me.alive) this.link.fast({ t, r: row(this.me) }); else this.link.fast({ t });
  }

  // ---- coming and going (host) ------------------------------------------------------------------
  /** a player is gone: a bot goes on in the same boots */
  leave(from) { const id = this.seats.get(from), M = this.M, p = M.people[id]; this.seats.delete(from); this.clocks.delete(from); if (!p) return null; const was = p.name; Object.assign(p, { name: SOLDIERS[p.who].name, far: false, human: false, vault: null, act: '', slide: 0, level: M.level, bot: { taste: 5 + id } }); p.input.yaw = p.yaw; p.input.pitch = p.pitch; M.events.push({ type: 'who', id, name: p.name, was, human: false }); return p; }
  /** somebody comes while the match runs: they go on in the boots of a bot */
  enter(from, id, name) { const M = this.M, p = M.people[id]; if (!p || p.human || M.phase === 'over') return null; const was = p.name; this.seats.set(from, id); this.tracks[id].s.length = 0; Object.assign(p, { far: true, human: true, name, vault: null, slide: 0, act: '' }); M.events.push({ type: 'who', id, name, was, human: true }); return p; }
  /** the whole match as it stands, for somebody who comes later */
  snap() { const M = this.M; return { h: this.head(), t: now(), n: M.people.map(p => [p.name, p.human ? 1 : 0]), p: M.people.map(row), q: M.people.map(more), c: M.clouds.map(c => small({ uid: c.uid, id: c.id, team: c.team, x: c.x, y: c.y, z: c.z, t: c.t })), nades: M.nades.map(small) }; }
  catchUp(s) {
    const M = this.M; M.events.length = 0; s.p.forEach((r, i) => { const p = M.people[i]; [p.name, p.human] = [cleanName(s.n[i][0]), !!s.n[i][1]]; if (r[2] & 1) { born(M, p, { x: r[3] / 100, y: r[4] / 100, z: r[5] / 100, yaw: r[6] / 1000 }, r[1]); p.cur = r[2] & 32 && p !== this.me ? 1 : 0; [p.hp, p.vest] = [s.q[i][0] / 10, s.q[i][1] / 10]; } else { p.alive = false; p.life = r[1]; p.hp = 0; } });
    M.phase = PHASE[s.h[0]]; this.rules(0, s.h); for (const c of s.c) { smoke(M, c); M.clouds[M.clouds.length - 1].t = c.t; } M.events = M.events.filter(e => e.type === 'spawn'); for (const n of s.nades) toss(M, n);
  }
}
