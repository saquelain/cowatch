// Minimal client for a PeerJS signaling server (the free public one at 0.peerjs.com by
// default, or a self-hosted `peerjs-server`). The server only relays opaque payloads
// between peer ids, which is all we need to swap WebRTC offers/answers/ICE candidates.
//
// The public server disconnects clients whose payloads don't look like the official
// PeerJS client's: `sdp` must be `{type, sdp}`, `candidate` an object, and `type` /
// `connectionId` present. These helpers build exactly that shape (same as the Android app).

export function buildSignalingUrl(host, id, token) {
  const trimmed = String(host).trim().replace(/\/+$/, '');
  let base;
  if (/^wss?:\/\//i.test(trimmed)) base = trimmed;
  else if (/^https:\/\//i.test(trimmed)) base = 'wss://' + trimmed.slice(8);
  else if (/^http:\/\//i.test(trimmed)) base = 'ws://' + trimmed.slice(7);
  else base = 'wss://' + trimmed;
  return `${base}/peerjs?key=peerjs&id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}&version=1.5.4`;
}

export const payloads = {
  sdp(type, sdp, connectionId, name) {
    const p = { sdp: { type, sdp }, type: 'media', connectionId };
    if (name) p.metadata = { name };
    return p;
  },
  candidate(c, connectionId) {
    return {
      candidate: { candidate: c.candidate, sdpMid: c.sdpMid ?? '', sdpMLineIndex: c.sdpMLineIndex ?? 0 },
      type: 'media',
      connectionId,
    };
  },
  readSdp(p) {
    const s = p?.sdp;
    if (!s || typeof s.sdp !== 'string' || typeof s.type !== 'string') return null;
    const name = typeof p.metadata?.name === 'string' && p.metadata.name.trim() ? p.metadata.name : null;
    return { type: s.type, sdp: s.sdp, name };
  },
  readCandidate(p) {
    const c = p?.candidate;
    if (!c || typeof c.candidate !== 'string') return null;
    return { candidate: c.candidate, sdpMid: c.sdpMid ?? '', sdpMLineIndex: c.sdpMLineIndex ?? 0 };
  },
};

/**
 * Events: open(), idTaken(), signal(type, src, payload), peerUnavailable(peerId), error(message), closed()
 */
export class PeerJsSignaling {
  constructor(host, myId, events, WebSocketImpl = globalThis.WebSocket) {
    this.host = host;
    this.myId = myId;
    this.events = events;
    this.WebSocketImpl = WebSocketImpl;
    this.socket = null;
    this.heartbeat = null;
    this.closedByUs = false;
  }

  connect() {
    const token = Math.random().toString(36).slice(2, 12);
    let socket;
    try {
      socket = new this.WebSocketImpl(buildSignalingUrl(this.host, this.myId, token));
    } catch (e) {
      queueMicrotask(() => this.events.error?.(e.message || 'Bad pairing server address'));
      return;
    }
    this.socket = socket;
    socket.onmessage = (e) => this.handle(e.data);
    socket.onerror = () => {
      if (!this.closedByUs) this.events.error?.('Connection to the pairing server failed');
    };
    socket.onclose = () => {
      this.stopHeartbeat();
      if (!this.closedByUs) this.events.closed?.();
    };
    this.heartbeat = setInterval(() => this.sendRaw({ type: 'HEARTBEAT' }), 5000);
  }

  send(type, dst, payload) {
    this.sendRaw({ type, dst, payload });
  }

  sendRaw(obj) {
    if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(obj));
  }

  close() {
    this.closedByUs = true;
    this.stopHeartbeat();
    try {
      this.socket?.close(1000, 'bye');
    } catch {
      /* already closed */
    }
    this.socket = null;
  }

  stopHeartbeat() {
    clearInterval(this.heartbeat);
    this.heartbeat = null;
  }

  handle(text) {
    let m;
    try {
      m = JSON.parse(text);
    } catch {
      return;
    }
    if (!m || typeof m.type !== 'string') return;
    const src = typeof m.src === 'string' ? m.src : '';
    const payload = m.payload && typeof m.payload === 'object' ? m.payload : {};
    switch (m.type) {
      case 'OPEN':
        this.events.open?.();
        break;
      case 'ID-TAKEN':
        this.events.idTaken?.();
        break;
      case 'ERROR':
        this.events.error?.(payload.msg || 'Pairing server error');
        break;
      case 'EXPIRE':
        this.events.peerUnavailable?.(src);
        break;
      case 'OFFER':
      case 'ANSWER':
      case 'CANDIDATE':
      case 'LEAVE':
        this.events.signal?.(m.type, src, payload);
        break;
      default:
        break; // HEARTBEAT echoes etc.
    }
  }
}
