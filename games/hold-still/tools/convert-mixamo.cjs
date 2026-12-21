// node tools/convert-mixamo.cjs <http base of the hold-still folder> -> writes assets/models/thief.glb and thief-clips.bin
// The page needs three.js 0.187.0 reachable at /three/ on the same server (see convert-mixamo.html).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const here = path.join(__dirname, '..');
const base = process.argv[2] || 'http://localhost:8777/games/hold-still/';
const files = fs.readdirSync(path.join(here, 'mixamo')).filter(f => /\.fbx$/i.test(f) && f !== 'thief.fbx').sort();
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await b.newPage();
  p.on('pageerror', e => console.log('page error:', e.message));
  p.on('console', m => { if (m.type() !== 'log') console.log(m.type(), m.text()); });
  await p.goto(base + 'tools/convert-mixamo.html');
  await p.waitForFunction(() => window.ready);
  const res = await p.evaluate(f => window.run(f), files);
  console.log(res.log.join('\n'));
  for (const [k, name] of [['glb', 'thief.glb'], ['anim', 'thief-clips.bin']]) {
    const out = path.join(here, 'assets/models', name);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(res[k], 'base64'));
    console.log('wrote', out, (fs.statSync(out).size / 1024).toFixed(0), 'KB');
  }
  await b.close();
})();
