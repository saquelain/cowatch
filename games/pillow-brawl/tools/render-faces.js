/* Renders the picture sheets. Needs a server on the folder above games/: node tools/render-faces.js http://localhost:8777/games/pillow-brawl/tools/render-faces.html
   and node tools/render-faces.js http://localhost:8777/games/pillow-brawl/tools/render-beds.html beds.webp */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(process.argv[2]); await p.waitForFunction('window.done', null, { timeout: 120000 });
  const u = await p.evaluate(() => document.querySelector('body > canvas').toDataURL('image/webp', 0.86)); const f = path.join(__dirname, '../assets', process.argv[3] || 'faces.webp'); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(f, fs.statSync(f).size); await b.close(); })();
