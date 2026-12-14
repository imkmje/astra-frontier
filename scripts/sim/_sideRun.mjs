// node _sideRun.mjs <root> <out.jsonl> <k> <n>
import { createServer } from 'vite';
import { appendFileSync } from 'node:fs';
const [root, out, k, n] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]];
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const m = await vite.ssrLoadModule('/scripts/sim/_side.ts');
const jobs = [];
for (const mi of ['trainHeist', 'miteFest']) for (const cmd of ['helia', 'selin', 'logan', 'zarkan']) for (const lv of [6, 14]) jobs.push([cmd, mi, 1, lv]);
for (const j of jobs.filter((_, i) => i % n === k)) appendFileSync(out, JSON.stringify(m.sideBattle(...j)) + '\n');
await vite.close(); process.exit(0);
