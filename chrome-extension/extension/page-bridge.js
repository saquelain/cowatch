// Runs in the Netflix page's own JavaScript world (manifest "world": "MAIN").
// Netflix's player breaks if you set <video>.currentTime directly, so play/pause/seek go
// through the player API the Netflix web app exposes, with the <video> element as a fallback.
(() => {
  if (window.__cowatchBridge) return;
  window.__cowatchBridge = true;

  function netflixPlayer() {
    try {
      const vp = window.netflix.appContext.state.playerApp.getAPI().videoPlayer;
      const ids = vp.getAllPlayerSessionIds() || [];
      const id = ids.find((i) => String(i).startsWith('watch')) || ids[ids.length - 1];
      return id ? vp.getVideoPlayerBySessionId(id) : null;
    } catch {
      return null;
    }
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || e.data.cowatch !== 'cmd') return;
    const { action, positionMs } = e.data;
    const p = netflixPlayer();
    const video = document.querySelector('video');
    let via = p ? 'netflix-api' : 'video';
    try {
      if (action === 'seek' && Number.isFinite(positionMs)) {
        if (p) p.seek(Math.max(0, Math.round(positionMs)));
        else if (video) video.currentTime = Math.max(0, positionMs / 1000);
      } else if (action === 'play') {
        if (p) p.play();
        else video?.play().catch(() => {});
      } else if (action === 'pause') {
        if (p) p.pause();
        else video?.pause();
      }
    } catch (err) {
      via = 'error:' + (err && err.message);
    }
    window.postMessage({ cowatch: 'ack', action, via }, '*');
  });
})();
