/** 5.176 외전 「봉화 이어달리기」: 차례·잠금·시간 늘리기·승패·보너스 */
import { describe, expect, it } from 'vitest';
import { missionById } from '../src/data/registry';
import { battleNotes } from '../src/engine/afterAction';
import { goalSpot } from '../src/engine/goalMarch';
import { bonusProgress, objectiveStatus } from '../src/engine/objectives';
import { createBattle, step } from '../src/engine/simulation';
import { torchStatus } from '../src/engine/renderer';
import { spawnUnit } from '../src/engine/spawn';
import { torchLocked, torchNow, torchPoints } from '../src/engine/torch';
import { startBot, runBot } from './bot';

const M = missionById.get('beaconRelay')!, T = M.torch!;
function battle(seed = 1) {
  const { state: s, ctx } = createBattle({ mission: M, loadout: { mainCommanderId: 'valkyrie07', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 8, seed });
  step(s, ctx);
  const run = (sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
  /** 지금 차례인 봉화에 병력을 세워 켠다 (적은 치운다) */
  const light = () => {
    const p = torchNow(s, ctx)!;
    s.units = [];
    for (let i = 0; i < 5; i++) spawnUnit(s, s.buildable[0], 'player', 'player', { x: p.pos.x + i * 8, y: p.pos.y });
    for (let i = 0; i < 300 && s.points[p.id].owner !== 'player'; i++) { s.units = s.units.filter((u) => u.side === 'player'); step(s, ctx); }
    step(s, ctx);
    return p;
  };
  return { s, ctx, run, light };
}

describe('봉화 이어달리기', () => {
  it('차례는 서로 다른 열 곳이고, 판마다 달라진다', () => {
    const orders = [1, 2, 3, 4, 5].map((n) => battle(n).s.torch!.order);
    for (const o of orders) expect(new Set(o).size).toBe(T.need);
    expect(new Set(orders.map((o) => o.join())).size).toBeGreaterThan(2);
    expect(torchPoints(battle().ctx).length).toBeGreaterThan(T.need);
  });
  it('차례가 아닌 봉화는 병력이 서 있어도 켜지지 않는다', () => {
    const { s, ctx, run } = battle();
    const later = ctx.pointDefs.get(s.torch!.order[1])!;
    expect(torchLocked(s, ctx, later.id)).toBe(true);
    s.units = []; spawnUnit(s, s.buildable[0], 'player', 'player', later.pos);
    run(6);
    expect(s.points[later.id].owner).not.toBe('player');
    expect(s.torch!.lit).toBe(0);
  });
  it('켜면 시간이 늘고 다음 차례로 넘어가며, 켠 봉화는 적이 와도 꺼지지 않는다', () => {
    const { s, ctx, run, light } = battle();
    s.torch!.until = s.time + 30;
    const until = s.torch!.until, p = light();
    expect(s.torch!.lit).toBe(1);
    expect(s.torch!.until).toBeGreaterThan(until + 15);
    expect(s.torch!.until - s.time).toBeLessThanOrEqual(T.cap);
    const st = objectiveStatus(s, ctx)!;
    expect(st.pointId).toBe(s.torch!.order[1]);
    expect(st.detail).toContain(`켠 봉화 1/${T.need}`);
    expect(goalSpot(s, ctx, { x: 0, y: 0 })!.pos).toEqual(torchNow(s, ctx)!.pos);
    s.units = []; spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', p.pos);
    run(8);
    expect(s.points[p.id].owner).toBe('player');
  });
  it('적은 봉화를 차지하지 못하고 불만 못 붙이게 막는다', () => {
    const { s, ctx, run } = battle(), p = torchNow(s, ctx)!;
    s.units = []; spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', p.pos); run(10);
    expect(s.points[p.id].owner).toBeNull();
    expect(s.points[p.id].captureProgress).toBe(0);
    expect(torchStatus(s, p.id, s.points[p.id]).text).toBe('지금 차례');
    expect(torchStatus(s, s.torch!.order[1], s.points[s.torch!.order[1]]).text).toBe('다음 차례');
  });
  it('열 곳을 켜면 이기고, 시간이 다 되면 진다', () => {
    const a = battle();
    for (let i = 0; i < T.need; i++) a.light();
    a.run(0.2);
    expect(a.s.outcome).toBe('victory');
    const b = battle(); b.s.torch!.until = b.s.time + 1; b.run(1.2);
    expect(b.s.outcome).toBe('defeat');
    expect(b.s.endReason).toContain('연료');
    expect(battleNotes(b.s, b.ctx).some((n) => n.id === 'torch')).toBe(true);
  });
  it('보너스: 남은 시간이 정한 초 아래로 떨어지면 실패', () => {
    const b = M.bonusObjectives!.find((x) => x.type === 'torchSpare')!;
    const { s, run } = battle();
    expect(s.bonus[b.id]).toBe('active');
    s.torch!.until = s.time + (b as unknown as { seconds: number }).seconds - 1; run(0.2);
    expect(s.bonus[b.id]).toBe('failed');
    expect(bonusProgress(s, b)).toMatch(/지금까지 \d+초/);
  });
  it('봇 대전: 네 사령관이 끝까지 간다', () => {
    for (const main of ['valkyrie07', 'ironclad', 'selin', 'borea']) {
      const { s, ctx } = startBot({ missionId: 'beaconRelay', main, deputy: 'dp_hana', level: 8, seed: 3 });
      s.auto.upgrade = true;
      runBot(s, ctx, 900, { useUlt: true });
      expect(s.outcome, main).not.toBe('running');
      expect(s.torch!.lit, main).toBeGreaterThanOrEqual(3);
    }
  }, 120000);
});
