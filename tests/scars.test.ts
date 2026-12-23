import { describe, expect, it } from 'vitest';
import { stampOf, type Stamp } from '../src/render3d/scars';
import { SkillScars, strikeStamps } from '../src/render3d/skillScars';
import type { ActiveEffectState, BattleState } from '../src/engine/types';

describe('5.81 전투 흔적', () => {
  it('공중에서 터진 것과 아주 작은 폭발은 땅에 자국을 남기지 않는다', () => {
    expect(stampOf(0, 0, 1, 6)).toBeNull();
    expect(stampOf(0, 0, 0.2, 0)).toBeNull();
  });
  it('작은 폭발은 그을리기만 하고, 큰 폭발은 땅이 파인다', () => {
    const a = stampOf(0, 0, 0.6, 0)!, b = stampOf(0, 0, 2.2, 0)!;
    expect(a.soot).toBeGreaterThan(0); expect(a.pit).toBe(0);
    expect(b.pit).toBeGreaterThan(0.4); expect(b.r).toBeGreaterThan(a.r); expect(b.soot).toBeGreaterThan(a.soot);
  });
  it('아무리 큰 폭발도 자국 크기에 끝이 있다', () => {
    expect(stampOf(0, 0, 50, 0)!.r).toBeLessThan(12);
  });
});

describe('5.91 스킬 흔적', () => {
  const fx = (over: Partial<ActiveEffectState>): ActiveEffectState => ({ id: 1, effect: { kind: 'damageArea', radius: 100, damage: 1, delay: 0.5 }, side: 'player', pos: { x: 100, y: 100 }, dir: 0, elapsed: 0, ticks: 0, hp: 0, scale: 1, done: false, ...over });
  const run = (frames: ActiveEffectState[][]): Stamp[] => {
    const out: Stamp[] = [], v = new SkillScars(0.1, (s) => out.push(s));
    for (const effects of frames) v.update({ effects } as unknown as BattleState);
    return out;
  };
  it('맞는 순간에 한 번만 찍고, 그 전에는 찍지 않는다', () => {
    const e = { sourceSkillId: 'odr_quake' };
    expect(run([[fx(e)]])).toHaveLength(0);
    const once = run([[fx(e)], [fx({ ...e, elapsed: 0.5 })]]).length;
    expect(once).toBeGreaterThan(0);
    expect(run([[fx(e)], [fx({ ...e, elapsed: 0.5 })], [fx({ ...e, elapsed: 0.6 })], []])).toHaveLength(once);
    expect(run([[fx(e)], []])).toHaveLength(once); // 보기 전에 맞고 사라진 것
  });
  it('얼음은 서리만, 물과 소리는 아무것도 남기지 않는다', () => {
    const ice = strikeStamps(0, 0, 8, 'ice');
    expect(ice).toHaveLength(1); expect(ice[0].frost).toBeGreaterThan(0); expect(ice[0].soot).toBe(0);
    expect(strikeStamps(0, 0, 8, 'water')).toHaveLength(0); expect(strikeStamps(0, 0, 8, 'echo')).toHaveLength(0);
  });
  it('아주 넓은 궁극기도 자국 크기와 개수에 끝이 있다', () => {
    const a = strikeStamps(0, 0, 90, 'tech');
    expect(a.length).toBeLessThan(8); expect(a[0].r).toBeLessThan(23);
  });
});
