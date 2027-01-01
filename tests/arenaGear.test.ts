/** 1.32.0 의 새 완성품 여섯 (gear.ts): 언제 일어나고, 언제 일어나지 않고, 겹치면 어떻게 되는지. 회복·보호막·묶기는 모든 영웅의 스킬로 훑는다 */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { doing, hand } from '../src/arena/diary';
import { fear, feared } from '../src/arena/dread';
import { chained, gearWord, waitOf } from '../src/arena/gear';
import { HEROES, HERO_KEYS, type HeroKey } from '../src/arena/heroes';
import { BUILD, GIFT, ITEMS, TRAIT_TEXT, gearOf, itemById, planFor } from '../src/arena/items';
import { cocoonOf, openSpot, root, rooted } from '../src/arena/links';
import { MAP_H } from '../src/arena/map';
import { addUnit, autoBuy, bodyOf, cast, give, heal, hurt, kindOf, slow, strike, stun, type ArenaState } from '../src/arena/rules';
import { createArena } from './calmArena';
import { stepArena, towersLeft } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';

const NEW = ['chaser', 'longscope', 'wellspring', 'chainweight', 'boiler', 'secondheart'], BIG = 9000;
const run = (a: ArenaState, sec: number, each?: () => void) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) { stepArena(a); each?.(); } };
/** 내 영웅 곁에 동료 하나와 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duel = (me: HeroKey, item: string | null = null, holder = 0) => {
  const mates = (['velo', 'lennox', 'cecilia'] as HeroKey[]).filter((k) => k !== me).slice(0, 2), foes = (['halvar', 'orr', 'bran'] as HeroKey[]).filter((k) => k !== me);
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, ...mates], enemy: [foes[0], foes[1], 'teres'] } } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; give(a, o, 9999, 0); o.gold = 0; } run(a, 0.1);
  const s = openSpot({ x: 1950, y: MAP_H / 2 }, { x: 1950, y: MAP_H / 2 }), at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; v.stats.maxHp = BIG; v.hp = BIG / 2; return v; };
  const u = at(0, s.x, s.y), m = at(1, s.x - 60, s.y + 20); at(2, s.x - 900, s.y); const v = at(3, s.x + 90, s.y), w = at(4, s.x + 900, s.y); at(5, s.x + 900, s.y + 200);
  if (item) a.heroes[holder].items = [item]; for (const o of a.heroes) { o.boosts = []; o.rushUntil = 0; } return { a, h: a.heroes[0], mate: a.heroes[1], foe: a.heroes[3], u, m, v, w, s };
};
const mob = (a: ArenaState, x: number, y: number) => { const t = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 } as never, { hp: BIG, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; return t; };

describe('물건 표', () => {
  it('여섯 모두 값과 재료, 글, 추천할 영웅이 있고 글의 숫자가 규칙과 같다', () => {
    for (const id of NEW) { const x = itemById.get(id)!; expect(x.cost).toBeGreaterThanOrEqual(900); expect(x.cost).toBeLessThanOrEqual(1350); expect(x.from!.every((f) => !itemById.get(f)!.from)).toBe(true); expect(x.cost).toBeGreaterThan(x.from!.reduce((n, f) => n + itemById.get(f)!.cost, 0)); expect(Object.values(BUILD).filter((l) => l.includes(id)).length, id).toBeGreaterThanOrEqual(5); }
    expect(new Set(ITEMS.map((x) => x.icon)).size).toBe(ITEMS.length); expect(new Set(ITEMS.map((x) => x.name)).size).toBe(ITEMS.length);
    const says = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t).toContain(String(x))), G = GIFT, p = (v: number) => `${+(v * 100).toFixed(1)}%`;
    says(TRAIT_TEXT.chase, `${G.chase.sec}초`, p(G.chase.speed), p(G.chase.cut)); says(TRAIT_TEXT.far, p(G.far.more), G.far.least, '근접'); says(TRAIT_TEXT.gift, p(G.gift)); says(TRAIT_TEXT.chain, `${G.chain.sec}초`, p(G.chain.more)); says(TRAIT_TEXT.steam, `반경 ${G.steam.r}`, p(G.steam.hp), `${G.steam.calm}초`); says(TRAIT_TEXT.heart, `${G.heart.sec}초`, p(G.heart.shield), `${G.heart.wait}초`);
  });
  it('긴 조준경은 사거리가 짧은 영웅에게 추천하지 않는다', () => { for (const k of HERO_KEYS) if (BUILD[k].includes('longscope')) expect(HEROES[k].range, k).toBeGreaterThanOrEqual(GIFT.far.least); });
  it('추천의 앞 두 자리는 예전 물건이고, 상대를 보고 앞당긴다', () => {
    for (const k of HERO_KEYS) for (const id of BUILD[k].slice(0, 2)) expect(NEW.includes(id), `${k} ${id}`).toBe(false);
    const foe = (key: HeroKey) => ({ key, lifesteal: 0, cls: HEROES[key].cls }), hunters = (['skadi', 'seraph', 'veil'] as HeroKey[]).map(foe), wall = (['grit', 'bran', 'loco'] as HeroKey[]).map(foe);
    expect(planFor('morgan', hunters).list[3]).toBe('secondheart'); expect(planFor('morgan', hunters).why).toContain('파고드는'); expect(planFor('borea', wall).list[2]).toBe('chainweight'); expect(planFor('bran', hunters).why).toBeNull();
  });
  it('컴퓨터 영웅은 골드가 모이면 새 물건까지 갖춘다', () => {
    const a = createArena({ hero: 'ion', seed: 5, teams: { player: ['ion', 'teres', 'orr'], enemy: ['borea', 'bran', 'velo'] } } as never); stepArena(a); const got = new Set<string>();
    for (const h of a.heroes) { h.gold = 99999; h.plan = { list: BUILD[h.def.key], why: null }; autoBuy(a, h); for (const id of h.items) got.add(id); } for (const id of NEW) expect(got.has(id), id).toBe(true);
  });
});

describe('쫓는 칼날', () => {
  const kill = (helper: boolean) => { const { a, h, mate, u, v } = duel('ion', 'chaser'); h.def = { ...h.def, cls: 'vanguard' }; /* 추격의 힘은 빼고 견준다 */ h.cds = [10, 0, 10, 40]; if (helper) hurt(a, v, 5, { hero: 0, uid: u.uid }); hurt(a, v, 1e7, { hero: helper ? 1 : 0, uid: helper ? mate.uid : u.uid }); return { a, h, mate, u }; };
  it('쓰러뜨리거나 도우면 빨라지고, 궁극기를 뺀 스킬의 남은 대기 시간이 준다', () => {
    for (const helper of [false, true]) { const { a, h, mate, u } = kill(helper), sp = (): number | undefined => h.boosts.find((x) => x.id === 'chaser')?.speed; expect(h.cds).toEqual([7, 0, 7, 40]); expect(sp()).toBe(GIFT.chase.speed); expect(gearWord(a, h, u)).toBe('추격'); expect(mate.boosts.some((x) => x.id === 'chaser')).toBe(false); run(a, GIFT.chase.sec + 0.1); expect(sp()).toBeUndefined(); expect(gearWord(a, h, u)).toBe(''); }
  });
  it('병사를 쓰러뜨리거나, 내가 쓰러져 있으면 일어나지 않는다', () => {
    const { a, h, u, v } = duel('ion', 'chaser'), t = mob(a, u.pos.x + 50, u.pos.y); hurt(a, t, 1e7, { hero: 0, uid: u.uid }); expect(h.boosts.some((x) => x.id === 'chaser')).toBe(false);
    hurt(a, v, 5, { hero: 0, uid: u.uid }); h.cds = [10, 10, 10, 10]; hurt(a, u, 1e7, { hero: 3, uid: v.uid }); hurt(a, v, 1e7, { hero: 1, uid: a.heroes[1].uid }); expect(h.boosts).toEqual([]); expect(h.cds[0]).toBe(10);
  });
});

describe('긴 조준경', () => {
  const shot = (me: HeroKey, item: string | null, gap: number, foe: 'hero' | 'mob' = 'hero') => { const { a, h, u, v } = duel(me, item), t = foe === 'hero' ? v : mob(a, u.pos.x + 1, u.pos.y); t.pos = { x: u.pos.x + gap * u.stats.attackRange + u.radius + t.radius, y: u.pos.y }; run(a, 0.1); h.combo = 0; u.cooldown = 0; const n = a.b.projectiles.length; expect(strike(a, u, t)).toBe(true); return a.b.projectiles.length > n ? a.b.projectiles[n].damage : a.swings[a.swings.length - 1].dmg; };
  it('사거리의 4분의 3보다 멀 때만 는다. 병사에게도 는다', () => { for (const foe of ['hero', 'mob'] as const) { expect(shot('lennox', 'longscope', 0.9, foe) / shot('lennox', null, 0.9, foe)).toBeCloseTo(1 + GIFT.far.more); expect(shot('lennox', 'longscope', 0.6, foe) / shot('lennox', null, 0.6, foe)).toBeCloseTo(1); } });
  it('근접 영웅은 얻지 못한다', () => { for (const k of ['velo', 'ion', 'magna'] as HeroKey[]) expect(shot(k, 'longscope', 0.9) / shot(k, null, 0.9), k).toBeCloseTo(1); });
});

describe('마르지 않는 샘', () => {
  it('내가 우리 영웅과 나에게 주는 회복만 는다. 병사와 적, 임자 없는 회복은 그대로다', () => {
    const { a, h, u, m, v } = duel('orr', 'wellspring'), t = mob(a, u.pos.x, u.pos.y + 90); t.side = 'player'; t.hp = 100; const got = (x: typeof u, who: number | null) => { const was = x.hp; doing(who, () => heal(a, x, 100)); return x.hp - was; };
    expect(got(m, h.id)).toBeCloseTo(100 * (1 + GIFT.gift)); expect(got(u, h.id)).toBeCloseTo(100 * (1 + GIFT.gift)); expect(got(m, 1)).toBeCloseTo(100); expect(got(m, null)).toBeCloseTo(100); expect(got(t, h.id)).toBeCloseTo(100); expect(got(v, h.id)).toBeCloseTo(100); expect(hand()).toBeNull();
  });
  it('흡혈은 늘지 않는다', () => { const by = (item: string | null) => { const { a, u, v } = duel('velo', item); u.hp = 400; const was = u.hp; hurt(a, v, 300, { hero: 0, uid: u.uid, basic: true }); return u.hp - was; }; expect(by(null)).toBeGreaterThan(5); expect(by('wellspring')).toBeCloseTo(by(null)); });
  /** 회복이나 보호막을 주는 스킬: 물건이 있으면 늘어야 한다 */
  const GIVES: Array<[HeroKey, number]> = [['exmachina', 3], ['tonica', 3], ['ruen', 0], ['ruen', 2], ['ruen', 3], ['janu', 2], ['ironclad', 2], ['silla', 2], ['odra', 1], ['odra', 3], ['oyeon', 2], ['linnea', 0], ['linnea', 2], ['linnea', 3], ['loco', 1], ['viator', 3], ['lethe', 2], ['nubi', 1], ['nubi', 3], ['tamar', 2], ['marta', 1], ['vesper', 2], ['aster', 2], ['grit', 2], ['tarae', 3], ['helia', 1], ['arche', 1], ['riko', 0], ['ursha', 2]];
  const gain = (k: HeroKey, i: number, item: string | null, holder = 0) => {
    const { a, h, v } = duel(k, item, holder); let n = 0; const last = new Map<number, [number, number]>(); cast(a, h, i, { ...v.pos });
    const look = () => { for (const o of [0, 1]) { const u = bodyOf(a, a.heroes[o]); if (!u) continue; const c = cocoonOf(a, u)?.hp ?? 0, w = last.get(o) ?? [BIG / 2, 0]; n += Math.max(0, u.hp - w[0]) + Math.max(0, c - w[1]); last.set(o, [u.hp, c]); } }; look(); run(a, 9, look); return n;
  };
  it('회복이나 보호막을 주는 스킬은 모두 늘고, 곁의 동료가 가진 것으로는 늘지 않는다', () => { for (const [k, i] of GIVES) { const p = gain(k, i, null); expect(gain(k, i, 'wellspring') - p, `${k} ${i}`).toBeGreaterThan(15); expect(gain(k, i, 'wellspring', 1), `${k} ${i}`).toBeCloseTo(p, 3); } }, 120000);
  it('보호막을 적는 곳은 하나도 빠짐없이 이 물건을 거친다', () => {
    let n = 0; for (const f of readdirSync('src/arena').filter((x) => x.endsWith('.ts') && x !== 'boons.ts')) readFileSync(`src/arena/${f}`, 'utf8').split('\n').forEach((l, k, all) => { if (/cocoon = \{ hp/.test(l)) { n++; expect(`${all[k - 1]}${l}${f === 'relic.ts' || f === 'dread.ts' ? all.slice(k - 3, k).join('') : ''}`, `${f}:${k + 1}`).toMatch(/giftMul|shielded/); } }); expect(n).toBeGreaterThanOrEqual(9);
  });
});

describe('사슬 추', () => {
  it('느리게 하거나, 묶거나, 발을 묶거나, 겁주면 한동안 우리 편 모두에게서 피해를 더 입는다', () => {
    const acts: Array<[string, (a: ArenaState, v: NonNullable<ReturnType<typeof bodyOf>>) => void]> = [['느려짐', (a, v) => slow(a, v, 0.2, 1)], ['묶임', (a, v) => stun(a, v, 0.3)], ['발 묶임', (a, v) => root(a, v, 0.3)], ['공포', (a, v) => { fear(a, v, 0.3, { x: 0, y: 0 }); }]];
    for (const [name, f] of acts) {
      const hit = (item: string | null) => { const { a, foe, v } = duel('miro', item); doing(0, () => f(a, v)); const was = v.hp; hurt(a, v, 100, { hero: 1, uid: a.heroes[1].uid, basic: true }); return { a, foe, v, dmg: was - v.hp }; }, p = hit(null), q = hit('chainweight');
      expect(q.dmg / p.dmg, name).toBeCloseTo(1 + GIFT.chain.more); expect(gearWord(q.a, q.foe, q.v)).toBe('사슬 추'); run(q.a, GIFT.chain.sec + 0.1); expect(chained(q.a, q.a.info.get(q.v.uid)), name).toBe(false);
    }
  });
  it('둘이 가져도 겹치지 않고, 시간만 다시 잡힌다. 병사와 우리 편에게는 걸리지 않는다', () => {
    const { a, v, m, u } = duel('miro', 'chainweight'); a.heroes[1].items = ['chainweight']; doing(0, () => slow(a, v, 0.2, 1)); run(a, 1); doing(1, () => slow(a, v, 0.1, 1)); const i = a.info.get(v.uid)!; expect(i.chainUntil).toBeCloseTo(a.b.time + GIFT.chain.sec);
    const was = v.hp; hurt(a, v, 100, { hero: 1, uid: m.uid, basic: true }); const once = was - v.hp; i.chainUntil = 0; const w2 = v.hp; hurt(a, v, 100, { hero: 1, uid: m.uid, basic: true }); expect(once / (w2 - v.hp)).toBeCloseTo(1 + GIFT.chain.more, 2);
    const t = mob(a, u.pos.x, u.pos.y + 60); doing(0, () => { slow(a, t, 0.2, 1); slow(a, m, 0.2, 1); }); expect(a.info.get(t.uid)!.chainUntil).toBeUndefined(); expect(a.info.get(m.uid)!.chainUntil).toBeUndefined();
  });
  it('모든 영웅의 모든 스킬: 적을 느리게 하거나 묶으면 그때마다 걸리고, 곁의 동료가 가진 것으로는 걸리지 않는다', () => {
    let hits = 0; for (const k of HERO_KEYS) for (const i of [0, 1, 2, 3]) for (const holder of [0, 1]) { const { a, h, v } = duel(k, 'chainweight', holder); v.stats.maxHp = v.hp = 90000; let bad = 0, on = 0; cast(a, h, i, { ...v.pos }); run(a, 6, () => { const held = a.b.time < v.slowUntil && v.slowFactor < 1 || rooted(a, v) || feared(a, v), c = chained(a, a.info.get(v.uid)); if (held) on++; if (holder ? c : held && !c) bad++; }); if (on && !holder) hits++; expect(bad, `${k} ${i} ${holder}`).toBe(0); }
    expect(hits).toBeGreaterThan(110);
  }, 240000);
});

describe('끓는 보일러', () => {
  it('싸우는 동안에만 초마다 둘레의 적에게 최대 체력에 따른 피해를 준다', () => {
    const { a, h, u, v } = duel('bran', 'boiler'), t = mob(a, u.pos.x, u.pos.y + 100), far = mob(a, u.pos.x, u.pos.y - 300); run(a, 2); expect(t.hp).toBe(BIG);
    hurt(a, u, 10, { hero: 3, uid: v.uid }); const was = t.hp; run(a, 0.05); const one = was - t.hp; expect(one).toBeGreaterThan(u.stats.maxHp * GIFT.steam.hp * 0.9); run(a, 0.8); expect(was - t.hp).toBeCloseTo(one); run(a, 0.3); expect(was - t.hp).toBeCloseTo(one * 2); expect(far.hp).toBe(BIG); expect(v.hp).toBeLessThan(BIG / 2 + 300);
    run(a, GIFT.steam.calm); const end = t.hp; run(a, 2); expect(t.hp).toBe(end); expect(h.lastHit).toBeGreaterThan(0);
  });
  it('건물은 해치지 않고, 포탑이 이 피해로 나를 노리지 않으며, 잠든 괴수를 깨우지 않는다', () => {
    const { a, h, u, v } = duel('bran', 'boiler'), tower = a.b.units.find((x) => x.side === 'enemy' && kindOf(a, x) === 'tower')!; u.pos = { x: tower.pos.x - 80, y: tower.pos.y }; v.pos = { x: tower.pos.x - 60, y: tower.pos.y + 40 }; const was = tower.hp; h.foughtAt = a.b.time; a.aggro.clear(); run(a, 0.05); expect(v.hp).toBeLessThan(BIG / 2); expect(tower.hp).toBe(was); expect(a.aggro.has(u.uid)).toBe(false); expect(towersLeft(a, 'enemy')).toBeGreaterThan(0);
    const b = mob(a, u.pos.x, u.pos.y + 50); a.info.get(b.uid)!.kind = 'beast'; a.info.get(b.uid)!.camp = 0; h.foughtAt = a.b.time; h.steamAt = 0; const hp = b.hp; run(a, 0.04); expect(b.hp).toBe(hp); expect(a.info.get(b.uid)!.rage ?? null).toBeNull();
  });
});

describe('두 번째 심장', () => {
  it('쓰러질 피해를 한 번 버티고 보호막을 두른다. 기다리는 동안에는 다시 일어나지 않는다', () => {
    const { a, h, u, v } = duel('teres', 'secondheart'), from = { hero: 3, uid: v.uid }; hurt(a, u, 1e7, from); expect(u.hp).toBeCloseTo(1); expect(h.deaths).toBe(0); expect(cocoonOf(a, u)!.hp).toBeCloseTo(u.stats.maxHp * GIFT.heart.shield); expect(gearWord(a, h, u)).toBe('두 번째 심장'); expect(waitOf(a, h, 'secondheart')).toBe(GIFT.heart.wait); expect(waitOf(a, h, 'edge')).toBe(0);
    run(a, GIFT.heart.sec + 0.1); expect(cocoonOf(a, u)).toBeNull(); hurt(a, u, 1e7, from); expect(h.deaths).toBe(1); expect(u.hp).toBeLessThanOrEqual(0);
  });
  it('때가 되면 다시 일어나고, 쓰러지지 않을 피해에는 쓰이지 않는다', () => { const { a, h, u, v } = duel('teres', 'secondheart'), from = { hero: 3, uid: v.uid }; hurt(a, u, 100, from); expect(h.heartAt).toBeUndefined(); hurt(a, u, 1e7, from); a.b.time += GIFT.heart.wait + 1; u.hp = 500; hurt(a, u, 1e7, from); expect(h.deaths).toBe(0); expect(u.hp).toBeCloseTo(1); });
  it('균열과 남의 쉼터의 피해, 처형은 버티지 못한다', () => {
    for (const from of [{ hero: null, uid: null, burn: true as const }, { hero: null, uid: null, pure: true }]) { const { a, h, u } = duel('teres', 'secondheart'); hurt(a, u, 1e7, from); expect(h.deaths).toBe(1); }
    const { a, foe, u, v } = duel('teres'); foe.items = ['secondheart']; a.gate = { boons: ['execute'], b: { twice: 0, hits: 0, casts: 0, up: false, shell: 0, mark: {} } } as never; v.hp = v.stats.maxHp * 0.05; hurt(a, v, 1, { hero: 0, uid: u.uid, basic: true }); expect(foe.deaths).toBe(1); expect(foe.heartAt).toBeUndefined();
  });
  it('쓰러지지 않는 스킬이 먼저 막고, 그동안에는 쓰이지 않는다', () => { const { a, h, u, v } = duel('teres', 'secondheart'); a.info.get(u.uid)!.vow = { at: a.b.time, until: a.b.time + 2 }; hurt(a, u, 1e7, { hero: 3, uid: v.uid }); expect(u.hp).toBeCloseTo(1); expect(h.heartAt).toBeUndefined(); a.info.get(u.uid)!.vow = undefined; a.info.get(u.uid)!.salute = { until: a.b.time + 2 } as never; hurt(a, u, 1e7, { hero: 3, uid: v.uid }); expect(h.deaths).toBe(0); expect(h.heartAt).toBeUndefined(); });
  it('시간이 멈춘 동안 쌓인 피해가 한꺼번에 들어와도 한 번은 버틴다', () => { const { a, h, u, v } = duel('teres', 'secondheart'); a.info.get(u.uid)!.still = { until: a.b.time + 0.3, bank: [{ hero: 3, uid: v.uid, art: 0, swing: true, dmg: 1e5 }] }; run(a, 0.4); expect(h.deaths).toBe(0); expect(h.heartAt).toBeGreaterThan(0); });
});

describe('이어하기', () => {
  it('새 물건이 일어난 한가운데에서 적고 되살려도 똑같이 이어진다', () => {
    const { a, h, u, v } = duel('miro'); h.items = [...NEW]; h.gear = gearOf(NEW); a.heroes[3].items = ['boiler', 'chainweight']; cast(a, h, 0, { ...v.pos }); run(a, 0.5); hurt(a, u, 1e7, { hero: 3, uid: v.uid }); run(a, 0.2);
    const b = fromText(toText(a)), key = (x: ArenaState) => JSON.stringify([x.b.time, x.heroes.map((o) => [bodyOf(x, o)?.hp, o.heartAt, o.steamAt, o.foughtAt, o.cds]), [...x.info.values()].map((i) => [i.chainUntil, i.cocoon])]); expect(b.heroes[0].heartAt).toBe(h.heartAt); run(a, 6); run(b, 6); expect(key(b)).toBe(key(a));
  });
});
