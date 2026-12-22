/** 3.10.0: 큰 전투 성능 측정. 평소엔 건너뛰고 PERF=1 일 때만 돈다 */
import { describe, expect, it } from 'vitest';
import { step } from '../src/engine/simulation';
import { bigBattle } from './perfBig';

describe.skipIf(!process.env.PERF)('3.10 성능', () => {
  for (const n of [100, 200, 300]) {
    it(`${n}기 전투 한 틱 시간`, () => {
      const { s, ctx } = bigBattle(n);
      const alive0 = s.units.length;
      for (let i = 0; i < 30; i++) step(s, ctx); // 데우기
      const t0 = performance.now();
      const N = 300;
      for (let i = 0; i < N; i++) step(s, ctx);
      const ms = (performance.now() - t0) / N;
      console.log(`[perf] ${n}기(시작 ${alive0}, 끝 ${s.units.length}): 틱당 ${ms.toFixed(3)}ms`);
      expect(ms).toBeGreaterThan(0);
    });
  }
});

describe('3.10 밀어내기(격자) 정확성', () => {
  it('겹친 유닛은 칸이 달라도 서로 밀려난다', async () => {
    const { startBot } = await import('./bot');
    const { spawnUnit } = await import('../src/engine/spawn');
    const r = startBot({ missionId: 'relayCapture', main: 'ironclad', deputy: 'dp_hana', level: 5 });
    r.s.auto.produceSet = []; r.s.auto.skillSet = [];
    r.s.units = [];
    const id = r.s.buildable[0];
    // 칸 경계를 사이에 두고 거의 겹친 두 유닛
    const a = spawnUnit(r.s, id, 'player', 'player', { x: 799, y: 700 }, { type: 'idle' })!;
    const b = spawnUnit(r.s, id, 'player', 'player', { x: 801, y: 700 }, { type: 'idle' })!;
    const d0 = Math.abs(b.pos.x - a.pos.x);
    for (let i = 0; i < 10; i++) step(r.s, r.ctx);
    expect(Math.abs(b.pos.x - a.pos.x)).toBeGreaterThan(d0 + 4);
  });

  it('300기 전투도 같은 씨앗이면 같은 결과 (결정적)', () => {
    const run = () => { const { s, ctx } = bigBattle(300); for (let i = 0; i < 600; i++) step(s, ctx); return s.units.map((u) => `${u.uid}:${u.hp.toFixed(3)}:${u.pos.x.toFixed(3)}`).join('|'); };
    expect(run()).toBe(run());
  }, 30000); // 다른 작업과 겹치면 5초를 넘는다
});
