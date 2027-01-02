import { describe, expect, it } from 'vitest';
import { FURROW, WALKGATE, SHOULDER, BESIDE, STOMP, beside, inLine, marchOf, rowWord, stompUp } from '../src/arena/row';
import { HALT, early, timid } from '../src/arena/rowai';
import { clearPath, root } from '../src/arena/links';
import { addUnit, bodyOf, cast, dist, hurt, isTroop, kindOf, stun, stunned, type ArenaState } from '../src/arena/rules';
import { createArena, grown } from './calmArena';
import { stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';
import { SKILL_SOUND } from '../src/arena/audio';
import { dangers } from '../src/arena/danger';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import { MAP_IDS } from '../src/arena/map';
import { aloft } from '../src/arena/trek';
import { commanderById } from '../src/data/registry';
import { WORDS } from '../src/arena/words';
import type { Vec2 } from '../src/engine/types';

/** 도르의 규칙: 줄 맞춰 서기와 스킬 넷 */
const near = (x: number, y: number, e = 0.02) => expect(Math.abs(x - y), `${x} ≈ ${y}`).toBeLessThan(Math.abs(y) * e + 0.5);
/** 둘레가 트인 자리: 오른쪽으로 길게 걸을 수 있다 */
const open = (): Vec2 => { for (let y = 300; y < 2400; y += 20) for (let x = 500; x < 2800; x += 40) { let ok = true; for (let i = -60; i <= 820 && ok; i += 20) for (const j of [-130, -60, 0, 60, 130]) if (!clearPath({ x: x + i, y: y + j })) { ok = false; break; } if (ok) return { x, y }; } return { x: 1200, y: 700 }; };
function duel(foe = 'velo', men = 0) {
  const a = createArena({ hero: 'dor', seed: 7, map: 'glacia', teams: { player: ['dor', 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } } as never) as ArenaState; a.nextWave = 1e9;
  for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; grown(a, o); } for (let i = 0; i < 10; i++) stepArena(a); a.b.units = a.b.units.filter((t) => !isTroop(kindOf(a, t)) && kindOf(a, t) !== 'beast' && kindOf(a, t) !== 'tower');
  const h = a.heroes[0], f = a.heroes[3], u = bodyOf(a, h)!, v = bodyOf(a, f)!, at = open(); u.pos = { ...at }; v.pos = { x: at.x + 100, y: at.y };
  for (const o of a.heroes) { const b = bodyOf(a, o)!; b.stats.maxHp = b.hp = 1e6; b.cooldown = 1e9; if (o !== h && o !== f) b.pos = { x: o.side === 'player' ? 120 : 3780, y: at.y + o.id * 20 }; }
  const put = (x: number, y: number, side: 'player' | 'enemy' = 'player') => addUnit(a, 'ug_shield', side, side === 'enemy' ? 'enemyAI' : 'allyAI', { x: at.x + x, y: at.y + y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 } as never, { hp: 1e6, atk: 0, cd: 9, range: 10, speed: 0, body: 8 });
  const row = Array.from({ length: men }, (_, i) => put(-20, (i % 2 ? 1 : -1) * (30 + 24 * i)));
  const run = (s: number) => { for (let i = 0; i < Math.round(s * 30); i++) { stepArena(a); u.cooldown = v.cooldown = 1e9; } }; run(0.07);
  return { a, h, f, u, v, run, put, row, at };
}
/** 그동안 한 걸음에 가장 많이 깎인 만큼 (저절로 차는 체력에 묻히지 않게) */
const worst = (run: (s: number) => void, v: { hp: number }, s: number) => { let d = 0; for (let i = 0; i < s * 30; i++) { const was = v.hp; run(1 / 30); d = Math.max(d, was - v.hp); } return d; };
const lost = (g: () => void, v: { hp: number }) => { const was = v.hp; g(); return was - v.hp; };

describe('도르: 줄 맞춰 서기', () => {
  it('곁의 우리 병사와 영웅 하나마다 덜 입고, 다섯에서 멎는다. 적과 먼 이는 세지 않는다', () => {
    const take = (n: number) => { const { a, h, u, v } = duel('velo', n); expect(h.row.n).toBe(n); return lost(() => hurt(a, u, 1000, { hero: 3, uid: v.uid }), u); }, t0 = take(0);
    const [t1, t5, t6] = [take(1), take(5), take(6)]; expect(t1).toBeLessThan(t0); near((t0 - t5) / (t0 - t1), 5, 0.02); near(t6, t5, 0.001);
    const d = duel('velo', 1), m = bodyOf(d.a, d.a.heroes[1])!; m.pos = { x: d.u.pos.x - 60, y: d.u.pos.y }; d.put(0, 60, 'enemy'); d.put(0, BESIDE.r + 40); d.run(0.07); expect(d.h.row.n).toBe(2); expect(beside(d.a, d.h, d.u).map((t) => t.uid)).toContain(m.uid);
  });
  it('둘이 모이면 1초마다 최대 체력의 몫만큼 차고, 하나뿐이면 차지 않는다. 최대 체력을 넘지 않는다', () => {
    const gain = (n: number) => { const d = duel('velo', n); d.u.hp = 5e5; d.run(3.05); return d.u.hp - 5e5; }, one = gain(1); near(gain(2) - one, 3 * BESIDE.heal * 1e6, 0.05); near(gain(0), one, 0.01); const { a, u, run } = duel('velo', 2); u.hp = 1e6 - 10; run(1.2); expect(u.hp).toBe(1e6);
    const d = duel('velo', 1); expect(rowWord(d.a, d.u)).toBe(''); expect(rowWord(a, u)).toBe('줄 맞춤'); for (const x of ['줄 맞춤', '어깨 맞대기']) expect(WORDS.some((l) => l[0] === x), x).toBe(true);
  });
});
describe('도르: 스킬', () => {
  it('발 구르기: 늦게 닿고 느려지게 한다. 곁의 하나마다 세지다가 정한 데서 멎는다', () => {
    const hit = (n: number) => { const { a, h, v, run } = duel('velo', n); cast(a, h, 0, v.pos); run(STOMP.late - 0.1); expect(v.hp).toBe(1e6); const d = worst(run, v, 0.2); expect(v.slowFactor).toBeCloseTo(1 - STOMP.slow, 5); return d; }, b = hit(0);
    near(hit(2) / b, 1 + STOMP.each * 2, 0.005); near(hit(6) / b, 1 + STOMP.most, 0.005); expect(stompUp(1)).toBeCloseTo(STOMP.each, 9);
  });
  it('어깨 맞대기: 병사와 줄을 지어 나아가며 앞의 적을 민다. 그동안 덜 입고, 끝나면 병사는 풀려난다', () => {
    const { a, h, u, v, run, row, at, put } = duel('velo', 4), mob = put(90, 40, 'enemy'), take = () => lost(() => hurt(a, u, 1000, { hero: 3, uid: v.uid }), u), soak = () => lost(() => hurt(a, row[0], 1000, { hero: 3, uid: v.uid }), row[0]), t0 = take(), s0 = soak(); cast(a, h, 1, { x: at.x + 300, y: at.y }); run(1); expect(marchOf(a, h)).toBeTruthy(); expect(row.every((t) => inLine(a, t))).toBe(true); expect(take()).toBeLessThan(t0 * 0.8); near(soak() / s0, 1 - SHOULDER.cut, 0.01); expect(rowWord(a, u)).toBe('어깨 맞대기');
    const ys = row.map((t) => Math.round(t.pos.y - u.pos.y)).sort((p, q) => p - q); expect(Math.min(...ys.slice(1).map((y, i) => y - ys[i]))).toBeGreaterThan(SHOULDER.gap * 0.8); for (const t of row) expect(Math.abs(t.pos.x - u.pos.x)).toBeLessThan(20);
    run(SHOULDER.late + SHOULDER.sec); expect(marchOf(a, h)).toBeNull(); near(u.pos.x - at.x, SHOULDER.speed * SHOULDER.sec, 0.06); expect(v.pos.x).toBeGreaterThan(u.pos.x + 20); expect(mob.pos.x).toBeGreaterThan(u.pos.x + 15); expect(row.some((t) => inLine(a, t))).toBe(false); expect(a.b.time).toBeGreaterThan(h.holdUntil - 0.1);
  });
  it('어깨 맞대기: 도르가 묶이면 멈추고, 발이 묶여 있으면 쓸 수 없다. 옆으로 비켜난 적은 밀리지 않는다', () => {
    const { a, h, u, v, run, at } = duel(); v.pos.y += SHOULDER.half + 60; const was = { ...v.pos }; cast(a, h, 1, { x: at.x + 300, y: at.y }); run(1); stun(a, u, 0.5); run(0.1); expect(marchOf(a, h)).toBeNull(); const x = u.pos.x; run(0.3); expect(u.pos.x).toBe(x); expect(dist(v.pos, was)).toBeLessThan(2);
    const d = duel(); root(d.a, d.u, 2); d.run(0.05); expect(cast(d.a, d.h, 1, { x: 9, y: 9 })).toBe(false); expect(d.h.cds[1]).toBe(0);
  });
  it('어깨 맞대기: 밀린 적은 한 번만 피해를 입고, 사람이 반대쪽으로 움직이면 멈춘다', () => {
    const { a, h, v, run, at } = duel('velo', 2); let n = 0, was = v.hp; cast(a, h, 1, { x: at.x + 300, y: at.y }); for (let i = 0; i < 60; i++) { run(1 / 30); if (v.hp < was - 20) n++; was = v.hp; } expect(n).toBe(1);
    expect(marchOf(a, h)).toBeTruthy(); h.move = { x: -1, y: 0 }; run(SHOULDER.back - 0.15); expect(marchOf(a, h)).toBeTruthy(); run(0.3); expect(marchOf(a, h)).toBeNull(); expect(h.holdUntil).toBeLessThanOrEqual(a.b.time);
  });
  it('컴퓨터 도르는 줄을 이끌다가도 체력이 모자라면 줄을 풀고, 혼자면 제 힘을 낮춰 본다', () => {
    const { a, h, u, run, at } = duel('velo', 3); h.ai = true; cast(a, h, 1, { x: at.x + 300, y: at.y }); run(0.5); expect(marchOf(a, h)).toBeTruthy(); u.hp = u.stats.maxHp * (HALT.hp - 0.05); run(0.1); expect(marchOf(a, h)).toBeNull();
    h.row.n = 0; expect(timid(h, 0)).toBeLessThan(1); expect(timid(h, 1)).toBe(1); expect(timid(a.heroes[1], 0)).toBe(1); expect(early(a.heroes[1])).toBe(0);
  });
  it('이랑 갈기: 꿰인 적을 띄우고, 솟은 땅은 남아 뒤늦게 밟은 적을 느리게만 한다', () => {
    const { a, h, v, run, at, put } = duel(), late = put(200, 260, 'enemy'); cast(a, h, 2, { x: at.x + 300, y: at.y }); expect(worst(run, v, FURROW.late + 0.25)).toBeGreaterThan(50); expect(stunned(a, v)).toBe(true); expect(aloft(a, v)).toBe(true); run(FURROW.up + 0.4); expect(v.lofted).toBeUndefined(); expect(stunned(a, v)).toBe(false); expect(v.slowFactor).toBeCloseTo(1 - FURROW.slow, 5);
    expect(late.hp).toBe(1e6); late.pos = { x: at.x + 200, y: at.y }; run(0.2); expect(late.hp).toBe(1e6); expect(late.slowFactor).toBeCloseTo(1 - FURROW.slow, 5); run(FURROW.sec); expect(a.rows.filter((p) => !p.gone)).toEqual([]); const t = a.b.time; expect(v.slowUntil).toBeLessThan(t + 0.5);
  });
  it('성문: 앞의 적을 끝까지 밀고 가서 닫히며 묶는다. 옆으로 비키면 밀리지 않는다', () => {
    const { a, h, v, run, at, put } = duel(), mob = put(160, WALKGATE.half + 50, 'enemy'), was = { ...mob.pos }; cast(a, h, 3, { x: at.x + 600, y: at.y }); run(WALKGATE.late + WALKGATE.sec * 0.9); expect(v.pos.x - at.x).toBeGreaterThan(WALKGATE.far * 0.8); expect(v.hp).toBe(1e6); expect(dist(mob.pos, was)).toBeLessThan(3);
    expect(worst(run, v, WALKGATE.sec * 0.1 + WALKGATE.shut + 0.1)).toBeGreaterThan(100); expect(stunned(a, v)).toBe(true); expect(mob.hp).toBe(1e6);
  });
  it('어디서 어느 쪽으로 밀어도 바위 속이나 싸움터 밖으로 밀려나지 않는다. 괴수와 포탑, 본진은 그대로다', () => {
    for (const map of MAP_IDS) { const a = createArena({ hero: 'dor', seed: 3, map, teams: { player: ['dor', 'velo', 'lennox'], enemy: ['velo', 'orr', 'velo'] } } as never) as ArenaState; a.nextWave = 1e9; for (const o of a.heroes) { o.ai = false; grown(a, o); } for (let i = 0; i < 10; i++) stepArena(a); const h = a.heroes[0], u = bodyOf(a, h)!, still = a.b.units.filter((t) => ['tower', 'beast'].includes(kindOf(a, t))).map((t) => [t, { ...t.pos }] as const);
      for (const o of a.heroes) { const b = bodyOf(a, o)!; b.stats.maxHp = b.hp = 1e7; b.cooldown = 1e9; }
      for (let n = 0; n < 12; n++) { const p = { x: 500 + n * 240, y: 400 + (n * 613) % 1500 }; if (!clearPath(p)) continue; u.pos = { ...p }; const w = n * 1.3; for (const o of a.heroes.slice(3)) { const b = bodyOf(a, o)!, q = { x: p.x + Math.cos(w) * (70 + o.id * 8), y: p.y + Math.sin(w) * (70 + o.id * 8) }; b.pos = clearPath(q) ? q : { ...p }; } h.cds.fill(0); cast(a, h, n % 2 ? 3 : 1, { x: p.x + Math.cos(w) * 300, y: p.y + Math.sin(w) * 300 });
        for (let i = 0; i < 130; i++) { stepArena(a); for (const o of a.heroes) { const b = bodyOf(a, o)!; b.hp = 1e7; b.cooldown = 1e9; } } for (const o of a.heroes.slice(3)) expect(clearPath(bodyOf(a, o)!.pos), `${map} ${n}`).toBe(true); expect(clearPath(u.pos), `${map} ${n} 도르`).toBe(true); }
      for (const [t, p] of still) if (kindOf(a, t) === 'tower') expect(dist(t.pos, p)).toBeLessThan(0.01); }
  }, 60000);
  it('적의 것은 위험 자리로 뜬다', () => { const { a, f, u, run } = duel('dor'); for (const [i, line] of [[0, false], [2, true], [3, true]] as const) { f.cds.fill(0); cast(a, f, i, { ...u.pos }); run(0.15); expect(dangers(a, u.pos).some((z) => !!z.to === line), `${i}`).toBe(true); run(1); } });
});
describe('도르: 글과 소리, 컴퓨터', () => {
  it('원작의 이름과 그림을 쓰고, 설명의 수가 규칙과 같고, 소리가 있다', () => {
    const c = commanderById.get('dor' as never)!, T = HEROES.dor, [s, m, f, g] = T.skills; expect(T.name).toBe(c.name); expect(HERO_KEYS).toContain('dor');
    const has = (text: string, ...l: string[]) => { for (const x of l) expect(text, x).toContain(x); }, pc = (v: number) => `${Math.round(v * 1000) / 10}%`;
    has(T.blurb, `반경 ${BESIDE.r} 안`, pc(BESIDE.cut), pc(BESIDE.cut * BESIDE.most), `${BESIDE.every}초마다`, pc(BESIDE.heal)); has(s.desc, `${STOMP.late}초 뒤`, `반경 ${s.size}`, `${STOMP.slowFor}초`, pc(STOMP.slow), pc(STOMP.each), pc(STOMP.most));
    has(m.desc, `${SHOULDER.sec}초`, pc(SHOULDER.cut), '여섯'); expect(SHOULDER.most).toBe(6); expect(m.range).toBe(SHOULDER.speed * SHOULDER.sec); has(f.desc, `${FURROW.late}초 뒤`, `${FURROW.up}초`, `${FURROW.sec}초`, pc(FURROW.slow)); expect(f.size).toBe(FURROW.half * 2); has(g.desc, `${WALKGATE.late}초 뒤`, `${WALKGATE.sec}초`, `${WALKGATE.far}을`, `반경 ${WALKGATE.r}`, `${WALKGATE.stun}초`); expect(g.size).toBe(WALKGATE.half * 2); expect(g.range).toBe(WALKGATE.far);
    for (const x of T.skills) { expect(SKILL_SOUND[x.id], x.id).toBeTruthy(); expect(c.skills.some((q) => q.id === x.id)).toBe(false); }
  });
  it('컴퓨터끼리 모든 스킬을 쓰고, 적 영웅 곁에서는 거의 늘 우리 편과 함께 있다. 저장한 판이 똑같이 이어진다', () => {
    const used = new Set<string>(); let fight = 0, lone = 0; for (const map of MAP_IDS.slice(0, 2)) { const a = createArena({ hero: 'dor', seed: 4, map, auto: true, teams: { player: ['dor', 'velo', 'lennox'], enemy: ['dor', 'halvar', 'orr'] } } as never) as ArenaState; while (a.b.time < 420 && !a.winner) { stepArena(a); for (const p of a.rows) used.add(p.kind); for (const h of a.heroes) if (h.def.key === 'dor') { const u = bodyOf(a, h); if (u && h.brain.mode === 'lane' && a.heroes.some((o) => { const v = o.side !== h.side ? bodyOf(a, o) : null; return v && dist(v.pos, u.pos) < 260; })) { fight++; if (!h.row.n) lone++; } } } }
    for (const k of ['stomp', 'march', 'furrow', 'gate']) expect(used.has(k), k).toBe(true); expect(fight).toBeGreaterThan(300); expect(lone / fight, '혼자 맞붙은 몫').toBeLessThan(0.3);
    const go = (a: ArenaState, s: number) => { for (let i = 0; i < s * 30; i++) stepArena(a); }, a = createArena({ hero: 'dor', seed: 5, auto: true } as never) as ArenaState; go(a, 100); const q = fromText(toText(a)); go(a, 20); go(q, 20); const of = (z: ArenaState) => z.heroes.map((h) => [h.row, h.kills, bodyOf(z, h)?.hp, bodyOf(z, h)?.pos]); expect(of(q)).toEqual(of(a)); expect(q.rows).toEqual(a.rows);
    const o = createArena({ hero: 'velo', seed: 5, auto: true } as never) as ArenaState; go(o, 5); delete (o as Partial<ArenaState>).rows; for (const h of o.heroes) delete (h as Partial<typeof h>).row; const z = fromText(toText(o)); go(z, 5); expect(z.rows).toEqual([]);
  }, 90000);
});
