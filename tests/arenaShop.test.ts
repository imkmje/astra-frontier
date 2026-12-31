import fs from 'fs';
import { describe, expect, it } from 'vitest';
import { setBuyAuto } from '../src/arena/GradeBits';
import { drawMap, ruleRows, todayWord } from '../src/arena/Setup';
import { ITEMS, SLOTS, itemById } from '../src/arena/items';
import { MAP_IDS } from '../src/arena/map';
import { buy, canShop, heroAtk, sell, unbuy } from '../src/arena/rules';
import { FOR, SORT_KEYS, changes, gains, makes, sortsOf, whyNot } from '../src/arena/shoptalk';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';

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
  it('자동 구매를 켜 두어도 되돌릴 수 있고, 되돌린 뒤로는 쉼터를 떠날 때까지 다시 사지 않는다', () => {
    const { a, h } = start(400), u = a.b.units.find((x) => x.uid === h.uid)!, home = { ...u.pos }; h.shopAuto = true; stepArena(a); expect(h.items.length).toBe(1); expect(unbuy(a, h)).toBe(true); for (let i = 0; i < 40; i++) stepArena(a); expect(h.items).toEqual([]);
    const b = fromText(toText(a)); stepArena(b); expect(b.heroes[0].items).toEqual([]); // 이어 하기에도 남는다
    u.pos = { x: 1500, y: u.pos.y }; stepArena(a); expect(h.shopHold).toBeUndefined(); u.pos = home; stepArena(a); expect(h.items.length).toBe(1);
    unbuy(a, h); setBuyAuto(true, h); stepArena(a); expect(h.items.length).toBe(1); // 손으로 다시 켜면 바로 산다
  });
  it('판 돈을 이미 썼으면 판 것을 되돌리지 못한다', () => { const { a, h } = start(1300); buy(a, h, itemById.get('starblade')!); sell(a, h, 0); h.gold = 100; expect(unbuy(a, h)).toBe(false); expect(h.items).toEqual([]); });
  it('못 사는 까닭을 말한다', () => {
    const { a, h } = start(100), e = itemById.get('edge')!; expect(whyNot(h, e, false)).toContain('쉼터'); expect(whyNot(h, e, true)).toContain('250 골드가 모자'); h.gold = 9999; expect(whyNot(h, e, true)).toBe('');
    for (let i = 0; i < SLOTS; i++) buy(a, h, itemById.get('boots')!); expect(whyNot(h, e, true)).toContain('가방이 찼'); expect(whyNot(h, itemById.get('gale')!, true)).toBe('');
  });
});
describe('오늘의 관문', () => {
  it('첫 화면에 오늘의 결과를 적는다. 아직 하지 않았으면 적지 않는다', () => {
    const b = { runs: 0, n: 0, t: null, heroes: [] }; expect(todayWord(b)).toBe(''); expect(todayWord({ ...b, runs: 1 })).toBe('오늘 1번 도전해 아직 깬 관문이 없습니다'); expect(todayWord({ ...b, runs: 2, n: 3 })).toBe('오늘 2번 도전해 3관문까지 깼습니다'); expect(todayWord({ ...b, runs: 2, n: 5, t: 872 })).toContain('다섯을 모두 깼습니다 (14:32)');
  });
});
describe('무작위 전장', () => {
  it('바로 앞 전장은 나오지 않고 나머지는 고루 나온다', () => { for (const last of MAP_IDS) { const got = new Set(Array.from({ length: 30 }, (_, i) => drawMap(last, i / 30))); expect(got.has(last)).toBe(false); expect(got.size).toBe(MAP_IDS.length - 1); } expect(drawMap(null, 1)).toBe(MAP_IDS[MAP_IDS.length - 1]); });
  it('물건의 몫과 달라지는 내 능력치를 한 줄에 적고, 가진 것은 몫만 적는다', () => {
    const { h } = start(0), saw = itemById.get('bloodsaw')!, rows = gains(h, saw);
    expect(rows.slice(0, 3).map((r) => `${r.name} ${r.add}`)).toEqual(['공격력 +24', '흡혈 +10%', '체력 +180']); expect(rows.every((r) => r.next && r.up)).toBe(true);
    expect(gains(h, saw, true).map((r) => r.next)).toEqual(['', '', '']);
    for (const x of ITEMS) for (const c of changes(h, x)) expect(gains(h, x).some((r) => r.name === c.name && r.next === c.next), `${x.id} ${c.name}`).toBe(true);
  });
  it('쓰임새로 걸러도 완성품이 두 줄(열둘)을 넘지 않는다', () => { for (const k of SORT_KEYS) expect(ITEMS.filter((x) => x.from && sortsOf(x).includes(k)).length, k).toBeLessThanOrEqual(12); });
});
describe('규칙 표', () => {
  it('정규전은 모두 보통이고, 다른 규칙은 달라지는 줄만 밝다. 줄 수는 늘 같다', () => {
    expect(ruleRows('std').some((r) => r[2])).toBe(false);
    const on = (k: Parameters<typeof ruleRows>[0]) => Object.fromEntries(ruleRows(k).filter((r) => r[2]).map(([a, b]) => [a, b]));
    expect(on('blitz')).toEqual({ 시작: '레벨 3, 골드 700 더', '골드와 경험치': '2배', '건물이 받는 피해': '3배', '병사의 힘': '1.7배', '숙련 점수': '보통의 70%' });
    expect(on('storm')['스킬 대기 시간']).toBe('절반'); expect(on('duel')['이기는 조건']).toContain('15번'); expect(ruleRows('duel').length).toBe(ruleRows('std').length);
  });
  it('전장마다 가로로 넓은 풍경이 있다', () => { for (const m of MAP_IDS) expect(fs.existsSync(`public/arena/${m}-strip.webp`), m).toBe(true); });
});
