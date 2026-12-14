/** 5.1.3: AI 아군 수입(잔해·공세 보급 몫, 에테르)과 에테르 막힘 건너뛰기 */
import { describe, expect, it } from 'vitest';
import { missions, unitById } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { ALLY_GAIN_SHARE, gain } from '../src/engine/economy';
import { ETHER_WAIT_SKIP, updateAlly } from '../src/engine/allyAI';

function setup() {
  const mission = missions[0];
  return createBattle({
    mission: { ...mission, waves: [] },
    loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana', allyId: 'maren' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 10, allyLevel: 10, seed: 3,
  });
}

describe('AI 아군 경제 (5.1.3)', () => {
  it('잔해·공세 격퇴 보급의 60%를 아군도 받고, 플레이어 몫은 그대로다', () => {
    const { state: s } = setup();
    const p0 = s.resources.alloy; const a0 = s.ally!.alloy;
    gain(s, 'salvage', 100, null);
    expect(s.resources.alloy).toBeCloseTo(p0 + 100, 5);
    expect(s.ally!.alloy).toBeCloseTo(a0 + 100 * ALLY_GAIN_SHARE, 5);
  });

  it('에테르는 초당 0.8씩 들어온다', () => {
    const { state: s, ctx } = setup();
    const a = s.ally!;
    a.buildable = []; a.skills = []; a.ether = 0;
    a.skillTimer = 999; a.thinkTimer = 999;
    for (let i = 0; i < 10; i++) updateAlly(s, ctx, 1);
    expect(a.ether).toBeCloseTo(8, 5);
  });

  it('차례인 병력이 에테르 때문에 오래 막히면 뽑을 수 있는 다른 병력을 먼저 뽑는다', () => {
    const { state: s, ctx } = setup();
    const a = s.ally!;
    a.skills = []; a.skillTimer = 999; a.thinkTimer = 999;
    const pricey = a.buildable.find((id) => (unitById.get(id)?.cost.ether ?? 0) > 0)!;
    const cheap = a.buildable.find((id) => (unitById.get(id)?.cost.ether ?? 0) === 0)!;
    a.produceNext = a.buildable.indexOf(pricey);
    a.alloy = 1000; a.ether = 0; a.producing = null;
    // 에테르 수입을 막고 시험 (0.8/초면 그사이 모일 수 있어서)
    s.modifiers.allyAI.push({ stat: 'etherIncome', op: 'mul', value: -1 } as never);
    updateAlly(s, ctx, ETHER_WAIT_SKIP - 1);
    expect(a.producing).toBeNull();
    updateAlly(s, ctx, 1.5);
    expect(a.producing?.unitId).toBe(cheap);
    // 차례는 그대로 비싼 병력
    expect(a.buildable[a.produceNext % a.buildable.length]).toBe(pricey);
  });
});
