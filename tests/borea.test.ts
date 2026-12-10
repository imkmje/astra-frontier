/* 4.8: 서리족 보레아 · 냉기 특성 · 눈보라 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { activeBlizzard, mechanicTargetValid, useMechanicAt } from '../src/engine/mechanics';
import { applyChill, CHILL_FLOOR } from '../src/engine/combat';
import { planMechanic } from '../src/engine/mechanicAI';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanders } from '../src/data/registry';
import { ORIGINS, originName } from '../src/data/origins';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'borea', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };

describe('서리족 보레아 (4.8)', () => {
  it('서리 기원과 사령관 자료가 등록되어 있다', () => {
    const c = commanders.find((x) => x.id === 'borea')!;
    expect(c.origin).toBe('서리');
    expect(originName('서리')).toBe('서리족');
    expect(ORIGINS.서리?.trait.name).toBe('냉기');
    expect(c.mechanic?.type).toBe('blizzard');
    expect(c.units).toHaveLength(4);
    expect(c.levels).toHaveLength(10);
  });

  it('냉기: 맞을 때마다 15%씩 느려지되 30%에서 멈추고, 2초 뒤 풀린다', () => {
    const { s, at } = setup();
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', at, { type: 'idle' })!;
    applyChill(s, e, 0.15);
    expect(e.slowFactor).toBeCloseTo(0.85);
    applyChill(s, e, 0.15); applyChill(s, e, 0.15);
    expect(e.slowFactor).toBeCloseTo(CHILL_FLOOR);
    expect(e.slowUntil).toBeCloseTo(s.time + 2);
  });

  it('냉기는 이미 더 세게 묶인(얼어붙은) 적을 풀어 주지 않는다', () => {
    const { s, at } = setup();
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', at, { type: 'idle' })!;
    e.slowFactor = 0; e.slowUntil = s.time + 1.5;
    applyChill(s, e, 0.15);
    expect(e.slowFactor).toBe(0);
    expect(e.slowUntil).toBeCloseTo(s.time + 1.5);
  });

  it('보레아 병력이 쏘면 실제로 적이 느려진다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'bor_rifle', 'player', 'player', at, { type: 'idle' });
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 120, y: at.y }, { type: 'idle' })!;
    e.hp = e.stats.maxHp = 1e6;
    run(s, ctx, 3);
    expect(s.time < e.slowUntil).toBe(true);
    expect(e.slowFactor).toBeLessThan(1);
    expect(e.slowFactor).toBeGreaterThanOrEqual(CHILL_FLOOR - 1e-9);
  });

  it('눈보라: 아군 곁에만, 안의 적은 절반 속도·공격 굼뜸, 끝날 때 남은 적은 얼어붙고 다시 충전된다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'bor_lancer', 'player', 'player', { ...at }, { type: 'idle' });
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 260, y: at.y }, { type: 'idle' })!;
    e.hp = e.stats.maxHp = 1e6;
    const cd = e.stats.attackCooldown;
    expect(mechanicTargetValid(s, ctx, at)).toBe(false); // 충전 전
    s.mechanic.charge = 1;
    expect(mechanicTargetValid(s, ctx, { x: at.x + 2000, y: at.y })).toBe(false); // 아군에게서 멀다
    const spot = { x: at.x + 200, y: at.y };
    expect(useMechanicAt(s, ctx, spot).ok).toBe(true);
    run(s, ctx, 0.5);
    expect(activeBlizzard(s)).not.toBeNull();
    expect(e.slowFactor).toBeLessThanOrEqual(0.5);
    expect(e.stats.attackCooldown).toBeCloseTo(cd * 1.2);
    expect(s.mechanic.charge).toBe(0);
    e.pos = { ...spot }; e.order = { type: 'idle' };
    run(s, ctx, 10);
    expect(activeBlizzard(s)).toBeNull();
    expect(e.slowFactor).toBe(0);         // 얼어붙음
    expect(e.stats.attackCooldown).toBeCloseTo(cd);
    run(s, ctx, 2);
    expect(s.mechanic.charge).toBeGreaterThan(0);
  });

  it('AI 아군은 적이 몰린 싸움에서만 눈보라를 쓴다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 4; i++) spawnUnit(s, 'bor_rifle', 'player', 'player', { x: at.x, y: at.y + i * 20 }, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    for (let i = 0; i < 4; i++) spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y + i * 20 }, { type: 'idle' });
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(activeBlizzard(s)).not.toBeNull();
  });

  it('고유 장치 안내 문구가 있다', () => {
    const { s } = setup();
    expect(mechanicHint(s)?.key).toBe('blizzard-charge');
    s.mechanic.charge = 1;
    expect(mechanicHint(s)?.key).toBe('blizzard-ready');
  });
});
