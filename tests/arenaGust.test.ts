import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { dangers } from '../src/arena/danger';
import { skillNow } from '../src/arena/dread';
import { FRONT, RAIN, SAIL, SCENT, STATIC, TWIST, WIND, charged, frontAt, gustWord, harpoonAt, powerOf, windAt } from '../src/arena/gust';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { cocoonOf, openSpot } from '../src/arena/links';
import { MAP_H, MAP_IDS } from '../src/arena/map';
import { toDummies } from '../src/arena/practice';
import { addUnit, bodyOf, cast, dist, hurt, kindOf, strike, stunned, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';
import { commanderById } from '../src/data/roster';

const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
const BIG = 9000;
/** 내 영웅 앞 150 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: HeroKey = 'tamar', foe: HeroKey = 'halvar') => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const t of a.b.units) t.cooldown = 1e9; const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) grown(a, o); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  const mate = at(1, s.x - 900, s.y); at(2, s.x - 900, s.y + 150); const v = at(3, s.x + 150, s.y), w = at(4, s.x + 900, s.y); at(5, s.x + 900, s.y + 150);
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); for (const q of [v, w]) { q.stats.maxHp = q.hp = BIG; q.stats.armor = 0; } return { a, h, u, s, v, w, mate, foe: a.heroes[3], pal: a.heroes[1] };
};
const mob = (a: ArenaState, x: number, y: number) => { const t = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 } as never, { hp: BIG, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; t.slowFactor = 0; t.slowUntil = 1e9; return t; };
/** 평타 한 번을 쏘아 맞힌다 */
const shoot = (d: ReturnType<typeof duo>) => { d.u.cooldown = 0; expect(strike(d.a, d.u, d.v)).toBe(true); d.u.cooldown = 1e9; run(d.a, 0.6); };

describe('타마르: 정전기와 바람 냄새', () => {
  it('걸은 만큼만 쌓인다. 옮겨진 거리는 세지 않고, 우리 영웅도 쌓는다', () => {
    const d = duo(), { a, h, u, pal, s } = d; expect(h.gust.charge).toBe(0); const x = u.pos.x; h.move = { x: 0, y: -1 }; run(a, 1); h.move = { x: 0, y: 0 }; run(a, 0.1); const went = dist(u.pos, { x, y: s.y }); expect(went).toBeGreaterThan(60); expect(h.gust.charge).toBeCloseTo(went / STATIC.need, 1);
    const was = h.gust.charge; u.pos = { ...s }; run(a, 0.2); expect(h.gust.charge).toBeCloseTo(was, 5); pal.move = { x: 0, y: 1 }; run(a, 0.5); expect(pal.gust.charge).toBeGreaterThan(0.04); expect(d.foe.gust.charge).toBe(0);
  });
  it('타마르가 없는 편은 쌓지 않고, 타마르가 쓰러져 있으면 멈춘다', () => {
    const o = duo('velo'); o.h.move = { x: 0, y: 1 }; run(o.a, 1); expect(o.h.gust.charge).toBe(0); expect(gustWord(o.a, o.u)).toBe('');
    const d = duo(); d.pal.gust.charge = 0.5; hurt(d.a, d.u, 1e7, { hero: 3, uid: null } as never); expect(d.h.uid).toBeNull(); d.pal.move = { x: 0, y: 1 }; run(d.a, 0.6); expect(d.pal.gust.charge).toBe(0.5); expect(d.h.gust.charge).toBe(0);
  });
  it('가득 차면 다음 평타에서 곁의 다른 적 둘에게만 옮겨붙고, 바람 부르기가 그만큼 빨리 찬다', () => {
    const d = duo(), { a, h, v } = d, l = [40, 80, 120].map((k) => mob(a, v.pos.x + k, v.pos.y)); h.gust.charge = 1; h.cds[0] = 10; const t0 = a.b.time; shoot(d);
    expect(l.map((m) => m.hp < BIG)).toEqual([true, true, false]); expect(charged(h)).toBe(false); expect(h.cds[0]).toBeCloseTo(10 - (a.b.time - t0) - STATIC.n * SCENT.cut, 1); expect(BIG - l[0].hp).toBeGreaterThan(powerOf(a, h) * 0.3); const hp = l[0].hp; shoot(d); expect(l[0].hp).toBe(hp);
  });
  it('곁에 다른 적이 없으면 남겨 두고, 영웅에게 먼저 옮겨붙는다', () => {
    const d = duo(), { a, h, v, w } = d; h.gust.charge = 1; shoot(d); expect(charged(h)).toBe(true);
    const l = [20, 30].map((k) => mob(a, v.pos.x + k, v.pos.y + 20)); w.pos = { x: v.pos.x + 100, y: v.pos.y }; const hp = w.hp; shoot(d); expect(w.hp).toBeLessThan(hp); expect(l.filter((m) => m.hp < BIG).length).toBe(1);
  });
  it('1초에 1.2초까지만 줄어든다', () => { const d = duo(), { a, h, v, pal } = d; for (const k of [30, 60]) mob(a, v.pos.x + k, v.pos.y); h.cds[0] = 10; const t0 = a.b.time; for (let i = 0; i < 4; i++) { h.gust.charge = 1; d.u.cooldown = 0; strike(a, d.u, v); run(a, 0.21); } void pal; run(a, 0.02); expect(10 - h.cds[0] - (a.b.time - t0)).toBeLessThanOrEqual(SCENT.cap + 1e-6 + 0.01); });
});

describe('타마르: 스킬', () => {
  it('바람 부르기: 열릴 때 한 번 다치고 느려지며, 등지고 걸을 때만 빨라지고 정전기가 두 배로 쌓인다', () => {
    const go = (dir: number) => { const d = duo(), { a, h, u, s, v } = d; expect(cast(a, h, 0, { x: s.x + 200, y: s.y })).toBe(true); run(a, WIND.late + 0.1); expect(windAt(a, 'player', u.pos)).toBeTruthy(); expect(v.hp).toBeLessThan(BIG); const hp = v.hp; expect(v.slowFactor).toBeCloseTo(1 - WIND.slow); h.gust.charge = 0; const v0 = u.stats.moveSpeed; h.move = { x: dir, y: 0 }; run(a, 0.4); const sp = u.stats.moveSpeed / v0; const x = u.pos.x, c = h.gust.charge; run(a, 0.2); expect(v.hp).toBeGreaterThanOrEqual(hp); return { sp, per: (h.gust.charge - c) / Math.abs(u.pos.x - x), word: gustWord(a, u) }; };
    const f = go(0.9), b = go(-0.2); expect(f.sp).toBeCloseTo(1 + WIND.speed, 1); expect(f.word).toContain('순풍'); expect(b.sp).toBeCloseTo(1, 2); expect(b.word).not.toContain('순풍'); expect(f.per * STATIC.need).toBeCloseTo(STATIC.wind, 1);
  });
  it('바람 부르기: 새로 부르면 앞의 것은 걷히고, 끝나면 느려짐도 풀린다', () => {
    const { a, h, s, v } = duo(); cast(a, h, 0, { x: s.x + 200, y: s.y }); run(a, 0.5); h.cds.fill(0); cast(a, h, 0, { x: s.x, y: s.y + 200 }); run(a, 0.5); expect(a.gusts.filter((p) => p.kind === 'wind' && !p.gone).length).toBe(1); expect(a.b.time).toBeGreaterThan(v.slowUntil - 0.01); run(a, WIND.sec * 1.6 + 2); expect(a.gusts.length).toBe(0);
  });
  it('작살 세례: 다섯 번 다치며 가운데로 모이고, 마지막에 묶인다. 바람길 위가 아니면 회오리는 없다', () => {
    const { a, h, s, v } = duo(), c = { x: s.x + 200, y: s.y }; v.pos = { x: c.x + 95, y: c.y }; cast(a, h, 1, c); let hits = 0, hp = v.hp; for (let i = 0; i < 60; i++) { stepArena(a); if (v.hp < hp) { hits++; hp = v.hp; } if (hits === RAIN.n) break; } expect(hits).toBe(RAIN.n); expect(stunned(a, v)).toBe(true); expect(dist(v.pos, c)).toBeLessThan(40); run(a, 0.1); expect(a.gusts.some((p) => p.kind === 'twister')).toBe(false);
    const p = a.gusts.find((q) => q.kind === 'rain')!; expect(harpoonAt(p, 4)).toEqual(p.pos); expect(new Set([0, 1, 2, 3].map((k) => JSON.stringify(harpoonAt(p, k)))).size).toBe(4);
  });
  it('작살 세례: 바람길 위에 꽂으면 회오리가 바람을 타고 간다', () => {
    const { a, h, s, v } = duo(), c = { x: s.x + 200, y: s.y }; v.pos = { ...c }; cast(a, h, 0, c); run(a, 0.4); h.cds.fill(0); cast(a, h, 1, c); run(a, RAIN.late + RAIN.every * 4 + 0.1); const t = a.gusts.find((p) => p.kind === 'twister')!; expect(t).toBeTruthy(); const x = t.pos.x; run(a, 1); expect(t.pos.x - x).toBeCloseTo(TWIST.speed, -1); expect(v.hp).toBeLessThan(BIG); run(a, 1.6); expect(t.n).toBeGreaterThanOrEqual(5);
  });
  it('돛 펴기: 곁의 우리 영웅에게 보호막과 공격 속도를 주고 정전기를 채운다. 더 두꺼운 보호막은 덮지 않는다', () => {
    const { a, h, u, s, mate, pal } = duo(); mate.pos = { x: s.x - 100, y: s.y }; const cd = mate.stats.attackCooldown; cast(a, h, 2, s); for (const q of [u, mate]) expect(cocoonOf(a, q)!.hp).toBeGreaterThan(SAIL.flat); expect(cd / mate.stats.attackCooldown).toBeCloseTo(1 + SAIL.aspd, 1); expect([charged(h), charged(pal), charged(a.heroes[2])]).toEqual([true, true, false]); expect(gustWord(a, mate)).toContain('정전기 가득');
    run(a, SAIL.sec * 1.7); expect(cocoonOf(a, u)).toBeFalsy(); a.info.get(u.uid)!.cocoon = { hp: 5000, max: 5000, at: a.b.time, until: a.b.time + 9 }; h.cds.fill(0); cast(a, h, 2, s); expect(cocoonOf(a, u)!.hp).toBe(5000);
  });
  it('폭풍 전선: 천천히 와서 한 번만 밀고 묶으며, 벼락이 치고, 지나간 우리 영웅은 힘을 얻는다', () => {
    const { a, h, s, v, mate, pal } = duo(); v.pos = { x: s.x + 420, y: s.y }; mate.pos = { x: s.x + 100, y: s.y + 60 }; cast(a, h, 3, { x: s.x + 300, y: s.y }); run(a, FRONT.late + 0.2); expect(v.hp).toBe(BIG); const p = a.gusts.find((q) => q.kind === 'front')!; expect(frontAt(a, p)).toBeCloseTo(0.2 * FRONT.speed, -1); run(a, 1); expect(charged(pal)).toBe(true); expect(pal.boosts.some((x) => x.id === 'stormwake')).toBe(true);
    let first = 0; for (let i = 0; i < 90 && !stunned(a, v); i++) stepArena(a); first = BIG - v.hp; expect(first).toBeGreaterThan(0); expect(v.pos.x).toBeGreaterThan(s.x + 420 + FRONT.push * 0.5); run(a, 1.2); expect(p.met.filter((n) => n === v.uid).length).toBe(1); expect(a.gusts.some((q) => q.kind === 'bolt') || BIG - v.hp > first).toBe(true);
  });
  it('폭풍 전선: 옆으로 비켜서면 맞지 않는다', () => { const { a, h, s, v } = duo(); v.pos = { x: s.x + 300, y: s.y + HEROES.tamar.skills[3].size / 2 + 40 }; cast(a, h, 3, { x: s.x + 300, y: s.y }); run(a, 6); expect(v.hp).toBe(BIG); });
  it('적의 것은 위험 자리로 뜨고, 쓰러지거나 연습 판을 고르면 걷힌다', () => {
    const e = duo('velo', 'tamar'); for (const [i, line] of [[0, true], [1, false], [3, true]] as const) { e.foe.cds.fill(0); cast(e.a, e.foe, i, e.u.pos); run(e.a, 0.2); expect(dangers(e.a, e.u.pos).some((z) => !!z.to === line), `${i}`).toBe(true); for (const p of e.a.gusts) p.gone = e.a.b.time; }
    e.foe.cds.fill(0); cast(e.a, e.foe, 3, e.u.pos); run(e.a, 1); hurt(e.a, e.v, 1e9, { hero: 0, uid: e.u.uid }); expect(e.a.gusts.every((p) => p.gone || p.kind === 'arc' || p.kind === 'bolt')).toBe(true);
    const o = createArena({ hero: 'tamar', seed: 9, practice: true } as never); run(o, 0.3); cast(o, o.heroes[0], 0, { x: bodyOf(o, o.heroes[0])!.pos.x + 200, y: bodyOf(o, o.heroes[0])!.pos.y }); run(o, 0.5); expect(o.gusts.length).toBeGreaterThan(0); toDummies(o);
  });
});

describe('타마르: 글과 소리, 컴퓨터', () => {
  it('원작의 이름과 그림을 쓰고, 설명의 수가 규칙과 같고, 소리가 있다', () => {
    const c = commanderById.get('tamar' as never)!, T = HEROES.tamar, [w, r, s, f] = T.skills; expect(T.name).toBe(c.name); for (const n of ['작살 세례', '돛 펴기']) expect(c.skills.some((x) => x.name === n)).toBe(true);
    const has = (text: string, ...l: string[]) => { for (const x of l) expect(text, x).toContain(x); }, pc = (n: number) => `${Math.round(n * 100)}%`;
    has(T.blurb, `${STATIC.need}만큼`, `반경 ${STATIC.r} 안`, pc(STATIC.share), `${SCENT.cut}초`, `${SCENT.cap}초`); has(w.desc, `${WIND.late}초`, `${WIND.sec}초`, pc(WIND.slow), pc(WIND.speed), `폭 ${w.size}`); has(r.desc, `${RAIN.late}초`, `${RAIN.every}초마다`, `${RAIN.pull}만큼`, `${RAIN.stun}초`, `반경 ${TWIST.r}`, `${TWIST.sec}초`, pc(TWIST.mul), pc(TWIST.slow)); has(s.desc, `반경 ${s.size}`, `${SAIL.sec}초`, pc(SAIL.aspd)); has(f.desc, `${FRONT.late}초`, `폭 ${f.size}`, `${f.range / FRONT.speed}초`, `${FRONT.push}만큼`, `${FRONT.stun}초`, `${FRONT.every}초마다`, pc(FRONT.bolt), `${FRONT.sec}초`, pc(FRONT.haste), pc(FRONT.aspd));
    for (const x of T.skills) { expect(SKILL_SOUND[x.id], x.id).toBeTruthy(); expect(c.skills.some((q) => q.id === x.id)).toBe(false); }
  });
  it('컴퓨터끼리 모든 스킬을 쓰고, 판이 끊기지 않고, 저장한 판이 똑같이 이어진다', () => {
    const used = new Set<string>(); for (const map of MAP_IDS.slice(0, 2)) { const a = createArena({ hero: 'tamar', seed: 4, map, auto: true, teams: { player: ['tamar', 'velo', 'lennox'], enemy: ['tamar', 'halvar', 'orr'] } } as never); while (a.b.time < 420 && !a.winner) { stepArena(a); for (const p of a.gusts) used.add(p.kind); } for (const h of a.heroes) expect(h.gust.charge >= 0 && h.gust.charge <= 1).toBe(true); }
    for (const k of ['wind', 'rain', 'twister', 'sail', 'front', 'arc', 'bolt']) expect(used.has(k), k).toBe(true);
    const a = createArena({ hero: 'tamar', seed: 5, auto: true } as never); run(a, 60); const q = fromText(toText(a)); run(a, 20); run(q, 20); expect(q.heroes.map((h) => [h.gust.charge, h.kills])).toEqual(a.heroes.map((h) => [h.gust.charge, h.kills])); expect(skillNow(a, a.heroes[0], 0).id).toBe('callwind');
    const o = createArena({ hero: 'velo', seed: 5, auto: true, teams: { player: ['velo', 'lennox', 'orr'], enemy: ['halvar', 'orr', 'velo'] } } as never); run(o, 5); delete (o as Partial<ArenaState>).gusts; for (const h of o.heroes) delete (h as Partial<typeof h>).gust; const z = fromText(toText(o)); run(z, 5); expect(z.gusts).toEqual([]);
  }, 60000);
});
