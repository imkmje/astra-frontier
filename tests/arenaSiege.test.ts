/** 포탑부터 치기: 사거리에 든 건물만 고르고, 곁에 적 영웅이 있어도 그 건물을 친다 */
import { describe, expect, it } from 'vitest';
import { pickTarget } from '../src/arena/ai';
import { bodyOf, guarded, reach, towersOf } from '../src/arena/rules';
import { SIEGE_SLACK, workNear } from '../src/arena/siege';
import { createArena, stepArena } from '../src/arena/sim';

const scene = () => { const a = createArena({ hero: 'velo', seed: 7, teams: { player: ['velo', 'lennox', 'borea'], enemy: ['halvar', 'orr', 'ion'] } }) /* 영웅이 늘어도 짝이 바뀌지 않게 정해 둔다 */, h = a.heroes[0], u = bodyOf(a, h)!, t = towersOf(a, 'enemy').find((x) => !guarded(a, x))!, foe = bodyOf(a, a.heroes.find((x) => x.side === 'enemy')!)!; return { a, h, u, t, foe }; };

describe('포탑부터 치기', () => {
  it('사거리에 들 때만 고르고, 한번 고르면 조금 벗어나도 붙든다', () => {
    const { a, h, u, t } = scene(), r = reach(u, t), at = (d: number) => { u.pos = { x: t.pos.x - d, y: t.pos.y }; };
    at(r + 5); expect(workNear(a, h, null)).toBe(null); expect(workNear(a, h, t.uid)).toBe(t);
    at(r - 5); expect(workNear(a, h, null)).toBe(t);
    at(r + SIEGE_SLACK + 5); expect(workNear(a, h, t.uid)).toBe(null);
  });
  it('앞 포탑이 막아 주는 건물과 우리 건물은 고르지 않는다', () => {
    const { a, h, u } = scene(), back = towersOf(a, 'enemy').find((x) => guarded(a, x))!, own = towersOf(a, 'player')[0];
    u.pos = { ...back.pos }; expect(workNear(a, h, null)?.uid).not.toBe(back.uid); u.pos = { ...own.pos }; expect(workNear(a, h, null)).toBe(null);
  });
  it('곁에 적 영웅이 있으면 보통은 영웅을, 고른 뒤에는 포탑을 친다', () => {
    const { a, h, u, t, foe } = scene(); u.pos = { x: t.pos.x - reach(u, t) + 5, y: t.pos.y }; foe.pos = { x: u.pos.x + 30, y: u.pos.y }; a.vis.player.add(foe.uid); h.attack = true;
    expect(pickTarget(a, h, u, 0)?.uid).toBe(foe.uid); h.focus = t.uid; expect(pickTarget(a, h, u, 0)?.uid).toBe(t.uid);
  });
  it('판이 도는 중에 눌러도 다음 한 대부터 상대가 바뀐다', () => {
    const { a, h, u, t, foe } = scene(), P = { x: t.pos.x - reach(u, t) + 5, y: t.pos.y };
    const run = (focus: number | null): number => { const from = a.b.time; while (a.b.time < from + 5) { u.hp = u.stats.maxHp; foe.hp = foe.stats.maxHp; t.hp = t.stats.maxHp; u.pos = { ...P }; foe.pos = { x: P.x + 20, y: P.y + 40 }; u.slowUntil = 0; h.attack = true; h.focus = focus; h.move = { x: 0, y: 0 }; stepArena(a); if (u.targetUid === (focus ?? foe.uid)) return a.b.time - from; } return 99; };
    run(null); for (let i = 0; i < 3; i++) { expect(run(t.uid)).toBeLessThan(1.2); expect(run(null)).toBeLessThan(1.2); }
  });
});
