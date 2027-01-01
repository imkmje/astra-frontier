import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { HEROES } from '../src/arena/heroes';
import { clearPath, openSpot } from '../src/arena/links';
import { CAMPS, MAP_H, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { BURSTING, CHOIR, DOUBLE, ECHO, GUNS, SALVO, SHOCK, SHROUD, SUPPLY, WATCH, canSwap, doubleOf, echoOf, mended, resound } from '../src/arena/orbit';
import { orbitWord } from '../src/arena/orbitfx';
import { toDummies } from '../src/arena/practice';
import { TROOP_CUT, addUnit, bodyOf, canCast, cast, cdOf, dist, give, hurt, kindOf, stun, stunned, strike, type ArenaState, type HeroSt } from '../src/arena/rules';
import { BURST_AT, CHOIR_AT, HUSH_AT, SPLIT_AT } from '../src/arena/hero/rien';
import { FIRE_AT, HAIL_AT, MARK_AT, SEND_AT, SHELL_AT, THUMP_AT } from '../src/arena/hero/aster';
import { createArena } from './calmArena';
import { CLASS_RULE } from '../src/arena/classes';
import { stepArena } from '../src/arena/sim';

/** 아스테르·리엔 (0.35.0) */
const NEW = ['aster', 'rien'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: (typeof NEW)[number], foe = 'halvar', extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } as never, ...extra }); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) give(a, o, 9999, 0); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.stats.attackRange = 1; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.stats.attackRange = 1; u.facing = u.turretAngle = 0;
  const mates = [at(1, s.x - 900, s.y), at(2, s.x - 900, s.y + 150)], v = at(3, s.x + 70, s.y), far = [at(4, s.x + 900, s.y), at(5, s.x + 900, s.y + 150)];
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); for (const o of a.heroes) o.movedAt = a.b.time; return { a, h, u, s, v, mates, far, foe: a.heroes[3] };
};
const FULL = 90000;
const troop = (a: ArenaState, x: number, y: number, side: 'player' | 'enemy' = 'enemy', hp = FULL) => { const t = addUnit(a, 'ug_shield', side, side === 'enemy' ? 'enemyAI' : 'allyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 }, { hp, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; return t; };
/** 체력이 줄어든 때와 양을 모은다 */
const hits = (a: ArenaState, t: { hp: number }, sec: number) => { const l: Array<{ at: number; dmg: number }> = [], end = a.b.time + sec, t0 = a.b.time; let was = t.hp; while (a.b.time < end) { stepArena(a); if (t.hp < was - 0.5) l.push({ at: a.b.time - t0, dmg: was - t.hp }); was = t.hp; } return l; };
const shoot = (a: ArenaState, u: Parameters<typeof strike>[1], t: Parameters<typeof strike>[2]) => { u.cooldown = 0; u.stats.attackRange = 900; const ok = strike(a, u, t); u.stats.attackRange = 1; return ok; };
const kill = (a: ArenaState, h: HeroSt, t: Parameters<typeof hurt>[1]) => hurt(a, t, 1e7, { hero: h.id, uid: h.uid });

describe('아스테르', () => {
  it('궤도 관측: 네 번째로 맞힌 평타마다 0.3초 뒤 포탄이 떨어져 반경 70 안을 공격력의 60%로 때린다', () => {
    const { a, h, u, s } = duo('aster'), t = troop(a, s.x + 120, s.y), by = troop(a, s.x + 120, s.y + 60), out = troop(a, s.x + 120, s.y + 100); let one = 0; run(a, 0.2);
    for (let k = 0; k < 3; k++) { shoot(a, u, t); run(a, 0.5); one = one || FULL - t.hp; } expect(by.hp).toBe(FULL); shoot(a, u, t); const l = hits(a, t, 0.8); expect(l.length).toBe(2); expect(l[1].at - l[0].at).toBeCloseTo(WATCH.late, 1); /* 포탄이 곁의 적 영웅도 함께 맞혀 눈금 넷을 쓴다: 그 포탄 전체가 세진다 */ expect(l[1].dmg / TROOP_CUT.art / one).toBeCloseTo(WATCH.atk * (1 + CLASS_RULE.marksman.art), 2); expect(by.hp).toBeLessThan(FULL); expect(out.hp).toBe(FULL);
    const b = by.hp; for (let k = 0; k < 3; k++) { shoot(a, u, t); run(a, 0.6); } expect(by.hp).toBe(b); shoot(a, u, t); run(a, 0.6); expect(by.hp).toBeLessThan(b);
  });
  it('함포 일제사: 0.8초부터 0.18초마다 다섯 발. 한가운데에서는 다 맞고, 가장자리 밖은 멀쩡하다', () => {
    expect(SALVO.mark).toBe(MARK_AT); SHELL_AT.forEach((q, k) => expect(SALVO.late + k * SALVO.every).toBeCloseTo(q, 5));
    const { a, h, s } = duo('aster'), t = troop(a, s.x + 200, s.y), out = troop(a, s.x + 200, s.y + 130); cast(a, h, 0, t.pos); expect(a.orbits.find((p) => p.kind === 'salvo')!.spots.length).toBe(5); const l = hits(a, t, 2); expect(l.length).toBe(5); expect(l[0].at).toBeCloseTo(SALVO.late, 1); expect(l[4].at).toBeCloseTo(1.52, 1); expect(out.hp).toBe(FULL);
  });
  it('충격 포탄: 꼭 1초 뒤에 떨어지고, 90만큼 밀어내며 0.8초 묶는다. 자리는 쓰자마자 보인다', () => {
    expect(SHOCK.call).toBe(THUMP_AT); const { a, h, v, s } = duo('aster'), hp = v.hp, x = v.pos.x; cast(a, h, 1, { x: s.x + 40, y: s.y }); const p = a.orbits.find((o) => o.kind === 'shock')!; expect(p.born).toBeCloseTo(a.b.time, 5); expect(p.spots.length).toBe(1);
    run(a, SHOCK.late - 0.05); expect(v.hp).toBe(hp); run(a, 0.1); expect(v.hp).toBeLessThan(hp); expect(v.pos.x - x).toBeCloseTo(SHOCK.push, -1); expect(stunned(a, v)).toBe(true); run(a, SHOCK.stun - 0.15); expect(stunned(a, v)).toBe(true); run(a, 0.2); expect(stunned(a, v)).toBe(false);
  });
  it('함선 보급: 5초 동안 1초마다 3%를 고치고 피해를 15% 줄인다. 겹쳐도 한 번, 적에게는 듣지 않는다', () => {
    expect(SUPPLY.late).toBe(SEND_AT); const { a, h, u, v, s, foe } = duo('aster'); u.hp = v.hp = 200; const raw = hurt(a, u, 50, { hero: foe.id, uid: foe.uid }); u.hp = 200; h.lastHurt = foe.lastHurt = a.b.time; cast(a, h, 2, s); run(a, SUPPLY.late + 0.05); expect(mended(a, 'player', u.pos)).toBe(true); expect(mended(a, 'enemy', v.pos)).toBe(false);
    const less = hurt(a, u, 50, { hero: foe.id, uid: foe.uid }); expect(less / raw).toBeCloseTo(1 - SUPPLY.taken, 3); h.cds[2] = 0; cast(a, h, 2, s); run(a, SUPPLY.late + 0.05); expect(hurt(a, u, 50, { hero: foe.id, uid: foe.uid }) / raw).toBeCloseTo(1 - SUPPLY.taken, 3); run(a, 6); expect(mended(a, 'player', u.pos)).toBe(false); expect(a.orbits.filter((p) => p.kind === 'supply').every((p) => p.n === 5)).toBe(true); expect(u.hp).toBeGreaterThan(200 + u.stats.maxHp * 0.2);
  });
  it('트와일라잇 포격: 1.7초부터 스물네 발, 한 적은 여덟 번까지, 마지막 주포가 밀치고 1초 묶는다', () => {
    expect(GUNS.call).toBe(HAIL_AT); expect(GUNS.late).toBe(FIRE_AT); const { a, h, v, s } = duo('aster'), t = troop(a, s.x + 230, s.y), c = { x: s.x + 200, y: s.y }; v.pos = { x: s.x + 200, y: s.y + 240 }; cast(a, h, 3, c); const l = hits(a, t, GUNS.late + GUNS.sec - 0.05); expect(l[0].at).toBeGreaterThan(GUNS.late - 0.05); const p = a.orbits.find((o) => o.kind === 'guns')!; expect(p.n).toBe(GUNS.n); expect(p.tally.get(t.uid)).toBeLessThanOrEqual(8); expect(p.tally.get(t.uid)).toBeGreaterThan(5); expect(p.spots.every((q) => dist(q, c) <= p.r + 1)).toBe(true);
    v.pos = { x: s.x + 260, y: s.y }; const hp = t.hp, x = v.pos.x; run(a, 0.1); expect(hp - t.hp).toBeGreaterThan(l[0].dmg * 4); expect(stunned(a, v)).toBe(true); expect(v.pos.x).toBeGreaterThan(x + 50); run(a, 1.2); expect(stunned(a, v)).toBe(false);
  });
  it('쓰러지면 포격이 멎고 드론도 떠난다', () => {
    const { a, h, u, s, foe } = duo('aster'), t = troop(a, s.x + 200, s.y); cast(a, h, 3, t.pos); h.cds[2] = 0; cast(a, h, 2, s); run(a, 2.5); expect(t.hp).toBeLessThan(FULL); kill(a, foe, u); const hp = t.hp; run(a, 6); expect(t.hp).toBe(hp); expect(a.orbits.length).toBe(0);
  });
});

describe('리엔', () => {
  it('메아리: 평타마다 한 겹, 세 겹인 적은 0.35초 뒤 45%로 한 번 더 울린다. 5초가 지나면 사라진다', () => {
    const { a, h, u, v, s } = duo('rien'), t = troop(a, s.x + 120, s.y); let one = 0; run(a, 0.2); for (let k = 0; k < 3; k++) { shoot(a, u, t); const l = hits(a, t, 0.7); expect(l.length).toBe(1); one = l[0].dmg; } expect(echoOf(a, t)).toBe(3);
    shoot(a, u, t); const l = hits(a, t, 0.9); expect(l.length).toBe(2); expect(l[1].at - l[0].at).toBeCloseTo(ECHO.late, 1); expect(l[1].dmg / one).toBeCloseTo(ECHO.dmg, 2); expect(echoOf(a, t)).toBe(3); run(a, ECHO.sec - 1); expect(echoOf(a, t)).toBe(3); run(a, 1.2); expect(echoOf(a, t)).toBe(0);
    resound(a, h, v, 2); expect(orbitWord(a, v)).toBe('메아리 2'); const tower = a.b.units.find((x) => kindOf(a, x) === 'tower' && x.side === 'enemy')!; resound(a, h, tower); expect(echoOf(a, tower)).toBe(0);
  });
  it('잔향 폭발: 0.4초 뒤, 한 겹마다 25% 더 아프고 그 겹은 사라진다', () => {
    expect(BURSTING.late).toBe(BURST_AT); const { a, h, s } = duo('rien'), t = troop(a, s.x + 150, s.y), q = troop(a, s.x + 150, s.y + 50), out = troop(a, s.x + 150, s.y + 130); resound(a, h, t, 3); cast(a, h, 0, { x: s.x + 150, y: s.y }); run(a, 0.35); expect(t.hp).toBe(FULL); run(a, 0.1); expect((FULL - t.hp) / (FULL - q.hp)).toBeCloseTo(1.75, 2); expect(echoOf(a, t)).toBe(0); expect(echoOf(a, q)).toBe(0); expect(out.hp).toBe(FULL);
  });
  it('메아리 장막: 4초 동안 여덟 번 다치고 35% 느려지며 1초마다 한 겹', () => {
    expect(SHROUD.late).toBe(HUSH_AT); const { a, h, s } = duo('rien'), t = troop(a, s.x + 150, s.y); cast(a, h, 1, t.pos); run(a, SHROUD.late + 0.05); expect(echoOf(a, t)).toBe(1); expect(t.slowFactor).toBeCloseTo(1 - SHROUD.slow, 5); run(a, 1); expect(echoOf(a, t)).toBe(2); h.cds[1] = 0; const l = hits(a, t, 5); expect(l.length).toBe(8 - 3); expect(a.orbits.every((p) => p.kind !== 'shroud' || p.n === 8)).toBe(true); expect(a.b.time < t.slowUntil).toBe(false);
  });
  it('잔향 분신: 평타를 0.3초 뒤 40%로 따라 하고 한 겹을 더 쌓는다. 280 밖은 닿지 않는다', () => {
    expect(DOUBLE.late).toBe(SPLIT_AT); const { a, h, u, s } = duo('rien'), t = troop(a, s.x + 200, s.y), far = troop(a, s.x + 320, s.y); cast(a, h, 2, u.pos); expect(doubleOf(a, h)).toBe(null); run(a, DOUBLE.late + 0.05); const d = doubleOf(a, h)!; expect(dist(d.pos, s)).toBeLessThan(1);
    shoot(a, u, t); const l = hits(a, t, 0.9); expect(l.length).toBe(2); expect(l[1].at - l[0].at).toBeCloseTo(DOUBLE.lag, 1); expect(l[1].dmg / l[0].dmg).toBeCloseTo(DOUBLE.dmg, 2); expect(echoOf(a, t)).toBe(2); shoot(a, u, far); expect(hits(a, far, 0.9).length).toBe(1);
    expect(a.b.units.every((x) => x.side !== 'player' || kindOf(a, x) !== 'larva')).toBe(true); run(a, DOUBLE.sec); expect(doubleOf(a, h)).toBe(null); expect(h.cds[2]).toBeGreaterThan(3); expect(h.cds[2]).toBeLessThan(cdOf(a, h, 2) - DOUBLE.sec);
  });
  it('자리 바꾸기: 한 번만, 묶였거나 너무 멀면 안 되고, 바위 속에 서지 않는다', () => {
    const { a, h, u, s, foe } = duo('rien'); cast(a, h, 2, u.pos); run(a, 1); u.pos = { x: s.x + 200, y: s.y }; expect(canSwap(a, h)).toBe(true); stun(a, u, 0.5); expect(cast(a, h, 2, u.pos)).toBe(false); run(a, 0.6); a.info.get(u.uid)!.rootUntil = a.b.time + 0.4; expect(cast(a, h, 2, u.pos)).toBe(false); expect(h.cds[2]).toBeLessThanOrEqual(0); run(a, 0.5);
    u.pos = { x: s.x + DOUBLE.reach + 60, y: s.y }; expect(cast(a, h, 2, u.pos)).toBe(false); u.pos = { x: s.x + 200, y: s.y }; expect(cast(a, h, 2, u.pos)).toBe(true); expect(dist(u.pos, s)).toBeLessThan(2); expect(dist(doubleOf(a, h)!.pos, { x: s.x + 200, y: s.y })).toBeLessThan(2); expect(clearPath(u.pos)).toBe(true); expect(canSwap(a, h)).toBe(false); expect(h.cds[2]).toBeGreaterThan(8); expect(canCast(a, h, 2)).toBe(false);
    run(a, 0.2); kill(a, foe, u); run(a, 0.1); expect(doubleOf(a, h)).toBe(null); expect(h.cds[2]).toBeGreaterThan(8);
  });
  it('천의 잔상: 0.62초부터 1초마다 여섯 번 울리고, 리엔을 따라다니며 메아리를 쌓는다', () => {
    expect(CHOIR.late).toBe(CHOIR_AT); const { a, h, u, s } = duo('rien'), t = troop(a, s.x + 180, s.y), out = troop(a, s.x + 300, s.y); cast(a, h, 3, u.pos); const l = hits(a, t, 2.8); expect(l.length).toBe(3); expect(l[0].at).toBeCloseTo(CHOIR.late, 1); expect(echoOf(a, t)).toBe(3); expect(out.hp).toBe(FULL); u.pos = { x: s.x + 60, y: s.y }; run(a, 5); expect(FULL - t.hp).toBeCloseTo(l[0].dmg * 6, 0); expect(FULL - out.hp).toBeCloseTo(l[0].dmg * 3, 0);
  });
  it('쓰러지면 분신도, 쌓아 둔 메아리도, 울릴 타격도 사라진다', () => {
    const { a, h, u, s, foe } = duo('rien'), t = troop(a, s.x + 120, s.y); resound(a, h, t, 3); cast(a, h, 3, u.pos); run(a, 1); shoot(a, u, t); run(a, 0.2); kill(a, foe, u); const hp = t.hp; run(a, 3); expect(t.hp).toBe(hp); expect(echoOf(a, t)).toBe(0); expect(h.orbit.peals.length).toBe(0);
  });
});

describe('공통', () => {
  it('새 스킬마다 소리가 있다', () => { for (const k of NEW) for (const s of HEROES[k].skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy(); });
  it('연습 판을 되돌리거나 판이 끝나면 모두 사라진다', () => {
    const { a, h, v, u } = duo('rien', 'halvar', { practice: true } as never); resound(a, h, v, 3); cast(a, h, 2, u.pos); h.cds[3] = 0; cast(a, h, 3, u.pos); run(a, 1); toDummies(a); run(a, 0.1); expect(echoOf(a, v)).toBe(0); expect(h.orbit.twin).toBe(null); expect(a.orbits.every((p) => p.gone || a.b.time >= p.until)).toBe(true);
    const o = duo('aster'); cast(o.a, o.h, 3, o.v.pos); run(o.a, 2); o.a.winner = 'player'; const hp = o.v.hp; for (let i = 0; i < 60; i++) stepArena(o.a); expect(o.v.hp).toBeGreaterThanOrEqual(hp); expect(o.a.orbits.every((p) => p.gone)).toBe(true);
  });
  it('골드와 경험치는 적을 쓰러뜨린 몫뿐이다', () => { const { a, h, u, s } = duo('rien'); const g = h.gold, x = h.xp; cast(a, h, 2, u.pos); run(a, 9); expect(h.xp - x).toBeLessThan(1); expect(h.gold - g).toBeLessThan(40); expect(s.x).toBeGreaterThan(0); });
  it('세 전장과 모든 규칙에서 컴퓨터끼리 스킬을 모두 쓰고 자리도 바꾼다', () => {
    const M = [...MAP_IDS], jobs = [...M.map((m) => [m, 'std'] as const), ...RULE_KEYS.filter((r) => r !== 'std').map((r) => ['horizon', r] as const)], all = NEW.flatMap((k) => HEROES[k].skills.map((s) => s.id)); let swaps = 0; expect(CAMPS.length).toBeGreaterThan(0);
    jobs.forEach(([map, rule], i) => {
      const used = new Set<string>(), a = createArena({ hero: 'aster', seed: 40 + i, auto: true, map, rule, teams: { player: ['aster', 'rien', 'halvar'], enemy: ['rien', 'aster', 'bran'] } as never }), seen = new Set<number>();
      while (!a.winner && a.b.time < 420) { stepArena(a); for (const h of a.heroes) { const c = bodyOf(a, h)?.cast; if (c && a.b.time - c.at < 0.05) { const s = h.def.skills.find((q, k) => (k === 3 ? 'ult' : q.icon) === c.id); if (s) used.add(s.id); } } for (const p of a.orbits) if (p.kind === 'swap' && !seen.has(p.id)) { seen.add(p.id); swaps++; } }
      expect(a.b.units.every((u) => Number.isFinite(u.pos.x) && Number.isFinite(u.hp))).toBe(true); for (const s of all) expect(used.has(s), `${map} ${rule} ${s}`).toBe(true);
    });
    expect(swaps).toBeGreaterThan(0);
  }, 400000);
});
