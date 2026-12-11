/**
 * (4.27.2) 교리 세기 비교 (평소 점검에서는 건너뜀):
 *   BALANCE=1 DOC_CMDS=borea,helia BALANCE_OUT=dir npx vitest run tests/balanceDoctrine.test.ts
 * 사령관마다 기본 고유 능력 · 6/10/15레벨 교리로 같은 판을 돌려 승패·기지 체력·처치·시간을 비교한다.
 */
import { writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import type { Difficulty } from '../src/engine/types';
import { runBot } from './bot';

const on = !!process.env.BALANCE;
const CMDS = (process.env.DOC_CMDS ?? commanders.map((c) => c.id).join(',')).split(',');
const MS = (process.env.DOC_MISSIONS ?? 'ashSky,lavaNest').split(',');
const DIFF = (process.env.DOC_DIFF ?? 'hard') as Difficulty;

describe.skipIf(!on)('교리 세기', () => {
  it('비교', { timeout: 7_200_000 }, () => {
    const rows: object[] = [];
    const seeds = Array.from({ length: Number(process.env.DOC_SEEDS ?? 2) }, (_, i) => i + 1);
    for (const c of CMDS) {
      const main = commanders.find((x) => x.id === c);
      if (!main) continue;
      const deputy = commanders.find((x) => x.id !== c)!.id;
      const opts = ['', ...(main.doctrines ?? []).map((d) => d.id)];
      for (const mid of MS) for (const doc of opts) for (const seed of seeds) {
        const m = missions.find((x) => x.id === mid)!;
        const { state: s, ctx } = createBattle({
          mission: m, loadout: { mainCommanderId: c, deputyId: deputy, doctrineId: doc || undefined }, theme: { player: '#fff', enemy: '#f00' },
          commanderLevel: 15, difficulty: DIFF, seed,
        });
        s.auto.produceSet = [...s.buildable];
        s.auto.skillSet = s.skills.map((k) => k.skillId);
        runBot(s, ctx, 1500);
        const b = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
        rows.push({ c, m: mid, doc: doc || 'passive', seed, o: s.outcome, t: Math.round(s.time), k: s.kills,
          base: b ? Math.round(100 * (s.points[b.id]?.hp ?? 0) / (b.hp ?? 1)) : 0 });
      }
    }
    if (process.env.BALANCE_OUT) writeFileSync(`${process.env.BALANCE_OUT}/doc-${CMDS.join('_').slice(0, 60)}.json`, JSON.stringify(rows));
    else console.table(rows);
  });
});
