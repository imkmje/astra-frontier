/** 4.71 아스테르 (항성 지휘형): 트와일라잇 동력 · 궤도 포격 · 보급 투하 · 방어막 · 주포 궁극기 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions } from '../src/data/registry';
import { mechanicOf, mechanicTargetValid, setShipPick, shipOf, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import type { BattleState } from '../src/engine/types';

function battle(level = ULT_UNLOCK) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'aster', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  const mine = s.units.find((u) => u.controller === 'player')!;
  return { s, ctx, at: { ...mine.pos } };
}
const foe = (s: BattleState, x: number, y: number) => {
  const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y })!;
  e.stats.moveSpeed = 0; e.stats.attackDamage = 0;
  return e;
};
const run = (s: BattleState, ctx: ReturnType<typeof battle>['ctx'], sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
const ship = (s: BattleState) => {
  const m = mechanicOf(s)!;
  if (m.type !== 'orbitalShip') throw new Error('mech');
  return m;
};

describe('아스테르 (4.71)', () => {
  it('항성 지휘형이고 영웅이 아니며, 궁극기는 위치를 고른다', () => {
    const c = commanderById.get('aster')!;
    expect(c.origin).toBe('항성');
    expect(c.hero).toBeUndefined();
    expect(c.ultimate?.targeting.type).toBe('point');
    expect(c.mechanic?.type).toBe('orbitalShip');
  });

  it('동력: 천천히 차고, 내 병력이 적과 맞붙으면 더 빨리 찬다', () => {
    const { s, ctx, at } = battle();
    const m = ship(s);
    s.mechanic.shipPower = 0;
    run(s, ctx, 4);
    const idle = shipOf(s)!.power;
    expect(idle).toBeGreaterThan(m.rate * 3.5);
    expect(idle).toBeLessThan(m.rate * 4.5);
    const f = foe(s, at.x + 60, at.y);
    s.mechanic.shipPower = 0;
    for (const end = s.time + 4; s.time < end;) { step(s, ctx); f.hp = f.stats.maxHp; } // 적이 쓰러지지 않게
    expect(shipOf(s)!.power).toBeGreaterThan(idle * 1.6);
    // 최대치를 넘지 않는다
    s.mechanic.shipPower = m.maxPower - 0.1;
    run(s, ctx, 2);
    expect(shipOf(s)!.power).toBe(m.maxPower);
  });

  it('궤도 포격: 동력을 쓰고, 표시된 뒤 잠시 지나 포탄이 떨어져 적을 때린다. 동력이 모자라면 못 쓴다', () => {
    const { s, ctx, at } = battle();
    const m = ship(s);
    const target = { x: at.x + 600, y: at.y };
    const e = foe(s, target.x, target.y);
    s.mechanic.shipPower = m.barrage.cost - 1;
    setShipPick(s, 'barrage');
    expect(useMechanicAt(s, ctx, target)).toEqual({ ok: false, reason: 'charge' });
    s.mechanic.shipPower = 60;
    // 포격은 아군과 멀리 떨어진 곳에도 쓸 수 있다
    expect(mechanicTargetValid(s, ctx, target)).toBe(true);
    expect(useMechanicAt(s, ctx, target).ok).toBe(true);
    expect(s.mechanic.shipPower).toBeCloseTo(60 - m.barrage.cost, 3);
    expect(s.mechanic.shipCalls?.length).toBe(1);
    const hp0 = e.hp;
    run(s, ctx, m.barrage.delay * 0.5);
    expect(e.hp).toBe(hp0);                       // 아직 떨어지지 않았다
    run(s, ctx, m.barrage.delay + m.barrage.shells * m.barrage.interval + 1);
    expect(s.mechanic.shipCalls?.length ?? 0).toBe(0);
    expect(e.hp).toBeLessThan(hp0);
  });

  it('보급 투하: 아군 곁에만, 원 안의 내 병력이 회복하고 자원을 받는다', () => {
    const { s, ctx, at } = battle();
    const m = ship(s);
    s.mechanic.shipPower = 100;
    setShipPick(s, 'supply');
    expect(mechanicTargetValid(s, ctx, { x: at.x + 2000, y: at.y + 2000 })).toBe(false);
    const u = s.units.find((x) => x.controller === 'player')!;
    u.hp = u.stats.maxHp * 0.3;
    const hp0 = u.hp, alloy0 = s.resources.alloy, ether0 = s.resources.ether;
    expect(useMechanicAt(s, ctx, u.pos).ok).toBe(true);
    run(s, ctx, m.supply.delay + 0.2);
    expect(u.hp).toBeGreaterThan(hp0 + m.supply.heal * 0.9);
    expect(s.resources.alloy).toBeGreaterThanOrEqual(alloy0 + m.supply.alloy);
    expect(s.resources.ether).toBeGreaterThanOrEqual(ether0 + m.supply.ether);
  });

  it('방어막: 아군 곁에 방벽 돔이 선다', () => {
    const { s, ctx, at } = battle();
    const m = ship(s);
    s.mechanic.shipPower = 100;
    setShipPick(s, 'shield');
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(s.mechanic.shipPower).toBeCloseTo(100 - m.shield.cost, 3);
    run(s, ctx, m.shield.delay + 0.1);
    const dome = s.effects.find((e) => e.effect.kind === 'barrier' && !e.done);
    expect(dome).toBeTruthy();
    expect(dome!.hp).toBeCloseTo(m.shield.hp, 0);
  });

  it('궁극기 트와일라잇 주포: 고른 곳에 큰 피해 (곧바로가 아니라 표시 뒤에)', () => {
    const { s, ctx, at } = battle();
    const p = { x: at.x + 500, y: at.y };
    const e = foe(s, p.x, p.y);
    e.stats.maxHp = e.hp = 5000;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', p).ok).toBe(true);
    run(s, ctx, 0.3);
    const early = e.hp;
    run(s, ctx, 3);
    expect(e.hp).toBeLessThan(early - 280);   // 중간 주포(300)
    // 4.72 6초 넘게 퍼붓고 마지막 주포까지: 뒤늦게 들어온 적도 맞는다
    const late = foe(s, p.x, p.y);
    const hp0 = late.hp;
    run(s, ctx, 3.5);
    expect(late.hp).toBeLessThan(hp0);
    expect(hp0 - late.hp).toBeGreaterThan(Math.min(hp0, 300));
  });

  it('AI: 적이 뭉쳐 있으면 포격, 다친 병력이 모이면 보급을 부른다', () => {
    const { s, ctx, at } = battle();
    s.mechanic.shipPower = 50;
    for (let i = 0; i < 5; i++) foe(s, at.x + 200 + (i % 3) * 20, at.y + Math.floor(i / 3) * 20);
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(s.mechanic.shipCalls?.[0].kind).toBe('barrage');
    // 적 없이 다친 병력만 모였을 때
    const b = battle();
    b.s.mechanic.shipPower = 40;
    const mine = b.s.units.filter((u) => u.controller === 'player');
    for (const u of mine) { u.pos = { ...b.at }; u.hp = u.stats.maxHp * 0.3; }
    expect(mine.length).toBeGreaterThanOrEqual(3);
    expect(planMechanic(b.s, b.ctx, 'player')).toBe(true);
    expect(b.s.mechanic.shipCalls?.[0].kind).toBe('supply');
  });
});
