/** 5.3 비공격 궁극기 장 보정 · 방벽이 기지를 지킴 · 영웅 직선 기술 자동 사용 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageArea, damagePoint } from '../src/engine/combat';
import { startEffect } from '../src/engine/effects';
import { scaleUltEffect, ultChapterMul } from '../src/engine/ultPower';
import { planHeroLine, HERO_LINE_NEED } from '../src/engine/autoplay';

function battle() {
  return createBattle({
    mission: { ...missions[0], waves: [] }, loadout: { mainCommanderId: 'logan', deputyId: 'dp_hana' },
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20, seed: 1,
  });
}

describe('비공격 궁극기 장 보정 (5.3)', () => {
  it('1~2장 1배, 한 장마다 +10%, 7장 1.5배 (그 뒤는 그대로)', () => {
    expect(ultChapterMul(1)).toBe(1);
    expect(ultChapterMul(2)).toBe(1);
    expect(ultChapterMul(4)).toBeCloseTo(1.2, 5);
    expect(ultChapterMul(7)).toBeCloseTo(1.5, 5);
    expect(ultChapterMul(9)).toBeCloseTo(1.5, 5);
  });
  it('방벽 체력·회복량은 레벨×장, 지속 시간은 레벨 보정만', () => {
    const b = scaleUltEffect({ kind: 'barrier', radius: 300, hp: 10000, duration: 25 }, 1.48, 1.48 * 1.5);
    expect(b.kind === 'barrier' && b.hp).toBeCloseTo(10000 * 1.48 * 1.5, 3);
    expect(b.kind === 'barrier' && b.duration).toBeCloseTo(25 * 1.24, 3);
    const h = scaleUltEffect({ kind: 'heal', amount: 450, radius: 240 }, 1, 1.5);
    expect(h.kind === 'heal' && h.amount).toBeCloseTo(675, 3);
  });
});

describe('방벽이 덮은 기지는 근접·폭발 피해도 방벽이 먼저 받는다 (5.3)', () => {
  it('지점 직접 피해(근접·광선 등)', () => {
    const { state: s, ctx } = battle();
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
    const hp0 = s.points[base.id].hp!;
    const fx = startEffect(s, { kind: 'barrier', radius: 320, hp: 500, duration: 25 }, 'player', base.pos, 0, 1);
    damagePoint(s, base.id, 300, base.pos);
    expect(s.points[base.id].hp).toBe(hp0);
    expect(fx.hp).toBeCloseTo(200, 3);
    // 방벽 내구도를 넘는 만큼만 기지가 받는다
    damagePoint(s, base.id, 300, base.pos);
    expect(s.points[base.id].hp).toBeCloseTo(hp0 - 100, 3);
  });
  it('폭발 범위 피해', () => {
    const { state: s, ctx } = battle();
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
    const hp0 = s.points[base.id].hp!;
    startEffect(s, { kind: 'barrier', radius: 320, hp: 5000, duration: 25 }, 'player', base.pos, 0, 1);
    damageArea(s, ctx, 'enemy', base.pos, 80, 200, 1);
    expect(s.points[base.id].hp).toBe(hp0);
  });
  it('방벽이 없으면 그대로 받는다', () => {
    const { state: s, ctx } = battle();
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
    const hp0 = s.points[base.id].hp!;
    damagePoint(s, base.id, 300, base.pos);
    expect(s.points[base.id].hp).toBeCloseTo(hp0 - 300, 3);
  });
});

describe('영웅 직선 기술 자동 사용 (5.3)', () => {
  it('닿는 길이 밖의 적 무리에는 쓰지 않고, 안에 들어오면 그쪽으로 쓴다', () => {
    const { state: s } = battle();
    const from = { x: 500, y: 500 };
    const far = [0, 1, 2, 3, 4].map((i) => spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', { x: 850, y: 480 + i * 10 }, { type: 'idle' })!);
    expect(planHeroLine(110, 260, far, from)).toBeNull();
    const near = [0, 1, 2, 3, 4].map((i) => spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', { x: 680, y: 480 + i * 10 }, { type: 'idle' })!);
    const plan = planHeroLine(110, 260, [...far, ...near], from);
    expect(plan).not.toBeNull();
    expect(Math.abs(plan!.dir)).toBeLessThan(0.3);
  });
  it('맞힐 적이 모자라면 쓰지 않는다', () => {
    const { state: s } = battle();
    const few = Array.from({ length: HERO_LINE_NEED - 1 }, (_, i) => spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: 600, y: 500 + i * 10 }, { type: 'idle' })!);
    expect(planHeroLine(110, 260, few, { x: 500, y: 500 })).toBeNull();
  });
});
