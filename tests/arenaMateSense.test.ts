import { describe, expect, it } from 'vitest';
import { SINK, STEADY, WELL, enemyTowerAt, think } from '../src/arena/ai';
import { MATES } from '../src/arena/mates';
import { ARENA_MISSION, CAMPS, MAP, laneY, type MapId } from '../src/arena/map';
import { bodyOf, inReach, kindOf, towersOf, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { blockedAt, navOf } from '../src/engine/nav';
import type { HeroKey } from '../src/arena/heroes';
import type { UnitState, Vec2 } from '../src/engine/types';

/** 여섯 영웅만 세운 판 (우리 셋, 적 셋). null 이면 쓰러져 60초 뒤에 나온다. 병사는 없다 */
function set(at: Array<Vec2 | null>, us: HeroKey[] = ['velo', 'lennox', 'halvar'], map: MapId = 'horizon'): ArenaState {
  const a = createArena({ hero: us[0], seed: 4, auto: true, map, teams: { player: us, enemy: ['bran', 'ion', 'canon'] } }); stepArena(a); a.nextWave = 1e9;
  a.heroes.forEach((h, i) => { const p = at[i]; h.level = 8; h.gold = 0; if (!p) { a.b.units = a.b.units.filter((u) => u.uid !== h.uid); h.uid = null; h.respawnAt = a.b.time + 60; return; } const u = bodyOf(a, h)!; u.pos = { ...p }; u.stats = { ...u.stats, maxHp: 1500 }; u.hp = 1500; h.brain.think = 0; });
  return all(a);
}
/** 모두가 모두를 본다 */
function all(a: ArenaState): ArenaState { a.vis.player = a.vis.enemy = new Set(a.b.units.map((u) => u.uid)); a.visAt = 1e9; return a; }
const P = (x: number, y = 500): Vec2 => ({ x, y }), at = (a: ArenaState, i: number): UnitState => bodyOf(a, a.heroes[i])!;
/** 그 영웅만 생각하게 하고 몇 초를 흘린다. 0.2초마다의 자리를 돌려준다 */
function live(a: ArenaState, i: number, sec: number, each?: () => void): Vec2[] {
  const out: Vec2[] = []; a.heroes.forEach((h, k) => { if (k !== i) h.ai = false; }); for (let n = 0; n < sec * 30; n++) { a.vis.player = a.vis.enemy = new Set(a.b.units.map((u) => u.uid)); each?.(); stepArena(a); if (n % 6 === 0) out.push({ ...at(a, i).pos }); } return out;
}
/** 걷다가 되돌아선 횟수 */
function turns(l: Vec2[]): number { let n = 0, last: Vec2 | null = null; for (let k = 1; k < l.length; k++) { const x = l[k].x - l[k - 1].x, y = l[k].y - l[k - 1].y, d = Math.hypot(x, y); if (d < 4) continue; if (last && (x * last.x + y * last.y) / d < -0.5) n++; last = { x: x / d, y: y / d }; } return n; }
/** 병사 하나를 세운다 (판에서 하나를 얻어 옮긴다) */
function troop(a: ArenaState, side: 'player' | 'enemy', p: Vec2): UnitState { a.nextWave = a.b.time; stepArena(a); a.nextWave = 1e9; const l = a.b.units.filter((u) => ['melee', 'ranged', 'siege'].includes(kindOf(a, u)) && a.b.time - 0.1 < a.b.time && u.pos.x !== -1), t = l.find((u) => u.side === side)!; a.b.units = a.b.units.filter((u) => u === t || !l.includes(u)); t.pos = { ...p }; all(a); return t; }

describe('떨지 않는 걸음', () => {
  it('기다리는 자리에서는 천천히 거닐 뿐 오락가락하지 않고, 적 쪽으로 나서지 않는다. 루엔은 가만히 선다', () => {
    const a = set([P(1590, 405), null, null, null, null, null]), l = live(a, 0, 12); expect(turns(l)).toBeLessThan(5); expect(Math.max(...l.map((p) => p.x))).toBeLessThan(1625);
    const far = Math.max(...l.map((p) => Math.hypot(p.x - l[0].x, p.y - l[0].y))); expect(far).toBeGreaterThan(15); expect(far).toBeLessThan(160);
    const step = Math.max(...l.slice(5).map((p, k) => Math.hypot(p.x - l[k + 4].x, p.y - l[k + 4].y))); expect(step).toBeLessThan(at(a, 0).stats.moveSpeed * 0.2 * 0.7);
    const b = set([P(1590, 405), null, null, null, null, null], ['ruen', 'lennox', 'halvar']), r = live(b, 0, 8).slice(10); expect(Math.max(...r.map((p) => Math.hypot(p.x - r[0].x, p.y - r[0].y)))).toBeLessThan(6);
  });
  it('우리 포탑에 가로막힌 자리로는 거닐지 않는다 (포탑을 밀며 서 있지 않는다)', () => {
    const a = set([P(1600), null, null, null, null, null], ['velo', 'lennox', 'halvar'], 'sylvan'), t = towersOf(a, 'player').sort((p, q) => q.pos.x - p.pos.x)[0]; at(a, 0).pos = P(t.pos.x + 49, t.pos.y + 22); let push = 0;
    live(a, 0, 20, () => { const u = at(a, 0), h = a.heroes[0], d = Math.hypot(t.pos.x - u.pos.x, t.pos.y - u.pos.y); if (d < t.radius + u.radius + 3 && h.move.x * (t.pos.x - u.pos.x) + h.move.y * (t.pos.y - u.pos.y) > 0.2 * d) push++; }); expect(push).toBeLessThan(15);
  });
  it('이길 수 없는 적 앞에서는 다가섰다 물러섰다 하지 않는다', () => {
    const a = set([P(1600), P(1650, 800), P(1650, 850), P(2030), P(2040, 560), P(2040, 440)]); at(a, 0).hp = 900; for (const i of [1, 2]) at(a, i).hp = 60; a.heroes.forEach((h) => { h.cds = [9, 9, 9, 9]; });
    const l = live(a, 0, 5, () => { for (const i of [3, 4, 5]) { at(a, i).pos = P(at(a, 0).pos.x + 340, 440 + (i - 3) * 60); } }); expect(turns(l)).toBeLessThan(4);
  });
  it('방금 비켜난 바닥 예고로 곧장 되돌아 들어가지 않는다', () => {
    const a = set([P(1000), null, null, null, null, null]), h = a.heroes[0]; think(a, h); expect(h.move.x).toBeGreaterThan(0.5);
    h.brain.duck = { x: -1, y: 0, at: a.b.time }; h.brain.think = 0; think(a, h); expect(h.move).toEqual({ x: 0, y: 0 });
    h.brain.duck.at = a.b.time - STEADY.duck - 0.01; h.brain.think = 0; think(a, h); expect(h.move.x).toBeGreaterThan(0.5);
  });
  it('적 포탑 아래에서 나오다 바위에 막히면 밀고 서 있지 않고 돌아서 나온다', () => {
    const a = set([P(2720, 255), null, null, null, null, null]), h = a.heroes[0], nav = navOf(ARENA_MISSION)!; let bad = 0, n = 0;
    // 싸움터 곳곳에서 여덟 쪽으로 걷게 해 본다: 앞이 막히지 않은 쪽을 고른다
    for (let x = 100; x < 3800; x += 90) for (let y = 70; y < 940; y += 45) { if (blockedAt(nav, { x, y })) continue; at(a, 0).pos = P(x, y); h.brain.think = 0; think(a, h); const l = Math.hypot(h.move.x, h.move.y); if (l < 0.1) continue; n++; if (blockedAt(nav, { x: x + h.move.x / l * 14, y: y + h.move.y / l * 14 })) bad++; }
    expect(n).toBeGreaterThan(300); expect(bad).toBe(0);
    at(a, 0).pos = P(2720, 255); const l = live(a, 0, 2); expect(Math.max(...l.map((p) => Math.hypot(p.x - 2720, p.y - 255)))).toBeGreaterThan(60);
  });
  it('적 영웅이 가까우면 곧바로 되돌아선다', () => { const a = set([P(1000), null, null, P(1330), null, null]), h = a.heroes[0]; h.brain.want = { x: h.id, y: 0, at: 0, seen: a.b.time }; h.brain.want.x = 1; at(a, 0).hp = 500; think(a, h); expect(h.move.x).toBeLessThan(-0.3); });
});

describe('할 일을 두고 서 있지 않는다', () => {
  it('도우러 가는 길에 적 포탑의 사거리를 가로지르지 않고 둘레로 돌아간다', () => {
    const a = set([P(2000), null, null, null, null, null]), t = towersOf(a, 'enemy').sort((p, q) => p.pos.x - q.pos.x)[0], h = a.heroes[0]; at(a, 0).pos = P(t.pos.x - 330, t.pos.y - 40); const to = P(t.pos.x + 80, t.pos.y - 390); let under = false;
    const l = live(a, 0, 4, () => { h.brain.aid = { ...to, at: a.b.time }; if (enemyTowerAt(a, h, at(a, 0).pos, 0)) under = true; }); expect(under).toBe(false); expect(turns(l)).toBeLessThan(4); expect(Math.hypot(l.at(-1)!.x - to.x, l.at(-1)!.y - to.y)).toBeLessThan(250);
  });
  it('멀리서 치는 동료는 적 포탑 아래의 영웅을 포탑이 닿지 않는 자리에서만 친다. 손발이 맞지 않는 보통의 적은 하지 않는다', () => {
    const shot = (enemy: boolean) => { const us: HeroKey[] = ['teres', 'lennox', 'halvar'], a = createArena({ hero: 'bran', seed: 4, auto: false, map: 'horizon', teams: enemy ? { player: ['bran', 'ion', 'canon'], enemy: us } : { player: us, enemy: ['bran', 'ion', 'canon'] } }); stepArena(a); a.nextWave = 1e9;
      const k = enemy ? 3 : 0, v = enemy ? 0 : 3, side = enemy ? 'enemy' : 'player', d = enemy ? -1 : 1; a.heroes.forEach((h, i) => { h.level = 8; h.gold = 0; if (i !== k && i !== v) { a.b.units = a.b.units.filter((u) => u.uid !== h.uid); h.uid = null; h.respawnAt = a.b.time + 60; } h.ai = i === k; });
      const t = towersOf(a, enemy ? 'player' : 'enemy').sort((p, q) => (p.pos.x - q.pos.x) * d)[0]; at(a, k).pos = P(t.pos.x - 480 * d); const u = at(a, v); u.pos = P(t.pos.x - 200 * d); u.stats = { ...u.stats, maxHp: 1500, moveSpeed: 0, attack: 1 }; u.hp = 600; let under = false, hit = false; a.heroes[k].cds = [9, 9, 9, 9]; a.heroes[v].cds = [99, 99, 99, 99];
      for (let n = 0; n < 150; n++) { all(a); stepArena(a); if (enemyTowerAt(a, a.heroes[k], at(a, k).pos, 0)) under = true; if (a.heroes[k].lastHit > 0) hit = true; } void side; return { under, hit }; };
    expect(shot(false)).toEqual({ under: false, hit: true }); expect(shot(true).hit).toBe(false);
  });
  it('여럿이 보여도, 함께 싸우면 해볼 만한 우리 편이 곁에 있으면 물러나지 않고 도우러 간다', () => {
    const a = set([P(1750), P(2000, 700), P(2040, 700), P(2130, 700), P(2160, 700), null]); a.heroes[1].lastHurt = a.b.time; for (const i of [3, 4]) at(a, i).hp = 1100; a.heroes[2].lastHurt = a.heroes[2].lastHit = -99; const h = a.heroes[0]; think(a, h); expect(h.brain.aid).toBeTruthy(); expect(h.move.x).toBeGreaterThan(0.3); expect(h.move.y).toBeGreaterThan(0.3);
    // 적이 한순간 안 보여도 마음을 지키고, 오래 안 보이면 놓는다
    a.vis.player = new Set(a.b.units.filter((v) => v.side === 'player').map((v) => v.uid)); h.brain.think = 0; think(a, h); expect(h.move.y).toBeGreaterThan(0.3); const goal = { ...h.brain.aid! }; a.b.time += MATES.keep + 0.1; h.brain.think = 0; think(a, h); { const x = goal.x - at(a, 0).pos.x, y = goal.y - at(a, 0).pos.y; expect((x * h.move.x + y * h.move.y) / Math.hypot(x, y)).toBeLessThan(0.95); }
  });
  it('괴수를 잡으러 나선 뒤에는 적이 멀찍이 보인다고 그만두지 않는다. 몸을 사릴 때는 선 너머의 괴수를 두고 간다', () => {
    const n = 0, c = CAMPS[n].pos, go = (d: number, mates = true) => { const a = set([mates ? P(1300, 480) : null, mates ? P(1350, 480) : null, P(c.x - 100, c.y + 60), P(c.x - 100 + d, c.y + 60), null, null]); a.camps[n].left = 2; { const f = at(a, 3); f.stats = { ...f.stats, maxHp: 6000, attack: 200 }; f.hp = 6000; } const h = a.heroes[2]; h.brain.hunt = n; think(a, h); return h.brain.hunt; };
    expect(go(520)).toBe(n); expect(go(400)).toBeNull();
    const a = set([null, null, P(1540, 300), P(3500), P(3500, 560), P(3500, 440)]), g = CAMPS.findIndex((x) => x.kind === 'giant'), h = a.heroes[2]; a.camps[g].left = 1; h.brain.hunt = g; think(a, h); expect(h.brain.hunt).toBeNull();
  });
  it('별다리 장치에 함께 선 둘은 자리를 맞바꾸지 않는다', () => {
    const a = set([P(0, 0), null, null, null, null, null], ['velo', 'lennox', 'halvar'], 'stellar'), D = MAP.skyway!; expect(D).toBeTruthy(); const b = set([P(D.at.x - 46, D.at.y - 48), P(D.at.x - 46, D.at.y + 48), P(600, laneY(0, 600)), null, null, null], ['velo', 'lennox', 'halvar'], 'stellar'); b.skyway!.phase = 'awake';
    const l: Vec2[][] = [[], []]; for (let k = 0; k < 90; k++) { all(b); stepArena(b); if (k % 6 === 0) for (const i of [0, 1]) l[i].push({ ...at(b, i).pos }); } for (const q of l) expect(turns(q)).toBeLessThan(2); void a;
  });
  it('적이 모두 비었고 적의 본진이 드러났으면, 본진 곁에서 물건을 사러 돌아서지 않는다', () => {
    const shop = (open: boolean) => { const a = set([P(3100, 100), null, null, null, null, null]); if (open) a.b.units = a.b.units.filter((u) => !(kindOf(a, u) === 'tower' && u.side === 'enemy')); for (const h of a.heroes.slice(3)) h.respawnAt = a.b.time + 4; all(a); const h = a.heroes[0]; h.gold = 1900; think(a, h); return h.brain.shop; };
    { const a = set([null, null, P(3100, 850), null, null, null]), c = CAMPS.findIndex((x) => x.kind === 'acid' && x.pos.x > 2000), h = a.heroes[2]; a.b.units = a.b.units.filter((u) => !(kindOf(a, u) === 'tower' && u.side === 'enemy')); for (const f of a.heroes.slice(3)) f.respawnAt = a.b.time + 4; all(a); a.camps[c].left = 1; h.brain.hunt = c; think(a, h); expect(h.brain.hunt).toBeNull(); }
    expect(shop(true)).toBe(false); expect(shop(false)).toBe(true);
  });
});

describe('체력이 돌아왔으면 돌아서고, 쓰러지기 전에 궁극기를 쓴다', () => {
  const back = (hp: number, more: (a: ArenaState) => void = () => {}) => { const a = set([P(1600), null, null, null, null, null]), h = a.heroes[0]; at(a, 0).hp = 1500 * hp; h.lastHurt = a.b.time - 10; h.brain.mode = 'retreat'; more(a); think(a, h); return { mode: h.brain.mode, call: h.recallAt > 0 }; };
  it('물러나던 길에 체력이 넉넉히 돌아왔으면 귀환을 거두고 싸움터로 돌아선다', () => {
    expect(back(WELL.hp + 0.05)).toEqual({ mode: 'lane', call: false }); expect(back(WELL.hp - 0.05).mode).toBe('retreat');
    expect(back(0.8, (a) => { a.heroes[0].recallAt = a.b.time + 4; }), '귀환을 막 시작했다').toEqual({ mode: 'lane', call: false });
  });
  it('거의 다 돌아왔거나, 살 돈이 모였거나, 앞의 적이 더 세거나, 방금 맞았으면 마저 돌아간다', () => {
    expect(back(0.8, (a) => { a.heroes[0].recallAt = a.b.time + 1; })).toEqual({ mode: 'retreat', call: true }); expect(back(0.8, (a) => { a.heroes[0].gold = WELL.gold; }).mode).toBe('retreat');
    expect(back(0.8, (a) => { a.heroes[0].brain.shop = true; }).mode).toBe('retreat'); expect(back(0.8, (a) => { a.heroes[0].lastHurt = a.b.time - 0.3; }).mode).toBe('retreat'); expect(back(0.8, (a) => { at(a, 0).pos = P(500); }).mode, '쉼터 곁').toBe('retreat');
    const a = set([P(1600), null, null, P(1900), P(1950, 560), null]), h = a.heroes[0]; at(a, 0).hp = 1200; h.lastHurt = a.b.time - 10; h.brain.mode = 'retreat'; think(a, h); expect(h.brain.mode).toBe('retreat');
  });
  /** 멀쩡한 적 하나와 맞붙은 영웅이 궁극기를 쓰는가 (다른 스킬은 쉬는 중) */
  const ult = (k: HeroKey, hp: number, hurt: number, foe = 1, d = 120, more: (a: ArenaState) => void = () => {}) => { const a = set([P(1700), null, null, P(1700 + d), null, null], [k, 'lennox', 'halvar']), h = a.heroes[0]; at(a, 0).hp = 1500 * hp; at(a, 3).hp = 1500 * foe; h.cds = [9, 9, 9, 0]; h.lastHurt = a.b.time - hurt; h.brain.castAt = 0; more(a); think(a, h); return h.cds[3] > 0; };
  it('여럿이 모일 때까지 아끼던 궁극기도, 맞고 있고 체력이 반 아래면 적 하나에게 쓴다', () => {
    for (const k of ['ion', 'velo', 'fornax', 'orr', 'canon'] as const) { expect(ult(k, 1, 0.3), `${k} 멀쩡할 때`).toBe(false); expect(ult(k, SINK.hp - 0.05, 0.3), `${k} 쓰러질 참`).toBe(true); expect(ult(k, SINK.hp - 0.05, SINK.hurt + 0.5), `${k} 맞지 않는다`).toBe(false); }
    expect(ult('zarkan', 1, 0.3)).toBe(false); expect(ult('zarkan', 0.45, 0.3)).toBe(true); expect(ult('teres', 1, 0.3)).toBe(false); expect(ult('teres', 0.45, 0.3)).toBe(true);
    const out = (a: ArenaState) => { a.hatch.push({ hero: 0, side: 'player', kind: 'swarm', id: 9999, pos: P(1800), r: 100, born: a.b.time - 3, until: a.b.time + 3 } as never); }; // 볼코바: 드론을 내보낸 동안에는 궁극기를 아낀다
    expect(ult('volkova', 0.45, 0.3, 1, 120, out)).toBe(true); expect(ult('volkova', 0.45, SINK.hurt + 0.5, 1, 120, out)).toBe(false);
  });
  it('물러나는 중에 멀리서 쏘며 쫓아오는 적에게도 쓰고, 닿는 적이 없으면 헛되이 쓰지 않는다', () => {
    expect(ult('canon', 0.2, 0.3, 1, 340)).toBe(true); expect(ult('ion', 0.45, 0.3, 1, 400)).toBe(false); expect(ult('fornax', 0.45, 0.3, 1, 400)).toBe(false);
  });
});
