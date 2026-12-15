// node scripts/sim/_variant.mjs <out.jsonl> <k> <n> : CMD 사령관을 VARIANT 로 바꿔(데이터 덮어쓰기) 적 세력 6 × 시드 SEEDS 판
// VARIANT 예: '{"ultimate.special.haste":0}'  NOULT=1 이면 궁극기를 쓰지 않는다
import { createServer } from 'vite';
import { appendFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [out, k, n] = [process.argv[2], +process.argv[3], +process.argv[4]];
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const reg = await vite.ssrLoadModule('/src/data/registry.ts');
const cmd = process.env.CMD;
const def = reg.commanders.find((c) => c.id === cmd);
for (const [path, v] of Object.entries(JSON.parse(process.env.VARIANT ?? '{}'))) {
  const keys = path.split('.'); let o = def; for (const kk of keys.slice(0, -1)) o = o[kk]; o[keys.at(-1)] = v;
}
const m = await vite.ssrLoadModule('/scripts/sim/run.ts');
const seeds = +(process.env.SEEDS ?? 3);
const jobs = [];
for (const [f, mi] of Object.entries(m.FACTION_MISSIONS)) for (let seed = 1; seed <= seeds; seed++) jobs.push({ kind: 'fac', cmd, dep: m.NEUTRAL_DEPUTY, mission: mi, seed, faction: f });
for (const j of jobs.filter((_, i) => i % n === k)) appendFileSync(out, JSON.stringify({ ...m.runJob(j), v: process.env.TAG }) + '\n');
await vite.close(); process.exit(0);
