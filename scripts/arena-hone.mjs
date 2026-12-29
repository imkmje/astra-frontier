// 벼리기(items.ts HONE) 모의전: node scripts/arena-hone.mjs [판 수=40] [시작 번호=0] [값:폭,값:폭…=지금 값] [easy|normal|firm|hard]
// 판마다 누군가 처음 벼릴 수 있게 된 순간(갈림)까지 둔 뒤, 그 자리에서 벼리기가 없는 판과 있는 판을 여러 번씩(ARENA_REPS=4) 이어 둔다. 이어 둘 때마다 무작위 수를 바꾼다.
// 갈림 앞은 똑같으므로 차이는 벼리기의 몫과 우연뿐이다. 갈림이 없이 끝난 판은 벼리기가 있으나 없으나 같다. 오차는 갈림을 한 묶음으로 셈한 95% 폭이다.
// ARENA_MAP 을 주지 않으면 다섯 전장을 돌아가며 쓴다. ARENA_RULE 은 규칙(std). ARENA_JOBS 는 일꾼 수(2). ARENA_RAW 에 파일 이름을 주면 판마다의 줄을 이어 적고, ARENA_READ 를 주면 두지 않고 그 파일을 읽어 셈만 한다.
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const file = fileURLToPath(import.meta.url), root = resolve(file, '../..'), W = +(process.env.ARENA_JOBS ?? 2), REPS = +(process.env.ARENA_REPS ?? 4);
const [n = '40', from = '0', arms = '', level = 'normal', worker] = process.argv.slice(2);
if (worker === undefined) {
  const text = process.env.ARENA_READ ? readFileSync(process.env.ARENA_READ, 'utf8') : (await Promise.all(Array.from({ length: W }, (_, i) => new Promise((ok) => {
    let s = ''; const p = spawn('node', [file, n, from, arms, level, String(i)]); p.stdout.on('data', (d) => { s += d; if (process.env.ARENA_RAW) appendFileSync(process.env.ARENA_RAW, d); }); p.stderr.pipe(process.stderr); p.on('close', () => ok(s)); })))).join('');
  const R = text.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)), F = R.filter((r) => r.fork), part = F.length / R.length;
  const mean = (l) => l.reduce((s, x) => s + x, 0) / Math.max(1, l.length), err = (l) => { const m = mean(l); return 1.96 * Math.sqrt(l.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, l.length - 1) / Math.max(1, l.length)); }, mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0;
  const show = (l, u = 100, d = 1) => `${(mean(l) * u).toFixed(d)}±${(err(l) * u).toFixed(d)}`, names = F.length ? Object.keys(F[0].arms) : [];
  console.log(`${R.length}판 가운데 갈림이 있던 판 ${F.length} (${(part * 100).toFixed(0)}%). 갈림마다 ${REPS}번씩. 갈린 때(초, 가운데) ${mid(F.map((r) => r.fork.t))}. 아래 수는 갈린 판만의 것이고, [모든 판]은 거기에 ${part.toFixed(2)}을 곱한 것이다`);
  const avg = (r, k, f) => mean(r.arms[k].map((x) => f(x, r)));
  const rows = { '길이(초)': [(x) => x.t, () => true, 1, 0], '10분에 골드가 앞선 편의 승률 %': [(x, r) => +(x.w === r.at10.gold), (r) => r.at10?.gold], '10분에 포탑이 앞선 편의 승률 %': [(x, r) => +(x.w === r.at10.tower), (r) => r.at10?.tower], '갈린 순간 골드가 앞선 편의 승률 %': [(x, r) => +(x.w === r.fork.gold), (r) => r.fork.gold], '벼린 횟수(여섯 영웅)': [(x) => x.hone.reduce((s, y) => s + y, 0), () => true, 1, 1] };
  for (const [name, [f, use, u = 100, d = 1]] of Object.entries(rows)) { const l = F.filter(use); console.log(`\n${name} (${l.length}갈림)`); for (const k of names) { const dif = l.map((r) => avg(r, k, f) - avg(r, 'off', f)); console.log(`  ${k.padEnd(12)} ${show(l.map((r) => avg(r, k, f)), u, d)}${k === 'off' ? '' : `   차이 ${show(dif, u, d)}   [모든 판] ${show(R.map((r) => (r.fork && use(r) ? avg(r, k, f) - avg(r, 'off', f) : 0)), u, d)}`}`); } }
  console.log('\n끝났을 때 여섯 칸이 찬 영웅에게 남은 골드(가운데)'); for (const k of names) { const l = F.flatMap((r) => r.arms[k].flatMap((x) => x.gold.filter((_, i) => x.full[i]))); console.log(`  ${k.padEnd(12)} ${mid(l)}, 큰 쪽 4분의 1의 금 ${[...l].sort((a, b) => a - b)[Math.floor(l.length * 0.75)]}`); }
  // 병과: 그 병과의 영웅이 이긴 몫. 모든 판의 승률과, 벼리기가 바꾼 몫
  console.log('\n병과별 승률 % (모든 판)'); for (const c of [...new Set(R.flatMap((r) => r.cls))].sort()) {
    const of = (r, w) => r.cls.flatMap((x, i) => (x === c ? [+((i < 3 ? 'player' : 'enemy') === w)] : [])), wins = (r, k) => (r.fork ? mean(r.arms[k].map((x) => mean(of(r, x.w)))) : mean(of(r, r.w))), l = R.filter((r) => r.cls.includes(c));
    console.log(`  ${c.padEnd(11)} ${names.map((k) => `${k} ${show(l.map((r) => wins(r, k)))}${k === 'off' ? '' : ` (차이 ${show(l.map((r) => wins(r, k) - wins(r, 'off')))})`}`).join('   ')}`); }
} else {
  const v = await createServer({ root, logLevel: 'silent', cacheDir: `/tmp/arena-hone-${process.pid}`, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true } });
  const load = (f) => v.ssrLoadModule(`/src/arena/${f}.ts`), { createArena, stepArena, towersLeft } = await load('sim'), { HERO_KEYS } = await load('heroes'), { HONE, allMade } = await load('items'), { toText, fromText } = await load('snapshot'), { worth } = await load('tape'), { MAP_IDS } = await load('map');
  const list = (arms || `${HONE.cost}:${HONE.by}`).split(',').map((s) => s.split(':').map(Number)), least = Math.min(...list.map((x) => x[0]));
  const state = (a) => { const g = a.heroes.reduce((s, h) => s + worth(h) * (h.side === 'player' ? 1 : -1), 0), t = towersLeft(a, 'player') - towersLeft(a, 'enemy'), who = (x) => (x > 0 ? 'player' : x < 0 ? 'enemy' : null); return { t: Math.round(a.b.time), gold: who(g), tower: who(t), by: Math.round(g) }; };
  const end = (a) => { while (!a.winner && a.b.time < 1800) { stepArena(a); a.cues.length = 0; } return { w: a.winner, t: Math.round(a.b.time), hone: a.heroes.map((h) => h.honed?.length ?? 0), gold: a.heroes.map((h) => Math.round(h.gold)), full: a.heroes.map((h) => allMade(h.items)) }; };
  for (let i = +from + +worker; i < +from + +n; i += W) {
    let seed = Math.imul(i + 1, 0x9e3779b1) >>> 0; const r = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, three = () => [...HERO_KEYS].map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]);
    const player = three(), enemy = three(), map = process.env.ARENA_MAP ?? MAP_IDS[i % MAP_IDS.length], a = createArena({ hero: player[0], seed: 1000 + i * 77, auto: true, level, map, rule: process.env.ARENA_RULE ?? 'std', teams: { player, enemy } });
    HONE.by = 0; let at10 = null, fork = null;
    while (!a.winner && a.b.time < 1800 && !fork) { if (a.heroes.some((h) => h.gold >= least && allMade(h.items))) { fork = state(a); break; } stepArena(a); a.cues.length = 0; if (!at10 && a.b.time >= 600) at10 = state(a); }
    const out = { i, map, cls: a.heroes.map((h) => h.def.cls), w: a.winner, t: Math.round(a.b.time), fork, at10: at10 ?? fork };
    if (fork) {
      const text = toText(a); out.arms = {};
      for (const [cost, by] of [[1000, 0], ...list]) { HONE.cost = cost; HONE.by = by; out.arms[by ? `${cost}:${by}` : 'off'] = Array.from({ length: REPS }, (_, k) => { const s = fromText(text); s.b.rngState = Math.imul(s.b.rngState ^ (k + 1) * 0x9e3779b1, 0x85ebca6b) >>> 0; return end(s); }); }
    }
    process.stdout.write(`${JSON.stringify(out)}\n`);
  }
  await v.close(); process.exit(0);
}
