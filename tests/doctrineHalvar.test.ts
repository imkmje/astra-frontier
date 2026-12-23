/* 케일(halvar) 교리 — 창 울타리 · 연속 돌격 · 마을의 부름 (교리가 없으면 긴 창 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { heroUnit } from '../src/engine/hero';
import { mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { BRACE_RANGE, BRACE_SLOW, BRACE_TAKEN, CALL_COUNT, CALL_EVERY, CALL_FIRST, CALL_KILLS, CHAIN_MAX, CHAIN_SLOW, hlvDoctrine } from '../src/engine/halvarDoc';
import { commanderById, missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

function battle(doc?: string) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'halvar', deputyId: 'dp_hana', doctrineId: doc }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  s.wave = { ...s.wave, next: 1e9 } as never;
  s.auto.skillSet = [];
  return { s, ctx, h: heroUnit(s)! };
}
const foe = (s: BattleState, x: number, y: number, hp?: number) => {
  const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y })!;
  e.stats.attackDamage = 0;
  if (hp !== undefined) e.hp = hp;
  return e;
};
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };

describe('케일 교리', () => {
  it('데이터: id·레벨은 그대로, 둘은 긴 창 대신이고 마을의 부름만 긴 창을 그대로 둔다', () => {
    const c = commanderById.get('halvar')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['hlv_docWall', 'hlv_docHunt', 'hlv_docFrost']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['창 울타리 교리', '연속 돌격 교리', '마을의 부름 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) {
      const keep = d.id === 'hlv_docFrost';
      expect(d.description.startsWith(keep ? '긴 창은 그대로:' : '긴 창 대신:'), d.id).toBe(true);
      expect(d.modifiers, d.id).toEqual(keep ? c.passive.modifiers : []);
    }
  });

  it('교리 없음: 긴 창 그대로, 서 있어도 울타리가 없고 돌격은 15초·몸 지킴, 창잡이를 만들 수 있다', () => {
    const { s, ctx, h } = battle();
    expect(hlvDoctrine(s)).toBeNull();
    const m = mechanicOf(s)!;
    expect(m.type === 'phaseDash' && m.recharge).toBe(15);
    expect(m.type === 'phaseDash' && m.guard?.reduce).toBe(0.4);
    expect(s.buildable).toContain('hlv_spear');
    const sp = spawnUnit(s, 'hlv_spear', 'player', 'player', { x: h.pos.x + 30, y: h.pos.y + 200 })!;
    const r0 = sp.stats.attackRange;
    expect(r0).toBeCloseTo(commanderById.get('halvar')!.units[0].stats.attackRange * 1.1, 3);
    run(s, ctx, 3);
    expect(sp.hlvBraced).toBeFalsy();
  });

  it('창 울타리: 2초 서 있으면 덜 맞고 사거리가 늘며, 곁의 적이 느려진다. 움직이면 풀린다', () => {
    const { s, ctx, h } = battle('hlv_docWall');
    expect(hlvDoctrine(s)).toBe('brace');
    const sp = spawnUnit(s, 'hlv_spear', 'player', 'player', { x: h.pos.x + 30, y: h.pos.y + 200 })!;
    const r0 = sp.stats.attackRange, t0 = sp.stats.damageTaken ?? 1;
    expect(r0).toBeCloseTo(commanderById.get('halvar')!.units[0].stats.attackRange, 3); // 긴 창(사거리 +10%)이 없다
    run(s, ctx, 2.6);
    expect(sp.hlvBraced).toBe(true);
    expect(sp.stats.attackRange).toBeCloseTo(r0 * (1 + BRACE_RANGE), 2);
    expect(sp.stats.damageTaken).toBeCloseTo(t0 * (1 - BRACE_TAKEN), 3);
    const e = foe(s, sp.pos.x + 60, sp.pos.y);
    e.stats.moveSpeed = 40;
    run(s, ctx, 0.5);
    expect(e.slowFactor).toBeLessThanOrEqual(BRACE_SLOW + 1e-6);
    sp.order = { type: 'move', pos: { x: sp.pos.x - 300, y: sp.pos.y } };
    run(s, ctx, 0.6);
    expect(sp.hlvBraced).toBe(false);
    expect(sp.stats.attackRange).toBeCloseTo(r0, 2);
  });

  it('연속 돌격: 돌격으로 쓰러뜨리면 충전이 다시 차고(3번까지), 못 쓰러뜨리면 그대로 0. 충전 20초, 몸 지킴 없음', () => {
    const { s, ctx, h } = battle('hlv_docHunt');
    expect(hlvDoctrine(s)).toBe('chain');
    const m = mechanicOf(s)!;
    expect(m.type === 'phaseDash' && m.recharge).toBeCloseTo(15 * CHAIN_SLOW, 5);
    expect(m.type === 'phaseDash' && m.guard).toBeUndefined();
    const dash = (kill: boolean) => {
      const at = { ...h.pos };
      const e = foe(s, at.x + 120, at.y, kill ? 5 : undefined);
      if (!kill) { e.stats.maxHp = 99999; e.hp = 99999; }
      const ok = useMechanicAt(s, ctx, { x: at.x + 250, y: at.y }).ok;
      s.units = s.units.filter((u) => u.side !== 'enemy');
      h.pos = { ...at };
      return ok;
    };
    s.mechanic.charge = 1;
    for (let i = 0; i < CHAIN_MAX; i++) {
      expect(dash(true)).toBe(true);
      expect(s.mechanic.charge).toBe(1);
    }
    expect(dash(true)).toBe(true); // 네 번째는 다시 차지 않는다
    expect(s.mechanic.charge).toBe(0);
    expect(s.hlvChain).toBe(0);
    s.mechanic.charge = 1;
    expect(dash(false)).toBe(true);
    expect(s.mechanic.charge).toBe(0);
  });

  it('마을의 부름: 창잡이를 만들 수 없고, 내 병력이 정해진 수를 쓰러뜨릴 때마다 창잡이 2기가 케일 곁으로 온다', () => {
    const { s, ctx, h } = battle('hlv_docFrost');
    expect(hlvDoctrine(s)).toBe('call');
    expect(s.buildable).not.toContain('hlv_spear');
    expect(s.auto.produceSet).not.toContain('hlv_spear');
    const spears = () => s.units.filter((u) => u.hp > 0 && u.defId === 'hlv_spear' && u.controller === 'player').length;
    const n0 = spears();
    expect(s.hlvCalled ?? 0).toBeGreaterThanOrEqual(CALL_FIRST); // 전투를 열 때 함께 온 창잡이
    for (let i = 0; i < CALL_KILLS - 1; i++) damageUnit(s, ctx, foe(s, h.pos.x + 200, h.pos.y, 5), 999, h.uid, 999);
    expect(spears()).toBe(n0);
    damageUnit(s, ctx, foe(s, h.pos.x + 200, h.pos.y, 5), 999, h.uid, 999);
    expect(spears()).toBe(n0 + CALL_COUNT);
    const fresh = s.units.filter((u) => u.defId === 'hlv_spear').slice(-1)[0];
    expect(Math.hypot(fresh.pos.x - h.pos.x, fresh.pos.y - h.pos.y)).toBeLessThan(60);
    // 적끼리(내 병력이 아닌 것이) 쓰러뜨린 것은 세지 않는다
    for (let i = 0; i < CALL_KILLS; i++) damageUnit(s, ctx, foe(s, h.pos.x + 200, h.pos.y, 5), 999, null, 999);
    expect(spears()).toBe(n0 + CALL_COUNT);
    // 쓰러뜨리지 못해도 시간이 지나면 하나씩 온다
    const came = s.hlvCalled ?? 0;
    run(s, ctx, CALL_EVERY * 2);
    expect((s.hlvCalled ?? 0) - came).toBe(2);
  });
});
