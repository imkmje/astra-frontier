/** 4.81 점령형 중립 시설: 점령하면 가진 쪽이 힘을 받고, 빼앗기면 넘어간다 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { nodeEtherPerSecond } from '../src/engine/objectives';
import { EXTRACTOR_ETHER, RADAR_EVERY, RELIC_BUFF_KEY } from '../src/engine/relics';
import type { MissionDef } from '../src/engine/types';

const base = missions.find((m) => m.id === 'endlessFront')!;
const run = (s: ReturnType<typeof createBattle>['state'], ctx: ReturnType<typeof createBattle>['ctx'], sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
function battle(mission: MissionDef = base) {
  const { state: s, ctx } = createBattle({ mission, loadout: { mainCommanderId: 'borea', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20 });
  s.units = s.units.filter((u) => u.stats.moveSpeed === 0);
  (s as { waves?: unknown[] }).waves = [];
  return { s, ctx };
}
const relic = (k: string) => base.map.points.find((p) => p.kind === 'relic' && p.relic === k)!;

describe('중립 시설 (4.81)', () => {
  it('시설이 있는 작전이 여럿이고, 모두 지도 안·기지와 떨어진 곳에 있다', () => {
    const withRelic = missions.filter((m) => m.map.points.some((p) => p.kind === 'relic'));
    expect(withRelic.length).toBeGreaterThanOrEqual(6);
    for (const m of withRelic) {
      const b = m.map.points.find((p) => p.kind === 'playerBase')!;
      for (const p of m.map.points.filter((q) => q.kind === 'relic')) {
        expect(p.relic).toBeTruthy();
        expect(p.pos.x).toBeGreaterThan(0); expect(p.pos.x).toBeLessThan(m.map.width);
        expect(p.pos.y).toBeGreaterThan(0); expect(p.pos.y).toBeLessThan(m.map.height);
        expect(Math.hypot(p.pos.x - b.pos.x, p.pos.y - b.pos.y)).toBeGreaterThan(400);
      }
    }
  });

  it('추출기: 병력을 세워 점령하면 전 병력 공격력이 오르고 에테르가 더 들어온다', () => {
    const { s, ctx } = battle();
    const p = relic('extractor');
    const e0 = nodeEtherPerSecond(s, ctx);
    const u = spawnUnit(s, 'bor_lancer', 'player', 'player', { ...p.pos })!;
    const far = spawnUnit(s, 'bor_rifle', 'player', 'player', { x: 1200, y: 760 })!;
    const dmg0 = far.stats.attackDamage;
    run(s, ctx, 14);
    expect(s.points[p.id].owner).toBe('player');
    run(s, ctx, 0.6);
    expect(far.buffs.some((b) => b.key === RELIC_BUFF_KEY)).toBe(true);
    expect(far.stats.attackDamage).toBeCloseTo(dmg0 * 1.08, 3);
    expect(nodeEtherPerSecond(s, ctx)).toBeGreaterThan(e0 + EXTRACTOR_ETHER * 0.99);
    // 적이 빼앗으면 힘이 끊긴다
    u.hp = 0;
    for (let i = 0; i < 4; i++) spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', { x: p.pos.x + i * 5, y: p.pos.y });
    run(s, ctx, 20);
    expect(s.points[p.id].owner).toBe('enemy');
    expect(far.buffs.some((b) => b.key === RELIC_BUFF_KEY)).toBe(false);
    expect(far.stats.attackDamage).toBeCloseTo(dmg0, 3);
  });

  it('포탑 제어소: 가진 쪽의 포탑이 되어 둘레의 적을 쏜다', () => {
    const { s, ctx } = battle();
    const p = relic('turretControl');
    s.points[p.id].owner = 'player'; s.points[p.id].captureProgress = 1;
    const foe = spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', { x: p.pos.x + 200, y: p.pos.y })!;
    foe.stats.moveSpeed = 0;
    const hp0 = foe.hp;
    run(s, ctx, 2);
    expect(foe.hp).toBeLessThan(hp0);
  });

  it('궤도 레이더: 가지고 있으면 적이 모인 곳에 주기적으로 포격한다', () => {
    const { s, ctx } = battle();
    const p = relic('radar');
    s.points[p.id].owner = 'player'; s.points[p.id].captureProgress = 1;
    const pack = Array.from({ length: 5 }, (_, i) => spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', { x: 300 + i * 20, y: 1200 })!);
    for (const f of pack) f.stats.moveSpeed = 0.0001;
    const hp0 = pack.reduce((a, f) => a + f.hp, 0);
    run(s, ctx, RADAR_EVERY * 0.5 + 4);
    expect(pack.reduce((a, f) => a + Math.max(0, f.hp), 0)).toBeLessThan(hp0);
  });
});
