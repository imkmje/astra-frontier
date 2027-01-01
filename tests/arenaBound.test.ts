import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { LINE, PUSH, RING, STONE, boundWord, crossedBy, crossers, duelOf, endsOf, lineOf, ringOf } from '../src/arena/bound';
import { dangers } from '../src/arena/danger';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { openSpot } from '../src/arena/links';
import { MAP_H, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { originalOf } from '../src/arena/originals';
import { addUnit, autoAim, bodyOf, cast, dist, give, hurt, kindOf, recall, stunned, type ArenaState } from '../src/arena/rules';
import { createArena } from './calmArena';
import { stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';
import { commanders } from '../src/data/roster';

/** 아레: 경계선과 결투장 */
const BIG = 9000, run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: HeroKey = 'arae', foe: HeroKey = 'halvar') => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const t of a.b.units) t.cooldown = 1e9; const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) give(a, o, 9999, 0); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  const w = at(1, s.x - 900, s.y); at(2, s.x - 900, s.y + 150); const v = at(3, s.x + 70, s.y), z = at(4, s.x + 900, s.y); at(5, s.x + 900, s.y + 150);
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); u.stats.maxHp = u.hp = v.stats.maxHp = v.hp = w.stats.maxHp = w.hp = z.stats.maxHp = z.hp = BIG; return { a, h, u, s, v, w, z, foe: a.heroes[3] };
};
type Duo = ReturnType<typeof duo>;
const over = ({ a, v }: Duo) => crossedBy(a, a.info.get(v.uid)), posts = (a: ArenaState) => a.b.units.filter((t) => t.hp > 0 && a.info.get(t.uid)?.wall !== undefined);
/** 선을 오른쪽 150 에 그어 놓는다. 적은 그을 때 맞지 않는 200 에 있다 */
const drawn = (far = 200) => { const d = duo(); d.v.pos = { x: d.s.x + far, y: d.s.y }; cast(d.a, d.h, 0, { x: d.s.x + 100, y: d.s.y }); run(d.a, LINE.late + 0.1); return d; };
/** 결투장을 닫는다 */
const shut = (foe: HeroKey = 'halvar') => { const d = duo('arae', foe); d.v.pos = { x: d.s.x + 120, y: d.s.y }; cast(d.a, d.h, 3, d.v.pos); run(d.a, RING.late + 0.1); return { ...d, p: ringOf(d.a, d.h)! }; };

describe('아레: 경계선', () => {
  it('원작 사령관 자료에는 없고, 이야기에 아레나나 뒷이야기의 비밀을 적지 않는다', () => {
    expect(commanders.some((c) => (c.id as string) === 'arae')).toBe(false); const o = originalOf('arae')!, all = JSON.stringify(o); expect(o.origin).toBe('위상'); expect(o.story.bio.length).toBeGreaterThan(40); for (const w of ['아레나', '아귀', '회랑', '싸움판', '아르콘', '세른']) expect(all, w).not.toContain(w);
  });
  it('그을 때 선 위의 적이 다치고, 선은 겨눈 쪽을 가로막아 제때까지만 남는다. 새로 그으면 앞의 선은 지워진다', () => {
    const d = duo(); d.v.pos = { x: d.s.x + 200, y: d.s.y + 60 }; cast(d.a, d.h, 0, { x: d.s.x + 200, y: d.s.y }); run(d.a, LINE.late - 0.1); expect(d.v.hp).toBe(BIG); run(d.a, 0.2); expect(d.v.hp).toBeLessThan(BIG);
    const p = lineOf(d.a, d.h)!, [A, B] = endsOf(p); expect(Math.abs(A.x - B.x)).toBeLessThan(1); expect(dist(A, B)).toBeCloseTo(LINE.half * 2); expect(over(d)).toBe(false); run(d.a, 1); d.h.cds.fill(0); cast(d.a, d.h, 0, { x: d.s.x + 60, y: d.s.y }); expect(d.a.bounds.filter((x) => x.kind === 'line' && !x.gone).length).toBe(1); run(d.a, LINE.late + LINE.stay + 0.1); expect(lineOf(d.a, d.h)).toBeNull();
  });
  it('어느 쪽에서든, 걷든 옮겨지든 넘으면 넘은 자가 된다. 끝을 돌아가면 아니다', () => {
    for (const from of [200, 40]) { const d = drawn(from); expect(over(d)).toBe(false); d.v.pos = { x: d.s.x + (from > 100 ? 60 : 160), y: d.s.y }; run(d.a, 0.05); expect(over(d)).toBe(true); expect(d.v.slowFactor).toBeCloseTo(1 - LINE.slow); expect(boundWord(d.a, d.v)).toBe('넘은 자'); expect(crossers(d.a, d.h).map((c) => c.h.id)).toEqual([3]); run(d.a, LINE.mark + 0.1); expect(over(d)).toBe(false); expect(crossers(d.a, d.h)).toEqual([]); }
    const d = drawn(); for (const q of [[200, LINE.half + 60], [40, LINE.half + 60], [40, 0]]) { d.v.pos = { x: d.s.x + q[0], y: d.s.y + q[1] }; run(d.a, 0.05); } expect(over(d)).toBe(false);
  });
  it('넘은 자는 아레에게만 더 다치고, 넘은 우리 영웅은 빨라진다', () => {
    const lost = (d: Duo, n: number) => { const w = d.v.hp; hurt(d.a, d.v, 100, { hero: n, uid: null } as never); return w - d.v.hp; }, d = drawn(); /* 제압의 표식은 빼고 견준다 */ d.a.info.get(d.v.uid)!.snareRest = 1e9; const a0 = lost(d, 0), b0 = lost(d, 1); d.v.pos.x = d.s.x + 60; run(d.a, 0.05); expect(lost(d, 0) / a0).toBeCloseTo(1 + LINE.more); expect(lost(d, 1)).toBeCloseTo(b0);
    d.w.pos = { x: d.s.x + 40, y: d.s.y + 40 }; run(d.a, 0.05); d.w.pos.x = d.s.x + 160; run(d.a, 0.05); const q = d.a.heroes[1].boosts.find((b) => b.id === 'bound')!; expect(q.speed).toBeCloseTo(LINE.haste); expect(crossedBy(d.a, d.a.info.get(d.w.uid))).toBe(false);
  });
  it('가름돌은 넘은 자만 묶는다', () => { for (const go of [false, true]) { const d = drawn(); if (go) { d.v.pos.x = d.s.x + 60; run(d.a, 0.05); } const w = d.v.hp; cast(d.a, d.h, 1, d.v.pos); run(d.a, STONE.late + 0.05); expect(d.v.hp).toBeLessThan(w); expect(stunned(d.a, d.v)).toBe(go); run(d.a, STONE.stun); expect(stunned(d.a, d.v)).toBe(false); } });
  it('물러서라는 적을 끝까지 밀고, 밀려서 선을 넘으면 넘은 자가 된다', () => {
    const d = duo(); d.v.pos = { x: d.s.x + 60, y: d.s.y }; cast(d.a, d.h, 0, { x: d.s.x + 150, y: d.s.y }); run(d.a, LINE.late + 0.1); d.v.pos = { x: d.s.x + 60, y: d.s.y }; run(d.a, 0.05); expect(over(d)).toBe(false); cast(d.a, d.h, 2, { x: d.s.x + 200, y: d.s.y }); run(d.a, PUSH.late + PUSH.sec + 0.1); expect(d.v.pos.x - d.s.x).toBeGreaterThan(PUSH.far * 0.8); expect(over(d)).toBe(true); expect(d.v.hp).toBeLessThan(BIG);
    const e = duo(); e.v.pos = { x: e.s.x - 60, y: e.s.y }; cast(e.a, e.h, 2, { x: e.s.x + 200, y: e.s.y }); run(e.a, 1); expect(e.v.hp).toBe(BIG);
  });
  it('저절로 겨눌 때 선은 적의 바로 등 뒤에 놓인다', () => { const d = duo(); d.v.pos = { x: d.s.x + 150, y: d.s.y }; run(d.a, 0.05); const p = autoAim(d.a, d.h, 0)!; expect(p.x).toBeGreaterThan(d.v.pos.x); expect(p.x - d.v.pos.x).toBeLessThan(LINE.wide); });
});

describe('아레: 결투장', () => {
  it('적 영웅 하나와 둘만 남기고 닫힌다. 걸어서는 나가지 못하고, 밖의 이는 들어오지 못한다', () => {
    const d = shut(); expect(d.p.foe).toBe(d.v.uid); expect(posts(d.a).length).toBe(RING.posts); expect(posts(d.a).filter((t) => t.side === 'enemy').length).toBe(RING.posts / 2); expect(over(d)).toBe(true); expect(duelOf(d.a, d.foe)).toBe(d.p);
    d.foe.move = { x: 1, y: 0.2 }; d.w.pos = { ...d.p.pos }; run(d.a, 2); expect(dist(d.v.pos, d.p.pos)).toBeLessThan(RING.r); expect(dist(d.w.pos, d.p.pos)).toBeGreaterThan(RING.r - 5); expect(ringOf(d.a, d.h)).toBeTruthy();
    const w = d.v.hp; run(d.a, RING.sec); expect(ringOf(d.a, d.h)).toBeNull(); expect(posts(d.a).length).toBe(0); expect(d.v.hp).toBeLessThan(w); const x = d.v.pos.x; run(d.a, 1.5); expect(d.v.pos.x).toBeGreaterThan(x + 60);
  });
  it('벽은 양쪽이 쳐서 깰 수 있다. 우리 편 스킬에는 깨지지 않는다', () => {
    const beat = (d: ReturnType<typeof shut>, n: number, basic: boolean) => { const t = posts(d.a).find((q) => q.side !== d.a.heroes[n].side)!; for (let i = 0; i < RING.hits; i++) { hurt(d.a, t, 5, { hero: n, uid: null, basic } as never); run(d.a, RING.beat + 0.05); } return !ringOf(d.a, d.h); };
    for (const n of [3, 4]) for (const basic of [true, false]) { const d = shut(); expect(beat(d, n, basic), `${n}`).toBe(true); expect(d.p.broke).toBe(true); expect(posts(d.a).length).toBe(0); }
    expect(beat(shut(), 1, true)).toBe(true); expect(beat(shut(), 1, false)).toBe(false);
    const d = shut(), t = posts(d.a).find((q) => q.side === 'player')!; for (let i = 0; i < 20; i++) hurt(d.a, t, 1e6, { hero: 3, uid: null } as never); expect(t.hp).toBe(RING.hits - 1); // 한꺼번에 여러 번 맞아도 한 대
  });
  it('갇힌 사람이 벽 쪽으로 밀며 공격하면 평타로 벽이 무너진다', () => {
    const d = duo('velo', 'arae'); d.u.pos = { ...d.s }; d.v.pos = { x: d.s.x + 120, y: d.s.y }; cast(d.a, d.foe, 3, d.u.pos); run(d.a, RING.late + 0.1); const p = ringOf(d.a, d.foe)!; expect(p.foe).toBe(d.u.uid); d.u.cooldown = 0; d.h.move = { x: -1, y: 0 }; d.h.attack = true; run(d.a, RING.sec - 0.3); expect(p.broke).toBe(true); expect(d.u.pos.x).toBeLessThan(p.pos.x);
  });
  it('아무도 가두어 두지 않는다: 뛰어 나감 · 끌려 나감 · 귀환 · 쓰러짐 · 아레가 쓰러짐 · 판이 끝남', () => {
    const gone = (d: ReturnType<typeof shut>) => { expect(ringOf(d.a, d.h)).toBeNull(); expect(posts(d.a).length).toBe(0); expect(duelOf(d.a, d.foe)).toBeNull(); };
    { const d = shut(); d.v.pos = { x: d.p.pos.x + RING.r + 80, y: d.p.pos.y }; run(d.a, 0.1); gone(d); expect(over(d)).toBe(true); }
    { const d = shut('doha'); d.foe.cds.fill(0); cast(d.a, d.foe, 2, { x: d.p.pos.x + RING.r + 90, y: d.p.pos.y }); run(d.a, 1); if (dist(d.v.pos, d.p.pos) > RING.r) gone(d); run(d.a, RING.sec); gone(d); }
    { const d = shut(); recall(d.a, d.foe); d.a.heroes[3].recallAt = d.a.b.time + 0.2; run(d.a, 0.6); gone(d); }
    { const d = shut(); hurt(d.a, d.v, 1e8, { hero: 1, uid: null } as never); hurt(d.a, d.v, 1e8, { hero: 0, uid: null } as never); run(d.a, 0.1); gone(d); run(d.a, 1); }
    { const d = shut(); hurt(d.a, d.u, 1e8, { hero: 3, uid: null } as never); run(d.a, 0.1); gone(d); expect(lineOf(d.a, d.h)).toBeNull(); }
    { const d = shut(); d.a.winner = 'player'; for (let i = 0; i < 6; i++) stepArena(d.a); expect(posts(d.a).length).toBe(0); }
  });
  it('빗나가면 닫히지 않고 대기의 절반을 돌려받는다', () => { const d = duo(); d.v.pos = { x: d.s.x + 700, y: d.s.y }; cast(d.a, d.h, 3, { x: d.s.x + 200, y: d.s.y }); const cd = d.h.cds[3]; run(d.a, RING.late + 0.1); expect(posts(d.a).length).toBe(0); expect(ringOf(d.a, d.h)).toBeNull(); expect(d.h.cds[3]).toBeLessThan(cd * 0.52); });
  it('벽 너머로 오가는 피해는 절반이고, 탑은 절반으로 깎이지 않는다', () => {
    const d = shut(); d.a.info.get(d.v.uid)!.snare = undefined; d.a.info.get(d.v.uid)!.snareRest = 1e9; const lost = (t: typeof d.v, from: object) => { const w = t.hp; hurt(d.a, t, 100, from as never); return w - t.hp; }, out = lost(d.v, { hero: 1, uid: d.w.uid }), f = duo(), b = f.v.hp; hurt(f.a, f.v, 100, { hero: 1, uid: f.w.uid } as never); expect(out / (b - f.v.hp)).toBeCloseTo(RING.cut); const t = d.a.b.units.find((x) => kindOf(d.a, x) === 'tower' && x.side === 'enemy')!, k = lost(d.u, { hero: null, uid: t.uid }); const e = duo(), t2 = e.a.b.units.find((x) => kindOf(e.a, x) === 'tower' && x.side === 'enemy')!, w = e.u.hp; hurt(e.a, e.u, 100, { hero: null, uid: t2.uid } as never); expect(k).toBeCloseTo(w - e.u.hp);
  });
  it('병사와 다른 영웅은 벽 밖으로 비켜나고, 막힌 땅으로 밀려 들어가지 않는다', () => { const d = duo(); d.v.pos = { x: d.s.x + 120, y: d.s.y }; const m = addUnit(d.a, 'ug_shield', 'enemy', 'enemyAI', { x: d.s.x + 60, y: d.s.y + 20 }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 } as never, { hp: BIG, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); cast(d.a, d.h, 3, d.v.pos); run(d.a, RING.late + 1.2); expect(dist(m.pos, ringOf(d.a, d.h)!.pos)).toBeGreaterThan(RING.r); });
});

describe('아레: 판', () => {
  it('적의 것이면 피할 자리를 알리고, 스킬마다 제 소리와 알기 쉬운 설명이 있다', () => {
    for (const i of [0, 1, 2, 3]) { const d = duo('velo', 'arae'); cast(d.a, d.foe, i, d.u.pos); run(d.a, 0.1); expect(dangers(d.a, d.u.pos).length, `${i}`).toBeGreaterThan(0); run(d.a, 12); expect(dangers(d.a, d.u.pos).length, `${i} 뒤`).toBe(0); }
    const D = HEROES.arae, says = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t, String(x)).toContain(String(x))), p = (v: number) => `${Math.round(v * 100)}%`, [q, w, e, r] = D.skills; for (const s of D.skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy();
    says(D.blurb, LINE.mark, p(LINE.slow), p(LINE.more), LINE.quick, p(LINE.haste)); says(q.desc, LINE.late, q.size * 2, LINE.stay); expect(q.size).toBe(LINE.half); says(w.desc, STONE.late, w.size, STONE.stun); says(e.desc, PUSH.far); expect([e.range, e.size]).toEqual([PUSH.far, PUSH.half * 2]); says(r.desc, RING.late, r.size, RING.sec, RING.last); expect(r.size).toBe(RING.r);
  });
  const teams = { player: ['arae', 'lennox', 'velo'], enemy: ['arae', 'orr', 'halvar'] } as never;
  it('같은 씨앗이면 똑같이 되풀이되고, 이어 하기를 거쳐도 선·벽·넘은 자가 그대로다', () => {
    const sig = (a: ArenaState) => JSON.stringify([a.b.units.map((u) => [u.uid, u.hp, u.pos.x, u.pos.y, a.info.get(u.uid)?.crossed, a.info.get(u.uid)?.wall]), a.heroes.map((h) => [h.gold, h.kills, h.cds]), a.bounds]), play = () => createArena({ hero: 'arae', seed: 78, auto: true, teams });
    const x = play(), y = play(); for (let i = 0; i < 6000; i++) { stepArena(x); stepArena(y); } expect(sig(y)).toBe(sig(x)); const z = fromText(toText(x)); for (let i = 0; i < 3000; i++) { stepArena(x); stepArena(z); } expect(sig(z)).toBe(sig(x));
    const d = shut(), e = fromText(toText(d.a)); expect(e.bounds.length).toBe(d.a.bounds.length); expect(posts(e).length).toBe(RING.posts); run(e, RING.sec + 0.2); expect(posts(e).length).toBe(0); expect(ringOf(e, e.heroes[0])).toBeNull();
  }, 60000);
  it('다섯 전장에서 컴퓨터가 네 스킬을 모두 쓰고, 결투장이 닫히며, 아무도 갇힌 채 남지 않는다', () => {
    const all = new Set<number>(), kinds = new Set<string>(); let shuts = 0;
    MAP_IDS.forEach((map, i) => { const a = createArena({ hero: 'arae', seed: 310 + i, auto: true, map, rule: RULE_KEYS[i % RULE_KEYS.length], teams }), met = new Set<number>(); while (a.b.time < 520 && !a.winner) { stepArena(a); for (const p of a.bounds) { kinds.add(p.kind); if (p.kind === 'ring' && p.foe !== null && !met.has(p.id)) { met.add(p.id); shuts++; } expect(a.b.time).toBeLessThan(p.until + 2); } if (!a.bounds.some((p) => p.kind === 'ring' && !p.gone)) expect(posts(a).length).toBe(0); for (const h of a.heroes) if (h.def.key === 'arae') for (const [n, c] of h.cds.entries()) if (c > 0) all.add(n); } });
    expect([...all].sort()).toEqual([0, 1, 2, 3]); for (const k of ['line', 'stone', 'push', 'ring']) expect(kinds.has(k), k).toBe(true); expect(shuts).toBeGreaterThan(3);
  }, 240000);
});
