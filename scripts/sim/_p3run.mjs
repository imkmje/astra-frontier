// node scripts/sim/_p3run.mjs <out.jsonl> <k> <n>   env MIS=a,b CMDS=x,y SEEDS=1
import { createServer } from 'vite';
import { appendFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [out, k, n] = [process.argv[2], +process.argv[3], +process.argv[4]];
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const m = await vite.ssrLoadModule('/scripts/sim/_p3.ts');
const jobs = [];
for (const id of process.env.MIS.split(',')) for (const cmd of process.env.CMDS.split(',')) for (const seed of (process.env.SEEDS ?? '1').split(',')) jobs.push([id, cmd, +seed]);
for (const j of jobs.filter((_, i) => i % n === k)) appendFileSync(out, JSON.stringify(m.p3(...j)) + '\n');
await vite.close(); process.exit(0);
