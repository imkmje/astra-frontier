/** 사람 대신 손이 고르는 것: 누구를 치고, 어디로 다가가고, 짧게 누른 스킬이 누구에게 가나 */
import { describe, expect, it } from 'vitest';
import { REACHING, pickTarget } from '../src/arena/ai';
import { strikeVoid } from '../src/arena/castwhy';
import { skillNow } from '../src/arena/dread';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { ARENA_MISSION } from '../src/arena/map';
import { AWAY, addUnit, autoAim, bodyOf, cast, dist, give, guarded, inReach, kindOf, look } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { ArenaView } from '../src/arena/view';
import { blockedAt, clearLine, findPath, navOf } from '../src/engine/nav';
import type { UnitState, Vec2 } from '../src/engine/types';

const KEYS = Object.keys(HEROES) as HeroKey[], SOME: HeroKey[] = ['velo', 'lennox', 'janu', 'kshir', 'ironclad', 'muyoung', 'arae'];
/** 병사도 괴수도 없는 싸움터에 나만 선다 */
function stage(me: HeroKey, at: Vec2 = { x: 1500, y: 500 }) {
  const a = createArena({ hero: me, seed: 9, map: 'horizon', teams: { player: [me, me === 'velo' ? 'ion' : 'velo', me === 'lennox' ? 'ion' : 'lennox'], enemy: ['halvar', 'orr', 'bran'].map((k) => (k === me ? 'teres' : k)) } } as never);
  for (let i = 0; i < 5; i++) stepArena(a); a.nextWave = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.focus = null; give(a, o, 4000, 0); o.cds = [0, 0, 0, 0]; }
  const h = a.heroes[0], u = bodyOf(a, h)!; u.pos = { ...at }; u.facing = 0; u.targetUid = null; h.attack = true;
  a.heroes.slice(1).forEach((o) => { const v = bodyOf(a, o)!; v.pos = { x: o.side === 'player' ? 150 : 3850, y: 500 }; v.vel = { x: 0, y: 0 }; });
  /** 사거리 끝에서 gap 만큼 떨어진 자리 (dir 1 오른쪽, -1 왼쪽) */
  const off = (gap: number, r: number, dir = 1): Vec2 => ({ x: u.pos.x + dir * (u.stats.attackRange + u.radius + r + gap), y: u.pos.y });
  const unit = (p: Vec2, kind = 'melee', side: 'enemy' | 'player' = 'enemy') => addUnit(a, 'ug_shield', side, side === 'enemy' ? 'enemyAI' : 'allyAI', p, { kind, hero: null, armor: 0, xp: 0, gold: 0, splash: 0 } as never, { hp: 5000, atk: 0, cd: 9, range: 1, speed: 0, body: 9 } as never) as UnitState;
  const hero = (id: number, p: Vec2, fr = 1) => { const v = bodyOf(a, a.heroes[id])!; v.pos = { ...p }; v.hp = v.stats.maxHp * fr; return v; };
  const tower = () => { const t = a.b.units.find((x) => x.side === 'enemy' && kindOf(a, x) === 'tower' && !guarded(a, x))!; t.stats.attackDamage = 0; return t; };
  return { a, h, u, off, unit, hero, tower, pick: () => { look(a); return pickTarget(a, h, u, 170); } };
}

describe('공격을 누르고 서 있을 때 손 닿는 것을 두고 걸어가지 않는다', () => {
  it('포탑을 치는 중에 사거리 밖의 병사에게 가지 않는다: 모든 영웅', () => {
    for (const me of KEYS) for (const gap of [40, 120]) { const s = stage(me), t = s.tower(); s.u.pos = { x: t.pos.x - s.u.stats.attackRange - s.u.radius - t.radius + 5, y: t.pos.y }; const m = s.unit(s.off(gap, 9, -1)); expect(s.pick(), `${me} ${gap}`).toBe(t); m.pos = s.off(-10, 9, -1); expect(s.pick(), me).toBe(m); } // 병사도 닿으면 병사가 먼저다
  });
  it('괴수와 싸우는 중에 사거리 밖의 병사에게 가지 않는다. 잠자는 괴수 곁에서는 병사가 먼저다', () => {
    for (const me of SOME) {
      const s = stage(me); s.a.b.time = 200; stepArena(s.a); const w = s.a.b.units.find((x) => kindOf(s.a, x) === 'beast' && x.pos.x < 1900)!; s.a.b.units = s.a.b.units.filter((x) => x === w || kindOf(s.a, x) !== 'beast'); s.u.pos = { x: w.pos.x - 40, y: w.pos.y };
      const m = s.unit(s.off(30, 9, -1)), i = s.a.info.get(w.uid)!; i.rage = s.u.uid; expect(s.pick(), me).toBe(w); i.rage = null; expect(s.pick(), me).toBe(m);
    }
  });
  it('컴퓨터 영웅의 고르기는 그대로다', () => { const s = stage('velo'), t = s.tower(); s.u.pos = { x: t.pos.x - s.u.stats.attackRange - s.u.radius - t.radius + 5, y: t.pos.y }; const m = s.unit(s.off(40, 9, -1)); s.h.ai = true; expect(s.pick()).toBe(m); });
  it('따라잡지 못할 영웅을 쫓느라 곁의 병사를 두지 않는다. 멈춰 선 영웅에게는 다가간다', () => {
    for (const me of KEYS) {
      const s = stage(me), m = s.unit(s.off(-20, 9)), v = s.hero(3, s.off(30, 10)); s.u.targetUid = v.uid; expect(s.pick(), me).toBe(v);
      v.vel = { x: s.u.stats.moveSpeed, y: 0 }; expect(s.pick(), me).toBe(m); v.vel.x *= -1; expect(s.pick(), me).toBe(v);
      v.vel.x *= -1; v.hp = s.u.stats.attackDamage; expect(s.pick(), me).toBe(v); v.pos = s.off(REACHING.step + 20, 10); expect(s.pick(), me).toBe(m); // 곧 쓰러질 영웅은 한 걸음 더 쫓는다
    }
  });
  it('닿는 병사가 있으면 포탑이 나만 노릴 자리로 영웅을 쫓아 들어가지 않는다', () => {
    for (const me of KEYS) {
      const s = stage(me), t = s.tower(); s.u.pos = { x: t.pos.x - t.stats.attackRange - t.radius - s.u.radius - 4, y: t.pos.y }; const m = s.unit(s.off(-20, 9)), v = s.hero(3, s.off(50, 10)); expect(s.pick(), me).toBe(m);
      const pal = s.unit({ x: t.pos.x - 60, y: t.pos.y }, 'melee', 'player'); expect(s.pick(), me).toBe(v); pal.hp = 0; expect(s.pick(), me).toBe(m); // 대신 맞아 줄 병사가 있으면 들어간다
      v.hp = s.u.stats.attackDamage; expect(s.pick(), me).toBe(v);
    }
  });
});

describe('걸을 수 없거나 길이 막혔을 때', () => {
  const hits = (s: ReturnType<typeof stage>, t: UnitState, sec: number) => { let n = 0; for (let k = 0; k < sec * 30; k++) { const cd = s.u.cooldown; stepArena(s.a); if (s.u.cooldown > cd && s.u.targetUid === t.uid) n++; } return n; };
  it('아이언클레드의 공성 모드: 닿지 않는 영웅만 바라보며 놀지 않고 닿는 병사를 친다', () => {
    const s = stage('ironclad'); look(s.a); cast(s.a, s.h, 1, s.u.pos); for (let k = 0; k < 40; k++) stepArena(s.a); const m = s.unit(s.off(-20, 9)); s.hero(3, s.off(50, 10)); expect(hits(s, m, 5)).toBeGreaterThan(2);
  });
  it('발이 묶였을 때도 닿는 병사를 친다', () => { const s = stage('velo'), m = s.unit(s.off(-15, 9)); s.hero(3, s.off(50, 10)); s.a.info.get(s.u.uid)!.rootUntil = s.a.b.time + 9; expect(hits(s, m, 4)).toBeGreaterThan(2); });
  it('바위 너머의 병사에게 돌아서 다가간다', () => {
    stage('velo'); const nav = navOf(ARENA_MISSION)!; let spot: [Vec2, Vec2] | null = null;
    for (let y = 120; y < 900 && !spot; y += 20) for (let x = 700; x < 3300 && !spot; x += 20) {
      const p = { x, y }, q = { x: x + 170, y }; if (blockedAt(nav, p) || blockedAt(nav, q) || clearLine(nav, p, q)) continue; const w = findPath(nav, p, q); if (!w) continue; let l = 0, o: Vec2 = p; for (const v of w) { l += dist(o, v); o = v; } if (l > 300 || l < 180) continue;
      let c = { ...p }; for (let n = 0; n < 90; n++) { const d = dist(c, q) || 1, dx = (q.x - c.x) / d * 4, dy = (q.y - c.y) / d * 4, f = (X: number, Y: number) => !blockedAt(nav, { x: X, y: Y }); if (f(c.x + dx, c.y + dy)) c = { x: c.x + dx, y: c.y + dy }; else if (f(c.x + dx, c.y)) c.x += dx; else if (f(c.x, c.y + dy)) c.y += dy; } if (dist(c, q) > 95) spot = [p, q]; // 곧게 가면 걸리는 자리
    }
    expect(spot).not.toBeNull(); const s = stage('velo', spot![0]), m = s.unit(spot![1]); for (let k = 0; k < 150 && !inReach(s.u, m); k++) stepArena(s.a); expect(inReach(s.u, m)).toBe(true);
  });
  it('다가갈 영웅이 있으면 적이 없다고 알리지 않는다', () => { const s = stage('velo'); s.hero(3, s.off(200, 10)); look(s.a); expect(strikeVoid(s.a, s.h)).toBe(false); s.hero(3, s.off(260, 10)); look(s.a); expect(strikeVoid(s.a, s.h)).toBe(true); });
});

describe('짧게 누른 스킬', () => {
  const each = (f: (me: HeroKey, i: number, id: string) => void, ok: (s: (typeof HEROES)[HeroKey]['skills'][number]) => boolean) => { for (const me of KEYS) HEROES[me].skills.forEach((s, i) => { if (ok(s)) f(me, i, s.id); }); };
  /** 자리를 골라 피해를 주는 스킬. 타래의 갈고리는 괴수를 걸 수 없고 가장 가까운 영웅을 고르므로 뺀다 */
  const ball = (s: { id: string; aim: string; use?: string; dmg: number }) => s.aim === 'point' && !s.use && s.dmg > 0 && s.id !== 'hookline';
  it('가까운 포탑이나 허물보다 병사를 노린다', () => {
    each((me, i, id) => { for (const kind of ['tower', 'husk']) { const s = stage(me), R = skillNow(s.a, s.h, i).range, T = kind === 'tower' ? s.tower() : s.unit({ x: s.u.pos.x, y: s.u.pos.y + R * 0.4 }, 'husk'); s.u.pos = { x: T.pos.x, y: T.pos.y - R * 0.4 }; const m = s.unit({ x: T.pos.x, y: s.u.pos.y - R * 0.8 }); look(s.a); if (id === 'citadel') continue; expect(dist(autoAim(s.a, s.h, i), m.pos), `${me} ${id} ${kind}`).toBeLessThan(dist(autoAim(s.a, s.h, i), T.pos)); } }, ball);
  });
  it('싸우던 괴수를 두고 지나가는 병사에게 새지 않는다', () => {
    each((me, i, id) => { const s = stage(me); s.a.b.time = 200; stepArena(s.a); const w = s.a.b.units.find((x) => kindOf(s.a, x) === 'beast' && x.pos.x < 1900)!; s.a.b.units = s.a.b.units.filter((x) => x === w || kindOf(s.a, x) !== 'beast'); s.a.info.get(w.uid)!.rage = s.u.uid; s.u.targetUid = w.uid; s.u.pos = { x: w.pos.x - 80, y: w.pos.y }; const S = skillNow(s.a, s.h, i), m = s.unit({ x: s.u.pos.x - S.range * 0.7, y: s.u.pos.y }); look(s.a); if (dist(w.pos, m.pos) < S.size * 2) return; const p = autoAim(s.a, s.h, i); expect(dist(p, w.pos), `${me} ${id}`).toBeLessThan(dist(p, m.pos)); }, ball);
  });
  it('때리던 영웅에게 가고, 훨씬 약한 영웅이 있으면 그쪽으로, 마우스로 고른 상대가 있으면 언제나 그에게 간다', () => {
    let n = 0; each((me, i, id) => { const s = stage(me), v = s.hero(3, { x: s.u.pos.x + 60, y: s.u.pos.y }), o = s.hero(4, { x: s.u.pos.x - 60, y: s.u.pos.y - 200 }, 0.85); s.u.targetUid = v.uid; look(s.a); const S = skillNow(s.a, s.h, i); if (S.range < 215 || dist(v.pos, o.pos) < S.size * 2) return; n++; /* 둘을 함께 담을 수 있으면 함께 담는다 */ const near = (p: Vec2) => (dist(p, v.pos) < dist(p, o.pos) ? 'v' : 'o');
      expect(near(autoAim(s.a, s.h, i)), `${me} ${id}`).toBe('v'); o.hp = o.stats.maxHp * 0.15; expect(near(autoAim(s.a, s.h, i)), `${me} ${id}`).toBe('o'); expect(near(autoAim(s.a, s.h, i, v.uid)), `${me} ${id}`).toBe('v'); }, ball); expect(n).toBeGreaterThan(15);
  });
  it('이동 스킬: 스틱을 밀어 달아나는 중이면 그쪽으로 가고, 쫓는 중이거나 서 있으면 적에게 간다', () => {
    each((me, i, id) => { const s = stage(me), R = skillNow(s.a, s.h, i).range; if (id === 'waypost') return; s.hero(3, { x: s.u.pos.x + R * 0.6, y: s.u.pos.y }); look(s.a); const x = () => autoAim(s.a, s.h, i).x - s.u.pos.x;
      expect(x(), `${me} ${id} 섬`).toBeGreaterThan(0); s.h.move = { x: 1, y: 0 }; expect(x(), `${me} ${id} 쫓음`).toBeGreaterThan(0); s.h.move = { x: -1, y: 0 }; expect(x(), `${me} ${id} 달아남`).toBeLessThan(0);
      const w = Math.acos(AWAY.hero) - 0.2; s.h.move = { x: Math.cos(w), y: Math.sin(w) }; expect(x(), `${me} ${id} 비껴 걷기`).toBeGreaterThan(0); }, (s) => s.use === 'dash');
  });
  it('이동 스킬은 포탑으로 뛰어들지 않는다', () => { each((me, i, id) => { const s = stage(me), t = s.tower(), R = skillNow(s.a, s.h, i).range; s.u.pos = { x: t.pos.x - R * 0.8, y: t.pos.y }; s.u.facing = Math.PI; look(s.a); expect(autoAim(s.a, s.h, i).x, `${me} ${id}`).toBeLessThan(s.u.pos.x); }, (s) => s.use === 'dash'); });
  it('걸어가는 쪽에 놓는 것: 선로와 순례길', () => { for (const [me, id] of [['loco', 'rail'], ['viator', 'waypost']] as const) { const s = stage(me), i = HEROES[me].skills.findIndex((x) => x.id === id); s.hero(3, { x: s.u.pos.x + 150, y: s.u.pos.y }); look(s.a); s.h.move = { x: 0, y: -1 }; const p = autoAim(s.a, s.h, i); expect(p.y).toBeLessThan(s.u.pos.y - 100); expect(p.x).toBeCloseTo(s.u.pos.x); } });
  it('헬리아의 렌즈는 헬리아가 안에 서게, 린네아의 성소는 막 맞은 우리 편이 안에 들게 놓는다', () => {
    const s = stage('helia'), i = HEROES.helia.skills.findIndex((x) => x.id === 'lens'), r = HEROES.helia.skills[i].size; s.hero(3, { x: s.u.pos.x + 260, y: s.u.pos.y }); look(s.a); const p = autoAim(s.a, s.h, i); expect(dist(p, s.u.pos)).toBeLessThan(r - 40); expect(p.x).toBeGreaterThan(s.u.pos.x);
    const q = stage('linnea'), k = HEROES.linnea.skills.findIndex((x) => x.id === 'icesanctum'), pal = q.hero(1, { x: q.u.pos.x - 200, y: q.u.pos.y }, 0.4); q.hero(3, { x: q.u.pos.x + 150, y: q.u.pos.y }); look(q.a); expect(dist(autoAim(q.a, q.h, k), q.u.pos)).toBeLessThan(110); q.a.heroes[1].lastHurt = q.a.b.time; expect(dist(autoAim(q.a, q.h, k), pal.pos)).toBeLessThan(110);
  });
});

describe('마우스로 고른 상대', () => {
  /** 그리는 부분 없이 조작만 */
  const hand = (s: ReturnType<typeof stage>) => Object.assign(Object.create(ArenaView.prototype), { a: s.a, stick: { x: 0, y: 0 }, attackHeld: false, attackUntil: -9, prey: null, walkTo: null, work: null, siege: false, later: null, twice: null }) as { prey: number | null; steer(): { move: Vec2; attack: boolean }; quickCast(i: number): boolean };
  it('짧게 누른 스킬도 그 상대에게 간다', () => { const s = stage('charon'), v = s.hero(3, { x: s.u.pos.x + 200, y: s.u.pos.y }), o = s.hero(4, { x: s.u.pos.x - 200, y: s.u.pos.y }, 0.2), g = hand(s); look(s.a); g.prey = v.uid; expect(g.quickCast(0)).toBe(true); expect(Math.cos(s.u.facing)).toBeGreaterThan(0.9); expect(o.hp).toBeGreaterThan(0); });
  it('발이 묶여 다가갈 수 없으면 닿는 적을 친다', () => { const s = stage('velo'), v = s.hero(3, s.off(80, 10)), g = hand(s); s.unit(s.off(-15, 9)); look(s.a); g.prey = v.uid; expect(g.steer()).toMatchObject({ attack: false }); expect(g.steer().move.x).toBeGreaterThan(0.9); s.a.info.get(s.u.uid)!.rootUntil = s.a.b.time + 2; expect(g.steer()).toEqual({ move: { x: 0, y: 0 }, attack: true }); expect(g.prey).toBe(v.uid); });
});
