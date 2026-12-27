// 시간에 따른 레벨·재산·완성 아이템·병사 잡은 수·병사 하나에 드는 평타 수와 판 길이
import { createServer } from 'vite'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const file = fileURLToPath(import.meta.url), n = +(process.argv[2] ?? 24), w = process.argv[3];
if (w === undefined) {
  const out = (await Promise.all([0, 1, 2, 3].map((i) => new Promise((ok) => { let s = ''; const p = spawn('node', [file, n, i]); p.stdout.on('data', (d) => { s += d; }); p.stderr.pipe(process.stderr); p.on('close', () => ok(s)); })))).join('').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  for (const m of ['horizon', 'sylvan', 'glacia', 'stellar', 'solis']) { const t = out.filter((r) => r.m === m).map((r) => r.t).sort((a, b) => a - b); console.log(m, t[0], t[t.length >> 1], t.at(-1)); }
  for (let k = 0; k < 18; k += 1) { const L = out.flatMap((r) => r.rows[k] ?? []); if (L.length < 12) continue; const av = (f) => L.reduce((s, x) => s + x[f], 0) / L.length; console.log(`${k + 1}분 n${L.length} Lv${av('lv').toFixed(1)} 재산${av('g').toFixed(0)} 완성${av('d').toFixed(1)} 병사${av('cs').toFixed(0)} 처치${av('k').toFixed(1)} 평타수${av('s').toFixed(1)} 영웅평타${av('hh').toFixed(1)}`); }
} else {
  const v = await createServer({ cacheDir: '/tmp/arena-feel-' + w, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true } });
  const S = await v.ssrLoadModule('/src/arena/sim.ts'), R = await v.ssrLoadModule('/src/arena/rules.ts'), H = await v.ssrLoadModule('/src/arena/heroes.ts'), I = await v.ssrLoadModule('/src/arena/items.ts');
  const keys = H.HERO_KEYS, it = (id) => I.itemById.get(id);
  for (let g = +w; g < n; g += 4) { let sd = g * 7919 + 13; const r = () => ((sd = Math.imul(sd ^ sd >>> 13, 0x5bd1e995) + 0x6d2b79f5 | 0) >>> 0) / 4294967296, pool = [...keys].map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), m = ['horizon', 'sylvan', 'glacia', 'stellar', 'solis'][(g >> 2) % 4];
    const a = S.createArena({ hero: pool[0], seed: 77 + g * 91, auto: true, level: 'normal', map: m, rule: 'std', teams: { player: pool.slice(0, 3), enemy: pool.slice(3, 6) } }), rows = []; let next = 60;
    while (!a.winner && a.b.time < 1500) { S.stepArena(a); if (a.b.time < next) continue; next += 60; const t = [...a.b.units].filter((u) => a.info.get(u.uid)?.kind === 'melee').at(-1), i = t && a.info.get(t.uid);
      const mean = a.heroes.reduce((s, o) => s + R.heroHp(o) * (100 + R.heroArmor(o)) / 100, 0) / 6;
      rows.push(a.heroes.map((h) => ({ lv: h.level, g: h.gold + h.items.reduce((s, id) => s + it(id).cost, 0), d: h.items.filter((id) => it(id).from).length, cs: h.cs, k: h.kills, s: t ? t.stats.maxHp / (R.heroAtk(h) * (R.troopCut?.(i, true) ?? 1) * 100 / (100 + i.armor)) : 0, hh: mean / R.heroAtk(h) }))); }
    process.stdout.write(JSON.stringify({ m, t: Math.round(a.b.time), rows }) + '\n'); }
  await v.close(); process.exit(0);
}
