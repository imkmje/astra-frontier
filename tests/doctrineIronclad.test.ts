/* 아이언클레드 교리 — 관측 사격 · 급속 전개 · 탄막 사격. 교리가 없으면 공성 교리·공성 모드 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { toggleSiege } from '../src/engine/mechanics';
import { keyedBuff } from '../src/engine/fear';
import { BAR_R, DASH_KEY, FIRST_KEY, SPOT_R, SPOT_REACH, icDoctrine } from '../src/engine/ironcladDoc';
import { missions, unitById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'ironclad', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.auto.produceSet = []; s.auto.skillSet = []; s.auto.mechanic = false;
  step(s, ctx);
  s.units = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  return { s, ctx, at: { x: base.pos.x + 300, y: base.pos.y } };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const mine = (s: BattleState, id: string, x: number, y: number) => spawnUnit(s, id, 'player', 'player', { x, y })!;
const still = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }];
const foe = (s: BattleState, x: number, y: number) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 50000 }, ...still]);
  u.hp = u.stats.maxHp; return u;
};
const deployed = (s: BattleState, ctx: Ctx, u: UnitState) => { toggleSiege(s, [u.uid]); run(s, ctx, 2.5); expect(u.siegeState).toBe('sieged'); };
const siegeDef = unitById.get('icl_siegeWalker')!;

describe('아이언클레드 교리', () => {
  it('교리 없음: 공성 모드 보너스 그대로, 관측·포연 없음', () => {
    const { s, ctx, at } = setup();
    expect(icDoctrine(s)).toBeNull();
    const w = mine(s, 'icl_siegeWalker', at.x, at.y);
    const r0 = w.stats.attackRange, d0 = w.stats.attackDamage;
    deployed(s, ctx, w);
    expect(w.stats.attackRange).toBeCloseTo(r0 * 1.4, 0);
    expect(w.stats.attackDamage).toBeGreaterThan(d0 * 1.25);
    mine(s, 'icl_scoutCar', at.x + 400, at.y);
    const e = foe(s, at.x + 450, at.y);
    run(s, ctx, 0.5);
    expect(e.spottedUntil).toBeUndefined();
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    expect(icDoctrine(setup('ic_docBastion', 10).s)).toBeNull();
  });

  it('관측 사격: 정찰차가 본 적은 공성 포대가 사거리 밖에서도 쏜다', () => {
    const { s, ctx, at } = setup('ic_docArtillery');
    expect(icDoctrine(s)).toBe('spot');
    const w = mine(s, 'icl_siegeWalker', at.x, at.y);
    deployed(s, ctx, w);
    const R = w.stats.attackRange;
    const e = foe(s, at.x + R + SPOT_REACH * 0.6, at.y);
    run(s, ctx, 3);
    expect(e.hp).toBe(e.stats.maxHp); // 관측 전에는 닿지 않는다
    mine(s, 'icl_scoutCar', e.pos.x - SPOT_R * 0.5, e.pos.y + 40);
    run(s, ctx, 6);
    expect(e.spottedUntil!).toBeGreaterThan(s.time);
    expect(e.hp).toBeLessThan(e.stats.maxHp);
    // 정찰차 공격력 -40%
    const car = s.units.find((u) => u.defId === 'icl_scoutCar')!;
    expect(car.stats.attackDamage).toBeLessThan(unitById.get('icl_scoutCar')!.stats.attackDamage * 0.75);
  });

  it('급속 전개: 4배 빨리 펴고, 첫 탄·질주가 붙고, 사거리 보너스는 절반', () => {
    const { s, ctx, at } = setup('ic_docMobile');
    expect(icDoctrine(s)).toBe('fast');
    const w = mine(s, 'icl_siegeWalker', at.x, at.y);
    const r0 = w.stats.attackRange;
    toggleSiege(s, [w.uid]);
    run(s, ctx, siegeDef.siege!.deployTime * 0.3);
    expect(w.siegeState).toBe('sieged');
    expect(w.buffs.some((b) => b.key === FIRST_KEY)).toBe(true);
    expect(w.stats.attackRange).toBeCloseTo(r0 * 1.2, 0);
    toggleSiege(s, [w.uid]);
    run(s, ctx, siegeDef.siege!.deployTime * 0.3);
    expect(w.siegeState).toBe('mobile');
    expect(w.buffs.some((b) => b.key === DASH_KEY)).toBe(true);
  });

  it('탄막 사격: 공성 포대의 포탄이 떨어진 자리에 포연 지대가 남고, 공성 공격력 보너스는 없다', () => {
    const { s, ctx, at } = setup('ic_docBastion');
    expect(icDoctrine(s)).toBe('barrage');
    const w = mine(s, 'icl_siegeWalker', at.x, at.y);
    const d0 = w.stats.attackDamage;
    deployed(s, ctx, w);
    expect(w.stats.attackDamage).toBeCloseTo(d0, 3);
    foe(s, at.x + 250, at.y);
    run(s, ctx, 4);
    const z = s.effects.find((e) => !e.done && e.effect.kind === 'zone' && e.effect.radius === BAR_R);
    expect(z).toBeTruthy();
    // 공성하지 않은 포대의 탄은 지대를 남기지 않는다
    const { s: s2, ctx: c2, at: a2 } = setup('ic_docBastion');
    mine(s2, 'icl_siegeWalker', a2.x, a2.y);
    foe(s2, a2.x + 250, a2.y);
    run(s2, c2, 4);
    expect(s2.effects.some((e) => !e.done && e.effect.kind === 'zone')).toBe(false);
  });
});
