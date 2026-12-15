// node scripts/sim/_deepBal.mjs <out.jsonl> <k> <n> : 심층족·모르간과 기준 사령관 세기 비교 (적 세력 6 × 시드 3)
import { createServer } from 'vite';
import { appendFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [out, k, n] = [process.argv[2], +process.argv[3], +process.argv[4]];
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const m = await vite.ssrLoadModule('/scripts/sim/run.ts');
const cmds = (process.env.CMDS ?? 'odra,kshir,ursha,morgan,selin,arche,logan,helia,nox,linnea,valkyrie07,bran').split(',');
const jobs = [];
for (const cmd of cmds) for (const [f, mi] of Object.entries(m.FACTION_MISSIONS)) for (let seed = 1; seed <= 3; seed++) jobs.push({ kind: 'fac', cmd, dep: m.NEUTRAL_DEPUTY, mission: mi, seed, faction: f });
for (const j of jobs.filter((_, i) => i % n === k)) appendFileSync(out, JSON.stringify(m.runJob(j)) + '\n');
await vite.close(); process.exit(0);
