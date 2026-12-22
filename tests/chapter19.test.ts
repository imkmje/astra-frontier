/* 19장 · 우리는 문이다 (5.47) */
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { createBattle, step } from '../src/engine/simulation';
import { killUnit } from '../src/engine/combat';
import { bossRushInfo } from '../src/engine/goals';
import { fieldNotes, looseHolds } from '../src/engine/fieldWorks';
import { commanders, missions, unitById, validateRegistry } from '../src/data/registry';
import { CHAPTERS, chapterOf, phaseOf } from '../src/data/chapters';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { UNIT_COLORS } from '../src/data/cosmetics';
import { CODEX } from '../src/data/lore/codex';
import { CHAPTER_END, CHAPTER_START, COMMANDER_LINES } from '../src/data/lore/commanderLines';
import { BIOMES } from '../src/render3d/biomes';
import type { ObjectiveDef } from '../src/engine/types';
import { runBot } from './bot';

const IDS = ['stoneVoices', 'weAreGate'];
const byId = (id: string) => missions.find((m) => m.id === id)!;
function battle(id: string, cmd = 'ironclad', seed = 1) {
  const mission = byId(id);
  return createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: commanders.find((c) => c.id !== cmd)!.id }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: mission.recommendedLevel, difficulty: 'normal', seed,
  });
}

const own = (s: ReturnType<typeof battle>['state'], ids: string[]) => { for (const id of ids) { s.points[id].owner = 'player'; s.points[id].captureProgress = 1; } };

describe('19장 구성', () => {
  it('자료 점검에 오류가 없다', () => expect(validateRegistry().filter((i) => i.level === 'error')).toEqual([]));

  it('작전 둘이 순서대로, 보상은 앞 작전보다 많다', () => {
    expect(CHAPTERS[19].name).toContain('우리는 문이다'); expect(phaseOf(19)?.id).toBe(4);
    const ch = missions.filter((m) => chapterOf(m) === 19).sort((a, b) => a.order - b.order);
    expect(ch.map((m) => [m.id, m.order])).toEqual([['stoneVoices', 60], ['weAreGate', 61]]);
    let prev = byId('deadSun').rewards.frontierData ?? 0;
    for (const m of ch) {
      expect(m.bonusObjectives?.length, m.id).toBe(3);
      expect(m.rewards.frontierData ?? 0, m.id).toBeGreaterThan(prev); prev = m.rewards.frontierData ?? 0;
      const total = [...m.map.points.flatMap((p) => p.garrison ?? []), ...m.waves.flatMap((w) => w.groups)].reduce((a, g) => a + g.count, 0);
      const k = m.bonusObjectives!.find((x) => x.type === 'kills');
      if (k?.type === 'kills') expect(k.count, `${m.id} / ${total}`).toBeLessThanOrEqual(total * 0.65); else expect(k, m.id).toBeTruthy();
      expect(m.map.terrain.biome, m.id).toBe('deepgate');
    }
    BIOMES.deepgate.tex!.forEach((t, i) => { for (const k of i < 2 ? ['diff', 'nor'] : ['diff']) expect(existsSync(`public/assets3d/tex/${t}_${k}.jpg`), `${t}_${k}`).toBe(true); });
  });
});

describe('문 붙들기', () => {
  const ready = () => { const b = battle('weAreGate'), i = b.ctx.mission.objectives.findIndex((o) => o.id === 'holdE'); b.state.objectiveIndex = i + 1; b.state.objectiveStartedAt = b.state.time; b.state.objectiveCompletedAt.holdE = b.state.time; return b; };
  const run = (b: ReturnType<typeof ready>, ids: string[], sec: number) => { for (let i = 0; i < sec * 30 && b.state.outcome === 'running'; i++) { own(b.state, ids); b.state.points.playerBase.hp = b.ctx.pointDefs.get('playerBase')!.hp!; step(b.state, b.ctx); } };

  it('앞 목표를 끝내기 전에는 힘이 줄지 않는다', () => {
    const b = battle('weAreGate'); for (let i = 0; i < 300; i++) step(b.state, b.ctx);
    expect(b.state.outcome).toBe('running'); expect(b.state.fw?.hold ?? 60).toBe(60);
  });
  it('두 곳이면 차고, 하나면 빠지고, 0이 되면 진다', () => {
    const b = ready(); run(b, ['gripSW', 'gripSE'], 10); const up = b.state.fw!.hold!; expect(up).toBeGreaterThan(60);
    for (const id of ['gripSW', 'gripSE', 'gripNW', 'gripNE']) { b.state.points[id].owner = null; b.state.points[id].captureProgress = 0; }
    b.state.units = b.state.units.filter((u) => u.side === 'player'); step(b.state, b.ctx); const at = b.state.fw!.hold!;
    for (let i = 0; i < 90; i++) step(b.state, b.ctx); expect(b.state.fw!.hold!).toBeLessThan(at); expect(looseHolds(b.state, b.ctx.mission).length).toBeGreaterThan(0);
    b.state.fw!.hold = 0.01; for (let i = 0; i < 5 && b.state.outcome === 'running'; i++) step(b.state, b.ctx);
    expect(b.state.outcome).toBe('defeat');
  });
  it('작전 설명에 나온다', () => {
    expect(fieldNotes(byId('weAreGate')).some((n) => n.name === '문 붙들기')).toBe(true); expect(fieldNotes(byId('knockNight')).some((n) => n.name === '문 붙들기')).toBe(false);
  });
});

describe('작전이 굴러간다', () => {
  for (const id of IDS) it(`${id}: 30초 동안 오류 없이 돌아간다`, () => {
    const { state: s, ctx } = battle(id);
    for (let i = 0; i < 30 * 30 && s.outcome === 'running'; i++) step(s, ctx);
    expect(s.outcome).toBe('running');
  });

  it('손을 물리치면 승리한다. 손이 있는 동안에는 세 곳이 필요하다', () => {
    const { state: s, ctx } = battle('weAreGate');
    const idx = ctx.mission.objectives.findIndex((o) => o.type === 'bossRush'), ob = ctx.mission.objectives[idx] as Extract<ObjectiveDef, { type: 'bossRush' }>;
    s.objectiveIndex = idx; s.objectiveStartedAt = s.time; s.objectiveCompletedAt.holdE = s.time; const seen: string[] = []; let need = 0;
    for (let i = 0; i < 30 * 200 && s.outcome === 'running'; i++) {
      s.points.playerBase.hp = ctx.pointDefs.get('playerBase')!.hp!; own(s, ['gripSW', 'gripSE', 'gripNW']);
      const b = bossRushInfo(s, ob).boss; if (b) { step(s, ctx); need = Math.max(need, s.fw?.need ?? 0); seen.push(b.defId); killUnit(s, ctx, b); }
      step(s, ctx);
    }
    expect(seen).toEqual(['en_sunHand']); expect(need).toBe(3); expect(s.outcome).toBe('victory'); expect(unitById.get('en_sunHand')!.tags).toContain('boss');
  });
});

describe('기록·대사·업적', () => {
  it('작전마다 기록이 열린다', () => { for (const id of IDS) expect(CODEX.some((e) => e.unlock === id && e.id.startsWith('p4_')), id).toBe(true); });

  it('모든 사령관이 19장 처음·끝 대사를 가지고, 서로 겹치지 않는다', () => {
    expect(CHAPTER_START.stoneVoices).toBe('ch19_start'); expect(CHAPTER_END.weAreGate).toBe('ch19_end');
    for (const k of ['ch19_start', 'ch19_end']) {
      const all = commanders.map((c) => (COMMANDER_LINES[c.id] as Record<string, string> | undefined)?.[k]);
      commanders.forEach((c, i) => expect(all[i], `${c.id}.${k}`).toBeTruthy());
      expect(new Set(all).size, k).toBe(all.length);
    }
  });

  it('업적과 보상 색', () => {
    expect(ACHIEVEMENTS.some((a) => a.id === 'ach_ch19')).toBe(true);
    expect(UNIT_COLORS.some((c) => c.achievement === 'ach_ch19')).toBe(true);
  });

  it('밝힐 것은 밝히고, 결말은 남겨 둔다', () => {
    const t = [...IDS.map((id) => JSON.stringify(byId(id))), ...CODEX.filter((e) => IDS.includes(e.unlock ?? '')).map((e) => e.body)].join(' ');
    for (const w of ['우리가 먼저 굶겼다', '우리는 ― 문이다', '돌려주면 되잖아요']) expect(t).toContain(w);
    expect(COMMANDER_LINES.nox!.ch19_end).toContain('아직 부르지 않겠노라');
  });
});

describe('봇이 보통 난이도·권장 레벨로 끝까지 깬다', () => {
  for (const id of IDS) it(id, { timeout: 600_000 }, () => {
    const { state: s, ctx } = battle(id);
    s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId);
    runBot(s, ctx, 1500);
    expect(s.outcome, `${id}: ${s.endReason ?? ''} t=${Math.round(s.time)}`).toBe('victory');
    expect(s.time).toBeGreaterThan(300); expect(s.time).toBeLessThan(1000);
  });
});
