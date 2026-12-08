/** 성능 측정: BENCH=1 npx vitest run tests/perf.test.ts */
import { describe, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { startBot } from './bot';

describe.skipIf(!process.env.BENCH)('성능', () => {
  for (const n of [100, 200, 300]) {
    it(`유닛 ${n}기: 1틱 평균 시간`, () => {
      const m = missions.find((x) => x.mode === 'endless')!;
      const { s, ctx } = startBot({ missionId: m.id, main: commanders[0].id, deputy: commanders[1].id, level: 10 });
      const base = m.map.points.find((p) => p.kind === 'playerBase')!.pos;
      for (let i = 0; i < n / 2; i++) {
        spawnUnit(s, s.buildable[i % s.buildable.length], 'player', 'player', { x: base.x + 200 + (i % 10) * 20, y: base.y - 100 + Math.floor(i / 10) * 20 }, { type: 'attackMove', pos: { x: base.x + 900, y: base.y } });
        spawnUnit(s, 'en_lancer', 'enemy', 'enemyAI', { x: base.x + 900 + (i % 10) * 20, y: base.y - 100 + Math.floor(i / 10) * 20 }, { type: 'advance', pointId: 'playerBase' });
      }
      for (let i = 0; i < 30; i++) step(s, ctx);
      const t0 = performance.now();
      for (let i = 0; i < 150; i++) step(s, ctx);
      console.log(`n=${n} ${((performance.now() - t0) / 150).toFixed(3)} ms/tick, 남은 유닛 ${s.units.length}`);
    });
  }
});
