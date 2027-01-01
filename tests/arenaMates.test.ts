import { describe, expect, it } from 'vitest';
import { think } from '../src/arena/ai';
import { MATES, canDive, holdLine, pressAt, pressing, rescue } from '../src/arena/mates';
import { LEVELS, PAL, bodyOf, towersOf, type ArenaState } from '../src/arena/rules';
import { signal } from '../src/arena/signals';
import { FORGET, createArena, stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';
import type { Vec2 } from '../src/engine/types';

/** 여섯 영웅만 세운 판. 자리는 [우리 셋, 적 셋]. null 이면 쓰러져 30초 뒤에 나온다 */
function set(at: Array<Vec2 | null>, more: Record<string, unknown> = {}): ArenaState {
  const a = createArena({ hero: 'velo', seed: 4, auto: true, teams: { player: ['velo', 'lennox', 'halvar'], enemy: ['bran', 'ion', 'canon'] }, ...more } as never); stepArena(a);
  a.heroes.forEach((h, i) => { const p = at[i]; h.level = 8; if (!p) { a.b.units = a.b.units.filter((u) => u.uid !== h.uid); h.uid = null; h.respawnAt = a.b.time + 30; return; } const u = bodyOf(a, h)!; u.pos = { ...p }; u.stats = { ...u.stats, maxHp: 1500 }; u.hp = 1500; h.brain.think = 0; h.gold = 0; });
  a.vis.player = a.vis.enemy = new Set(a.b.units.map((u) => u.uid)); a.visAt = 1e9; return a;
}
const P = (x: number, y = 500): Vec2 => ({ x, y }), at = (a: ArenaState, i: number) => bodyOf(a, a.heroes[i])!;
const go = (a: ArenaState, i: number) => { think(a, a.heroes[i]); return a.heroes[i]; };

describe('돕기', () => {
  const scene = () => { const a = set([P(1700), P(2000), P(300), P(2090), null, null]); a.heroes[1].lastHurt = a.b.time; return a; };
  it('동료는 맞붙은 우리 영웅에게 간다. 쉬움과 보통의 적은 돕지 않는다', () => {
    const a = scene(); expect(rescue(a, a.heroes[0], at(a, 0), PAL.team)).toEqual(at(a, 3).pos); expect(go(a, 0).move.x).toBeGreaterThan(0.8);
    for (const l of ['easy', 'normal'] as const) expect(rescue(a, a.heroes[0], at(a, 0), LEVELS[l].team), l).toBeNull();
    expect(MATES.from + MATES.more * LEVELS.firm.team).toBeLessThan(MATES.from + MATES.more * PAL.team);
  });
  it('가도 질 싸움이면 가지 않는다', () => { const a = set([P(1700), P(2000), P(300), P(2090), P(2100, 560), P(2100, 440)]); a.heroes[1].lastHurt = a.b.time; at(a, 1).hp = 200; expect(rescue(a, a.heroes[0], at(a, 0), PAL.team)).toBeNull(); });
  it('물건을 사러 돌아가려다가도 곁에서 싸움이 붙으면 간다', () => {
    const a = scene(), h = a.heroes[0]; h.brain.mode = 'retreat'; h.brain.shop = true; h.recallAt = a.b.time + 3; go(a, 0); expect(h.recallAt).toBe(0); expect(h.brain.shop).toBe(false); expect(h.move.x).toBeGreaterThan(0.8);
    const b = scene(), k = b.heroes[0]; k.gold = MATES.rich + 1; k.brain.mode = 'retreat'; k.brain.shop = true; go(b, 0); expect(k.brain.shop).toBe(true); // 골드가 많이 쌓였으면 그냥 산다
  });
});

describe('몸 사리기', () => {
  it('우리 수가 모자란데 홀로면 우리 포탑 앞으로 물러난다', () => {
    const a = set([P(2300), null, null, P(2900), P(2950, 560), P(3300)]), line = holdLine(a, a.heroes[0], at(a, 0), 0, PAL.team)!;
    expect(line).toBeLessThan(2000); expect(line).toBeGreaterThan(1300); expect(go(a, 0).move.x).toBeLessThan(-0.5);
  });
  it('짝이 곁에 있거나 수가 같으면, 또 쉬움과 보통의 적이면 거리끼지 않는다', () => {
    const a = set([P(2300), P(2200), null, P(2900), P(2950, 560), P(3300)]); expect(holdLine(a, a.heroes[0], at(a, 0), 0, PAL.team)).toBeNull();
    const b = set([P(2300), P(400), P(400, 560), P(3600), P(3600, 560), P(3600, 440)]); expect(holdLine(b, b.heroes[0], at(b, 0), 0, PAL.team)).toBeNull();
    const c = set([P(2300), null, null, P(2700), P(2750, 560), P(2800)]); for (const l of ['easy', 'normal'] as const) expect(holdLine(c, c.heroes[0], at(c, 0), 0, LEVELS[l].team), l).toBeNull();
  });
  it('조금 어려움의 적은 둘이 모자랄 때에야 사린다', () => { const a = set([P(2000), P(400), null, P(3600), P(3600, 560), P(3600, 440)]); expect(holdLine(a, a.heroes[0], at(a, 0), 0, LEVELS.firm.team)).toBeNull(); expect(holdLine(a, a.heroes[0], at(a, 0), 0, PAL.team)).not.toBeNull(); });
});

describe('몰아치기', () => {
  const win = (more = {}) => { const a = set([P(2100), P(2150, 560), P(2050, 440), null, null, null], more); return a; };
  it('적이 비면 모두 같은 포탑을 노리되, 병사가 없으면 포탑에는 들어가지 않는다. 포탑이 다 무너진 본진에는 성한 짝과 함께면 들어간다', () => {
    const a = win(), t = pressAt(a, 'player')!; expect(towersOf(a, 'enemy')).toContain(t); expect(pressing(a, a.heroes[0], PAL.team)).toBe(true);
    expect(canDive(a, a.heroes[0], at(a, 0), t, PAL.team)).toBe(false); go(a, 0); expect(a.heroes[0].attack && a.heroes[0].focus === t.uid).toBe(false);
    const c = a.cores.enemy; for (const x of towersOf(a, 'enemy')) x.hp = 0; [0, 1, 2].forEach((i) => { at(a, i).pos = { x: c.pos.x - 260, y: c.pos.y + (i - 1) * 70 }; }); expect(pressAt(a, 'player')).toBe(c); expect(canDive(a, a.heroes[0], at(a, 0), c, PAL.team)).toBe(true); for (const i of [0, 1, 2]) { a.heroes[i].brain.think = 0; go(a, i); expect(a.heroes[i].attack && a.heroes[i].focus === c.uid, `${i}`).toBe(true); }
  });
  it('다쳤거나, 홀로거나, 적이 곧 나오거나, 솜씨가 서툴면 병사 없이 들어가지 않는다', () => {
    const t = (a: ArenaState) => { const c = a.cores.enemy; for (const x of towersOf(a, 'enemy')) x.hp = 0; [0, 1, 2].forEach((i) => { const u = a.heroes[i].uid === null ? null : at(a, i); if (u) u.pos = { x: c.pos.x - 260, y: c.pos.y + (i - 1) * 70 }; }); return c; }, dive = (a: ArenaState, team = PAL.team) => canDive(a, a.heroes[0], at(a, 0), t(a), team);
    const a = win(); at(a, 0).hp = 500; expect(dive(a)).toBe(false); const b = set([P(2100), null, null, null, null, null]); expect(dive(b)).toBe(false);
    const c = win(); c.heroes[4].respawnAt = c.b.time + 2; expect(dive(c)).toBe(false); expect(pressing(c, c.heroes[0], PAL.team)).toBe(false); expect(dive(win(), LEVELS.firm.team)).toBe(false); expect(pressing(win(), win().heroes[0], LEVELS.normal.team)).toBe(false);
  });
  it('처치 수로 겨루는 규칙에서는 몰아치지 않는다', () => { const a = win({ rule: 'duel' }); expect(pressing(a, a.heroes[0], 1)).toBe(false); });
  it('몰아치는 동안에는 물건을 사러 돌아가지 않는다', () => { const a = win(); a.heroes[0].gold = 1800; at(a, 0).pos = P(1700); at(a, 1).pos = P(1200); at(a, 2).pos = P(1200, 440); go(a, 0); expect(a.heroes[0].brain.shop).toBe(false); });
});

it('물건을 사러 가던 동료도 신호를 받으면 따른다', () => {
  const a = set([P(1900), P(1300), P(1300, 440), P(3600), P(3600, 560), P(3600, 440)]), m = a.heroes[1]; a.heroes[0].ai = false; m.gold = 2000; m.brain.mode = 'retreat'; m.brain.shop = true;
  expect(signal(a, 'gather')).toBe(true); go(a, 1); expect(m.brain.shop).toBe(false); expect(m.move.x).toBeGreaterThan(0.5);
});

describe('쓰러진 병력의 정보 치우기', () => {
  it('오래된 것만 지우고, 산 것과 본진의 것은 남는다', () => {
    const a = createArena({ hero: 'velo', seed: 9, auto: true }); let most = 0, lost = 0; const gone = new Map<number, number>();
    while (!a.winner && a.b.time < 300) { stepArena(a); most = Math.max(most, a.info.size); for (const u of a.b.units) { if (!a.info.has(u.uid)) lost++; gone.set(u.uid, a.b.time); } } expect(lost).toBe(0);
    for (const s of ['player', 'enemy'] as const) expect(a.info.get(a.cores[s].uid)?.kind).toBe('core');
    for (const [uid, t] of gone) { if (a.b.time - t < FORGET.wait) expect(a.info.has(uid)).toBe(true); if (a.b.time - t > FORGET.wait + FORGET.every * 2) expect(a.info.has(uid)).toBe(false); }
    expect(gone.size).toBeGreaterThan(most); expect(most).toBeLessThan(160);
  }, 60000);
  it('치우는 사이에 저장했다가 이어 해도 똑같이 흘러간다', () => {
    const a = createArena({ hero: 'velo', seed: 9, auto: true }); for (let i = 0; i < 4000; i++) stepArena(a); let b = fromText(toText(a)); for (let i = 0; i < 2500; i++) { stepArena(a); }
    const end = toText(a); for (let i = 0; i < 2500; i++) stepArena(b); expect(toText(b)).toBe(end); b = fromText(end); expect(b.info.size).toBe(a.info.size);
  }, 60000);
});
