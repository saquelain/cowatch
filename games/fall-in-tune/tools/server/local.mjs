/* The leaderboard server on this computer, for tests: node tools/server/local.mjs [port] [file]
 * Then open the game with ?server=http://localhost:<port>. D1 is SQLite, so Node's own SQLite stands in for it. */
import http from 'node:http'; import { DatabaseSync } from 'node:sqlite'; import worker from './worker.js';
export function d1(file = ':memory:') {
  const db = new DatabaseSync(file), st = (sql, a = []) => ({ bind: (...b) => st(sql, b), exec: () => { const s = db.prepare(sql), g = /\?\d/.test(sql) ? [Object.fromEntries(a.map((v, i) => ['?' + (i + 1), v]))] : a; return /^\s*SELECT/i.test(sql) ? { results: s.all(...g).map(r => ({ ...r })) } : (s.run(...g), { results: [] }); }, async all() { return this.exec(); }, async first() { return this.exec().results[0] ?? null; }, async run() { return this.exec(); } });
  return { raw: db, prepare: s => st(s), async batch(L) { db.exec('BEGIN'); try { const r = L.map(s => s.exec()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
if (process.argv[1]?.endsWith('local.mjs')) { const env = { DB: d1(process.argv[3]) }, port = +process.argv[2] || 8791; http.createServer(async (q, a) => { let b = ''; for await (const c of q) b += c; const r = await worker.fetch(new Request('http://localhost' + q.url, { method: q.method, headers: q.headers, body: b || undefined }), env); a.writeHead(r.status, Object.fromEntries(r.headers)); a.end(await r.text()); }).listen(port, () => console.log('leaderboard on ' + port)); }
