/**
 * 밸런스 측정 (평소 점검에서는 건너뜀): BALANCE=1 npx vitest run tests/balance.test.ts
 * 결과는 표로 찍는다. 판정 없이 숫자만 본다.
 */
import { writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { countClearedWaves } from '../src/engine/simulation';
import type { Difficulty } from '../src/engine/types';
import { runBot } from './bot';

const on = !!process.env.BALANCE;
/** 결과 표를 파일로도 남긴다 (BALANCE_OUT=경로) */
const dump = (name: string, rows: object[]) => { console.table(rows); if (process.env.BALANCE_OUT) writeFileSync(`${process.env.BALANCE_OUT}/${name}.json`, JSON.stringify(rows, null, 1)); };

export function run(o: { mission: string; main: string; ally?: string; level: number; difficulty?: Difficulty; seconds: number; seed?: number }) {
  const mission = missions.find((m) => m.id === o.mission)!;
  const deputy = commanders.find((c) => c.id !== o.main)!.id;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: o.main, deputyId: deputy, allyId: o.ally }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: o.level, allyLevel: o.level, difficulty: o.difficulty ?? (process.env.BALANCE_DIFF as Difficulty | undefined) ?? 'normal', seed: o.seed,
  });
  if (process.env.BALANCE_AREA) s.areaMul = { player: Number(process.env.BALANCE_AREA) }; // 범위 성장 최대치 시험용
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  runBot(s, ctx, o.seconds, { noMechanic: !!process.env.BOT_NOMECH, noDefend: !!process.env.BOT_NODEFEND }); // BOT_NOMECH=1 : 고유 장치 없이 (예전 봇)
  const base = s.units.length >= 0 ? ctx.mission.map.points.find((p) => p.kind === 'playerBase') : null;
  return {
    outcome: s.outcome, t: Math.round(s.time), waves: countClearedWaves(s), kills: s.kills,
    baseHp: base ? Math.round(s.points[base.id]?.hp ?? 0) : 0,
    obj: s.objectiveIndex, army: s.units.filter((u) => u.side === 'player' && u.hp > 0).length,
  };
}

describe.skipIf(!on || !!process.env.ONLY_MISSIONS)('밸런스 측정', () => {
  it('AI 아군 효과 (무한 8분)', { timeout: 600_000 }, () => {
    const endless = missions.find((m) => m.mode === 'endless')!;
    const rows = [];
    for (const c of commanders) for (const ally of [undefined, ...commanders.filter((x) => x.id !== c.id).map((x) => x.id)]) {
      rows.push({ main: c.id, ally: ally ?? '-', ...run({ mission: endless.id, main: c.id, ally, level: 5, seconds: 480 }) });
    }
    dump('ally', rows);
  });
});

describe.skipIf(!on)('미션 난이도', () => {
  it('사령관 × 미션 (권장 레벨, 보통, 최대 20분)', { timeout: 1_800_000 }, () => {
    const rows = [];
    // BALANCE_MISSION=hiveHeart BALANCE_SEEDS=8 : 한 미션만 판 수를 늘려 우연인지 확인
    const seeds = Array.from({ length: Number(process.env.BALANCE_SEEDS ?? 2) }, (_, i) => i + 1);
    for (const m of missions.filter((x) => x.mode !== 'endless' && (!process.env.BALANCE_MISSION || x.id === process.env.BALANCE_MISSION))) {
      for (const c of commanders.filter((x) => !process.env.BALANCE_CMD || x.id === process.env.BALANCE_CMD)) {
        for (const seed of seeds) {
          rows.push({ m: m.id, c: c.id, seed, ...run({ mission: m.id, main: c.id, level: m.recommendedLevel, seconds: Number(process.env.BALANCE_SECONDS ?? 1200), seed }) });
        }
      }
    }
    dump('missions', rows);
  });
});
