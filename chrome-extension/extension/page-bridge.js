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

  // The title's name, from the player's metadata: the on-screen title only exists while
  // Netflix's controls are showing. Undocumented, so every step is optional.
  function netflixTitle() {
    try {
      const id = (location.pathname.match(/\/watch\/(\d+)/) || [])[1];
      if (!id) return null;
      const md = window.netflix.appContext.state.playerApp.getState().videoPlayer.videoMetadata[id];
      const v = md && md.getVideo && md.getVideo();
      if (!v) return null;
      const show = String(v.getTitle() || '').trim();
      if (!show) return null;
      let episode = '';
      try {
        if (v.isEpisodic && v.isEpisodic()) {
          const n = v.getEpisodeNumber && v.getEpisodeNumber();
          const t = v.getEpisodeTitle && String(v.getEpisodeTitle() || '').trim();
          episode = [n ? `E${n}` : '', t ? `“${t}”` : ''].filter(Boolean).join(' ');
        }
      } catch { /* show name only */ }
      return { id, title: (episode ? `${show} · ${episode}` : show).slice(0, 200) };
    } catch {
      return null;
    }
  }

  let lastMeta = '';
  setInterval(() => {
    const meta = netflixTitle();
    const key = meta ? meta.id + '|' + meta.title : '';
    if (!meta || key === lastMeta) return;
    lastMeta = key;
    window.postMessage({ cowatch: 'meta', ...meta }, '*');
  }, 1000);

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
