// 포탑이 언제 무너지는지: node scripts/arena-towers.mjs [판 수=48]  (컴퓨터끼리 붙인 판에서 첫 포탑, 자리별 무너진 때, 판 길이)
import { createServer } from 'vite'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const file = fileURLToPath(import.meta.url), n = +(process.argv[2] ?? 48), w = process.argv[3], MAPS = ['horizon', 'sylvan', 'glacia', 'stellar', 'solis'];
if (w === undefined) {
  const out = (await Promise.all([0, 1, 2, 3].map((i) => new Promise((ok) => { let s = ''; const p = spawn('node', [file, n, i]); p.stdout.on('data', (d) => { s += d; }); p.stderr.pipe(process.stderr); p.on('close', () => ok(s)); })))).join('').split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
  const mid = (l) => { l.sort((a, b) => a - b); return l.length ? `${(l[l.length >> 1] / 60).toFixed(1)}분(${(l[Math.floor(l.length * 0.1)] / 60).toFixed(1)}~${(l[Math.floor(l.length * 0.9)] / 60).toFixed(1)}, ${l.length})` : '-'; };
  for (const m of MAPS) { const R = out.filter((r) => r.m === m); console.log(m.padEnd(8), '첫 포탑', mid(R.flatMap((r) => (r.f[0] ? [r.f[0][0]] : []))), '| 바깥', mid(R.flatMap((r) => r.f.filter((x) => x[1] === 0).map((x) => x[0]))), '| 안쪽', mid(R.flatMap((r) => r.f.filter((x) => x[1] === 1).map((x) => x[0]))), '| 본진 앞', mid(R.flatMap((r) => r.f.filter((x) => x[1] === 2).map((x) => x[0]))), '| 판', mid(R.map((r) => r.t))); }
} else {
  const v = await createServer({ cacheDir: '/tmp/arena-towers-' + w, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true } });
  const S = await v.ssrLoadModule('/src/arena/sim.ts'), H = await v.ssrLoadModule('/src/arena/heroes.ts');
  for (let g = +w; g < n; g += 4) {
    let sd = g * 7919 + 13; const r = () => ((sd = Math.imul(sd ^ sd >>> 13, 0x5bd1e995) + 0x6d2b79f5 | 0) >>> 0) / 4294967296, pool = [...H.HERO_KEYS].map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), m = MAPS[(g >> 2) % 4];
    const a = S.createArena({ hero: pool[0], seed: 77 + g * 91, auto: true, level: 'normal', map: m, rule: 'std', teams: { player: pool.slice(0, 3), enemy: pool.slice(3, 6) } }), f = [], tier = (u) => a.info.get(u.uid)?.kind === 'tower' ? a.info.get(u.uid).tier : null;
    let up = a.b.units.filter((u) => tier(u) !== null).map((u) => [u, tier(u)]);
    while (!a.winner && a.b.time < 1800) { S.stepArena(a); up = up.filter(([u, k]) => u.hp > 0 || (f.push([Math.round(a.b.time), k]), false)); }
    process.stdout.write(JSON.stringify({ m, t: Math.round(a.b.time), f }) + '\n');
  }
  await v.close(); process.exit(0);
}
