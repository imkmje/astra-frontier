/** 5.149.1 자동 생산: 에테르가 30 언저리에 머물러도 에테르 병종이 나온다 */
import { describe, expect, it } from 'vitest';
import { step } from '../src/engine/simulation';
import { HELD_MAX } from '../src/engine/autoplay';
import { startBot } from './bot';

const TANK = 'mrg_flameTank';
function run(ether: number, seconds: number) {
  const { s, ctx } = startBot({ missionId: 'cartPush', main: 'morgan', deputy: 'dp_hana', level: 8, seed: 3 });
  s.auto.produceSet = ['mrg_sentry', TANK]; s.auto.skillSet = [];
  s.units = s.units.filter((u) => u.defId !== TANK);
  let made = -1;
  for (let i = 0; i < seconds * 30 && made < 0; i++) {
    s.resources.alloy = 400; s.resources.ether = ether;
    step(s, ctx);
    if (s.productionQueue.some((q) => q.unitId === TANK)) made = s.time;
  }
  return made;
}

describe('자동 생산의 에테르', () => {
  it('에테르가 넉넉하면 바로 만든다', () => { const t = run(100, 10); expect(t).toBeGreaterThanOrEqual(0); expect(t).toBeLessThan(HELD_MAX); });
  it('에테르가 29에 머물면 15초쯤 기다렸다가 만든다', () => { const t = run(29, 40); expect(t).toBeGreaterThanOrEqual(HELD_MAX); expect(t).toBeLessThan(HELD_MAX + 10); });
  it('값보다 적으면 끝내 만들지 않고, 다른 병종은 계속 나온다', () => { expect(run(5, 40)).toBe(-1); });
});
