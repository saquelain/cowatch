// One peer-to-peer call: audio + video plus a data channel for playback sync, chat and
// reactions. The guest makes the offer, the host answers (same as the Android app).

import { mediaErrorString } from './media-error.js';

const SYNC_LABEL = 'cowatch';
const CAMERA = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } };

export class Call {
  /**
   * events: ice(candidate), connection(state), dataOpen(), message(text), remoteStream(stream)
   */
  constructor(iceServers, events) {
    this.events = events;
    this.pc = new RTCPeerConnection({ iceServers });
    this.dc = null;
    this.localStream = null;
    this.audioTrack = null;
    this.videoTrack = null;
    this.videoSender = null;
    this.pending = [];
    this.remoteSet = false;
    this.remoteStream = new MediaStream();
    this.closed = false;

    this.pc.onicecandidate = (e) => {
      if (e.candidate && e.candidate.candidate) this.events.ice?.(e.candidate);
    };
    this.pc.onconnectionstatechange = () => this.events.connection?.(this.pc.connectionState);
    this.pc.ondatachannel = (e) => {
      if (e.channel.label !== SYNC_LABEL) return; // e.g. the Android app's file channel
      this.bindChannel(e.channel);
    };
    this.pc.ontrack = (e) => {
      if (!this.remoteStream.getTracks().includes(e.track)) this.remoteStream.addTrack(e.track);
      this.events.remoteStream?.(this.remoteStream);
    };
  }

  /** Asks for camera/mic. Never throws: returns what we got and why not. */
  async startMedia({ video, audio }) {
    if (!video && !audio) return { video: false, audio: false, error: null };
    const tryGet = async (constraints) => navigator.mediaDevices.getUserMedia(constraints);
    const audioC = audio ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true } : false;
    const videoC = video ? CAMERA : false;
    let stream = null;
    let error = null;
    try {
      stream = await tryGet({ audio: audioC, video: videoC });
    } catch (e) {
      error = e;
      // Maybe only one of the two is missing/blocked: try them separately.
      if (video && audio) {
        try { stream = await tryGet({ audio: audioC, video: false }); } catch { /* none */ }
      }
    }
    if (stream) {
      this.localStream = stream;
      this.audioTrack = stream.getAudioTracks()[0] || null;
      this.videoTrack = stream.getVideoTracks()[0] || null;
    }
    return { video: !!this.videoTrack, audio: !!this.audioTrack, error: mediaErrorString(error) };
  }

  bindChannel(dc) {
    this.dc = dc;
    dc.onopen = () => this.events.dataOpen?.();
    dc.onmessage = (e) => {
      if (typeof e.data === 'string') this.events.message?.(e.data);
    };
    dc.onclose = () => this.events.dataClose?.();
    if (dc.readyState === 'open') queueMicrotask(() => this.events.dataOpen?.());
  }

  attachLocalTracks() {
    const stream = this.localStream || new MediaStream();
    if (this.audioTrack) this.pc.addTrack(this.audioTrack, stream);
    else this.pc.addTransceiver('audio', { direction: 'recvonly' });
    if (this.videoTrack) this.videoSender = this.pc.addTrack(this.videoTrack, stream);
    else this.pc.addTransceiver('video', { direction: 'recvonly' });
  }

  /** Guest: add tracks (or receive-only slots) and produce an offer. */
  async createOffer() {
    this.attachLocalTracks();
    this.bindChannel(this.pc.createDataChannel(SYNC_LABEL, { ordered: true }));
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    return this.pc.localDescription.sdp;
  }

  /** Host: answer the guest's offer, sending our tracks in the slots it offered. */
  async acceptOffer(sdp) {
    await this.pc.setRemoteDescription({ type: 'offer', sdp });
    this.onRemoteSet();
    const stream = this.localStream || new MediaStream();
    // addTrack reuses the transceivers created from the offer, so this stays 1 audio + 1 video.
    if (this.audioTrack) this.pc.addTrack(this.audioTrack, stream);
    if (this.videoTrack) this.videoSender = this.pc.addTrack(this.videoTrack, stream);
    for (const t of this.pc.getTransceivers()) {
      if (t.sender.track) t.direction = 'sendrecv';
    }
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    return this.pc.localDescription.sdp;
  }

  async acceptAnswer(sdp) {
    await this.pc.setRemoteDescription({ type: 'answer', sdp });
    this.onRemoteSet();
  }

  addRemoteCandidate(raw) {
    // An empty sdpMid matches no m-line; let sdpMLineIndex pick it instead.
    const c = { candidate: raw.candidate, sdpMLineIndex: raw.sdpMLineIndex ?? 0 };
    if (raw.sdpMid) c.sdpMid = raw.sdpMid;
    if (!this.remoteSet) {
      this.pending.push(c);
      return;
    }
    this.pc.addIceCandidate(c).catch(() => {});
  }

  onRemoteSet() {
    this.remoteSet = true;
    const queued = this.pending.splice(0);
    for (const c of queued) this.pc.addIceCandidate(c).catch(() => {});
  }

  send(text) {
    if (this.dc?.readyState !== 'open') return false;
    this.dc.send(text);
    return true;
  }

  get hasMic() { return !!this.audioTrack; }
  get hasCamera() { return !!this.videoSender; }

  setMic(on) {
    if (this.audioTrack) this.audioTrack.enabled = on;
  }

  /** Turning the camera off really releases it (the camera light goes off). */
  async setCamera(on) {
    if (!this.videoSender) return false;
    if (!on) {
      this.videoTrack?.stop();
      this.videoTrack = null;
      await this.videoSender.replaceTrack(null);
      this.events.localVideo?.(null);
      return true;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: CAMERA });
      this.videoTrack = s.getVideoTracks()[0];
      await this.videoSender.replaceTrack(this.videoTrack);
      this.events.localVideo?.(this.videoTrack);
      this.cameraError = null;
      return true;
    } catch (e) {
      this.cameraError = mediaErrorString(e) || 'Error';
      return false;
    }
  }

  /**
   * How many frames the camera has delivered so far (null if the browser doesn't say).
   * When this stops going up, the camera is stuck and the partner sees a frozen picture.
   */
  async cameraFrames() {
    if (!this.videoSender || !this.videoTrack) return null;
    try {
      let source = null;
      let encoded = null;
      (await this.videoSender.getStats()).forEach((r) => {
        if (r.type === 'media-source' && r.kind === 'video' && typeof r.frames === 'number') source = r.frames;
        if (r.type === 'outbound-rtp' && r.kind === 'video' && typeof r.framesEncoded === 'number') encoded = r.framesEncoded;
      });
      return source ?? encoded;
    } catch {
      return null;
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    try { this.dc?.close(); } catch { /* ignore */ }
    for (const t of this.localStream?.getTracks() || []) t.stop();
    this.videoTrack?.stop();
    try { this.pc.close(); } catch { /* ignore */ }
  }
}
