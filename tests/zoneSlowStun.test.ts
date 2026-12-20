/* 5.27 느려지는 장판이 더 센 묶임(속도 0)을 덮어쓰지 않는다 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { castUlt } from '../src/engine/ultimate';
import { spawnUnit } from '../src/engine/spawn';
import { missions } from '../src/data/registry';

const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];

describe('장판 느려짐과 묶임', () => {
  it('보레아 빙하기 장판 안에서 묶인 적은 묶임이 끝날 때까지 속도 0', () => {
    const { state: s, ctx } = createBattle({
      mission, loadout: { mainCommanderId: 'borea', deputyId: undefined } as never,
      theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 20,
    });
    const base = mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
    const at = { x: base.x + 300, y: base.y };
    const foe = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', at, { type: 'hold' } as never);
    foe.hp = 1e7; (foe as { maxHp?: number }).maxHp = 1e7;  // 버티게
    s.ult ??= {};
    s.ult.player = { commanderId: 'borea', charge: 1, uses: 0, level: 20 } as never;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    for (let i = 0; i < 20; i++) step(s, ctx, 0.05);
    foe.slowFactor = 0; foe.slowUntil = s.time + 3;       // 다른 기술의 3초 묶임
    const until = foe.slowUntil;
    for (let i = 0; i < 40; i++) {                         // 2초 동안 장판이 네 번 돈다
      step(s, ctx, 0.05);
      expect(foe.slowFactor).toBe(0);
      expect(foe.slowUntil).toBeGreaterThanOrEqual(until - 1e-9);
    }
  });
});
