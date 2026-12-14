// node _allyBal.mjs <root> <out.jsonl> <k> <n> : 주력+AI 아군 조합 × 저레벨 작전 × 시드 2
import { createServer } from 'vite';
import { appendFileSync } from 'node:fs';
const [root, out, k, n] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]];
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const low = await vite.ssrLoadModule('/scripts/sim/low.ts'); const m = await vite.ssrLoadModule('/scripts/sim/_allyDiag.ts');
const jobs = [];
for (const [main, ally] of [['maren', 'helia'], ['helia', 'ironclad'], ['ironclad', 'maren']]) for (const id of low.LOW_MISSIONS) for (const seed of [1, 2])
  jobs.push([main, ally, id, seed]);
for (const j of jobs.filter((_, i) => i % n === k)) appendFileSync(out, JSON.stringify(m.allyRun(...j)) + '\n');
await vite.close(); process.exit(0);
