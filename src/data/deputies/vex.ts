import type { DeputyDef } from '../../engine/types';

/** 부관 전용 인물 (1.1.0): 벡스 — 폭파 전문가 */
const deputy: DeputyDef = {
  id: 'dp_vex',
  name: '벡스',
  title: '폭파 전문가',
  themeColor: '#ff7a59',
  passive: {
    id: 'dp_vexCharges',
    name: '성형 작약',
    description: '모든 병력의 공격력이 5% 늘어나고, 시설(전초 기지·핵심 등)에 주는 피해가 20% 늘어납니다.',
    modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.05 }, { stat: 'siegeDamage', op: 'mul', value: 0.2 }],
  },
  skill: {
    id: 'dp_vexDemolition',
    name: '원격 폭파',
    description: '지정한 곳에 1초 뒤 큰 폭발을 일으킵니다 (피해 200, 시설에는 1.5배).',
    cooldown: 55,
    etherCost: 30,
    unlockLevel: 1,
    targeting: { type: 'point', previewRadius: 110 },
    effects: [{ kind: 'damageArea', radius: 110, damage: 200, delay: 1, siegeMultiplier: 1.5 }],
    fx: { shake: 0.5, flash: true, particles: 'debris', color: '#ff7a59' },
    glyph: '✹',
  },
};
export default deputy;
