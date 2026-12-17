// Connects a window (side panel or the sidebar on the Netflix page) to the engine:
// state snapshots in, commands out, and the call's video over a local feed.
import { FeedReceiver } from './feed.js';

export function connectToEngine({ role, video, onSnapshot, onEvent, onTrack, ensureEngine = false }) {
  let port = null;
  let feed = null;
  let retry = null;

  async function open() {
    clearTimeout(retry);
    if (ensureEngine) {
      try { await chrome.runtime.sendMessage({ type: 'cowatch-ensure-engine' }); } catch { /* retry below */ }
    }
    let p;
    try {
      p = chrome.runtime.connect({ name: 'cowatch-ui' });
    } catch {
      retry = setTimeout(open, 1000);
      return;
    }
    port = p;
    feed = video ? new FeedReceiver((m) => { try { p.postMessage(m); } catch { /* closed */ } }, onTrack) : null;
    const myFeed = feed;
    p.onMessage.addListener((m) => {
      if (m.type === 'snapshot') onSnapshot(m.state);
      else if (m.type === 'event') onEvent?.(m.event);
      else if (m.type === 'feed') myFeed?.onMessage(m).catch(() => {});
    });
    p.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      if (port === p) port = null;
      myFeed?.close();
      retry = setTimeout(open, 1000);
    });
    p.postMessage({ type: 'hello', role, video: !!video });
  }

  open();
  return {
    cmd(cmd, extra = {}) {
      try { port?.postMessage({ type: 'cmd', cmd, ...extra }); } catch { /* reconnecting */ }
    },
  };
}

/** Plays a stream in a <video>, restarting it if autoplay was paused. */
export function showStream(videoEl, stream) {
  if (videoEl.srcObject !== stream) videoEl.srcObject = stream;
  videoEl.play().catch(() => {});
}

export const EMOJIS = ['❤️', '😂', '😮', '😢', '🔥', '👏'];

export function floatEmoji(container, emoji) {
  const el = document.createElement('div');
  el.className = 'float';
  el.textContent = emoji;
  el.style.left = `${15 + Math.random() * 70}%`;
  el.style.setProperty('--dx', `${Math.round(Math.random() * 50 - 25)}px`);
  container.appendChild(el);
  setTimeout(() => el.remove(), 2900);
}

/** Renders chat lines into `box`, keeping the scroll at the bottom when it was there. */
export function renderChat(box, chat, emptyText) {
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  const lastId = box.dataset.lastId;
  const newLast = String(chat[chat.length - 1]?.id ?? '');
  if (lastId === newLast && box.childElementCount) return;
  box.dataset.lastId = newLast;
  box.replaceChildren();
  if (!chat.length && emptyText) {
    const p = document.createElement('p');
    p.className = 'muted small center';
    p.textContent = emptyText;
    box.appendChild(p);
  }
  for (const m of chat) {
    const d = document.createElement('div');
    d.className = `msg ${m.from === 'me' ? 'me' : m.from === 'sys' ? 'sys' : ''}`;
    d.textContent = m.text;
    box.appendChild(d);
  }
  if (atBottom || chat[chat.length - 1]?.from === 'me') box.scrollTop = box.scrollHeight;
}

let audioCtx = null;
export function chime() {
  try {
    audioCtx ||= new AudioContext();
    const t = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(1320, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(t + 0.4);
  } catch { /* no audio */ }
}

export async function saveSettingsPatch(patch) {
  const { settings = {} } = await chrome.storage.local.get('settings');
  await chrome.storage.local.set({ settings: { ...settings, ...patch } });
}
