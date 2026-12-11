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
/** 조정 시험: GROWTH_BOOST=0.2,0.15 → 적 체력 +20%, 공격력 +15% 를 더 얹는다 */
const BOOST = (process.env.GROWTH_BOOST ?? '').split(',').map(Number);
const CFGS = (process.env.GROWTH_CFGS ?? 'none,research,supplies').split(',');
const CMDS = (process.env.GROWTH_CMDS ?? 'valkyrie07,logan,selin,borea').split(',');

describe.skipIf(!on)('성장 뒤 난이도', () => {
  it('3~5장 작전', { timeout: 3_600_000 }, () => {
    const rows: object[] = [];
    const ms = missions.filter((m) => (m.chapter ?? 0) >= 3 && (m.chapter ?? 0) <= 6 && (!process.env.GROWTH_MISSION || process.env.GROWTH_MISSION.split(',').includes(m.id)));
    const seeds = Array.from({ length: Number(process.env.GROWTH_SEEDS ?? 2) }, (_, i) => i + 1);
    for (const m of ms) for (const c of CMDS) for (const seed of seeds) for (const [cfg, o] of Object.entries(CONFIGS).filter(([k]) => CFGS.includes(k))) {
      const main = commanders.find((x) => x.id === c);
      if (!main) continue;
      const deputy = commanders.find((x) => x.id !== c)!.id;
      const ally = process.env.GROWTH_ALLY ? commanders.find((x) => x.id !== c && x.id !== deputy)!.id : undefined;
      const { state: s, ctx } = createBattle({
        mission: m, loadout: { mainCommanderId: c, deputyId: deputy, allyId: ally }, theme: { player: '#fff', enemy: '#f00' },
        commanderLevel: m.recommendedLevel, allyLevel: m.recommendedLevel, difficulty: 'normal', seed, research: o.research, supplies: o.supplies,
        extraModifiers: BOOST[0] ? { enemyAI: [{ stat: 'maxHp', op: 'mul', value: BOOST[0] }, { stat: 'attackDamage', op: 'mul', value: BOOST[1] ?? 0 }] } : undefined,
      });
      s.auto.produceSet = [...s.buildable];
      s.auto.skillSet = s.skills.map((k) => k.skillId);
      runBot(s, ctx, Number(process.env.GROWTH_SECONDS ?? 1500));
      rows.push({ m: m.id, c, seed, cfg, outcome: s.outcome, t: Math.round(s.time), waves: countClearedWaves(s), obj: s.objectiveIndex,
        army: s.units.filter((u) => u.side === 'player' && u.hp > 0).length,
        baseHp: (() => { const b = ctx.mission.map.points.find((p) => p.kind === 'playerBase'); return b ? Math.round(100 * (s.points[b.id]?.hp ?? 0) / (b.hp ?? 1)) : 0; })() });
    }
    console.table(rows);
    if (process.env.BALANCE_OUT) writeFileSync(`${process.env.BALANCE_OUT}/growth-${process.env.GROWTH_MISSION ?? 'all'}${process.env.GROWTH_BOOST ? '-b' + process.env.GROWTH_BOOST : ''}${process.env.GROWTH_ALLY ? '-ally' : ''}.json`, JSON.stringify(rows));
  });
});
