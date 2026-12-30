/* 3.30: 제자리 대기 중 알아서 교전하러 나간 유닛은 교전이 끝나면 원위치(초소)로 돌아온다 */
import { describe, it, expect } from 'vitest';
import { createBattle, step, POST_LEASH } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { missions, commanders } from '../src/data/registry';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const main = commanders.find((c) => c.id === 'logan') ?? commanders[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: main.id, deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 5, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const post = { x: base.pos.x + 520, y: base.pos.y };
  const unitId = main.units.find((u) => u.stats.moveSpeed > 0 && !u.siege && !u.tags.includes('air'))!.id;
  const u = spawnUnit(s, unitId, 'player', 'player', { ...post })!;
  u.order = { type: 'idle' };
  return { s, ctx, u, post };
}
const run = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('교전 후 원위치 복귀 (3.30)', () => {
  it('사거리 밖에서 쏜 적에게 반격하러 갔다가, 적이 쓰러지면 제자리로 돌아온다', () => {
    const { s, ctx, u, post } = setup();
    run(s, ctx, 0.5);
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: post.x, y: post.y + u.stats.attackRange + 110 })!;
    e.order = { type: 'idle' }; e.hp = 1;
    u.lastAttacker = e.uid;
    let farthest = 0;
    for (let i = 0; i < 30 * 15; i++) { step(s, ctx); farthest = Math.max(farthest, d(u.pos, post)); }
    expect(e.hp).toBeLessThanOrEqual(0);
    expect(farthest).toBeGreaterThan(60);        // 실제로 나갔다가
    expect(d(u.pos, post)).toBeLessThan(45);     // 돌아왔다
    expect(u.order.type).toBe('idle');
  });
  it('초소에서 너무 먼 적은 쫓지 않는다 (목줄)', () => {
    const { s, ctx, u, post } = setup();
    run(s, ctx, 0.5);
    const far = u.stats.attackRange + POST_LEASH + 120;
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: post.x + far, y: post.y })!;
    e.order = { type: 'idle' };
    u.lastAttacker = e.uid;
    run(s, ctx, 6);
    expect(d(u.pos, post)).toBeLessThan(45);
  });
  it('5.197.6 멀리서 때린 보스에게는 근접 병력도 반격하러 나간다', () => {
    const near = (id: string) => {
      const { s, ctx, u, post } = setup();
      run(s, ctx, 0.5);
      u.stats.attackRange = 40;
      const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x: post.x, y: post.y + 300 })!;
      e.order = { type: 'idle' }; e.stats.attackDamage = 0; e.stats.moveSpeed = 0; e.spawner = undefined as never;
      let farthest = 0;
      for (let i = 0; i < 30 * 6; i++) { u.hp = u.stats.maxHp; u.stats.attackRange = 40; u.lastAttacker = e.uid; step(s, ctx); farthest = Math.max(farthest, d(u.pos, post)); }
      return farthest;
    };
    expect(near('en_cradle')).toBeGreaterThan(120);
    expect(near('en_artillery')).toBeLessThan(60); // 보스가 아니면 예전처럼 자리를 지킨다
    expect(near('ug_hawkeye')).toBeLessThan(60);   // 아주 멀리서 쏘는 보스는 쫓지 않는다
  });
  it('5.198.6 대기 중인 근접 병력은 곁에서 우리 편을 때리는 적에게 달려가 돕고 돌아온다', () => {
    const fix = (u: ReturnType<typeof spawnUnit>, stat: string, value: number) => u!.buffs.push({ key: `t_${stat}`, until: 1e9, modifiers: [{ stat, op: 'mul', value } as never] });
    const go = (range: number, away: number, hits: boolean) => {
      const { s, ctx, u, post } = setup();
      fix(u, 'attackRange', range / u.stats.attackRange - 1);
      run(s, ctx, 0.5);
      const mate = spawnUnit(s, u.defId, 'player', 'player', { x: post.x, y: post.y + away })!;
      const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: post.x, y: post.y + away + 40 })!;
      mate.order = { type: 'idle' }; e.order = { type: 'idle' };
      fix(mate, 'attackRange', -0.99); fix(mate, 'moveSpeed', -1); fix(e, 'moveSpeed', -1); fix(e, 'attackRange', hits ? -0.5 : -0.99);
      let farthest = 0;
      for (let i = 0; i < 30 * 12; i++) {
        mate.hp = mate.stats.maxHp; u.hp = u.stats.maxHp; if (i < 30 * 6) e.hp = e.stats.maxHp; else if (i === 30 * 6) e.hp = 0;
        u.lastAttacker = null;
        step(s, ctx); farthest = Math.max(farthest, d(u.pos, post));
      }
      return { farthest, end: d(u.pos, post) };
    };
    const helped = go(40, 120, true);
    expect(helped.farthest).toBeGreaterThan(70);
    expect(helped.end).toBeLessThan(45);                    // 끝나면 제자리로
    expect(go(40, 120, false).farthest).toBeLessThan(45);   // 아무도 때리지 않는 적에게는 나가지 않는다
    expect(go(40, 260, true).farthest).toBeLessThan(45);    // 목줄보다 먼 싸움에는 끼지 않는다
    expect(go(200, 220, true).farthest).toBeLessThan(45);   // 멀리 쏘는 병력은 자리를 지킨다
  });
  it('직접 내린 이동 명령은 초소를 지운다', () => {
    const { s, ctx, u, post } = setup();
    run(s, ctx, 0.5);
    u.order = { type: 'move', pos: { x: post.x, y: post.y + 200 } };
    run(s, ctx, 8);
    expect(u.order.type).toBe('idle');
    expect(d(u.pos, { x: post.x, y: post.y + 200 })).toBeLessThan(45); // 새 자리에 머문다
  });
});
