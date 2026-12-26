/** 5.137 외전 「깃발 싸움」: 점수·막판·승패, 상대 부대의 움직임, 병력 보내기 */
import { describe, expect, it } from 'vitest';
import { missionById } from '../src/data/registry';
import { battleNotes } from '../src/engine/afterAction';
import { goalMarch } from '../src/engine/goalMarch';
import { bonusProgress, objectiveStatus } from '../src/engine/objectives';
import { KEEP, LATE, raceFlags, raceSpot } from '../src/engine/race';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import type { BattleState } from '../src/engine/types';
import { findBroken, runBot, startBot } from './bot';

const M = missionById.get('flagMatch')!, GOAL = M.race!.goal;
function battle() {
  const { state: s, ctx } = createBattle({ mission: M, loadout: { mainCommanderId: 'valkyrie07', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10 });
  step(s, ctx);
  return { s, ctx, run: (sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); } };
}
const own = (s: BattleState, id: string, side: 'player' | 'enemy' | null) => { s.points[id].owner = side; s.points[id].captureProgress = side === 'player' ? 1 : side === 'enemy' ? -1 : 0; };

describe('깃발 싸움', () => {
  it('깃발은 처음에 주인이 없고, 가진 깃발 하나마다 초당 1점씩 오른다', () => {
    const { s, run } = battle();
    expect(s.points.flagN.owner).toBeNull();
    own(s, 'flagN', 'player'); own(s, 'flagC', 'player'); own(s, 'flagS', 'enemy');
    run(1);
    expect(s.race!.mine).toBeCloseTo(2, 1);
    expect(s.race!.theirs).toBeCloseTo(1, 1);
  });
  it('어느 쪽이든 막판 점수를 넘기면 양쪽 점수가 두 배로 오른다', () => {
    const { s, ctx, run } = battle();
    own(s, 'flagN', 'player'); own(s, 'flagS', 'enemy');
    s.race!.theirs = GOAL * LATE; run(0.1);
    expect(s.race!.late).toBe(true);
    const before = s.race!.mine; run(1);
    expect(s.race!.mine - before).toBeCloseTo(2, 1);
    expect(objectiveStatus(s, ctx)!.detail).toContain('두 배');
  });
  it('먼저 채운 쪽이 이긴다. 지면 까닭과 도움말이 나온다', () => {
    const a = battle(); own(a.s, 'flagN', 'player'); a.s.race!.mine = GOAL - 0.01; a.run(0.2);
    expect(a.s.outcome).toBe('victory');
    const b = battle(); own(b.s, 'flagN', 'enemy'); b.s.race!.theirs = GOAL - 0.01; b.run(0.2);
    expect(b.s.outcome).toBe('defeat');
    expect(b.s.endReason).toContain('상대가 먼저');
    expect(battleNotes(b.s, b.ctx).some((n) => n.id === 'flags')).toBe(true);
  });
  it('보너스 「상대를 묶고 승리」는 넘는 순간 실패, 지키고 이기면 달성', () => {
    const bonus = M.bonusObjectives!.find((x) => x.type === 'rivalUnder')! as { id: string; points: number } & NonNullable<typeof M.bonusObjectives>[number];
    const a = battle(); a.s.race!.theirs = bonus.points; a.run(0.1);
    expect(a.s.bonus[bonus.id]).toBe('failed');
    const b = battle(); b.s.race!.mine = GOAL; b.run(0.1);
    expect(b.s.bonus[bonus.id]).toBe('done');
    expect(bonusProgress(b.s, bonus)).toContain('상대');
  });
  it('상대 부대는 차지한 깃발에 몇 기만 남기고 다음 깃발로 가며, 기지로는 오지 않는다', () => {
    const { s, run } = battle();
    s.units = s.units.filter((u) => u.side === 'player'); s.pendingSpawns = [];
    own(s, 'flagN', 'enemy');
    const at = M.map.points.find((p) => p.id === 'flagN')!.pos;
    const team = Array.from({ length: 9 }, (_, i) => spawnUnit(s, 'un_rifle', 'enemy', 'enemyAI', { x: at.x + i * 6 - 24, y: at.y }, { type: 'advance', pointId: 'flagN' })!);
    run(3);
    const gone = team.filter((u) => u.order.type === 'advance');
    expect(gone.length).toBe(6);
    expect(gone.every((u) => u.order.type === 'advance' && u.order.pointId === 'flagC')).toBe(true);
    expect(s.units.some((u) => u.side === 'enemy' && u.order.type === 'advance' && u.order.pointId === 'playerBase')).toBe(false);
  });
  it('[병력 보내기]는 내 깃발마다 몇 기를 남기고, 아직 못 가진 깃발로 보낸다', () => {
    const { s, ctx, run } = battle();
    s.units = [];
    own(s, 'flagC', 'player');
    const at = M.map.points.find((p) => p.id === 'flagC')!.pos;
    for (let i = 0; i < 8; i++) spawnUnit(s, s.buildable[0], 'player', 'player', { x: at.x + i * 8 - 30, y: at.y });
    run(0.2);
    const m = goalMarch(s, ctx)!;
    expect(m.units.length).toBe(8 - KEEP);
    expect(raceFlags(ctx).some((p) => p.id !== 'flagC' && p.pos.x === m.spot.pos.x && p.pos.y === m.spot.pos.y)).toBe(true);
    expect(raceSpot(s, ctx, at)!.id).not.toBe('flagC');
  });
  it('봇끼리 끝까지 겨루면 승부가 난다', () => {
    for (const main of ['valkyrie07', 'morgan']) {
      const { s, ctx } = startBot({ missionId: 'flagMatch', main, deputy: 'dp_hana', level: 8, seed: 3 });
      runBot(s, ctx, 900);
      expect(findBroken(s)).toBeNull();
      expect(s.outcome).not.toBe('running');
      expect(Math.max(s.race!.mine, s.race!.theirs)).toBe(GOAL);
    }
  }, 120000);
});
