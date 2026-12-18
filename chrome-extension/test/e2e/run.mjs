// End-to-end test: two Chromium instances ("Alex" and "Sam") with the extension loaded, a local
// PeerJS server, and a stand-in for netflix.com. Pairs them with a code and checks the call,
// the in-page sidebar, title following, play/pause/seek sync, drift correction, chat and
// hanging up. Saves screenshots to test/e2e/out/.
//
//   npm run e2e            (SCREENSHOTS=1 also writes the README screenshots)
import { chromium } from 'playwright';
import { PeerServer } from 'peer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureFixtures, startFakeNetflix } from './fake-netflix.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const extDir = path.join(root, 'extension');
const out = path.join(here, 'out');
const shotsDir = path.join(root, 'screenshots');
const WRITE_SHOTS = !!process.env.SCREENSHOTS;
const NETFLIX_PORT = 8443;
const PEER_PORT = 9000;

let failures = 0;
function step(name) {
  console.log(`\n▶ ${name}`);
}
function ok(cond, what) {
  if (cond) console.log(`  ✓ ${what}`);
  else {
    failures++;
    console.log(`  ✗ ${what}`);
  }
}
async function waitFor(fn, what, timeout = 15000) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    try {
      last = await fn();
      if (last) {
        ok(true, what);
        return last;
      }
    } catch (e) {
      last = e.message;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  ok(false, `${what} (last: ${JSON.stringify(last)})`);
  return null;
}

async function launch(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `cowatch-${name}-`));
  const ctx = await chromium.launchPersistentContext(dir, {
    channel: 'chromium',
    headless: true,
    ignoreHTTPSErrors: true,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: WRITE_SHOTS ? 2 : 1,
    args: [
      `--disable-extensions-except=${extDir}`,
      `--load-extension=${extDir}`,
      `--host-resolver-rules=MAP www.netflix.com 127.0.0.1:${NETFLIX_PORT}`,
      '--ignore-certificate-errors',
      '--no-proxy-server', // everything in this test is local
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
      '--remote-debugging-port=0', // to reach the extension's hidden engine page
    ],
  });
  let sw = ctx.serviceWorkers()[0];
  if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const extId = new URL(sw.url()).host;
  await sw.evaluate(async (port) => {
    await chrome.storage.local.set({ settings: { signalingHost: `ws://127.0.0.1:${port}`, stunUrl: '' } });
  }, PEER_PORT);
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => console.log(`  [${name} page error] ${e.message}`));
    p.on('console', (m) => {
      if (m.type() === 'error' || (process.env.DEBUG && m.text().startsWith('[cowatch]'))) console.log(`  [${name} console] ${m.text()}`);
    });
  });
  return { name, ctx, sw, extId, dir };
}

/** A DevTools connection to a browser's CoWatch engine page (an offscreen document). */
async function engineDevTools(p) {
  const port = fs.readFileSync(path.join(p.dir, 'DevToolsActivePort'), 'utf8').split('\n')[0];
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = list.find((t) => t.url.includes('/engine.html'));
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let ids = 0;
  const waiting = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    waiting.get(d.id)?.(d.result);
    waiting.delete(d.id);
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    const id = ++ids;
    waiting.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
  /** Runs fn with `this` = every object of a class (e.g. MediaStreamTrack) in the engine page. */
  const onAll = async (className, fn) => {
    const proto = await send('Runtime.evaluate', { expression: `${className}.prototype` });
    const all = await send('Runtime.queryObjects', { prototypeObjectId: proto.result.objectId });
    const r = await send('Runtime.callFunctionOn', { objectId: all.objects.objectId, functionDeclaration: fn.toString(), returnByValue: true, awaitPromise: true });
    return r.result.value;
  };
  const evaluate = (expression) => send('Runtime.evaluate', { expression, returnByValue: true });
  return { onTracks: (fn) => onAll('MediaStreamTrack', fn), onAll, evaluate, close: () => ws.close() };
}

async function openPanel(p) {
  const panel = await p.ctx.newPage();
  await panel.setViewportSize({ width: 380, height: 760 });
  await panel.goto(`chrome-extension://${p.extId}/panel.html`);
  return panel;
}

const dockFrame = (page) => page.frames().find((f) => f.url().includes('/dock.html'));
const video = (page, expr) => page.evaluate(`(() => { const v = document.querySelector('video'); return ${expr}; })()`);

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const fx = ensureFixtures(out);
  const netflix = await startFakeNetflix({ port: NETFLIX_PORT, ...fx });
  const peer = PeerServer({ port: PEER_PORT, host: '127.0.0.1', path: '/' });
  const alex = await launch('alex');
  const sam = await launch('sam');

  try {
    step('Open Netflix and the panels');
    const alexTab = await alex.ctx.newPage();
    await alexTab.goto('https://www.netflix.com/watch/1001');
    const samTab = await sam.ctx.newPage();
    await samTab.goto('https://www.netflix.com/browse');
    if (process.env.DEBUG) {
      await alexTab.evaluate(() => localStorage.setItem('cowatchDebug', '1'));
      await samTab.evaluate(() => localStorage.setItem('cowatchDebug', '1'));
    }
    const alexPanel = await openPanel(alex);
    const samPanel = await openPanel(sam);
    await waitFor(() => alexPanel.isVisible('#hostBtn'), 'Alex sees "Create a code"');
    await alexPanel.fill('#nameInput', 'Alex');
    await samPanel.fill('#nameInput', 'Sam');
    await alexPanel.waitForTimeout(500);
    if (WRITE_SHOTS) await alexPanel.screenshot({ path: path.join(shotsDir, 'ext_01_home.png') });

    step('Pair with a one-time code');
    await alexPanel.click('#hostBtn');
    const code = await waitFor(async () => {
      const t = await alexPanel.textContent('#codeText');
      return /^[A-Z2-9]{3}-[A-Z2-9]{3}$/.test(t) ? t : null;
    }, 'Alex gets a code like K7P-Q2M');
    await alexPanel.waitForTimeout(300);
    if (WRITE_SHOTS) await alexPanel.screenshot({ path: path.join(shotsDir, 'ext_02_code.png') });
    await samPanel.fill('#codeInput', code.toLowerCase().replace('-', ' '));
    await samPanel.click('#joinBtn');
    await waitFor(() => alexPanel.isVisible('#connected'), 'Alex is connected', 25000);
    await waitFor(() => samPanel.isVisible('#connected'), 'Sam is connected', 25000);
    await waitFor(async () => (await samPanel.textContent('#partnerNameText')) === 'Alex', "Sam sees Alex's name");
    await waitFor(async () => (await alexPanel.textContent('#partnerNameText')) === 'Sam', "Alex sees Sam's name");

    step('Video call in the panel');
    await waitFor(() => samPanel.evaluate(() => document.getElementById('remoteVideo').videoWidth > 0), "Sam's panel shows Alex's camera");
    await waitFor(() => alexPanel.evaluate(() => document.getElementById('remoteVideo').videoWidth > 0), "Alex's panel shows Sam's camera");

    step('Sam follows Alex to the same title');
    await waitFor(() => /\/watch\/1001/.test(samTab.url()), 'Sam’s Netflix tab opened /watch/1001');
    await waitFor(async () => (await alexPanel.textContent('#nowLabel')) === 'Watching together', 'Alex: "Watching together"');
    await waitFor(async () => (await samPanel.textContent('#nowLabel')) === 'Watching together', 'Sam: "Watching together"');
    await waitFor(async () => /Alex opened “The Long Weekend”/.test(await samPanel.textContent('#messages')), 'Sam is told by name what Alex opened');
    await alexPanel.waitForTimeout(1500); // Sam's player has shown its title name by now
    ok(!/Sam opened/.test(await alexPanel.textContent('#messages')), 'following a title isn’t announced as Sam opening it');

    step('Call sidebar next to the movie');
    for (const [who, tab] of [['Alex', alexTab], ['Sam', samTab]]) {
      await waitFor(() => tab.evaluate(() => document.documentElement.classList.contains('cowatch-side')), `${who}: page is in sidebar layout`);
      const layout = await tab.evaluate(() => {
        const d = document.getElementById('cowatch-dock').getBoundingClientRect();
        const v = document.querySelector('video').getBoundingClientRect();
        return { dockLeft: d.left, dockWidth: d.width, videoRight: v.right, videoLeft: v.left, w: innerWidth };
      });
      ok(layout.dockWidth >= 260 && Math.round(layout.dockLeft + layout.dockWidth) === layout.w, `${who}: sidebar on the right (${Math.round(layout.dockWidth)}px)`);
      ok(layout.videoLeft >= 0 && layout.videoRight <= layout.dockLeft + 1, `${who}: movie fills the space to the left of it`);
      const frame = await waitFor(() => dockFrame(tab), `${who}: sidebar loaded`);
      await waitFor(() => frame.evaluate(() => document.getElementById('remoteVideo').videoWidth > 0), `${who}: sidebar shows the partner's camera`);
    }

    step('Play / pause / seek stay in sync');
    await alexTab.evaluate(() => document.querySelector('video').play());
    await samTab.evaluate(() => document.querySelector('video').play());
    await alexTab.waitForTimeout(1500);
    await alexTab.evaluate(() => document.querySelector('video').pause());
    await waitFor(() => video(samTab, 'v.paused'), 'Alex pauses → Sam pauses');
    await alexTab.evaluate(() => { document.querySelector('video').currentTime = 120; });
    await waitFor(async () => Math.abs((await video(samTab, 'v.currentTime')) - 120) < 1.5, 'Alex jumps to 2:00 → Sam jumps to 2:00');
    ok((await samTab.evaluate(() => window.__seeks)).some((ms) => Math.abs(ms - 120000) < 1500), 'Sam’s seek went through the Netflix player API');
    await samTab.evaluate(() => document.querySelector('video').play());
    await waitFor(() => video(alexTab, '!v.paused'), 'Sam presses play → Alex plays');

    step('Auto re-sync');
    await samTab.waitForTimeout(800);
    // Drift without any user action: play faster until the host's next state pulls Sam back.
    await samTab.evaluate(() => { window.__seeks.length = 0; document.querySelector('video').playbackRate = 4; });
    await waitFor(() => samTab.evaluate(() => window.__seeks.length > 0), 'Sam runs ahead and gets a quiet correction', 12000);
    await samTab.evaluate(() => { document.querySelector('video').playbackRate = 1; });
    await waitFor(async () => {
      const [a, s] = [await video(alexTab, 'v.currentTime'), await video(samTab, 'v.currentTime')];
      return Math.abs(a - s) < 2.5;
    }, 'Sam is pulled back to Alex’s position', 15000);

    step('Chat and reactions');
    await alexPanel.fill('#chatInput', 'popcorn ready? 🍿');
    await alexPanel.press('#chatInput', 'Enter');
    const samDock = dockFrame(samTab);
    await waitFor(async () => (await samDock.textContent('#messages')).includes('popcorn ready? 🍿'), 'Sam sees the message in the sidebar');
    await samDock.fill('#chatInput', 'yes!!');
    await samDock.press('#chatInput', 'Enter');
    await waitFor(async () => (await alexPanel.textContent('#messages')).includes('yes!!'), 'Sam replies from the sidebar → Alex sees it');
    await samDock.click('#reactions button >> nth=0');
    await waitFor(() => alexTab.evaluate(() => document.getElementById('cowatch-overlay').shadowRoot.querySelectorAll('.float').length > 0), 'Sam’s ❤️ floats over Alex’s movie');
    await alexTab.waitForTimeout(400);
    if (WRITE_SHOTS) await samTab.screenshot({ path: path.join(shotsDir, 'ext_03_sidebar_right.png') });

    step('Layouts: left sidebar and floating');
    const alexDock = dockFrame(alexTab);
    // Headless Chromium doesn't reliably route real clicks into the sidebar's cross-process
    // iframe after it moves, so the layout buttons are pressed from inside the frame.
    const press = (frame, sel) => frame.evaluate((q) => document.querySelector(q).click(), sel);
    await press(alexDock, '#swapBtn');
    await waitFor(() => alexTab.evaluate(() => document.getElementById('cowatch-dock').getBoundingClientRect().left === 0), 'swap → sidebar on the left');
    await waitFor(() => alexTab.evaluate(() => document.querySelector('video').getBoundingClientRect().left >= 259), 'movie moves to the right of it');
    if (WRITE_SHOTS) {
      await alexTab.waitForTimeout(500);
      await alexTab.screenshot({ path: path.join(shotsDir, 'ext_04_sidebar_left.png') });
    }
    await press(dockFrame(alexTab), '#floatBtn');
    await waitFor(async () => {
      const r = await alexTab.evaluate(() => {
        const d = document.getElementById('cowatch-dock').getBoundingClientRect();
        return { w: d.width, side: document.documentElement.classList.contains('cowatch-side'), vw: document.querySelector('video').getBoundingClientRect().width };
      });
      return r.w === 300 && !r.side && r.vw === 1280;
    }, 'float → small call window over a full-width movie');
    const before = await alexTab.evaluate(() => document.getElementById('cowatch-dock').getBoundingClientRect().left);
    // Drag the title bar (pointer events sent inside the frame, see above).
    await dockFrame(alexTab).evaluate(async () => {
      const bar = document.getElementById('bar');
      const ev = (type, x, y) => bar.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, screenX: x, screenY: y }));
      ev('pointerdown', 500, 500);
      for (let i = 1; i <= 8; i++) { ev('pointermove', 500 - i * 45, 500 - i * 30); await new Promise((r) => setTimeout(r, 16)); }
      ev('pointerup', 140, 260);
    });
    await waitFor(async () => (await alexTab.evaluate(() => document.getElementById('cowatch-dock').getBoundingClientRect().left)) < before - 200, 'floating window can be dragged');
    ok(await dockFrame(alexTab).evaluate(() => {
      const bar = document.getElementById('bar').getBoundingClientRect();
      const stage = document.getElementById('stage').getBoundingClientRect();
      return getComputedStyle(document.body).opacity === '1' && Math.round(bar.left) === 0 && Math.round(bar.width) === 300
        && Math.round(stage.width) === 300 && Math.round(stage.height) === 225;
    }), 'floating window is just the camera (300×225), with the title bar over it');
    if (WRITE_SHOTS) {
      await alexTab.waitForTimeout(800);
      await alexTab.screenshot({ path: path.join(shotsDir, 'ext_05_floating.png') });
    }
    await press(dockFrame(alexTab), '#dockBtn');
    await waitFor(() => alexTab.evaluate(() => document.documentElement.classList.contains('cowatch-side')), 'dock → back to the sidebar');

    step('Both cameras one above the other');
    const stacked = () => {
      const r = document.getElementById('remoteVideo').getBoundingClientRect();
      const m = document.getElementById('localVideo').getBoundingClientRect();
      return document.body.classList.contains('videos-stacked') && m.width > 200
        && Math.abs(m.top - r.bottom) <= 2 && Math.abs(m.left - r.left) <= 1
        && Math.abs(m.width - r.width) <= 1 && Math.abs(m.height - r.height) <= 3;
    };
    await press(dockFrame(alexTab), '#stackBtn');
    await waitFor(() => dockFrame(alexTab).evaluate(stacked), 'sidebar: partner on top, you below, the same size');
    await waitFor(() => alexPanel.evaluate(stacked), 'the panel follows the same setting');
    if (WRITE_SHOTS) {
      await alexTab.waitForTimeout(800);
      await alexTab.screenshot({ path: path.join(shotsDir, 'ext_07_stacked.png') });
    }
    await press(dockFrame(alexTab), '#floatBtn');
    await waitFor(async () => Math.round(await alexTab.evaluate(() => document.getElementById('cowatch-dock').getBoundingClientRect().height)) === 450, 'the floating window grows to fit both cameras');
    await waitFor(() => dockFrame(alexTab).evaluate(stacked), 'floating: both cameras stacked');

    step('Buttons fade out when the mouse rests');
    const buttonsShown = (frame) => frame.evaluate(() => ['bar', 'controls'].map((id) => getComputedStyle(document.getElementById(id) || document.querySelector('.' + id)).opacity).join());
    await alexTab.waitForTimeout(2800);
    await waitFor(async () => (await buttonsShown(dockFrame(alexTab))) === '0,0', 'after 2 s still: only the cameras show');
    await alexTab.mouse.move(500, 400);
    await alexTab.mouse.move(520, 410);
    await waitFor(async () => (await buttonsShown(dockFrame(alexTab))) === '1,1', 'moving the mouse over the movie brings the buttons back');

    step('Cameras only, above the movie');
    // A 16:10 laptop screen: a widescreen film leaves a black band of (800 − 1280 / 2.39) / 2 = 132px.
    await alexTab.setViewportSize({ width: 1280, height: 800 });
    await press(dockFrame(alexTab), '#barsBtn');
    const dockRect = () => alexTab.evaluate(() => {
      const d = document.getElementById('cowatch-dock').getBoundingClientRect();
      return { x: Math.round(d.left), y: Math.round(d.top), w: Math.round(d.width), h: Math.round(d.height), bottom: Math.round(d.bottom) };
    });
    await waitFor(async () => {
      const r = await dockRect();
      return r.y === 0 && r.h === 126 && r.w === 338 && r.x === 471;
    }, 'both cameras in a strip at the top centre, fitting the black band (338×126)');
    ok(await alexTab.evaluate(() => !document.documentElement.classList.contains('cowatch-side')
      && document.querySelector('video').getBoundingClientRect().width === 1280), 'the movie keeps the whole screen');
    await waitFor(() => dockFrame(alexTab).evaluate(() => {
      const r = document.getElementById('remoteVideo').getBoundingClientRect();
      const m = document.getElementById('localVideo').getBoundingClientRect();
      return document.body.classList.contains('mode-bars') && Math.abs(m.left - r.right) <= 2 && Math.abs(m.top - r.top) <= 1
        && Math.abs(m.width - r.width) <= 2 && Math.abs(m.height - r.height) <= 1;
    }), 'the two cameras sit side by side, the same size');
    await alexTab.waitForTimeout(2800);
    await waitFor(async () => (await buttonsShown(dockFrame(alexTab))) === '0,0', 'its buttons fade out too');
    if (WRITE_SHOTS) {
      // Show the stand-in movie the shape of a widescreen film, with its black bands.
      await alexTab.evaluate(() => { document.querySelector('video').style.clipPath = 'inset(132px 0)'; });
      await alexTab.waitForTimeout(400);
      await alexTab.screenshot({ path: path.join(shotsDir, 'ext_08_cameras_strip.png') });
      await alexTab.evaluate(() => { document.querySelector('video').style.clipPath = ''; });
    }
    await alexTab.mouse.move(600, 500);
    await waitFor(async () => (await buttonsShown(dockFrame(alexTab))) === '1,1', '…and come back with the mouse');
    const dragGrip = (dy) => dockFrame(alexTab).evaluate(async (d) => {
      const g = document.getElementById('grip');
      const ev = (type, y) => g.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, screenX: 300, screenY: y }));
      ev('pointerdown', 300);
      for (let i = 1; i <= 4; i++) { ev('pointermove', 300 + (d * i) / 4); await new Promise((r) => setTimeout(r, 16)); }
      ev('pointerup', 300 + d);
    }, dy);
    await dragGrip(40);
    await waitFor(async () => (await dockRect()).h === 166, 'dragging the handle makes the cameras bigger');
    await dockFrame(alexTab).evaluate(() => document.getElementById('grip').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
    await waitFor(async () => (await dockRect()).h === 126, 'double-clicking it fits the black band again');
    await press(dockFrame(alexTab), '#edgeBtn');
    await waitFor(async () => {
      const r = await dockRect();
      return r.bottom === 800 && r.h === 126;
    }, '⤓ moves the cameras into the band below the movie');
    await press(dockFrame(alexTab), '#edgeBtn');
    await waitFor(async () => (await dockRect()).y === 0, '⤒ moves them back above it');
    await alexTab.bringToFront();
    await alexTab.click('[data-uia="control-fullscreen-enter"]');
    await waitFor(() => alexTab.evaluate(() => {
      const fs = document.fullscreenElement;
      const d = document.getElementById('cowatch-dock');
      return fs && fs !== document.documentElement && d.parentNode === fs && d.getBoundingClientRect().top === 0;
    }), 'Netflix’s own full screen keeps the cameras at the top');
    await alexTab.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    await waitFor(() => alexTab.evaluate(() => document.getElementById('cowatch-dock')?.parentNode === document.documentElement), 'leaving full screen puts the cameras back');
    await waitFor(() => dockFrame(alexTab)?.evaluate(() => document.body.classList.contains('mode-bars') && document.getElementById('remoteVideo').videoWidth > 0), '…showing the partner');
    await alexTab.setViewportSize({ width: 1280, height: 720 });
    await press(dockFrame(alexTab), '#dockBtn');
    await waitFor(() => alexTab.evaluate(() => document.documentElement.classList.contains('cowatch-side')), 'back to the sidebar');
    await press(dockFrame(alexTab), '#stackBtn');
    await waitFor(() => dockFrame(alexTab).evaluate(() => !document.body.classList.contains('videos-stacked')), '⇅ again: my camera back in the corner');

    step('Full screen keeps the sidebar');
    await alexTab.bringToFront();
    await alexTab.mouse.click(400, 300); // focus the movie
    await alexTab.keyboard.press('f');
    await waitFor(() => alexTab.evaluate(() => document.fullscreenElement === document.documentElement), '"f" makes the page full screen (not just the player)');
    ok(await alexTab.evaluate(() => getComputedStyle(document.getElementById('cowatch-dock')).display !== 'none'), 'sidebar still visible in full screen');
    ok(await alexTab.evaluate(() => document.getElementById('cowatch-dock').getBoundingClientRect().width >= 260), 'sidebar keeps its width in full screen');
    await alexTab.keyboard.press('f');
    await waitFor(() => alexTab.evaluate(() => !document.fullscreenElement), '"f" again leaves full screen');
    await alexTab.click('[data-uia="control-fullscreen-enter"]');
    await waitFor(() => alexTab.evaluate(() => document.fullscreenElement === document.documentElement), 'Netflix’s full-screen button is redirected too');
    await alexTab.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    await dockFrame(alexTab).evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })));
    await waitFor(() => video(alexTab, 'v.paused'), 'space in the sidebar pauses the movie');
    await waitFor(() => video(samTab, 'v.paused'), '…and Sam’s movie too');
    await dockFrame(alexTab).evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })));
    await waitFor(() => video(samTab, '!v.paused'), 'space again plays both');

    step('Sam opens another title → Alex follows');
    await samTab.goto('https://www.netflix.com/watch/1002');
    await waitFor(() => /\/watch\/1002/.test(alexTab.url()), 'Alex’s tab opened /watch/1002', 20000);
    await waitFor(async () => (await alexPanel.textContent('#nowTitle')).includes('Northern Lights'), 'Alex’s panel shows the new title');
    await waitFor(() => dockFrame(alexTab)?.evaluate(() => document.getElementById('remoteVideo').videoWidth > 0), 'call survives the page change (sidebar back with video)', 20000);
    if (WRITE_SHOTS) {
      await alexPanel.waitForTimeout(300);
      await alexPanel.screenshot({ path: path.join(shotsDir, 'ext_06_panel_connected.png') });
    }

    step('A camera that stops sending video is reopened');
    {
      const engine = await engineDevTools(alex);
      // The watchdog notices a stuck camera (on, but no new frames) from the browser's count of
      // frames the camera delivered.
      const cameraFrames = () => engine.onAll('RTCRtpSender', async function () {
        for (const sender of this) {
          if (sender.track?.kind !== 'video' || !/fake/i.test(sender.track.label)) continue;
          for (const r of (await sender.getStats()).values()) if (r.type === 'media-source' && typeof r.frames === 'number') return r.frames;
        }
        return -1;
      });
      const f1 = await cameraFrames();
      await alexPanel.waitForTimeout(1000);
      const f2 = await cameraFrames();
      ok(f1 >= 0 && f2 > f1, `the browser reports camera frames for the watchdog (${f1} → ${f2})`);
      // What happens when another app takes the camera: the track Alex is sending dies.
      const stopped = await engine.onTracks(function () {
        let n = 0;
        for (const t of this) if (t.kind === 'video' && t.readyState === 'live' && /fake/i.test(t.label)) { t.stop(); n++; }
        return n;
      });
      ok(stopped >= 1, "Alex's camera stops mid-call");
      await waitFor(() => engine.onTracks(function () {
        return [...this].some((t) => t.kind === 'video' && t.readyState === 'live' && /fake/i.test(t.label));
      }), "Alex's camera is opened again", 10000);
      const frames = () => samPanel.evaluate(() => document.getElementById('remoteVideo').getVideoPlaybackQuality().totalVideoFrames);
      await waitFor(async () => {
        const a = await frames();
        await samPanel.waitForTimeout(1000);
        return (await frames()) > a + 5;
      }, "Sam's picture of Alex is moving again", 15000);
      ok(!(await alexPanel.isVisible('#mediaNote')), 'no "camera stopped" warning once it works again');

      // Another browser holds the camera: turning it back on fails, and says why.
      await engine.evaluate(`window.__gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Could not start video source', 'NotReadableError'));`);
      await alexPanel.click('#camBtn'); // off
      await waitFor(async () => (await alexPanel.textContent('#camBtn .lbl')) === 'Camera off', 'Alex turns the camera off');
      await alexPanel.click('#camBtn'); // on: fails
      await waitFor(async () => /another app or browser is probably using it/.test(await alexPanel.textContent('#messages')), 'a camera that can’t be opened says why');
      ok((await alexPanel.textContent('#camBtn .lbl')) === 'Camera off', 'the button stays "Camera off"');
      ok(!(await alexPanel.isVisible('#mediaNote button')), 'no "Allow" button: allowing wouldn’t help');

      // The browser hasn't allowed CoWatch the camera: the panel offers "Allow".
      await engine.evaluate(`navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));`);
      await alexPanel.click('#camBtn');
      await waitFor(async () => /hasn’t allowed CoWatch to use the camera/.test(await alexPanel.textContent('#mediaNote')), 'a camera blocked by the browser says so in the panel');
      ok(await alexPanel.isVisible('#mediaNote button'), 'with an "Allow" button');
      ok(/\(NotAllowedError: Permission denied\)/.test(await alexPanel.textContent('#messages')), 'the chat shows the browser’s exact error');

      // Blocked by macOS: point to System Settings instead.
      await engine.evaluate(`navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied by system', 'NotAllowedError'));`);
      await alexPanel.click('#camBtn');
      await waitFor(async () => /System Settings › Privacy & Security/.test(await alexPanel.textContent('#mediaNote')), 'a camera blocked by macOS points to System Settings');

      // A short-lived permission ran out: the hidden call page's request is dismissed.
      await engine.evaluate(`navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission dismissed', 'NotAllowedError'));`);
      await alexPanel.click('#camBtn');
      await waitFor(() => alexPanel.isVisible('#mediaNote button'), 'a dismissed permission offers "Allow"');
      // The permission comes back once allowed in the tab.
      await engine.evaluate('navigator.mediaDevices.getUserMedia = window.__gum;');
      const permTabP = alex.ctx.waitForEvent('page');
      await alexPanel.click('#mediaNote button');
      const permTab = await permTabP;
      await permTab.waitForLoadState();
      ok(/permission\.html\?fix=1/.test(permTab.url()), 'Allow opens the permission tab');
      await permTab.click('#askBtn');
      await waitFor(async () => (await alexPanel.textContent('#camBtn .lbl')) === 'Camera on', 'once allowed, the call’s camera comes back on by itself');
      await waitFor(async () => /back on in the call/.test(await permTab.textContent('#text')), 'the tab says the camera is back on');
      ok(await permTab.isVisible('#siteBtn'), 'and offers CoWatch’s site settings, so it doesn’t happen again');
      await permTab.close();
      ok(!(await alexPanel.isVisible('#mediaNote')), 'and the camera note goes away');
      await waitFor(async () => {
        const a = await frames();
        await samPanel.waitForTimeout(1000);
        return (await frames()) > a + 5;
      }, 'and Sam sees Alex again', 15000);
      engine.close();
    }

    step('Mic / camera toggles reach the partner');
    await alexPanel.click('#camBtn');
    await waitFor(async () => (await samPanel.textContent('#remoteCamOff')) === 'Camera off', "Sam sees Alex's camera is off");
    await alexPanel.click('#camBtn');
    await alexPanel.click('#micBtn');
    await waitFor(() => samPanel.isVisible('#partnerMicOff'), "Sam sees Alex is muted");

    step('Closing the panel keeps the call going');
    await samPanel.close();
    await samTab.waitForTimeout(1500);
    ok(await samTab.evaluate(() => document.documentElement.classList.contains('cowatch-side')), 'Sam’s sidebar is still there');
    await alexPanel.fill('#chatInput', 'still here?');
    await alexPanel.press('#chatInput', 'Enter');
    await waitFor(async () => (await dockFrame(samTab).textContent('#messages')).includes('still here?'), 'messages still arrive');

    step('Hang up from the sidebar');
    await press(dockFrame(samTab), '#endBtn');
    await waitFor(async () => (await alexPanel.isVisible('#ended')) && (await alexPanel.textContent('#endedText')).includes('Sam ended'), 'Alex sees "Sam ended the watch party"');
    await waitFor(() => samTab.evaluate(() => !document.getElementById('cowatch-dock') && !document.documentElement.classList.contains('cowatch-side')), 'Sam’s page goes back to full width');
    await waitFor(() => alexTab.evaluate(() => !document.getElementById('cowatch-dock')), 'Alex’s sidebar is gone');

    step('Wrong code');
    await alexPanel.click('#endedBtn');
    const samPanel2 = await openPanel(sam);
    await samPanel2.fill('#codeInput', 'AAA-AAA');
    await samPanel2.click('#joinBtn');
    await waitFor(async () => (await samPanel2.isVisible('#ended')) && /No one is waiting/.test(await samPanel2.textContent('#endedText')), 'unknown code → "No one is waiting with that code"', 30000);
  } finally {
    await alex.ctx.close().catch(() => {});
    await sam.ctx.close().catch(() => {});
    netflix.close();
    peer.close?.();
  }
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
