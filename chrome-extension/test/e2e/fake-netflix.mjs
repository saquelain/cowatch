// A stand-in for netflix.com used by the end-to-end test: /browse and /watch/<id> pages with
// a <video> player and the same player API shape the extension uses. Chromium is pointed at it
// with --host-resolver-rules, so the extension's real manifest matches it unchanged.
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export function ensureFixtures(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const key = path.join(dir, 'key.pem');
  const cert = path.join(dir, 'cert.pem');
  if (!fs.existsSync(cert)) {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '30',
      '-subj', '/CN=www.netflix.com', '-addext', 'subjectAltName=DNS:www.netflix.com'], { stdio: 'ignore' });
  }
  const movie = path.join(dir, 'movie.webm');
  if (!fs.existsSync(movie)) {
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=480x270:rate=10:duration=600',
      '-c:v', 'libvpx', '-b:v', '90k', '-deadline', 'realtime', '-cpu-used', '8', movie]);
  }
  return { key, cert, movie };
}

const TITLES = { 1001: 'The Long Weekend', 1002: 'Northern Lights · S1:E2 “Thaw”' };

function page(title, body) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title><style>
    html,body{margin:0;background:#000;color:#eee;font:15px system-ui,sans-serif;height:100%}
    .watch-video{position:fixed;inset:0;background:#000}
    .watch-video video{width:100%;height:100%;object-fit:contain;display:block}
    .hud{position:absolute;left:0;right:0;bottom:0;padding:18px 24px;display:flex;gap:16px;align-items:center;
         background:linear-gradient(transparent,rgba(0,0,0,.8))}
    .hud h4{margin:0;font-size:18px}
    .hud button{background:none;border:1px solid #888;color:#eee;border-radius:6px;padding:4px 10px;cursor:pointer}
    .grid{display:flex;gap:16px;padding:40px}
    .grid a{display:block;width:220px;height:124px;border-radius:8px;background:linear-gradient(135deg,#334,#556);color:#fff;
            padding:12px;text-decoration:none;font-weight:600}
  </style></head><body>${body}</body></html>`;
}

export function startFakeNetflix({ port, key, cert, movie }) {
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const url = new URL(req.url, 'https://www.netflix.com');
    const watch = url.pathname.match(/^\/watch\/(\d+)/);
    if (url.pathname === '/media/movie.webm') {
      const size = fs.statSync(movie).size;
      const m = (req.headers.range || '').match(/bytes=(\d+)-(\d*)/);
      if (m) {
        const start = Number(m[1]);
        const end = m[2] ? Number(m[2]) : size - 1;
        res.writeHead(206, { 'Content-Type': 'video/webm', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
        fs.createReadStream(movie, { start, end }).pipe(res);
      } else {
        res.writeHead(200, { 'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes', 'Content-Length': size });
        fs.createReadStream(movie).pipe(res);
      }
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (watch) {
      const id = watch[1];
      res.end(page('Test player', `
        <div class="watch-video" data-uia="player">
          <video src="/media/movie.webm" autoplay muted playsinline></video>
          <div class="hud"><div data-uia="video-title"><h4>${TITLES[id] || 'Title ' + id}</h4></div>
            <span style="flex:1"></span><button data-uia="control-fullscreen-enter">Full screen</button></div>
        </div>
        <script>
          // Same shape as the real player API; records seeks so the test can check them.
          window.__seeks = [];
          const v = () => document.querySelector('video');
          const player = {
            seek(ms) { window.__seeks.push(ms); v().currentTime = ms / 1000; },
            play() { v().play(); }, pause() { v().pause(); },
            getCurrentTime() { return v().currentTime * 1000; }, isPaused() { return v().paused; },
          };
          window.netflix = { appContext: { state: { playerApp: { getAPI: () => ({ videoPlayer: {
            getAllPlayerSessionIds: () => ['watch-${id}'], getVideoPlayerBySessionId: () => player } }) } } } };
          document.querySelector('[data-uia="control-fullscreen-enter"]').onclick = () =>
            document.querySelector('.watch-video').requestFullscreen();
        </script>`));
    } else {
      res.end(page('Browse', `<div class="grid">${Object.entries(TITLES).map(([id, t]) => `<a href="/watch/${id}">${t}</a>`).join('')}</div>`));
    }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}
