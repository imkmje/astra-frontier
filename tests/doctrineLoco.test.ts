/* 로코 교리 — 열차포 · 돌격 열차 · 수송 열차. 교리가 없으면 증기 정비와 오가는 열차 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate, tryDropProduced } from '../src/engine/mechanics';
import { keyedBuff } from '../src/engine/fear';
import { layTrack, trackOf, trainOf } from '../src/engine/railway';
import { BAT_GUARD, BAT_RANGE, FERRY_FOES, FERRY_GUARD, RAM_DMG, RAM_SPEED, lcDoctrine } from '../src/engine/locoDoc';
import { missions, unitById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'loco', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#d9733b', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at, base };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const pin = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'lc_railcar') => pin(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'armor', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
/** at 에서 오른쪽으로 600 선로 */
function lay(s: BattleState, ctx: Ctx, at: { x: number; y: number }) {
  mine(s, at.x, at.y);
  mstate(s).charge = 1;
  expect(layTrack(s, ctx, at, { x: at.x + 600, y: at.y }).ok).toBe(true);
}

describe('로코 교리', () => {
  it('교리 없음: 증기 정비로 고쳐지고, 열차는 오가며, 선로 곁 병력은 빠르다', () => {
    const { s, ctx, at } = setup();
    expect(lcDoctrine(s)).toBeNull();
    lay(s, ctx, at);
    const u = mine(s, at.x + 300, at.y + 40);
    u.hp = u.stats.maxHp * 0.5;
    run(s, ctx, 4);
    expect(u.hp).toBeGreaterThan(u.stats.maxHp * 0.5 + 1);
    expect(trackOf(s)!.at).toBeGreaterThan(0.6); // 4초에 110×4 = 440 / 600
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(lcDoctrine(setup('lc_docExpress', 14).s)).toBeNull();
  });

  it('열차포: 열차가 한가운데에 멈춰 서고 사거리·공격력이 오른다. 곁 병력은 받는 피해 -15%, 빨라지지 않는다. 정비 없음', () => {
    const { s, ctx, at } = setup('lc_docWide');
    expect(lcDoctrine(s)).toBe('battery');
    lay(s, ctx, at);
    const u = mine(s, at.x + 300, at.y + 40);
    u.hp = u.stats.maxHp * 0.5;
    const walker = spawnUnit(s, 'lc_stoker', 'player', 'player', { x: at.x + 200, y: at.y + 20 }, { type: 'idle' })!;
    run(s, ctx, 4);
    expect(walker.buffs.some((b) => b.key === 'lcRail')).toBe(false);
    const t = trackOf(s)!;
    expect(t.at).toBe(0.5);
    expect(t.heading).toBe(0);
    const train = trainOf(s)!;
    expect(train.pos.x).toBeCloseTo(at.x + 300, 0);
    expect(train.stats.attackRange).toBeCloseTo(unitById.get('lc_train')!.stats.attackRange * BAT_RANGE, 0);
    expect(u.hp).toBeCloseTo(u.stats.maxHp * 0.5, 3);
    expect(u.buffs.some((b) => b.key === 'lcRail')).toBe(false);
    expect(u.stats.damageTaken).toBeCloseTo(1 - BAT_GUARD, 3);
    run(s, ctx, 3);
    expect(trackOf(s)!.at).toBe(0.5);
  });

  it('돌격 열차: 1.6배 빠르게 달리며 쏘지 않고, 길 위의 적을 들이받아 피해를 주고 옆으로 밀친다', () => {
    const { s, ctx, at } = setup('lc_docArmored');
    expect(lcDoctrine(s)).toBe('ram');
    lay(s, ctx, at);
    const far = foe(s, at.x + 300, at.y + 140); // 곁(160)이지만 선로에서 멀다: 쏘지 않으니 다치지 않는다
    const e = foe(s, at.x + 200, at.y + 5);
    run(s, ctx, 2);
    expect(trackOf(s)!.at).toBeGreaterThan((110 * RAM_SPEED * 1.8) / 600);
    expect(e.hp).toBeLessThanOrEqual(5000 - RAM_DMG * 0.9);
    expect(Math.abs(e.pos.y - at.y)).toBeGreaterThan(40);
    expect(far.hp).toBe(5000);
    expect(s.docTally?.ram).toBeGreaterThanOrEqual(1);
  });

  it('교리 없음: 열차는 들이받지 않고 쏜다', () => {
    const { s, ctx, at } = setup();
    lay(s, ctx, at);
    const e = foe(s, at.x + 200, at.y + 100);
    run(s, ctx, 3);
    expect(e.hp).toBeLessThan(5000);
    expect(s.docTally?.ram).toBeUndefined();
  });

  it('수송 열차: 선로가 있으면 새 병력이 기지에서 먼 끝에서 내리고, 없으면 기지 앞', () => {
    const { s, ctx, at, base } = setup('lc_docExpress');
    expect(lcDoctrine(s)).toBe('ferry');
    expect(tryDropProduced(s, 'lc_stoker', 'player', base.pos)).toBe(false);
    lay(s, ctx, at);
    expect(tryDropProduced(s, 'lc_stoker', 'player', base.pos)).toBe(true);
    const u = s.units.filter((x) => x.defId === 'lc_stoker' && x.hp > 0);
    expect(u).toHaveLength(1);
    expect(Math.hypot(u[0].pos.x - (at.x + 600), u[0].pos.y - at.y)).toBeLessThan(90);
    expect(u[0].stats.damageTaken).toBeCloseTo(1 - FERRY_GUARD, 2);
    // 기지가 공격받으면 기지에서 내려 지킨다
    for (let i = 0; i < FERRY_FOES; i++) {
      expect(tryDropProduced(s, 'lc_stoker', 'player', base.pos)).toBe(true);
      spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: base.pos.x + 150, y: base.pos.y + i * 20 }, { type: 'idle' });
    }
    expect(tryDropProduced(s, 'lc_stoker', 'player', base.pos)).toBe(false);
    // 교리가 없으면 기지 앞 (평소대로)
    const b = setup();
    lay(b.s, b.ctx, b.at);
    expect(tryDropProduced(b.s, 'lc_stoker', 'player', b.base.pos)).toBe(false);
  });
});
