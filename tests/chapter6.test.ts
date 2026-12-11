/* 4.24: 6장 요람 · 기지 돌격(siegeFocus) */
import { describe, expect, it } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { missions, unitById } from '../src/data/registry';
import { CHAPTERS, chapterOf } from '../src/data/chapters';
import { ACHIEVEMENTS as achievements } from '../src/data/achievements';
import { UNIT_COLORS as unitColors } from '../src/data/cosmetics';

const playerUnit = () => [...unitById.values()].find((d) => d.side === 'player' && d.stats.moveSpeed > 0 && !d.tags.includes('air') && d.stats.attackRange >= 150)!.id;

function setup() {
  const mission = missions.find((m) => m.id === 'cradleWake')!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'ironclad', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  return { s, ctx, base };
}

describe('6장 요람 (4.24)', () => {
  const ch6 = missions.filter((m) => chapterOf(m) === 6);

  it('장 이름과 작전 셋, 작전 순서대로', () => {
    expect(CHAPTERS[6]).toBeTruthy();
    expect(ch6.map((m) => m.id)).toEqual(['cradleWake', 'hangarSiege', 'cradleHeart']);
  });

  it('작전마다 적 지휘 수법과, 기지 뒤에서 오는 웨이브가 있다', () => {
    for (const m of ch6) {
      expect(m.waves.some((w) => w.tactic)).toBe(true);
      const base = m.map.points.find((p) => p.kind === 'playerBase')!;
      const behind = m.waves.filter((w) => {
        const sp = m.map.points.find((p) => p.id === w.spawnPointId)!;
        return sp.pos.x < base.pos.x + 200 && w.targetPointId === 'playerBase';
      });
      expect(behind.length).toBeGreaterThanOrEqual(1);
      // 기지를 노리는 웨이브가 절반 이상
      expect(m.waves.filter((w) => w.targetPointId === 'playerBase').length / m.waves.length).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('마지막 작전: 여러 단계, 보급 셋, 보스 요람과 파성기를 처치해야 끝', () => {
    const g = ch6.find((m) => m.id === 'cradleHeart')!;
    expect(g.objectives.length).toBeGreaterThanOrEqual(5);
    expect(g.supplies?.length).toBe(3);
    const boss = g.objectives.find((o) => o.type === 'intercept');
    expect(boss && boss.type === 'intercept' && boss.waveIds).toEqual(['k10', 'k11']);
    const units = g.waves.filter((w) => ['k10', 'k11'].includes(w.id)).flatMap((w) => w.groups.map((x) => x.unitId));
    expect(units).toEqual(expect.arrayContaining(['en_cradle', 'en_juggernaut']));
    const cradle = unitById.get('en_cradle')!;
    expect(cradle.tags).toContain('boss');
    expect(cradle.phases?.length).toBe(2);
    expect(cradle.spawner?.unitId).toBe('en_rammer');
  });

  it('6장 업적과 보상 색', () => {
    expect(achievements.some((a) => a.id === 'ach_ch6')).toBe(true);
    expect(unitColors.some((c) => c.achievement === 'ach_ch6')).toBe(true);
  });

  it('6장 적이 5장보다 약하지 않다 (enemyBoost)', () => {
    const ch5 = missions.filter((m) => chapterOf(m) === 5);
    const min = (ms: typeof ch5) => Math.min(...ms.map((m) => m.enemyBoost?.hp ?? 0));
    expect(min(ch6)).toBeGreaterThanOrEqual(min(ch5));
  });

  it('기지 돌격: 굴착 돌격기는 옆을 지나는 병력을 무시하고 기지로 가서 기지를 친다', () => {
    const { s, ctx, base } = setup();
    const start = { x: base.pos.x + 700, y: base.pos.y };
    const r = spawnUnit(s, 'en_rammer', 'enemy', 'enemyAI', start, { type: 'attackMove', pos: { ...base.pos } })!;
    // 길에서 비켜선(사거리 밖, 시야 안) 내 병력
    const g = spawnUnit(s, playerUnit(), 'player', 'player', { x: base.pos.x + 400, y: base.pos.y + 150 }, { type: 'idle' })!;
    const hp0 = s.points.playerBase.hp!;
    // 기지 포탑·내 병력이 쏴도 죽지 않게 (행동만 본다)
    let distracted = false;
    for (let i = 0; i < 20 * 30; i++) {
      g.cooldown = 999; g.hp = g.stats.maxHp; r.hp = r.stats.maxHp;
      step(s, ctx);
      if (r.targetUid === g.uid) distracted = true;
    }
    expect(distracted).toBe(false);
    expect(r.hp).toBeGreaterThan(0);
    expect(r.targetUid).toBeNull();
    expect(r.targetPointId).toBe('playerBase');
    expect(s.points.playerBase.hp!).toBeLessThan(hp0);
  });

  it('기지 돌격이라도 바로 앞을 막아서면 그 병력과 싸운다', () => {
    const { s, ctx, base } = setup();
    const start = { x: base.pos.x + 700, y: base.pos.y };
    const r = spawnUnit(s, 'en_rammer', 'enemy', 'enemyAI', start, { type: 'attackMove', pos: { ...base.pos } })!;
    const g = spawnUnit(s, playerUnit(), 'player', 'player', { x: base.pos.x + 640, y: base.pos.y }, { type: 'idle' })!;
    let fought = false;
    for (let i = 0; i < 6 * 30; i++) {
      g.hp = g.stats.maxHp; g.cooldown = 999;
      step(s, ctx);
      if (r.targetUid === g.uid) fought = true;
    }
    expect(fought).toBe(true);
  });
});
