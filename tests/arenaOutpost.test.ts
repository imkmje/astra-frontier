import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SKILL_SOUND } from '../src/arena/audio';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import { openSpot, clearPath } from '../src/arena/links';
import { MAP_H, MAP_IDS, enterMap } from '../src/arena/map';
import { BIGFOLD, CITADEL, DOME, EVADE, FIRM, FOLDS, FORT, GATE, MEND, MINE, OVER, RAIN, RIFT, RING, SENTRY, firm, gateOpen, sentriesOf, standing } from '../src/arena/outpost';
import { OutpostFx, outpostWord } from '../src/arena/outpostfx';
import { toDummies } from '../src/arena/practice';
import { addUnit, bodyOf, canCast, cast, cdOf, dist, give, hurt, kindOf, stun, stunned, strike, type ArenaState, type HeroSt } from '../src/arena/rules';
import { createArena } from './calmArena';
import { stepArena } from '../src/arena/sim';

/** 로건·모르간·베일 (0.31.0) */
const NEW = ['logan', 'morgan', 'veil'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: (typeof NEW)[number], foe = 'halvar', extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } as never, ...extra }); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) give(a, o, 9999, 0); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.stats.attackRange = 1; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.stats.attackRange = 1;
  const mates = [at(1, s.x - 900, s.y), at(2, s.x - 900, s.y + 150)], v = at(3, s.x + 70, s.y), far = [at(4, s.x + 900, s.y), at(5, s.x + 900, s.y + 150)];
  const big = (t: typeof v) => { let hp = 9e5; t.stats.maxHp = hp; Object.defineProperty(t, 'hp', { get: () => hp, set: (x: number) => { if (x > 5e5) hp = Math.min(hp, x); }, configurable: true }); };
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); for (const o of a.heroes) o.movedAt = a.b.time; return { a, h, u, s, v, mates, far, foe: a.heroes[3], big };
};
const from = (h: HeroSt, basic = false) => ({ hero: h.id, uid: h.uid, basic });
const troop = (a: ArenaState, x: number, y: number, side: 'player' | 'enemy' = 'enemy', hp = 3000) => { const t = addUnit(a, 'ug_shield', side, side === 'enemy' ? 'enemyAI' : 'allyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 }, { hp, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; return t; };
const hits = (a: ArenaState, t: { hp: number }, sec: number) => { const l: number[] = [], end = a.b.time + sec; let was = t.hp; while (a.b.time < end) { stepArena(a); if (t.hp < was - 0.5) l.push(a.b.time); was = t.hp; } return l; };
/** 멀리서 평타 한 발 */
const shoot = (a: ArenaState, u: Parameters<typeof strike>[1], t: Parameters<typeof strike>[2]) => { u.cooldown = 0; u.stats.attackRange = 900; const ok = strike(a, u, t); u.stats.attackRange = 1; return ok; };

describe('로건', () => {
  it('철벽 진형: 평타를 맞힐 때마다 겹이 쌓여 200 안의 우리 영웅이 덜 다치고, 걸어도 이어지다 4초 뒤 풀린다', () => {
    const { a, h, u, v, mates, s, foe } = duo('logan'); mates[0].pos = { x: s.x - 150, y: s.y }; const base = hurt(a, mates[0], 50, from(foe)), far = hurt(a, mates[1], 50, from(foe)), punch = () => { v.pos = { x: u.pos.x + 40, y: u.pos.y }; expect(shoot(a, u, v)).toBe(true); run(a, 0.6); };
    expect(firm(a, h)).toBe(0); punch(); expect(firm(a, h)).toBe(1); expect(outpostWord(a, u)).toBe('철벽 진형 1'); expect(hurt(a, mates[0], 50, from(foe)) / base).toBeCloseTo(1 - FIRM.taken, 5);
    for (let i = 0; i < 4; i++) punch(); expect(firm(a, h)).toBe(FIRM.max); expect(hurt(a, mates[0], 50, from(foe)) / base).toBeCloseTo(1 - FIRM.taken * FIRM.max, 5); expect(hurt(a, mates[1], 50, from(foe))).toBeCloseTo(far, 5);
    v.pos = { x: s.x + 900, y: s.y }; h.move = { x: -1, y: 0 }; run(a, 1); expect(firm(a, h)).toBe(FIRM.max); run(a, FIRM.sec); expect(firm(a, h)).toBe(0);
  });
  it('철갑탄 포격: 세 발이 0.3초 사이로 떨어진다', () => {
    const { a, h, v, big } = duo('logan'); big(v); cast(a, h, 0, v.pos); const t0 = a.b.time, l = hits(a, v, 2).map((t) => t - t0); expect(l.length).toBe(HEROES.logan.skills[0].hits); RAIN.shots.forEach((s, i) => expect(Math.abs(l[i] - s - RAIN.fall)).toBeLessThan(0.05));
  });
  it('수호 방벽: 밖에서 쏜 영웅과 병사의 평타만 막고, 안의 우리 영웅은 15% 덜 다친다', () => {
    const { a, h, u, v, s, foe, far } = duo('logan', 'borea'), fire = () => { const hp = u.hp; shoot(a, v, u); for (let i = 0; i < 30; i++) stepArena(a); return u.hp < hp - 1; }; v.pos = { x: s.x + 400, y: s.y }; h.def = { ...h.def }; const keep = () => { h.movedAt = a.b.time; u.hp = u.stats.maxHp; };
    keep(); expect(fire()).toBe(true); keep(); const base = hurt(a, u, 50, from(foe)); cast(a, h, 1, u.pos); run(a, DOME.late + 0.05); expect(outpostWord(a, u)).toBe('방벽 안'); keep(); expect(hurt(a, u, 50, from(foe)) / base).toBeCloseTo(1 - DOME.taken, 5); keep(); expect(fire()).toBe(false); expect(a.posts[0].hits.length).toBeGreaterThan(0);
    v.pos = { x: s.x + 90, y: s.y }; keep(); expect(fire()).toBe(true); v.pos = { x: s.x + 400, y: s.y }; // 안에서 쏘면 맞는다
    const T = a.b.units.find((q) => kindOf(a, q) === 'tower' && q.side === 'enemy')!, at = { ...T.pos }; T.pos = { x: s.x + 260, y: s.y }; keep(); const hp = u.hp; T.cooldown = 0; if (strike(a, T, u)) { run(a, 0.8); expect(u.hp).toBeLessThan(hp); } T.pos = at; void far;
    run(a, 5); keep(); expect(fire()).toBe(true);
  });
  it('방벽은 걸음을 막지 않는다', () => { const { a, h, u, v, foe, s } = duo('logan'); v.pos = { x: s.x + 260, y: s.y }; cast(a, h, 1, u.pos); run(a, 0.5); foe.move = { x: -1, y: 0 }; run(a, 1.6); expect(dist(v.pos, u.pos)).toBeLessThan(110); });
  it('성채 주포: 1.2초 뒤 한 번 크게', () => { const { a, h, u, v, s, big } = duo('logan'); big(v); v.pos = openSpot({ x: s.x + 500, y: s.y }, s); expect(HEROES.logan.skills[2].range).toBeGreaterThanOrEqual(600); cast(a, h, 2, v.pos); const t0 = a.b.time, l = hits(a, v, 2); void u; expect(l.length).toBe(1); expect(Math.abs(l[0] - t0 - CITADEL.late)).toBeLessThan(0.05); });
  it('바위성채 최후 방어: 안의 적을 다치게 하며 밀어내고, 안의 우리는 35% 덜 다친다', () => {
    const { a, h, u, v, foe, big, mates, s } = duo('logan'); mates[0].pos = { x: s.x - 80, y: s.y + 40 }; const base = hurt(a, mates[0], 50, from(foe)), hp = v.hp; void big; cast(a, h, 3, u.pos); run(a, RING.late - 0.05); expect(v.hp).toBe(hp); run(a, 0.1); expect(v.hp).toBeLessThan(hp); expect(dist(v.pos, s)).toBeGreaterThan(h.def.skills[3].size); expect(clearPath(v.pos)).toBe(true); h.movedAt = a.b.time; expect(hurt(a, mates[0], 50, from(foe)) / base).toBeCloseTo(1 - RING.taken, 5);
    h.move = { x: -1, y: 0 }; const x = u.pos.x; run(a, 1.5); expect(x - u.pos.x).toBeGreaterThan(120); run(a, 4); expect(a.posts.some((p) => standing(a, p))).toBe(false);
  });
});

describe('모르간', () => {
  it('야전 축성: 3초 동안 맞지 않은 곁의 포탑과 본진만 천천히 고친다', () => {
    const { a, u } = duo('morgan'), T = a.b.units.find((q) => kindOf(a, q) === 'tower' && q.side === 'player')!, o = a.b.units.filter((q) => kindOf(a, q) === 'tower' && q.side === 'player')[1]; u.pos = openSpot({ x: T.pos.x + 80, y: T.pos.y }, T.pos); T.hp = T.stats.maxHp * 0.5; o.hp = o.stats.maxHp * 0.5; T.hurtAt = a.b.time; const was = o.hp, near = dist(o.pos, u.pos) <= MEND.r;
    run(a, MEND.wait - 0.2); expect(T.hp).toBeCloseTo(T.stats.maxHp * 0.5, 3); run(a, 1.2); expect(T.hp - T.stats.maxHp * 0.5).toBeCloseTo(T.stats.maxHp * MEND.rate, -1); if (!near) expect(o.hp).toBe(was);
    const foe = a.b.units.find((q) => kindOf(a, q) === 'tower' && q.side === 'enemy')!; foe.hp *= 0.5; const e = foe.hp; run(a, 1); expect(foe.hp).toBe(e);
  });
  it('지뢰밭: 여섯 개를 깔고, 밟은 적만 한 번 다치며 40% 느려진다', () => {
    const { a, h, v, s, big } = duo('morgan'); big(v); v.pos = { x: s.x + 600, y: s.y }; cast(a, h, 0, { x: s.x + 200, y: s.y }); run(a, MINE.late + MINE.fly + 0.05); const p = a.posts[0]; expect(p.mines.length).toBe(MINE.n); for (const m of p.mines) expect(clearPath(m)).toBe(true);
    v.pos = { ...p.mines[0] }; const l = hits(a, v, 1); expect(l.length).toBe(1); expect(v.slowFactor).toBeCloseTo(1 - MINE.slow); expect(p.mines.filter((m) => m.blown).length).toBe(1); run(a, 0.7); expect(a.b.time).toBeGreaterThanOrEqual(v.slowUntil); run(a, MINE.sec); expect(a.posts.length).toBe(0);
  });
  it('우리 편은 지뢰를 밟지 않는다', () => { const { a, h, s, mates, v } = duo('morgan'); v.pos = { x: s.x + 700, y: s.y }; cast(a, h, 0, { x: s.x + 200, y: s.y }); run(a, 1); mates[0].pos = { ...a.posts[0].mines[1] }; run(a, 0.3); expect(a.posts[0].mines.every((m) => !m.blown)).toBe(true); });
  it('자동 포탑: 18초, 두 개까지, 모르간이 친 적부터 쏘고 부서지며 25% 덜 다친다', () => {
    const { a, h, u, v, s, foe } = duo('morgan'); v.pos = { x: s.x + 160, y: s.y }; const close = troop(a, s.x + 60, s.y + 90); cast(a, h, 1, { x: s.x + 60, y: s.y + 40 }); run(a, SENTRY.late + SENTRY.fly + 0.05); const [t] = sentriesOf(a, h); expect(t).toBeTruthy(); expect(kindOf(a, t)).toBe('plant'); run(a, 1.6); expect(t.targetUid).toBe(close.uid); expect(close.hp).toBeLessThan(3000);
    shoot(a, u, v); run(a, 0.5); expect(t.targetUid).toBe(v.uid); const w = troop(a, s.x - 300, s.y, 'player'); void w; a.info.get(t.uid)!.armor = 0; expect(hurt(a, t, 40, { hero: foe.id, uid: null })).toBeCloseTo(40 * (1 - SENTRY.taken), 5);
    for (const dy of [-60, -110]) { h.cds[1] = 0; cast(a, h, 1, { x: s.x + 60, y: s.y + dy }); run(a, 1.05); } expect(sentriesOf(a, h).length).toBe(SENTRY.max); expect(t.hp).toBe(0); const [q] = sentriesOf(a, h), g = foe.gold; hurt(a, q, 1e5, from(foe)); expect(sentriesOf(a, h).length).toBe(1); expect(foe.gold - g).toBeLessThan(5); run(a, SENTRY.sec); expect(sentriesOf(a, h).length).toBe(0);
  });
  it('진지 과부하: 포탑이 60% 빨리 쏘고 우리 영웅의 공격 속도가 20% 빨라진다', () => {
    const { a, h, u, s, mates, v } = duo('morgan'); v.pos = { x: s.x + 800, y: s.y }; mates[0].pos = { x: s.x - 60, y: s.y }; const w = troop(a, s.x + 90, s.y, 'enemy', 9e5); cast(a, h, 1, { x: s.x + 40, y: s.y + 50 }); run(a, 1.8); const gap = () => { const l = hits(a, w, 4.6); return (l[l.length - 1] - l[1]) / (l.length - 2); }, plain = gap(); h.cds[2] = 0; cast(a, h, 2, u.pos); run(a, OVER.late + 0.05); expect(a.heroes[1].boosts.find((x) => x.id === 'overclock')?.aspd).toBe(OVER.aspd); expect(a.heroes[2].boosts.some((x) => x.id === 'overclock')).toBe(false); expect(outpostWord(a, mates[0])).toBe('과부하'); const fast = gap(); expect(plain / fast).toBeGreaterThan(1.45); expect(plain / fast).toBeLessThan(1.75);
  });
  it('요새화: 포탑 셋과 지뢰 여섯이 10초, 방벽을 넘으면 느려지되 막히지 않는다', () => {
    const { a, h, s, v, big, foe } = duo('morgan'); big(v); v.pos = { x: s.x + 700, y: s.y }; cast(a, h, 1, { x: s.x, y: s.y + 60 }); run(a, 1.1); const c = { x: s.x + 200, y: s.y }; cast(a, h, 3, c); run(a, FORT.late + 0.05); expect(sentriesOf(a, h, true).length).toBe(FORT.n); expect(sentriesOf(a, h, false).length).toBe(1); const p = a.posts.find((q) => q.kind === 'fort')!; expect(p.mines.length).toBe(6); p.mines = [];
    v.pos = { x: c.x + p.r + 45, y: c.y }; foe.move = { x: -1, y: 0 }; run(a, 0.7); expect(v.slowFactor).toBeCloseTo(1 - FORT.slow); run(a, 1.6); expect(dist(v.pos, c)).toBeLessThan(p.r * 0.7); run(a, FORT.sec); expect(sentriesOf(a, h, true).length).toBe(0);
  });
});

describe('베일', () => {
  it('위상 회피: 7초마다 적 영웅의 평타 한 번만 빗나간다', () => {
    const { a, h, u, v, foe, s } = duo('veil', 'borea'); v.pos = { x: s.x + 160, y: s.y }; const T = troop(a, s.x - 60, s.y); expect(hurt(a, u, 20, { hero: null, uid: T.uid, basic: true })).toBeGreaterThan(0); expect(hurt(a, u, 20, from(foe))).toBeGreaterThan(0); expect(outpostWord(a, u)).toBe('위상 회피');
    const hp = u.hp; shoot(a, v, u); run(a, 0.6); expect(u.hp).toBeGreaterThanOrEqual(hp); expect(a.popups.some((p) => p.text === '빗나감')).toBe(true); shoot(a, v, u); run(a, 0.6); expect(u.hp).toBeLessThan(hp); h.post.slipAt = a.b.time + 0.5; expect(hurt(a, u, 20, from(foe, true))).toBeGreaterThan(0); run(a, 0.6); expect(hurt(a, u, 20, from(foe, true))).toBe(0); expect(h.post.slipAt - a.b.time).toBeCloseTo(EVADE, 5);
  });
  it('빗나간 평타에는 냉기가 딸려 가지 않는다', () => { const { a, u, v } = duo('veil', 'borea'); shoot(a, v, u); run(a, 0.8); expect(a.info.get(u.uid)!.chill ?? null).toBeFalsy(); });
  it('공간 접기: 0.6초 뒤 다치고 가운데로 조금 끌린다', () => { const { a, h, v } = duo('veil'), hp = v.hp, c = { x: v.pos.x + 70, y: v.pos.y }, x = v.pos.x; cast(a, h, 0, c); run(a, FOLDS.late - 0.05); expect(v.hp).toBe(hp); run(a, 0.1); expect(v.hp).toBeLessThan(hp); expect(v.pos.x - x).toBeGreaterThan(20); expect(v.pos.x - x).toBeLessThanOrEqual(FOLDS.pull + 12); });
  it('균열 절단: 2.5초 동안 0.5초마다, 선 위에 있는 적만', () => {
    const { a, h, v, big, s, far } = duo('veil'); big(v); big(far[0]); v.pos = { x: s.x + 330, y: s.y }; far[0].pos = { x: s.x + 200, y: s.y + 110 }; cast(a, h, 1, v.pos); const t0 = a.b.time, l = hits(a, v, 4); expect(l.length).toBe(HEROES.veil.skills[1].hits); expect(l[0] - t0).toBeCloseTo(RIFT.late, 1); expect(l[4] - l[0]).toBeCloseTo(2, 1); expect(far[0].hp).toBe(9e5);
  });
  it('위상 관문: 건너가 관문을 남기고, 5초 안에 다시 쓰면 돌아와 닫힌다', () => {
    const { a, h, u, s, v } = duo('veil'); v.pos = { x: s.x + 800, y: s.y }; const full = cdOf(a, h, 2), to = openSpot({ x: s.x - 200, y: s.y }, s); cast(a, h, 2, to); run(a, GATE.late + 0.05); expect(dist(u.pos, to)).toBeLessThan(20); expect(gateOpen(a, h)).toBe(true); expect(canCast(a, h, 2)).toBe(false); run(a, GATE.wait + 0.05); expect(canCast(a, h, 2)).toBe(true); run(a, 1); cast(a, h, 2, u.pos); run(a, 0.2); expect(dist(u.pos, s)).toBeLessThan(5); expect(gateOpen(a, h)).toBe(false); expect(h.cds[2]).toBeGreaterThan(full - 3); expect(h.cds[2]).toBeLessThan(full - 1);
  });
  it('관문은 5초 뒤 닫히고 남은 대기 시간이 이어진다. 묶이면 돌아가지 못한다', () => {
    const { a, h, u, s, v } = duo('veil'); v.pos = { x: s.x + 800, y: s.y }; const full = cdOf(a, h, 2); cast(a, h, 2, { x: s.x - 200, y: s.y }); run(a, 1); stun(a, u, 1); expect(canCast(a, h, 2)).toBe(false); run(a, 1.1); expect(canCast(a, h, 2)).toBe(true); cast(a, h, 2, u.pos); stun(a, u, 0.4); const x = u.pos.x; run(a, 0.2); expect(u.pos.x).toBeCloseTo(x, 0); expect(gateOpen(a, h)).toBe(true); run(a, 3.2); expect(gateOpen(a, h)).toBe(false); expect(h.cds[2]).toBeGreaterThan(full - GATE.sec - 1.2); expect(h.cds[2]).toBeLessThan(full - GATE.sec + 0.5);
  });
  it('건너간 자리는 늘 설 수 있는 땅이다', () => { for (const map of MAP_IDS) { const { a, h, u } = duo('veil', 'halvar', { map }); for (let i = 0; i < 24; i++) { u.pos = openSpot({ x: 300 + i * 90, y: MAP_H * (0.2 + 0.6 * ((i * 7) % 10) / 10) }, bodyOf(a, a.heroes[1])!.pos); h.post.gate = null; h.post.jump = null; h.cds[2] = 0; const w = i * 1.3; cast(a, h, 2, { x: u.pos.x + Math.cos(w) * 300, y: u.pos.y + Math.sin(w) * 300 }); run(a, 0.15); expect(clearPath(u.pos), `${map} ${i}`).toBe(true); } } });
  it('큰 접기: 바깥으로 200 튕기고 0.8초 묶으며, 같은 적은 2.5초에 한 번', () => {
    const { a, h, v, big, s } = duo('veil'); big(v); v.pos = { x: s.x + 200, y: s.y }; const c = { x: s.x + 150, y: s.y }; cast(a, h, 3, c); run(a, BIGFOLD.late - 0.05); expect(v.hp).toBe(9e5); const x = v.pos.x; run(a, 0.1); expect(v.hp).toBeLessThan(9e5); expect(v.pos.x - x).toBeGreaterThan(120); expect(v.pos.x - x).toBeLessThan(215); expect(stunned(a, v)).toBe(true); run(a, 0.9); expect(stunned(a, v)).toBe(false);
    const hp = v.hp; v.pos = { x: c.x - 60, y: c.y }; run(a, 1); expect(v.hp).toBe(hp); run(a, 0.9); expect(v.hp).toBeLessThan(hp); expect(v.pos.x).toBeLessThan(c.x - 150); const last = v.hp; v.pos = { ...c }; run(a, 5); expect(v.hp).toBeGreaterThan(last - 2000);
  });
  it('접힌 자리의 건물과 괴수는 밀리지 않는다', () => { const { a, h, u, v, s } = duo('veil'), T = a.b.units.find((q) => kindOf(a, q) === 'tower' && q.side === 'enemy')!; v.pos = { x: s.x - 400, y: s.y }; u.pos = openSpot({ x: T.pos.x - 200, y: T.pos.y }, s); const at = { ...T.pos }, hp = T.hp; cast(a, h, 3, T.pos); run(a, 1); expect(T.pos).toEqual(at); expect(T.hp).toBeLessThanOrEqual(hp); expect(stunned(a, T)).toBe(false); });
});

describe('치우기와 겉모습', () => {
  const used = (me: (typeof NEW)[number]) => { const d = duo(me); for (let i = 0; i < 4; i++) { d.h.cds[i] = 0; cast(d.a, d.h, i, { x: d.s.x + 100, y: d.s.y }); run(d.a, 1.05); } return d; };
  it('쓰러지면 세운 것이 모두 사라진다', () => { for (const k of NEW) { const { a, h, u, foe } = used(k); expect(a.posts.length, k).toBeGreaterThan(0); for (let i = 0; i < 4 && u.hp > 0; i++) { h.post.slipAt = 1e9; hurt(a, u, 1e6, from(foe)); } expect(u.hp, k).toBeLessThanOrEqual(0); expect(a.posts.some((p) => p.hero === h.id && !p.gone && a.b.time < p.until), k).toBe(false); expect(sentriesOf(a, h).length).toBe(0); expect(h.post.gate).toBeNull(); run(a, 2); expect(a.posts.length, k).toBe(0); } });
  it('연습장을 되돌리거나 판이 끝나도 사라진다', () => { for (const k of NEW) { const p = duo(k, 'halvar', { practice: true }); cast(p.a, p.h, 3, { x: p.s.x + 100, y: p.s.y }); run(p.a, 1); toDummies(p.a); expect(p.a.posts.every((q) => q.gone > 0), k).toBe(true); const { a, h } = used(k); a.winner = 'player'; stepArena(a); expect(a.posts.every((q) => q.gone > 0 || a.b.time >= q.until), k).toBe(true); void h; } });
  it('스킬마다 소리와 글이 있다', () => { for (const k of NEW) for (const s of HEROES[k].skills) { expect(SKILL_SOUND[s.id as keyof typeof SKILL_SOUND], s.id).toBeTruthy(); expect(s.desc).not.toMatch(/[—–]/); } expect(HERO_KEYS).toEqual(expect.arrayContaining([...NEW])); });
  it('그림이 모든 스킬에서 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; for (const k of NEW) for (const side of [0, 1]) { const world = new THREE.Group(), fx = new OutpostFx({ world, unit: 0.1, heightAt: () => 0, puff: () => undefined } as never), { a, h, u, foe } = duo(k); if (side) { foe.def = h.def; } const w = side ? foe : h, b = side ? bodyOf(a, foe)! : u; for (let i = 0; i < 4; i++) { w.cds[i] = 0; cast(a, w, i, { x: b.pos.x + 90, y: b.pos.y }); for (let j = 0; j < 50; j++) { stepArena(a); if (j % 3 === 0) fx.update(a, real += 0.1); } } world.traverse((o) => { const p = (o as THREE.Mesh).position; if (![p.x, p.y, p.z].every(Number.isFinite)) throw new Error(`${k} ${o.name}`); }); run(a, 22); for (let j = 0; j < 60; j++) { stepArena(a); h.movedAt = foe.movedAt = a.b.time; fx.update(a, real += 0.1); }
      const left = world.children[0].children.filter((o) => !(o as THREE.InstancedMesh).isInstancedMesh && o.visible); expect(left.length, `${k} ${side}`).toBe(0); fx.dispose(); expect(world.children.length).toBe(0); }
  });
  it('컴퓨터가 세 영웅의 스킬을 두루 쓴다', () => { for (const map of MAP_IDS) { enterMap(map); const ALL = ['rain', 'dome', 'shell', 'mines', 'drop', 'over', 'fold', 'rift', 'gate'], kinds = new Set<string>(); /* 한 판의 흐름에 따라 궁극기를 안 쓰고 끝나기도 해서, 다 볼 때까지 세 판을 잇는다 */ for (let seed = 21; seed < 24 && !ALL.every((k) => kinds.has(k)); seed++) { const a = createArena({ hero: 'logan', seed, auto: true, map, teams: { player: ['logan', 'morgan', 'veil'], enemy: ['velo', 'orr', 'borea'] } } as never); while (a.b.time < 420 && !a.winner) { stepArena(a); for (const p of a.posts) kinds.add(p.kind); if (a.heroes[2].post.gate) kinds.add('gate'); } } for (const k of ALL) expect(kinds.has(k), `${map} ${k}`).toBe(true); } }, 120000);
});
