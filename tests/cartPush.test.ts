/** 5.147 외전 「수레 밀기」: 수레가 구르는 규칙·승패·막판, 상대 부대와 따라 걷기, 병력 보내기 */
import { describe, expect, it } from 'vitest';
import { missionById } from '../src/data/registry';
import { battleNotes } from '../src/engine/afterAction';
import { goalMarch } from '../src/engine/goalMarch';
import { bonusProgress, objectiveStatus } from '../src/engine/objectives';
import { CART_BODY, cartPos, HERO_WEIGHT, PUSH_CAP, PUSH_LATE, pushForce, pushSpot } from '../src/engine/push';
import { isHeroUnit } from '../src/engine/hero';
import { createBattle, step, timelineSample } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { findBroken, runBot, startBot } from './bot';

const M = missionById.get('cartPush')!, SPEED = M.push!.speed, LEN = 1600;
// 시험에서는 처음부터 서 있는 상대 조와 공세를 치우고 규칙만 본다 (battle 이 병력을 비운다)
function battle(main = 'valkyrie07') {
  const { state: s, ctx } = createBattle({ mission: M, loadout: { mainCommanderId: main, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10 });
  step(s, ctx);
  s.units = []; s.pendingSpawns = []; s.push!.t = 0.5; s.push!.low = 0.5;
  const put = (side: 'player' | 'enemy', n: number, dx = 0) => {
    const at = cartPos(s, ctx)!;
    return Array.from({ length: n }, (_, i) => spawnUnit(s, side === 'player' ? s.buildable[0] : 'un_rifle', side, side === 'player' ? 'player' : 'enemyAI', { x: at.x + dx + (i % 5) * 8, y: at.y + Math.floor(i / 5) * 8 })!);
  };
  return { s, ctx, put, run: (sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); } };
}

describe('수레 밀기', () => {
  it('처음부터 상대 한 조가 수레 곁에 서 있다', () => {
    const { state: s, ctx } = createBattle({ mission: M, loadout: { mainCommanderId: 'valkyrie07', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10 });
    step(s, ctx);
    expect(pushForce(s, ctx).theirs).toBe(PUSH_CAP);
    expect(pushForce(s, ctx).mine).toBe(0);
  });
  it('수레는 한가운데에서 시작하고, 곁에 아무도 없으면 구르지 않는다', () => {
    const { s, ctx, run } = battle();
    run(1);
    expect(s.push!.t).toBe(0.5);
    expect(cartPos(s, ctx)).toEqual({ x: 1440, y: 760 });
    expect(objectiveStatus(s, ctx)!.detail).toContain('아무도 밀지 않습니다');
  });
  it('힘이 센 쪽으로 구르고, 차이가 클수록 빠르다. 한쪽에서는 상한까지만 센다', () => {
    const a = battle(); a.put('player', 5); const t0 = a.s.push!.t; a.run(1);
    const slow = a.s.push!.t - t0;
    expect(slow).toBeCloseTo((5 / PUSH_CAP) * SPEED / LEN, 3);
    const b = battle(); b.put('player', 25); b.run(1);
    expect(pushForce(b.s, b.ctx).mine).toBe(PUSH_CAP);
    expect(b.s.push!.t - 0.5).toBeCloseTo(SPEED / LEN, 3);
    expect(objectiveStatus(b.s, b.ctx)!.detail).toContain('밀고 있습니다');
  });
  it('5.148 걷는 병력은 수레 몸통에 겹쳐 서지 못한다', () => {
    const b = battle();
    const us = b.put('player', 6);
    b.run(1);
    const at = cartPos(b.s, b.ctx)!;
    for (const u of us) expect(Math.hypot(u.pos.x - at.x, u.pos.y - at.y)).toBeGreaterThanOrEqual(CART_BODY - 1);
    expect(pushForce(b.s, b.ctx).mine).toBe(6); // 밀려나도 원 안이라 힘은 그대로
  });
  it('5.148 결과 화면의 승부 그래프에 쓸 자리를 남긴다: 수레 밀기는 수레 자리, 깃발 싸움은 점수, 다른 작전은 없음', () => {
    const b = battle();
    b.put('player', 5, -40);
    b.run(12);
    expect(b.s.timeline.length).toBeGreaterThan(0);
    expect(b.s.timeline.every((p) => typeof p.tug === 'number' && p.score === undefined)).toBe(true);
    expect(timelineSample(b.s, b.ctx).tug).toBeCloseTo(b.s.push!.t, 6);
    expect(timelineSample(b.s, b.ctx).tug!).toBeGreaterThan(0.5);
    const mk = (id: string) => { const r = createBattle({ mission: missionById.get(id)!, loadout: { mainCommanderId: 'valkyrie07', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10 }); step(r.state, r.ctx); return timelineSample(r.state, r.ctx); };
    expect(mk('flagMatch').score).toEqual({ mine: 0, theirs: 0 });
    expect(mk('flagMatch').tug).toBeUndefined();
    const plain = mk([...missionById.keys()].find((k) => !missionById.get(k)!.push && !missionById.get(k)!.race)!);
    expect(plain.tug).toBeUndefined(); expect(plain.score).toBeUndefined();
  });
  it('원 밖의 병력은 세지 않고, 영웅은 여러 몫으로 센다', () => {
    const a = battle(); a.put('player', 4, -(M.push!.radius + 60));
    expect(pushForce(a.s, a.ctx).mine).toBe(0);
    const b = battle('bran');
    const { state: s2, ctx: c2 } = createBattle({ mission: M, loadout: { mainCommanderId: 'bran', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10 });
    step(s2, c2); s2.push!.t = 0.5;
    const hero = s2.units.find((u) => u.side === 'player' && isHeroUnit(u))!;
    s2.units = [hero]; hero.pos = { ...cartPos(s2, c2)! };
    expect(pushForce(s2, c2).mine).toBe(HERO_WEIGHT);
    expect(b.s.push!.t).toBe(0.5);
  });
  it('상대 쪽 끝까지 밀면 이기고, 우리 쪽 끝까지 밀리면 진다. 지면 까닭과 도움말이 나온다', () => {
    const a = battle(); a.s.push!.t = 0.9995; a.put('player', 12); a.run(0.3);
    expect(a.s.outcome).toBe('victory');
    const b = battle(); b.s.push!.t = 0.0005; b.put('enemy', 12); b.run(0.3);
    expect(b.s.outcome).toBe('defeat');
    expect(b.s.endReason).toContain('수레가 우리 쪽 끝');
    expect(battleNotes(b.s, b.ctx).some((n) => n.id === 'cart')).toBe(true);
  });
  it('막판에는 두 배로 빨리 구른다', () => {
    const { s, ctx, put, run } = battle(); put('player', 10);
    s.time = PUSH_LATE; run(0.1);
    expect(s.push!.late).toBe(true);
    const t0 = s.push!.t; run(1);
    expect(s.push!.t - t0).toBeCloseTo((2 * SPEED) / LEN, 3);
    expect(objectiveStatus(s, ctx)!.detail).toContain('두 배');
  });
  it('보너스 「가장 밀린 자리」는 밀리는 순간 실패, 지키고 이기면 달성', () => {
    const bonus = M.bonusObjectives!.find((x) => x.type === 'cartAbove')! as { id: string; at: number } & NonNullable<typeof M.bonusObjectives>[number];
    const a = battle(); a.s.push!.t = bonus.at + 0.001; a.put('enemy', 10); a.run(1);
    expect(a.s.bonus[bonus.id]).toBe('failed');
    const b = battle(); b.s.push!.t = 0.9995; b.put('player', 10); b.run(0.3);
    expect(b.s.bonus[bonus.id]).toBe('done');
    expect(bonusProgress(b.s, bonus)).toContain('50%');
  });
  it('상대 부대는 기지로 오지 않고 수레로 모이며, 수레 곁에서 쉬는 병력은 수레를 따라간다', () => {
    const a = battle();
    const far = spawnUnit(a.s, 'un_rifle', 'enemy', 'enemyAI', { x: 2500, y: 520 }, { type: 'advance', pointId: 'mid' })!;
    a.run(1.2);
    expect(far.order.type).toBe('attackMove');
    expect(a.s.units.some((u) => u.side === 'enemy' && u.order.type === 'advance' && u.order.pointId === 'playerBase')).toBe(false);
    const b = battle(), mine = b.put('player', 10), x0 = mine[0].pos.x;
    for (let i = 0; i < 40; i++) { b.run(1); b.s.units = b.s.units.filter((u) => u.side === 'player'); } // 그사이 오는 공세는 치운다
    expect(b.s.push!.t).toBeGreaterThan(0.5 + (35 * SPEED) / LEN);
    expect(mine[0].pos.x).toBeGreaterThan(x0 + 60);
    expect(pushForce(b.s, b.ctx).mine).toBe(PUSH_CAP);
  });
  it('[병력 보내기]는 수레 곁, 우리 쪽 자리로 보낸다', () => {
    const { s, ctx, run } = battle();
    for (let i = 0; i < 6; i++) spawnUnit(s, s.buildable[0], 'player', 'player', { x: 400 + i * 8, y: 760 });
    run(0.2);
    const m = goalMarch(s, ctx)!, at = cartPos(s, ctx)!;
    expect(m.units.length).toBe(6);
    expect(m.spot.pos).toEqual(pushSpot(s, ctx));
    expect(m.spot.pos.x).toBeLessThan(at.x);
    expect(Math.hypot(m.spot.pos.x - at.x, m.spot.pos.y - at.y)).toBeLessThan(M.push!.radius);
  });
  it('봇끼리 끝까지 겨루면 승부가 난다', () => {
    for (const main of ['valkyrie07', 'morgan']) {
      const { s, ctx } = startBot({ missionId: 'cartPush', main, deputy: 'dp_hana', level: 8, seed: 3 });
      runBot(s, ctx, 900);
      expect(findBroken(s)).toBeNull();
      expect(s.outcome).not.toBe('running');
    }
  }, 120000);
});
