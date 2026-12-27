/* 5.10: 9장 흡입관 · 10장 갈라진 연합 */
import { describe, expect, it } from 'vitest';
import { createBattle, forecastWaves, step } from '../src/engine/simulation';
import { missions, researchNodes, unitById, validateRegistry } from '../src/data/registry';
import { CHAPTERS, chapterOf } from '../src/data/chapters';
import { ACHIEVEMENTS as achievements } from '../src/data/achievements';
import { UNIT_COLORS as unitColors } from '../src/data/cosmetics';
import { CODEX } from '../src/data/lore/codex';
import { CHAPTER_END, CHAPTER_START, COMMANDER_LINES } from '../src/data/lore/commanderLines';
import { runBot } from './bot';

const CH9 = ['dryVein', 'copiedPlans', 'thirstTower'];
const CH10 = ['orbitalDrop', 'otelsChoice', 'governorsKey'];

function battle(missionId: string, cmd = 'selin', research = false) {
  const mission = missions.find((m) => m.id === missionId)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: 'dp_hana' } as never, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 15, seed: 1,
    research: research ? Object.fromEntries(researchNodes.map((n) => [n.id, n.maxRank])) : {},
  });
  return { s, ctx, mission };
}

describe('9~10장 (5.10)', () => {
  it('장 이름과 작전 셋씩, 작전 순서대로', () => {
    expect(CHAPTERS[9]).toBeTruthy();
    expect(CHAPTERS[10]).toBeTruthy();
    expect(missions.filter((m) => chapterOf(m) === 9).map((m) => m.id)).toEqual(CH9);
    expect(missions.filter((m) => chapterOf(m) === 10).map((m) => m.id)).toEqual(CH10);
  });

  it('데이터 참조 검사에 걸리는 것이 없다', () => {
    const issues = validateRegistry();
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    const ours = [...CH9, ...CH10, 'un_thirst', 'un_ironwall', 'un_tanker', 'un_siphon', 'un_battery', 'un_shuttle', 'un_shield', 'mrg_sapper', 'ot_rifle', 'ot_walker'];
    expect(issues.filter((i) => ours.some((id) => i.where.includes(id) || i.message.includes(id)))).toEqual([]);
  });

  it('작전마다 보너스 목표 셋, 기록 보관소 항목, 8장보다 나은 보상', () => {
    const ch8Max = Math.max(...missions.filter((m) => chapterOf(m) === 8).map((m) => m.rewards.commanderExp));
    for (const id of [...CH9, ...CH10]) {
      const m = missions.find((x) => x.id === id)!;
      expect(m.bonusObjectives?.length, id).toBe(3);
      expect(CODEX.some((c) => c.unlock === id), id).toBe(true);
      expect(m.rewards.commanderExp, id).toBeGreaterThan(ch8Max);
    }
  });

  it('새 목표 유형(추격·탈출·보스 연전)을 쓴다', () => {
    const types = new Set([...CH9, ...CH10].flatMap((id) => missions.find((m) => m.id === id)!.objectives.map((o) => o.type)));
    for (const t of ['chase', 'escape', 'bossRush']) expect(types.has(t as never), t).toBe(true);
  });

  it('보스 「목마름」은 제자리 탑, 「철벽」은 체력 단계마다 포대를 더 내려놓는다', () => {
    const thirst = unitById.get('un_thirst')!;
    expect(thirst.tags).toContain('boss');
    expect(thirst.stats.moveSpeed).toBe(0);
    expect(thirst.spawner?.unitId).toBe('un_siphon');
    expect(thirst.phases?.length).toBe(2);
    const wall = unitById.get('un_ironwall')!;
    expect(wall.tags).toContain('boss');
    expect(wall.spawner?.unitId).toBe('un_battery');
    expect(unitById.get('un_battery')!.stats.moveSpeed).toBe(0);
    expect(wall.phases?.every((p) => (p.spawnerMul ?? 1) > 1)).toBe(true);
  });

  it('장 업적·보상 색·사령관 한마디', () => {
    for (const n of [9, 10]) {
      expect(achievements.some((a) => a.id === `ach_ch${n}`)).toBe(true);
      expect(unitColors.some((c) => c.achievement === `ach_ch${n}`)).toBe(true);
    }
    expect(CHAPTER_START.dryVein).toBe('ch9_start');
    expect(CHAPTER_END.thirstTower).toBe('ch9_end');
    expect(CHAPTER_START.orbitalDrop).toBe('ch10_start');
    expect(CHAPTER_END.governorsKey).toBe('ch10_end');
    expect(COMMANDER_LINES.morgan.ch9_start).toBeTruthy();
    expect(COMMANDER_LINES.logan.ch10_end).toBeTruthy();
  });

  it('편을 바꾼 병력(allied): 내 병력으로 나오고, 예고·막은 웨이브에 들지 않는다', () => {
    const { s, ctx, mission } = battle('copiedPlans');
    const w = mission.waves.find((x) => x.allied)!;
    expect(w).toBeTruthy();
    // 앞 목표를 모두 끝낸 것으로 친다
    if (w.trigger.type === 'afterObjective') s.objectiveCompletedAt[w.trigger.objectiveId] = 0;
    expect(forecastWaves(s, ctx, 99).some((f) => f.waveId === w.id)).toBe(false);
    const total = w.groups.reduce((n, g) => n + g.count, 0);
    const seen = new Set<number>();
    for (let i = 0; i < 30 * 10; i++) {
      step(s, ctx);
      for (const u of s.units) if (u.waveId === w.id) seen.add(u.uid);
    }
    expect(s.waveSpawned[w.id]).toBe(total);
    expect(seen.size).toBe(total);
    const mine = s.units.filter((u) => u.waveId === w.id);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((u) => u.side === 'player' && u.controller === 'player')).toBe(true);
    // 다 죽어도 「막은 웨이브」로 치지 않는다
    for (const u of mine) u.hp = 0;
    for (let i = 0; i < 30; i++) step(s, ctx);
    expect(s.waveClearedAt[w.id]).toBeUndefined();
  });

  // 연구를 모두 마친 15레벨 사령관이 보통 난이도에서 끝까지 깬다 (봇)
  for (const id of [...CH9, ...CH10]) {
    it(`봇이 ${id} 를 깬다`, () => {
      const { s, ctx } = battle(id, 'selin', true);
      s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId); s.auto.upgrade = true;
      runBot(s, ctx, 1500, { useUlt: true });
      expect(s.outcome, `${id}: ${s.endReason}`).toBe('victory');
      // 8~15분 안팎의 길이 (봇은 사람보다 빠르다)
      // 5.166 같은 전력이라도 씨앗에 따라 「목마른 탑」은 116~242초로 갈린다. 100초 아래면 전력이 정말 넘치는 것이다
      expect(s.time).toBeGreaterThan(100);
    }, 120_000);
  }
});
