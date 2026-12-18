// Every user-facing feature has its own on/off switch. The settings screen is generated
// from FEATURES, so adding an entry here is all it takes to get a toggle for it.

export const SECTIONS = [
  { id: 'call', title: 'Call' },
  { id: 'watch', title: 'Watching' },
  { id: 'fun', title: 'Chat & reactions' },
  { id: 'privacy', title: 'Privacy' },
];

export const FEATURES = [
  { id: 'videoCall', section: 'call', title: 'Video call', description: 'Share your camera and see your partner while you watch.', defaultOn: true },
  { id: 'voiceChat', section: 'call', title: 'Voice chat', description: 'Talk to each other through the microphone.', defaultOn: true },
  { id: 'selfPreview', section: 'call', title: 'Show my camera preview', description: 'Small mirror of your own camera in the corner.', defaultOn: true, parent: 'videoCall' },
  { id: 'playbackSync', section: 'watch', title: 'Playback sync', description: 'Play, pause and seek together with your partner.', defaultOn: true },
  { id: 'autoResync', section: 'watch', title: 'Auto re-sync', description: 'Quietly nudges playback back in sync if you drift apart.', defaultOn: true, parent: 'playbackSync' },
  { id: 'followTitles', section: 'watch', title: 'Open the same title', description: 'When your partner opens a movie or episode on Netflix, it opens for you too.', defaultOn: true, parent: 'playbackSync' },
  { id: 'onVideoToasts', section: 'watch', title: 'Show partner activity on the video', description: '“Sam paused”, chat and reactions appear over Netflix, also in full screen.', defaultOn: true },
  { id: 'textChat', section: 'fun', title: 'Text chat', description: 'Send messages without pausing the movie.', defaultOn: true },
  { id: 'reactions', section: 'fun', title: 'Emoji reactions', description: 'Send floating hearts, laughs and gasps.', defaultOn: true },
  { id: 'sounds', section: 'fun', title: 'Sound on new message', description: 'A soft chime when your partner messages while the panel is hidden.', defaultOn: true },
  { id: 'codeExpiry', section: 'privacy', title: 'Codes expire after 10 minutes', description: 'Unused one-time codes stop working automatically.', defaultOn: true },
];

export const DEFAULT_SIGNALING_HOST = '0.peerjs.com';
export const DEFAULT_STUN = 'stun:stun.l.google.com:19302';

/** Where the video call sits on the Netflix page. */
export const DOCK_LAYOUTS = [
  { id: 'right', title: 'Sidebar on the right', description: 'The movie plays in the space next to it.' },
  { id: 'left', title: 'Sidebar on the left', description: 'The movie plays in the space next to it.' },
  { id: 'bars', title: 'Cameras only, above the movie', description: 'Just your faces, in the black band above a widescreen movie (or below it). The buttons show when you move the mouse.' },
  { id: 'float', title: 'Floating window', description: 'A small call window over the movie that you can drag anywhere. The buttons show when you move the mouse.' },
  { id: 'hidden', title: 'Hidden', description: 'Only in this panel (you still hear each other).' },
];

/** How the two cameras are arranged, in the sidebar, the floating window and the panel. */
export const VIDEO_LAYOUTS = [
  { id: 'corner', title: 'My camera in the corner', description: 'Your partner fills the video; you’re a small picture in the corner.' },
  { id: 'stacked', title: 'Both cameras, one above the other', description: 'Your partner on top and you below, the same size.' },
];

export function defaultSettings() {
  return {
    features: Object.fromEntries(FEATURES.map((f) => [f.id, f.defaultOn])),
    dockLayout: 'right',
    videoLayout: 'corner',
    displayName: '',
    signalingHost: DEFAULT_SIGNALING_HOST,
    stunUrl: DEFAULT_STUN,
    turnUrl: '',
    turnUser: '',
    turnPassword: '',
  };
}

/** Fills in anything missing (e.g. a feature added in a later version). */
export function withDefaults(stored) {
  const d = defaultSettings();
  const s = { ...d, ...(stored || {}) };
  s.features = { ...d.features, ...(stored?.features || {}) };
  if (!DOCK_LAYOUTS.some((l) => l.id === s.dockLayout)) s.dockLayout = d.dockLayout;
  if (!VIDEO_LAYOUTS.some((l) => l.id === s.videoLayout)) s.videoLayout = d.videoLayout;
  return s;
}

export function isOn(settings, id) {
  const v = settings.features?.[id];
  return v === undefined ? FEATURES.find((f) => f.id === id)?.defaultOn ?? false : !!v;
}

/** Features whose parent is off are effectively off too. */
export function enabled(settings, id) {
  const f = FEATURES.find((x) => x.id === id);
  if (!f) return false;
  return isOn(settings, id) && (!f.parent || enabled(settings, f.parent));
}

export function iceServers(settings) {
  const list = [];
  if (settings.stunUrl?.trim()) list.push({ urls: settings.stunUrl.trim() });
  if (settings.turnUrl?.trim()) {
    list.push({ urls: settings.turnUrl.trim(), username: settings.turnUser || undefined, credential: settings.turnPassword || undefined });
  }
  return list;
}
