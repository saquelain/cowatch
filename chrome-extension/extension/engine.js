// The CoWatch engine. Runs in a hidden offscreen page so the call keeps going whatever
// you do with the side panel or the Netflix tab (navigating, reloading, full screen).
// It owns pairing, the WebRTC call, and keeping both laptops' Netflix in sync.
// Windows that show the call (the side panel, the sidebar on the Netflix page) connect as
// "cowatch-ui" and get a state snapshot plus the video over a local feed (lib/feed.js).
// Netflix tabs connect as "cowatch-tab" (content.js).
import { generateCode, normalizeCode, isValidCode, formatCode, hostPeerId, guestPeerId, newConnectionId, CODE_EXPIRY_MS } from './lib/pairing.js';
import { msg, encode, decode, netflixTitleId, netflixWatchUrl, formatTime } from './lib/protocol.js';
import { driftCorrection } from './lib/drift.js';
import { PeerJsSignaling, payloads } from './lib/signaling.js';
import { FEATURES, withDefaults, enabled, iceServers } from './lib/settings.js';
import { Call } from './lib/call.js';
import { describeMediaError } from './lib/media-error.js';
import { FeedSender } from './lib/feed.js';

const GUEST_TIMEOUT_MS = 25000;
const CONNECT_TIMEOUT_MS = 30000;
const STATE_EVERY_MS = 3000;

let settings = withDefaults(null);

let S = freshState();
function freshState() {
  return {
    phase: 'home', // home | hosting | connecting | connected | ended
    isHost: false,
    code: null,
    expiresAt: null,
    connectingText: 'Connecting…',
    partnerName: 'Your partner',
    partnerCam: true,
    partnerMic: true,
    partnerVideo: false,
    micOn: false,
    camOn: false,
    hasMic: false,
    hasCam: false,
    mediaError: null,
    camStuck: false, // the camera stopped delivering frames and reopening it didn't help
    camProblem: null, // why turning the camera on failed: { kind, text, allow, error }
    reconnecting: false,
    sharedTitleId: null, // the title both of you are meant to be watching
    partnerTitle: null,
    endedText: '',
    chat: [],
  };
}

let signaling = null;
let call = null;
let partnerPeerId = null;
let connectionId = newConnectionId();
let sessionTimer = null;
let lastLocalTitleId = null;
let lastSentTitle = '';
let loadSentForId = null;
let lastStateSentAt = 0;
let lastUserActionAt = 0;
let announcedTitleId = null;
/** Sent in `load` while the title's name isn't known yet; a named `load` follows. */
const UNNAMED_TITLE = 'a Netflix title';
let unreachableNetflixTabs = 0;
let msgIds = 0;

const remoteAudio = document.getElementById('remoteAudio');

// ==================================================================== settings

const on = (id) => enabled(settings, id);
const myName = () => settings.displayName.trim() || 'Your partner';

function applySettings(stored) {
  settings = withDefaults(stored);
  pushSession();
  broadcast();
}

chrome.runtime.onMessage.addListener((m, _sender, reply) => {
  if (m?.type === 'cowatch-settings') applySettings(m.settings);
  else if (m?.type === 'cowatch-media-allowed') {
    // From the permission tab, while its permission is active (even an "only this time" one).
    onMediaAllowed().then(() => reply({ inCall: S.phase === 'connected', cameraOn: S.camOn }), () => reply(null));
    return true;
  }
  return false;
});

// ==================================================================== Netflix tabs

/** tabId → { port, status, seenAt } for every Netflix tab running our content script. */
const tabs = new Map();
/** port → { role, feed } for every window showing the call. */
const uis = new Map();

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'cowatch-tab' && port.sender?.tab) onTabConnect(port);
  else if (port.name === 'cowatch-ui') onUiConnect(port);
});

function onTabConnect(port) {
  const tabId = port.sender.tab.id;
  const old = tabs.get(tabId);
  if (old) try { old.port.disconnect(); } catch { /* gone */ }
  tabs.set(tabId, { port, status: null, seenAt: Date.now() });
  port.onMessage.addListener((m) => onTabMessage(tabId, m));
  port.onDisconnect.addListener(() => {
    if (tabs.get(tabId)?.port === port) tabs.delete(tabId);
    broadcast();
  });
  pushSession(port);
  unreachableNetflixTabs = 0;
}

/** The Netflix tab we sync: one on a /watch page, visible, most recently seen. */
function activeTab() {
  let best = null;
  let bestScore = -1;
  for (const [tabId, e] of tabs) {
    const s = e.status;
    if (!s) continue;
    const score = (netflixTitleId(s.url) ? 4 : 0) + (s.visible ? 2 : 0) + (s.hasVideo ? 1 : 0);
    if (score > bestScore || (score === bestScore && e.seenAt > best.e.seenAt)) {
      best = { tabId, e };
      bestScore = score;
    }
  }
  return best;
}

function postToActive(m) {
  const a = activeTab();
  if (!a) return false;
  try { a.e.port.postMessage(m); return true; } catch { return false; }
}

function tabToast(text) {
  if (on('onVideoToasts')) postToActive({ type: 'toast', text });
}

function pushSession(onlyPort) {
  const m = {
    type: 'session',
    session: {
      connected: S.phase === 'connected',
      partnerName: S.partnerName,
      toasts: on('onVideoToasts'),
      chat: on('textChat'),
      reactions: on('reactions'),
    },
  };
  const ports = onlyPort ? [onlyPort] : [...tabs.values()].map((e) => e.port);
  for (const p of ports) try { p.postMessage(m); } catch { /* gone */ }
}

/** Netflix tabs that are already open connect right away when pinged. */
async function pingNetflixTabs() {
  try {
    const r = await chrome.runtime.sendMessage({ type: 'cowatch-ping-tabs' });
    unreachableNetflixTabs = r?.unreachable || 0;
  } catch { /* service worker not up yet */ }
  broadcast();
}

function openTab(url, keepPage = false) {
  chrome.runtime.sendMessage({ type: 'cowatch-open-tab', url, keepPage }).catch(() => {});
}

function localPos(s) {
  return s.positionMs + (s.playing ? Math.max(0, Date.now() - s.at) : 0);
}

function onTabMessage(tabId, m) {
  const e = tabs.get(tabId);
  if (!e) return;
  switch (m?.type) {
    case 'status': {
      const prevUrl = e.status?.url;
      e.status = m;
      if (m.visible) e.seenAt = Date.now();
      if (activeTab()?.tabId === tabId) onLocalStatus(m);
      if (S.phase === 'connected') broadcast(prevUrl === m.url); // position updates are frequent: throttle
      break;
    }
    case 'user':
      if (activeTab()?.tabId === tabId) onUserAction(m);
      break;
    case 'chat':
      sendChat(m.text);
      break;
    case 'react':
      sendReaction(m.emoji);
      break;
    default:
      break;
  }
}

/** The local Netflix tab changed title (or left the player). */
function onLocalStatus(s) {
  const id = netflixTitleId(s.url);
  const live = S.phase === 'connected' && on('playbackSync');
  if (id !== lastLocalTitleId) {
    const prev = lastLocalTitleId;
    lastLocalTitleId = id;
    lastSentTitle = '';
    if (live && id && id !== S.sharedTitleId) {
      S.sharedTitleId = id;
      sendLoad(s, id);
    } else if (live && !id && prev) {
      send(msg.unload());
    }
  } else if (live && id && id === loadSentForId && s.title && s.title !== lastSentTitle) {
    sendLoad(s, id); // the title's name showed up after the player loaded
  }
}

function sendLoad(s, id) {
  loadSentForId = id; // only whoever opened the title sends its name again
  lastSentTitle = s.title || '';
  send(msg.load(s.title || UNNAMED_TITLE, netflixWatchUrl(id)));
}

/** The user pressed play / pause / seeked on their own Netflix player. */
function onUserAction(m) {
  if (S.phase !== 'connected' || !on('playbackSync')) return;
  const a = activeTab();
  if (!a || netflixTitleId(a.e.status?.url) !== S.sharedTitleId) return;
  lastUserActionAt = Date.now();
  if (m.action === 'play') send(msg.play(m.positionMs));
  else if (m.action === 'pause') send(msg.pause(m.positionMs));
  else if (m.action === 'seek') send(msg.seek(m.positionMs));
  if (S.isHost) lastStateSentAt = 0; // follow up with a fresh state soon
}

function navigateTo(url) {
  if (!postToActive({ type: 'navigate', url })) openTab(url);
}

// ==================================================================== pairing

function hostSession() {
  teardown();
  const code = generateCode();
  S = { ...freshState(), phase: 'hosting', isHost: true, code, expiresAt: Date.now() + CODE_EXPIRY_MS };
  broadcast();
  openSignaling(hostPeerId(code));
}

function joinSession(raw) {
  const code = normalizeCode(raw);
  if (!isValidCode(code)) {
    broadcastEvent({ type: 'error', text: "That code doesn't look right. It has 6 letters/numbers, like K7P-Q2M." });
    return;
  }
  teardown();
  S = { ...freshState(), phase: 'connecting', isHost: false, code, connectingText: `Looking for ${formatCode(code)}…` };
  broadcast();
  partnerPeerId = hostPeerId(code);
  openSignaling(guestPeerId());
  sessionTimer = setTimeout(() => {
    if (S.phase === 'connecting') endSession("Couldn't reach your partner. Check the code and that they're still waiting.");
  }, GUEST_TIMEOUT_MS);
}

function openSignaling(myId) {
  const sig = new PeerJsSignaling(settings.signalingHost, myId, {
    open: () => { if (signaling === sig) onSignalingOpen(); },
    idTaken: () => {
      if (signaling !== sig) return;
      if (S.isHost && S.phase === 'hosting') hostSession();
      else endSession('Pairing failed, please try again.');
    },
    signal: (type, src, payload) => { if (signaling === sig) onSignal(type, src, payload); },
    peerUnavailable: () => {
      if (signaling === sig && !S.isHost && S.phase !== 'connected') {
        endSession('No one is waiting with that code. It may have expired or already been used.');
      }
    },
    error: (message) => {
      if (signaling === sig && S.phase !== 'connected' && S.phase !== 'ended') endSession(`Couldn't reach the pairing server (${message}).`);
    },
    closed: () => {
      if (signaling === sig && (S.phase === 'hosting' || (S.phase === 'connecting' && !call))) {
        endSession('Lost the connection to the pairing server. Please try again.');
      }
    },
  });
  signaling = sig;
  sig.connect();
}

async function onSignalingOpen() {
  if (S.isHost) return; // wait for the guest's offer
  const target = partnerPeerId;
  const c = await newCall();
  if (c !== call) return;
  try {
    const offer = await c.createOffer();
    S.connectingText = 'Connecting to your partner…';
    broadcast();
    signaling?.send('OFFER', target, payloads.sdp('offer', offer, connectionId, myName()));
  } catch (e) {
    endSession(`Couldn't start the call: ${e.message}`);
  }
}

async function onSignal(type, src, payload) {
  switch (type) {
    case 'OFFER': {
      // One-time code: the first partner to arrive gets in, nobody else.
      if (!S.isHost || partnerPeerId) return;
      const offer = payloads.readSdp(payload);
      if (!offer) return;
      partnerPeerId = src;
      if (typeof payload.connectionId === 'string') connectionId = payload.connectionId;
      S.partnerName = offer.name || S.partnerName;
      S.phase = 'connecting';
      S.connectingText = `${S.partnerName} is joining…`;
      broadcast();
      clearTimeout(sessionTimer);
      sessionTimer = setTimeout(() => {
        if (S.phase === 'connecting') endSession(`Couldn't connect to ${S.partnerName}. If you're on different networks, a TURN server (Settings) may help.`);
      }, CONNECT_TIMEOUT_MS);
      const c = await newCall();
      if (c !== call) return;
      try {
        const answer = await c.acceptOffer(offer.sdp);
        signaling?.send('ANSWER', src, payloads.sdp('answer', answer, connectionId, myName()));
      } catch (e) {
        endSession(`Couldn't connect: ${e.message}`);
      }
      break;
    }
    case 'ANSWER': {
      if (src !== partnerPeerId || !call) return;
      const answer = payloads.readSdp(payload);
      if (!answer) return;
      if (answer.name) S.partnerName = answer.name;
      try { await call.acceptAnswer(answer.sdp); } catch (e) { endSession(`Couldn't connect: ${e.message}`); }
      break;
    }
    case 'CANDIDATE': {
      if (src !== partnerPeerId || !call) return;
      const c = payloads.readCandidate(payload);
      if (c) call.addRemoteCandidate(c);
      break;
    }
    case 'LEAVE':
      if (src === partnerPeerId && S.phase !== 'connected') endSession(`${S.partnerName} left.`);
      break;
    default:
      break;
  }
}

async function newCall() {
  const c = new Call(iceServers(settings), {
    ice: (cand) => {
      if (partnerPeerId) signaling?.send('CANDIDATE', partnerPeerId, payloads.candidate(cand, connectionId));
    },
    connection: (state) => { if (call === c) onConnectionChange(state); },
    dataOpen: () => { if (call === c) onDataOpen(); },
    message: (text) => {
      if (call !== c) return;
      const m = decode(text);
      if (m) onPeerMessage(m);
    },
    remoteStream: (stream) => {
      if (call !== c) return;
      const audio = stream.getAudioTracks();
      if (audio.length) {
        remoteAudio.srcObject = new MediaStream(audio);
        remoteAudio.play().catch(() => {});
      }
      for (const t of stream.getVideoTracks()) {
        t.onmute = () => refreshVideo();
        t.onunmute = () => refreshVideo();
      }
      refreshVideo();
    },
    localVideo: () => { if (call === c) refreshVideo(); },
  });
  call = c;
  const media = await c.startMedia({ video: on('videoCall'), audio: on('voiceChat') });
  if (call !== c) {
    c.close();
    return c;
  }
  S.hasMic = media.audio;
  S.hasCam = media.video;
  S.micOn = media.audio;
  S.camOn = media.video;
  S.mediaError = media.error;
  refreshVideo();
  return c;
}

function onConnectionChange(state) {
  if (state === 'connected') {
    clearTimeout(sessionTimer);
    const first = S.phase !== 'connected';
    S.phase = 'connected';
    S.code = null;
    S.expiresAt = null;
    S.reconnecting = false;
    if (first) {
      // Burn the one-time code: drop off the pairing server once we're connected.
      const sig = signaling;
      setTimeout(() => { if (signaling === sig) { sig?.close(); signaling = null; } }, 3000);
      addSys(`You're connected with ${S.partnerName} 🎉`);
    }
    broadcast();
    pushSession();
    pingNetflixTabs();
  } else if (state === 'disconnected' && S.phase === 'connected') {
    S.reconnecting = true;
    broadcast();
    clearTimeout(sessionTimer);
    sessionTimer = setTimeout(() => {
      if (S.reconnecting) endSession(`The connection to ${S.partnerName} was lost.`);
    }, 20000);
  } else if (state === 'failed') {
    endSession(S.phase === 'connected'
      ? `The connection to ${S.partnerName} was lost.`
      : "Couldn't connect. If you're on different networks, a TURN server (Settings) may help.");
  } else if (state === 'closed' && S.phase === 'connected') {
    endSession(`${S.partnerName} left.`);
  }
}

function onDataOpen() {
  // Host first shares what it's watching, then says hello (the channel is ordered, so the
  // guest knows on hello whether the host had a title).
  const a = activeTab();
  const id = a ? netflixTitleId(a.e.status?.url) : null;
  if (S.isHost && id && on('playbackSync')) {
    S.sharedTitleId = id;
    lastLocalTitleId = id;
    sendLoad(a.e.status, id);
    send(msg.state(localPos(a.e.status), a.e.status.playing));
  }
  send(msg.hello(myName(), FEATURES.filter((f) => on(f.id)).map((f) => f.id)));
  sendMediaState();
}

// ==================================================================== peer messages

function send(m) {
  return call?.send(encode(m)) ?? false;
}

function sendMediaState() {
  send(msg.media(S.camOn && S.hasCam, S.micOn && S.hasMic));
}

function onPeerMessage(m) {
  const sync = on('playbackSync');
  const partner = S.partnerName;
  const a = activeTab();
  const localId = a ? netflixTitleId(a.e.status?.url) : null;
  const onShared = !!localId && localId === S.sharedTitleId;
  switch (m.t) {
    case 'hello': {
      if (m.name) S.partnerName = m.name;
      pushSession();
      // Guest: if the host isn't watching anything yet, share what we're watching.
      if (!S.isHost && sync && !S.sharedTitleId && localId) {
        S.sharedTitleId = localId;
        lastLocalTitleId = localId;
        sendLoad(a.e.status, localId);
      }
      broadcast();
      break;
    }
    case 'media':
      S.partnerCam = !!m.cameraOn;
      S.partnerMic = !!m.micOn;
      broadcast();
      break;
    case 'load': {
      if (!sync) break;
      const id = netflixTitleId(m.url);
      if (!id) break;
      const changed = id !== S.sharedTitleId;
      S.sharedTitleId = id;
      const named = m.title && m.title !== UNNAMED_TITLE;
      if (named || changed) S.partnerTitle = named ? m.title : '';
      // The same title is sent again once its name shows up: announce it once, by name.
      const announce = named && id !== announcedTitleId;
      if (announce) announcedTitleId = id;
      const follow = on('followTitles');
      if (localId !== id && follow) navigateTo(netflixWatchUrl(id));
      if (announce && follow) {
        addSys(`${partner} opened “${m.title}”`);
        tabToast(`${partner} opened “${m.title}”`);
      } else if (announce && localId !== id) {
        addSys(`${partner} is watching “${m.title}”`);
      }
      broadcast();
      break;
    }
    case 'unload':
      if (sync) {
        addSys(`${partner} left the player`);
        tabToast(`${partner} left the player`);
      }
      break;
    case 'play':
      if (sync && onShared) {
        postToActive({ type: 'apply', play: true, positionMs: m.positionMs, seek: 'ifFar' });
        tabToast(`${partner} pressed play`);
        addSys(`${partner} pressed play`);
      }
      break;
    case 'pause':
      if (sync && onShared) {
        postToActive({ type: 'apply', play: false, positionMs: m.positionMs, seek: 'ifFar' });
        tabToast(`${partner} paused at ${formatTime(m.positionMs)}`);
        addSys(`${partner} paused at ${formatTime(m.positionMs)}`);
      }
      break;
    case 'seek':
      if (sync && onShared) {
        postToActive({ type: 'apply', play: null, positionMs: m.positionMs, seek: 'always' });
        tabToast(`${partner} jumped to ${formatTime(m.positionMs)}`);
        addSys(`${partner} jumped to ${formatTime(m.positionMs)}`);
      }
      break;
    case 'state': {
      // Right after our own play/pause/seek the partner's state is stale until they get it.
      if (!on('autoResync') || !onShared || !a.e.status?.hasVideo || Date.now() - lastUserActionAt < 2500) break;
      const fix = driftCorrection({
        isHost: S.isHost,
        localPositionMs: localPos(a.e.status),
        localPlaying: a.e.status.playing,
        remote: m,
        nowMs: Date.now(),
      });
      if (fix) {
        postToActive({
          type: 'apply',
          quiet: true,
          play: fix.play,
          positionMs: fix.seekToMs ?? undefined,
          seek: fix.seekToMs !== null ? 'always' : 'never',
        });
      }
      break;
    }
    case 'chat':
      if (!on('textChat')) break;
      addMsg('partner', m.text);
      // In sidebar mode the chat is already on screen; otherwise pop it up over the movie.
      if (on('onVideoToasts')) postToActive({ type: 'chat', name: partner, text: m.text });
      broadcastEvent({ type: 'chime' });
      break;
    case 'react':
      if (!on('reactions')) break;
      broadcastEvent({ type: 'react', emoji: m.emoji });
      postToActive({ type: 'react', emoji: m.emoji });
      break;
    case 'bye':
      endSession(`${partner} ended the watch party.`);
      break;
    default:
      break;
  }
}

// ==================================================================== local actions

function sendChat(text) {
  const t = String(text || '').trim().slice(0, 500);
  if (!t || S.phase !== 'connected' || !on('textChat')) return;
  if (send(msg.chat(t))) addMsg('me', t);
}

function sendReaction(emoji) {
  if (S.phase !== 'connected' || !on('reactions') || typeof emoji !== 'string') return;
  send(msg.react(emoji.slice(0, 16)));
  broadcastEvent({ type: 'react', emoji });
  postToActive({ type: 'react', emoji });
}

function toggleMic() {
  if (!call?.hasMic) return;
  S.micOn = !S.micOn;
  call.setMic(S.micOn);
  sendMediaState();
  broadcast();
}

async function toggleCam() {
  if (!call?.hasCamera) return;
  const next = !S.camOn;
  if (await call.setCamera(next)) {
    S.camOn = next;
    S.camProblem = null;
  } else if (next) cameraFailed(call.cameraError);
  camWatch.restarts = 0;
  S.camStuck = false;
  sendMediaState();
  refreshVideo();
}

function hangUp() {
  send(msg.bye());
  teardown();
  S = freshState();
  broadcast();
  broadcastEvent({ type: 'snack', text: 'Watch party ended' });
}

function endSession(reason) {
  const wasHost = S.isHost;
  teardown();
  S = { ...freshState(), phase: 'ended', isHost: wasHost, endedText: reason || '' };
  broadcast();
}

function teardown() {
  clearTimeout(sessionTimer);
  sessionTimer = null;
  const sig = signaling;
  signaling = null;
  sig?.close();
  const c = call;
  call = null;
  c?.close();
  partnerPeerId = null;
  connectionId = newConnectionId();
  lastLocalTitleId = null;
  lastSentTitle = '';
  loadSentForId = null;
  announcedTitleId = null;
  remoteAudio.srcObject = null;
  const wasConnected = S.phase === 'connected';
  S.phase = 'home';
  refreshVideo();
  if (wasConnected) pushSession();
}

// ==================================================================== camera watchdog

// A camera can stop delivering frames mid-call, e.g. when another app or browser on the same
// laptop opens it. The partner then sees a frozen picture. Reopen the camera when that happens;
// if it keeps happening, say so instead of fighting the other app for it.
const CAM_STALL_MS = 4000;
const CAM_MAX_RESTARTS = 3;
const camWatch = { track: null, frames: null, movedAt: 0, restarts: 0, lastRestartAt: 0, busy: false };

async function checkCamera() {
  const c = call;
  const track = c?.videoTrack;
  if (camWatch.busy || !c || S.phase !== 'connected' || !S.camOn || !track) {
    camWatch.track = null;
    return;
  }
  const now = Date.now();
  if (track !== camWatch.track) {
    Object.assign(camWatch, { track, frames: null, movedAt: now });
  }
  const ended = track.readyState === 'ended';
  const frames = ended ? null : await c.cameraFrames();
  if (call !== c || c.videoTrack !== track) return;
  if (!ended) {
    if (frames === null) return; // the browser doesn't report frames: can't tell
    if (frames !== camWatch.frames) {
      camWatch.frames = frames;
      camWatch.movedAt = now;
      // Working again for a while: forget earlier restarts.
      if (now - camWatch.lastRestartAt > 30000) camWatch.restarts = 0;
      if (S.camStuck) {
        S.camStuck = false;
        broadcast();
      }
      return;
    }
    if (now - camWatch.movedAt < CAM_STALL_MS) return;
  }
  if (camWatch.restarts >= CAM_MAX_RESTARTS) {
    if (!S.camStuck) {
      S.camStuck = true;
      addSys('Your camera stopped sending video, so your partner sees a frozen picture. Another app or browser may be using it.');
      broadcast();
    }
    return;
  }
  camWatch.restarts++;
  camWatch.lastRestartAt = now;
  camWatch.busy = true;
  try {
    await c.setCamera(false);
    const ok = await c.setCamera(true);
    if (call === c && !ok) {
      S.camOn = false;
      sendMediaState();
      cameraFailed(c.cameraError);
    }
  } finally {
    camWatch.busy = false;
  }
  if (call === c) refreshVideo();
}

setInterval(() => { checkCamera().catch(() => {}); }, 2000);

/** Opening the camera failed: say why, in the chat (shown in the panel and the sidebar). */
function cameraFailed(error) {
  const d = describeMediaError(error, 'camera');
  S.camProblem = { ...d, error };
  const text = `${d.text} (${error})`;
  addSys(text);
  broadcastEvent({ type: 'snack', text: d.text });
  broadcast();
}

/** The person allowed camera/mic in the permission tab: turn the camera back on. */
async function onMediaAllowed() {
  if (S.phase !== 'connected' || !call?.hasCamera || S.camOn || S.camProblem?.kind !== 'browser') return;
  await toggleCam();
}

// ==================================================================== windows showing the call

function videoTracks() {
  const partner = call?.remoteStream.getVideoTracks()[0] || null;
  const me = call?.videoTrack || null;
  return { partner, me };
}

function refreshVideo() {
  const t = videoTracks();
  S.partnerVideo = !!t.partner && t.partner.readyState === 'live' && !t.partner.muted;
  for (const ui of uis.values()) ui.feed?.setTracks(t);
  broadcast();
}

function onUiConnect(port) {
  const ui = { role: 'ui', feed: null };
  uis.set(port, ui);
  port.onMessage.addListener((m) => onUiMessage(port, ui, m));
  port.onDisconnect.addListener(() => {
    ui.feed?.close();
    uis.delete(port);
  });
}

function onUiMessage(port, ui, m) {
  switch (m?.type) {
    case 'hello':
      ui.role = m.role || 'ui';
      port.postMessage({ type: 'snapshot', state: snapshot() });
      if (m.video) {
        ui.feed = new FeedSender((x) => { try { port.postMessage(x); } catch { /* closed */ } });
        ui.feed.start(videoTracks()).catch(() => {});
      }
      break;
    case 'feed':
      ui.feed?.onMessage(m);
      break;
    case 'cmd':
      onCommand(m);
      break;
    default:
      break;
  }
}

function onCommand(m) {
  switch (m.cmd) {
    case 'host': hostSession(); break;
    case 'join': joinSession(m.code); break;
    case 'cancel':
    case 'back': teardown(); S = freshState(); broadcast(); break;
    case 'hangup': hangUp(); break;
    case 'mic': toggleMic(); break;
    case 'cam': toggleCam(); break;
    case 'mediaAllowed': onMediaAllowed(); break;
    case 'chat': sendChat(m.text); break;
    case 'react': sendReaction(m.emoji); break;
    case 'openNetflix': openTab('https://www.netflix.com/browse', true); break;
    case 'goPartner': if (S.sharedTitleId) navigateTo(netflixWatchUrl(S.sharedTitleId)); break;
    case 'bringPartner': {
      const a = activeTab();
      const id = a && netflixTitleId(a.e.status?.url);
      if (!id || S.phase !== 'connected') break;
      S.sharedTitleId = id;
      lastLocalTitleId = id;
      sendLoad(a.e.status, id);
      addSys(`You asked ${S.partnerName} to join “${a.e.status.title || 'this title'}”`);
      break;
    }
    case 'pingTabs': pingNetflixTabs(); break;
    default: break;
  }
}

/** What the windows need to draw. */
function snapshot() {
  const media = mediaNote();
  return {
    ...S,
    now: nowCard(),
    mediaNote: media,
    settings,
  };
}

function mediaNote() {
  if (S.camProblem && !S.camOn) return { text: S.camProblem.text, allow: S.camProblem.allow };
  if (S.camStuck) {
    return { text: 'Your camera stopped sending video (your partner sees a frozen picture). Another app or browser may be using it: close it, then turn your camera off and on.', allow: false };
  }
  if (!S.mediaError || !(on('videoCall') || on('voiceChat')) || (S.hasCam && S.hasMic)) return null;
  const what = !S.hasCam && !S.hasMic ? 'camera and mic' : !S.hasCam ? 'camera' : 'mic';
  const d = describeMediaError(S.mediaError, what);
  // The call started without them, so they can only join a new watch party.
  const again = d.kind === 'missing' ? '' : ' Then start a new watch party to be seen and heard.';
  return { text: d.text + again, allow: d.allow };
}

function nowCard() {
  if (S.phase !== 'connected') return null;
  const partner = S.partnerName;
  const a = activeTab();
  const card = { label: '', warn: false, title: '', detail: '', openNetflix: false, goPartner: false, bringPartner: false };
  if (!a) {
    Object.assign(card, {
      label: 'Netflix', warn: true, title: 'No Netflix tab', openNetflix: true,
      detail: unreachableNetflixTabs
        ? 'Reload your Netflix tab so CoWatch can sync it (needed once after installing).'
        : 'Open Netflix in this window to start watching.',
    });
    return card;
  }
  const s = a.e.status;
  const id = netflixTitleId(s.url);
  if (!on('playbackSync')) {
    Object.assign(card, {
      label: id ? 'Watching' : 'On Netflix', title: id ? s.title || 'Netflix' : 'Pick something to watch',
      detail: 'Playback sync is off in Settings.',
    });
  } else if (!id) {
    card.label = 'On Netflix';
    card.title = 'Pick something to watch';
    if (S.sharedTitleId) {
      card.detail = `${partner} is watching “${S.partnerTitle || 'a title'}”.`;
      card.goPartner = true;
    } else {
      card.detail = `When you open a movie or episode, it opens for ${partner} too.`;
    }
  } else if (id === S.sharedTitleId) {
    card.label = 'Watching together';
    card.title = s.title || S.partnerTitle || 'Netflix';
    const pos = localPos(s);
    card.detail = s.hasVideo
      ? `In sync with ${partner} · ${formatTime(pos)}${s.durationMs ? ` / ${formatTime(s.durationMs)}` : ''}${s.playing ? '' : ' · paused'}`
      : 'Loading…';
  } else {
    Object.assign(card, {
      label: 'Not in sync', warn: true, title: s.title || 'Netflix',
      detail: S.sharedTitleId ? `${partner} is watching “${S.partnerTitle || 'another title'}”.` : `${partner} hasn't picked a title yet.`,
      goPartner: !!S.sharedTitleId, bringPartner: true,
    });
  }
  return card;
}

let broadcastQueued = false;
let lastThrottled = 0;
/** Sends a fresh snapshot to every window (coalesced). */
function broadcast(throttle = false) {
  if (throttle && Date.now() - lastThrottled < 1000) return;
  lastThrottled = Date.now();
  if (broadcastQueued) return;
  broadcastQueued = true;
  queueMicrotask(() => {
    broadcastQueued = false;
    const m = { type: 'snapshot', state: snapshot() };
    for (const port of uis.keys()) try { port.postMessage(m); } catch { /* closed */ }
  });
}

function broadcastEvent(e) {
  for (const port of uis.keys()) try { port.postMessage({ type: 'event', event: e }); } catch { /* closed */ }
}

function addMsg(from, text) {
  S.chat.push({ id: ++msgIds, from, text });
  if (S.chat.length > 200) S.chat.shift();
  broadcast();
}
function addSys(text) {
  addMsg('sys', text);
}

// ==================================================================== ticker

setInterval(() => {
  const now = Date.now();
  if (S.phase === 'hosting' && on('codeExpiry') && S.expiresAt && now > S.expiresAt) {
    endSession("Your code expired. Make a new one when you're ready.");
    return;
  }
  if (S.phase === 'connected' && S.isHost && on('playbackSync') && on('autoResync') && now - lastStateSentAt >= STATE_EVERY_MS) {
    const s = activeTab()?.e.status;
    if (s && s.hasVideo && now - s.at < 3000 && netflixTitleId(s.url) === S.sharedTitleId) {
      send(msg.state(localPos(s), s.playing));
      lastStateSentAt = now;
    }
  }
}, 500);

// ==================================================================== start

(async () => {
  try {
    applySettings(await chrome.runtime.sendMessage({ type: 'cowatch-get-settings' }));
  } catch { /* defaults */ }
  pingNetflixTabs();
})();

// Handy when debugging the engine (chrome://extensions → Inspect views: engine.html).
globalThis.cowatch = { get state() { return S; }, tabs, uis, activeTab };
