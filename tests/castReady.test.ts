import { describe, expect, it } from 'vitest';
import { castSkill, createBattle } from '../src/engine/simulation';
import { castArmedNote } from '../src/engine/castReady';
import { emit } from '../src/engine/fx';
import { missions, skillById } from '../src/data/registry';
import { RING_MIN, ringShown } from '../src/render3d/ultfx/ringVfx';
import { RING_FLOOR } from '../src/engine/renderer';

const start = (id: string) => createBattle({ mission: missions[0], loadout: { mainCommanderId: id, deputyId: 'dp_hana' }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 20, allyLevel: 5 } as Parameters<typeof createBattle>[0]);

describe('5.100 헛쓰지 않게', () => {
  for (const [cm, sk, word] of [['cecilia', 'cc_polish', '거울판'], ['cecilia', 'cc_flare', '거울판'], ['grida', 'gd_flash', '눈덩이'], ['aurea', 'au_settle', '접시'], ['silla', 'sl_spur', '신경 실'], ['fornax', 'fx_share', '벼린 병력'], ['ruen', 'ru_compost', '식물'], ['ruen', 'ru_transplant', '식물']] as const) {
    it(`${cm} ${sk}: 할 일이 없으면 에테르·대기 시간을 쓰지 않고 까닭을 말한다`, () => {
      const { state: s, ctx } = start(cm);
      const i = s.skills.findIndex((k) => k.skillId === sk);
      expect(i).toBeGreaterThanOrEqual(0);
      s.resources.ether = 500; s.skills[i].cooldownLeft = 0;
      const r = castSkill(s, ctx, i, { x: 0, y: 0 }, 0);
      expect(r.ok).toBe(false);
      expect(r.ok ? '' : r.why).toContain(word);
      expect(s.resources.ether).toBe(500);
      expect(s.skills[i].cooldownLeft).toBe(0);
    });
  }
  it('다음 행동에 걸리는 스킬은 막지 않고 무엇을 기다리는지 알려 준다', () => {
    const { state: s, ctx } = start('grida');
    const i = s.skills.findIndex((k) => k.skillId === 'gd_alarm');
    s.resources.ether = 500; s.skills[i].cooldownLeft = 0;
    expect(castSkill(s, ctx, i, { x: 0, y: 0 }, 0).ok).toBe(true);
    expect(castArmedNote(skillById.get('gd_alarm')!)).toContain('눈사태');
    expect(castArmedNote(skillById.get('cc_polish')!)).toBeNull();
  });
});

describe('5.100 고리 신호가 그려진다', () => {
  it('작은 고리는 병력 발치에, 총알마다 나오는 아주 작은 것과 구역 크기는 여기서 그리지 않는다', () => {
    const { state: s } = start('selin');
    s.particles = [];
    for (const size of [RING_MIN - 1, 60, RING_FLOOR + 1]) emit(s, 'ring', { x: 1, y: 1 }, '#ffffff', { life: 1, size });
    for (const q of s.particles) q.life = q.maxLife * 0.7;
    expect(s.particles.map((q) => !!ringShown(q))).toEqual([false, true, false]);
    const q = s.particles[1], a = ringShown(q)!;
    q.life = q.maxLife * 0.2;
    const b = ringShown(q)!;
    expect(b.d).toBeGreaterThan(a.d); expect(b.k).toBeLessThan(a.k);
  });
});
