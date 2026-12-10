/* 4.9: 서리족 스카디 · 파쇄 · 빙판 사냥터 · 서리족 외형·방어 시설 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { activeHunt, useMechanicAt } from '../src/engine/mechanics';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanders, unitById } from '../src/data/registry';
import { kitFor } from '../src/render3d/originKits';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'skadi', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };

describe('서리족 스카디 (4.9)', () => {
  it('사령관 자료와 서리족 외형이 있다', () => {
    const c = commanders.find((x) => x.id === 'skadi')!;
    expect(c.origin).toBe('서리');
    expect(c.mechanic?.type).toBe('iceHunt');
    expect(c.units).toHaveLength(4);
    expect(kitFor('skadi')?.id).toBe('frost');
    expect(kitFor('borea')?.id).toBe('frost');
    expect(unitById.get('df_frostSpire')?.stats.chill).toBeGreaterThan(0);
  });

  it('파쇄: 같은 적이라도 느려져 있으면 더 크게 다친다', () => {
    const hit = (slowed: boolean) => {
      const { s, ctx, at } = setup();
      const me = spawnUnit(s, 'ska_hunter', 'player', 'player', at, { type: 'idle' })!;
      me.stats.chill = 0; // 냉기 없이 파쇄만 본다
      const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 120, y: at.y }, { type: 'idle' })!;
      let dealt = 0;
      for (let i = 0; i < 120; i++) {
        e.hp = e.stats.maxHp; e.pos = { x: at.x + 120, y: at.y }; e.cooldown = 99;
        if (slowed) { e.slowFactor = 0.9; e.slowUntil = s.time + 1; } else { e.slowUntil = 0; }
        step(s, ctx);
        dealt += e.stats.maxHp - e.hp;
      }
      return dealt;
    };
    const plain = hit(false), cold = hit(true);
    expect(plain).toBeGreaterThan(0);
    expect(cold).toBeGreaterThan(plain * 1.15);
  });

  it('빙판 사냥터: 위의 내 병력은 빨라지고 적은 느려지며, 끝나면 풀리고 다시 충전된다', () => {
    const { s, ctx, at } = setup();
    const me = spawnUnit(s, 'ska_sled', 'player', 'player', { ...at }, { type: 'idle' })!;
    const sp = me.stats.moveSpeed;
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 100, y: at.y }, { type: 'idle' })!;
    e.hp = e.stats.maxHp = 1e6;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 0.5);
    expect(activeHunt(s)).not.toBeNull();
    expect(me.stats.moveSpeed).toBeCloseTo(sp * 1.35, 0);
    expect(e.slowFactor).toBeLessThanOrEqual(0.65);
    run(s, ctx, 10);
    expect(activeHunt(s)).toBeNull();
    expect(me.stats.moveSpeed).toBeCloseTo(sp, 0);
    run(s, ctx, 2);
    expect(s.mechanic.charge).toBeGreaterThan(0);
  });

  it('고유 장치 안내 문구가 있다', () => {
    const { s } = setup();
    expect(mechanicHint(s)?.key).toBe('hunt-charge');
  });
});
