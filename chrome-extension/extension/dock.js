// The call inside the Netflix page: a sidebar next to the movie (left or right) or a small
// floating window. content.js decides where it sits and passes the mode in the URL hash.
import { withDefaults, enabled } from './lib/settings.js';
import { connectToEngine, showStream, EMOJIS, floatEmoji, renderChat, saveSettingsPatch } from './lib/ui-client.js';

const $ = (id) => document.getElementById(id);
let S = null;
let settings = withDefaults(null);
const on = (id) => enabled(settings, id);

function mode() {
  const h = location.hash.slice(1);
  return h === 'float' ? 'float' : 'side';
}
function applyMode() {
  document.body.classList.toggle('mode-float', mode() === 'float');
  document.body.classList.toggle('mode-side', mode() !== 'float');
}
window.addEventListener('hashchange', applyMode);
applyMode();

const engine = connectToEngine({
  role: 'dock',
  video: true,
  onSnapshot: (state) => { S = state; settings = withDefaults(state.settings); render(); },
  onEvent: (e) => { if (e.type === 'react') floatEmoji($('floats'), e.emoji); },
  onTrack: (slot, stream) => showStream(slot === 'partner' ? $('remoteVideo') : $('localVideo'), stream),
});

function render() {
  if (!S) return;
  const connected = S.phase === 'connected';
  $('partnerName').textContent = connected ? S.partnerName : 'CoWatch';
  $('dot').classList.toggle('warn', !connected || S.reconnecting);
  $('initial').textContent = (S.partnerName.trim()[0] || '?').toUpperCase();
  const showAvatar = !S.partnerCam || !S.partnerVideo;
  $('avatar').classList.toggle('hidden', !showAvatar);
  $('camOff').textContent = S.partnerCam ? (S.partnerVideo ? '' : 'No camera') : 'Camera off';
  $('partnerMicOff').classList.toggle('hidden', S.partnerMic);
  const showMe = on('selfPreview') && S.camOn && S.hasCam;
  $('localVideo').classList.toggle('hidden', !showMe);
  document.body.classList.toggle('videos-stacked', settings.videoLayout === 'stacked' && showMe);
  $('stackBtn').title = settings.videoLayout === 'stacked' ? 'Show my camera small in the corner' : 'Show both cameras one above the other';
  $('stageMsg').textContent = S.reconnecting ? 'Reconnecting…' : connected ? '' : 'Call ended';
  $('stageMsg').classList.toggle('hidden', !S.reconnecting && connected);

  const mic = $('micBtn');
  mic.disabled = !S.hasMic;
  mic.classList.toggle('off', S.hasMic && !S.micOn);
  mic.querySelector('.ico').textContent = S.hasMic && S.micOn ? '🎙️' : '🔇';
  mic.querySelector('.lbl').textContent = !S.hasMic ? 'No mic' : S.micOn ? 'Mic on' : 'Muted';
  const cam = $('camBtn');
  cam.disabled = !S.hasCam;
  cam.classList.toggle('off', S.hasCam && !S.camOn);
  cam.querySelector('.lbl').textContent = !S.hasCam ? 'No camera' : S.camOn ? 'Camera on' : 'Camera off';
  $('pipBtn').disabled = !document.pictureInPictureEnabled || showAvatar;

  const n = S.now;
  $('now').classList.toggle('hidden', !n);
  if (n) {
    $('nowLabel').textContent = n.label;
    $('nowLabel').classList.toggle('warn', n.warn);
    $('nowTitle').textContent = n.title;
    $('nowDetail').textContent = n.detail;
  }
  $('reactions').classList.toggle('hidden', !on('reactions'));
  $('chatBox').classList.toggle('hidden', !on('textChat'));
  renderChat($('messages'), S.chat, 'Say hi 👋');
}

// ---------------------------------------------------------------- controls

$('micBtn').onclick = () => engine.cmd('mic');
$('camBtn').onclick = () => engine.cmd('cam');
$('endBtn').onclick = () => engine.cmd('hangup');
$('pipBtn').onclick = async () => {
  try {
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else await $('remoteVideo').requestPictureInPicture();
  } catch { /* not allowed here */ }
};
$('stackBtn').onclick = () => saveSettingsPatch({ videoLayout: settings.videoLayout === 'stacked' ? 'corner' : 'stacked' });
$('swapBtn').onclick = () => saveSettingsPatch({ dockLayout: settings.dockLayout === 'left' ? 'right' : 'left' });
$('floatBtn').onclick = () => saveSettingsPatch({ dockLayout: 'float' });
$('dockBtn').onclick = () => saveSettingsPatch({ dockLayout: 'right' });
$('hideBtn').onclick = () => saveSettingsPatch({ dockLayout: 'hidden' });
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
  $('reactions').appendChild(b);
}
document.addEventListener('click', () => {
  for (const v of [$('remoteVideo'), $('localVideo')]) if (v.srcObject && v.paused) v.play().catch(() => {});
});

// ---------------------------------------------------------------- dragging the floating window
// The iframe can't move itself, so it tells the Netflix page (content.js) how far to move it.

let drag = null;
$('bar').addEventListener('pointerdown', (e) => {
  if (mode() !== 'float' || e.target.closest('button')) return;
  drag = { x: e.screenX, y: e.screenY };
  try { $('bar').setPointerCapture(e.pointerId); } catch { /* moves still arrive while the button is held */ }
});
$('bar').addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.screenX - drag.x;
  const dy = e.screenY - drag.y;
  drag = { x: e.screenX, y: e.screenY };
  window.parent.postMessage({ cowatch: 'dock-drag', dx, dy }, '*');
});
const endDrag = () => {
  if (!drag) return;
  drag = null;
  window.parent.postMessage({ cowatch: 'dock-drag-end' }, '*');
};
$('bar').addEventListener('pointerup', endDrag);
$('bar').addEventListener('pointercancel', endDrag);

// ---------------------------------------------------------------- keyboard
// After clicking in the call, keys go to this frame instead of Netflix: pass the two
// that matter while watching back to the movie.

document.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key === 'F' ? 'f' : e.key;
  if (key !== 'f' && key !== ' ') return;
  e.preventDefault();
  window.parent.postMessage({ cowatch: 'dock-key', key }, '*');
});
