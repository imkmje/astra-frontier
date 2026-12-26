import { describe, expect, it } from 'vitest';
import { drawMap } from '../src/arena/Setup';
import { ITEMS, SLOTS, itemById } from '../src/arena/items';
import { MAP_IDS } from '../src/arena/map';
import { buy, canShop, heroAtk, sell, unbuy } from '../src/arena/rules';
import { FOR, SORT_KEYS, changes, makes, sortsOf, whyNot } from '../src/arena/shoptalk';
import { createArena, stepArena } from '../src/arena/sim';

const start = (gold: number) => { const a = createArena({ hero: 'velo', seed: 5 }), h = a.heroes[0]; stepArena(a); h.gold = gold; return { a, h }; };
describe('상점', () => {
  it('완성품마다 쓰임새 한마디와 갈래가 있고, 재료마다 만들 것이 있다', () => {
    for (const x of ITEMS) if (x.from) { expect(FOR[x.id], x.id).toBeTruthy(); expect(sortsOf(x).length, x.id).toBeGreaterThan(0); } else expect(makes(x).length, x.id).toBeGreaterThan(0);
    for (const k of SORT_KEYS) expect(ITEMS.filter((x) => x.from && sortsOf(x).includes(k)).length).toBeGreaterThan(2);
  });
  it('보여 준 능력치가 사고 난 뒤의 능력치와 같다 (재료로 들어간 몫까지)', () => {
    const { a, h } = start(9999); buy(a, h, itemById.get('edge')!);
    for (const x of ITEMS) { const seen = changes(h, x).find((c) => c.name === '공격력'), was = [...h.items], gold = h.gold; expect(buy(a, h, x), x.id).toBe(true); if (seen) expect(seen.next).toBe(`${Math.round(heroAtk(h))}`); expect(unbuy(a, h)).toBe(true); expect(h.items).toEqual(was); expect(h.gold).toBe(gold); }
  });
  it('산 것과 판 것을 온 값에 되돌리고, 쉼터를 떠나면 되돌리지 못한다', () => {
    const { a, h } = start(3000), saw = itemById.get('bloodsaw')!; buy(a, h, itemById.get('edge')!); buy(a, h, saw); expect(h.items).toEqual(['bloodsaw']); expect(sell(a, h, 0)).toBe(true);
    expect(unbuy(a, h)).toBe(true); expect(h.items).toEqual(['bloodsaw']); expect(unbuy(a, h)).toBe(true); expect(h.items).toEqual(['edge']); expect(unbuy(a, h)).toBe(true); expect(h.items).toEqual([]); expect(h.gold).toBe(3000); expect(unbuy(a, h)).toBe(false);
    expect(a.diary!.bag).toEqual([]); expect(a.diary!.spent).toBe(0); expect(a.diary!.back).toBe(0);
    buy(a, h, itemById.get('edge')!); a.b.units.find((u) => u.uid === h.uid)!.pos = { x: 1500, y: a.b.units.find((u) => u.uid === h.uid)!.pos.y }; expect(canShop(a, h)).toBe(false); stepArena(a); expect(h.undo).toEqual([]);
  });
  it('판 돈을 이미 썼으면 판 것을 되돌리지 못한다', () => { const { a, h } = start(1300); buy(a, h, itemById.get('starblade')!); sell(a, h, 0); h.gold = 100; expect(unbuy(a, h)).toBe(false); expect(h.items).toEqual([]); });
  it('못 사는 까닭을 말한다', () => {
    const { a, h } = start(100), e = itemById.get('edge')!; expect(whyNot(h, e, false)).toContain('쉼터'); expect(whyNot(h, e, true)).toContain('250 골드가 모자'); h.gold = 9999; expect(whyNot(h, e, true)).toBe('');
    for (let i = 0; i < SLOTS; i++) buy(a, h, itemById.get('boots')!); expect(whyNot(h, e, true)).toContain('가방이 찼'); expect(whyNot(h, itemById.get('gale')!, true)).toBe('');
  });
});
describe('무작위 전장', () => {
  it('바로 앞 전장은 나오지 않고 나머지는 고루 나온다', () => { for (const last of MAP_IDS) { const got = new Set(Array.from({ length: 30 }, (_, i) => drawMap(last, i / 30))); expect(got.has(last)).toBe(false); expect(got.size).toBe(MAP_IDS.length - 1); } expect(drawMap(null, 1)).toBe(MAP_IDS[MAP_IDS.length - 1]); });
});
