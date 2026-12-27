import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { forecastWaves } from '../src/engine/simulation';
import { waveFrom } from '../src/engine/waveFrom';
import { startBot } from './bot';

/** 5.167 공세 예고가 가리키는 자리 */
const tunnel = () => startBot({ missionId: 'firstTunnel', main: 'marta', deputy: 'dp_hana', level: 15, seed: 1 });
describe('공세가 나타나는 자리 (5.167)', () => {
  it('땅속 길로 오는 공세는 솟는 입구를 가리킨다', () => {
    const { ctx } = tunnel(), w = ctx.mission.waves.find((x) => x.id === 'f02')!;
    expect(waveFrom(ctx, w)).toEqual({ pos: { x: 820, y: 1480 }, direction: 'southEast', under: true });
    const g = ctx.mission.waves.find((x) => x.id === 'f01')!;
    expect(waveFrom(ctx, g)).toMatchObject({ direction: 'southEast', under: false });
  });
  it('처음부터 서 있는 목표는 다음 공세로 예고하지 않는다', () => {
    const { s, ctx } = tunnel();
    expect(forecastWaves(s, ctx, 99).map((f) => f.waveId)).toEqual(['f01']);
  });
  it('모든 작전의 예고할 공세에 방향이 있다', () => {
    for (const m of missions) {
      const { ctx } = startBot({ missionId: m.id, main: 'borea', deputy: 'dp_hana', seed: 1 });
      for (const w of m.waves) if (!w.allied && !(w.quiet && !w.warningLead) && !w.fromCollapse) expect(waveFrom(ctx, w).direction, `${m.id}:${w.id}`).toBeTruthy();
    }
  });
});
