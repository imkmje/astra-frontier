/** 4.81.1: 자동 생산이 에테르가 모자란 비싼 병종 차례에서 자재를 기다리며 멈추지 않는다 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { updateAutoplay } from '../src/engine/autoplay';

describe('자동 생산', () => {
  it('에테르가 없으면 비싼 병종을 건너뛰고 살 수 있는 병종을 산다', () => {
    const mission = missions.find((m) => m.id === 'relayCapture')!;
    const { state: s, ctx } = createBattle({
      mission: { ...mission, waves: [] }, loadout: { mainCommanderId: 'logan', deputyId: 'dp_hana' },
      theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20, seed: 1,
    });
    expect(s.buildable).toContain('lgn_rockCitadel');
    s.auto.produceSet = ['lgn_rockCitadel', 'lgn_bulwarkGuard'];
    s.auto.produceNext = 0;
    s.resources.alloy = 200; s.resources.ether = 0;
    s.productionQueue.length = 0;
    updateAutoplay(s, ctx, 0.1);
    expect(s.productionQueue.map((q) => q.unitId)).toContain('lgn_bulwarkGuard');
  });
});
