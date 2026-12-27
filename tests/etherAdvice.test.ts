import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { battleNotes } from '../src/engine/afterAction';
import { etherAdvice, IDLE_ALLOY } from '../src/engine/etherAdvice';
import { startBot } from './bot';

/** 5.167 에테르가 떨어졌을 때의 안내 */
const setup = () => {
  const b = startBot({ missionId: 'firstTunnel', main: 'marta', deputy: 'dp_hana', level: 15, seed: 1 });
  b.s.resources.alloy = 1200; b.s.resources.ether = 2;
  return b;
};
describe('에테르 안내 (5.167)', () => {
  it('자재만 쌓이면 기지에서 가장 가까운 에테르 거점을 가리킨다', () => {
    const { s, ctx } = setup();
    expect(etherAdvice(s, ctx)?.id).toBe('etherW');
  });
  it('에테르나 거점이 있거나, 자재가 적거나, 이미 차지하는 중이면 말하지 않는다', () => {
    const a = setup(); a.s.resources.ether = 200; expect(etherAdvice(a.s, a.ctx)).toBeNull();
    const b = setup(); b.s.resources.alloy = IDLE_ALLOY - 1; expect(etherAdvice(b.s, b.ctx)).toBeNull();
    const c = setup(); c.s.points.etherE.owner = 'player'; expect(etherAdvice(c.s, c.ctx)).toBeNull();
    const d = setup(); d.s.points.etherW.captureProgress = 0.3; expect(etherAdvice(d.s, d.ctx)).toBeNull();
    const e = setup(); e.s.outcome = 'defeat'; expect(etherAdvice(e.s, e.ctx)).toBeNull();
  });
  it('진 뒤에는 자재 조언 대신 에테르 조언을 한다', () => {
    const { s, ctx } = setup();
    s.time = 300; s.skillUses = 40; s.outcome = 'defeat';
    const ids = battleNotes(s, ctx).map((n) => n.id);
    expect(ids).toContain('ether'); expect(ids).not.toContain('alloy');
  });
  it('모든 작전에서 거점 이름이 있다', () => {
    for (const m of missions) for (const p of m.map.points) if (p.kind === 'etherNode') expect(p.label, m.id).toBeTruthy();
  });
});
