// A normal tab can show the browser's camera/mic prompt; the side panel and the hidden call page
// can't. Once allowed here, the whole extension may use them.
//
// Opened with ?fix=1 when the call's camera was refused mid-call: once allowed, the call turns
// its camera back on right away (while this tab's permission is active, even a short-lived one),
// and the tab offers CoWatch's site settings so it doesn't happen again.
const text = document.getElementById('text');
const btn = document.getElementById('askBtn');
const siteBtn = document.getElementById('siteBtn');
const preview = document.getElementById('preview');
const fix = new URLSearchParams(location.search).has('fix');

if (fix) {
  text.textContent = 'Your camera was switched off because the browser stopped letting CoWatch use it. Allow it again to turn it back on.';
}

async function ask() {
  btn.disabled = true;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  } catch (e) {
    btn.disabled = false;
    text.textContent = e && e.name === 'NotFoundError'
      ? 'No camera or microphone was found. You can still watch together, chat and react.'
      : /by system/i.test(e?.message || '')
        ? "Your Mac isn't letting this browser use the camera or mic. Open System Settings › Privacy & Security › Camera and Microphone, switch this browser on, quit it (⌘Q), reopen it and try again."
        : 'The browser blocked the camera or mic. Click the camera icon in the address bar to allow it, or set them to Allow in CoWatch’s site settings, then try again.';
    siteBtn.classList.remove('hidden');
    return;
  }
  preview.srcObject = stream;
  preview.classList.remove('hidden');
  btn.classList.add('hidden');

  // Let a call that's going on reopen its camera now, while this permission is surely active.
  let call = null;
  try {
    call = await chrome.runtime.sendMessage({ type: 'cowatch-media-allowed' });
  } catch { /* no call running */ }
  stream.getTracks().forEach((t) => t.stop());
  preview.classList.add('hidden');

  if (fix) {
    text.textContent = `${call?.cameraOn ? 'Your camera is back on in the call. ' : 'Allowed. '}So the browser doesn’t switch it off again, open CoWatch’s site settings and set Camera and Microphone to “Allow”.`;
    siteBtn.classList.remove('hidden');
    return;
  }
  text.textContent = 'All set! This tab will close in a moment: go back to CoWatch and start your watch party.';
  setTimeout(() => window.close(), 2500);
}

btn.addEventListener('click', ask);
siteBtn.addEventListener('click', () => {
  // chrome://settings also opens Brave's and Edge's own settings.
  chrome.tabs.create({ url: `chrome://settings/content/siteDetails?site=${encodeURIComponent(location.origin)}` });
});
