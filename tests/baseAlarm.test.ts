import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { commandDefendBase, createBattle, step } from '../src/engine/simulation';
import { damagePoint } from '../src/engine/combat';
import { spawnUnit } from '../src/engine/spawn';
import { ALARM_QUIET, baseAlarmOf } from '../src/engine/radio';

/** 5.124 기지 경보: 첫 타격에 바로 알리고, 전군 방어로 병력을 불러들인다 */
const mission = missions.find((m) => m.id === 'cradleWake')!;
const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
const make = () => {
  const b = createBattle({ mission, loadout: { mainCommanderId: 'volkova', deputyId: 'dp_hana' } as never, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, difficulty: 'normal', seed: 1 } as never);
  b.state.units = b.state.units.filter((u) => u.controller === 'player');
  return b;
};
const alarms = (s: ReturnType<typeof make>['state']) => s.baseAlarm?.raised ?? 0;

describe('기지 경보', () => {
  it('첫 타격에 알리고, 이어지는 타격에는 되풀이하지 않는다', () => {
    const { state: s, ctx } = make();
    step(s, ctx, 1 / 30);
    expect(baseAlarmOf(s, ctx)).toBeNull();
    for (let i = 0; i < 20; i++) { damagePoint(s, base.id, 10); step(s, ctx, 1 / 30); }
    expect(alarms(s)).toBe(1);
    expect(baseAlarmOf(s, ctx)!.ratio).toBeLessThan(1);
    for (let t = 0; t < ALARM_QUIET + 1; t += 1 / 30) { s.units = s.units.filter((u) => u.controller === 'player'); step(s, ctx, 1 / 30); }
    expect(baseAlarmOf(s, ctx)).toBeNull();
    damagePoint(s, base.id, 10); step(s, ctx, 1 / 30);
    expect(alarms(s)).toBe(2);
  });
  it('전군 방어는 멀리 나간 병력을 기지로 부른다', () => {
    const { state: s, ctx } = make();
    for (const u of s.units) u.pos = { x: base.pos.x + 1200, y: base.pos.y };
    const n = commandDefendBase(s, ctx);
    expect(n).toBeGreaterThan(0);
    for (const u of s.units.filter((x) => x.stats.moveSpeed > 0)) {
      expect(u.order.type).toBe('attackMove');
      if (u.order.type === 'attackMove') expect(Math.hypot(u.order.pos.x - base.pos.x, u.order.pos.y - base.pos.y)).toBeLessThan(420);
    }
  });
  it('일부만 방어는 가까운 병력부터 필요한 만큼만 부른다', () => {
    const { state: s, ctx } = make();
    for (let i = 0; i < 14; i++) spawnUnit(s, s.buildable[0], 'player', 'player', { x: base.pos.x + 600 + i * 60, y: base.pos.y }, { type: 'idle' });
    s.units = s.units.slice(-14);
    const before = s.units.map((u) => u.order);
    expect(commandDefendBase(s, ctx, true)).toBe(3); // 적이 없으면 3기
    expect(s.units.map((u, i) => u.order !== before[i])).toEqual(s.units.map((_, i) => i < 3));
    for (let i = 0; i < 2; i++) spawnUnit(s, 'en_rammer', 'enemy', 'enemyAI', { x: base.pos.x + 100, y: base.pos.y + i * 10 }, { type: 'idle' });
    const n = commandDefendBase(s, ctx, true);
    expect(n).toBeGreaterThan(3);
    expect(n).toBeLessThan(14);
    for (let i = 0; i < 40; i++) spawnUnit(s, 'en_rammer', 'enemy', 'enemyAI', { x: base.pos.x + 100, y: base.pos.y + i * 5 }, { type: 'idle' });
    expect(commandDefendBase(s, ctx, true)).toBe(14); // 적이 아주 많으면 모두
  });
});
