// 4.81 자동 대전 표 만들기: node scripts/sim/matrix.mjs [프로세스 수]
// 사령관 × 부관(표적 모드 2작전 × 2판), 사령관 × 적 세력(대표 작전 3판)을 돌려 scripts/wiki/sim.json 에 적는다. 위키가 이 파일을 읽는다.
// 오래 걸린다 (4프로세스로 20분 남짓). 중간 결과는 scripts/sim/out/ 에 남아, 다시 돌리면 끝난 판은 건너뛴다.
import { createServer } from 'vite';
import { fork } from 'node:child_process';
import { mkdirSync, readFileSync, appendFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = `${root}/scripts/sim/out`;
const keyOf = (j) => `${j.kind}|${j.cmd}|${j.dep}|${j.mission}|${j.seed}`;

async function load() {
  const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  return { vite, mod: await vite.ssrLoadModule('/scripts/sim/run.ts') };
}

if (process.argv[2] === '--worker') {
  const k = Number(process.argv[3]), n = Number(process.argv[4]);
  const { vite, mod } = await load();
  const done = new Set();
  for (const f of readdirSync(outDir)) for (const l of readFileSync(`${outDir}/${f}`, 'utf8').split('\n')) if (l) done.add(keyOf(JSON.parse(l)));
  const mine = mod.allJobs().filter((_, i) => i % n === k).filter((j) => !done.has(keyOf(j)));
  for (const j of mine) appendFileSync(`${outDir}/part-${k}.jsonl`, JSON.stringify(mod.runJob(j)) + '\n');
  await vite.close();
  process.exit(0);
}

const n = Number(process.argv[2] ?? 4);
mkdirSync(outDir, { recursive: true });
await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok) => fork(fileURLToPath(import.meta.url), ['--worker', String(k), String(n)]).on('exit', ok))));

// 합치기
const rows = [];
for (const f of readdirSync(outDir)) for (const l of readFileSync(`${outDir}/${f}`, 'utf8').split('\n')) if (l) rows.push(JSON.parse(l));
const score = (r) => (r.win ? 0.5 + 0.5 * r.base : 0);
const agg = (list) => ({ n: list.length, win: +(list.reduce((a, r) => a + r.win, 0) / list.length).toFixed(3), score: +(list.reduce((a, r) => a + score(r), 0) / list.length).toFixed(3) });
const group = (list, key) => { const m = new Map(); for (const r of list) { const k = key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
const out = { battles: rows.length, deputies: {}, factions: {} };
for (const [cmd, list] of group(rows.filter((r) => r.kind === 'dep'), (r) => r.cmd)) {
  out.deputies[cmd] = [...group(list, (r) => r.dep)].map(([dep, l]) => ({ dep, ...agg(l) })).sort((a, b) => b.score - a.score);
}
for (const [cmd, list] of group(rows.filter((r) => r.kind === 'fac'), (r) => r.cmd)) {
  out.factions[cmd] = Object.fromEntries([...group(list, (r) => r.faction)].map(([f, l]) => [f, agg(l)]));
}
const ver = JSON.parse(readFileSync(`${root}/package.json`, 'utf8')).version;
out.version = ver; out.date = new Date().toISOString().slice(0, 10);
writeFileSync(`${root}/scripts/wiki/sim.json`, JSON.stringify(out));
console.log(`sim ${ver}: ${rows.length}판 → scripts/wiki/sim.json`);
