// node _selinUlt.mjs <root> <out.jsonl> <k> <n> : 셀린 대변이 세기 비교 (작전 4 × 시드 2, 20레벨)
import { createServer } from 'vite';
import { appendFileSync } from 'node:fs';
const [root, out, k, n] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]];
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const m = await vite.ssrLoadModule('/scripts/sim/_ultScale.ts');
const jobs = [];
for (const mi of ['crystalFoothold', 'frostLanding', 'truthConvoy', 'cradleHeart']) for (const seed of [1, 2]) jobs.push(['selin', mi, seed, 20]);
for (const j of jobs.filter((_, i) => i % n === k)) appendFileSync(out, JSON.stringify(m.ultBattle(...j)) + '\n');
await vite.close(); process.exit(0);
