// The call runs in a hidden offscreen page, but the video has to be shown in the side panel
// and in the sidebar on the Netflix page. A MediaStream can't be handed to another page, so
// the engine forwards the two video tracks (partner, me) over a local, same-machine WebRTC
// connection to each window that shows them. Audio is not forwarded: it plays once, in the engine.

const SLOTS = ['partner', 'me'];

/** Engine side: one per window that shows video. */
export class FeedSender {
  constructor(post) {
    this.post = post;
    this.pc = new RTCPeerConnection({ iceServers: [] });
    this.senders = SLOTS.map(() => this.pc.addTransceiver('video', { direction: 'sendonly' }).sender);
    this.pc.onicecandidate = (e) => {
      if (e.candidate) this.post({ type: 'feed', kind: 'ice', candidate: e.candidate.toJSON() });
    };
    this.closed = false;
  }

  async start(tracks) {
    this.setTracks(tracks);
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    this.post({ type: 'feed', kind: 'offer', sdp: this.pc.localDescription.sdp });
  }

  setTracks({ partner, me }) {
    if (this.closed) return;
    const want = [partner || null, me || null];
    this.senders.forEach((s, i) => {
      if (s.track !== want[i]) s.replaceTrack(want[i]).catch(() => {});
    });
  }

  async onMessage(m) {
    if (this.closed) return;
    if (m.kind === 'answer') await this.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).catch(() => {});
    else if (m.kind === 'ice' && m.candidate) await this.pc.addIceCandidate(m.candidate).catch(() => {});
  }

  close() {
    this.closed = true;
    try { this.pc.close(); } catch { /* ignore */ }
  }
}

/** Window side: hands `onTrack(slot, stream)` a stream for 'partner' and 'me'. */
export class FeedReceiver {
  constructor(post, onTrack) {
    this.post = post;
    this.onTrack = onTrack;
    this.pc = null;
  }

  async onMessage(m) {
    if (m.kind === 'offer') {
      this.close();
      const pc = new RTCPeerConnection({ iceServers: [] });
      this.pc = pc;
      pc.onicecandidate = (e) => {
        if (e.candidate) this.post({ type: 'feed', kind: 'ice', candidate: e.candidate.toJSON() });
      };
      pc.ontrack = (e) => {
        const i = pc.getTransceivers().indexOf(e.transceiver);
        const slot = SLOTS[i];
        if (slot) this.onTrack(slot, new MediaStream([e.track]));
      };
      await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.post({ type: 'feed', kind: 'answer', sdp: pc.localDescription.sdp });
    } else if (m.kind === 'ice' && this.pc && m.candidate) {
      await this.pc.addIceCandidate(m.candidate).catch(() => {});
    }
  }

  close() {
    try { this.pc?.close(); } catch { /* ignore */ }
    this.pc = null;
  }
}
