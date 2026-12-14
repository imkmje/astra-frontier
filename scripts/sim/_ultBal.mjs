// node _ultBal.mjs <root> <out.jsonl> <k> <n> : 궁극기 세기 비교 (2·4·7장 × 사령관 5 × 12·20레벨 × 시드 2)
import { createServer } from 'vite';
import { appendFileSync } from 'node:fs';
const [root, out, k, n] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]];
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const m = await vite.ssrLoadModule('/scripts/sim/_ultScale.ts');
const jobs = [];
for (const cmd of ['helia', 'maren', 'ironclad', 'seraph', 'orr']) for (const mi of ['crystalFoothold', 'frostLanding', 'truthConvoy']) for (const lv of [12, 20]) for (const seed of [1, 2])
  jobs.push([cmd, mi, seed, lv]);
for (const j of jobs.filter((_, i) => i % n === k)) appendFileSync(out, JSON.stringify(m.ultBattle(...j)) + '\n');
await vite.close(); process.exit(0);
