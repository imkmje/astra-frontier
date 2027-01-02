/** 처음 하는 사람의 손: 바위에 걸리지 않고 걷기, 눌러도 안 되는 까닭, 처음에 좋은 영웅, 신호의 뜻, 결과 화면을 못 보고 넘기지 않기 */
import { describe, expect, it } from 'vitest';
import { HomeWatch, homeBlock, strikeVoid } from '../src/arena/castwhy';
import { CLASS_KEYS } from '../src/arena/classes';
import { FIRSTS, FIRST_KEYS, heroFor, isNew } from '../src/arena/firsts';
import { Guide } from '../src/arena/guide';
import { HEROES, HERO_KEYS, type HeroKey } from '../src/arena/heroes';
import { ARENA_MISSION, CORE_POS, MAP_H, MAP_IDS, MAP_W, TOWER_POS } from '../src/arena/map';
import { deadTip } from '../src/arena/mystate';
import { originalOf } from '../src/arena/originals';
import { SETTLE, settle } from '../src/arena/Result';
import { bodyOf, deathReport, look, ourRounds, recall } from '../src/arena/rules';
import { alikes } from '../src/arena/shoptalk';
import { ITEMS, itemById } from '../src/arena/items';
import { inView } from '../src/arena/shy';
import { TOWER, createArena, stepArena } from '../src/arena/sim';
import { SIGNALS, SIGNAL_KEYS } from '../src/arena/signals';
import { Skirter, sidle } from '../src/arena/skirt';
import { blockedAt, navOf } from '../src/engine/nav';
import { edgeRails } from '../src/render3d/field/plaza';
import { S } from '../src/render3d/terrain3d';

const quiet = (map: (typeof MAP_IDS)[number] = 'horizon') => { const a = createArena({ hero: 'velo', seed: 4, map }); a.nextWave = 1e9; for (const h of a.heroes) h.ai = false; stepArena(a); const h = a.heroes[0]; return { a, h, u: bodyOf(a, h)! }; };

describe('바위 돌아가기', () => {
  it('전에 걸려 멈추던 자리에서, 밀던 쪽으로 계속 나아간다', () => {
    const { a, h, u } = quiet(); const k = new Skirter(), go = (f: boolean, dir: { x: number; y: number }, sec: number) => { for (let i = 0; i < sec * 60; i++) { h.move = f ? k.turn(navOf(ARENA_MISSION), u.pos, dir, MAP_W, MAP_H) : dir; stepArena(a); } };
    u.pos = { x: 1183, y: 760 }; go(false, { x: 1, y: 0 }, 2); expect(Math.abs(u.pos.x - 1183)).toBeLessThan(20); go(true, { x: 1, y: 0 }, 3); expect(u.pos.x).toBeGreaterThan(1400);
  });
  it('어느 전장에서든 바위에 닿아 멈추는 일이 크게 준다', () => {
    let hit = 0, old = 0, now = 0;
    for (const map of MAP_IDS) {
      quiet(map); const nav = navOf(ARENA_MISSION)!, free = (x: number, y: number) => x > 30 && y > 40 && x < MAP_W - 30 && y < MAP_H - 40 && !blockedAt(nav, { x, y });
      const run = (x: number, y: number, d: { x: number; y: number }, turn: boolean) => { const k = new Skirter(); let p = { x, y }, touch = false, q = p; for (let i = 0; i < 110; i++) { if (i === 80) q = p; const m = turn ? k.turn(nav, p, d, MAP_W, MAP_H) : d, nx = p.x + m.x * 3, ny = p.y + m.y * 3; if (!free(p.x + d.x * 3, p.y + d.y * 3)) touch = true; if (free(nx, ny)) p = { x: nx, y: ny }; else if (free(nx, p.y)) p = { x: nx, y: p.y }; else if (free(p.x, ny)) p = { x: p.x, y: ny }; } return { p, touch, stuck: Math.hypot(p.x - q.x, p.y - q.y) < 24 }; };
      for (let x = 260; x < MAP_W - 260; x += 170) for (let y = 160; y < MAP_H - 160; y += 170) if (free(x, y)) for (let k = 0; k < 8; k++) { const w = k * Math.PI / 4 + 0.1, d = { x: Math.cos(w), y: Math.sin(w) }, a = run(x, y, d, false); if (!a.touch || a.p.x < 60 || a.p.x > MAP_W - 60 || a.p.y < 80 || a.p.y > MAP_H - 80) continue; hit++; if (a.stuck) old++; if (run(x, y, d, true).stuck) now++; }
    }
    expect(hit).toBeGreaterThan(200); expect(old).toBeGreaterThan(hit * 0.06); expect(now, `${hit} ${old} ${now}`).toBeLessThan(old / 3);
  });
  it('우리 본진과 포탑 한가운데를 향해 곧장 밀어도 멈추지 않고 돌아 나간다. 비켜 밀 때도 늦지 않다', () => {
    for (const map of MAP_IDS) for (const core of [true, false]) for (const w of [0, 1, 2, 3]) for (const off of [0, 4]) for (const on of [true, false]) {
      const { a, h, u } = quiet(map), nav = navOf(ARENA_MISSION), k = new Skirter(), d = { x: Math.round(Math.cos(w * Math.PI / 2)), y: Math.round(Math.sin(w * Math.PI / 2)) }, C = core ? CORE_POS.player : TOWER_POS.player[0], along = () => (u.pos.x - C.x) * d.x + (u.pos.y - C.y) * d.y;
      u.pos = { x: C.x - d.x * 140 - d.y * off, y: C.y - d.y * 140 + d.x * off }; if (blockedAt(nav!, u.pos)) continue; let i = 0; for (; i < 120 && along() < 60; i++) { const m = k.turn(nav, u.pos, d, MAP_W, MAP_H); h.move = on ? sidle(u.pos, m, ourRounds(a, u)) : m; stepArena(a); }
      if (on) expect(along(), `${map} ${w} ${off} ${JSON.stringify(u.pos)}`).toBeGreaterThanOrEqual(60); else if (!off && w % 2 && core) expect(along(), `전에는 멈췄다 ${map}`).toBeLessThan(0);
    }
    expect(sidle({ x: 0, y: 0 }, { x: 1, y: 0 }, [{ x: 200, y: 0, r: 90 }])).toEqual({ x: 1, y: 0 }); expect(sidle({ x: 0, y: 0 }, { x: -1, y: 0 }, [{ x: 80, y: 0, r: 90 }])).toEqual({ x: -1, y: 0 });
  });
  it('앞이 트였으면 민 방향 그대로이고, 길이는 늘 1이다', () => {
    quiet(); const nav = navOf(ARENA_MISSION); expect(new Skirter().turn(nav, { x: 1500, y: 500 }, { x: 1, y: 0 }, MAP_W, MAP_H)).toEqual({ x: 1, y: 0 });
    const d = new Skirter().turn(nav, { x: 1183, y: 760 }, { x: 1, y: 0 }, MAP_W, MAP_H); expect(Math.hypot(d.x, d.y)).toBeCloseTo(1); expect(d).not.toEqual({ x: 1, y: 0 });
  });
});

describe('눌러도 안 되는 까닭', () => {
  it('귀환을 못 할 때마다 까닭이 있고, 까닭이 없으면 정말로 시작된다', () => {
    const { a, h, u } = quiet(); expect(homeBlock(a, h)).toContain('이미 쉼터'); expect(recall(a, h)).toBe(false);
    u.pos = { x: 1500, y: 500 }; h.lastHurt = a.b.time - 0.5; expect(homeBlock(a, h)).toContain('피해를 입는 동안'); expect(recall(a, h)).toBe(false);
    h.lastHurt = a.b.time - 3; expect(homeBlock(a, h)).toBe(''); expect(recall(a, h)).toBe(true); expect(homeBlock(a, h)).toBe('');
  });
  it('귀환이 끊긴 까닭을 한 번만 말하고, 다 돌아왔으면 말하지 않는다', () => {
    const { a, h, u } = quiet(), w = new HomeWatch(); u.pos = { x: 1500, y: 500 }; h.lastHurt = -9; const call = () => { h.move = { x: 0, y: 0 }; h.recallAt = 0; recall(a, h); expect(w.step(a)).toBe(''); };
    call(); h.move = { x: 1, y: 0 }; stepArena(a); expect(w.step(a)).toContain('움직여서'); expect(w.step(a)).toBe('');
    call(); h.recallAt = 0; h.lastHurt = a.b.time; expect(w.step(a)).toContain('피해를 입어'); h.lastHurt = -9;
    call(); for (let i = 0; i < 60 * 7 && h.recallAt; i++) { stepArena(a); expect(w.step(a)).toBe(''); } expect(h.recallAt).toBe(0);
  });
  it('가까이에 적이 없을 때만 헛손질이라고 본다', () => {
    const { a, h, u } = quiet(); u.pos = { x: 1500, y: 500 }; look(a); expect(strikeVoid(a, h)).toBe(true); h.move = { x: 1, y: 0 }; expect(strikeVoid(a, h)).toBe(false); h.move = { x: 0, y: 0 };
    bodyOf(a, a.heroes[3])!.pos = { x: 1600, y: 500 }; look(a); expect(strikeVoid(a, h)).toBe(false);
  });
  it('포탑에게 가장 많이 맞았으면 포탑을 어떻게 상대할지 알려 준다', () => {
    const { h } = quiet(); h.woes = [{ at: 0, dmg: 900, who: null, what: '포탑' }, { at: 0, dmg: 100, who: 3, what: '스킬' }]; expect(deadTip(deathReport(h))).toContain('우리 병사');
    h.woes[1].dmg = 2000; expect(deadTip(deathReport(h))).toBe(''); expect(deadTip([])).toBe('');
  });
});

describe('안내와 결과', () => {
  it('레벨을 기다리는 안내는 포탑 앞에 서면 바로 자리를 내준다', () => {
    const { a, h, u } = quiet(), g = new Guide(); h.auto = true; for (const id of ['buy', 'walk', 'fight', 'skill']) (g as unknown as { past: Set<string> }).past.add(id);
    u.pos = { x: 1500, y: 500 }; g.tick(a); expect(g.now?.id).toBe('level'); a.b.time += 6; g.tick(a); expect(g.now?.id).toBe('level');
    u.pos = { x: TOWER_POS.enemy[0].x - 400, y: TOWER_POS.enemy[0].y }; g.tick(a); expect(g.now?.id).toBe('tower');
  });
  it('갓 뜬 결과 화면은 두드리던 손을 흘려보내지만, 오래 막지는 않는다', () => {
    expect(settle(0, SETTLE.wait, SETTLE.wait)).toBe(0); let until: number = SETTLE.wait, t = 0, first = 0; for (; t < 9000 && !first; t += 150) { const n = settle(0, until, t); if (n) until = n; else first = t; }
    expect(first).toBeGreaterThanOrEqual(SETTLE.wait); expect(first).toBeLessThanOrEqual(SETTLE.most + 150);
  });
  it('관문 사이 화면은 두드리는 손이 멎을 때까지 기다리고, 멎으면 바로 듣는다', () => {
    let until: number = SETTLE.wait, t = 0; for (; t < 30000; t += 150) { const n = settle(0, until, t, Infinity); expect(n).toBeGreaterThan(t); until = n; } expect(settle(0, until, t + SETTLE.more, Infinity)).toBe(0);
  });
  it('완성품마다 비슷한 물건이 셋은 있고, 저 자신은 없다', () => { for (const x of ITEMS.filter((i) => i.from)) { const l = alikes(x); expect(l.length, x.name).toBeGreaterThanOrEqual(3); expect(l).not.toContain(x); } expect(alikes(itemById.get('bloodsaw')!).every((x) => !!x.from)).toBe(true); });
  it('괴수 글이 신호 단추 밑에 깔리지 않는다', () => { const W = 1376, H = 1032, r = { x0: 1120, x1: 1366, y0: 640, y1: 680 }, o = inView(r, W, H); expect(r.x1 + o.dx).toBeLessThanOrEqual(1270); expect(inView({ ...r, y0: 300, y1: 340 }, W, H).dx).toBe(0); });
});

describe('처음에 좋은 영웅', () => {
  it('병과마다 하나씩 여섯이고, 모두 원작 사령관이다', () => {
    expect(FIRST_KEYS.length).toBe(CLASS_KEYS.length); for (const c of CLASS_KEYS) { expect(HEROES[FIRSTS[c].hero].cls, c).toBe(c); expect(originalOf(FIRSTS[c].hero)).toBeUndefined(); }
  });
  it('포탑보다 멀리서 평타를 치는 영웅은 없다 (맞지 않고 포탑을 부수지 못한다)', () => { for (const k of HERO_KEYS) expect(HEROES[k].range, k).toBeLessThanOrEqual(TOWER.range); });
  it('까닭에 적은 말이 실제와 맞다', () => {
    const self = (k: HeroKey) => HEROES[k].skills.filter((s) => s.aim === 'self').length; expect(FIRSTS.vanguard.why).toContain('넷 가운데 셋'); expect(self('fornax')).toBe(3); expect(HEROES.logan.skills.filter((_, i) => i === 1 || i === 3).every((x) => x.aim === 'self')).toBe(true); expect(HEROES.logan.blurb).toContain('자신과 반경 200 안의 우리 영웅이 받는 피해');
    expect(HERO_KEYS.filter((k) => HEROES[k].hp > HEROES.bran.hp).every((k) => HEROES[k].cls === 'bulwark')).toBe(true); expect(HEROES.charon.skills[3].aim).toBe('self');
    expect(HEROES.lennox.skills.find((s) => s.name === '추진 강하')?.use).toBe('dash'); expect(HEROES.orr.skills.some((s) => s.name === '되감기')).toBe(true); expect(HEROES.skadi.range).toBeGreaterThan(200);
  });
  it('처음이면 그 여섯 가운데 하나가 골라져 있고, 해 본 사람은 마지막에 쓴 영웅이다. 세 판을 하면 갈래가 사라진다', () => {
    expect(FIRST_KEYS).toContain(heroFor([], HERO_KEYS)); expect(heroFor([{ at: '2026-01-01', c: 'ion' }, { at: '2026-01-02', c: 'velo' }], HERO_KEYS)).toBe('velo');
    expect([0, 1, 2, 3, 40].map(isNew)).toEqual([true, true, true, false, false]);
  });
});
describe('솔리스 스퀘어의 가장자리', () => {
  it('걸을 수 없는 가장자리에 난간이 서고, 걸을 수 있는 땅에는 서지 않는다', () => {
    quiet('solis'); const nav = navOf(ARENA_MISSION)!, polys = ARENA_MISSION.map.terrain.blockers.map((p) => ({ a: Math.min(...p.map((v) => v.x)) * S, b: Math.max(...p.map((v) => v.x)) * S, n: Math.min(...p.map((v) => v.y)) <= 0, s: Math.max(...p.map((v) => v.y)) >= MAP_H }));
    const w = MAP_W * S, d = MAP_H * S, R = edgeRails(w, d, w / 2, polys); expect(R.length).toBeGreaterThan(60);
    for (const r of R) { expect(r.x1 / S < 30 || r.x0 / S > MAP_W - 30 || r.z1 / S < 40 || r.z0 / S > MAP_H - 40, JSON.stringify(r)).toBe(true); }
    // 아래쪽 끝에서 걸어 닿는 자리마다 바로 아래가 난간이거나 막힌 구역이다
    for (let x = 40; x < MAP_W - 40; x += 20) if (!blockedAt(nav, { x, y: MAP_H - 50 })) expect(R.some((r) => r.z0 > d - 3 && r.x0 <= x * S && r.x1 >= x * S) || polys.some((q) => q.s && q.a <= x * S && q.b >= x * S), String(x)).toBe(true);
  });
});
describe('신호의 뜻', () => {
  it('신호마다 동료가 하는 일이 짧게 적혀 있다', () => { for (const k of SIGNAL_KEYS) { const n = SIGNALS[k].note; expect(n.length, n).toBeLessThanOrEqual(20); expect(n).toMatch(/니다$/); } });
});
