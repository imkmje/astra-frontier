/** 벼리기: 여섯 칸이 완성품으로 찬 뒤 가진 완성품 하나의 기본 능력치를 늘린다 (items.ts HONE) */
import { describe, expect, it } from 'vitest';
import { diaryText } from '../src/arena/diarytext';
import { kitOf, type GateStart } from '../src/arena/gate';
import { newRun, planNow, startOf } from '../src/arena/gates';
import { HONE, ITEMS, allMade, gearOf, honedStats, itemById, itemName, nextHone, sellPrice } from '../src/arena/items';
import { PurseWatch, buyable } from '../src/arena/mystate';
import { logOf } from '../src/arena/record';
import { autoBuy, bodyOf, buy, canHone, heroAtk, heroHp, hone, nextUp, planOf, sell, unbuy, type ArenaState, type HeroSt } from '../src/arena/rules';
import { honeGains, whyNotHone } from '../src/arena/shoptalk';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';
import { worth } from '../src/arena/tape';

const SIX = ['bloodsaw', 'gale', 'titanheart', 'starblade', 'redoath', 'bulwark'];
const start = (gold: number, items = SIX, i = 0): { a: ArenaState; h: HeroSt } => { const a = createArena({ hero: 'velo', seed: 5 }), h = a.heroes[i]; stepArena(a); h.gold = 99999; for (const id of items) buy(a, h, itemById.get(id)!); h.gold = gold; h.undo = []; return { a, h }; };

describe('벼리기', () => {
  it('값을 내고 기본 능력치만 늘린다. 한 물건에 한 번', () => {
    const { a, h } = start(HONE.cost * 2 + 5), atk = heroAtk(h), was = { ...h.gear };
    expect(hone(a, h, 'starblade')).toBe(true); expect(h.gold).toBe(HONE.cost + 5); expect(h.items).toEqual(SIX); expect(h.honed).toEqual(['starblade']);
    expect(h.gear.atk - was.atk).toBe(Math.round(40 * HONE.by)); expect(heroAtk(h)).toBeGreaterThan(atk); expect(bodyOf(a, h)!.stats.attackDamage).toBe(heroAtk(h)); expect(h.gear.hp).toBe(was.hp);
    expect(hone(a, h, 'starblade')).toBe(false); expect(hone(a, h, 'thornmail')).toBe(false); expect(h.gold).toBe(HONE.cost + 5);
  });
  it('여섯 칸이 모두 완성품이어야 하고, 골드와 쉼터가 있어야 한다', () => {
    const five = start(9999, SIX.slice(0, 5)); expect(hone(five.a, five.h, 'starblade')).toBe(false); expect(whyNotHone(five.h, itemById.get('starblade')!, true)).toContain('여섯 칸을 채우면');
    buy(five.a, five.h, itemById.get('edge')!); expect(five.h.items.length).toBe(6); expect(allMade(five.h.items)).toBe(false); expect(hone(five.a, five.h, 'starblade')).toBe(false); expect(nextUp(five.a, five.h)?.id).toBe('secondheart');
    const { a, h } = start(HONE.cost - 1); expect(hone(a, h, 'starblade')).toBe(false); expect(whyNotHone(h, itemById.get('starblade')!, true)).toBe('1 골드가 모자랍니다');
    h.gold = 9999; bodyOf(a, h)!.pos.x = 1500; expect(hone(a, h, 'starblade')).toBe(false); expect(whyNotHone(h, itemById.get('starblade')!, false)).toContain('쉼터');
  });
  it('모든 완성품에서 적힌 능력치가 저마다 늘고, 한도는 그대로 지킨다', () => {
    for (const x of ITEMS.filter((i) => i.from)) for (const [k, v] of Object.entries(x.stats)) expect(honedStats(x)[k as keyof typeof x.stats]!, `${x.id} ${k}`).toBeGreaterThan(v);
    const l = ['hourglass', 'capacitor', 'lifecross']; expect(gearOf(l, l).haste).toBe(0.4); expect(gearOf(['gale', 'marchgear'], ['marchgear']).speed).toBe(honedStats(itemById.get('marchgear')!).speed);
  });
  it('보여 준 능력치가 벼린 뒤의 능력치와 같다', () => {
    const { a, h } = start(99999); for (const id of SIX) { const g = honeGains(h, itemById.get(id)!), atk = g.find((r) => r.name === '공격력'), hp = g.find((r) => r.name === '체력'); expect(hone(a, h, id)).toBe(true); if (atk) expect(atk.next).toBe(`${Math.round(heroAtk(h))}`); if (hp) expect(hp.next).toBe(`${heroHp(h)}`); }
  });
  it('팔면 벼린 값도 같은 비율로 받고, 다시 산 것은 벼리지 않은 것이다', () => {
    const { a, h } = start(HONE.cost), gear = { ...h.gear }; hone(a, h, 'starblade'); expect(sellPrice('starblade', h.honed)).toBe(Math.round((1300 + HONE.cost) * 0.6));
    sell(a, h, 3); expect(h.gold).toBe(Math.round((1300 + HONE.cost) * 0.6)); expect(h.honed).toEqual([]); h.gold = 1300; buy(a, h, itemById.get('starblade')!); expect(h.gear).toEqual(gear); expect(itemName(itemById.get('starblade')!, h.honed)).toBe('항성 대검');
  });
  it('다른 것을 팔아 칸이 비어도 벼린 것은 그대로다', () => { const { a, h } = start(HONE.cost); hone(a, h, 'starblade'); sell(a, h, 0); expect(h.honed).toEqual(['starblade']); expect(h.gear.atk).toBe(honedStats(itemById.get('starblade')!).atk! + 24); expect(hone(a, h, 'gale')).toBe(false); });
  it('벼린 것과 벼린 것을 판 것을 온 값에 되돌린다. 판 기록에도 남지 않는다', () => {
    const { a, h } = start(HONE.cost * 2), gear = { ...h.gear }, bag = a.diary!.bag.length, spent = a.diary!.spent, back = a.diary!.back; hone(a, h, 'starblade'); hone(a, h, 'gale'); sell(a, h, 3); expect(h.honed).toEqual(['gale']);
    expect(unbuy(a, h)).toBe(true); expect(h.items).toEqual(SIX); expect(h.honed).toEqual(['starblade', 'gale']); expect(h.gold).toBe(0);
    expect(unbuy(a, h)).toBe(true); expect(h.honed).toEqual(['starblade']); expect(unbuy(a, h)).toBe(true); expect(h.honed).toBeUndefined(); expect(h.gold).toBe(HONE.cost * 2); expect(h.gear).toEqual(gear); expect(unbuy(a, h)).toBe(false);
    expect(a.diary!.bag.length).toBe(bag); expect(a.diary!.spent).toBe(spent); expect(a.diary!.back).toBe(back);
  });
  it('재산에는 벼린 값까지 들어가고, 판 기록에 벼린 때가 적힌다', () => { const { a, h } = start(HONE.cost), was = worth(h); hone(a, h, 'starblade'); expect(worth(h)).toBe(was); expect(diaryText(a)).toContain('항성 대검 벼림'); });
});

describe('벼리기를 권하고 대신 해 주는 일', () => {
  it('추천 순서대로 벼리되 장화는 맨 나중이다', () => {
    const plan = ['gale', 'starblade', 'bulwark']; expect(nextHone(SIX, [], plan)?.id).toBe('starblade'); expect(nextHone(SIX, ['starblade'], plan)?.id).toBe('bulwark'); expect(nextHone(SIX, SIX.filter((x) => x !== 'gale'), plan)?.id).toBe('gale'); expect(nextHone(SIX, SIX, plan)).toBeNull(); expect(nextHone(SIX.slice(1), [], plan)).toBeNull();
  });
  it('자동 구매와 컴퓨터는 여섯 칸을 채운 뒤에만, 골드가 닿는 만큼 벼린다', () => {
    for (const i of [0, 4]) { const { a, h } = start(0, [], i); h.gold = 99999; const got = autoBuy(a, h); expect([...h.items].sort()).toEqual([...planOf(a, h).list].sort()); expect(h.honed!.length).toBe(6); expect(got.filter((x) => x.endsWith('벼리기')).length).toBe(6); expect(nextUp(a, h)).toBeNull(); expect(buyable(a, h)).toBeNull(); }
    const { a, h } = start(HONE.cost + 200, planOf(start(0, []).a, start(0, []).h).list, 0); expect(autoBuy(a, h).length).toBe(1); expect(h.gold).toBe(200);
  });
  it('추천과 다른 완성품으로 여섯 칸을 채워도 벼릴 것을 권한다', () => { const own = ['amplifier', 'hourglass', 'frostcore', 'lifecross', 'insignia', 'capacitor'], { a, h } = start(HONE.cost, own); expect(buyable(a, h)?.id).toBe('amplifier'); h.gold--; expect(buyable(a, h)).toBeNull(); });
  it('벼릴 골드가 모이면 한 번 알린다', () => {
    const { a, h } = start(HONE.cost - 1), w = new PurseWatch(); bodyOf(a, h)!.pos.x = 1500; h.lastHurt = h.lastHit = -99; a.feed = []; w.step(a); expect(a.feed).toEqual([]); h.gold++; w.step(a); w.step(a); expect(a.feed.map((f) => f.text)).toEqual(['흡혈 톱날을 벼릴 골드가 모였습니다']);
  });
});

describe('벼린 것의 저장', () => {
  it('판을 적었다 되살려도 벼린 것과 되돌리기가 이어지고, 그 뒤의 판이 똑같이 흘러간다', () => {
    const { a, h } = start(HONE.cost); hone(a, h, 'starblade'); const b = fromText(toText(a)); expect(b.heroes[0].honed).toEqual(['starblade']); expect(b.heroes[0].gear).toEqual(h.gear);
    for (let i = 0; i < 300; i++) { stepArena(a); stepArena(b); } expect(bodyOf(b, b.heroes[0])!.pos).toEqual(bodyOf(a, h)!.pos);
    const c = fromText(toText(start(HONE.cost).a)), k = c.heroes[0]; expect(hone(c, k, 'starblade')).toBe(true); expect(unbuy(c, k)).toBe(true); expect(k.honed).toBeUndefined();
  });
  it('벼리기 전에 적은 판(칸이 없다)도 읽고 그 자리에서 벼릴 수 있다', () => { const { a } = start(HONE.cost), text = toText(a); expect(text).not.toContain('honed'); const b = fromText(text); expect(hone(b, b.heroes[0], 'bulwark')).toBe(true); });
  const gate = (kit: GateStart['kit']): ArenaState => { const r = { ...newRun('velo', 'normal', 77), n: 2, kit }, s = startOf(r), p = planNow(r); return createArena({ hero: 'velo', seed: p.seed, level: 'normal', teams: { player: ['velo', ...r.mates], enemy: p.foes }, gate: s }); };
  const bare = { items: [], gold: 0, ups: [] };
  it('관문 돌파에서는 벼릴 수 없고, 여섯 칸이 차면 권하지도 알리지도 않는다. 이어 가는 물건의 모양도 그대로다', () => {
    const a = gate([{ items: SIX, gold: 99999, ups: [] }, bare, bare]), h = a.heroes[0]; h.plan = { list: SIX, why: null }; expect(canHone(a)).toBe(false); expect(hone(a, h, 'starblade')).toBe(false); expect(nextUp(a, h)).toBeNull(); expect(buyable(a, h)).toBeNull(); expect(autoBuy(a, h)).toEqual([]);
    for (let i = 0; i < 200; i++) stepArena(a); expect(a.heroes.some((o) => o.honed)).toBe(false); expect(Object.keys(kitOf(a)[0])).toEqual(['items', 'gold', 'ups']);
  });
  it('전적의 칸은 벼리기와 상관없이 같다: 옛 판이 읽는 모양이 달라지지 않는다', () => {
    const { a, h } = start(HONE.cost); a.winner = 'player'; const was = logOf(a, new Date(0)); hone(a, h, 'starblade'); expect(Object.keys(logOf(a, new Date(0)))).toEqual(Object.keys(was)); expect(JSON.stringify(logOf(a, new Date(0)))).not.toContain('hone');
  });
});
