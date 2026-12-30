import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { MUSTER_WAIT, tacticOf } from '../src/engine/tactics';
import type { Difficulty, MissionDef, WaveDef, WaveTactic } from '../src/engine/types';

const base = missions.find((m) => m.id === 'relayCapture')!;
const wave = (id: string, tactic?: WaveTactic, at = 1): WaveDef => ({
  id, label: id, trigger: { type: 'time', at }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 5, tactic,
  groups: [{ unitId: base.waves.find((w) => !w.pathId)!.groups[0].unitId, count: 4, spawnInterval: 1 }],
});
const make = (waves: WaveDef[], difficulty: Difficulty = 'normal') => {
  const mission: MissionDef = { ...base, waves };
  return createBattle({ mission, loadout: { mainCommanderId: commanders[0].id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10, difficulty, seed: 3 });
};
const run = (a: ReturnType<typeof make>, sec: number) => { for (let i = 0; i < sec * 30; i++) step(a.state, a.ctx); };
const foes = (a: ReturnType<typeof make>, id: string) => a.state.units.filter((u) => u.waveId === id && u.hp > 0);

describe('적 지휘 (4.16)', () => {
  it('보통 난이도에서는 수법을 적지 않은 웨이브가 예전대로 곧장 온다', () => {
    const a = make([wave('w0'), wave('w1'), wave('w2'), wave('w3')]);
    run(a, 3);
    expect(a.state.wavePlans).toBeUndefined();
    expect(foes(a, 'w1').every((u) => u.order.type === 'advance' && !('via' in u.order && u.order.via))).toBe(true);
  });

  it('어려움에서는 웨이브 순서대로 없음·우회·집결·약한 쪽', () => {
    const a = make([wave('w0'), wave('w1'), wave('w2'), wave('w3'), wave('w4')], 'hard');
    expect(a.ctx.mission.waves.map((w) => tacticOf(a.state, a.ctx, w))).toEqual([undefined, 'flank', 'muster', 'weakest', undefined]);
    // 경로 웨이브(열차)는 건드리지 않는다
    expect(tacticOf(a.state, a.ctx, { ...wave('w1'), pathId: 'x' })).toBeUndefined();
  });

  it('매우 어려움(4.27)에서는 쉬는 웨이브 없이 우회·집결·약한 쪽', () => {
    const a = make([wave('w0'), wave('w1'), wave('w2'), wave('w3')], 'veryHard');
    expect(a.ctx.mission.waves.map((w) => tacticOf(a.state, a.ctx, w))).toEqual(['flank', 'muster', 'weakest', 'flank']);
    const e = make([wave('w0'), wave('w1')], 'extreme');
    expect(e.ctx.mission.waves.map((w) => tacticOf(e.state, e.ctx, w))).toEqual(['flank', 'muster']);
  });

  it('5.197.8 쥘 것이 없는 자리에 닿은 적은 멈춰 선다', () => {
    const mission = missions.find((m) => m.id === 'firstTunnel')!;
    const { state, ctx } = createBattle({ mission, loadout: { mainCommanderId: commanders[0].id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10, difficulty: 'normal', seed: 3 });
    const at = ctx.pointDefs.get('node1')!.pos;
    const us = [0, 1, 2].map((i) => spawnUnit(state, 'cd_worm', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y + i * 40 }, { type: 'advance', pointId: 'node1' })!);
    for (let i = 0; i < 30 * 12; i++) step(state, ctx);
    for (const u of us) expect(Math.hypot(u.pos.x - at.x, u.pos.y - at.y)).toBeLessThan(110);
    expect(us.some((u) => u.vel.x === 0 && u.vel.y === 0)).toBe(true);
  });

  it('5.197.7 이야기상 갈 곳이 정해진 무리는 난이도 때문에 다른 곳으로 방향을 틀지 않는다', () => {
    const mission = missions.find((m) => m.id === 'truthConvoy')!;
    const { state, ctx } = createBattle({ mission, loadout: { mainCommanderId: commanders[0].id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10, difficulty: 'hard', seed: 3 });
    expect(tacticOf(state, ctx, mission.waves.find((w) => w.id === 't08')!)).toBeUndefined(); // 본기지로 가는 무리
    expect(tacticOf(state, ctx, mission.waves.find((w) => w.id === 't05')!)).toBe('weakest');  // 작전이 직접 적은 수법은 그대로
  });

  it('매우 어려움 적은 어려움보다 체력·공격력·장갑이 높다', () => {
    const id = base.waves.find((w) => !w.pathId)!.groups[0].unitId;
    const hp = (d: Difficulty) => { const a = make([wave('w0')], d); run(a, 3); return foes(a, 'w0')[0].stats; };
    const h = hp('hard'), v = hp('veryHard');
    expect(v.maxHp).toBeGreaterThan(h.maxHp * 1.25);
    expect(v.attackDamage).toBeGreaterThan(h.attackDamage);
    expect(v.armor).toBe(h.armor + 1);
    const x = hp('extreme');
    expect(x.maxHp).toBeGreaterThan(v.maxHp * 1.2);
    expect(x.attackDamage).toBeGreaterThan(v.attackDamage);
    expect(id).toBeTruthy();
  });

  it('우회: 거쳐 갈 곳을 들르고, 닿으면 원래 목표로 간다', () => {
    const a = make([wave('f', 'flank')]);
    run(a, 2);
    const plan = a.state.wavePlans!.f;
    expect(plan.via).toBeDefined();
    const u = foes(a, 'f')[0];
    expect(u.order.type === 'advance' && u.order.via).toEqual(plan.via);
    // 거쳐 갈 곳은 출현→목표 직선에서 벗어나 있다
    const sp = a.ctx.pointDefs.get('spE')!.pos, tg = a.ctx.pointDefs.get('playerBase')!.pos;
    const cross = Math.abs((tg.x - sp.x) * (plan.via!.y - sp.y) - (tg.y - sp.y) * (plan.via!.x - sp.x)) / Math.hypot(tg.x - sp.x, tg.y - sp.y);
    expect(cross).toBeGreaterThan(150);
    u.pos = { ...plan.via! };
    run(a, 0.2);
    expect(u.order).toEqual({ type: 'advance', pointId: 'playerBase' });
  });

  it('집결: 다 나올 때까지 출현 지점에 머물다가 한꺼번에 출발', () => {
    const a = make([wave('m', 'muster')]);
    run(a, 2);
    const hold = a.state.wavePlans!.m.holdUntil!;
    expect(hold).toBeCloseTo(1 + 3 + MUSTER_WAIT, 0); // 4기, 1초 간격 → 마지막이 3초 뒤
    const sp = a.ctx.pointDefs.get('spE')!.pos;
    run(a, hold - a.state.time - 1);
    expect(foes(a, 'm')).toHaveLength(4);
    expect(foes(a, 'm').every((u) => Math.hypot(u.pos.x - sp.x, u.pos.y - sp.y) < 80)).toBe(true);
    run(a, 4);
    expect(foes(a, 'm').every((u) => u.order.type === 'advance' && u.order.holdUntil === undefined)).toBe(true);
    expect(foes(a, 'm').every((u) => Math.hypot(u.pos.x - sp.x, u.pos.y - sp.y) > 60)).toBe(true);
  });

  it('약한 쪽: 지키는 병력이 없는 내 거점을 노린다', () => {
    const a = make([wave('k', 'weakest', 5)]);
    // 자재 광맥 2 를 내 것으로 (기지 앞에는 시작 병력이 있다)
    a.state.points.alloy2.owner = 'player';
    run(a, 6);
    expect(a.state.wavePlans!.k.pointId).toBe('alloy2');
    expect(foes(a, 'k').every((u) => u.order.type === 'advance' && u.order.pointId === 'alloy2')).toBe(true);
    expect(a.state.radio.some((r) => r.text.includes('수비가 얇은'))).toBe(true);
  });
});
