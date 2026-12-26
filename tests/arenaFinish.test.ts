import { beforeEach, describe, expect, it } from 'vitest';
import { pickTarget } from '../src/arena/ai';
import { finishing } from '../src/arena/finish';
import { MAP_W, laneY } from '../src/arena/map';
import { bodyOf, hurt, isTroop, kindOf, look, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import type { UnitState } from '../src/engine/types';

let a: ArenaState, u: UnitState, foes: UnitState[];
const put = (i: number, x: number) => { const q = bodyOf(a, a.heroes[i])!; q.pos = { x, y: laneY(0, x) }; return q; };
beforeEach(() => {
  foes = [];
  a = createArena({ hero: 'grit', seed: 3, teams: { player: ['grit', 'orr', 'igna'], enemy: ['teres', 'vespa', 'morgan'] } } as never) as ArenaState;
  for (let i = 0; i < 3000 && (foes?.length ?? 0) < 2; i++) { stepArena(a); foes = a.b.units.filter((q) => q.side === 'enemy' && q.hp > 0 && isTroop(kindOf(a, q))); }
  foes = a.b.units.filter((q) => q.side === 'enemy' && q.hp > 0 && isTroop(kindOf(a, q)));
  for (let i = 1; i < 6; i++) put(i, i < 3 ? 300 : MAP_W - 300); u = put(0, 1700); a.heroes[0].ai = false;
  foes.forEach((f, i) => { f.pos = { x: 1700 + 20 + i * 4, y: u.pos.y + 8 }; f.hp = f.stats.maxHp; }); look(a);
});
describe('막타', () => {
  it('한 대면 쓰러질 병사에게만 표시하고, 실제로 한 대에 쓰러진다', () => {
    const h = a.heroes[0], f = foes[0]; expect(finishing(a, h, u, f)).toBe(false);
    let n = 0; f.hp = 1; expect(finishing(a, h, u, f)).toBe(true); while (finishing(a, h, u, f)) { f.hp += 1; n++; } f.hp -= 1; expect(n).toBeGreaterThan(5);
    hurt(a, f, u.stats.attackDamage, { hero: 0, uid: u.uid, basic: true }); expect(f.hp).toBeLessThanOrEqual(0.001);
  });
  it('사람의 공격은 때리던 병사를 두고 막타감을 먼저 친다', () => {
    const h = a.heroes[0], [f, g] = foes; expect(g).toBeTruthy(); h.attack = true; u.targetUid = f.uid; f.hp = f.stats.maxHp * 0.6; expect(pickTarget(a, h, u, 0)).toBe(f);
    g.hp = 1; expect(pickTarget(a, h, u, 0)).toBe(g); h.ai = true; expect(pickTarget(a, h, u, 0)).toBe(f);
  });
  it('닿는 곳에 적 영웅이 있으면 막타감보다 영웅이 먼저다', () => { const h = a.heroes[0], e = put(3, 1740); look(a); h.attack = true; foes[0].hp = 1; expect(pickTarget(a, h, u, 0)).toBe(e); });
});
