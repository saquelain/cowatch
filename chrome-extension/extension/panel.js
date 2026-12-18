// The CoWatch side panel: create/join, settings, and the call controls. The call itself runs
// in the engine (engine.js), so this panel can be closed while you watch: the sidebar on the
// Netflix page keeps showing your partner.
import { normalizeCode, formatCode } from './lib/pairing.js';
import { formatTime } from './lib/protocol.js';
import { FEATURES, SECTIONS, DOCK_LAYOUTS, VIDEO_LAYOUTS, withDefaults, enabled, isOn } from './lib/settings.js';
import { connectToEngine, showStream, EMOJIS, floatEmoji, renderChat, chime, saveSettingsPatch } from './lib/ui-client.js';

const $ = (id) => document.getElementById(id);

let settings = withDefaults(null);
let settingsOpen = false;
let S = null; // latest snapshot from the engine
const on = (id) => enabled(settings, id);

const engine = connectToEngine({
  role: 'panel',
  video: true,
  ensureEngine: true,
  onSnapshot: (state) => { S = state; render(); },
  onEvent: (e) => {
    if (e.type === 'react') floatEmoji($('panelFloats'), e.emoji);
    else if (e.type === 'snack') snack(e.text);
    else if (e.type === 'error') showHomeError(e.text);
    else if (e.type === 'chime' && document.hidden && on('sounds')) chime();
  },
  onTrack: (slot, stream) => {
    showStream(slot === 'partner' ? $('remoteVideo') : $('localVideo'), stream);
  },
});

// ==================================================================== settings

async function loadSettings() {
  const { settings: stored } = await chrome.storage.local.get('settings');
  settings = withDefaults(stored);
}
async function saveSettings() {
  await chrome.storage.local.set({ settings });
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) {
    settings = withDefaults(changes.settings.newValue);
    renderSettings();
    render();
    checkPermissions();
  }
});

// ==================================================================== rendering

function render() {
  const phase = S?.phase || 'home';
  const current = settingsOpen ? 'settings' : phase;
  for (const v of ['home', 'hosting', 'connecting', 'connected', 'ended', 'settings']) $(v).classList.toggle('hidden', v !== current);
  $('settingsBtn').classList.toggle('hidden', settingsOpen);
  if (!S) return;
  if (current === 'home' && document.activeElement !== $('nameInput')) $('nameInput').value = settings.displayName;
  if (current === 'hosting') {
    $('codeText').textContent = formatCode(S.code || '');
    renderExpiry();
  }
  if (current === 'connecting') $('connectingText').textContent = S.connectingText;
  if (current === 'ended') $('endedText').textContent = S.endedText;
  if (current === 'connected') {
    renderStage();
    renderNow();
    renderChat($('messages'), S.chat, 'Say hi 👋 — messages also show next to the movie.');
    $('reactionsRow').classList.toggle('hidden', !on('reactions'));
    $('chatBox').classList.toggle('hidden', !on('textChat'));
    const docked = settings.dockLayout !== 'hidden';
    $('dockHint').classList.toggle('hidden', !docked || !S.now || S.now.openNetflix);
    const where = settings.dockLayout === 'float' ? 'Your call also floats over Netflix.'
      : settings.dockLayout === 'bars' ? 'Your cameras also show above the movie on Netflix.'
      : `Your call also shows in a sidebar on the ${settings.dockLayout} of Netflix.`;
    $('dockHint').textContent = `${where} You can close this panel: the call keeps going.`;
  }
}

function renderExpiry() {
  if (!S?.expiresAt || !on('codeExpiry')) {
    $('expiryText').textContent = 'The code works once.';
    return;
  }
  $('expiryText').textContent = `Works once · expires in ${formatTime(Math.max(0, S.expiresAt - Date.now()))}`;
}
setInterval(() => { if (S?.phase === 'hosting') renderExpiry(); }, 1000);

function renderStage() {
  $('partnerNameText').textContent = S.partnerName;
  $('remoteInitial').textContent = (S.partnerName.trim()[0] || '?').toUpperCase();
  const showAvatar = !S.partnerCam || !S.partnerVideo;
  $('remoteAvatar').classList.toggle('hidden', !showAvatar);
  $('remoteCamOff').textContent = S.partnerCam ? (S.partnerVideo ? '' : 'No camera') : 'Camera off';
  $('partnerMicOff').classList.toggle('hidden', S.partnerMic);
  const showMe = on('selfPreview') && S.camOn && S.hasCam;
  $('localVideo').classList.toggle('hidden', !showMe);
  document.body.classList.toggle('videos-stacked', settings.videoLayout === 'stacked' && showMe);
  $('reconnecting').classList.toggle('hidden', !S.reconnecting);

  const mic = $('micBtn');
  mic.disabled = !S.hasMic;
  mic.classList.toggle('off', S.hasMic && !S.micOn);
  mic.querySelector('.ico').textContent = S.hasMic && S.micOn ? '🎙️' : '🔇';
  mic.querySelector('.lbl').textContent = !S.hasMic ? 'No mic' : S.micOn ? 'Mic on' : 'Muted';
  const cam = $('camBtn');
  cam.disabled = !S.hasCam;
  cam.classList.toggle('off', S.hasCam && !S.camOn);
  cam.querySelector('.lbl').textContent = !S.hasCam ? 'No camera' : S.camOn ? 'Camera on' : 'Camera off';
  const pipOk = document.pictureInPictureEnabled && !showAvatar;
  $('pipBtn').classList.toggle('hidden', !pipOk);
  $('pip2Btn').disabled = !pipOk;

  const note = $('mediaNote');
  if (S.mediaNote) {
    note.textContent = S.mediaNote.text;
    if (S.mediaNote.allow) {
      const b = document.createElement('button');
      b.className = 'btn small';
      b.textContent = 'Allow';
      b.onclick = () => openPermissionPage(!!S.camProblem);
      note.appendChild(b);
    }
  }
  note.classList.toggle('hidden', !S.mediaNote);
}

function renderNow() {
  const n = S.now;
  if (!n) return;
  $('nowLabel').textContent = n.label;
  $('nowLabel').classList.toggle('warn', n.warn);
  $('nowTitle').textContent = n.title;
  $('nowDetail').textContent = n.detail;
  $('openNetflixBtn').classList.toggle('hidden', !n.openNetflix);
  $('goPartnerBtn').classList.toggle('hidden', !n.goPartner);
  $('bringPartnerBtn').classList.toggle('hidden', !n.bringPartner);
}

let snackTimer = null;
function snack(text) {
  const s = $('snack');
  s.textContent = text;
  s.classList.remove('hidden');
  clearTimeout(snackTimer);
  snackTimer = setTimeout(() => s.classList.add('hidden'), 2600);
}

function showHomeError(text) {
  const e = $('homeError');
  e.textContent = text;
  e.classList.toggle('hidden', !text);
}

async function popOut() {
  try {
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else await $('remoteVideo').requestPictureInPicture();
  } catch (e) {
    snack(`Couldn't pop out the video${e?.message ? `: ${e.message}` : ''}`);
  }
}

// ==================================================================== settings view

function radioList(el, key, options) {
  el.replaceChildren();
  for (const l of options) {
    const row = document.createElement('label');
    row.className = 'toggle';
    row.innerHTML = `<span class="txt"><b></b><small></small></span><input type="radio" name="${key}" />`;
    row.querySelector('b').textContent = l.title;
    row.querySelector('small').textContent = l.description;
    const input = row.querySelector('input');
    input.value = l.id;
    input.checked = settings[key] === l.id;
    input.addEventListener('change', () => { if (input.checked) saveSettingsPatch({ [key]: l.id }); });
    el.appendChild(row);
  }
}

function renderSettings() {
  radioList($('layoutList'), 'dockLayout', DOCK_LAYOUTS);
  radioList($('videoLayoutList'), 'videoLayout', VIDEO_LAYOUTS);

  const list = $('featureList');
  list.replaceChildren();
  for (const section of SECTIONS) {
    const h = document.createElement('h3');
    h.className = 'section-title';
    h.textContent = section.title;
    list.appendChild(h);
    for (const f of FEATURES.filter((x) => x.section === section.id)) {
      const parentOff = f.parent && !enabled(settings, f.parent);
      const row = document.createElement('label');
      row.className = `toggle${parentOff ? ' disabled' : ''}`;
      row.innerHTML = '<span class="txt"><b></b><small></small></span><span class="switch"><input type="checkbox" /><i></i></span>';
      row.querySelector('b').textContent = f.title;
      row.querySelector('small').textContent = f.description;
      const input = row.querySelector('input');
      input.dataset.feature = f.id;
      input.checked = isOn(settings, f.id);
      input.disabled = !!parentOff;
      input.addEventListener('change', () => {
        settings.features[f.id] = input.checked;
        saveSettings();
      });
      list.appendChild(row);
    }
  }
  const fields = [['sigInput', 'signalingHost'], ['stunInput', 'stunUrl'], ['turnInput', 'turnUrl'], ['turnUserInput', 'turnUser'], ['turnPassInput', 'turnPassword']];
  for (const [id, key] of fields) {
    const el = $(id);
    if (document.activeElement !== el) el.value = settings[key] || '';
    el.onchange = () => {
      settings[key] = el.value.trim();
      if (key === 'signalingHost' && !settings[key]) settings[key] = withDefaults(null).signalingHost;
      saveSettings();
    };
  }
}

// ==================================================================== camera/mic permission
// The engine is a hidden page and can't ask for the camera itself, so the first time we
// open a normal tab that asks once for the whole extension.

/** fix: the call is on and its camera was refused, so the tab turns it back on. */
function openPermissionPage(fix = false) {
  chrome.tabs.create({ url: chrome.runtime.getURL(fix === true ? 'permission.html?fix=1' : 'permission.html') });
}

const watched = new Set();
let permNeeded = null;
async function checkPermissions() {
  const wanted = [];
  if (on('videoCall')) wanted.push('camera');
  if (on('voiceChat')) wanted.push('microphone');
  let needs = false;
  for (const name of wanted) {
    try {
      const st = await navigator.permissions.query({ name });
      if (st.state !== 'granted') needs = true;
      if (!watched.has(name)) {
        watched.add(name);
        st.addEventListener('change', checkPermissions);
      }
    } catch { /* unknown permission name */ }
  }
  $('permCard').classList.toggle('hidden', !needs);
  // Just allowed in the permission tab: the engine turns the camera back on if it had failed.
  if (permNeeded && !needs) engine.cmd('mediaAllowed');
  permNeeded = needs;
}

// ==================================================================== wiring

function wire() {
  $('hostBtn').onclick = () => { showHomeError(''); engine.cmd('host'); };
  $('joinForm').onsubmit = (e) => { e.preventDefault(); showHomeError(''); engine.cmd('join', { code: $('codeInput').value }); };
  $('codeInput').addEventListener('input', () => {
    const c = normalizeCode($('codeInput').value);
    const formatted = c.length > 3 ? `${c.slice(0, 3)}-${c.slice(3)}` : c;
    if ($('codeInput').value !== formatted) $('codeInput').value = formatted;
  });
  let nameTimer = null;
  $('nameInput').addEventListener('input', () => {
    clearTimeout(nameTimer);
    nameTimer = setTimeout(() => saveSettingsPatch({ displayName: $('nameInput').value.trim() }), 300);
  });
  $('permBtn').onclick = openPermissionPage;
  $('copyBtn').onclick = async () => {
    try {
      await navigator.clipboard.writeText(formatCode(S.code));
      snack('Code copied. Send it to your partner.');
    } catch {
      snack('Select the code and copy it.');
    }
  };
  $('cancelHostBtn').onclick = () => engine.cmd('cancel');
  $('cancelJoinBtn').onclick = () => engine.cmd('cancel');
  $('endedBtn').onclick = () => engine.cmd('back');
  $('hangupBtn').onclick = () => engine.cmd('hangup');
  $('micBtn').onclick = () => engine.cmd('mic');
  $('camBtn').onclick = () => engine.cmd('cam');
  $('pipBtn').onclick = popOut;
  $('pip2Btn').onclick = popOut;
  $('openNetflixBtn').onclick = () => engine.cmd('openNetflix');
  $('goPartnerBtn').onclick = () => engine.cmd('goPartner');
  $('bringPartnerBtn').onclick = () => engine.cmd('bringPartner');
  $('chatForm').onsubmit = (e) => {
    e.preventDefault();
    engine.cmd('chat', { text: $('chatInput').value });
    $('chatInput').value = '';
  };
  for (const emoji of EMOJIS) {
    const b = document.createElement('button');
    b.textContent = emoji;
    b.title = `Send ${emoji}`;
    b.onclick = () => engine.cmd('react', { emoji });
    $('reactionsRow').appendChild(b);
  }
  $('settingsBtn').onclick = () => { settingsOpen = true; renderSettings(); render(); };
  $('settingsDone').onclick = () => { settingsOpen = false; render(); checkPermissions(); };
  document.addEventListener('click', () => {
    for (const v of [$('remoteVideo'), $('localVideo')]) if (v.srcObject && v.paused) v.play().catch(() => {});
  });
  window.addEventListener('focus', () => engine.cmd('pingTabs'));
}

async function init() {
  wire();
  await loadSettings();
  renderSettings();
  render();
  checkPermissions();
}

init();
