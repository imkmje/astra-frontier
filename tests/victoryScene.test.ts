import { describe, expect, it } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { fleeStep, victorySpot } from '../src/engine/victoryScene';
import { killUnit } from '../src/engine/combat';
import { unitById } from '../src/data/roster';
import { missions } from '../src/data/registry';

describe('5.141 이긴 순간의 장면', () => {
  const m = missions.find((x) => x.id === 'hiveHeart')!;
  const make = () => {
    const b = createBattle({ mission: m, loadout: { mainCommanderId: 'volkova', deputyId: 'dp_hana' } as never, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, difficulty: 'normal', seed: 1 } as never);
    for (let i = 0; i < 30 * 90; i++) step(b.state, b.ctx);
    return b;
  };
  it('남은 적은 우리 기지에서 멀어지고 우리 병력은 제자리에 선다. 아무도 죽지 않는다', () => {
    const b = make(), base = m.map.points.find((p) => p.kind === 'playerBase')!.pos;
    b.state.outcome = 'victory';
    const at = new Map(b.state.units.map((u) => [u.uid, { ...u.pos, hp: u.hp }]));
    const foes = b.state.units.filter((u) => u.side === 'enemy' && u.stats.moveSpeed > 0), mine = b.state.units.filter((u) => u.side === 'player');
    expect(foes.length).toBeGreaterThan(0); expect(mine.length).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) fleeStep(b.state, b.ctx, 1 / 30);
    const far = (p: { x: number; y: number }) => Math.hypot(p.x - base.x, p.y - base.y);
    const gone = foes.filter((u) => far(u.pos) > far(at.get(u.uid)!) + 40).length;
    expect(gone).toBeGreaterThanOrEqual(foes.length * 0.7);
    for (const u of mine) expect([u.pos.x, u.pos.y]).toEqual([at.get(u.uid)!.x, at.get(u.uid)!.y]);
    for (const u of b.state.units) { expect(u.hp).toBe(at.get(u.uid)!.hp); expect(Number.isFinite(u.pos.x + u.pos.y + u.facing)).toBe(true); expect(u.pos.x).toBeGreaterThanOrEqual(-60); expect(u.pos.x).toBeLessThanOrEqual(m.map.width + 60); }
  });
  it('싸우는 중에는 아무것도 하지 않는다', () => {
    const b = make(), u = b.state.units.find((x) => x.side === 'enemy' && x.stats.moveSpeed > 0)!, x = u.pos.x;
    fleeStep(b.state, b.ctx, 1); expect(u.pos.x).toBe(x);
  });
  it('방금 쓰러뜨린 보스, 마지막 목표 지점, 지킨 기지 차례로 비출 자리를 고른다', () => {
    const { state: s, ctx } = make(), spot = (objectives: unknown[]) => victorySpot(s, { ...ctx, mission: { ...ctx.mission, objectives } } as never);
    const core = m.map.points.find((p) => p.kind === 'core')!, base = m.map.points.find((p) => p.kind === 'playerBase')!;
    s.bossFell = undefined;
    expect(spot([{ id: 'a', type: 'destroy', pointId: core.id, label: '' }])).toEqual(core.pos);
    expect(spot([{ id: 'a', type: 'holdOut', duration: 10, label: '' }])).toEqual(base.pos);
    expect(spot([{ id: 'a', type: 'escort', label: '' }])).toBeNull();
    s.bossFell = { at: s.time - 0.5, x: 11, y: 22 };
    expect(spot([{ id: 'a', type: 'bossRush', label: '', stages: [] }])).toEqual({ x: 11, y: 22 });
    s.bossFell.at = s.time - 30;
    expect(spot([{ id: 'a', type: 'bossRush', label: '', stages: [] }])).toBeNull();
  });
  it('적 보스가 쓰러진 자리를 적어 두고, 다른 병력은 적지 않는다', () => {
    const { state: s, ctx } = make(); s.bossFell = undefined;
    killUnit(s, ctx, s.units.find((u) => u.side === 'enemy' && !unitById.get(u.defId)!.tags.includes('boss'))!);
    expect(s.bossFell).toBeUndefined();
    const u = s.units.find((x) => x.side === 'enemy' && x.hp > 0)!; u.defId = [...unitById.values()].find((d) => d.tags.includes('boss'))!.id; const at = { ...u.pos };
    killUnit(s, ctx, u); expect(s.bossFell).toEqual({ at: s.time, ...at });
  });
});
