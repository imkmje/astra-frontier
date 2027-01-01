/** 끌어 겨눈 목표 원은 손가락만 따른다. 그냥 누른 스킬은 가만있는 괴수에게 먼저 가지 않는다 */
import { describe, expect, it } from 'vitest';
import { DRAG, dragAim } from '../src/arena/dragaim';
import { addUnit, autoAim, bodyOf, kindOf, look } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { skillNow } from '../src/arena/dread';

describe('끌어 겨누기', () => {
  it('살짝 밀린 것은 끈 것이 아니고, 한 번 끌면 되돌려도 자동 조준으로 돌아가지 않는다', () => {
    expect(dragAim(null, 9, 5).free).toBe(false);
    let m = dragAim(null, DRAG.start + 1, 0); expect(m.free).toBe(true); expect(m.x).toBeCloseTo((DRAG.start + 1) / DRAG.full);
    m = dragAim(m, 8, 0); expect(m.free).toBe(true); expect(m.x).toBeCloseTo(8 / DRAG.full);
    const back = dragAim(m, 1, -1); expect(back).toEqual(m);
  });
  it('끈 만큼 고르게 늘고, 끝을 넘겨 끌면 사거리 끝에 머문다', () => { for (const l of [20, 40, 84]) expect(dragAim(null, 0, l).y).toBeCloseTo(l / DRAG.full); const m = dragAim(null, 300, 400); expect(Math.hypot(m.x, m.y)).toBeCloseTo(1); });
});

describe('그냥 누른 스킬의 자동 조준', () => {
  const stage = () => {
    const a = createArena({ hero: 'canon', seed: 9, map: 'horizon' } as never); for (let i = 0; i < 5; i++) stepArena(a);
    a.nextWave = 1e9; for (const o of a.heroes) { o.ai = false; o.attack = false; } a.b.time = 200; stepArena(a);
    const beast = a.b.units.find((x) => kindOf(a, x) === 'beast' && x.pos.x < 1900)!; a.b.units = a.b.units.filter((x) => x === beast || ['hero', 'core'].includes(kindOf(a, x)));
    const h = a.heroes[0], u = bodyOf(a, h)!, i = h.def.skills.findIndex((s) => s.aim === 'point'), s = skillNow(a, h, i); a.heroes.slice(1).forEach((o) => { bodyOf(a, o)!.pos = { x: o.side === 'player' ? 150 : 3850, y: 500 }; });
    const put = (d: number) => { u.pos = { x: beast.pos.x - d, y: beast.pos.y }; u.facing = Math.PI; look(a); }; return { a, h, u, i, s, beast, put };
  };
  it('곁에 병사가 있으면 더 가까운 가만있는 괴수에게 가지 않는다. 괴수뿐이면 괴수를 노린다', () => {
    const { a, h, u, i, s, beast, put } = stage(); put(s.range * 0.4); const near = autoAim(a, h, i); expect(Math.hypot(near.x - beast.pos.x, near.y - beast.pos.y)).toBeLessThan(s.size);
    const m = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x: u.pos.x - s.range * 0.9, y: u.pos.y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0 } as never, { hp: 5000, atk: 0, cd: 9, range: 1, speed: 0, body: 9 }); look(a);
    const p = autoAim(a, h, i); expect(Math.hypot(p.x - m.pos.x, p.y - m.pos.y)).toBeLessThan(s.size);
  });
  it('닿지 않는 가만있는 괴수 쪽으로 끌려가지 않는다', () => { const { a, h, u, i, s, put } = stage(); put(s.range + 150); const p = autoAim(a, h, i); expect(p.x).toBeLessThan(u.pos.x); expect(s.range).toBeGreaterThan(0); });
});
