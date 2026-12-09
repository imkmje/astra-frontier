/** 3.5.0: 기원 특성 + 위상 기원 베일 (위상 회피 · 위상 관문) */
import { describe, expect, it } from 'vitest';
import { missions, unitById } from '../src/data/registry';
import { step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { baseGate, mechanicTargetValid, useMechanicAt } from '../src/engine/mechanics';
import { startBot } from './bot';

const setup = (main: string) => {
  const r = startBot({ missionId: missions[0].id, main, deputy: 'dp_hana', level: 5 });
  r.s.auto.produceSet = []; r.s.auto.skillSet = [];
  r.s.units = r.s.units.filter((u) => u.side !== 'player' || u.controller !== 'player'); // 시작 분대 치우기
  const base = r.ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + base.radius + 160, y: base.pos.y };
  // 지도 안쪽의 먼 전선 자리 (기지에서 900 이상)
  const W = r.ctx.mission.map.width;
  const far = { x: Math.min(W - 120, base.pos.x + 1000), y: base.pos.y + 60 };
  return { ...r, at, far };
};

describe('3.5 기원 특성', () => {
  it('강철: 자기 병력 장갑 +1', () => {
    const { s, ctx, at } = setup('ironclad');
    const u = spawnUnit(s, 'icl_scoutCar', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    expect(u.stats.armor).toBeGreaterThanOrEqual(unitById.get('icl_scoutCar')!.stats.armor + 1);
  });

  it('공생: 생체 병력 재생에 0.3% 가 더해진다', () => {
    const { s, ctx, at } = setup('selin');
    const u = spawnUnit(s, 'sel_stalker', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    expect(u.stats.regen).toBeCloseTo(0.013, 5);
  });

  it('위상: 첫 공격은 흘리고, 바로 다음 공격은 맞는다. 8초 뒤 다시 흘린다', () => {
    const { s, ctx, at } = setup('veil');
    const u = spawnUnit(s, 'vel_lancer', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    expect(u.stats.phaseEvade).toBe(8);
    const hp0 = u.hp;
    damageUnit(s, ctx, u, 50);
    expect(u.hp).toBe(hp0);
    damageUnit(s, ctx, u, 50);
    expect(u.hp).toBeLessThan(hp0);
    const hp1 = u.hp;
    s.time += 8.1;
    damageUnit(s, ctx, u, 50);
    expect(u.hp).toBe(hp1);
  });

  it('위상 회피는 잔피해(5 미만)에는 쓰이지 않는다', () => {
    const { s, ctx, at } = setup('veil');
    const u = spawnUnit(s, 'vel_warden', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    damageUnit(s, ctx, u, 3);
    expect(u.phaseReadyAt ?? 0).toBe(0);
  });
});

describe('3.5 위상 관문', () => {
  it('기지 관문이 처음부터 서 있고, 충전 전에는 전선 관문을 세울 수 없다', () => {
    const { s, ctx, at } = setup('veil');
    spawnUnit(s, 'vel_lancer', 'player', 'player', at, { type: 'idle' });
    step(s, ctx);
    expect(s.mechanic.gates).toEqual([baseGate(ctx)]);
    expect(mechanicTargetValid(s, ctx, at)).toBe(false);
    expect(useMechanicAt(s, ctx, at)).toEqual({ ok: false, reason: 'charge' });
  });

  it('충전되면 아군 곁에만 세울 수 있고, 세우면 충전이 비고 관문이 둘이 된다', () => {
    const { s, ctx, far } = setup('veil');
    spawnUnit(s, 'vel_lancer', 'player', 'player', far, { type: 'idle' });
    step(s, ctx);
    s.mechanic.charge = 1;
    expect(mechanicTargetValid(s, ctx, { x: far.x, y: far.y - 900 })).toBe(false);
    expect(useMechanicAt(s, ctx, far)).toEqual({ ok: true });
    expect(s.mechanic.gates?.length).toBe(2);
    expect(s.mechanic.charge).toBe(0);
  });

  it('먼 곳으로 가는 병력은 기지 관문으로 들어가 전선 관문으로 건너간다', () => {
    const { s, ctx, far } = setup('veil');
    spawnUnit(s, 'vel_lancer', 'player', 'player', far, { type: 'idle' });
    step(s, ctx);
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, far);
    const g0 = baseGate(ctx);
    const walker = spawnUnit(s, 'vel_lancer', 'player', 'player', { x: g0.x - 30, y: g0.y }, { type: 'move', pos: { x: far.x + 60, y: far.y + 40 } })!;
    for (let i = 0; i < 30 * 3; i++) step(s, ctx);
    expect(walker.gateAt).toBeDefined();
    expect(Math.hypot(walker.pos.x - far.x, walker.pos.y - far.y)).toBeLessThan(260);
  });

  it('가까운 곳으로 가는 병력이나 다른 사령관의 병력은 관문을 타지 않는다', () => {
    const { s, ctx, far } = setup('veil');
    spawnUnit(s, 'vel_lancer', 'player', 'player', far, { type: 'idle' });
    step(s, ctx);
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, far);
    const g0 = baseGate(ctx);
    const near = spawnUnit(s, 'vel_lancer', 'player', 'player', g0, { type: 'move', pos: { x: g0.x, y: g0.y + 150 } })!;
    const ally = spawnUnit(s, 'vel_lancer', 'player', 'allyAI', g0, { type: 'move', pos: { x: far.x + 60, y: far.y + 40 } })!;
    for (let i = 0; i < 30 * 2; i++) step(s, ctx);
    expect(near.gateAt).toBeUndefined();
    expect(ally.gateAt).toBeUndefined();
  });

  it('관문 상태는 저장·이어 하기(JSON)를 거쳐도 그대로다', () => {
    const { s, ctx, at } = setup('veil');
    spawnUnit(s, 'vel_lancer', 'player', 'player', at, { type: 'idle' });
    step(s, ctx);
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, at);
    expect(JSON.parse(JSON.stringify(s.mechanic))).toEqual(s.mechanic);
  });
});
