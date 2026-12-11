/**
 * (4.20.1) 성장 뒤 난이도 측정 (평소 점검에서는 건너뜀):
 *   BALANCE=1 GROWTH_MISSION=ashSky npx vitest run tests/balanceGrowth.test.ts
 * 연구 없음 / 연구 전부(2단계 포함) / 연구 전부 + 보급품(자극제·장갑판) 세 가지로 같은 판을 돌려 비교한다.
 * GROWTH_ALLY=1 이면 AI 협동 아군을 붙인다.
 */
import { writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { commanders, missions, researchNodes } from '../src/data/registry';
import { countClearedWaves, createBattle } from '../src/engine/simulation';
import { runBot } from './bot';

const on = !!process.env.BALANCE;
const FULL = Object.fromEntries(researchNodes.map((n) => [n.id, n.maxRank]));
const CONFIGS = {
  none: { research: {}, supplies: [] as string[] },
  research: { research: FULL, supplies: [] as string[] },
  supplies: { research: FULL, supplies: ['ss_stim', 'ss_plating'] },
};
const CMDS = (process.env.GROWTH_CMDS ?? 'valkyrie07,logan,selin,borea').split(',');

describe.skipIf(!on)('성장 뒤 난이도', () => {
  it('3~5장 작전', { timeout: 3_600_000 }, () => {
    const rows: object[] = [];
    const ms = missions.filter((m) => (m.chapter ?? 0) >= 3 && (m.chapter ?? 0) <= 5 && (!process.env.GROWTH_MISSION || process.env.GROWTH_MISSION.split(',').includes(m.id)));
    const seeds = Array.from({ length: Number(process.env.GROWTH_SEEDS ?? 2) }, (_, i) => i + 1);
    for (const m of ms) for (const c of CMDS) for (const seed of seeds) for (const [cfg, o] of Object.entries(CONFIGS)) {
      const main = commanders.find((x) => x.id === c);
      if (!main) continue;
      const deputy = commanders.find((x) => x.id !== c)!.id;
      const ally = process.env.GROWTH_ALLY ? commanders.find((x) => x.id !== c && x.id !== deputy)!.id : undefined;
      const { state: s, ctx } = createBattle({
        mission: m, loadout: { mainCommanderId: c, deputyId: deputy, allyId: ally }, theme: { player: '#fff', enemy: '#f00' },
        commanderLevel: m.recommendedLevel, allyLevel: m.recommendedLevel, difficulty: 'normal', seed, research: o.research, supplies: o.supplies,
      });
      s.auto.produceSet = [...s.buildable];
      s.auto.skillSet = s.skills.map((k) => k.skillId);
      runBot(s, ctx, Number(process.env.GROWTH_SECONDS ?? 1500));
      rows.push({ m: m.id, c, seed, cfg, outcome: s.outcome, t: Math.round(s.time), waves: countClearedWaves(s), obj: s.objectiveIndex,
        army: s.units.filter((u) => u.side === 'player' && u.hp > 0).length });
    }
    console.table(rows);
    if (process.env.BALANCE_OUT) writeFileSync(`${process.env.BALANCE_OUT}/growth-${process.env.GROWTH_MISSION ?? 'all'}${process.env.GROWTH_ALLY ? '-ally' : ''}.json`, JSON.stringify(rows));
  });
});
