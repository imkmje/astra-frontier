/* 아스테르 교리 — 긴급 차폐 · 전면 포격 · 함선 증원. 교리가 없으면 궤도 엄호·트와일라잇 동력 그대로 */
import { describe, it, expect } from 'vitest';
import { armyCount, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { COVER_COST, COVER_KEY, COVER_SHIELD, REINF_DELAY, REINF_LIFE, SHELL_COST, SHELL_DMG, astDoctrine } from '../src/engine/asterDoc';
import { planMechanic } from '../src/engine/mechanicAI';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'aster', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.auto.produceSet = []; s.auto.skillSet = [];
  step(s, ctx);
  s.units = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 600, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const still = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }];
const foe = (s: BattleState, x: number, y: number, hp = 50000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, ...still]);
  u.hp = u.stats.maxHp; return u;
};
const quiet = (s: BattleState, at: { x: number; y: number }) => spawnUnit(s, 'ast_warden', 'player', 'player', { ...at }, { type: 'idle' })!;

describe('아스테르 교리', () => {
  it('교리 없음: 궤도 엄호(받는 피해 -6%) 그대로, 동력이 저절로 쓰이지 않는다', () => {
    const { s, ctx, at } = setup();
    expect(astDoctrine(s)).toBeNull();
    const u = quiet(s, at);
    expect(u.stats.damageTaken).toBeCloseTo(0.95 * 0.94, 2); // 8레벨 받는 피해 -5% 와 함께
    s.mechanic.shipPower = 100;
    u.hp = u.stats.maxHp * 0.2;
    foe(s, at.x + 150, at.y);
    run(s, ctx, 3);
    expect(u.buffs.some((b) => b.key === COVER_KEY)).toBe(false);
    expect(s.mechanic.shipPower).toBeCloseTo(100, 0);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('ast_docFleet', 10);
    expect(astDoctrine(s)).toBeNull();
  });

  it('긴급 차폐: 크게 다친 병력에 동력을 써서 보호막, 한 병력은 한동안 한 번만', () => {
    const { s, ctx, at } = setup('ast_docGunnery');
    expect(astDoctrine(s)).toBe('cover');
    const u = quiet(s, at);
    expect(u.stats.damageTaken ?? 1).toBeCloseTo(0.95, 2); // 궤도 엄호 없음 (8레벨 -5% 만)
    s.mechanic.shipPower = 50;
    const sh0 = u.shield;
    u.hp = u.stats.maxHp * 0.3;
    run(s, ctx, 0.1);
    expect(u.buffs.some((b) => b.key === COVER_KEY)).toBe(true);
    expect(u.shield - sh0).toBeGreaterThan(u.stats.maxHp * COVER_SHIELD * 0.9);
    expect(s.mechanic.shipPower!).toBeLessThan(50 - COVER_COST + 1);
    const p1 = s.mechanic.shipPower!;
    u.hp = u.stats.maxHp * 0.2;
    run(s, ctx, 1);
    expect(s.mechanic.shipPower!).toBeGreaterThan(p1); // 다시 쓰지 않는다 (동력은 그냥 찬다)
    // 동력이 모자라면 씌우지 못한다
    const v = quiet(s, { x: at.x, y: at.y + 80 });
    s.mechanic.shipPower = 2;
    v.hp = v.stats.maxHp * 0.2;
    run(s, ctx, 0.2);
    expect(v.buffs.some((b) => b.key === COVER_KEY)).toBe(false);
  });

  it('전면 포격: 싸우는 동안 2초마다 동력을 써서 적 무리에 포탄', () => {
    const { s, ctx, at } = setup('ast_docHull');
    quiet(s, at);
    s.mechanic.shipPower = 60;
    run(s, ctx, 3);
    expect(s.astStats?.shells ?? 0).toBe(0); // 적이 없으면 쏘지 않는다
    const a = foe(s, at.x + 250, at.y), b = foe(s, at.x + 270, at.y + 20);
    const p0 = s.mechanic.shipPower!;
    run(s, ctx, 4.5);
    expect(s.astStats?.shells).toBeGreaterThanOrEqual(2);
    expect(a.stats.maxHp - a.hp).toBeGreaterThanOrEqual(SHELL_DMG);
    expect(b.stats.maxHp - b.hp).toBeGreaterThan(0);
    // 싸우는 동안: 3초 동안 찬 동력(초당 3)보다 쓴 동력이 더 많다
    expect(s.mechanic.shipPower!).toBeLessThan(p0 + 4.5 * 3 - 2 * SHELL_COST + 1);
  });

  it('함선 증원: 동력이 가득 차면 다 써서 싸우는 병력 곁에 4기를 내려보내고, 싸울 때 절반만 더 빨리 찬다', () => {
    const { s, ctx, at } = setup('ast_docFleet');
    quiet(s, at);
    foe(s, at.x + 200, at.y);
    s.mechanic.shipPower = 50;
    run(s, ctx, 2);
    expect(s.mechanic.shipPower!).toBeCloseTo(54.5, 0); // 초당 1.5 + 싸움 가산 절반(0.75)
    // AI 는 방어막 말고는 동력을 쓰지 않는다
    s.mechanic.shipPower = 99.9;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    run(s, ctx, 0.2);
    expect(s.mechanic.shipPower!).toBeLessThan(5);
    run(s, ctx, REINF_DELAY + 0.2);
    const got = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.expireAt !== undefined);
    expect(got.map((u) => u.defId).sort()).toEqual(['ast_mortar', 'ast_spotter', 'ast_warden', 'ast_warden']);
    for (const u of got) { expect(u.expireAt! - s.time).toBeGreaterThan(REINF_LIFE - 2); expect(Math.hypot(u.pos.x - at.x, u.pos.y - at.y)).toBeLessThan(120); }
    expect(armyCount(s)).toBe(1); // 증원은 병력 상한에 들지 않는다
    expect(s.astStats?.reinf).toBe(1);
  });
});
