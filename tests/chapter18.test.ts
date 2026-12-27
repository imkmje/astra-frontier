/* 18장 · 꺼진 해 (5.46) */
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { createBattle, step } from '../src/engine/simulation';
import { damageUnit, killUnit } from '../src/engine/combat';
import { bossRushInfo } from '../src/engine/goals';
import { fieldNotes } from '../src/engine/fieldWorks';
import { spawnUnit } from '../src/engine/spawn';
import { commanders, missions, unitById, validateRegistry } from '../src/data/registry';
import { CHAPTERS, chapterOf, phaseOf } from '../src/data/chapters';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { UNIT_COLORS } from '../src/data/cosmetics';
import { CODEX } from '../src/data/lore/codex';
import { CHAPTER_END, CHAPTER_START, COMMANDER_LINES } from '../src/data/lore/commanderLines';
import { BIOMES } from '../src/render3d/biomes';
import type { ObjectiveDef } from '../src/engine/types';
import { runBot } from './bot';

const IDS = ['darkMirrors', 'emberCart', 'deadSun'];
const byId = (id: string) => missions.find((m) => m.id === id)!;
function battle(id: string, cmd = 'ironclad', seed = 1) {
  const mission = byId(id);
  return createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: commanders.find((c) => c.id !== cmd)!.id }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: mission.recommendedLevel, difficulty: 'normal', seed,
  });
}

describe('18장 구성', () => {
  it('자료 점검에 오류가 없다', () => expect(validateRegistry().filter((i) => i.level === 'error')).toEqual([]));

  it('작전 셋이 순서대로, 보상은 앞 작전보다 많다', () => {
    expect(CHAPTERS[18].name).toContain('꺼진 해'); expect(phaseOf(18)?.id).toBe(4);
    const ch = missions.filter((m) => chapterOf(m) === 18).sort((a, b) => a.order - b.order);
    expect(ch.map((m) => [m.id, m.order])).toEqual([['darkMirrors', 57], ['emberCart', 58], ['deadSun', 59]]);
    let prev = byId('innerWarden').rewards.frontierData ?? 0;
    for (const m of ch) {
      expect(m.bonusObjectives?.length, m.id).toBe(3);
      expect(m.rewards.frontierData ?? 0, m.id).toBeGreaterThan(prev); prev = m.rewards.frontierData ?? 0;
      const total = [...m.map.points.flatMap((p) => p.garrison ?? []), ...m.waves.flatMap((w) => w.groups)].reduce((a, g) => a + g.count, 0);
      const k = m.bonusObjectives!.find((b) => b.type === 'kills');
      if (k?.type === 'kills') expect(k.count, `${m.id} / ${total}`).toBeLessThanOrEqual(total * 0.65); else expect(k, m.id).toBeTruthy();
      expect(m.map.terrain.biome, m.id).toBe('suncity');
    }
    BIOMES.suncity.tex!.forEach((t, i) => { for (const k of i < 2 ? ['diff', 'nor'] : ['diff']) expect(existsSync(`public/assets3d/tex/${t}_${k}.jpg`), `${t}_${k}`).toBe(true); });
  });
});

describe('도시의 빛', () => {
  it('켠 거울탑만큼 적이 더 아프게 맞고, 빼앗기면 되돌아간다. 아군이 받는 피해는 그대로다', () => {
    const { state: s, ctx } = battle('darkMirrors');
    s.units = [];
    const hit = (id: string, side: 'player' | 'enemy') => {
      const u = spawnUnit(s, id, side, side === 'player' ? 'player' : 'enemyAI', { x: 2700, y: 200 }, { type: 'idle' })!;
      const hp = u.hp; damageUnit(s, ctx, u, 50); const lost = hp - u.hp; s.units = s.units.filter((x) => x !== u); return lost;
    };
    const foe0 = hit('en_hollowArcher', 'enemy'), mine0 = hit('cv_lantern', 'player');
    for (const p of ctx.mission.map.points) if (p.relic === 'mirror') { s.points[p.id].owner = 'player'; s.points[p.id].captureProgress = 1; }
    step(s, ctx); expect(s.fw?.lit).toBe(4);
    expect(hit('en_hollowArcher', 'enemy')).toBeGreaterThan(foe0 * 1.2); expect(hit('cv_lantern', 'player')).toBeCloseTo(mine0, 5);
    s.points.mirrorA.owner = 'enemy'; step(s, ctx); expect(s.fw?.lit).toBe(3);
  });
  it('작전 설명에 나온다', () => {
    for (const id of IDS) expect(fieldNotes(byId(id)).some((n) => n.name === '도시의 빛'), id).toBe(true);
    expect(fieldNotes(byId('knockNight')).some((n) => n.name === '도시의 빛')).toBe(false);
  });
});

describe('작전이 굴러간다', () => {
  for (const id of IDS) it(`${id}: 30초 동안 오류 없이 돌아간다`, () => {
    const { state: s, ctx } = battle(id);
    for (let i = 0; i < 30 * 30 && s.outcome === 'running'; i++) step(s, ctx);
    expect(s.outcome).toBe('running');
  });

  it('오르덴을 쓰러뜨리면 승리한다', () => {
    const { state: s, ctx } = battle('deadSun');
    const idx = ctx.mission.objectives.findIndex((o) => o.type === 'bossRush'), ob = ctx.mission.objectives[idx] as Extract<ObjectiveDef, { type: 'bossRush' }>;
    s.objectiveIndex = idx; s.objectiveStartedAt = s.time;
    const seen: string[] = [];
    for (let i = 0; i < 30 * 200 && s.outcome === 'running'; i++) {
      s.points.playerBase.hp = ctx.pointDefs.get('playerBase')!.hp!;
      const b = bossRushInfo(s, ob).boss; if (b) { seen.push(b.defId); killUnit(s, ctx, b); }
      step(s, ctx);
    }
    expect(seen).toEqual(['en_lastKnight']); expect(s.outcome).toBe('victory');
    expect(unitById.get('en_lastKnight')!.tags).toContain('boss');
  });
});

describe('기록·대사·업적', () => {
  it('작전마다 기록이 열린다', () => { for (const id of IDS) expect(CODEX.some((e) => e.unlock === id && e.id.startsWith('p4_')), id).toBe(true); });

  it('모든 사령관이 18장 처음·끝 대사를 가지고, 서로 겹치지 않는다', () => {
    expect(CHAPTER_START.darkMirrors).toBe('ch18_start'); expect(CHAPTER_END.deadSun).toBe('ch18_end');
    for (const k of ['ch18_start', 'ch18_end']) {
      const all = commanders.map((c) => (COMMANDER_LINES[c.id] as Record<string, string> | undefined)?.[k]);
      commanders.forEach((c, i) => expect(all[i], `${c.id}.${k}`).toBeTruthy());
      expect(new Set(all).size, k).toBe(all.length);
    }
  });

  it('업적과 보상 색', () => {
    expect(ACHIEVEMENTS.some((a) => a.id === 'ach_ch18')).toBe(true);
    expect(UNIT_COLORS.some((c) => c.achievement === 'ach_ch18')).toBe(true);
  });

  it('18장도 단서만 준다: 누가 빛을 가져갔는지 말하지 않는다', () => {
    const t = [...IDS.map((id) => JSON.stringify(byId(id))), ...CODEX.filter((e) => IDS.includes(e.unlock ?? '')).map((e) => e.body), ...commanders.map((c) => JSON.stringify([COMMANDER_LINES[c.id]?.ch18_start, COMMANDER_LINES[c.id]?.ch18_end]))].join(' ');
    expect(t).not.toMatch(/선주가 (곧 )?문|굶겼|훔친 빛|훔쳤|선주가 (빛|해)/);
    expect(t).toContain('해가 먼저 야위었네');
  });
});

describe('봇이 보통 난이도·권장 레벨로 끝까지 깬다', () => {
  for (const id of IDS) it(id, { timeout: 600_000 }, () => {
    const { state: s, ctx } = battle(id);
    s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId);
    runBot(s, ctx, 1500);
    expect(s.outcome, `${id}: ${s.endReason ?? ''} t=${Math.round(s.time)}`).toBe('victory');
    // 5.156: 시드 8판에서 293~344초로 흔들려(평균 305~311초) 300초 기준은 운에 걸린다. 너무 짧아졌는지만 본다
    expect(s.time).toBeGreaterThan(280); expect(s.time).toBeLessThan(1000);
  });
});
