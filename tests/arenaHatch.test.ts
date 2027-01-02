import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { ACID, BASH, BEHIND, BROOD, CLOSE, CREEPING, GATHER, HIVE, HOLD, MOTHER, NEST, PAIR, SCAN, STORM, WALL, behind, creeping, dronesAway, nestsOf, pupsOf, scanned, taunted, upheld, wallOf } from '../src/arena/hatch';
import { hatchWord } from '../src/arena/hatchfx';
import { HEROES } from '../src/arena/heroes';
import { cocoonOf, openSpot } from '../src/arena/links';
import { CAMPS, MAP_H, MAP_IDS } from '../src/arena/map';
import { toDummies } from '../src/arena/practice';
import { addUnit, bodyOf, canCast, cast, dist, hurt, kindOf, look, seen, stunned, strike, type ArenaState, type HeroSt } from '../src/arena/rules';
import { fxOf } from '../src/arena/grade';
import { createArena, stepArena } from '../src/arena/sim';

/** 마르타·볼코바·아르케 (0.32.0) */
const NEW = ['marta', 'volkova', 'arche'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: (typeof NEW)[number], foe = 'halvar', extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } as never, ...extra }); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) grown(a, o); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.stats.attackRange = 1; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.stats.attackRange = 1; u.facing = u.turretAngle = 0;
  const mates = [at(1, s.x - 900, s.y), at(2, s.x - 900, s.y + 150)], v = at(3, s.x + 70, s.y), far = [at(4, s.x + 900, s.y), at(5, s.x + 900, s.y + 150)];
  const big = (t: typeof v) => { let hp = 9e5; t.stats.maxHp = hp; Object.defineProperty(t, 'hp', { get: () => hp, set: (x: number) => { if (x > 5e5) hp = Math.min(hp, x); }, configurable: true }); };
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); for (const o of a.heroes) o.movedAt = a.b.time; return { a, h, u, s, v, mates, far, foe: a.heroes[3], big };
};
const from = (h: HeroSt, basic = false) => ({ hero: h.id, uid: h.uid, basic });
const troop = (a: ArenaState, x: number, y: number, side: 'player' | 'enemy' = 'enemy', hp = 3000) => { const t = addUnit(a, 'ug_shield', side, side === 'enemy' ? 'enemyAI' : 'allyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 }, { hp, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; return t; };
const hits = (a: ArenaState, t: { hp: number }, sec: number) => { const l: number[] = [], end = a.b.time + sec; let was = t.hp; while (a.b.time < end) { stepArena(a); if (t.hp < was - 0.5) l.push(a.b.time); was = t.hp; } return l; };
const shoot = (a: ArenaState, u: Parameters<typeof strike>[1], t: Parameters<typeof strike>[2]) => { u.cooldown = 0; u.stats.attackRange = 900; const ok = strike(a, u, t); u.stats.attackRange = 1; return ok; };

describe('마르타', () => {
  it('내 뒤로: 등 뒤 반원 200 안의 다른 우리 영웅만 12% 덜 다친다', () => {
    const { a, h, u, mates, s, foe } = duo('marta'), m = mates[0]; m.pos = { x: s.x + 80, y: s.y }; expect(behind(a, a.heroes[1], m)).toBe(false); const base = hurt(a, m, 50, from(foe));
    m.pos = { x: s.x - 80, y: s.y }; expect(hurt(a, m, 50, from(foe)) / base).toBeCloseTo(1 - BEHIND.taken, 5); expect(hatchWord(a, m)).toBe('내 뒤로'); u.facing = Math.PI; expect(behind(a, a.heroes[1], m)).toBe(false); u.facing = 0;
    m.pos = { x: s.x - BEHIND.r - 10, y: s.y }; expect(behind(a, a.heroes[1], m)).toBe(false); expect(behind(a, h, u)).toBe(false);
  });
  it('문짝 후려치기: 앞의 적을 치고 밀어내며 묶는다. 뒤의 적은 안 맞는다', () => {
    const { a, h, v, s, u } = duo('marta'), back = troop(a, s.x - 70, s.y), hp = v.hp, bh = back.hp; cast(a, h, 0, v.pos); run(a, BASH.late - 0.05); expect(v.hp).toBe(hp); run(a, 0.1); expect(v.hp).toBeLessThan(hp); expect(stunned(a, v)).toBe(true); expect(dist(u.pos, v.pos)).toBeGreaterThan(130); expect(back.hp).toBe(bh); run(a, BASH.stun); expect(stunned(a, v)).toBe(false);
  });
  it('붙어 서!: 둘레의 우리 영웅에게 4초 보호막, 바싹 붙은 적은 1초 도발', () => {
    const { a, h, u, v, mates, far, s } = duo('marta'); mates[0].pos = { x: s.x - 200, y: s.y }; mates[1].pos = { x: s.x - 260, y: s.y }; far[0].pos = { x: s.x + 160, y: s.y + 20 }; cast(a, h, 1, u.pos); run(a, CLOSE.late + 0.05);
    expect(cocoonOf(a, u)?.hp).toBeGreaterThan(CLOSE.hp); expect(cocoonOf(a, mates[0])).toBeTruthy(); expect(cocoonOf(a, mates[1])).toBeFalsy(); expect(taunted(a, v)).toBe(true); expect(taunted(a, far[0])).toBe(false); expect(hatchWord(a, v)).toBe('도발'); expect(canCast(a, a.heroes[3], 0)).toBe(false);
    a.heroes[3].move = { x: 1, y: 0 }; const x = v.pos.x; run(a, 0.3); expect(v.pos.x).toBeLessThan(x); expect(v.targetUid).toBe(u.uid); run(a, CLOSE.taunt); expect(taunted(a, v)).toBe(false); run(a, CLOSE.sec); expect(cocoonOf(a, u)).toBeFalsy();
  });
  it('도발은 건물과 대턱 거수, 잠든 괴수에게 듣지 않는다', () => {
    const { a, h, u } = duo('marta'), s = CAMPS[0].pos; u.pos = { ...s }; const beast = (r: number, rage: number | null) => addUnit(a, 'en_carapace', 'enemy', 'enemyAI', { x: s.x, y: s.y + 40 }, { kind: 'beast', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, camp: rage === null ? 1 : 0, rage }, { hp: 5000, atk: 1, cd: 1, range: 20, speed: 0, body: r }), big = beast(40, u.uid), idle = beast(16, null), awake = beast(16, u.uid);
    cast(a, h, 1, u.pos); run(a, CLOSE.late + 0.05); expect(taunted(a, big)).toBe(false); expect(taunted(a, idle)).toBe(false); expect(taunted(a, awake)).toBe(true);
  });
  it('격벽: 앞에서 쏜 평타를 막고 닿은 적을 늦추고, 끝날 때 밀어낸다', () => {
    const { a, h, u, v, mates, far, s, foe } = duo('marta', 'lennox'); v.pos = { x: s.x + 250, y: s.y }; mates[0].pos = { x: s.x - 60, y: s.y }; cast(a, h, 2, v.pos); run(a, WALL.late + 0.05); expect(wallOf(a, h)).toBeTruthy(); expect(foe.def.key).toBe('lennox');
    const hp = mates[0].hp; shoot(a, v, mates[0]); run(a, 0.7); expect(mates[0].hp).toBe(hp); expect(a.hatch.some((p) => p.kind === 'wall' && p.hits.length > 0)).toBe(true);
    v.pos = { x: s.x - 200, y: s.y }; shoot(a, v, mates[0]); const c = mates[0].hp; run(a, 0.5); expect(mates[0].hp).toBeLessThan(c + 1); expect(mates[0].hp).toBeLessThan(hp); // 뒤에서 쏜 것은 지나간다
    far[0].pos = { x: s.x + WALL.ahead + 4, y: s.y + 60 }; run(a, 0.1); expect(far[0].slowFactor).toBeCloseTo(1 - WALL.slow, 5); v.pos = { x: s.x + 120, y: s.y }; const w = a.hatch.find((p) => p.kind === 'wall')!; run(a, w.until - a.b.time - 0.1); const q = v.hp, x = v.pos.x; run(a, 0.2); expect(v.hp).toBeLessThan(q); expect(v.pos.x).toBeGreaterThan(x + 60); expect(wallOf(a, h)).toBeNull(); expect(u.hp).toBeGreaterThan(0);
  });
  it('열하루째: 5초 동안 둘레의 우리 영웅은 1 아래로 내려가지 않고, 끝날 때 충격파가 퍼진다', () => {
    const { a, h, u, v, mates, s, foe } = duo('marta'); mates[0].pos = { x: s.x - 200, y: s.y }; mates[1].pos = { x: s.x - 400, y: s.y }; cast(a, h, 3, u.pos); run(a, HOLD.late + 0.05); expect(upheld(a, u)).toBe(true); expect(hatchWord(a, mates[0])).toBe('버팀');
    for (const t of [u, mates[0]]) { hurt(a, t, 1e6, from(foe)); hurt(a, t, 1e6, { hero: null, uid: null, burn: true }); hurt(a, t, 1e6, { ...from(foe), pure: true }); hurt(a, t, 1e6, { ...from(foe), sear: true }); expect(t.hp).toBeGreaterThan(0); expect(t.hp).toBeLessThan(3); } hurt(a, mates[1], 1e6, from(foe)); expect(mates[1].hp).toBe(0);
    const hp = v.hp; run(a, HOLD.sec * fxOf(h, 3) - 0.2); expect(v.hp).toBe(hp); run(a, 0.3); expect(v.hp).toBeLessThan(hp); expect(dist(v.pos, u.pos)).toBeGreaterThan(130); hurt(a, u, 1e6, from(foe)); expect(h.uid).toBeNull();
  });
});

describe('볼코바', () => {
  it('흩어진 몸: 평타마다 드론 두 기가 함께 쏘고, 집결하는 동안은 쉰다', () => {
    const { a, h, u, v, big } = duo('volkova'); big(v); shoot(a, u, v); expect(hits(a, v, 0.8).length).toBe(1 + PAIR.n); cast(a, h, 2, { x: u.pos.x - 280, y: u.pos.y }); run(a, GATHER.late + 0.1); expect(dronesAway(a, h)).toBe(true); a.hatch.length = 0; h.hatch.volley = [];
    cast(a, h, 2, u.pos); h.cds[2] = 0; cast(a, h, 2, { x: u.pos.x - 280, y: u.pos.y }); run(a, GATHER.late + 0.1); shoot(a, u, v); expect(h.hatch.volley.length).toBe(0);
  });
  it('과부하 파동: 다치고 35% 느려진다', () => { const { a, h, v } = duo('volkova'), hp = v.hp; cast(a, h, 0, v.pos); run(a, 0.45); expect(v.hp).toBe(hp); run(a, 0.1); expect(v.hp).toBeLessThan(hp); expect(v.slowFactor).toBeCloseTo(0.65, 5); });
  it('표적 분석: 5초 동안 15% 더 다치고 어디 있든 보인다', () => {
    const { a, h, v, s, foe } = duo('volkova'), base = hurt(a, v, 50, from(h)); cast(a, h, 1, v.pos); run(a, SCAN.late + 0.05); expect(scanned(a, v)).toBe(true); expect(hurt(a, v, 50, from(h)) / base).toBeCloseTo(1 + SCAN.taken, 5); expect(hatchWord(a, v)).toBe('분석됨');
    v.pos = { x: s.x + 900, y: s.y }; look(a); expect(seen(a, 'player', v)).toBe(true); run(a, SCAN.sec); v.pos = { x: s.x + 900, y: s.y }; a.info.get(v.uid)!.shownUntil = 0; look(a); expect(seen(a, 'player', v)).toBe(false); expect(foe.uid).toBe(v.uid);
  });
  it('집결: 구조체가 8초 동안 열두 번, 볼코바가 친 적을 먼저 쏜다', () => {
    const { a, h, u, v, s, big } = duo('volkova'); big(v); const t = troop(a, s.x + 90, s.y + 40, 'enemy', 1e6); v.pos = { x: s.x + 160, y: s.y }; cast(a, h, 2, { x: s.x + 80, y: s.y + 40 }); const l = hits(a, t, GATHER.late + GATHER.fly + GATHER.sec + 0.3); expect(l.length).toBe(HEROES.volkova.skills[2].hits); expect(dronesAway(a, h)).toBe(false);
    h.cds[2] = 0; cast(a, h, 2, { x: s.x + 80, y: s.y + 40 }); run(a, GATHER.late + GATHER.fly - 0.1); u.targetUid = v.uid; a.info.get(u.uid)!.shownUntil = a.b.time + 9; expect(hits(a, v, 2).length).toBeGreaterThan(2); run(a, 1); expect(a.b.units.every((x) => x.defId !== 'vlk_swarm')).toBe(true);
  });
  it('군집 폭풍: 6초 동안 둘레의 모든 적을 열두 번 쏜다', () => { const { a, h, u, v, s, big } = duo('volkova'); big(v); const t = troop(a, s.x - 250, s.y, 'enemy', 1e6), n = HEROES.volkova.skills[3].hits!; cast(a, h, 3, u.pos); const t0 = t.hp, l = hits(a, v, STORM.late + STORM.sec + 0.3); expect(l.length).toBe(n); expect(t0 - t.hp).toBeGreaterThan(HEROES.volkova.skills[3].dmg * n * 0.9); });
});

describe('아르케', () => {
  it('산성 비: 다섯 번 떨어지고 방어력을 30% 깎는다', () => { const { a, h, v, big, foe } = duo('arche'); big(v); a.info.get(v.uid)!.armor = 100; const base = hurt(a, v, 100, from(h)); cast(a, h, 0, v.pos); const l = hits(a, v, 3); expect(l.length).toBe(HEROES.arche.skills[0].hits); expect(hurt(a, v, 100, from(h)) / base).toBeCloseTo(2 / (1 + 1 - ACID.armor), 3); expect(hatchWord(a, v)).toBe('부식'); run(a, ACID.sec); expect(hurt(a, v, 100, from(h))).toBeCloseTo(base, 3); expect(foe.uid).toBe(v.uid); });
  it('산란 둥지: 심자마자, 그 뒤 4초마다 새끼를 낳고 16초 뒤 시든다', () => {
    const { a, h, u, v, s } = duo('arche'); v.pos.x = s.x + 900; cast(a, h, 1, { x: s.x + 60, y: s.y }); run(a, NEST.late + NEST.fly + 0.1); expect(nestsOf(a, h).length).toBe(1); expect(pupsOf(a, h).length).toBe(0); run(a, 0.7); expect(pupsOf(a, h).length).toBe(1); run(a, NEST.every); expect(pupsOf(a, h).length).toBe(2); expect(creeping(a, u)).toBe(true); expect(hatchWord(a, u)).toBe('점막');
    run(a, 6); expect(pupsOf(a, h).length).toBeLessThanOrEqual(NEST.brood); run(a, NEST.sec - 10); expect(nestsOf(a, h).length).toBe(0); expect(creeping(a, u)).toBe(false); run(a, BROOD.sec); expect(pupsOf(a, h).length).toBe(0);
  });
  it('점막: 12% 빨리 걷고 아르케는 체력을 되찾는다', () => {
    const { a, h, u, v, s, mates } = duo('arche'); v.pos.x = s.x + 900; const pace = (t: typeof u, o: HeroSt) => { const x = t.pos.x; o.move = { x: 1, y: 0 }; run(a, 0.2); o.move = { x: 0, y: 0 }; const d = t.pos.x - x; t.pos.x = x; return d; }; mates[0].pos = { x: s.x, y: s.y + 50 }; const p = pace(u, h), q = pace(mates[0], a.heroes[1]);
    cast(a, h, 1, { x: s.x + 60, y: s.y }); run(a, 1); expect(pace(u, h) / p).toBeCloseTo(1 + CREEPING.speed, 2); expect(pace(mates[0], a.heroes[1]) / q).toBeCloseTo(1 + CREEPING.speed, 2); u.hp = u.stats.maxHp * 0.3; const hp = u.hp; run(a, 1); expect(u.hp - hp).toBeGreaterThan(u.stats.maxHp * CREEPING.heal * 0.95);
  });
  it('둥지는 둘까지, 부숴도 골드와 경험치가 없다', () => {
    const { a, h, s, foe } = duo('arche'); for (let k = 0; k < 3; k++) { h.cds[1] = 0; cast(a, h, 1, { x: s.x - 100 + k * 100, y: s.y - 100 }); run(a, NEST.late + NEST.fly + 0.1); } const l = nestsOf(a, h); expect(l.length).toBe(NEST.max); run(a, 0.7); const g = foe.gold, x = foe.xp, lv = foe.level; const p = pupsOf(a, h)[0]; hurt(a, p, 1e6, from(foe)); hurt(a, l[0], 1e6, from(foe)); expect(foe.gold).toBe(g); expect(foe.xp + foe.level).toBe(x + lv); run(a, 0.1); expect(nestsOf(a, h).length).toBe(1);
  });
  it('군체 의식: 새끼와 아르케가 빨라지고 덜 다친다', () => {
    const { a, h, u, s, v, foe } = duo('arche'); v.pos.x = s.x + 900; cast(a, h, 1, { x: s.x + 60, y: s.y }); run(a, 2); const p = pupsOf(a, h)[0], b = hurt(a, p, 10, from(foe)), cd = u.stats.attackCooldown; cast(a, h, 2, u.pos); run(a, HIVE.late + 0.05); expect(hurt(a, p, 10, from(foe)) / b).toBeCloseTo(1 - HIVE.taken, 5); expect(cd / u.stats.attackCooldown).toBeCloseTo(1 + HIVE.aspd, 5); p.cooldown = 1; run(a, 0.5); expect(1 - p.cooldown).toBeCloseTo(0.5 * (1 + HIVE.aspd), 1); run(a, HIVE.sec); expect(u.stats.attackCooldown).toBeCloseTo(cd, 5);
  });
  it('모체 강림: 둥지가 솟으며 피해를 주고, 모체가 12초 동안 앞을 통째로 찍는다', () => {
    const { a, h, v, s, far, big } = duo('arche'); big(v); big(far[0]); v.pos = { x: s.x + 200, y: s.y }; far[0].pos = { x: s.x + 200, y: s.y + 40 }; const h0 = v.hp; cast(a, h, 3, { x: s.x + 100, y: s.y }); run(a, MOTHER.late + 0.05); expect(v.hp).toBeLessThan(h0); const m = pupsOf(a, h)[0]; expect(m.defId).toBe('arh_matron'); expect(nestsOf(a, h).length).toBe(1); const x = far[0].hp; expect(hits(a, v, 5).length).toBeGreaterThanOrEqual(3); expect(far[0].hp).toBeLessThan(x); run(a, MOTHER.sec - 4.9); expect(pupsOf(a, h).length + nestsOf(a, h).length).toBe(0);
  });
});

describe('마르타·볼코바·아르케 함께', () => {
  it('쓰러지면 세우고 낳은 것이 모두 사라진다', () => {
    for (const k of NEW) { const { a, h, u, v, foe, s } = duo(k); if (k !== 'marta') v.pos.x = s.x + 200; for (const i of [1, 2, 3, 0]) { cast(a, h, i, v.pos); run(a, 0.9); } a.hatch.filter((p) => p.kind === 'hold').forEach((p) => { p.gone = a.b.time; }); hurt(a, u, 1e6, from(foe)); expect(h.uid).toBeNull(); run(a, 0.1); expect(a.hatch.filter((p) => !p.gone && a.b.time < p.until && p.kind !== 'slam').length).toBe(0); expect(nestsOf(a, h).length + pupsOf(a, h).length).toBe(0); run(a, 2); expect(a.hatch.length).toBe(0); }
  });
  it('판이 끝나면 멎는다', () => { const { a, h, u, v } = duo('arche'); cast(a, h, 1, v.pos); run(a, 2); cast(a, h, 3, v.pos); run(a, 1); a.winner = 'player'; stepArena(a); stepArena(a); expect(nestsOf(a, h).length + pupsOf(a, h).length).toBe(0); expect(u.hp).toBeGreaterThan(0); });
  it('연습 판에서 자리를 되돌리면 깨끗해진다', () => { for (const k of NEW) { const a = createArena({ hero: k, practice: true, seed: 3 }), h = a.heroes[0]; run(a, 0.3); for (let i = 0; i < 4; i++) { h.cds[i] = 0; cast(a, h, i, { x: bodyOf(a, h)!.pos.x + 80, y: bodyOf(a, h)!.pos.y }); run(a, 0.9); } toDummies(a); run(a, 0.1); expect(a.hatch.filter((p) => !p.gone && a.b.time < p.until).length).toBe(0); expect(nestsOf(a, h).length + pupsOf(a, h).length).toBe(0); } });
  it('스킬마다 소리가 있고, 세 전장과 다른 규칙에서도 돌아간다', () => {
    for (const k of NEW) for (const s of HEROES[k].skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy();
    for (const [i, map] of MAP_IDS.entries()) { const a = createArena({ hero: 'marta', auto: true, seed: 20 + i, map, rule: (['std', 'blitz', 'storm'] as const)[i % 3], teams: { player: ['marta', 'volkova', 'arche'], enemy: ['arche', 'marta', 'volkova'] } }); const used = new Set<string>(); while (!a.winner && a.b.time < 240) { stepArena(a); for (const p of a.hatch) used.add(p.kind); } for (const u of a.b.units) expect(Number.isFinite(u.pos.x + u.pos.y + u.hp)).toBe(true); expect(used.size).toBeGreaterThan(6); }
  }, 180000);
});
