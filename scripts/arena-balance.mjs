// 아레나 모의전: node scripts/arena-balance.mjs [판 수=24] [mirror|mix] [easy|normal|hard] [시작 번호=0]
// ARENA_MAP=sylvan·glacia·stellar·solis 를 앞에 붙이면 그 전장에서, ARENA_RULE=blitz·storm·duel 을 붙이면 그 규칙으로 잰다.
// ARENA_ONLY=janu,miro 를 붙이면 그 영웅을 한 판에 하나씩, 진영을 번갈아 넣는다 (적은 판으로 새 영웅을 잴 때).
// 시작 번호를 판 수보다 넓게 띄우면 다른 판들로 다시 잰다 (100에서 60판이면 다음은 160부터. 덜 띄우면 같은 판을 두 번 센다). 영웅마다 120번쯤 나와야(400판) 오차가 ±9% 안으로 든다.
// 컴퓨터끼리 붙여 진영·영웅별 승률과 판 길이를 본다. mix 는 양쪽 구성을 무작위로 뽑는다. 일꾼 넷이 나눠 돌린다.
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const file = fileURLToPath(import.meta.url), root = resolve(file, '../..');
const [n = '24', mode = 'mirror', level = 'normal', from = '0', worker] = process.argv.slice(2);
if (worker === undefined) {
  const W = 4, out = (await Promise.all(Array.from({ length: W }, (_, i) => new Promise((ok) => { let s = ''; const p = spawn('node', [file, n, mode, level, from, String(i)]); p.stdout.on('data', (d) => { s += d; }); p.stderr.pipe(process.stderr); p.on('close', () => ok(s)); })))).join('');
  const R = out.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)), t = R.map((r) => r.t).sort((a, b) => a - b), by = new Map();
  console.log(`${R.length}판, 아군 ${R.filter((r) => r.w === 'player').length}승, 길이(초) ${t[0]} / ${t[t.length >> 1]} / ${t[t.length - 1]}`);
  for (const r of R) for (const h of r.h) { const e = by.get(h.k) ?? { n: 0, w: 0, K: 0, D: 0, A: 0, d: 0, l: 0 }; e.n++; e.w += h.s === r.w; for (const k of 'KDAdl') e[k] += h[k]; by.set(h.k, e); }
  for (const [k, e] of [...by].sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)) console.log(`${k.padEnd(10)} ${String(e.n).padStart(3)}회 승률 ${(e.w / e.n * 100).toFixed(0)}% 처치 ${(e.K / e.n).toFixed(1)} 쓰러짐 ${(e.D / e.n).toFixed(1)} 도움 ${(e.A / e.n).toFixed(1)} 피해 ${Math.round(e.d / e.n)}`);
} else {
  const v = await createServer({ root, logLevel: 'silent', cacheDir: `/tmp/arena-balance-${worker}`, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true } });
  const { createArena, stepArena } = await v.ssrLoadModule('/src/arena/sim.ts'), { HERO_KEYS } = await v.ssrLoadModule('/src/arena/heroes.ts');
  for (let i = +from + +worker; i < +from + +n; i += 4) {
    // 이어진 번호끼리 비슷한 수가 나오지 않게 번호를 잘 섞는다 (전에는 한 영웅이 몇 배로 자주 뽑히고 같은 짝이 되풀이되었다)
    let seed = Math.imul(i + 1, 0x9e3779b1) >>> 0; const r = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, three = () => [...HERO_KEYS].map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]);
    const only = process.env.ARENA_ONLY?.split(','), p = three(); let foe = mode === 'mix' ? three() : p;
    if (only) { const rest = (l) => l.filter((k) => !only.includes(k)), k = only[(i >> 1) % only.length], full = (l) => [...rest(l), ...rest([...HERO_KEYS].map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]))].filter((x, n, q) => q.indexOf(x) === n); const q = full(p), f = full(foe); p.splice(0, 3, ...(i % 2 ? q.slice(0, 3) : [k, ...q.slice(0, 2)])); foe = i % 2 ? [k, ...f.slice(0, 2)] : f.slice(0, 3); }
    const a = createArena({ hero: p[0], seed: 1000 + i * 77, auto: true, level, map: process.env.ARENA_MAP ?? 'horizon', rule: process.env.ARENA_RULE ?? 'std', teams: { player: p, enemy: foe } });
    while (!a.winner && a.b.time < 1800) stepArena(a);
    process.stdout.write(`${JSON.stringify({ w: a.winner, t: Math.round(a.b.time), h: a.heroes.map((h) => ({ k: h.def.key, s: h.side, K: h.kills, D: h.deaths, A: h.assists, l: h.level, d: h.dealt })) })}\n`);
  }
  await v.close(); process.exit(0);
}
