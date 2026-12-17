// Everything the two sides say to each other over the WebRTC data channel.
// Same JSON as the Android app's SyncMessage (discriminator "t").

export const MessageTypes = Object.freeze([
  'hello', 'load', 'unload', 'play', 'pause', 'seek', 'state', 'chat', 'react', 'media', 'bye',
]);

export const msg = {
  hello: (name, features) => ({ t: 'hello', name, features }),
  load: (title, url) => ({ t: 'load', title, url }),
  unload: () => ({ t: 'unload' }),
  play: (positionMs) => ({ t: 'play', positionMs: Math.round(positionMs) }),
  pause: (positionMs) => ({ t: 'pause', positionMs: Math.round(positionMs) }),
  seek: (positionMs) => ({ t: 'seek', positionMs: Math.round(positionMs) }),
  state: (positionMs, playing, sentAtMs = Date.now()) => ({
    t: 'state', positionMs: Math.round(positionMs), playing, sentAtMs,
  }),
  chat: (text) => ({ t: 'chat', text }),
  react: (emoji) => ({ t: 'react', emoji }),
  media: (cameraOn, micOn) => ({ t: 'media', cameraOn, micOn }),
  bye: () => ({ t: 'bye' }),
};

export function encode(message) {
  return JSON.stringify(message);
}

/** Returns null for anything that isn't a message we understand. */
export function decode(text) {
  let m;
  try {
    m = JSON.parse(text);
  } catch {
    return null;
  }
  if (!m || typeof m !== 'object' || !MessageTypes.includes(m.t)) return null;
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  switch (m.t) {
    case 'play':
    case 'pause':
    case 'seek':
      return num(m.positionMs) ? m : null;
    case 'state':
      return num(m.positionMs) && typeof m.playing === 'boolean' && num(m.sentAtMs) ? m : null;
    case 'chat':
      return typeof m.text === 'string' ? { t: 'chat', text: m.text.slice(0, 2000) } : null;
    case 'react':
      return typeof m.emoji === 'string' ? { t: 'react', emoji: m.emoji.slice(0, 16) } : null;
    case 'load':
      return typeof m.title === 'string' ? { t: 'load', title: m.title, url: typeof m.url === 'string' ? m.url : null } : null;
    default:
      return m;
  }
}

/** `https://www.netflix.com/watch/81234567?trackId=…` → "81234567"; anything else → null. */
export function netflixTitleId(url) {
  if (!url) return null;
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!/(^|\.)netflix\.com$/i.test(u.hostname)) return null;
  const m = u.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?watch\/(\d+)/i);
  return m ? m[1] : null;
}

export function netflixWatchUrl(titleId) {
  return `https://www.netflix.com/watch/${titleId}`;
}

export function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
