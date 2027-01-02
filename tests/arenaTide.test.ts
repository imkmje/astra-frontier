import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SKILL_SOUND } from '../src/arena/audio';
import { CLASS_RULE } from '../src/arena/classes';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import { CITADEL_AT, GLACIER_AT, SANCTUM_AT, THAW_AT } from '../src/arena/hero/linnea';
import { DROP_AT, FIELD_AT, FLIP_AT, GATHER_AT, HEAVE_AT, PULL_AT } from '../src/arena/hero/magna';
import { JET_FROM, JET_TO, SPRING_AT, TORRENT_AT, WAVE_FROM, WAVE_TO } from '../src/arena/hero/maren';
import { clearPath, openSpot } from '../src/arena/links';
import { MAP_H, MAP_IDS, enterMap } from '../src/arena/map';
import { toDummies } from '../src/arena/practice';
import { addUnit, bodyOf, cast, dist, hurt, kindOf, slow, strike, stun, stunned, type ArenaState, type HeroSt } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { BEAT, BREATH, FIELD, JAIL, JET, LEDGER, LUMP, POLE, RAMPART, SANCTUM, SPRING, THAW, TIDES, TUG, WAVE, WHIRL, clearTide } from '../src/arena/tide';
import { TideFx, tideWord } from '../src/arena/tidefx';

/** 린네아·마렌·마그나 (0.34.0) */
const NEW = ['linnea', 'maren', 'magna'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: (typeof NEW)[number], foe = 'halvar', extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } as never, ...extra }); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) grown(a, o); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.stats.attackRange = 1; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.stats.attackRange = 1;
  const mates = [at(1, s.x - 900, s.y), at(2, s.x - 900, s.y + 150)], v = at(3, s.x + 70, s.y), far = [at(4, s.x + 900, s.y), at(5, s.x + 900, s.y + 150)];
  const big = (t: typeof v) => { let hp = 9e5; t.stats.maxHp = hp; Object.defineProperty(t, 'hp', { get: () => hp, set: (x: number) => { if (x > 5e5) hp = Math.min(hp, x); }, configurable: true }); };
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); for (const o of a.heroes) o.movedAt = a.b.time; return { a, h, u, s, v, mates, far, foe: a.heroes[3], big };
};
const from = (h: HeroSt, basic = false) => ({ hero: h.id, uid: h.uid, basic });
const mob = (a: ArenaState, kind: 'melee' | 'beast', x: number, y: number, side: 'player' | 'enemy' = 'enemy', hp = 3000) => { const t = addUnit(a, 'ug_shield', side, side === 'enemy' ? 'enemyAI' : 'allyAI', { x, y }, { kind, hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 }, { hp, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; return t; };
const hits = (a: ArenaState, t: { hp: number }, sec: number) => { const l: number[] = [], end = a.b.time + sec; let was = t.hp; while (a.b.time < end) { stepArena(a); if (t.hp < was - 0.5) l.push(a.b.time); was = t.hp; } return l; };
const shoot = (a: ArenaState, u: Parameters<typeof strike>[1], t: Parameters<typeof strike>[2]) => { u.cooldown = 0; u.stats.attackRange = 900; const ok = strike(a, u, t); u.stats.attackRange = 1; return ok; };
const near = (a: number, b: number, by = 0.05) => expect(Math.abs(a - b), `${a} ~ ${b}`).toBeLessThan(by);

describe('몸짓과 규칙의 때', () => {
  it('모형이 정한 때와 같다', () => {
    expect([THAW.late, JAIL.late, SANCTUM.late]).toEqual([THAW_AT, GLACIER_AT, SANCTUM_AT]); expect(RAMPART.late).toBeGreaterThanOrEqual(CITADEL_AT);
    expect([JET.late, WAVE.late, SPRING.late, WHIRL.late]).toEqual([JET_FROM, WAVE_FROM, SPRING_AT, TORRENT_AT]); near(JET.late + JET.sec, JET_TO, 0.001); near(WAVE.late + WAVE.sec, WAVE_TO, 0.001);
    expect([FIELD.late, TUG.late, TUG.hit, POLE.late]).toEqual([FIELD_AT, PULL_AT, HEAVE_AT, GATHER_AT]); expect(LUMP.at).toEqual(DROP_AT); near(POLE.late + POLE.hold, FLIP_AT, 0.001);
  });
  it('글에 적힌 수가 규칙과 같다', () => {
    const d = (k: (typeof NEW)[number], i: number) => HEROES[k].skills[i].desc, pc = (x: number) => `${Math.round(x * 1000) / 10}%`, has = (s: string, ...l: string[]) => l.forEach((x) => expect(s).toContain(x));
    has(HEROES.linnea.blurb, `반경 ${BREATH.r}`, pc(BREATH.heal), pc(BREATH.taken)); has(d('linnea', 0), pc(THAW.heal)); has(d('linnea', 1), `${JAIL.sec}초`, `${JAIL.slowFor}초 동안 ${pc(JAIL.slow)}`); has(d('linnea', 2), `${SANCTUM.sec}초`, pc(SANCTUM.taken), pc(SANCTUM.heal), pc(SANCTUM.slow), `${SANCTUM.freeze}초 동안 얼어`); has(d('linnea', 3), `${RAMPART.sec}초`, pc(RAMPART.heal));
    has(HEROES.maren.blurb, `${BEAT.sec}초`, pc(BEAT.speed), pc(BEAT.dmg), `${BEAT.push}만큼`); has(d('maren', 0), `${JET.sec}초`); has(d('maren', 1), `${HEROES.maren.skills[1].range}만큼`); has(d('maren', 2), `${SPRING.sec}초`, pc(SPRING.speed), `${SPRING.every}초마다`); has(d('maren', 3), `${WHIRL.sec}초`, pc(WHIRL.slow), `반경 ${WHIRL.core}`);
    has(HEROES.magna.blurb, `반경 ${LEDGER.r}`, pc(LEDGER.taken)); has(d('magna', 0), `${FIELD.sec}초`, pc(FIELD.slow), `${FIELD.every}초마다`, `${FIELD.hold}초`); has(d('magna', 1), pc(LUMP.more)); has(d('magna', 2), `${TUG.stun}초`); has(d('magna', 3), `${POLE.hold}초`);
  });
});

describe('린네아', () => {
  it('서리 숨결: 가까운 우리 영웅이 되찾고 6% 덜 다친다', () => {
    const { a, h, u, mates, s, foe } = duo('linnea'); const [m, o] = mates; void h; void u; for (const t of [m, o]) t.hp = t.stats.maxHp * 0.5; const far = hurt(a, m, 50, from(foe)); m.pos = { x: s.x - 150, y: s.y }; expect(hurt(a, m, 50, from(foe)) / far).toBeCloseTo(1 - BREATH.taken, 4);
    const gain = () => { m.hp = m.stats.maxHp * 0.5; const y = m.hp; for (const o of a.heroes) o.movedAt = a.b.time; run(a, 1); return (m.hp - y) / m.stats.maxHp; }; run(a, 9); const by = gain(); m.pos = { x: s.x - 900, y: s.y }; expect(by - gain()).toBeCloseTo(BREATH.heal + CLASS_RULE.support.heal, 4);
  });
  it('해빙의 숨결: 고치고 느려짐을 풀며, 묶임은 풀지 않는다', () => {
    const { a, h, u, v, mates, s, big } = duo('linnea'), m = mates[0]; big(v); m.pos = { x: s.x + 40, y: s.y }; m.hp = m.stats.maxHp * 0.4; slow(a, m, 0.4, 5); stun(a, m, 2); const full = m.stats.maxHp; void u; cast(a, h, 0, m.pos); run(a, THAW.late - 0.06); expect(v.hp).toBe(9e5); const hp = m.hp; run(a, 0.12); near((m.hp - hp) / full, THAW.heal, 0.01 + THAW.heal * 0.2); expect(a.b.time < m.slowUntil && m.slowFactor > 0 && m.slowFactor < 1).toBe(false); expect(stunned(a, m)).toBe(true); expect(v.hp).toBeLessThan(9e5); const e = v.hp; run(a, 1); expect(v.hp).toBe(e);
  });
  it('빙하 감옥: 1초 얼고, 풀린 뒤 2초 동안 느리다', () => {
    const { a, h, v, big } = duo('linnea'); big(v); cast(a, h, 1, v.pos); const t0 = a.b.time, l = hits(a, v, JAIL.late + 0.2); expect(l.length).toBe(1); near(l[0] - t0, JAIL.late); expect(stunned(a, v)).toBe(true); run(a, 1.0); expect(stunned(a, v)).toBe(false); expect(a.b.time < v.slowUntil).toBe(true); near(v.slowFactor, JAIL.slow, 0.36); run(a, 2.1); expect(a.b.time < v.slowUntil).toBe(false);
  });
  it('얼음 성소: 안의 우리 편은 덜 다치고, 닫힐 때 안에 남은 적만 언다', () => {
    const { a, h, u, v, s, foe, far, big } = duo('linnea'); big(v); const base = hurt(a, u, 50, from(foe)); cast(a, h, 2, u.pos); run(a, SANCTUM.late + 0.1); expect(tideWord(a, u)).toBe('성소 안'); expect(hurt(a, u, 50, from(foe)) / base).toBeCloseTo(1 - SANCTUM.taken, 4); expect(a.b.time < v.slowUntil).toBe(true);
    far[0].pos = { x: s.x + 60, y: s.y + 60 }; run(a, 4); expect(stunned(a, v)).toBe(false); far[0].pos = { x: s.x + 600, y: s.y }; run(a, 2); expect(stunned(a, v)).toBe(true); expect(stunned(a, far[0])).toBe(false); expect(v.hp).toBe(9e5); run(a, 1.1); expect(stunned(a, v)).toBe(false);
  });
  it('얼음 성채: 적을 다치게 하며 내보내고, 걸어서도 달려들어도 들이지 않는다', () => {
    const { a, h, u, v, s, foe, mates, big } = duo('linnea'); big(v); const R = HEROES.linnea.skills[3].size; mates[0].pos = { x: s.x - 60, y: s.y }; mates[0].hp = mates[0].stats.maxHp * 0.3; const hp = mates[0].hp; cast(a, h, 3, u.pos); run(a, RAMPART.late - 0.05); expect(v.hp).toBe(9e5); run(a, 0.1); expect(v.hp).toBeLessThan(9e5); expect(dist(v.pos, u.pos)).toBeGreaterThan(R); expect(clearPath(v.pos)).toBe(true); expect(mates[0].hp - hp).toBeGreaterThan(mates[0].stats.maxHp * RAMPART.heal * 0.95);
    foe.move = { x: u.pos.x > v.pos.x ? 1 : -1, y: 0 }; for (let i = 0; i < 60; i++) { stepArena(a); expect(dist(v.pos, u.pos)).toBeGreaterThan(R); } foe.move = { x: 0, y: 0 }; v.pos = { x: s.x + 30, y: s.y }; run(a, 0.1); expect(dist(v.pos, u.pos)).toBeGreaterThan(R); expect(clearPath(v.pos)).toBe(true);
    const m = a.heroes[1]; m.move = { x: -1, y: 0 }; run(a, 1.6); expect(dist(mates[0].pos, s)).toBeGreaterThan(R - 60); run(a, 3); foe.move = { x: v.pos.x > s.x ? -1 : 1, y: 0 }; run(a, 2.5); expect(dist(v.pos, s)).toBeLessThan(R); // 끝나면 다시 들어온다
  });
  it('얼음 성채: 밖에서 쏜 영웅의 평타만 막고 포탑과 스킬은 막지 않는다', () => {
    const { a, h, u, v, s, foe } = duo('linnea', 'borea'); v.pos = { x: s.x + 420, y: s.y }; const fire = () => { u.hp = u.stats.maxHp; h.movedAt = a.b.time; let lost = false; const was = u.hp; shoot(a, v, u); for (let i = 0; i < 30; i++) { stepArena(a); lost ||= u.hp < was - 1; } return lost; }; expect(fire()).toBe(true); cast(a, h, 3, u.pos); run(a, 1); expect(fire()).toBe(false); expect(a.tides[0].hits.length).toBeGreaterThan(0); expect(hurt(a, u, 50, from(foe))).toBeGreaterThan(0);
    const T = a.b.units.find((q) => kindOf(a, q) === 'tower' && q.side === 'enemy')!, at = { ...T.pos }; T.pos = { x: s.x + 270, y: s.y }; u.hp = u.stats.maxHp; T.cooldown = 0; if (strike(a, T, u)) { run(a, 0.8); expect(u.hp).toBeLessThan(u.stats.maxHp - 1); } T.pos = at; run(a, 5); expect(fire()).toBe(true);
  });
  it('성채를 어디에 세워도 아무도 끼이지 않는다', () => { for (const map of MAP_IDS) { const { a, h, u, v, foe, big } = duo('linnea', 'halvar', { map }); big(v); for (let i = 0; i < 18; i++) { u.pos = openSpot({ x: 300 + i * 190, y: MAP_H * (0.15 + 0.7 * ((i * 7) % 10) / 10) }, u.pos); v.pos = openSpot({ x: u.pos.x + 40, y: u.pos.y + 25 }, u.pos); h.cds[3] = 0; a.tides = []; cast(a, h, 3, u.pos); run(a, 1.1); expect(clearPath(v.pos), `${map} ${i}`).toBe(true); const w = Math.atan2(v.pos.y - u.pos.y, v.pos.x - u.pos.x); let moved = 0; for (let k = 0; k < 8; k++) { const at = { ...v.pos }; foe.move = { x: Math.cos(w + k * 0.785), y: Math.sin(w + k * 0.785) }; run(a, 0.25); moved = Math.max(moved, dist(at, v.pos)); } foe.move = { x: 0, y: 0 }; expect(moved, `${map} ${i}`).toBeGreaterThan(8); } } }, 60000);
});

describe('마렌', () => {
  it('물장구 박자: 스킬 뒤 다음 평타 한 번이 35% 더 아프고 민다', () => {
    const { a, h, u, v, s, big } = duo('maren'); big(v); v.pos = { x: s.x + 120, y: s.y }; const one = () => { const hp = v.hp; h.movedAt = a.b.time; shoot(a, u, v); run(a, 0.6); return hp - v.hp; }, base = one(); cast(a, h, 2, { x: s.x - 250, y: s.y }); expect(tideWord(a, u)).toBe('물살'); expect(h.boosts.some((b) => b.id === 'beat')).toBe(true); run(a, 0.3); const x = v.pos.x, more = one(); expect(more / base).toBeCloseTo(1 + BEAT.dmg, 1); near(v.pos.x - x, BEAT.push, 12); expect(tideWord(a, u)).toBe(''); expect(one() / base).toBeCloseTo(1, 1);
  });
  it('물대포: 0.2초마다 다섯 번, 뒤로 조금씩 민다', () => {
    const { a, h, u, v, s, big } = duo('maren'); big(v); const x = v.pos.x; cast(a, h, 0, v.pos); const t0 = a.b.time, l = hits(a, v, 1.6).map((t) => t - t0); expect(l.length).toBe(HEROES.maren.skills[0].hits); near(l[0], JET.late); near(l[4], JET.late + 0.8, 0.06); near(v.pos.x - x, JET.push * JET.sec, 14); expect(dist(u.pos, s)).toBeLessThan(2);
  });
  it('물대포는 묶이면 끊긴다', () => { const { a, h, u, v, big } = duo('maren'); big(v); cast(a, h, 0, v.pos); run(a, 0.5); stun(a, u, 0.3); const n = hits(a, v, 1.5).length; expect(n).toBeLessThanOrEqual(1); expect(h.holdUntil).toBeLessThanOrEqual(a.b.time); });
  it('큰 물결: 260 나아가며 적을 태워 가고, 바위에서는 멎는다', () => {
    const { a, h, u, v, s, big } = duo('maren'); big(v); cast(a, h, 1, v.pos); const l = hits(a, v, 0.9); expect(l.length).toBe(1); near(dist(u.pos, s), 260, 20); expect(v.pos.x - s.x).toBeGreaterThan(200); expect(dist(u.pos, v.pos)).toBeLessThan(90); run(a, 0.2); expect(stunned(a, v)).toBe(false);
    for (const map of MAP_IDS) { const d = duo('maren', 'halvar', { map }); d.big(d.v); for (let i = 0; i < 24; i++) { d.u.pos = openSpot({ x: 300 + i * 140, y: MAP_H * (0.2 + 0.6 * ((i * 7) % 10) / 10) }, d.u.pos); const w = i * 1.3; d.v.pos = openSpot({ x: d.u.pos.x + Math.cos(w) * 30, y: d.u.pos.y + Math.sin(w) * 30 }, d.u.pos); d.h.cds[1] = 0; cast(d.a, d.h, 1, { x: d.u.pos.x + Math.cos(w) * 200, y: d.u.pos.y + Math.sin(w) * 200 }); run(d.a, 0.8); for (const t of [d.u, d.v]) expect(dist(openSpot(t.pos, t.pos), t.pos), `${map} ${i}`).toBeLessThan(25); } }
  });
  it('물보라 샘: 2초마다 세 번 솟아 밀치고, 우리 편은 빨라진다', () => {
    const { a, h, u, v, big, s } = duo('maren'); big(v); cast(a, h, 2, { x: s.x + 40, y: s.y }); const t0 = a.b.time, l: number[] = []; let hp = v.hp; for (let i = 0; i < 210; i++) { const x = { ...v.pos }; stepArena(a); if (v.hp < hp) { l.push(a.b.time - t0); hp = v.hp; for (let k = 0; k < 9; k++) stepArena(a); expect(dist(x, v.pos)).toBeGreaterThan(30); v.pos = { x: s.x + 70, y: s.y }; } } expect(l.length).toBe(3); l.forEach((t, i) => near(t, SPRING.late + i * SPRING.every, 0.06)); void u;
    const d = duo('maren'); cast(d.a, d.h, 2, d.u.pos); run(d.a, 4.2); expect(d.h.boosts.some((b) => b.id === 'spring')).toBe(true); expect(d.h.boosts.some((b) => b.id === 'beat')).toBe(false); run(d.a, 3); expect(d.h.boosts.some((b) => b.id === 'spring')).toBe(false);
  });
  it('격류: 끌어당기며 여덟 번, 마지막 물기둥이 크게 다치게 하고 튕긴다', () => {
    const { a, h, v, big, s } = duo('maren'); big(v); v.pos = { x: s.x + 170, y: s.y }; const c = { x: s.x + 20, y: s.y }; cast(a, h, 3, c); const t0 = a.b.time, l: Array<[number, number]> = []; let hp = v.hp; run(a, WHIRL.late + 1.5); const d1 = dist(v.pos, c); expect(d1).toBeLessThan(60); expect(a.b.time < v.slowUntil).toBe(true); hp = v.hp; expect(9e5 - hp).toBeGreaterThan(0); while (a.b.time < t0 + 5.2) { stepArena(a); if (v.hp < hp - 0.5) { l.push([a.b.time - t0, hp - v.hp]); hp = v.hp; } } const last = l[l.length - 1]; near(last[0], WHIRL.late + WHIRL.sec); expect(last[1]).toBeGreaterThan(l[0][1] * 3); expect(dist(v.pos, c)).toBeGreaterThan(90); expect(l.length).toBe(5);
  });
});

describe('마그나', () => {
  it('고물상 장부: 병사와 괴수는 하나, 영웅은 셋, 여섯까지. 하나마다 2% 덜 다치고 쓰러지면 잃는다', () => {
    const { a, h, u, v, s, foe, mates } = duo('magna'), base = hurt(a, u, 50, from(foe)), root = new THREE.Object3D(), fx = new TideFx({ world: new THREE.Scene(), unit: 0.1, heightAt: () => 0 } as never), kill = (t: Parameters<typeof hurt>[1], by = h) => { for (let i = 0; i < 3 && t.hp > 0; i++) hurt(a, t, 1e6, from(by)); stepArena(a); }; void mates;
    kill(mob(a, 'melee', s.x + 100, s.y)); expect(h.tide.scrap).toBe(1); kill(mob(a, 'melee', s.x + 500, s.y)); expect(h.tide.scrap).toBe(1); kill(mob(a, 'melee', s.x + 60, s.y, 'player'), foe); expect(h.tide.scrap).toBe(1); kill(mob(a, 'melee', s.x + 100, s.y), a.heroes[1]); expect(h.tide.scrap).toBe(2); kill(v); expect(h.tide.scrap).toBe(5); expect(hurt(a, u, 50, from(foe)) / base).toBeCloseTo(1 - 5 * LEDGER.taken, 4);
    kill(mob(a, 'melee', s.x + 100, s.y)); kill(mob(a, 'melee', s.x + 100, s.y)); expect(h.tide.scrap).toBe(LEDGER.max); expect(tideWord(a, u)).toBe('쇳조각 6'); fx.seat(a, u, root); expect(root.userData.scrap).toBe(6); kill(u, foe); expect(h.tide.scrap).toBe(0);
  });
  it('자기장 덫: 여덟 번 다치고, 처음에만 0.6초 묶인다', () => {
    const { a, h, v, big } = duo('magna'); big(v); cast(a, h, 0, v.pos); const t0 = a.b.time; run(a, FIELD.late + 0.1); expect(stunned(a, v)).toBe(true); run(a, FIELD.hold); expect(stunned(a, v)).toBe(false); expect(a.b.time < v.slowUntil).toBe(true); const d = duo('magna'); d.big(d.v); cast(d.a, d.h, 0, d.v.pos); expect(hits(d.a, d.v, 5.5).length).toBe(HEROES.magna.skills[0].hits); void t0;
  });
  it('고철 낙하: 네 덩이가 차례로, 자기장 안에서는 30% 더', () => {
    const one = (field: boolean) => { const { a, h, v, big } = duo('magna'); big(v); if (field) { a.b.time += 0; h.cds[0] = 0; cast(a, h, 0, v.pos); run(a, 1.2); } const p = { ...v.pos }; cast(a, h, 1, p); const t0 = a.b.time, l: Array<[number, number]> = []; let hp = v.hp; while (a.b.time < t0 + 1.5) { v.pos = { ...p }; stepArena(a); if (v.hp < hp - 0.5) { l.push([a.b.time - t0, hp - v.hp]); hp = v.hp; } } return l; };
    const plain = one(false); expect(plain.length).toBe(4); plain.forEach((x, i) => near(x[0], LUMP.at[i])); const hot = one(true), top = Math.max(...hot.map((x) => x[1])); expect(top / plain[0][1]).toBeGreaterThan(1.28);
  });
  it('거대 자석: 앞의 적만 끌어와 기절시킨다. 괴수는 끌려오지 않는다', () => {
    const { a, h, u, v, s, far, big } = duo('magna'); big(v); v.pos = { x: s.x + 240, y: s.y }; far[0].pos = { x: s.x - 200, y: s.y }; const back = far[0].hp, b = mob(a, 'beast', s.x + 200, s.y + 30, 'enemy', 9000), at = { ...b.pos }; a.info.get(b.uid)!.camp = 0; stun(a, b, 9); cast(a, h, 2, v.pos); const t0 = a.b.time, l = hits(a, v, 1.05); expect(l.length).toBe(1); near(l[0] - t0, TUG.hit); expect(dist(v.pos, u.pos)).toBeLessThan(60); expect(stunned(a, v)).toBe(true); run(a, TUG.stun); expect(stunned(a, v)).toBe(false); expect(far[0].hp).toBeGreaterThanOrEqual(back); expect(far[0].pos.x).toBeLessThan(s.x - 190); expect(dist(b.pos, at)).toBeLessThan(6); expect(b.hp).toBeLessThan(9000);
  });
  it('역극성: 모아서 1.5초 묶고, 뒤집히며 튕긴다. 건물은 꿈쩍하지 않는다', () => {
    const { a, h, v, s, far, big } = duo('magna'); big(v); big(far[0]); v.pos = { x: s.x + 200, y: s.y }; far[0].pos = { x: s.x + 60, y: s.y + 120 }; const c = { x: s.x + 60, y: s.y }; cast(a, h, 3, c); const t0 = a.b.time; run(a, POLE.late + 0.6); expect(dist(v.pos, c)).toBeLessThan(75); expect(dist(far[0].pos, c)).toBeLessThan(75); expect(stunned(a, v)).toBe(true); expect(v.hp).toBe(9e5); const l = hits(a, v, 1.2); expect(l.length).toBe(1); near(l[0] - t0, POLE.late + POLE.hold); expect(dist(v.pos, c)).toBeGreaterThan(120); expect(stunned(a, v)).toBe(false); expect(clearPath(v.pos)).toBe(true);
    const d = duo('magna'), T = d.a.b.units.find((q) => kindOf(d.a, q) === 'tower' && q.side === 'enemy')!; d.u.pos = openSpot({ x: T.pos.x - 200, y: T.pos.y }, d.s); const at = { ...T.pos }; cast(d.a, d.h, 3, T.pos); run(d.a, 2.4); expect(T.pos).toEqual(at); expect(stunned(d.a, T)).toBe(false);
  });
});

describe('치우기와 겉모습', () => {
  const used = (me: (typeof NEW)[number]) => { const d = duo(me); for (let i = 0; i < 4; i++) { d.h.cds[i] = 0; cast(d.a, d.h, i, { x: d.s.x + 100, y: d.s.y }); run(d.a, 1.05); } return d; };
  it('쓰러지면 편 것이 모두 사라진다', () => { for (const k of NEW) { const { a, h, u, foe } = used(k); expect(a.tides.length, k).toBeGreaterThan(0); for (let i = 0; i < 4 && u.hp > 0; i++) hurt(a, u, 1e6, from(foe)); expect(u.hp, k).toBeLessThanOrEqual(0); expect(a.tides.some((p) => p.hero === h.id && !p.gone && a.b.time < p.until), k).toBe(false); expect(h.tide.surge || h.tide.scrap > 0).toBe(false); run(a, 2); expect(a.tides.length, k).toBe(0); } });
  it('연습장을 되돌리거나 판이 끝나도 사라진다', () => { for (const k of NEW) { const p = duo(k, 'halvar', { practice: true }); cast(p.a, p.h, 3, { x: p.s.x + 100, y: p.s.y }); run(p.a, 1); expect(p.a.tides.length).toBeGreaterThan(0); toDummies(p.a); expect(p.a.tides.every((q) => q.gone > 0 || q.side === 'enemy'), k).toBe(true); clearTide(p.a, p.h); const { a } = used(k); a.winner = 'player'; stepArena(a); expect(a.tides.every((q) => q.gone > 0 || a.b.time >= q.until), k).toBe(true); } });
  it('스킬마다 규칙과 소리, 글이 있다', () => { let n = 0; for (const k of NEW) for (const s of HEROES[k].skills) { n++; expect(TIDES.has(s.id), s.id).toBe(true); expect(SKILL_SOUND[s.id], s.id).toBeTruthy(); expect(s.desc).not.toMatch(/[—–]/); expect(HERO_KEYS.filter((o) => HEROES[o].skills.some((q) => q.id === s.id)), s.id).toEqual([k]); } expect(n).toBe(TIDES.size); });
  it('그림이 모든 스킬에서 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; for (const k of NEW) for (const side of [0, 1]) { const world = new THREE.Group(), fx = new TideFx({ world, unit: 0.1, heightAt: () => 0 } as never, side === 1), { a, h, u, foe } = duo(k); if (side) foe.def = h.def; const w = side ? foe : h, b = side ? bodyOf(a, foe)! : u; for (let i = 0; i < 4; i++) { w.cds[i] = 0; cast(a, w, i, { x: b.pos.x + 90, y: b.pos.y }); for (let j = 0; j < 70; j++) { stepArena(a); w.tide.flying = j === 20 ? [{ at: a.b.time, from: { ...b.pos } }] : w.tide.flying; if (j % 3 === 0) fx.update(a, real += 0.1); } } world.traverse((o) => { const p = (o as THREE.Mesh).position; if (![p.x, p.y, p.z].every(Number.isFinite)) throw new Error(`${k} ${o.name}`); const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error(`${k} 흐트러진 자리`); });
      for (let j = 0; j < 340; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } expect(a.tides.length).toBe(0); const left = world.children[0].children.filter((o) => !(o as THREE.InstancedMesh).isInstancedMesh); expect(left.length, `${k} ${side}`).toBe(0); fx.dispose(); expect(world.children.length).toBe(0); }
  }, 60000);
  // 한 판에 어느 스킬을 쓸 틈이 날지는 판의 흐름에 달렸으니, 세 판까지 모아서 본다
  it('컴퓨터가 세 영웅의 스킬을 두루 쓴다', () => { for (const map of MAP_IDS) { enterMap(map); const kinds = new Set<string>(); for (let seed = 5; seed < 8 && kinds.size < 13; seed++) { const a = createArena({ hero: 'linnea', seed, auto: true, map, teams: { player: ['linnea', 'maren', 'magna'], enemy: ['velo', 'orr', 'borea'] } } as never); while (a.b.time < 720 && kinds.size < 13 && !a.winner) { stepArena(a); for (const p of a.tides) kinds.add(p.kind); } } for (const k of ['thaw', 'jail', 'sanctum', 'rampart', 'jet', 'wave', 'spring', 'whirl', 'field', 'lumps', 'tug', 'pole', 'splash']) expect(kinds.has(k), `${map} ${k}`).toBe(true); } }, 120000);
});
