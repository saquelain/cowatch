// node tools/convert-mixamo.cjs <http base of the hold-still folder> [thief|guard]
//   -> writes assets/models/<name>.glb and <name>-clips.bin (both characters if no name is given)
// The page needs three.js 0.187.0 at /three/ and meshoptimizer 1.3.0 at /meshoptimizer/ on the same server
// (see convert-mixamo.html). The thief's clips are mixamo/*.fbx, the guard's mixamo/guard/*.fbx.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const here = path.join(__dirname, '..');
const base = process.argv[2] || 'http://localhost:8777/games/hold-still/';
const which = process.argv[3] ? [process.argv[3]] : ['thief', 'guard'];
const SRC = { thief: ['mixamo', 'thief.fbx'], guard: ['mixamo/guard', 'guard.fbx'] };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await b.newPage();
  p.on('pageerror', e => console.log('page error:', e.message));
  p.on('console', m => { if (m.type() !== 'log') console.log(m.type(), m.text()); });
  await p.goto(base + 'tools/convert-mixamo.html');
  await p.waitForFunction(() => window.ready);
  for (const w of which) {
    const [dir, model] = SRC[w];
    const files = fs.readdirSync(path.join(here, dir)).filter(f => /\.fbx$/i.test(f) && f !== model).sort();
    const res = await p.evaluate(([w, f]) => window.run(w, f), [w, files]);
    console.log(w + ':\n' + res.log.join('\n'));
    for (const [k, name] of [['glb', w + '.glb'], ['anim', w + '-clips.bin']]) {
      const out = path.join(here, 'assets/models', name);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, Buffer.from(res[k], 'base64'));
      console.log('wrote', out, (fs.statSync(out).size / 1024).toFixed(0), 'KB');
    }
  }
  await b.close();
})();
