// 사령관·교리 비교 모의전. 이미 끝난 판은 건너뛰므로 멈췄다 이어 돌릴 수 있다.
//   node scripts/sim/sweep.mjs --list <list.json>                  작전·사령관·교리 목록
//   node scripts/sim/sweep.mjs <결과.jsonl> <일감.json> [일꾼 수]   일감 = [{cmd, doc?, mission, seed, level?, diff?}]
import { createServer } from 'vite';
import { fork } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const me = fileURLToPath(import.meta.url), root = resolve(dirname(me), '../..');
const [, , a, b, c] = process.argv;
if (a === '--worker' || a === '--list') {
  const vite = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true } });
  const m = await vite.ssrLoadModule('/scripts/sim/sweep.ts');
  if (a === '--list') writeFileSync(b, JSON.stringify({ mis: m.MIS, cmds: m.CMDS }, null, 1));
  else {
    const [k, n] = process.env.K.split('/').map(Number);
    const done = new Set(existsSync(b) ? readFileSync(b, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).k) : []);
    for (const j of JSON.parse(readFileSync(c, 'utf8')).filter((_, i) => i % n === k)) {
      if (done.has(m.key(j))) continue;
      let r;
      try { r = m.play(j); } catch (e) { r = { k: m.key(j), ...j, err: String(e).slice(0, 200) }; }
      appendFileSync(b, JSON.stringify(r) + '\n');
    }
  }
  await vite.close(); process.exit(0);
}
const n = +(c ?? 4);
await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok) => fork(me, ['--worker', a, b], { env: { ...process.env, K: `${k}/${n}` } }).on('exit', ok))));
console.log('done');
