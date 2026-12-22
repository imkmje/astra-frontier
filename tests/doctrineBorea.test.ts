/* 보레아 교리 — 얼음 참호 · 얼려 부수기 · 눈보라 행군 (교리가 없으면 혹한 단련 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { activeBlizzard, mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { applyChill } from '../src/engine/combat';
import { borStormMove,
  BREAK_MUL, DUG_KEY, FREEZE_EVERY, FREEZE_TIME, MARCH_DUR, TRENCH_ARMOR, TRENCH_RANGE, TRENCH_WAIT, UNSTUCK_KEY, UNSTUCK_SLOW,
  borAfterHit, borBreakMul, borDoctrine,
} from '../src/engine/boreaDoc';
import { missions, commanderById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'borea', doctrineId: doc } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, opts: { hp?: number; still?: boolean; id?: string } = {}): UnitState => {
  const u = spawnUnit(s, opts.id ?? 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [
    { stat: 'maxHp', op: 'add', value: (opts.hp ?? 5000) - u.stats.maxHp }, { stat: 'attackDamage', op: 'mul', value: -1 },
    ...(opts.still === false ? [] : [{ stat: 'moveSpeed' as const, op: 'mul' as const, value: -0.9 }]),
  ]);
  u.hp = u.stats.maxHp; return u;
};
const frozenNow = (s: BattleState, u: UnitState) => s.time < u.slowUntil && u.slowFactor <= 0;

describe('보레아 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 혹한 단련 대신', () => {
    const c = commanderById.get('borea')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['bor_docDeep', 'bor_docWinter', 'bor_docAvalanche']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['얼음 참호 교리', '얼려 부수기 교리', '눈보라 행군 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) expect(d.description.startsWith('혹한 단련 대신:'), d.id).toBe(true);
  });

  it('교리 없음: 혹한 단련(공격력 +10%) 그대로, 서 있어도 참호가 없고, 눈보라 끝에 얼어붙는다', () => {
    const { s, ctx, at } = setup();
    expect(borDoctrine(s)).toBeNull();
    const me = spawnUnit(s, 'bor_rifle', 'player', 'player', at, { type: 'idle' })!;
    const doc = setup('bor_docDeep');
    const other = spawnUnit(doc.s, 'bor_rifle', 'player', 'player', doc.at, { type: 'idle' })!;
    expect(me.stats.attackDamage).toBeGreaterThan(other.stats.attackDamage * 1.05);
    run(s, ctx, 3);
    expect(me.buffs.some((b) => b.key === DUG_KEY)).toBe(false);
    const e = foe(s, at.x + 200, at.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x + 200, y: at.y }).ok).toBe(true);
    run(s, ctx, 10.2);
    expect(frozenNow(s, e)).toBe(true);
    // 보레아 병력이 아니면 깨기·얼리기 없음
    expect(borBreakMul(s, e, me)).toBe(1);
  });

  it('얼음 참호: 2초 서 있으면 장갑·사거리가 오르고, 움직이기 시작하면 잠깐 굼뜨다', () => {
    const { s, ctx, at } = setup('bor_docDeep');
    expect(borDoctrine(s)).toBe('trench');
    const me = spawnUnit(s, 'bor_rifle', 'player', 'player', at, { type: 'idle' })!;
    const armor = me.stats.armor, range = me.stats.attackRange, speed = me.stats.moveSpeed;
    run(s, ctx, TRENCH_WAIT - 0.6);
    expect(me.buffs.some((b) => b.key === DUG_KEY)).toBe(false);
    run(s, ctx, 1);
    expect(me.stats.armor).toBeCloseTo(armor + TRENCH_ARMOR, 5);
    expect(me.stats.attackRange).toBeCloseTo(range * (1 + TRENCH_RANGE), 5);
    me.pos.x += 30; // 움직였다
    run(s, ctx, 0.3);
    expect(me.buffs.some((b) => b.key === DUG_KEY)).toBe(false);
    expect(me.buffs.some((b) => b.key === UNSTUCK_KEY)).toBe(true);
    expect(me.stats.moveSpeed).toBeCloseTo(speed * (1 - UNSTUCK_SLOW), 5);
    expect(me.stats.armor).toBeCloseTo(armor, 5);
  });

  it('얼려 부수기: 냉기가 가득 찬 적은 얼어붙고(6초에 한 번), 얼어붙은 적을 치면 깨지며 2배', () => {
    const { s, ctx, at } = setup('bor_docWinter');
    expect(borDoctrine(s)).toBe('shatter');
    const me = spawnUnit(s, 'bor_rifle', 'player', 'player', { x: at.x - 700, y: at.y }, { type: 'idle' })!; // 쏘지 않도록 멀리
    const e = foe(s, at.x + 100, at.y);
    applyChill(s, e, 0.15);
    borAfterHit(s, e, me);
    expect(frozenNow(s, e)).toBe(false); // 아직 가득 차지 않았다
    applyChill(s, e, 0.15);
    borAfterHit(s, e, me);
    expect(frozenNow(s, e)).toBe(true);
    expect(e.slowUntil - s.time).toBeCloseTo(FREEZE_TIME, 5);
    expect(borBreakMul(s, e, me)).toBe(BREAK_MUL);
    expect(frozenNow(s, e)).toBe(false); // 깨지며 풀렸다
    // 6초 안에는 다시 얼지 않는다
    applyChill(s, e, 0.3);
    borAfterHit(s, e, me);
    expect(frozenNow(s, e)).toBe(false);
    run(s, ctx, FREEZE_EVERY + 0.1);
    applyChill(s, e, 0.3);
    borAfterHit(s, e, me);
    expect(frozenNow(s, e)).toBe(true);
    // 보스는 얼지 않는다
    const b = foe(s, at.x + 300, at.y, { id: 'en_hiveMother' });
    applyChill(s, b, 0.3);
    borAfterHit(s, b, me);
    expect(frozenNow(s, b)).toBe(false);
  });

  it('얼려 부수기: 실제로 소총병이 쏘면 적이 얼었다 깨진다, 눈보라 끝에는 얼지 않는다', () => {
    const { s, ctx, at } = setup('bor_docWinter');
    spawnUnit(s, 'bor_rifle', 'player', 'player', at, { type: 'idle' });
    const e = foe(s, at.x + 120, at.y, { hp: 1e6 });
    let froze = 0;
    for (let i = 0; i < 90; i++) { step(s, ctx); if (frozenNow(s, e)) froze++; }
    expect(froze).toBeGreaterThan(0);
    const f = foe(s, at.x + 900, at.y + 400);
    spawnUnit(s, 'bor_lancer', 'player', 'player', { x: at.x + 800, y: at.y + 400 }, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x + 900, y: at.y + 400 }).ok).toBe(true);
    run(s, ctx, 10.2);
    expect(activeBlizzard(s)).toBeNull();
    expect(f.slowFactor).toBeGreaterThan(0);
  });

  it('눈보라 행군: 눈보라가 내 병력 무리를 따라 움직이고 오래 가며, 작고, 끝에 얼지 않는다', () => {
    const { s, ctx, at } = setup('bor_docAvalanche');
    expect(borDoctrine(s)).toBe('march');
    const m = mechanicOf(s, 'player');
    const ref = setup();
    const m0 = mechanicOf(ref.s, 'player');
    expect(m?.type === 'blizzard' && m0?.type === 'blizzard' && m.radius < m0.radius).toBe(true);
    const me = spawnUnit(s, 'bor_lancer', 'player', 'player', at, { type: 'idle' })!;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x + 250, y: at.y }).ok).toBe(true);
    const b = activeBlizzard(s)!;
    expect(b.until - s.time).toBeCloseTo((m0?.type === 'blizzard' ? m0.duration : 10) * MARCH_DUR, 1);
    run(s, ctx, 4);
    expect(Math.hypot(b.x - me.pos.x, b.y - me.pos.y)).toBeLessThan(20); // 무리 가운데로 왔다
    me.pos.y += 200;
    run(s, ctx, 3);
    expect(Math.hypot(b.x - me.pos.x, b.y - me.pos.y)).toBeLessThan(20);
    // 맞붙은 적이 있으면 내 병력 위가 아니라 적 위를 덮는다
    const e = foe(s, me.pos.x + 260, me.pos.y);
    run(s, ctx, 4);
    expect(Math.hypot(b.x - e.pos.x, b.y - e.pos.y)).toBeLessThan(30);
    expect(e.slowFactor).toBeLessThan(1);
    expect(b.from).toBeDefined();
    expect(b.until - b.from!).toBeCloseTo(15, 3);
    run(s, ctx, 5);
    expect(activeBlizzard(s)).toBeNull();
    expect(frozenNow(s, e)).toBe(false);
  });
});

describe('눈보라 행군: 적이 모인 곳을 고른다', () => {
  it('홀로 튀어나온 적보다 여덟이 뭉친 곳에 머문다', () => {
    const e = { x: 1000, y: 900 };
    const u = (side: string, x: number, y: number) => ({ hp: 100, side, controller: side === 'player' ? 'player' : 'enemyAI', pos: { x, y }, stats: { moveSpeed: 60 } });
    const s = { time: 10, loadout: { mainCommanderId: 'borea', doctrineId: 'bor_docAvalanche' }, particles: [], units: [
      ...[0, 1, 2, 3].map((i) => u('player', 760, 860 + i * 30)),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => u('enemy', 990 + (i % 3) * 20, 860 + i * 12)),
      u('enemy', 850, 1040),
    ] } as never;
    for (let i = 0; i < 150; i++) borStormMove(s, 'player', e, 1 / 30);
    expect(Math.hypot(e.x - 1008, e.y - 902)).toBeLessThan(40);
  });
});
