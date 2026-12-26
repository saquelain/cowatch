/* The line between friends: straight from browser to browser (WebRTC), no server of our own.
 * To find each other both sides talk for a moment to the free public PeerJS server (https://peerjs.com, MIT), in its own simple language;
 * after that it is not needed any more. A friend's browser is connected to the host only, the host passes on what the others do.
 *   sure: everything arrives, in order.   fast: newest first, may get lost. */
const SERVER = { url: 'wss://0.peerjs.com/peerjs', key: 'peerjs', version: '1.5.4' }, PRE = 'dead-city-7f3-';
/* where two networks let no direct line through, a relay passes everything on, still locked for everybody but the two browsers.
 * This one is free and open to everybody (https://turn.evan-brass.net). It stands in America, so the way over it takes longer. */
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: ['turn:turn.evan-brass.net', 'turn:turn-4only.evan-brass.net:8743', 'turns:turn.evan-brass.net:443?transport=tcp'], username: 'user', credential: 'password' }] };
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', word = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => LETTERS[b % LETTERS.length]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5), works = () => typeof RTCPeerConnection === 'function' && typeof WebSocket === 'function';

/** the meeting point: small letters to one other browser */
class Post {
  constructor(id, on) {
    this.id = id; this.on = on; this.token = word(12); this.open = false; this.done = false; this.kept = []; this.tries = 0; this.dial();
    // a phone cuts the line when its owner goes to another app to send the code: back again, the game must be found at once
    this.look = () => { if (document.hidden || this.done || this.w.readyState < 2) return; clearTimeout(this.again); this.tries = 0; this.dial(); }; document.addEventListener('visibilitychange', this.look);
  }
  dial() {
    const q = new URLSearchParams({ key: SERVER.key, id: this.id, token: this.token, version: SERVER.version }), w = this.w = new WebSocket(`${SERVER.url}?${q}`);
    w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') { this.open = true; this.tries = 0; for (const s of this.kept.splice(0)) w.send(s); this.on.open?.(); } else if (m.type === 'ID-TAKEN') { this.close(); this.on.taken?.(); } else if (m.type === 'ERROR' || m.type === 'INVALID-KEY') this.on.fail?.(); else this.on.letter?.(m); };
    w.onclose = () => { if (w !== this.w) return; this.open = false; clearInterval(this.beat); if (this.done) return; if (++this.tries > 4) { this.on.fail?.(); this.tries = 4; } this.again = setTimeout(() => this.dial(), 800 * this.tries); };
    clearInterval(this.beat); this.beat = setInterval(() => { if (w.readyState === 1) w.send('{"type":"HEARTBEAT"}'); }, 5000);
  }
  write(type, dst, payload) { const s = JSON.stringify({ type, dst, payload }); if (this.open && this.w.readyState === 1) this.w.send(s); else if (this.kept.length < 60) this.kept.push(s); }
  close() { this.done = true; document.removeEventListener('visibilitychange', this.look); clearTimeout(this.again); clearInterval(this.beat); try { this.w.close(); } catch {} }
}
/** one line to one other browser */
class Line {
  constructor(id, post, call, on) {
    this.id = id; this.name = 'dc_' + word(10); this.post = post; this.on = on; this.wait = []; this.up = false; this.gone = false; const c = this.c = new RTCPeerConnection(ICE);
    this.sure = c.createDataChannel('sure', { negotiated: true, id: 1 }); this.fast = c.createDataChannel('fast', { negotiated: true, id: 2, ordered: false, maxRetransmits: 0 });
    for (const d of [this.sure, this.fast]) d.onmessage = e => { if (typeof e.data !== 'string' || e.data.length > 60000) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') on.message(this, m); };
    this.sure.onopen = () => { this.up = true; clearTimeout(this.limit); on.up(this); }; this.sure.onclose = () => this.end();
    c.onicecandidate = e => { if (e.candidate?.candidate) post.write('CANDIDATE', id, { candidate: e.candidate.toJSON(), type: 'data', connectionId: this.name }); };
    c.onconnectionstatechange = () => { if (c.connectionState === 'failed') this.end(); else if (c.connectionState === 'disconnected') { clearTimeout(this.lost); this.lost = setTimeout(() => { if (c.connectionState !== 'connected') this.end(); }, 8000); } };
    this.hurry(25000); if (call) this.call();
  }
  hurry(ms) { clearTimeout(this.limit); this.limit = setTimeout(() => { if (!this.up) this.end(); }, ms); }
  /** the server hangs up on a call that leaves out one of these words */
  offer() { this.post.write('OFFER', this.id, { sdp: this.c.localDescription.toJSON(), type: 'data', connectionId: this.name, label: this.name, reliable: true, serialization: 'json' }); }
  async call() { try { await this.c.setLocalDescription(await this.c.createOffer()); this.offer(); } catch (e) { console.warn(e); this.end(); } }
  /** the same call once more: perhaps the host was away for a moment */
  again() { this.offer(); }
  async letter(m) {
    try {
      if (m.type === 'OFFER') { this.name = m.payload.connectionId; await this.c.setRemoteDescription(m.payload.sdp); await this.c.setLocalDescription(await this.c.createAnswer()); this.post.write('ANSWER', this.id, { sdp: this.c.localDescription.toJSON(), type: 'data', connectionId: this.name }); }
      else if (m.type === 'ANSWER') { this.hurry(35000); this.on.found?.(); await this.c.setRemoteDescription(m.payload.sdp); }
      else if (m.type === 'CANDIDATE') { if (!this.c.remoteDescription) { this.wait.push(m); return; } await this.c.addIceCandidate(m.payload.candidate); return; }
      const w = this.wait; this.wait = []; for (const x of w) await this.letter(x);
    } catch (e) { console.warn('line', e.message); }
  }
  write(o, sure) { const d = sure ? this.sure : this.fast; if (d.readyState !== 'open' || !sure && d.bufferedAmount > 20000) return; try { d.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch {} }
  end() { if (this.gone) return; this.gone = true; clearTimeout(this.limit); clearTimeout(this.lost); try { this.c.close(); } catch {} this.on.down(this); }
}

/** on: { open(code), join(id), leave(id), message(id, m), fail(why) }, for a guest also found() the host answers, away() nobody answers yet. why: 'server' nobody at the meeting point, 'code' no such game, 'line' no way through, 'lost' the host is gone */
export function host(on) {
  const lines = new Map(); let code, post, closed = false;
  const down = l => { if (lines.get(l.id) !== l) return; lines.delete(l.id); if (l.up && !closed) on.leave(l.id); };
  const open = () => { code = word(5); post = new Post(PRE + code, { open: () => { if (!api.code) { api.code = code; on.open(code); } }, taken: open, fail: () => { if (!api.code) on.fail('server'); }, letter: m => {
    const id = m.src; if (m.type === 'LEAVE' || m.type === 'EXPIRE' || typeof id !== 'string') return; let l = lines.get(id); if (m.type === 'OFFER') { if (l) { l.gone = true; try { l.c.close(); } catch {} lines.delete(id); } if (lines.size >= 7) return; l = new Line(id, post, false, { up: l => on.join(l.id), down, message: (l, m) => on.message(l.id, m) }); lines.set(id, l); } l?.letter(m); } }); };
  const api = { host: true, code: '', sure: (o, to) => { const s = JSON.stringify(o); for (const l of to ? [lines.get(to)] : lines.values()) l?.write(s, true); }, fast: o => { const s = JSON.stringify(o); for (const l of lines.values()) l.write(s, false); }, drop: id => lines.get(id)?.end(), close() { closed = true; post.close(); for (const l of [...lines.values()]) l.end(); } };
  open(); return api;
}
export function join(code, on) {
  let line = null, closed = false, over = false, asked = 0; const to = PRE + code, fail = why => { if (over || closed) return; over = true; api.close(); on.fail(why); };
  let later = 0; const post = new Post(PRE + 'g-' + word(12), { open: () => { if (!line) line = new Line(to, post, true, { found: () => { asked = 0; on.found?.(); }, up: () => { on.open(code); }, down: l => fail(l.up ? 'lost' : asked ? 'code' : 'line'), message: (l, m) => on.message('host', m) }); }, fail: () => { if (!line) fail('server'); }, letter: m => { if (m.type === 'EXPIRE') { if (!line || line.up || m.payload?.type === 'CANDIDATE') return; if (++asked > 7) return fail('code'); line.hurry(20000); on.away?.(); clearTimeout(later); later = setTimeout(() => { if (line && !line.up && !line.gone) line.again(); }, 1500); return; } if (m.src === to && m.type !== 'LEAVE') line?.letter(m); } });
  const api = { host: false, code, sure: o => line?.write(o, true), fast: o => line?.write(o, false), close() { closed = true; clearTimeout(later); post.close(); if (line) { line.gone = true; try { line.c.close(); } catch {} } } };
  return api;
}
