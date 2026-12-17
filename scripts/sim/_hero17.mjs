// node scripts/sim/_hero17.mjs <out.jsonl> <프로세스 수> : CMDS(쉼표) 영웅을 표본 17작전 × 시드 3 으로 비교. VARIANT/TAG 로 수치를 덮어써 볼 수 있다
import { createServer } from 'vite';
import { fork } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
if (process.argv[2] === '--worker') {
  const [out, k, n] = [process.argv[3], +process.argv[4], +process.argv[5]];
  const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  const reg = await vite.ssrLoadModule('/src/data/registry.ts');
  for (const [path, v] of Object.entries(JSON.parse(process.env.VARIANT ?? '{}'))) {
    const [cmd, ...keys] = path.split('.'); let o = reg.commanders.find((c) => c.id === cmd); for (const kk of keys.slice(0, -1)) o = o[kk]; o[keys.at(-1)] = v;
  }
  const m = await vite.ssrLoadModule('/scripts/sim/_hero17.ts');
  const jobs = [];
  for (const deputy of (process.env.DEPS ?? 'dp_hana').split(',')) for (const cmd of process.env.CMDS.split(',')) for (const mission of m.HERO17_MISSIONS) for (const seed of m.HERO17_SEEDS) if (deputy !== cmd) jobs.push({ cmd, deputy, mission, seed, tag: process.env.TAG, research: process.env.RESEARCH ? JSON.parse(process.env.RESEARCH) : undefined });
  for (const j of jobs.filter((_, i) => i % n === k)) appendFileSync(out, JSON.stringify(m.runHero17(j)) + '\n');
  await vite.close(); process.exit(0);
}
const [out, n] = [process.argv[2], +(process.argv[3] ?? 4)];
await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok) => fork(fileURLToPath(import.meta.url), ['--worker', out, String(k), String(n)]).on('exit', ok))));
console.log('done');
