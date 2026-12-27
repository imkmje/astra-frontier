// 관문 돌파 모의전: node scripts/arena-gates.mjs [도전 수=24] [시작 번호=0] [easy|normal|hard]
// 컴퓨터가 내 영웅까지 두어 다섯 관문을 이어 간다. 관문마다 통과율과 걸린 시간, 다 깨는 비율을 본다.
// GATE_ALL=1 이면 져도 끝까지 간다 (관문마다 고른 수로 잰다. 진 관문은 우리 것을 그대로 들고 넘어간다).
// GATE_BOON=twice 이면 처음부터 그 축복 하나만 지니고, GATE_BOON=none 이면 축복 없이 간다 (축복의 힘 견주기. GATE_ALL 과 함께 쓴다).
// GATE_JOBS=2 는 나눠 돌리는 일꾼의 수.
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const file = fileURLToPath(import.meta.url), root = resolve(file, '../..'), W = +(process.env.GATE_JOBS ?? 2);
const [n = '24', from = '0', level = 'normal', worker] = process.argv.slice(2), only = process.env.GATE_BOON, whole = !!process.env.GATE_ALL;
if (worker === undefined) {
  const out = (await Promise.all(Array.from({ length: W }, (_, i) => new Promise((ok) => { let s = ''; const p = spawn('node', [file, n, from, level, String(i)]); p.stdout.on('data', (d) => { s += d; if (process.env.GATE_RAW) process.stdout.write(d); }); p.stderr.pipe(process.stderr); p.on('close', () => ok(s)); })))).join('');
  const R = out.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)), G = R.flatMap((r) => r.log.map((g) => ({ ...g, hero: r.hero, cls: r.cls })));
  const row = (name, l) => { if (!l.length) return; const t = l.map((g) => g.t).sort((a, b) => a - b); console.log(`${name.padEnd(12)} ${String(l.length).padStart(4)}번 통과 ${String(Math.round(l.filter((g) => g.w).length / l.length * 100)).padStart(3)}%  시간 ${t[Math.floor(t.length * 0.1)]} / ${t[t.length >> 1]} / ${t[Math.floor(t.length * 0.9)]}초`); };
  console.log(`도전 ${R.length}번, 다 깸 ${R.filter((r) => r.stage === 'clear').length}번 (${Math.round(R.filter((r) => r.stage === 'clear').length / R.length * 100)}%)`);
  for (let k = 1; k <= 5; k++) row(`관문 ${k}`, G.filter((g) => g.n === k));
  for (const k of [...new Set(G.map((g) => g.kind))]) row(k, G.filter((g) => g.kind === k));
  for (const k of [...new Set(G.map((g) => g.kind))]) for (const m of ['horizon', 'sylvan', 'glacia', 'stellar', 'solis']) row(`${k} ${m}`, G.filter((g) => g.kind === k && g.map === m));
  for (const k of [...new Set(G.map((g) => g.cls))]) row(k, G.filter((g) => g.cls === k));
} else {
  const v = await createServer({ root, logLevel: 'silent', cacheDir: `/tmp/arena-gates-${process.pid}`, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true } });
  const { createArena, stepArena } = await v.ssrLoadModule('/src/arena/sim.ts'), { HERO_KEYS, HEROES } = await v.ssrLoadModule('/src/arena/heroes.ts'), S = await v.ssrLoadModule('/src/arena/gates.ts'), { kitOf } = await v.ssrLoadModule('/src/arena/gate.ts');
  for (let i = +from + +worker; i < +from + +n; i += W) {
    const rnd = S.dice(i * 977 + 5), hero = HERO_KEYS[Math.imul(i, 7) % HERO_KEYS.length]; let r = S.newRun(hero, level, 5000 + i * 31); if (only && only !== 'none') r.boons = [only]; const log = [];
    while (r.stage !== 'over' && r.stage !== 'clear') {
      if (r.stage === 'pick') { const b = r.offer[Math.floor(rnd() * r.offer.length)]; r = S.choose(r, b); if (only) r.boons = only === 'none' ? [] : [only]; continue; }
      const p = S.planNow(r), a = createArena({ hero, seed: S.startOf(r).plan.seed, auto: true, level, teams: { player: [hero, ...r.mates], enemy: p.foes }, gate: S.startOf(r) }); r = S.enter(r);
      while (!a.winner && a.b.time < 900) { stepArena(a); a.cues.length = 0; }
      log.push({ n: r.n, kind: p.kind, map: p.map, w: a.winner === 'player', t: Math.round(a.b.time), us: Math.round(a.gate.us), them: Math.round(a.gate.them), k: a.heroes.slice(0, 3).reduce((n, h) => n + h.kills, 0), d: a.heroes.slice(0, 3).reduce((n, h) => n + h.deaths, 0), gold: Math.round(a.heroes[0].gold), items: a.heroes[0].items.length });
      r = S.after(r, a);
      if (whole && !log.at(-1).w) { if (r.n >= 5) break; r = { ...r, falls: 0, stage: 'pick', kit: kitOf(a), offer: r.offer.length ? r.offer : [], log: r.log }; const { offerOf } = await v.ssrLoadModule('/src/arena/boons.ts'); r.offer = offerOf(hero, r.boons, r.plans.slice(r.n).map((x) => x.kind), rnd); }
    }
    process.stdout.write(`${JSON.stringify({ i, hero, cls: HEROES[hero].cls, stage: r.stage, boons: r.boons, log })}\n`);
  }
  await v.close(); process.exit(0);
}
