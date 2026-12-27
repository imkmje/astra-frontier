import { describe, expect, it } from 'vitest';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import { ITEMS } from '../src/arena/items';
import { PURSE, TROOP_CUT, bodyOf, give, heroArmor, heroAtk, hurt, kindOf, troopCut, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 레벨이 오르면 병사 잡기가 쉬워져야 한다 (1.3.2: 전에는 병사가 더 빨리 단단해져 갈수록 힘들었다) */
const run = (a: ArenaState, to: number) => { while (a.b.time < to && !a.winner) stepArena(a); };
const fresh = (a: ArenaState) => a.b.units.filter((u) => u.side === 'enemy' && kindOf(a, u) === 'melee').at(-1)!;

describe('영웅과 병사', () => {
  // 판을 5분까지 돌리므로 넉넉히 기다린다
  it('병사는 나온 때만큼 단단해지고, 영웅의 피해가 거의 그만큼 따라간다', () => {
    const a = createArena({ hero: 'volkova', seed: 7, auto: true }); run(a, 7); const early = a.info.get(fresh(a).uid)!; run(a, 300); const late = a.info.get(fresh(a).uid)!;
    expect(early.grown).toBe(1); expect(late.grown!).toBeGreaterThan(1.5); expect(troopCut(early, true)).toBeCloseTo(TROOP_CUT.base); expect(troopCut(late, true)).toBeCloseTo(TROOP_CUT.base * late.grown! ** TROOP_CUT.grow);
  }, 30000);
  it('어느 영웅이든 그때쯤의 레벨이면, 아이템 없이도 나중의 병사를 처음보다 적은 평타로 잡는다', () => {
    // 구성을 정해 둔다: 새 영웅이 늘 때마다 편이 바뀌면, 포탑을 앞서 무너뜨린 쪽의 더 센 병사를 재게 된다
    const a = createArena({ hero: 'volkova', seed: 7, auto: true, teams: { player: ['volkova', 'velo', 'ion'], enemy: ['hagen', 'odra', 'vespa'] } }); run(a, 7); const shots = (lv: number) => { const t = fresh(a), i = a.info.get(t.uid)!; return HERO_KEYS.map((k) => { const h = { ...a.heroes[0], level: lv, def: HEROES[k], gear: { ...a.heroes[0].gear, atk: 0 } }; return t.stats.maxHp / (heroAtk(h) * troopCut(i, true) * 100 / (100 + i.armor)); }); };
    const first = shots(1); run(a, 300); const mid = shots(5); first.forEach((n, k) => expect(mid[k], HERO_KEYS[k]).toBeLessThan(n));
  }, 30000);
  it('처음 가진 골드로 어느 재료 아이템이든 하나 살 수 있다', () => { for (const i of ITEMS) if (!i.from) expect(i.cost, i.name).toBeLessThanOrEqual(PURSE.start); });
  it('영웅끼리의 피해와 병사끼리의 피해는 그대로다', () => {
    const a = createArena({ hero: 'volkova', seed: 7, auto: true }); run(a, 7); const h = a.heroes[0], foe = a.heroes[3], v = bodyOf(a, foe)!, m = fresh(a), i = a.info.get(m.uid)!; give(a, h, 0, 0); m.hp = m.stats.maxHp = 1e5;
    const thin = (n: number) => 100 / (100 + n), byTroop = hurt(a, m, 100, { hero: null, uid: m.uid }), byHero = hurt(a, m, 100, { hero: h.id, uid: h.uid });
    expect(byTroop).toBeCloseTo(100 * thin(i.armor)); expect(byHero / byTroop).toBeCloseTo(troopCut(i, false)); expect(hurt(a, v, 100, { hero: h.id, uid: h.uid })).toBeLessThanOrEqual(100 * thin(heroArmor(foe)) * 1.15);
  });
});
