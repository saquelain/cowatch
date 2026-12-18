// A normal tab can show Chrome's camera/mic prompt; the side panel and the hidden call page
// can't. Once allowed here, the whole extension may use them.
const text = document.getElementById('text');
const btn = document.getElementById('askBtn');
const preview = document.getElementById('preview');

async function ask() {
  btn.disabled = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    preview.srcObject = stream;
    preview.classList.remove('hidden');
    text.textContent = "All set! You look great. This tab will close in a moment: go back to CoWatch and start your watch party.";
    btn.classList.add('hidden');
    setTimeout(() => {
      stream.getTracks().forEach((t) => t.stop());
      window.close();
    }, 2500);
  } catch (e) {
    btn.disabled = false;
    text.textContent = e && e.name === 'NotFoundError'
      ? "No camera or microphone was found. You can still watch together, chat and react."
      : /by system/i.test(e?.message || '')
        ? "Your Mac isn't letting this browser use the camera or mic. Open System Settings › Privacy & Security › Camera and Microphone, switch this browser on, quit it (⌘Q), reopen it and try again."
        : "The browser blocked the camera or mic. Click the camera icon in the address bar to allow it, then try again.";
  }
}
btn.addEventListener('click', ask);
