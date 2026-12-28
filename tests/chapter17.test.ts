/* 17장 · 두드리는 소리 (5.45) */
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { createBattle, step } from '../src/engine/simulation';
import { killUnit } from '../src/engine/combat';
import { bossRushInfo } from '../src/engine/goals';
import { commanders, missions, unitById, validateRegistry } from '../src/data/registry';
import { CHAPTERS, PHASES, chapterOf, phaseLocked, phaseOf } from '../src/data/chapters';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { UNIT_COLORS } from '../src/data/cosmetics';
import { CODEX } from '../src/data/lore/codex';
import { CHAPTER_END, CHAPTER_START, COMMANDER_LINES } from '../src/data/lore/commanderLines';
import { BIOMES } from '../src/render3d/biomes';
import type { ObjectiveDef } from '../src/engine/types';
import { runBot } from './bot';

const IDS = ['knockNight', 'floatingRoad', 'innerWarden'];
const byId = (id: string) => missions.find((m) => m.id === id)!;
function battle(id: string, cmd = 'ironclad', seed = 1) {
  const mission = byId(id);
  return createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: commanders.find((c) => c.id !== cmd)!.id }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: mission.recommendedLevel, difficulty: 'normal', seed,
  });
}

describe('17장 구성', () => {
  it('자료 점검에 오류가 없다', () => expect(validateRegistry().filter((i) => i.level === 'error')).toEqual([]));

  it('페이즈 4 에 속하고 「뿌리 심장」을 깨야 열린다', () => {
    expect(CHAPTERS[17].name).toContain('두드리는 소리');
    expect(phaseOf(17)?.id).toBe(4);
    const ph = PHASES.find((p) => p.id === 4)!;
    expect(ph.unlockMission).toBe('rootHeart');
    expect(phaseLocked(ph, () => 0)).toBe(true);
    expect(phaseLocked(ph, (id) => (id === 'rootHeart' ? 1 : 0))).toBe(false);
  });

  it('작전 셋이 순서대로, 보상은 앞 작전보다 많다', () => {
    const ch = missions.filter((m) => chapterOf(m) === 17).sort((a, b) => a.order - b.order);
    expect(ch.map((m) => [m.id, m.order])).toEqual([['knockNight', 54], ['floatingRoad', 55], ['innerWarden', 56]]);
    let prev = byId('rootHeart').rewards.frontierData ?? 0;
    for (const m of ch) {
      expect(m.bonusObjectives?.length, m.id).toBe(3);
      expect(m.rewards.frontierData ?? 0, m.id).toBeGreaterThan(prev); prev = m.rewards.frontierData ?? 0;
      const total = [...m.map.points.flatMap((p) => p.garrison ?? []), ...m.waves.flatMap((w) => w.groups)].reduce((a, g) => a + g.count, 0);
      const k = m.bonusObjectives!.find((b) => b.type === 'kills');
      if (k?.type === 'kills') expect(k.count, m.id).toBeLessThanOrEqual(total * 0.65); else expect(k, m.id).toBeTruthy();
    }
  });

  it('작전마다 움직이는 전장 요소를 쓴다', () => {
    expect(byId('knockNight').map.points.filter((p) => p.relic === 'mirror').length).toBe(3);
    expect(byId('floatingRoad').map.terrain.gates!.filter((g) => g.kind === 'bridge').length).toBe(2);
    expect(byId('floatingRoad').winds?.length).toBe(1);
    expect(byId('innerWarden').map.terrain.gates!.some((g) => g.kind === 'wall')).toBe(true);
    for (const id of ['floatingRoad', 'innerWarden']) expect(byId(id).map.terrain.biome).toBe('corridor');
    expect(BIOMES.corridor.airy).toBe(true);
    for (const t of BIOMES.corridor.tex) expect(existsSync(`public/assets3d/tex/${t}_diff.jpg`), t).toBe(true);
  });
});

describe('작전이 굴러간다', () => {
  for (const id of IDS) it(`${id}: 30초 동안 오류 없이 돌아간다`, () => {
    const { state: s, ctx } = battle(id);
    for (let i = 0; i < 30 * 30 && s.outcome === 'running'; i++) step(s, ctx);
    expect(s.outcome).toBe('running');
  });

  it('세른을 쓰러뜨리면 승리한다', () => {
    const { state: s, ctx } = battle('innerWarden');
    const idx = ctx.mission.objectives.findIndex((o) => o.type === 'bossRush'), ob = ctx.mission.objectives[idx] as Extract<ObjectiveDef, { type: 'bossRush' }>;
    s.objectiveIndex = idx; s.objectiveStartedAt = s.time;
    const seen: string[] = [];
    for (let i = 0; i < 30 * 200 && s.outcome === 'running'; i++) {
      s.points.playerBase.hp = ctx.pointDefs.get('playerBase')!.hp!;
      const b = bossRushInfo(s, ob).boss; if (b) { seen.push(b.defId); killUnit(s, ctx, b); }
      step(s, ctx);
    }
    expect(seen).toEqual(['en_warden']); expect(s.outcome).toBe('victory');
    expect(unitById.get('en_warden')!.tags).toContain('boss');
  });
});

describe('기록·대사·업적', () => {
  it('작전마다 기록이 하나씩 열린다', () => { for (const id of IDS) expect(CODEX.some((e) => e.unlock === id && e.id.startsWith('p4_')), id).toBe(true); });

  it('모든 사령관이 17장 처음·끝 대사를 가지고, 서로 겹치지 않는다', () => {
    expect(CHAPTER_START.knockNight).toBe('ch17_start'); expect(CHAPTER_END.innerWarden).toBe('ch17_end');
    for (const k of ['ch17_start', 'ch17_end']) {
      const all = commanders.map((c) => (COMMANDER_LINES[c.id] as Record<string, string> | undefined)?.[k]);
      commanders.forEach((c, i) => expect(all[i], `${c.id}.${k}`).toBeTruthy());
      expect(new Set(all).size, k).toBe(all.length);
    }
  });

  it('업적과 보상 색', () => {
    expect(ACHIEVEMENTS.some((a) => a.id === 'ach_ch17')).toBe(true);
    expect(UNIT_COLORS.some((c) => c.achievement === 'ach_ch17')).toBe(true);
  });

  it('17장은 단서만 준다: 뒤 장의 비밀을 미리 말하지 않는다', () => {
    const t = [...IDS.map((id) => JSON.stringify(byId(id))), ...CODEX.filter((e) => e.id.startsWith('p4_') && IDS.includes(e.unlock)).map((e) => e.body), ...commanders.map((c) => JSON.stringify([COMMANDER_LINES[c.id]?.ch17_start, COMMANDER_LINES[c.id]?.ch17_end]))].join(' ');
    expect(t).not.toMatch(/선주가 (곧 )?문|굶겼|훔친 빛|훔쳤/);
    expect(t).toContain('돌려줘');
  });
});

describe('봇이 보통 난이도·권장 레벨로 끝까지 깬다', () => {
  for (const id of IDS) it(id, { timeout: 600_000 }, () => {
    const { state: s, ctx } = battle(id);
    s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId);
    runBot(s, ctx, 1500);
    expect(s.outcome, `${id}: ${s.endReason ?? ''} t=${Math.round(s.time)}`).toBe('victory');
    // 5.169 아래쪽 기준 300 → 240: 여섯 판을 재 보니 5.168 에서도 280~331초로 흔들렸고, 병력이 앞쪽에 늘어서면서 평균 4%쯤 빨라졌다
    expect(s.time).toBeGreaterThan(240); expect(s.time).toBeLessThan(1000);
  });
});
