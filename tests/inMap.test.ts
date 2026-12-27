/** 5.157.1 병력이 지도 밖으로 나가지 않는다: 지도 끝으로 보내도, 공중·땅속 병력도 */
import { describe, expect, it } from 'vitest';
import { commandMove, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { startBot } from './bot';

const army = (main: string, ids: string[], n: number) => {
  const { s, ctx } = startBot({ missionId: 'cradleHeart', main, deputy: 'dp_hana', level: 20, unlockAll: true });
  s.auto.produceSet = []; s.auto.skillSet = [];
  const { width: W, height: H } = ctx.mission.map;
  const us = Array.from({ length: n }, (_, i) => spawnUnit(s, ids[i % ids.length], 'player', 'player', { x: 500 + (i % 5) * 40, y: H - 400 + Math.floor(i / 5) * 40 })!);
  return { s, ctx, us, W, H };
};

describe('지도 밖으로 나가지 않는다', () => {
  it('지도 끝으로 보내면 진형째 안쪽에 자리를 잡고, 자리끼리 겹치지 않는다', () => {
    const { s, us, W, H } = army('seraph', ['srp_wasp', 'srp_carrier'], 20);
    for (const at of [{ x: 600, y: H - 5 }, { x: 4, y: 4 }, { x: W - 2, y: H - 2 }]) {
      commandMove(s, us.map((u) => u.uid), at, false);
      const p = us.map((u) => (u.order as { pos: { x: number; y: number } }).pos);
      expect(p.every((q) => q.x > 0 && q.y > 0 && q.x < W && q.y < H)).toBe(true);
      expect(new Set(p.map((q) => `${Math.round(q.x)},${Math.round(q.y)}`)).size).toBe(us.length);
    }
  });
  it('가운데로 보낼 때는 자리가 예전과 같다', () => {
    const { s, us, W, H } = army('seraph', ['srp_wasp'], 9);
    commandMove(s, us.map((u) => u.uid), { x: W / 2, y: H / 2 }, false);
    const p = us.map((u) => (u.order as { pos: { x: number; y: number } }).pos);
    expect(p.reduce((a, q) => a + q.x, 0) / 9).toBeCloseTo(W / 2, 3);
    expect(p.reduce((a, q) => a + q.y, 0) / 9).toBeCloseTo(H / 2, 3);
  });
  it('밖을 향해 움직이던 공중 병력도 지도 끝에서 멈춘다', () => {
    const { s, ctx, us, H } = army('seraph', ['srp_wasp'], 4);
    for (const u of us) u.order = { type: 'move', pos: { x: u.pos.x, y: H + 900 } };
    for (let i = 0; i < 30 * 12; i++) step(s, ctx);
    for (const u of us) if (u.hp > 0) expect(u.pos.y).toBeLessThanOrEqual(H);
  });
});

describe('닿을 수 없는 자리', () => {
  it('바위 위로 이동시키면 곁에서 멈춰 대기로 돌아간다 (이동 중에는 싸우지 않으므로)', () => {
    const { s, ctx } = startBot({ missionId: 'relayCapture', main: 'selin', deputy: 'dp_hana', level: 20, unlockAll: true });
    s.auto.produceSet = []; s.auto.skillSet = [];
    const rock = ctx.mission.map.terrain.blockers[0];
    const c = { x: rock.reduce((a, p) => a + p.x, 0) / rock.length, y: rock.reduce((a, p) => a + p.y, 0) / rock.length };
    const left = Math.min(...rock.map((p) => p.x));
    const u = spawnUnit(s, 'sel_stalker', 'player', 'player', { x: Math.max(40, left - 120), y: c.y })!;
    commandMove(s, [u.uid], c, false);
    for (let i = 0; i < 30 * 12; i++) step(s, ctx);
    expect(u.hp).toBeGreaterThan(0);
    expect(u.order.type).toBe('idle');
  });
  it('갈 수 있는 자리까지는 끝까지 간다', () => {
    const { s, ctx, W, H } = army('ironclad', [], 0);
    const u = spawnUnit(s, s.buildable[0], 'player', 'player', { x: 400, y: H - 300 })!;
    commandMove(s, [u.uid], { x: W * 0.4, y: H - 300 }, false);
    for (let i = 0; i < 30 * 40 && u.order.type === 'move'; i++) { u.hp = u.stats.maxHp; step(s, ctx); }
    expect(Math.hypot(u.pos.x - W * 0.4, u.pos.y - (H - 300))).toBeLessThan(40);
  });
});

it('아군 포탑이 길을 가로막아도 빠져나간다', () => {
  const { s, ctx, H } = army('morgan', [], 0);
  const y = H - 300;
  for (let i = -3; i <= 3; i++) { const t = spawnUnit(s, 'mrg_autoTurret', 'player', 'defense', { x: 640, y: y + i * 26 }); if (t) t.noExpire = true; }
  const u = spawnUnit(s, 'mrg_bastion', 'player', 'player', { x: 520, y })!;
  commandMove(s, [u.uid], { x: 900, y }, false);
  for (let i = 0; i < 30 * 16; i++) { u.hp = u.stats.maxHp; step(s, ctx); }
  expect(u.pos.x).toBeGreaterThan(800);
});
