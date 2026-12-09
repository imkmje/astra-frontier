/* 3.35: 에코 · 망령 일으키기 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicTargetValid, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { damageUnit } from '../src/engine/combat';
import { missions, commanders } from '../src/data/registry';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'echo', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const kill = (s: ReturnType<typeof setup>['s'], ctx: ReturnType<typeof setup>['ctx'], x: number, y: number) => {
  const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  damageUnit(s, ctx, e, 99999, null, 99);
  return e;
};

describe('에코 (3.35)', () => {
  it('사령관 자료가 등록되어 있다', () => {
    const c = commanders.find((x) => x.id === 'echo')!;
    expect(c.origin).toBe('잔향');
    expect(c.mechanic?.type).toBe('raiseDead');
    expect(c.units).toHaveLength(4);
  });

  it('쓰러진 적은 넋으로 남고, 일으키면 그 적이 잠시 내 편이 된다', () => {
    const { s, ctx, at } = setup();
    for (let k = 0; k < 3; k++) kill(s, ctx, at.x + 60, at.y + k * 20);
    expect(s.mechanic.remnants).toHaveLength(3);
    expect(mechanicTargetValid(s, ctx, { x: at.x + 60, y: at.y + 20 })).toBe(false); // 충전 전
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x + 60, y: at.y + 20 }).ok).toBe(true);
    const raised = s.units.filter((u) => u.defId === 'en_infantry' && u.side === 'player' && u.hp > 0);
    expect(raised).toHaveLength(3);
    expect(raised.every((u) => u.echo && u.controller === 'player')).toBe(true);
    expect(s.mechanic.remnants).toHaveLength(0);
    for (let i = 0; i < 30 * 26; i++) step(s, ctx);
    expect(s.units.filter((u) => u.defId === 'en_infantry' && u.side === 'player' && u.hp > 0)).toHaveLength(0);
  });

  it('넋은 시간이 지나면 흩어진다', () => {
    const { s, ctx, at } = setup();
    kill(s, ctx, at.x, at.y);
    for (let i = 0; i < 30 * 27; i++) step(s, ctx);
    expect(s.mechanic.remnants ?? []).toHaveLength(0);
  });

  it('AI 규칙: 넋이 3기 이상 모이면 일으킨다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'ech_mourner', 'player', 'player', { ...at }, { type: 'idle' });
    for (let k = 0; k < 4; k++) kill(s, ctx, at.x + 80, at.y + k * 15);
    s.mechanic.charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
  });
});
