import { describe, expect, it } from 'vitest';
import { createArena, stepArena } from '../src/arena/sim';
import { cheerWord } from '../src/arena/brood';
import { castVoid } from '../src/arena/castwhy';
import { skillNow } from '../src/arena/dread';
import { growRows } from '../src/arena/gradeinfo';
import { loneHit } from '../src/arena/lone';
import { Numbers } from '../src/arena/numbers';
import { addUnit, autoAim, bodyOf, cast, dist, kindOf, type ArenaState, type HeroSt } from '../src/arena/rules';
import type { UnitState, Vec2 } from '../src/engine/types';

/** 짧게 눌렀을 때: 한 적만 맞히는 스킬이 노린 영웅을 정말 맞히나. 조준 표시와 실제로 맞는 적이 같나 */
const HOME: Vec2 = { x: 2000, y: 500 }, BIG = 1e6;
function face(me: string, seed = 7) {
  const a = createArena({ hero: me, seed, teams: { player: [me, 'velo', 'lennox'], enemy: ['halvar', 'bran', 'skadi'] } } as never), h = a.heroes[0]; for (let i = 0; i < 5; i++) stepArena(a);
  for (const x of a.heroes) { x.ai = false; x.move = { x: 0, y: 0 }; x.attack = false; } h.level = 10; h.cds = [0, 0, 0, 0];
  a.b.units = a.b.units.filter((x) => ['hero', 'tower', 'core'].includes(kindOf(a, x))); const u = bodyOf(a, h)!, v = bodyOf(a, a.heroes[3])!;
  for (const x of a.heroes.slice(1)) if (x.id !== 3) { const b = bodyOf(a, x)!; b.pos = { x: x.side === 'player' ? 200 : 3800, y: 500 }; }
  u.pos = { ...HOME }; v.pos = { x: HOME.x + 160, y: HOME.y }; v.vel = { x: 0, y: 0 }; v.stats.maxHp = v.hp = BIG; u.stats.maxHp = u.hp = BIG; return { a, h, u, v };
}
const troop = (a: ArenaState, x: number, y: number): UnitState => addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0 } as never, { hp: BIG, atk: 0, cd: 9, range: 30, speed: 0, body: 9 } as never) as UnitState;
const look = (a: ArenaState) => { a.vis.player = new Set(a.b.units.map((x) => x.uid)); };
/** 평타가 끼어들지 않게 한 걸음 */
const tick = (a: ArenaState) => { for (const h of a.heroes) { const u = bodyOf(a, h); if (u) u.cooldown = 9; } stepArena(a); };
/** 스킬을 쓰고 가장 먼저 다친 적 */
const struck = (a: ArenaState, h: HeroSt, i: number, p: Vec2, sec = 1.6): number | null => { const was = new Map(a.b.units.map((x) => [x.uid, x.hp])); expect(cast(a, h, i, p)).toBe(true); for (let k = 0; k < sec * 30; k++) { if (k) tick(a); const l = a.b.units.filter((x) => x.side === 'enemy' && (was.get(x.uid) ?? 0) - x.hp > 1).sort((p, q) => (was.get(q.uid)! - q.hp) - (was.get(p.uid)! - p.hp)); if (l.length) return l[0].uid; } return null; };

describe('한 적만 맞히는 스킬을 짧게 누르기', () => {
  it('자르칸의 대맥동: 병사가 떼로 있어도 닿는 영웅에게 꽂힌다', () => {
    for (const [x, y] of [[-1, 0], [0, 1], [0.6, 0.8]]) {
      const { a, h, v } = face('zarkan'); for (let i = 0; i < 6; i++) troop(a, HOME.x + x * 120 + (i % 3) * 14, HOME.y + y * 120 + (i > 2 ? 14 : 0)); look(a);
      const p = autoAim(a, h, 3); expect(dist(p, v.pos)).toBeLessThan(1); expect(struck(a, h, 3, p)).toBe(v.uid);
    }
  });
  it('작살과 갈고리: 앞에 선 병사를 비켜 던질 틈이 있으면 영웅을 맞히고, 꽉 막혔으면 영웅 쪽으로 던진다', () => {
    for (const [me, i] of [['teres', 0], ['doha', 1]] as const) {
      const g = face(me); troop(g.a, HOME.x + 80, HOME.y + 18); look(g.a); const straight = loneHit(g.a, g.h, g.u, skillNow(g.a, g.h, i), g.v.pos)!; expect(kindOf(g.a, straight), me).toBe('melee'); // 곧장 던지면 막힌다
      expect(struck(g.a, g.h, i, autoAim(g.a, g.h, i)), me).toBe(g.v.uid);
      const w = face(me); for (const y of [-40, -20, 0, 20, 40]) troop(w.a, HOME.x + 70, HOME.y + y); troop(w.a, HOME.x - 60, HOME.y); look(w.a); expect(autoAim(w.a, w.h, i).x, me).toBeGreaterThan(HOME.x + 60); // 등 뒤의 가까운 병사로 돌아서지 않는다
    }
  });
  it('조준 표시가 두르는 고리와 실제로 맞는 적이 같다', () => {
    let n = 0; const R = (k: number) => { const v = Math.sin(k * 127.1) * 43758.5; return v - Math.floor(v); };
    for (const [me, i] of [['zarkan', 3], ['zarkan', 1], ['teres', 0], ['doha', 1], ['doha', 3]] as const) for (let k = 0; k < 14; k++) {
      const { a, h, u, v } = face(me, 5 + k); v.pos = { x: HOME.x + 90 + R(k) * 160, y: HOME.y - 80 + R(k + 50) * 160 }; for (let q = 0; q < 4; q++) troop(a, HOME.x + 50 + R(k * 9 + q) * 190, HOME.y - 100 + R(k * 7 + q + 99) * 200); look(a);
      const s = skillNow(a, h, i), w = R(k + 7) * 0.9 - 0.45, p = { x: HOME.x + Math.cos(w) * s.range * 0.8, y: HOME.y + Math.sin(w) * s.range * 0.8 }, t = loneHit(a, h, u, s, p);
      expect(struck(a, h, i, p, 1), `${me} ${s.id} ${k}`).toBe(t?.uid ?? null); if (t) n++;
    }
    expect(n).toBeGreaterThan(35);
  });
  it('이바르의 궁극기: 끝에 걸친 영웅을 두고 곁의 포탑으로 새지 않는다', () => {
    const { a, h, v } = face('ivar'), s = skillNow(a, h, 3), t = a.b.units.find((x) => x.side === 'enemy' && kindOf(a, x) === 'tower')!; t.pos = { x: HOME.x, y: HOME.y + 200 }; v.pos = { x: HOME.x + s.range + s.size * 0.8, y: HOME.y }; look(a);
    const p = autoAim(a, h, 3); expect(dist(p, v.pos)).toBeLessThanOrEqual(s.size); expect(dist(p, HOME)).toBeLessThanOrEqual(s.range + 1);
  });
  it('도하의 거수 사냥: 병사만 있으면 닿는 적이 없다고 알린다', () => {
    const { a, h, v } = face('doha'); v.pos = { x: 3700, y: 500 }; const m = troop(a, HOME.x + 100, HOME.y); look(a); expect(castVoid(a, h, 3)).toBe(true); expect(castVoid(a, h, 0)).toBe(false); v.pos = { x: HOME.x + 200, y: HOME.y }; expect(castVoid(a, h, 3)).toBe(false); expect(m.hp).toBe(BIG);
  });
});

describe('글이 실제와 맞나', () => {
  it('메리디아의 궁극기: 한가운데에 선 적은 표에 적힌 횟수만큼 볕을 맞는다', () => {
    const { a, h, v } = face('meridia'), hits: number[] = [], most = h.def.skills[3].hits!; expect(growRows(a, h, 3, skillNow(a, h, 3))[0].label).toContain(`${most}번`);
    expect(cast(a, h, 3, v.pos)).toBe(true); let hp = v.hp; for (let i = 0; i < 30 * 6; i++) { tick(a); if (hp - v.hp > 1) hits.push(hp - v.hp); hp = v.hp; }
    expect(hits.length).toBe(most + 1); expect(hits[most] / hits[0]).toBeCloseTo(2, 1); // 볕 most 번과 마지막에 터지는 한 번
  });
  it('베스파와 토니카가 나눠 준 기세는 받은 영웅의 이름표에 뜨고, 끝나면 사라진다', () => {
    for (const [me, id, word] of [['vespa', 'feast', '포식 광란'], ['tonica', 'crescendo', '크레셴도']] as const) {
      const { a, h } = face(me), o = a.heroes[1], b = bodyOf(a, o)!; b.pos = { x: HOME.x - 60, y: HOME.y }; expect(cheerWord(a, o)).toBe(''); expect(cast(a, h, h.def.skills.findIndex((s) => s.id === id), HOME)).toBe(true);
      expect(cheerWord(a, o), me).toBe(word); expect(cheerWord(a, h)).toBe(word); for (let i = 0; i < 30 * 5.2; i++) stepArena(a); expect(cheerWord(a, o)).toBe('');
    }
  });
  it('쓰러지면 떠 있던 알림은 걷히고 숫자는 남는다', () => {
    const n = new Numbers(), at = { x: 0, y: 0 }; n.take([{ pos: at, text: '궁극기를 다시 쓸 수 있습니다', tone: 'note', at: 1, big: true }, { pos: at, text: '30', tone: 'take', at: 1, big: false, to: 1 }] as never, 1, () => 900); n.hush(); expect(n.list.filter((d) => !d.gone).map((d) => d.tone)).toEqual(['take']);
  });
});
