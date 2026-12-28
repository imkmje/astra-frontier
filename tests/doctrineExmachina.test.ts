/* 엑스마키나 교리 — 구원 강림 · 끝없는 집행 · 수행 드론. 교리가 없으면 집행의 서약과 평범한 강림 그대로 */
import { describe, it, expect } from 'vitest';
import { missions, unitById } from '../src/data/registry';
import { refreshUnitStats } from '../src/engine/stats';
import { damageUnit, killUnit } from '../src/engine/combat';
import { heroUnit } from '../src/engine/hero';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { CHAIN_GAIN, ESCORT_HIT, SAVE_HEAL, SAVE_RAISE, exmDoctrine } from '../src/engine/exmachinaDoc';
import type { BattleState, UnitState } from '../src/engine/types';

function battle(doctrineId?: string, level = 20) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'exmachina', deputyId: 'dp_hana', doctrineId } as never, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  const h = heroUnit(s)!;
  s.units = s.units.filter((u) => u.side !== 'player' || u === h);
  s.wave = { ...s.wave, next: 1e9 } as never;
  h.pos = { x: ctx.mission.map.width / 2 + 270, y: ctx.mission.map.height / 2 };
  for (const p of ctx.mission.map.points) if (p.turret && s.points[p.id]) s.points[p.id].cooldown = 1e9;
  return { s, ctx, h };
}
type Ctx = ReturnType<typeof battle>['ctx'];
const run = (s: BattleState, ctx: Ctx, sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
const dummy = (s: BattleState, x: number, y: number, hp = 1e5): UnitState => {
  const id = 'en_infantry';
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y })!;
  const base = unitById.get(id)!.stats;
  e.buffs.push({ key: 'testDummy', until: 1e9, modifiers: [
    { stat: 'maxHp', op: 'add', value: hp - base.maxHp }, { stat: 'armor', op: 'add', value: -base.armor },
    { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 },
  ] });
  refreshUnitStats(e, unitById.get(id)!, s.modifiers.enemyAI, s.time);
  e.hp = e.stats.maxHp;
  return e;
};
/** 강림 한 번: 피해 · 착지한 뒤 */
function dive(s: BattleState, ctx: Ctx, to: { x: number; y: number }) {
  mstate(s, 'player').charge = 1;
  expect(useMechanicAt(s, ctx, to).ok).toBe(true);
  run(s, ctx, 2);
}

describe('엑스마키나 교리', () => {
  it('교리 없음: 강림은 적을 멈추고 아군을 20% 고친다. 부활의 빛은 되살리지 않는다', () => {
    const { s, ctx, h } = battle();
    expect(exmDoctrine(s)).toBeNull();
    const to = { x: h.pos.x + 300, y: h.pos.y };
    const e = dummy(s, to.x + 20, to.y);
    const a = spawnUnit(s, 'exm_warden', 'player', 'player', { x: to.x - 30, y: to.y })!;
    a.hp = a.stats.maxHp * 0.3; a.revived = true;
    dive(s, ctx, to);
    const lostBase = e.stats.maxHp - e.hp;
    expect(lostBase).toBeGreaterThan(300);
    expect(a.revived).toBe(true);
    expect(a.hp / a.stats.maxHp).toBeGreaterThan(0.45);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(exmDoctrine(battle('exm_docSanctum', 14).s)).toBeNull();
  });

  it('구원 강림: 둘레 아군 40% 회복 · 덜 맞기 · 방금 쓰러진 병력 둘이 되살아남. 적은 덜 아프고 멈춤 없음', () => {
    const { s, ctx, h } = battle('exm_docChoir');
    expect(exmDoctrine(s)).toBe('save');
    const to = { x: h.pos.x + 300, y: h.pos.y };
    const e = dummy(s, to.x + 20, to.y);
    const a = spawnUnit(s, 'exm_warden', 'player', 'player', { x: to.x - 30, y: to.y })!;
    a.hp = a.stats.maxHp * 0.1;
    const taken0 = a.stats.damageTaken ?? 1;
    // 쓰러진 병력 셋 (가장 최근 둘만 되살아난다)
    for (const id of ['exm_drone', 'exm_cannon', 'exm_warden']) { const d = spawnUnit(s, id, 'player', 'player', { x: h.pos.x - 200, y: h.pos.y })!; d.revived = true; killUnit(s, ctx, d); }
    const before = s.units.filter((u) => u.controller === 'player' && u.hp > 0).length;
    dive(s, ctx, to);
    expect(a.hp / a.stats.maxHp).toBeGreaterThan(0.1 + SAVE_HEAL - 0.05);
    expect(a.stats.damageTaken ?? 1).toBeLessThan(taken0);
    const back = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u !== a && u !== h);
    expect(back.length).toBe(before - 2 + SAVE_RAISE);
    expect(back.map((u) => u.defId).sort()).toEqual(['exm_cannon', 'exm_warden']);
    for (const u of back) expect(Math.hypot(u.pos.x - to.x, u.pos.y - to.y)).toBeLessThan(120);
    expect(s.docTally?.raised).toBe(2);
    const lost = e.stats.maxHp - e.hp;
    // 같은 자리, 교리 없음과 견주면 확실히 덜 아프다 (착지 뒤 창질은 같다)
    const b = battle();
    const be = dummy(b.s, b.h.pos.x + 320, b.h.pos.y);
    spawnUnit(b.s, 'exm_warden', 'player', 'player', { x: b.h.pos.x + 270, y: b.h.pos.y })!;
    dive(b.s, b.ctx, { x: b.h.pos.x + 300, y: b.h.pos.y });
    expect(lost).toBeLessThan((be.stats.maxHp - be.hp) * 0.85);
    expect(lost).toBeGreaterThan(100);
  });

  it('구원 강림: 봇은 다친 아군이 모인 싸움터로 내린다', () => {
    const { s, ctx, h } = battle('exm_docChoir');
    const spot = { x: h.pos.x + 260, y: h.pos.y };
    for (let i = 0; i < 4; i++) {
      const a = spawnUnit(s, 'exm_drone', 'player', 'player', { x: spot.x + i * 15, y: spot.y })!;
      a.hp = a.stats.maxHp * 0.3;
    }
    dummy(s, spot.x + 120, spot.y);
    mstate(s, 'player').charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(s.mechanic.descent).toBeTruthy();
  });

  it('끝없는 집행: 엑스마키나가 쓰러뜨린 적마다 강림 충전, 강림은 아군을 고치지 않고 엑스마키나는 더 아프게 맞는다', () => {
    const { s, ctx, h } = battle('exm_docJudge');
    const { h: h0 } = battle();
    expect(exmDoctrine(s)).toBe('chain');
    expect(h.stats.damageTaken ?? 1).toBeGreaterThan((h0.stats.damageTaken ?? 1) * 1.1);
    mstate(s, 'player').charge = 0.2;
    const e = dummy(s, h.pos.x + 30, h.pos.y, 50);
    damageUnit(s, ctx, e, 1000, h.uid);
    expect(e.hp).toBeLessThanOrEqual(0);
    expect(mstate(s, 'player').charge).toBeCloseTo(0.2 + CHAIN_GAIN, 2);
    // 남이 쓰러뜨리면 차지 않는다
    const f = dummy(s, h.pos.x + 30, h.pos.y, 50);
    killUnit(s, ctx, f);
    expect(mstate(s, 'player').charge).toBeCloseTo(0.2 + CHAIN_GAIN, 2);
    // 강림은 아군을 고치지 않는다
    const to = { x: h.pos.x + 300, y: h.pos.y };
    dummy(s, to.x + 20, to.y);
    const a = spawnUnit(s, 'exm_warden', 'player', 'player', { x: to.x - 30, y: to.y })!;
    a.hp = a.stats.maxHp * 0.3;
    dive(s, ctx, to);
    expect(a.hp / a.stats.maxHp).toBeLessThan(0.36);
  });

  it('수행 드론: 곁의 드론이 함께 내려와 둘레에 피해를 준다. 강림 충전은 느리다', () => {
    const { s, ctx, h } = battle('exm_docSanctum');
    expect(exmDoctrine(s)).toBe('escort');
    const b = battle();
    mstate(s, 'player').charge = 0; mstate(b.s, 'player').charge = 0;
    run(s, ctx, 4); run(b.s, b.ctx, 4);
    expect(mstate(s, 'player').charge / mstate(b.s, 'player').charge).toBeCloseTo(0.8, 1);
    const near = [0, 1, 2].map((i) => spawnUnit(s, 'exm_drone', 'player', 'player', { x: h.pos.x - 60, y: h.pos.y + i * 30 })!);
    const far = spawnUnit(s, 'exm_drone', 'player', 'player', { x: h.pos.x - 900, y: h.pos.y })!;
    const to = { x: h.pos.x + 400, y: h.pos.y };
    const e = dummy(s, to.x + 90, to.y);
    dive(s, ctx, to);
    for (const d of near) expect(Math.hypot(d.pos.x - to.x, d.pos.y - to.y)).toBeLessThan(200);
    expect(Math.hypot(far.pos.x - to.x, far.pos.y - to.y)).toBeGreaterThan(800);
    expect(s.docTally?.escort).toBe(3);
    expect(e.stats.maxHp - e.hp).toBeGreaterThan(ESCORT_HIT);
  });
});
