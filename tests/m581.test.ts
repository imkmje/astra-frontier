/** 5.8.1 그냥 이동/공격 이동 구분 · 강림 충전 중 막기 · 엑스마키나 강림 궤적 */
import { describe, expect, it } from 'vitest';
import { missions, unitById } from '../src/data/registry';
import { commandMove, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { heroUnit } from '../src/engine/hero';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { refreshUnitStats } from '../src/engine/stats';
import { EXM_DIVE, diveOffset, diveStage } from '../src/render3d/units3d';
import type { UnitState } from '../src/engine/types';
import { DEFAULT_KEYS } from '../src/ui/keybinds';

function setup(commander = 'logan') {
  const { state: s, ctx } = createBattle({ mission: missions[0], loadout: { mainCommanderId: commander, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' } });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  for (const p of ctx.mission.map.points) if (p.turret && s.points[p.id]) s.points[p.id].cooldown = 1e9;
  return { s, ctx };
}
const dummy = (s: ReturnType<typeof setup>['s'], x: number, y: number): UnitState => {
  const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y })!;
  const base = unitById.get('en_infantry')!.stats;
  e.buffs.push({ key: 'testDummy', until: 1e9, modifiers: [{ stat: 'maxHp', op: 'add', value: 1e5 - base.maxHp }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 }] });
  refreshUnitStats(e, unitById.get('en_infantry')!, s.modifiers.enemyAI, s.time);
  e.hp = e.stats.maxHp;
  return e;
};

describe('5.8.1 그냥 이동과 공격 이동', () => {
  const trial = (attackMove: boolean) => {
    const { s, ctx } = setup();
    const u = spawnUnit(s, s.buildable[0], 'player', 'player', { x: 600, y: 600 })!;
    const e = dummy(s, 620, 650);
    commandMove(s, [u.uid], { x: 1100, y: 600 }, attackMove);
    for (let i = 0; i < 120; i++) step(s, ctx);
    return { u, e };
  };
  it('그냥 이동은 곁의 적을 두고 계속 간다', () => {
    const { u, e } = trial(false);
    expect(u.pos.x).toBeGreaterThan(700);
    expect(e.hp).toBe(e.stats.maxHp);
  });
  it('공격 이동은 곁의 적과 싸우느라 멈춘다', () => {
    const { u, e } = trial(true);
    expect(u.pos.x).toBeLessThan(700);
    expect(e.hp).toBeLessThan(e.stats.maxHp);
  });
  it('공격 이동 단축키는 다른 기본 키와 겹치지 않는다', () => {
    const used = Object.entries(DEFAULT_KEYS).filter(([a, k]) => a !== 'attackMove' && k === DEFAULT_KEYS.attackMove);
    expect(DEFAULT_KEYS.attackMove).toBe('KeyS');
    expect(used).toEqual([]);
  });
});

describe('5.8.1 강림', () => {
  it('충전이 덜 차면 땅을 골라도 쓰이지 않는다', () => {
    const { s, ctx } = setup('exmachina');
    const h = heroUnit(s)!;
    mstate(s).charge = 0.4;
    expect(useMechanicAt(s, ctx, { x: h.pos.x + 100, y: h.pos.y }).ok).toBe(false);
    expect(h.diveAt).toBeUndefined();
  });
  it('엑스마키나 궤적: 웅크림 → 비스듬히 솟음 → 꼭대기에서 멈춤 → 수직 낙하, 끊김 없이', () => {
    const u = { diveFrom: { x: 0, y: 0 }, diveTo: { x: 300, y: 0 }, diveAt: 0, diveLand: 1.8, diveH: 32 } as unknown as UnitState;
    const at = (k: number) => diveOffset(u, k * 1.8)!;
    expect(at(0.05).lift).toBeLessThan(0);                          // 웅크림
    expect(at(0.3).x).toBeGreaterThan(0);                           // 솟으면서 이미 내릴 곳 쪽으로
    expect(at(0.3).x).toBeLessThan(300);
    expect(at(EXM_DIVE.apex).lift).toBeGreaterThan(31);              // 꼭대기
    expect(at(0.7).x).toBe(300);                                    // 떨어질 때는 수직
    let prev = at(0.001);
    for (let i = 1; i < 400; i++) {
      const o = at(i / 400 * 0.999);
      expect(Math.abs(o.lift - prev.lift)).toBeLessThan(2.2);        // 높이가 튀지 않는다
      expect(Math.hypot(o.x - prev.x, o.y - prev.y)).toBeLessThan(12); // 가로로 튀지 않는다
      prev = o;
    }
    // 낙하는 점점 빨라진다
    const v1 = at(0.7).lift - at(0.72).lift, v2 = at(0.95).lift - at(0.97).lift;
    expect(v2).toBeGreaterThan(v1 * 2);
    expect(diveStage(u, 0.05 * 1.8)).toBe(2);
    expect(diveStage(u, 0.3 * 1.8)).toBe(0);
    expect(diveStage(u, 0.8 * 1.8)).toBe(1);
  });
});
