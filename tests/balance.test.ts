/**
 * 밸런스 측정 (평소 점검에서는 건너뜀): BALANCE=1 npx vitest run tests/balance.test.ts
 * 결과는 표로 찍는다. 판정 없이 숫자만 본다.
 */
import { describe, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { countClearedWaves } from '../src/engine/simulation';
import type { Difficulty } from '../src/engine/types';
import { runBot } from './bot';

const on = !!process.env.BALANCE;

export function run(o: { mission: string; main: string; ally?: string; level: number; difficulty?: Difficulty; seconds: number; seed?: number }) {
  const mission = missions.find((m) => m.id === o.mission)!;
  const deputy = commanders.find((c) => c.id !== o.main)!.id;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: o.main, deputyId: deputy, allyId: o.ally }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: o.level, allyLevel: o.level, difficulty: o.difficulty ?? 'normal', seed: o.seed,
  });
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  runBot(s, ctx, o.seconds);
  const base = s.units.length >= 0 ? ctx.mission.map.points.find((p) => p.kind === 'playerBase') : null;
  return {
    outcome: s.outcome, t: Math.round(s.time), waves: countClearedWaves(s), kills: s.kills,
    baseHp: base ? Math.round(s.points[base.id]?.hp ?? 0) : 0,
    obj: s.objectiveIndex, army: s.units.filter((u) => u.side === 'player' && u.hp > 0).length,
  };
}

describe.skipIf(!on)('밸런스 측정', () => {
  it('AI 아군 효과 (무한 8분)', { timeout: 600_000 }, () => {
    const endless = missions.find((m) => m.mode === 'endless')!;
    const rows = [];
    for (const c of commanders) for (const ally of [undefined, ...commanders.filter((x) => x.id !== c.id).map((x) => x.id)]) {
      rows.push({ main: c.id, ally: ally ?? '-', ...run({ mission: endless.id, main: c.id, ally, level: 5, seconds: 480 }) });
    }
    console.table(rows);
  });
});
