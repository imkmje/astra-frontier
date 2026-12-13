import type { DeputyDef } from '../../engine/types';

/** 부관 전용 인물 (1.1.0): 룩 — 의무 장교 */
const deputy: DeputyDef = {
  id: 'dp_rook',
  name: '룩',
  title: '의무 장교',
  themeColor: '#ff9fb2',
  passive: {
    id: 'dp_rookTriage',
    name: '응급 처치',
    description: '보병의 최대 체력이 8% 늘어납니다.',
    modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.08, filter: { tagsAny: ['infantry'] } }],
  },
  skill: {
    id: 'dp_rookMedevac',
    name: '의무 드론 투입',
    description: '지정 구역 안의 아군 체력을 즉시 160 회복시킵니다.',
    cooldown: 50,
    etherCost: 25,
    unlockLevel: 1,
    targeting: { type: 'point', previewRadius: 160 },
    effects: [{ kind: 'heal', amount: 160, radius: 160 }],
    fx: { particles: 'energy', color: '#ff9fb2' },
    glyph: '✚',
  },
};
export default deputy;
