/* 리엔 교리 — 남는 메아리 · 겹울림 · 마지막 메아리. 교리가 없으면 잔상(공격 속도 +8%)과 평범한 잔향 분신 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { useMechanicAt } from '../src/engine/mechanics';
import { damageUnit } from '../src/engine/combat';
import { CHORUS_LIFE, LAST_LIFE, LAST_RECHARGE, SENTRY_MAX, SENTRY_SLOW, rieDoctrine, rieSentries } from '../src/engine/rienDoc';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'rien', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const squad = (s: BattleState, at: { x: number; y: number }, n: number) =>
  Array.from({ length: n }, (_, i) => spawnUnit(s, 'rie_wisp', 'player', 'player', { x: at.x + (i % 3) * 20, y: at.y + Math.floor(i / 3) * 20 }, { type: 'idle' })!);
const clones = (s: BattleState) => s.units.filter((u) => u.hp > 0 && u.controller === 'player' && u.echo);

describe('리엔 교리', () => {
  it('교리 없음: 공격 속도 +8%, 분신은 병력마다 하나, 15초 뒤 사라지고, 쓰러진 병력은 분신을 남기지 않는다', () => {
    const { s, ctx, at } = setup();
    expect(rieDoctrine(s)).toBeNull();
    const w = squad(s, at, 4);
    const other = setup('rie_docRequiem');
    const w2 = spawnUnit(other.s, 'rie_wisp', 'player', 'player', other.at, { type: 'idle' })!;
    expect(w[0].stats.attackCooldown / w2.stats.attackCooldown).toBeCloseTo(0.92, 2);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(clones(s).length).toBe(4);
    expect(clones(s)[0].stats.moveSpeed).toBeGreaterThan(0);
    run(s, ctx, 16);
    expect(clones(s).length).toBe(0);
    damageUnit(s, ctx, w[0], 99999, null, 99);
    expect(clones(s).length).toBe(0);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(rieDoctrine(setup('rie_docOverture', 14).s)).toBeNull();
  });

  it('남는 메아리: 분신이 사라지지 않고 25% 느리게 걸으며, 8기까지만 남는다', () => {
    const { s, ctx, at } = setup('rie_docRequiem');
    expect(rieDoctrine(s)).toBe('sentry');
    const w = squad(s, at, 6);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(rieSentries(s).length).toBe(6);
    const c = rieSentries(s)[0];
    expect(c.stats.moveSpeed / w[0].stats.moveSpeed).toBeCloseTo(1 - SENTRY_SLOW, 2);
    expect(c.stats.maxHp / w[0].stats.maxHp).toBeCloseTo(0.5, 2);
    run(s, ctx, 20);
    expect(rieSentries(s).length).toBe(6);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(rieSentries(s).length).toBe(SENTRY_MAX);
    expect(c.hp).toBe(0); // 가장 오래된 분신부터 흩어진다
  });

  it('겹울림: 병력마다 분신이 둘, 7초 뒤 사라진다', () => {
    const { s, ctx, at } = setup('rie_docChorus');
    expect(rieDoctrine(s)).toBe('chorus');
    const w = squad(s, at, 4);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(clones(s).length).toBe(8);
    expect(clones(s)[0].stats.moveSpeed).toBeGreaterThan(w[0].stats.moveSpeed);
    run(s, ctx, CHORUS_LIFE + 0.5);
    expect(clones(s).length).toBe(0);
  });

  it('마지막 메아리: 쓰러진 리엔 병력 자리에서 분신이 일어나 12초 싸운다(분신은 다시 남기지 않음). 충전이 두 배 느리다', () => {
    const { s, ctx, at } = setup('rie_docOverture');
    expect(rieDoctrine(s)).toBe('last');
    const w = squad(s, at, 2);
    damageUnit(s, ctx, w[0], 99999, null, 99);
    const c = clones(s);
    expect(c.length).toBe(1);
    expect(c[0].defId).toBe('rie_wisp');
    expect(Math.hypot(c[0].pos.x - w[0].pos.x, c[0].pos.y - w[0].pos.y)).toBeLessThan(1);
    expect(c[0].stats.maxHp / w[1].stats.maxHp).toBeCloseTo(0.5, 2);
    damageUnit(s, ctx, c[0], 99999, null, 99);
    expect(clones(s).length).toBe(0);
    damageUnit(s, ctx, w[1], 99999, null, 99);
    run(s, ctx, LAST_LIFE + 0.5);
    expect(clones(s).length).toBe(0);
    s.mechanic.charge = 0;
    run(s, ctx, 30);
    expect(s.mechanic.charge).toBeCloseTo(30 / (30 * LAST_RECHARGE), 1);
  });
});
