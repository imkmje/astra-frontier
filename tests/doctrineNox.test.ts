/* 녹스 교리 — 기나긴 밤 · 새벽 섬광 · 그늘 사냥. 교리가 없으면 황혼의 막(보호막 회복 +25%)과 평범한 일식 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { activeEclipse, mechanicAimRadius, useMechanicAt } from '../src/engine/mechanics';
import { keyedBuff } from '../src/engine/fear';
import { DAWN_DMG, DAWN_DUR, HUNT_R, NIGHT_R, noxDoctrine } from '../src/engine/noxDoc';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'nox', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
/** 움직이지도 때리지도 않는 단단한 적 */
const foe = (s: BattleState, id: string, x: number, y: number, hp = 5000) => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.99 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'armor', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const wall = (s: BattleState, x: number, y: number) => {
  const u = spawnUnit(s, 'nox_wall', 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]);
  return u;
};
const veiled = (s: BattleState, u: { veiledUntil?: number }) => (u.veiledUntil ?? 0) > s.time;

describe('녹스 교리', () => {
  it('교리 없음: 보호막 회복 +25%, 일식은 14초 뒤 끝나고 끝나야 충전된다. 안의 내 병력은 숨는다', () => {
    const { s, ctx, at } = setup();
    expect(noxDoctrine(s)).toBeNull();
    const w = wall(s, at.x, at.y);
    const other = setup('nox_docUmbra');
    const w2 = wall(other.s, other.at.x, other.at.y);
    expect(w.stats.shieldRegen / w2.stats.shieldRegen).toBeCloseTo(1.25, 2);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 1);
    expect(veiled(s, w)).toBe(true);
    run(s, ctx, 10);
    expect(s.mechanic.charge).toBe(0); // 떠 있는 동안은 충전하지 않는다
    run(s, ctx, 4);
    expect(activeEclipse(s)).toBeNull();
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(noxDoctrine(setup('nox_docEclipse', 14).s)).toBeNull();
    expect(noxDoctrine(setup('nox_docEclipse', 15).s)).toBe('hunt');
  });

  it('기나긴 밤: 일식이 끝나지 않고, 떠 있는 동안에도 충전되며, 다시 드리우면 옮겨 간다. 반지름은 좁다', () => {
    const { s, ctx, at } = setup('nox_docAmbush');
    const R = mechanicAimRadius(s)!;
    const base = mechanicAimRadius(setup().s)!;
    expect(R).toBeCloseTo(base * NIGHT_R, 3);
    wall(s, at.x, at.y);
    const far = wall(s, at.x, at.y + R + 30); // 좁아진 원 밖
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 40);
    expect(activeEclipse(s)).not.toBeNull();
    expect(veiled(s, far)).toBe(false);
    expect(s.mechanic.charge).toBe(1);
    const to = { x: at.x, y: at.y + 60 };
    expect(useMechanicAt(s, ctx, to).ok).toBe(true);
    expect(activeEclipse(s)!.y).toBeCloseTo(to.y);
    run(s, ctx, 1);
    expect(veiled(s, far)).toBe(true);
  });

  it('새벽 섬광: 7초 만에 끝나며 원 안의 적이 피해를 받고 공격이 멈춘다. 충전은 빠르다', () => {
    const { s, ctx, at } = setup('nox_docUmbra');
    wall(s, at.x - 40, at.y);
    const e = foe(s, 'en_infantry', at.x + 60, at.y);
    const out = foe(s, 'en_infantry', at.x + 600, at.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, DAWN_DUR - 0.5);
    expect(activeEclipse(s)).not.toBeNull();
    const hp0 = e.hp;
    run(s, ctx, 0.8);
    expect(activeEclipse(s)).toBeNull();
    expect(hp0 - e.hp).toBeGreaterThanOrEqual(DAWN_DMG - 5);
    expect(out.hp).toBe(out.stats.maxHp);
    run(s, ctx, 19.3); // 25초가 아니라 19초면 다 찬다
    expect(s.mechanic.charge).toBe(1);
  });

  it('그늘 사냥: 어둠이 가장 센 적을 따라가고, 안의 적은 더 아프게 맞으며, 내 병력은 숨지 못한다', () => {
    const { s, ctx, at } = setup('nox_docEclipse');
    const w = wall(s, at.x, at.y);
    const small = foe(s, 'en_infantry', at.x + 40, at.y);
    const big = foe(s, 'en_bulwark', at.x + 120, at.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(activeEclipse(s)!.r).toBeCloseTo(mechanicAimRadius(setup().s)! * HUNT_R, 3);
    expect(activeEclipse(s)!.follow).toBe(big.uid);
    big.pos = { x: at.x + 400, y: at.y + 100 };
    run(s, ctx, 1);
    expect(activeEclipse(s)!.x).toBeCloseTo(big.pos.x, 0);
    expect(big.stats.damageTaken ?? 1).toBeGreaterThan(small.stats.damageTaken ?? 1);
    expect(veiled(s, w)).toBe(false);
  });
});
