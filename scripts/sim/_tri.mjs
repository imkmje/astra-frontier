// node tri.mjs <out.jsonl> <k> <n>
import { createServer } from 'vite';
import { appendFileSync } from 'node:fs';
const root = '/home/user/game-prototype';
const [out, k, n] = [process.argv[2], +process.argv[3], +process.argv[4]];
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const mod = await vite.ssrLoadModule('/scripts/sim/low.ts'); const reg = await vite.ssrLoadModule('/src/data/registry.ts');
const jobs = [];
for (const cmd of ['maren', 'helia', 'ironclad']) for (const id of mod.LOW_MISSIONS) for (const seed of [1, 2, 3, 4])
  jobs.push({ cmd, mission: id, seed, level: reg.missions.find((x) => x.id === id).recommendedLevel });
for (const j of jobs.filter((_, i) => i % n === k)) appendFileSync(out, JSON.stringify(mod.runLow(j)) + '\n');
await vite.close(); process.exit(0);
