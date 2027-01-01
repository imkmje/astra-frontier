import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { dangers } from '../src/arena/danger';
import { skillNow } from '../src/arena/dread';
import { dmgOf } from '../src/arena/grade';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { openSpot } from '../src/arena/links';
import { MAP_H, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { toDummies } from '../src/arena/practice';
import { addUnit, bodyOf, canCast, cast, dist, give, hurt, kindOf, slow, stunned, type ArenaState } from '../src/arena/rules';
import { createArena } from './calmArena';
import { stepArena } from '../src/arena/sim';
import { pack, unpack } from '../src/arena/snapshot';
import { FLIP, LEAD, LIFT, MARCH, POST, PRESS, PULL, STAFF, STEPS, WEIGHT, aloft, canThrow, liftOf, postOf, step, trekWord, weighed } from '../src/arena/trek';

/** 비아토르·나디르 */
const NEW = ['viator', 'nadir'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: HeroKey, foe: HeroKey = 'halvar', extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] }, ...extra } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const t of a.b.units) t.cooldown = 1e9; const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) give(a, o, 9999, 0); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  const mates = [at(1, s.x - 900, s.y), at(2, s.x - 900, s.y + 150)], v = at(3, s.x + 70, s.y), far = [at(4, s.x + 900, s.y), at(5, s.x + 900, s.y + 150)];
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; o.trek.steps = 0; o.trek.walked = 0; } run(a, 0.12); return { a, h, u, s, v, mates, far, foe: a.heroes[3] };
};
const FULL = 90000;
const troop = (a: ArenaState, x: number, y: number, kind: 'melee' | 'beast' = 'melee') => { const t = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x, y }, { kind, hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0, ...(kind === 'beast' ? { camp: 0, rage: null } : {}) } as never, { hp: FULL, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; if (kind === 'beast') { t.slowFactor = 0; t.slowUntil = 1e9; } return t; };
/** 한 번 맞혀 준 피해 */
/** 그동안 한 번에 가장 크게 잃은 체력 (저절로 낫는 몫이 섞이지 않게 틱마다 잰다) */
const dealt = (a: ArenaState, t: { hp: number }, sec: number, also?: { hp: number }) => { const to = a.b.time + sec - 1e-6; let top = 0, side = 0; while (a.b.time < to) { const was = t.hp, w2 = also?.hp ?? 0; stepArena(a); top = Math.max(top, was - t.hp); side = Math.max(side, w2 - (also?.hp ?? 0)); } return also ? [top, side] as never as number : top; };

describe('비아토르', () => {
  it('걸음: 120을 걸을 때마다 하나씩 여덟까지 쌓이고, 4초를 서 있으면 1.5초마다 하나씩 사라진다', () => {
    const { a, h, u } = duo('viator'); expect(h.trek.steps).toBe(0); const atk = u.stats.attackDamage; h.move = { x: -1, y: 0 }; const x0 = u.pos.x;
    while (h.trek.steps < 1) stepArena(a); expect(x0 - u.pos.x).toBeGreaterThan(STEPS.per - 8); expect(x0 - u.pos.x).toBeLessThan(STEPS.per + 8); expect(trekWord(a, u)).toBe('걸음 1'); expect(u.stats.attackDamage).toBeCloseTo(atk * (1 + STEPS.atk), 3);
    while (h.trek.steps < STEPS.max && a.b.time < 60) stepArena(a); expect(h.trek.steps).toBe(STEPS.max); run(a, 2); expect(h.trek.steps).toBe(STEPS.max); expect(u.stats.attackDamage).toBeCloseTo(atk * (1 + STEPS.atk * STEPS.max), 3);
    h.move = { x: 0, y: 0 }; run(a, STEPS.keep - 0.2); expect(h.trek.steps).toBe(STEPS.max); run(a, 0.4); expect(h.trek.steps).toBe(STEPS.max - 1); run(a, STEPS.drop); expect(h.trek.steps).toBe(STEPS.max - 2); run(a, STEPS.drop * STEPS.max); expect(h.trek.steps).toBe(0); expect(u.stats.attackDamage).toBeCloseTo(atk, 3);
  });
  it('걸음은 받는 피해를 하나마다 1% 줄이고, 훌쩍 옮겨진 거리는 걸음으로 치지 않으며, 쓰러지면 사라진다', () => {
    const { a, h, u, foe } = duo('viator'), hit = () => { const was = u.hp; hurt(a, u, 100, { hero: foe.id, uid: foe.uid }); const d = was - u.hp; u.hp = was; return d; };
    const plain = hit(); step(a, h, STEPS.max); expect(hit() / plain).toBeCloseTo(1 - STEPS.taken * STEPS.max, 2);
    step(a, h, -STEPS.max); u.pos = { x: u.pos.x - 600, y: u.pos.y }; run(a, 0.2); expect(h.trek.steps).toBe(0);
    step(a, h, 5); hurt(a, u, 1e7, { hero: foe.id, uid: foe.uid }); run(a, 0.1); expect(h.trek.steps).toBe(0); expect(h.boosts.some((x) => x.id === 'steps')).toBe(false);
  });
  it('지팡이 내리치기: 0.4초 뒤 피해를 주고 0.7초 묶으며, 걸음 하나마다 5% 더 아프다', () => {
    const once = (n: number) => { const { a, h, v, s } = duo('viator'); v.stats.maxHp = v.hp = FULL; step(a, h, n); cast(a, h, 0, v.pos); run(a, STAFF.late - 0.06); expect(v.hp).toBe(FULL); expect(stunned(a, v)).toBe(false); const d = dealt(a, v, 0.12); expect(stunned(a, v)).toBe(true); run(a, STAFF.stun); expect(stunned(a, v)).toBe(false); void s; return d; };
    const d0 = once(0); expect(d0).toBeGreaterThan(20); expect(once(4) / d0).toBeCloseTo(1 + STAFF.more * 4, 2);
  });
  it('순례길: 이정표를 세우면 빨라지고 덜 다치며, 걸어가 닿으면 걸음이 가득 차고 체력을 되찾고 둘레의 적을 느리게 한다', () => {
    const { a, h, u, v, s } = duo('viator'); u.hp = u.stats.maxHp * 0.5; const sp = u.stats.moveSpeed, p = { x: s.x + 400, y: s.y }; v.pos = { x: p.x + 100, y: p.y }; v.stats.maxHp = v.hp = FULL;
    expect(cast(a, h, 1, p)).toBe(true); expect(postOf(a, h)).toBeTruthy(); expect(u.stats.moveSpeed).toBeCloseTo(sp * (1 + POST.speed), 1); expect(h.boosts.find((x) => x.id === 'trail')!.taken).toBe(POST.taken);
    h.move = { x: 1, y: 0 }; const was = u.hp; let t = 0; while (postOf(a, h) && t++ < 200) stepArena(a); expect(dist(u.pos, p)).toBeLessThan(POST.reach + 12); expect(h.trek.steps).toBe(STEPS.max); expect(u.hp - was).toBeGreaterThan(u.stats.maxHp * POST.heal * 0.95);
    expect(v.hp).toBeLessThan(FULL); expect(v.slowFactor).toBeCloseTo(1 - POST.slow, 5);
  });
  it('순례길: 닿지 못하면 이정표는 그냥 사라지고, 새로 세우면 앞의 것은 치워진다', () => {
    const { a, h, s, v } = duo('viator'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 400, y: s.y }; cast(a, h, 1, v.pos); const first = postOf(a, h)!; run(a, POST.sec * 1.4); expect(postOf(a, h)).toBeNull(); expect(v.hp).toBe(FULL); expect(h.trek.steps).toBe(0);
    h.cds[1] = 0; cast(a, h, 1, v.pos); const one = postOf(a, h)!; h.cds[1] = 0; cast(a, h, 1, { x: s.x + 300, y: s.y }); expect(one.gone).toBeGreaterThan(0); expect(postOf(a, h)!.id).not.toBe(one.id); void first;
  });
  it('앞장서는 빛: 곁의 우리 영웅이 빨라지고 비아토르는 걸음 셋을 얻는다', () => {
    const { a, h, u, s, mates } = duo('viator'); mates[0].pos = { x: s.x - 200, y: s.y }; const sp = mates[0].stats.moveSpeed, far = mates[1].stats.moveSpeed; cast(a, h, 2, u.pos); run(a, 0.1);
    expect(h.trek.steps).toBe(LEAD.steps); expect(mates[0].stats.moveSpeed).toBeCloseTo(sp * (1 + LEAD.speed), 1); expect(mates[1].stats.moveSpeed).toBe(far); expect(a.heroes[1].boosts.find((x) => x.id === 'lead')!.aspd).toBe(LEAD.aspd);
  });
  it('끝없는 행렬: 길 위의 적은 0.5초마다 열네 번 다치고 느려지며, 우리 편은 회복하고 비아토르는 1초마다 걸음을 얻는다', () => {
    const { a, h, u, v, s, mates } = duo('viator'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 500, y: s.y + 60 }; const off = troop(a, s.x + 400, s.y + 200), tw = a.b.units.find((t) => kindOf(a, t) === 'tower' && t.side === 'enemy')!; void tw;
    mates[0].pos = { x: s.x + 300, y: s.y - 50 }; mates[0].hp = mates[0].stats.maxHp * 0.3; mates[1].hp = mates[1].stats.maxHp * 0.3; u.hp = u.stats.maxHp * 0.3; const m0 = mates[0].hp, m1 = mates[1].hp;
    expect(HEROES.viator.skills[3].hits).toBe(Math.round(MARCH.sec / MARCH.every)); cast(a, h, 3, { x: s.x + 300, y: s.y }); run(a, MARCH.late - 0.06); expect(v.hp).toBe(FULL); const z = a.treks.find((p) => p.kind === 'road')!; expect(z.r).toBe(HEROES.viator.skills[3].range); expect(z.wide * 2).toBe(HEROES.viator.skills[3].size);
    let hits = 0, was = v.hp; const t0 = a.b.time; while (a.b.time < t0 + MARCH.sec + 0.5) { stepArena(a); if (v.hp < was - 0.5) hits++; was = v.hp; if (a.b.time < t0 + MARCH.sec - 0.5 && a.b.time > t0 + 0.2) expect(v.slowFactor).toBeCloseTo(1 - MARCH.slow, 5); }
    expect(hits).toBe(14); expect(off.hp).toBe(FULL); expect((mates[0].hp - m0) / mates[0].stats.maxHp - (mates[1].hp - m1) / mates[1].stats.maxHp).toBeCloseTo(MARCH.heal * MARCH.sec * dmgOf(h, 3), 2); // 길 밖의 편은 저절로 낫는 만큼만. 궁극기를 강화한 만큼 더 낫는다 expect(h.trek.steps).toBeGreaterThanOrEqual(STEPS.max - 1);
  });
  it('적의 행렬과 지팡이에는 붉은 테가 뜬다', () => {
    const e = duo('velo', 'viator'); cast(e.a, e.foe, 0, e.u.pos); run(e.a, 0.2); expect(dangers(e.a, e.u.pos).length).toBe(1); run(e.a, 0.6); expect(dangers(e.a, e.u.pos).length).toBe(0);
    cast(e.a, e.foe, 3, e.u.pos); run(e.a, 1); const z = dangers(e.a, e.u.pos); expect(z.length).toBe(1); expect(z[0].to).toBeTruthy();
  });
});

describe('나디르', () => {
  it('들어 올리기: 0.35초 뒤 영웅과 병사를 1.1초 띄우고, 괴수는 뜨지 않으며, 던지지 않으면 제자리에 떨어져 60%만 다친다', () => {
    const { a, h, v, s } = duo('nadir'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 250, y: s.y }; const t = troop(a, s.x + 290, s.y), bst = troop(a, s.x + 250, s.y + 50, 'beast'), sk = HEROES.nadir.skills[0];
    cast(a, h, 0, v.pos); run(a, LIFT.late - 0.06); expect(aloft(a, v)).toBe(false); expect(canThrow(a, h)).toBe(false); run(a, 0.12); expect(aloft(a, v)).toBe(true); expect(aloft(a, t)).toBe(true); expect(aloft(a, bst)).toBe(false); expect(stunned(a, v)).toBe(true); expect(trekWord(a, v)).toBe('떠오름');
    expect(canThrow(a, h)).toBe(true); expect(h.cds[0]).toBeLessThanOrEqual(LIFT.again); expect(v.hp).toBe(FULL); const f = skillNow(a, h, 0); expect(f.range).toBe(sk.range + LIFT.far);
    run(a, LIFT.sec - 0.2); expect(aloft(a, v)).toBe(true); const d = dealt(a, v, 0.3); expect(aloft(a, v)).toBe(false); expect(stunned(a, v)).toBe(false); expect(canThrow(a, h)).toBe(false); expect(skillNow(a, h, 0)).toBe(sk);
    expect(d).toBeGreaterThan(10); expect(weighed(a, v)).toBe(true); expect(v.slowFactor).toBeCloseTo(1 - WEIGHT.slow, 5); expect(trekWord(a, v)).toBe('남은 무게'); expect(h.cds[0]).toBeGreaterThan(8); expect(bst.hp).toBe(FULL);
    // 던졌을 때와 견준다
    const B = duo('nadir'); B.v.stats.maxHp = B.v.hp = FULL; B.v.pos = { x: B.s.x + 250, y: B.s.y }; cast(B.a, B.h, 0, B.v.pos); run(B.a, LIFT.late + LIFT.again + 0.1); expect(cast(B.a, B.h, 0, { x: B.s.x + 250, y: B.s.y + 150 })).toBe(true);
    expect(d / dealt(B.a, B.v, LIFT.fly + 0.1)).toBeCloseTo(LIFT.drop / (1 + LIFT.more), 2);
  });
  it('던지기: 띄운 곳에서 260 안으로 던지고, 떨어진 자리 둘레의 적도 다치며, 하나마다 10%씩 40%까지 는다', () => {
    const go = (n: number) => { const { a, h, v, s, far } = duo('nadir'); v.stats.maxHp = v.hp = FULL; const c = { x: s.x + 250, y: s.y }; v.pos = { ...c }; const ts = Array.from({ length: n - 1 }, (_, i) => troop(a, c.x + 30 * Math.cos(i * 1.3), c.y + 30 * Math.sin(i * 1.3)));
      far[0].stats.maxHp = far[0].hp = FULL; far[0].pos = { x: c.x, y: c.y + LIFT.far + 30 }; cast(a, h, 0, c); run(a, LIFT.late + LIFT.again + 0.1); expect(a.treks.find((p) => p.kind === 'lift')!.uids.length).toBe(n);
      expect(cast(a, h, 0, { x: c.x, y: c.y + 420 })).toBe(true); expect(canThrow(a, h)).toBe(false); expect(h.cds[0]).toBeGreaterThan(8); const [mine, side] = dealt(a, v, LIFT.fly + 0.1, far[0]) as never as number[]; expect(dist(v.pos, { x: c.x, y: c.y + LIFT.far })).toBeLessThan(40); expect(aloft(a, v)).toBe(false); expect(stunned(a, v)).toBe(false); expect(weighed(a, v)).toBe(true); expect(weighed(a, far[0])).toBe(false);
      for (const t of ts) expect(dist(t.pos, v.pos)).toBeLessThan(70); expect(side).toBeGreaterThan(mine * 0.5); return mine; };
    const one = go(1); expect(go(3) / one).toBeCloseTo((1 + LIFT.more * 3) / (1 + LIFT.more), 2); expect(go(7) / one).toBeCloseTo((1 + LIFT.top) / (1 + LIFT.more), 2);
  });
  it('남은 무게: 3초 동안 받는 피해가 6% 늘어난다', () => {
    const { a, h, v, s, mates } = duo('nadir'); v.stats.maxHp = v.hp = FULL; a.info.get(v.uid)!.snareRest = 1e9; v.pos = { x: s.x + 250, y: s.y }; const hit = () => { const was = v.hp; hurt(a, v, 100, { hero: 1, uid: mates[0].uid }); return was - v.hp; }, plain = hit();
    cast(a, h, 0, v.pos); run(a, LIFT.late + LIFT.sec + 0.2); expect(weighed(a, v)).toBe(true); expect(hit() / plain).toBeCloseTo(1 + WEIGHT.taken, 2); run(a, WEIGHT.sec); expect(weighed(a, v)).toBe(false); expect(hit() / plain).toBeCloseTo(1, 2);
  });
  it('짓누르기: 0.4초 뒤 피해와 느려짐을 주고, 뜬 적은 40% 더 다친다', () => {
    const { a, h, v, s } = duo('nadir'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 250, y: s.y }; slow(a, v, 0.2, 9); cast(a, h, 1, v.pos); run(a, PRESS.late - 0.06); expect(v.hp).toBe(FULL); const d = dealt(a, v, 0.12); expect(d).toBeGreaterThan(10); expect(v.slowFactor).toBeCloseTo(1 - PRESS.slow, 5); // 제어 클래스는 느려지거나 묶인 적에게 더 아프므로 둘 다 느린 채로 견준다
    run(a, 4); v.hp = FULL; h.cds[0] = h.cds[1] = 0; cast(a, h, 0, v.pos); run(a, LIFT.late + 0.1); cast(a, h, 1, v.pos); expect(dealt(a, v, PRESS.late + 0.1) / d).toBeCloseTo(1 + PRESS.up, 2);
  });
  it('한데 모으기: 0.8초에 걸쳐 가운데로 110만큼 끌고, 괴수는 끌려오지 않는다', () => {
    const { a, h, v, s } = duo('nadir'); v.stats.maxHp = v.hp = FULL; const c = { x: s.x + 250, y: s.y }; v.pos = { x: c.x + 160, y: c.y }; const near = troop(a, c.x, c.y + 60), bst = troop(a, c.x - 150, c.y, 'beast'), out = troop(a, c.x, c.y - 260);
    cast(a, h, 2, c); run(a, PULL.late + 0.06); expect(v.hp).toBeLessThan(FULL); run(a, PULL.sec + 0.2); expect(160 - dist(v.pos, c)).toBeGreaterThan(PULL.by - 8); expect(160 - dist(v.pos, c)).toBeLessThan(PULL.by + 8); expect(dist(near.pos, c)).toBeCloseTo(PULL.rest, 0); expect(dist(bst.pos, c)).toBe(150); expect(dist(out.pos, c)).toBe(260); expect(bst.hp).toBeLessThan(FULL); expect(out.hp).toBe(FULL);
  });
  it('세 번 뒤집히는 하늘: 1.2초마다 세 번 띄웠다 처박고, 세 번째가 60% 더 아프며, 괴수는 뜨지 않고 다치기만 한다', () => {
    const { a, h, v, s } = duo('nadir'); v.stats.maxHp = v.hp = FULL; const c = { x: s.x + 300, y: s.y }; v.pos = { ...c }; const bst = troop(a, c.x + 60, c.y, 'beast'); expect(HEROES.nadir.skills[3].hits).toBe(FLIP.n);
    cast(a, h, 3, c); run(a, FLIP.late - 0.06); expect(aloft(a, v)).toBe(false); const l: number[] = [], at: number[] = [], t0 = a.b.time + 0.06; let was = v.hp, ups = 0, up = false;
    while (a.b.time < t0 + FLIP.every * 2 + FLIP.up + 0.3) { stepArena(a); if (aloft(a, v) && !up) ups++; up = aloft(a, v); expect(aloft(a, bst)).toBe(false); if (v.hp < was - 0.5) { l.push(was - v.hp); at.push(a.b.time - t0); } was = v.hp; }
    expect(ups).toBe(3); expect(l.length).toBe(3); expect(at[0]).toBeCloseTo(FLIP.up, 1); expect(at[1]).toBeCloseTo(FLIP.every + FLIP.up, 1); expect(at[2]).toBeCloseTo(FLIP.every * 2 + FLIP.up, 1); expect(l[1] / l[0]).toBeCloseTo(1 + WEIGHT.taken, 1); expect(l[2] / l[1]).toBeCloseTo(1 + FLIP.last, 1);
    expect(FULL - bst.hp).toBeGreaterThan(l[0] * 2); expect(weighed(a, v)).toBe(true); expect(aloft(a, v)).toBe(false);
  });
  it('나디르가 쓰러지면 띄운 적은 다치지 않고 내려오고, 연습 판에서 자리를 되돌려도 남지 않는다', () => {
    const { a, h, u, v, s, foe } = duo('nadir'); v.pos = { x: s.x + 250, y: s.y }; cast(a, h, 0, v.pos); run(a, LIFT.late + 0.1); expect(aloft(a, v)).toBe(true); const was = v.hp; hurt(a, u, 1e7, { hero: foe.id, uid: foe.uid }); run(a, 0.1); expect(aloft(a, v)).toBe(false); expect(v.hp).toBeGreaterThanOrEqual(was); expect(h.trek.lift).toBeNull();
    const P = duo('nadir', 'halvar', { practice: true } as never); P.v.pos = { x: P.s.x + 250, y: P.s.y }; cast(P.a, P.h, 0, P.v.pos); run(P.a, LIFT.late + 0.1); toDummies(P.a); expect(P.h.trek.lift).toBeNull(); expect(liftOf(P.a, P.h)).toBeNull(); expect(canCast(P.a, P.h, 0)).toBe(false);
  });
});

describe('비아토르·나디르: 글과 소리, 컴퓨터', () => {
  it('설명의 숫자는 규칙의 숫자와 같고, 스킬마다 소리가 있다', () => {
    const has = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t, String(x)).toContain(String(x))), [V, N] = NEW.map((k) => HEROES[k]), p = (v: number) => `${Math.round(v * 1000) / 10}%`;
    has(V.blurb, `${STEPS.per}만큼`, p(STEPS.atk), p(STEPS.taken), `${STEPS.keep}초`, `${STEPS.drop}초`, '여덟'); expect(STEPS.max).toBe(8);
    has(V.skills[0].desc, `${STAFF.late}초`, `${STAFF.stun}초`, p(STAFF.more)); has(V.skills[1].desc, `${POST.sec}초`, p(POST.speed), p(POST.taken), p(POST.heal), `반경 ${V.skills[1].size}`, `${POST.slowFor}초`, p(POST.slow));
    has(V.skills[2].desc, `반경 ${V.skills[2].size}`, `${LEAD.sec}초`, p(LEAD.speed), p(LEAD.aspd), '셋'); expect(LEAD.steps).toBe(3);
    has(V.skills[3].desc, `길이 ${V.skills[3].range}`, `폭 ${V.skills[3].size}`, `${MARCH.sec}초`, `${MARCH.every}초`, p(MARCH.slow), p(MARCH.heal), `${MARCH.step}초마다 걸음`);
    has(N.blurb, `${WEIGHT.sec}초`, p(WEIGHT.slow), p(WEIGHT.taken));
    has(N.skills[0].desc, `${LIFT.late}초`, `${LIFT.sec}초`, `${LIFT.far} 안`, `반경 ${LIFT.land}`, `${p(LIFT.more)}씩`, `${p(LIFT.top)}까지`, `피해의 ${p(LIFT.drop)}`); has(N.skills[1].desc, `${PRESS.late}초`, `${PRESS.slowFor}초`, p(PRESS.slow), p(PRESS.up));
    has(N.skills[2].desc, `${PULL.sec}초`, `${PULL.by}만큼`); has(N.skills[3].desc, `${FLIP.late}초`, `${FLIP.every}초`, `${FLIP.up}초`, p(FLIP.last), '세 번');
    for (const k of NEW) for (const s of HEROES[k].skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy();
  });
  const teams = { player: ['viator', 'nadir', 'velo'], enemy: ['nadir', 'viator', 'halvar'] } as never;
  it('같은 씨앗은 같은 판이고, 도중에 저장했다 이어도 똑같이 흐른다', () => {
    const play = () => createArena({ hero: 'viator', seed: 77, auto: true, teams }), sig = (a: ArenaState) => JSON.stringify([a.b.units.map((u) => [u.uid, u.hp, u.pos.x, u.pos.y, u.lofted]), a.treks.map((p) => [p.kind, p.n, p.pos.x]), a.heroes.map((h) => [h.trek, h.gold, h.kills])]);
    const a = play(), b = play(); run(a, 200); run(b, 200); expect(sig(b)).toBe(sig(a)); const c = unpack(pack(b)); run(a, 40); run(c, 40); expect(sig(c)).toBe(sig(a));
  }, 120000);
  it('컴퓨터 나디르는 띄우자마자 던지지 않고, 떨어지기 직전에 던져 오래 묶어 둔다', () => {
    const { a, h, s, v, far } = duo('nadir'); v.pos = { x: s.x + 250, y: s.y }; far[0].pos = { x: s.x + 400, y: s.y }; cast(a, h, 0, v.pos); run(a, LIFT.late + 0.1); expect(aloft(a, v)).toBe(true); h.ai = true; const at = a.b.time; let gone = 0;
    while (a.b.time < at + LIFT.sec + 0.2 && !gone) { stepArena(a); if (a.treks.some((p) => p.kind === 'drop')) gone = a.b.time - at; } expect(gone).toBeGreaterThan(LIFT.sec - 0.55); expect(gone).toBeLessThan(LIFT.sec);
  });
  it('네 전장과 여러 규칙에서 컴퓨터가 여덟 스킬을 모두 쓰고, 이정표에 닿고, 띄운 적을 던진다', () => {
    const used = new Set<string>(); let reached = 0, posts = 0, thrown = 0, lifts = 0, top = 0; const seen = new Set<number>();
    MAP_IDS.forEach((map, i) => { const a = createArena({ hero: 'viator', seed: 300 + i, auto: true, map, rule: RULE_KEYS[i % RULE_KEYS.length], teams });
      while (a.b.time < 420 && !a.winner) { stepArena(a); for (const h of a.heroes) { const u = bodyOf(a, h); expect(Number.isFinite(u?.pos.x ?? 0)).toBe(true); top = Math.max(top, h.trek.steps); }
        for (const p of a.treks) { used.add(p.kind); if (seen.has(p.id)) continue; if (p.kind === 'post' && (p.n || p.gone || a.b.time >= p.until)) { seen.add(p.id); posts++; if (p.n) reached++; } if (p.kind === 'drop') { seen.add(p.id); thrown++; } if (p.kind === 'lift' && p.n && p.uids.length) { seen.add(p.id); lifts++; } } } });
    for (const k of ['staff', 'post', 'light', 'road', 'lift', 'drop', 'press', 'pull', 'flip']) expect(used, k).toContain(k); expect(top).toBe(STEPS.max); expect(reached / posts).toBeGreaterThan(0.4); expect(thrown / lifts).toBeGreaterThan(0.7); expect(lifts).toBeGreaterThan(8);
  }, 400000);
});
