import type { DeputyDef } from '../../engine/types';

/** 부관 전용 인물 (1.1.0): 하나 — 통신 장교. 주력으로는 나오지 않는다 */
const deputy: DeputyDef = {
  id: 'dp_hana',
  name: '하나',
  title: '통신 장교',
  themeColor: '#7fd6ff',
  passive: {
    id: 'dp_hanaRelay',
    name: '보급 통신망',
    description: '에테르가 15% 더 들어오고, 시작 에테르가 30 늘어납니다. 모든 병력의 사거리도 4% 늘어납니다.',
    modifiers: [{ stat: 'etherIncome', op: 'mul', value: 0.15 }, { stat: 'startEther', op: 'add', value: 30 }, { stat: 'attackRange', op: 'mul', value: 0.04 }],
  },
  skill: {
    id: 'dp_hanaDatalink',
    name: '전술 데이터 링크',
    description: '모든 아군의 사거리가 10초 동안 12% 늘어납니다.',
    cooldown: 70,
    etherCost: 30,
    unlockLevel: 1,
    targeting: { type: 'global' },
    effects: [{ kind: 'buff', duration: 10, modifiers: [{ stat: 'attackRange', op: 'mul', value: 0.12 }] }],
    fx: { flash: true, particles: 'energy', color: '#7fd6ff' },
    glyph: '⌬',
  },
};
export default deputy;
