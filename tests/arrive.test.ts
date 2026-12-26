/** 5.144 공세로 나온 적의 등장 */
import { describe, expect, it } from 'vitest';
import { ARRIVE_SEC, arrivalOf, arriveState } from '../src/render3d/arrive';

describe('적의 등장', () => {
  it('구멍이 있는 자리에서는 솟고, 나는 적은 땅에 묻히지 않는다', () => {
    const a = arrivalOf('hive', 0, 7);
    expect(a.rise).toBe(true);
    expect(arriveState(10, 10, a, false)!.sink).toBe(1);
    expect(arriveState(10, 10.45, a, false)!.sink).toBeCloseTo(0.25);
    expect(arriveState(10, 10, a, true)!.sink).toBe(0);
  });
  it('수송선·문에서는 전장 반대쪽에서 걸어 나온다', () => {
    const face = -Math.atan2(0, -1), a = arrivalOf('wreck', face, 10); // 전장이 서쪽(-x)
    expect(a.x).toBeCloseTo(6); expect(a.z).toBeCloseTo(0);
    const s = arrivalOf('wreck', -Math.atan2(1, 0), 10); // 전장이 남쪽(+z)
    expect(s.x).toBeCloseTo(0); expect(s.z).toBeCloseTo(-6);
  });
  it('끝나면 손대지 않고, 자리를 모르는 공세도 그대로 둔다', () => {
    expect(arriveState(10, 10 + ARRIVE_SEC, arrivalOf('wreck', 0, 7), false)).toBeNull();
    expect(arriveState(10, 10.1, undefined, false)).toBeNull();
  });
});

import { createBattle } from '../src/engine/simulation';
import { missions } from '../src/data/registry';
import { QUIET_AFTER, breachMood } from '../src/render3d/arrive';

describe('적이 나오는 자리의 낌새 (5.145)', () => {
  const mission = missions.find((m) => m.id === 'relayCapture')!;
  const make = () => createBattle({ mission, loadout: { mainCommanderId: 'aurea', deputyId: 'dp_hana' } as never, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, difficulty: 'normal', seed: 1 } as never).state;
  const w = mission.waves.find((x) => x.trigger.type === 'time' && !x.allied && x.warningLead > 0)!;
  const at = (w.trigger as { at: number }).at;
  it('예고가 뜨기 전에는 잠잠하고, 다가올수록 차오른다', () => {
    const s = make();
    s.time = at - w.warningLead - 1; expect(breachMood(s, [w]).warn).toBe(0);
    s.time = at - w.warningLead / 2; expect(breachMood(s, [w]).warn).toBeCloseTo(0.5);
    expect(breachMood(s, [w]).spent).toBe(false);
  });
  it('올 공세가 다 지나가고 한참 뒤에야 꺼진다', () => {
    const s = make();
    s.waveStartedAt[w.id] = at; s.time = at + QUIET_AFTER - 1; expect(breachMood(s, [w]).spent).toBe(false);
    s.time = at + QUIET_AFTER + 1; expect(breachMood(s, [w])).toEqual({ warn: 0, spent: true });
    expect(breachMood(s, []).spent).toBe(false);
  });
});
