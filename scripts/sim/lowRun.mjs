// 5.0 낮은 레벨 사령관 비교: node scripts/sim/lowRun.mjs [프로세스 수] → scripts/sim/low-out/*.jsonl
import { createServer } from 'vite';
import { fork } from 'node:child_process';
import { mkdirSync, readFileSync, appendFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = `${root}/scripts/sim/low-out`;
const keyOf = (j) => `${j.cmd}|${j.mission}|${j.seed}|${j.level}`;

async function load() {
  const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  return { vite, mod: await vite.ssrLoadModule('/scripts/sim/low.ts'), reg: await vite.ssrLoadModule('/src/data/registry.ts') };
}

if (process.argv[2] === '--worker') {
  const k = Number(process.argv[3]), n = Number(process.argv[4]);
  const { vite, mod, reg } = await load();
  const done = new Set();
  for (const f of readdirSync(outDir)) for (const l of readFileSync(`${outDir}/${f}`, 'utf8').split('\n')) if (l) done.add(keyOf(JSON.parse(l)));
  const jobs = [];
  for (const c of reg.commanders) for (const id of mod.LOW_MISSIONS) for (const seed of mod.LOW_SEEDS) {
    const m = reg.missions.find((x) => x.id === id);
    jobs.push({ cmd: c.id, mission: id, seed, level: m.recommendedLevel });
  }
  for (const j of jobs.filter((_, i) => i % n === k).filter((j) => !done.has(keyOf(j)))) appendFileSync(`${outDir}/part-${k}.jsonl`, JSON.stringify(mod.runLow(j)) + '\n');
  await vite.close();
  process.exit(0);
}

const n = Number(process.argv[2] ?? 3);
if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok) => fork(fileURLToPath(import.meta.url), ['--worker', String(k), String(n)]).on('exit', ok))));
console.log('done');
