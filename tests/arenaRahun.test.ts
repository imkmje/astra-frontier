import { describe, expect, it } from 'vitest';
import { DASH, JAVELIN, PACE, STRIDE, THUNDER, clapOf, runOf, scattered, surgeWord } from '../src/arena/surge';
import { clearPath, root } from '../src/arena/links';
import { addUnit, bodyOf, canCast, cast, dist, hurt, isTroop, kindOf, stun, stunned, updateSwings, type ArenaState } from '../src/arena/rules';
import { createArena, grown } from './calmArena';
import { stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';
import { SKILL_SOUND } from '../src/arena/audio';
import { castBlock } from '../src/arena/castwhy';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import { commanderById } from '../src/data/registry';
import { WORDS } from '../src/arena/words';
import { STEPS } from '../src/arena/trek';
import type { Vec2 } from '../src/engine/types';

/** 라훈의 규칙: 달리는 기세와 스킬 넷 */
const near = (x: number, y: number, e = 0.02) => expect(Math.abs(x - y), `${x} ≈ ${y}`).toBeLessThan(Math.abs(y) * e + 0.5);
const open = (): Vec2 => { for (let y = 300; y < 2400; y += 20) for (let x = 500; x < 2800; x += 40) { let ok = true; for (let i = -60; i <= 900 && ok; i += 20) for (const j of [-180, -90, 0, 90, 180]) if (!clearPath({ x: x + i, y: y + j })) { ok = false; break; } if (ok) return { x, y }; } return { x: 1200, y: 700 }; };
function duel(foe = 'velo') {
  const a = createArena({ hero: 'rahun', seed: 7, map: 'glacia', teams: { player: ['rahun', 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } } as never) as ArenaState; a.nextWave = 1e9;
  for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; grown(a, o); } for (let i = 0; i < 10; i++) stepArena(a); a.b.units = a.b.units.filter((t) => !isTroop(kindOf(a, t)) && kindOf(a, t) !== 'beast' && kindOf(a, t) !== 'tower');
  const h = a.heroes[0], f = a.heroes[3], u = bodyOf(a, h)!, v = bodyOf(a, f)!, at = open(); u.pos = { ...at }; v.pos = { x: at.x + 100, y: at.y };
  for (const o of a.heroes) { const b = bodyOf(a, o)!; b.stats.maxHp = b.hp = 1e6; b.cooldown = 1e9; if (o !== h && o !== f) b.pos = { x: o.side === 'player' ? 120 : 3780, y: at.y + o.id * 20 }; }
  const put = (x: number, y: number) => addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x: at.x + x, y: at.y + y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 } as never, { hp: 1e6, atk: 0, cd: 9, range: 10, speed: 0, body: 8 });
  const run = (s: number) => { for (let i = 0; i < Math.round(s * 30); i++) { stepArena(a); u.cooldown = v.cooldown = 1e9; } }; run(0.07);
  /** 쌓이는 만큼만 오른쪽으로 걷는다 */
  const go = (x: number, y: number, s: number) => { h.move = { x, y }; run(s); h.move = { x: 0, y: 0 }; };
  return { a, h, f, u, v, run, go, put, at };
}
const hits = (run: (s: number) => void, v: { hp: number }, s: number) => { const l: number[] = []; for (let i = 0; i < s * 30; i++) { const was = v.hp; run(1 / 30); if (was - v.hp > 5) l.push(was - v.hp); } return l; };
const full = (d: ReturnType<typeof duel>) => { d.v.pos = { x: 3700, y: d.at.y + 90 }; while (d.h.surge.n < PACE.most) { d.go(1, 0, 0.5); d.go(-1, 0, 0.5); } };

describe('라훈: 달리는 기세', () => {
  it('걸은 만큼 쌓여 공격력이 오르고, 정한 데서 멎는다. 비아토르의 걸음보다 빨리 쌓이고 빨리 식는다', () => {
    const d = duel(), atk = d.u.stats.attackDamage; d.v.pos.x += 3000; let way = 0, p = { ...d.u.pos }; d.h.move = { x: 1, y: 0 }; while (d.h.surge.n < 3) { d.run(1 / 30); way += dist(p, d.u.pos); p = { ...d.u.pos }; } near(way, PACE.per * 3, 0.05); near(d.u.stats.attackDamage / atk * 1000, (1 + PACE.atk * 3) * 1000, 0.01);
    d.h.move = { x: 0, y: 0 }; full(d); expect(d.h.surge.n).toBe(PACE.most); expect(d.h.surge.ready).toBe(true); expect(surgeWord(d.a, d.u)).toBe('기세 가득'); expect(PACE.per).toBeLessThan(STEPS.per); expect(PACE.keep).toBeLessThan(STEPS.keep); expect(PACE.drop).toBeLessThan(STEPS.drop); for (const w of ['기세 가득', '질주']) expect(WORDS.some((l) => l[0] === w), w).toBe(true);
  });
  it('멈춰 서면 버티다가 하나씩 식고, 묶이면 바로 식는다. 밀려난 거리는 걸음이 아니다', () => {
    const d = duel(); full(d); d.run(PACE.keep - 0.2); expect(d.h.surge.n).toBe(PACE.most); d.run(0.3); expect(d.h.surge.n).toBe(PACE.most - 1); d.run(PACE.drop * 2); expect(d.h.surge.n).toBe(PACE.most - 3); expect(d.h.surge.ready).toBe(false);
    for (const tie of [stun, root]) { const e = duel(); full(e); tie(e.a, e.u, 1); e.run(0.1); expect(e.h.surge.n).toBe(PACE.most - 1); }
    const e = duel(); for (let i = 0; i < 20; i++) { e.u.pos.x += 20; e.run(1 / 30); } expect(e.h.surge.n).toBe(0);
  });
  it('가득 차면 다음 평타에서 번개가 곁의 다른 적 하나에게 튀고, 90을 더 걸어야 다시 튄다', () => {
    const d = duel(), m = d.put(0, 0), far = d.put(0, 0); full(d); d.v.pos = { x: d.u.pos.x + 60, y: d.u.pos.y }; m.pos = { x: d.u.pos.x + 60, y: d.u.pos.y + 165 }; far.pos = { x: d.u.pos.x + 60, y: d.u.pos.y - 185 }; d.u.facing = 0;
    const poke = () => { const was = [m.hp, far.hp]; d.a.swings.push({ at: 0, uid: d.u.uid, target: d.v.uid, dmg: 50 } as never); updateSwings(d.a); return [was[0] - m.hp, was[1] - far.hp]; };
    const [near1, none] = poke(); const was = m.hp; hurt(d.a, m, PACE.share * d.u.stats.attackDamage, { hero: d.h.id, uid: d.u.uid, extra: true }); near(near1, was - m.hp, 0.02); expect(none).toBe(0); expect(poke()[0]).toBe(0); d.h.surge.walked = PACE.per - 1; d.go(-1, 0, 0.1); expect(d.h.surge.ready).toBe(true);
  });
  it('쓰러지면 모두 사라진다', () => { const d = duel(); full(d); cast(d.a, d.h, 2, d.u.pos); d.run(0.1); hurt(d.a, d.u, 1e8, { hero: d.f.id, uid: d.v.uid }); d.run(0.04); expect(d.h.surge.n).toBe(0); expect(runOf(d.a, d.h)).toBeNull(); expect(d.a.surges.some((p) => p.kind === 'clap')).toBe(false); });
});
describe('라훈: 스킬', () => {
  it('투창: 길 위의 적을 모두 꿰뚫어 느리게 하고, 영웅을 맞히면 기세가 가득 찬다', () => {
    const d = duel(), m = d.put(200, 10), off = d.put(200, 90); cast(d.a, d.h, 0, d.v.pos); const got = hits(d.run, d.v, 0.6); expect(got.length).toBe(1); expect(got[0]).toBeGreaterThan(50); expect(m.hp).toBeLessThan(1e6 - 50); expect(off.hp).toBe(1e6); expect(m.slowFactor).toBeCloseTo(1 - JAVELIN.slow, 5); expect(d.h.surge.n).toBe(PACE.most); expect(d.h.surge.ready).toBe(true);
    const e = duel(), k = e.put(100, 0); e.v.pos.y += 170; cast(e.a, e.h, 0, k.pos); e.run(0.6); expect(k.hp).toBeLessThan(1e6); expect(e.h.surge.n).toBe(0);
  });
  it('번개 걸음: 길 위의 적에게 피해를 주고, 남은 번개가 거듭 피해를 주며 느리게 한다. 벽 속에 서지 않고, 발이 묶이면 못 쓴다', () => {
    const d = duel(), to = { x: d.at.x + 330, y: d.at.y }; cast(d.a, d.h, 1, to); near(d.u.pos.x - d.at.x, 330, 0.03); const first = 1e6 - d.v.hp; expect(first).toBeGreaterThan(40); const l = hits(d.run, d.v, STRIDE.sec + 1); expect(l.length).toBe(STRIDE.sec / STRIDE.every); near(l[0], first * STRIDE.share, 0.03); expect(d.v.slowFactor).toBeCloseTo(1 - STRIDE.slow, 5);
    const e = duel(); root(e.a, e.u, 1); e.run(0.05); expect(cast(e.a, e.h, 1, to)).toBe(false); expect(castBlock(e.a, e.h, 1)).not.toBe(''); expect(e.h.cds[1]).toBe(0);
    for (let n = 0; n < 40; n++) { const w = duel(), p = { x: 400 + (n * 311) % 3000, y: 300 + (n * 197) % 1500 }; if (!clearPath(p)) continue; w.u.pos = { ...p }; cast(w.a, w.h, 1, { x: p.x + Math.cos(n) * 330, y: p.y + Math.sin(n) * 330 }); expect(clearPath(w.u.pos), `${n}`).toBe(true); }
  }, 60000);
  it('질주: 사람이 모는 대로 빠르게 달리고, 스칠 때마다 번개가 는다. 같은 적은 잠깐 뒤에야 다시 셈한다', () => {
    const walk = () => { const d = duel(); d.v.pos.y += 170; d.go(1, 0, 1); return d.u.pos.x - d.at.x; }, d = duel(), m = [d.put(170, 30), d.put(240, -30)]; cast(d.a, d.h, 2, d.u.pos); d.run(0.2); expect(d.u.pos.x).toBeCloseTo(d.at.x, 1); // 저절로 달리지 않는다
    d.go(1, 0, 1); near(d.u.pos.x - d.at.x, walk() * (1 + DASH.speed), 0.05); const r = runOf(d.a, d.h)!; expect(r.n).toBe(3); expect(m.every((t) => t.hp < 1e6)).toBe(true); expect(surgeWord(d.a, d.u)).toBe('질주 3');
    const e = duel(); e.v.pos = { x: e.at.x + 20, y: e.at.y }; cast(e.a, e.h, 2, e.u.pos); e.run(DASH.again - 0.1); expect(runOf(e.a, e.h)!.n).toBe(1); e.run(0.2); expect(runOf(e.a, e.h)!.n).toBe(2);
  });
  it('질주: 다시 누르거나 시간이 다 되면 벼락이 친다. 번개가 많을수록 세고, 대기 시간은 쓴 때부터 센다', () => {
    const clap = (n: number, by: 'press' | 'time') => { const d = duel(); d.v.pos = { x: d.at.x + 110, y: d.at.y }; cast(d.a, d.h, 2, d.u.pos); d.run(0.4); runOf(d.a, d.h)!.n = n; let was = d.v.hp, got = 0; if (by === 'press') { expect(canCast(d.a, d.h, 2)).toBe(true); expect(cast(d.a, d.h, 2, d.u.pos)).toBe(true); got = was - d.v.hp; } else got = Math.max(...hits(d.run, d.v, DASH.sec)); expect(runOf(d.a, d.h)).toBeNull(); expect(d.h.cds[2]).toBeGreaterThan(HEROES.rahun.skills[2].cd * 0.5); if (by === 'press') expect(stunned(d.a, d.v)).toBe(true); d.run(0.1); near(d.u.stats.moveSpeed, d.h.def.speed + d.h.gear.speed, 0.01); return got; };
    const [c0, c4, c8] = [clap(0, 'press'), clap(4, 'press'), clap(8, 'press')]; near(c4 / c0 * 100, clapOf(4) / clapOf(0) * 100, 0.02); near(c8 / c0 * 100, clapOf(8) / clapOf(0) * 100, 0.02); near(clap(4, 'time'), c4, 0.03); expect(clapOf(99)).toBe(clapOf(DASH.most));
  });
  it('질주하는 동안 평타와 다른 스킬을 쓸 수 있고, 몸에 막히지 않는다', () => {
    const d = duel(); d.v.pos = { x: d.at.x + 120, y: d.at.y }; cast(d.a, d.h, 2, d.u.pos); d.run(0.1); expect(canCast(d.a, d.h, 0)).toBe(true); expect(cast(d.a, d.h, 0, d.v.pos)).toBe(true); d.run(0.3); expect(runOf(d.a, d.h)).toBeTruthy(); const was = { ...d.v.pos }; d.go(1, 0, 1); expect(d.u.pos.x).toBeGreaterThan(d.at.x + 170); expect(dist(d.v.pos, was)).toBeLessThan(1);
  });
  it('벼락이 되어: 열두 번 오가는 동안 맞지 않고, 한 적이 묶이는 시간은 1초까지이며, 네 번째부터 절반이다. 고른 자리에 내려앉는다', () => {
    const d = duel(), to = { x: d.at.x + 300, y: d.at.y }; d.v.pos = { x: to.x + 60, y: to.y }; cast(d.a, d.h, 3, to); expect(dist(d.u.pos, to)).toBeLessThan(5); expect(canCast(d.a, d.h, 0)).toBe(false); hurt(d.a, d.u, 500, { hero: 3, uid: d.v.uid }); expect(d.u.hp).toBe(1e6);
    let held = 0, l: number[] = []; for (let i = 0; i < 30 * 3; i++) { const was = d.v.hp; d.run(1 / 30); if (was - d.v.hp > 5) l.push(was - d.v.hp); if (stunned(d.a, d.v)) held += 1 / 30; }
    expect(l.length).toBe(THUNDER.n + 1); near(l[3] / l[0] * 100, THUNDER.less * 100, 0.02); near(l[2], l[0], 0.02); near(l[12] / l[0] * 100, THUNDER.mul * 100, 0.02); expect(held).toBeLessThanOrEqual(THUNDER.held + 0.07); expect(held).toBeGreaterThan(0.4); expect(scattered(d.a, d.h)).toBeNull(); expect(dist(d.u.pos, to)).toBeLessThan(5); expect(canCast(d.a, d.h, 0)).toBe(true);
  });
  it('벼락이 되어: 자리 밖으로 나가지 않고, 여럿이면 고루 꿴다. 질주하다 쓰면 떠나는 자리에 벼락이 먼저 친다', () => {
    const d = duel(), to = { x: d.at.x + 300, y: d.at.y }, l = [d.put(200, -120), d.put(420, 130), d.put(330, 30)], out = d.put(300, 380); d.v.pos = { x: to.x - 240, y: to.y }; cast(d.a, d.h, 2, d.u.pos); d.run(0.1); cast(d.a, d.h, 3, to); expect(d.a.surges.some((p) => p.kind === 'clap')).toBe(true); const got = hits(d.run, d.v, 2.0); const p = d.a.surges.find((x) => x.kind === 'bolts')!; for (const q of p.path.slice(1)) expect(dist(q, p.pos)).toBeLessThan(THUNDER.r + 1); d.run(0.5);
    expect(got.length).toBeGreaterThan(2); for (const t of l) expect(t.hp).toBeLessThan(1e6 - 60); expect(out.hp).toBe(1e6);
  });
});
describe('라훈: 글과 소리, 저장', () => {
  it('원작의 이름과 그림을 쓰고, 설명의 수가 규칙과 같고, 소리가 있다', () => {
    const c = commanderById.get('rahun' as never)!, T = HEROES.rahun, [q, w, e, r] = T.skills, pc = (v: number) => `${Math.round(v * 1000) / 10}%`, has = (text: string, ...l: string[]) => { for (const x of l) expect(text, x).toContain(x); }; expect(T.name).toBe(c.name); expect(HERO_KEYS).toContain('rahun');
    has(T.blurb, `${PACE.per}만큼`, pc(PACE.atk), '여덟', `${PACE.keep}초 넘게`, `${PACE.drop}초마다`, `반경 ${PACE.r}`, pc(PACE.share)); expect([PACE.most, DASH.most]).toEqual([8, 8]); has(q.desc, `${JAVELIN.slowFor}초`, pc(JAVELIN.slow)); expect([q.range, q.size]).toEqual([420, 50]); has(w.desc, `${STRIDE.sec}초`, `${STRIDE.every}초마다`, pc(STRIDE.share), pc(STRIDE.slow));
    has(e.desc, `${DASH.sec}초`, pc(DASH.speed), `${DASH.again}초에`, `반경 ${e.size}`, pc(DASH.base), pc(DASH.bolt), `${DASH.stun}초`); has(r.desc, `반경 ${r.size}`, `${THUNDER.every}초마다 열두 번`, `${THUNDER.held}초까지`, `반경 ${THUNDER.land}`, `${THUNDER.mul}배`); expect([THUNDER.r, THUNDER.n, THUNDER.full]).toEqual([r.size, 12, 3]);
    for (const x of T.skills) { expect(SKILL_SOUND[x.id], x.id).toBeTruthy(); expect(c.skills.some((k) => k.id === x.id)).toBe(false); }
  });
  it('질주와 궁극기 도중에 저장한 판이 똑같이 이어진다', () => {
    for (const i of [1, 2, 3]) { const d = duel(); d.h.move = { x: 1, y: 0.2 }; cast(d.a, d.h, i, d.v.pos); d.run(0.5); const b = fromText(toText(d.a)) as ArenaState; expect(toText(b)).toBe(toText(d.a)); for (let k = 0; k < 90; k++) { stepArena(d.a); stepArena(b); } expect(toText(b)).toBe(toText(d.a)); }
  });
});

describe('라훈: 컴퓨터의 쓰임', () => {
  /** 두 편만 남기고 컴퓨터에게 맡긴다 */
  const field = (foes: Array<[number, number, number]>, mine = 1, life = 3000) => {
    const d = duel(); d.h.ai = true; d.h.level = 12; d.h.ranks = [5, 5, 5, 3]; d.h.cds.fill(0); d.u.stats.maxHp = 3000; d.u.hp = 3000 * mine;
    foes.forEach(([x, y, hp], i) => { const v = bodyOf(d.a, d.a.heroes[3 + i])!; v.pos = { x: d.at.x + x, y: d.at.y + y }; v.stats.maxHp = life; v.hp = life * hp; }); return d;
  };
  const watch = (d: ReturnType<typeof duel>, sec: number, each: () => void = () => undefined) => { const seen = new Set<string>(); for (let i = 0; i < sec * 30; i++) { stepArena(d.a); for (const p of d.a.surges) seen.add(p.kind); each(); } return seen; };
  it('적 둘이 모여 있으면 질주로 스치며 번개를 모아 벼락을 치고, 궁극기도 쓴다', () => {
    const d = field([[170, 0, 0.7], [210, 60, 0.7]], 1, 30000); let most = 0; const s = watch(d, 9, () => { for (const p of d.a.surges) if (p.kind === 'clap') most = Math.max(most, p.n); });
    expect([...s]).toEqual(expect.arrayContaining(['run', 'clap', 'bolts'])); expect(most).toBeGreaterThan(1);
  }, 60000);
  it('창을 던지고, 맞붙어서는 멈춰 서지 않고 기세를 쌓는다', () => {
    const d = field([[300, 0, 1]]); let n = 0, k = 0; const s = watch(d, 7, () => { n += d.h.surge.n; k++; }); expect(s.has('spear')).toBe(true); expect(n / k).toBeGreaterThan(2);
  }, 60000);
  it('체력이 얼마 없으면 덤비지 않고, 질주나 번개 걸음으로 적에게서 멀어진다', () => {
    const d = field([[120, 0, 1], [150, 60, 1]], 0.16); const was = dist(d.u.pos, d.v.pos), s = watch(d, 2.5, () => { d.u.hp = Math.max(d.u.hp, 300); }); expect(s.has('run') || s.has('trail')).toBe(true); expect(s.has('bolts')).toBe(false); expect(dist(d.u.pos, d.v.pos)).toBeGreaterThan(was + 120);
  }, 60000);
  it('적의 질주와 궁극기 자리에서 비켜선다', () => {
    const d = duel(); d.f.ai = true; d.f.brain.mode = 'lane'; d.v.pos = { x: d.at.x + 150, y: d.at.y + 40 }; cast(d.a, d.h, 3, { x: d.at.x + 60, y: d.at.y }); const was = dist(d.v.pos, d.u.pos); let far = 0; for (let i = 0; i < 20; i++) { stepArena(d.a); far = Math.max(far, dist(d.v.pos, d.u.pos)); } expect(far).toBeGreaterThan(was + 5);
  }, 60000);
});
