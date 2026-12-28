import { describe, expect, it } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { stillSpot } from '../src/engine/interceptAI';
import { missions } from '../src/data/registry';

const make = (id: string) => {
  const m = missions.find((x) => x.id === id)!;
  return { m, ...createBattle({ mission: m, loadout: { mainCommanderId: 'volkova', deputyId: 'dp_hana' } as never, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, difficulty: 'normal', seed: 1 } as never) };
};

describe('5.179 붙박이 보스', () => {
  it('전우 지휘관은 붙박이 보스 앞에서 모였다가 들어가고, 작은 뿌리 마디는 바로 친다', () => {
    const { state: s, ctx, m } = make('thirstTower');
    const at = m.map.points.find((p) => p.id === 'tower')!.pos, base = m.map.points.find((p) => p.kind === 'playerBase')!.pos;
    const boss = spawnUnit(s, 'un_thirst', 'enemy', 'enemyAI', { ...at }, { type: 'idle' })!;
    const army = (n: number, x: number) => Array.from({ length: n }, () => spawnUnit(s, 'bor_rifle', 'player', 'player', { x, y: 900 })!);
    const rally = stillSpot(s, ctx, boss.pos, army(4, base.x));
    expect(Math.hypot(rally.x - at.x, rally.y - at.y)).toBeGreaterThan(boss.stats.attackRange + 200);
    expect(stillSpot(s, ctx, boss.pos, army(40, rally.x))).toEqual(boss.pos);
    const node = spawnUnit(s, 'cd_rootNode', 'enemy', 'enemyAI', { x: 2000, y: 500 }, { type: 'idle' })!;
    expect(stillSpot(s, ctx, node.pos, army(4, base.x))).toEqual(node.pos);
  });
  it('굴착탑은 4분이 지나면 회복하지 못한다', () => {
    const { state: s, ctx, m } = make('thirstTower');
    const at = m.map.points.find((p) => p.id === 'tower')!.pos;
    const boss = spawnUnit(s, 'un_thirst', 'enemy', 'enemyAI', { ...at }, { type: 'idle' })!;
    const run = (sec: number) => { for (let i = 0; i < sec * 30 && s.outcome === 'running'; i++) step(s, ctx); };
    boss.hp = boss.stats.maxHp * 0.5; run(5);
    const a = boss.hp; expect(a).toBeGreaterThan(boss.stats.maxHp * 0.5);
    boss.spawnedAt = s.time - 241; run(5);
    expect(boss.hp).toBeLessThan(a);
    expect(s.radio.filter((r) => r.text.includes('광맥이 말랐습니다')).length).toBe(1);
  });
  it('마지막 둥지: 첫 버티기가 끝나면 둥지 뒤 구멍이 멎는다', () => {
    const m = missions.find((x) => x.id === 'lastBrood')!;
    expect(m.collapses!.find((c) => c.id === 'lbW')!.until).toBe('hold1');
  });
});
