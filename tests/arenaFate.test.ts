import { CLASS_RULE } from '../src/arena/classes';
import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { dangers } from '../src/arena/danger';
import { CARDS, COMET, DICE, FACE, FALLING, HAND, PLAY, POLE, SHIFT, SIGN, STAKE, STAR, broken, fateWord, inTri, playMul, signAt, signOf, signs, staked, starsOf, type Card } from '../src/arena/fate';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { openSpot } from '../src/arena/links';
import { MAP_H, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { toDummies } from '../src/arena/practice';
import { addUnit, bodyOf, cast, dist, give, hurt, kindOf, stunned, type ArenaState, type HeroSt } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, pack, toText, unpack } from '../src/arena/snapshot';

/** 라엘·리코 */
const NEW = ['rael', 'riko'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: HeroKey, foe: HeroKey = 'halvar', extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] }, ...extra } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const t of a.b.units) t.cooldown = 1e9; const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) give(a, o, 9999, 0); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  const mates = [at(1, s.x - 900, s.y), at(2, s.x - 900, s.y + 150)], v = at(3, s.x + 70, s.y), far = [at(4, s.x + 900, s.y), at(5, s.x + 900, s.y + 150)];
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); return { a, h, u, s, v, mates, far, foe: a.heroes[3] };
};
const FULL = 90000;
const troop = (a: ArenaState, x: number, y: number, side: 'player' | 'enemy' = 'enemy', kind: 'melee' | 'beast' = 'melee') => { const t = addUnit(a, 'ug_shield', side, 'enemyAI', { x, y }, { kind, hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0, ...(kind === 'beast' ? { camp: 0, rage: null } : {}) } as never, { hp: FULL, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; if (kind === 'beast') { t.slowFactor = 0; t.slowUntil = 1e9; } return t; };
/** 그동안 한 번에 가장 크게 잃은 체력 */
const dealt = (a: ArenaState, t: { hp: number }, sec: number) => { const to = a.b.time + sec - 1e-6; let top = 0; while (a.b.time < to) { const was = t.hp; stepArena(a); top = Math.max(top, was - t.hp); } return top; };
/** 한 번 때려 잃은 체력 */
const once = (a: ArenaState, t: { hp: number } & Parameters<typeof hurt>[1], n: number, from: Parameters<typeof hurt>[3]) => { const w = t.hp; hurt(a, t, n, from); return w - t.hp; };

/** 별 셋을 그 자리들에 띄우고 이어질 때까지 둔다 */
const hang = (a: ArenaState, h: HeroSt, l: Array<[number, number]>) => { for (const [x, y] of l) { h.cds[0] = 0; expect(cast(a, h, 0, { x, y })).toBe(true); } run(a, STAR.late + 0.05); };

describe('라엘', () => {
  it('별은 셋까지 떠 있고, 넷째를 띄우면 첫 별이 떨어져 아래의 적이 다치고 느려진다', () => {
    const { a, h, s, v } = duo('rael'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 200, y: s.y }; hang(a, h, [[s.x + 200, s.y]]); expect(v.hp).toBeLessThan(FULL); hang(a, h, [[s.x + 60, s.y - 250], [s.x + 60, s.y + 250]]); expect(starsOf(a, h).length).toBe(3); const w = v.hp; h.cds[0] = 0; cast(a, h, 0, { x: s.x - 100, y: s.y }); expect(starsOf(a, h).length).toBe(STAR.max); expect(a.fates.some((p) => p.kind === 'fall')).toBe(true); run(a, FALLING.late + 0.05); expect(w - v.hp).toBeGreaterThan(0); expect(v.slowFactor).toBeCloseTo(1 - FALLING.slow, 5);
    run(a, STAR.sec + 1); expect(starsOf(a, h).length).toBe(0);
  });
  it('가까운 별 셋은 이어지고 멀면 이어지지 않는다. 좁을수록 세다', () => {
    const at = (r: number) => signOf({ x: 0, y: 0 }, { x: r, y: 0 }, { x: r / 2, y: r * 0.866 }); expect(at(SIGN.near - 20)).toBeCloseTo(SIGN.best, 5); expect(at(SIGN.wide)).toBeCloseTo(SIGN.low, 2); expect(at(SIGN.far + 5)).toBe(0); expect(at(200)).toBeGreaterThan(at(300));
    const T = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 90 }] as const; expect(inTri({ x: 50, y: 30 }, T as never, 0)).toBe(true); expect(inTri({ x: 50, y: -30 }, T as never, 0)).toBe(false); expect(inTri({ x: 50, y: -10 }, T as never, 12)).toBe(true);
  });
  it('별자리 안의 우리 영웅은 세지고, 적은 타며 느려진다. 밖은 멀쩡하다', () => {
    const { a, h, u, s, v, far } = duo('rael'); for (const q of [v, far[0]]) q.stats.maxHp = q.hp = FULL; v.pos = { x: s.x + 60, y: s.y }; hang(a, h, [[s.x - 60, s.y - 110], [s.x - 60, s.y + 110], [s.x + 170, s.y]]); expect(signs(a, h)!.k).toBeGreaterThan(1);
    expect(dealt(a, v, 1.05)).toBeGreaterThan(3); expect(v.slowFactor).toBeLessThan(0.9); expect(h.boosts.find((b) => b.id === 'star-sign')!.atk).toBeCloseTo(SIGN.atk * signs(a, h)!.k, 5); expect(far[0].hp).toBe(FULL); expect(h.boosts.some((b) => b.id === 'star-sign')).toBe(true); u.pos = { x: s.x - 700, y: s.y }; run(a, 1.2); expect(h.boosts.some((b) => b.id === 'star-sign' && b.until > a.b.time)).toBe(false);
  });
  it('별자리 안의 적은 평타에 더 다치고, 평타가 별을 빨리 돌려준다', () => {
    const go = (on: boolean) => { const { a, h, u, s, v } = duo('rael'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 150, y: s.y }; if (on) hang(a, h, [[s.x + 60, s.y - 120], [s.x + 60, s.y + 120], [s.x + 270, s.y]]); h.cds[0] = 3; u.cooldown = 0; h.attack = true; h.fate.burn = 1e9; const d = dealt(a, v, 0.9); expect(3 - h.cds[0]).toBeGreaterThan(FALLING.haste + 0.8); expect(a.fates.some((p) => p.kind === 'ray') || !on).toBe(true); return d; }; const plain = go(false); expect(plain).toBeGreaterThan(0); expect(go(true) / plain).toBeCloseTo((1 + FALLING.through) * (1 + CLASS_RULE.controller.dmg), 1); // 별자리 안은 느려지므로 제압의 힘도 함께 걸린다
  });
  it('별똥별은 별자리 안에서 더 아프고 묶는다', () => {
    const go = (on: boolean) => { const { a, h, s, v } = duo('rael'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 200, y: s.y }; if (on) hang(a, h, [[s.x + 110, s.y - 120], [s.x + 110, s.y + 120], [s.x + 320, s.y]]); h.fate.burn = 1e9; cast(a, h, 1, v.pos); expect(dealt(a, v, COMET.late - 0.06)).toBe(0); const d = dealt(a, v, 0.12); expect(stunned(a, v)).toBe(on); return d; }; const plain = go(false); expect(go(true) / plain).toBeCloseTo(1 + COMET.more, 1);
  });
  it('별자리 옮기기: 별이 없으면 못 쓰고, 모양 그대로 옮겨 가며 지나간 적을 한 번 다치게 한다', () => {
    const { a, h, s, v } = duo('rael'); v.stats.maxHp = v.hp = FULL; expect(cast(a, h, 2, v.pos)).toBe(false); hang(a, h, [[s.x - 100, s.y - 100], [s.x - 100, s.y + 100], [s.x + 60, s.y]]); const p = starsOf(a, h).map((q) => ({ ...q.pos })), until = starsOf(a, h)[0].until; v.pos = { x: s.x + 160, y: s.y }; h.fate.burn = 1e9; let hits = 0, was = v.hp; expect(cast(a, h, 2, { x: s.x + 300, y: s.y })).toBe(true); const to = a.b.time + SHIFT.sec + 0.1; while (a.b.time < to) { stepArena(a); if (v.hp < was - 0.5) hits++; was = v.hp; } expect(hits).toBe(1); expect(v.slowFactor).toBeCloseTo(1 - SHIFT.slow, 5);
    const q = starsOf(a, h); expect(q[0].until - until).toBeCloseTo(SHIFT.more, 5); expect(dist(q[0].pos, q[1].pos)).toBeCloseTo(dist(p[0], p[1]), 3); expect(q[0].pos.x - p[0].x).toBeGreaterThan(300);
  });
  it('북극성: 0.5초 뒤 둘레가 가장 센 별자리가 되고 별이 열둘 떨어진다', () => {
    const { a, h, s, v } = duo('rael'); v.stats.maxHp = v.hp = FULL; const c = { x: s.x + 250, y: s.y }; v.pos = { ...c }; expect(HEROES.rael.skills[3].hits).toBe(POLE.sec / POLE.every); cast(a, h, 3, c); expect(signAt(a, h, c, 10)).toBe(0); run(a, POLE.late + 0.05); expect(signAt(a, h, c, 10)).toBe(SIGN.best); const p = a.fates.find((q) => q.kind === 'pole')!; run(a, POLE.sec + POLE.warn); expect(p.falls.length).toBe(POLE.sec / POLE.every); expect(p.falls.every((f) => f.hit)).toBe(true); expect(v.hp).toBeLessThan(FULL); run(a, 1); expect(signAt(a, h, c, 10)).toBe(0);
  });
  it('쓰러지거나 연습 판에서 자리를 되돌리면 별이 걷힌다', () => {
    const { a, h, u, s, foe } = duo('rael'); hang(a, h, [[s.x + 100, s.y]]); hurt(a, u, 1e7, { hero: foe.id, uid: foe.uid }); expect(starsOf(a, h).length).toBe(0);
    const P = duo('rael', 'halvar', { practice: true } as never); hang(P.a, P.h, [[P.s.x + 100, P.s.y]]); toDummies(P.a); expect(starsOf(P.a, P.h).length).toBe(0);
  });
});

describe('리코', () => {
  it('패의 힘: 다른 패가 많을수록 세고, 겹치면 절반이다', () => {
    expect(playMul(['blade'])).toBe(1); expect(playMul(['blade', 'bomb'])).toBe(PLAY.mul[2]); expect(playMul([...CARDS])).toBe(PLAY.mul[4]); expect(broken(['blade', 'blade'])).toBe(true); expect(playMul(['blade', 'blade', 'bomb'])).toBeCloseTo(PLAY.mul[2] * PLAY.broken, 6); expect([...PLAY.mul].sort((x, y) => x - y)).toEqual([...PLAY.mul]);
  });
  it('싸우지 않을 때는 겹치지 않는 두 장까지, 싸우는 동안은 넷까지 들어온다. 평타가 다음 패를 앞당긴다', () => {
    const { a, h, u, v } = duo('riko'); v.stats.maxHp = v.hp = FULL; run(a, 12); expect(h.fate.hand.length).toBe(HAND.rest); expect(broken(h.fate.hand)).toBe(false); for (let i = 0; i < 9; i++) { hurt(a, v, 1, { hero: h.id, uid: u.uid }); run(a, 1); } expect(h.fate.hand.length).toBe(HAND.max);
    h.fate.hand = []; h.fate.next = a.b.time + 3; const n = h.fate.next; u.cooldown = 0; h.attack = true; run(a, 0.6); expect(n - h.fate.next).toBeCloseTo(HAND.swing, 5);
  });
  it('패 펴기: 패가 없으면 못 쓰고, 칼은 더 아프고 폭탄은 0.5초 뒤 터진다. 겹친 패는 절반만 기다린다', () => {
    const go = (hand: Card[]) => { const { a, h, u, s, v } = duo('riko'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 150, y: s.y }; h.fate.hand = hand; u.hp = u.stats.maxHp * 0.5; const hp = u.hp, ok = cast(a, h, 0, v.pos), cd = h.cds[0], one = dealt(a, v, 0.3), two = dealt(a, v, 0.5); return { ok, cd, one, two, healed: u.hp - hp, fast: h.boosts.some((b) => b.id === 'boots') }; };
    expect(go([]).ok).toBe(false); const p = go(['boots']), b = go(['blade']), d = go(['blade', 'blade']), x = go(['blade', 'bomb']), all = go([...CARDS]); expect(p.one).toBeGreaterThan(0); expect(p.fast).toBe(true); expect(b.one / p.one).toBeCloseTo(FACE.blade, 1); expect(d.one / b.one).toBeCloseTo(PLAY.broken, 1); expect(d.cd / b.cd).toBeCloseTo(PLAY.back, 2); expect(b.two).toBeLessThan(1); expect(x.two).toBeGreaterThan(0); expect(x.one / b.one).toBeCloseTo(PLAY.mul[2], 1); expect(all.one / b.one).toBeCloseTo(PLAY.mul[4], 1); expect(all.healed).toBeGreaterThan(b.healed + 30);
  });
  it('밑장 빼기: 지나간 적이 다치고, 겹친 패를 없는 패로 바꾼다', () => {
    const { a, h, u, s, v } = duo('riko'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 100, y: s.y }; h.fate.hand = ['blade', 'blade', 'bomb']; expect(cast(a, h, 1, { x: s.x + 230, y: s.y })).toBe(true); expect(dist(u.pos, s)).toBeGreaterThan(120); expect(v.hp).toBeLessThan(FULL); expect(h.fate.hand.length).toBe(3); expect(broken(h.fate.hand)).toBe(false); h.fate.hand = [...CARDS]; h.cds[1] = 0; cast(a, h, 1, s); expect(h.fate.hand).toEqual([...CARDS]);
  });
  it('판돈: 걸린 영웅은 더 다치고, 쓰러지면 곁의 우리 영웅과 골드를 똑같이 나눈다', () => {
    const { a, h, u, v, s, mates } = duo('riko'); v.stats.maxHp = v.hp = FULL; const me = { hero: h.id, uid: u.uid }, plain = once(a, v, 100, me); cast(a, h, 2, v.pos); run(a, STAKE.late + 0.05); expect(staked(a, v)).toBe(true); expect(once(a, v, 100, me) / plain).toBeCloseTo(1 + STAKE.more, 2); expect(fateWord(a, v)).toBe('판돈');
    mates[0].pos = { x: s.x - 100, y: s.y }; h.fate.hand = []; h.cds[1] = 9; const g = a.heroes.map((o) => o.gold), w = duo('riko'); w.v.stats.maxHp = w.v.hp = FULL; w.mates[0].pos = { x: w.s.x - 100, y: w.s.y }; const g2 = w.a.heroes.map((o) => o.gold); hurt(w.a, w.v, 1e7, { hero: w.h.id, uid: w.u.uid }); hurt(a, v, 1e7, me); const more = [0, 1, 2].map((i) => a.heroes[i].gold - g[i] - (w.a.heroes[i].gold - g2[i])); expect(more[0]).toBeCloseTo(STAKE.gold, 0); expect(more[1]).toBeCloseTo(STAKE.gold, 0); expect(more[2]).toBeCloseTo(0, 0); expect(h.cds[1]).toBe(0); expect(h.fate.hand.length).toBe(1);
  });
  it('올인: 패 넷을 쥐고 주사위 여섯이 차례로 떨어진다. 눈은 하나씩 빠짐없이 나와 다 합치면 늘 같다', () => {
    const sums = [9, 21, 33].map((seed) => { const { a, h, s, v } = duo('riko', 'halvar', { seed } as never); v.stats.maxHp = v.hp = FULL; v.stats.armor = 0; v.pos = { x: s.x + 200, y: s.y }; h.cds[0] = 5; cast(a, h, 3, v.pos); expect(h.fate.hand).toEqual([...CARDS]); expect(h.cds[0]).toBe(0); run(a, 0.05); const p = a.fates.find((q) => q.kind === 'allin')!; expect(p.falls[0].at - a.b.time).toBeGreaterThan(DICE.warn - 0.1); run(a, DICE.first - 0.15); expect(v.hp).toBe(FULL); run(a, DICE.every * DICE.n + 0.2); expect(p.falls.length).toBe(DICE.n); expect(p.falls.map((f) => f.pip).sort()).toEqual([1, 2, 3, 4, 5, 6]); expect(HEROES.riko.skills[3].hits).toBe(DICE.n); return FULL - v.hp; }); expect(Math.max(...sums) - Math.min(...sums)).toBeLessThan(2);
  });
  it('적의 것은 위험 자리로 뜬다', () => {
    const e = duo('velo', 'riko'); e.foe.fate.hand = ['bomb']; cast(e.a, e.foe, 3, e.u.pos); run(e.a, 0.1); expect(dangers(e.a, e.u.pos).length).toBeGreaterThan(0); hurt(e.a, bodyOf(e.a, e.foe)!, 1e7, { hero: 0, uid: e.u.uid }); run(e.a, 0.1); expect(dangers(e.a, e.u.pos).length).toBe(0); const r = duo('velo', 'rael'); cast(r.a, r.foe, 1, r.u.pos); run(r.a, 0.1); expect(dangers(r.a, r.u.pos).length).toBeGreaterThan(0);
  });
});

describe('라엘·리코: 글과 소리, 컴퓨터', () => {
  it('설명의 숫자는 규칙의 숫자와 같고, 스킬마다 소리가 있다', () => {
    const has = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t, String(x)).toContain(String(x))), [R, K] = NEW.map((k) => HEROES[k]), p = (v: number) => `${Math.round(v * 1000) / 10}%`;
    has(R.blurb, `${STAR.sec}초`, `${FALLING.late}초`, `반경 ${FALLING.r}`, p(FALLING.mul), p(FALLING.slow), p(FALLING.through), `${FALLING.haste}초`); has(R.skills[0].desc, `반경 ${STAR.r}`, `${STAR.sec}초`, `${SIGN.far} 안`, p(SIGN.atk), p(SIGN.taken), `${SIGN.every}초마다`, p(SIGN.burn), p(SIGN.slow), `${SIGN.best}배`, `${SIGN.low}배`); has(R.skills[1].desc, `${COMET.late}초`, `${COMET.slowFor}초`, p(COMET.slow), p(COMET.more), `${COMET.stun}초`); has(R.skills[2].desc, `${SHIFT.sec}초`, `${SHIFT.slowFor}초`, p(SHIFT.slow), `${SHIFT.more}초`, `${SHIFT.run}초`, p(SHIFT.speed)); has(R.skills[3].desc, `${POLE.late}초`, `${POLE.sec}초`, `${POLE.every}초마다`, `${POLE.warn}초`, `반경 ${POLE.r}`); expect(R.skills[0].size).toBe(STAR.r);
    has(K.blurb, `${HAND.every}초마다`, `${HAND.swing}초`); expect([HAND.max, HAND.rest]).toEqual([4, 2]); has(K.skills[0].desc, `${FACE.blade}배`, `${FACE.run}초`, p(FACE.speed), p(FACE.heal), `${FACE.fuse}초`, `반경 ${FACE.r}`, `${FACE.slowFor}초`, p(FACE.slow), ...PLAY.mul.slice(2).map((q) => `${q}배`)); expect(K.skills[0].size).toBe(FACE.r); has(K.skills[2].desc, `${STAKE.late}초`, `${STAKE.slowFor}초`, p(STAKE.slow), `${STAKE.sec}초`, p(STAKE.more), `${STAKE.r} 안`, `${STAKE.gold}골드`); has(K.skills[3].desc, `${DICE.first}초`, `${DICE.every}초마다`, `${DICE.warn}초`, p(DICE.pip), `${DICE.slowFor}초`, p(DICE.slow));
    for (const k of NEW) for (const s of HEROES[k].skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy();
  });
  const teams = { player: ['rael', 'riko', 'velo'], enemy: ['riko', 'rael', 'halvar'] } as never;
  it('같은 씨앗은 같은 판이고, 도중에 저장했다 이어도 똑같이 흐른다. 예전에 적은 판도 읽힌다', () => {
    const play = () => createArena({ hero: 'rael', seed: 77, auto: true, teams }), sig = (a: ArenaState) => JSON.stringify([a.b.units.map((u) => [u.uid, u.hp, u.pos.x, u.pos.y, a.info.get(u.uid)?.stake]), a.fates, a.heroes.map((h) => [h.fate, h.cds, h.gold, h.kills])]);
    const a = play(), b = play(); run(a, 200); run(b, 200); expect(sig(b)).toBe(sig(a)); const c = unpack(pack(b)); run(a, 40); run(c, 40); expect(sig(c)).toBe(sig(a));
    const o = createArena({ hero: 'velo', seed: 5, auto: true, teams: { player: ['velo', 'lennox', 'charon'], enemy: ['halvar', 'orr', 'teres'] } } as never); run(o, 20); delete (o as Partial<ArenaState>).fates; for (const h of o.heroes) delete (h as Partial<typeof h>).fate; const q = fromText(toText(o)); run(q, 10); expect(q.fates).toEqual([]); expect(q.heroes.every((h) => h.fate.hand.length === 0)).toBe(true);
  }, 120000);
  it('여러 전장과 규칙에서 컴퓨터가 여덟 스킬을 모두 쓰고, 별자리를 잇고, 패를 모아서 편다', () => {
    const used = new Set<string>(), met = new Set<number>(); let plays = 0, good = 0, bad = 0, linked = 0, all = 0;
    // 다섯 판만으로는 이은 비율이 0.70~0.85를 오르내려, 전장마다 두 판씩 잰다
    [...MAP_IDS, ...MAP_IDS].forEach((map, i) => { const a = createArena({ hero: 'rael', seed: (i < MAP_IDS.length ? 300 : 400) + i % MAP_IDS.length, auto: true, map, rule: RULE_KEYS[i % MAP_IDS.length % RULE_KEYS.length], teams }); let n = 0;
      while (a.b.time < 420 && !a.winner) { stepArena(a); for (const h of a.heroes) expect(Number.isFinite(bodyOf(a, h)?.pos.x ?? 0)).toBe(true); if (n++ % 30 === 0) for (const h of a.heroes) if (h.def.key === 'rael' && starsOf(a, h).length > 2) { all++; if (signs(a, h)) linked++; }
        for (const p of a.fates) { used.add(p.kind); if (met.has(p.id + i * 1e6)) continue; met.add(p.id + i * 1e6); if (p.kind === 'play') { plays++; if (new Set(p.cards).size > 1) good++; if (broken(p.cards)) bad++; } } } });
    for (const k of ['star', 'fall', 'comet', 'shift', 'pole', 'ray', 'play', 'slip', 'stake', 'win', 'allin']) expect(used, k).toContain(k); expect(plays).toBeGreaterThan(30); expect(good / plays).toBeGreaterThan(0.5); expect(linked / all).toBeGreaterThan(0.7);
    console.log(JSON.stringify({ plays, good, bad, linked, all }));
  }, 800000);
});
