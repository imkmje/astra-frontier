/* 4.13: 4장 허기 무리 · 흡혈 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { missions, unitById } from '../src/data/registry';
import { CHAPTERS, chapterOf } from '../src/data/chapters';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'valkyrie07', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  return { s, ctx, at: { x: base.pos.x + 420, y: base.pos.y } };
}

describe('4장 허기 무리 (4.13)', () => {
  it('4장 작전 2곳과 허기 무리 4종이 있다, 모두 흡혈', () => {
    expect(CHAPTERS[4]).toBeTruthy();
    const ch4 = missions.filter((m) => chapterOf(m) === 4).map((m) => m.id);
    expect(ch4).toEqual(expect.arrayContaining(['frostLanding', 'broodPurge']));
    for (const id of ['en_leech', 'en_maw', 'en_siphon', 'en_brood']) {
      const u = unitById.get(id);
      expect(u, id).toBeTruthy();
      expect(u!.stats.lifesteal, id).toBeGreaterThan(0);
      expect(u!.visual.tone).toBe('void');
    }
  });

  it('흡혈: 때린 만큼 제 체력이 찬다 (최대 체력은 넘지 않는다)', () => {
    const drain = (ls: number) => {
      const { s, ctx, at } = setup();
      const e = spawnUnit(s, 'en_maw', 'enemy', 'enemyAI', { ...at }, { type: 'idle' })!;
      e.stats.lifesteal = ls;
      const me = spawnUnit(s, 'v07_trooper', 'player', 'player', { x: at.x + 40, y: at.y }, { type: 'idle' })
        ?? spawnUnit(s, [...unitById.values()].find((u) => u.side === 'player' && u.tags.includes('infantry'))!.id, 'player', 'player', { x: at.x + 40, y: at.y }, { type: 'idle' })!;
      me.hp = me.stats.maxHp = 1e6; me.cooldown = 99;
      e.hp = e.stats.maxHp * 0.5;
      for (let i = 0; i < 90; i++) { me.cooldown = 99; me.pos = { x: at.x + 40, y: at.y }; step(s, ctx); }
      return { hp: e.hp, max: e.stats.maxHp };
    };
    const none = drain(0), full = drain(0.8);
    expect(full.hp).toBeGreaterThan(none.hp + 10);
    expect(full.hp).toBeLessThanOrEqual(full.max);
  });

  it('중간 보급: 목표를 이루고 정한 시간이 지나면 자원을 한 번만 받는다', () => {
    const mission = missions.find((m) => m.id === 'abyssRise')!;
    expect(mission.supplies?.length).toBeGreaterThanOrEqual(2);
    const { state: s, ctx } = createBattle({
      mission, loadout: { mainCommanderId: 'valkyrie07', deputyId: undefined, allyId: undefined } as never,
      theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
    });
    s.auto.produceSet = []; s.auto.skillSet = [];
    s.objectiveCompletedAt.capS = s.time;
    const sup = mission.supplies!.find((x) => x.id === 'sup1')!;
    const a0 = s.resources.alloy;
    for (let i = 0; i < 30 * 6; i++) step(s, ctx);
    const gained = s.resources.alloy - a0;
    expect(gained).toBeGreaterThanOrEqual(sup.alloy!);
    const a1 = s.resources.alloy;
    for (let i = 0; i < 30 * 2; i++) step(s, ctx);
    expect(s.resources.alloy - a1).toBeLessThan(sup.alloy!);
    expect(s.radioFlags['supply:sup1']).toBe(true);
  });

  it('4장 보스 모라: 흡혈 + 유충 낳기 + 두 단계', () => {
    const b = unitById.get('en_abyss')!;
    expect(b.tags).toContain('boss');
    expect(b.spawner?.unitId).toBe('en_leech');
    expect(b.phases).toHaveLength(2);
    expect(b.stats.lifesteal).toBeGreaterThan(0);
  });
});
