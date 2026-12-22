/* 20장 · 돌려주는 날 (5.48) */
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { createBattle, step } from '../src/engine/simulation';
import { COLD_KEY, THAW_KEY, darkMirrors, fieldNotes, warmSpots } from '../src/engine/fieldWorks';
import { spawnUnit } from '../src/engine/spawn';
import { objectiveStatus } from '../src/engine/objectives';
import { commanders, missions, validateRegistry } from '../src/data/registry';
import { CHAPTERS, chapterOf, phaseOf } from '../src/data/chapters';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { UNIT_COLORS } from '../src/data/cosmetics';
import { CODEX } from '../src/data/lore/codex';
import { CHAPTER_END, CHAPTER_START, COMMANDER_LINES } from '../src/data/lore/commanderLines';
import { PHASE4_COMMANDER_EPILOGUE, PHASE4_ENDING_MISSION, PHASE4_WORLD_EPILOGUE, phase4EndingUnlocked } from '../src/data/lore/ending';
import { BIOMES } from '../src/render3d/biomes';
import { runBot } from './bot';

const IDS = ['emberRoad', 'dayReturn'];
const byId = (id: string) => missions.find((m) => m.id === id)!;
function battle(id: string, cmd = 'ironclad', seed = 1) {
  const mission = byId(id);
  return createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: commanders.find((c) => c.id !== cmd)!.id }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: mission.recommendedLevel, difficulty: 'normal', seed,
  });
}
type B = ReturnType<typeof battle>;
const own = (b: B, ids: string[]) => { for (const id of ids) { b.state.points[id].owner = 'player'; b.state.points[id].captureProgress = 1; } };
const M = ['mirror1', 'mirror2', 'mirror3'];

describe('20장 구성', () => {
  it('자료 점검에 오류가 없다', () => expect(validateRegistry().filter((i) => i.level === 'error')).toEqual([]));
  it('작전 둘이 순서대로, 보상은 앞 작전보다 많다', () => {
    expect(CHAPTERS[20].name).toContain('돌려주는 날'); expect(phaseOf(20)?.id).toBe(4);
    const ch = missions.filter((m) => chapterOf(m) === 20).sort((a, b) => a.order - b.order);
    expect(ch.map((m) => [m.id, m.order])).toEqual([['emberRoad', 62], ['dayReturn', 63]]);
    let prev = byId('weAreGate').rewards.frontierData ?? 0;
    for (const m of ch) {
      expect(m.bonusObjectives?.length, m.id).toBe(3);
      expect(m.rewards.frontierData ?? 0, m.id).toBeGreaterThan(prev); prev = m.rewards.frontierData ?? 0;
      const total = [...m.map.points.flatMap((p) => p.garrison ?? []), ...m.waves.flatMap((w) => w.groups)].reduce((a, g) => a + g.count, 0);
      const k = m.bonusObjectives!.find((x) => x.type === 'kills');
      if (k?.type === 'kills') expect(k.count, `${m.id} / ${total}`).toBeLessThanOrEqual(total * 0.65); else expect(k, m.id).toBeTruthy();
      expect(m.map.terrain.biome, m.id).toBe('glassplain');
    }
    BIOMES.glassplain.tex!.forEach((t, i) => { for (const k of i < 2 ? ['diff', 'nor'] : ['diff']) expect(existsSync(`public/assets3d/tex/${t}_${k}.jpg`), `${t}_${k}`).toBe(true); });
  });
});

describe('추위와 온기', () => {
  const put = (b: B, id: string, side: 'player' | 'enemy', x: number, y: number) => { const u = spawnUnit(b.state, id, side, side === 'player' ? 'player' : 'enemyAI', { x, y })!; if (!b.state.units.includes(u)) b.state.units.push(u); return u; };
  const has = (u: { buffs: Array<{ key?: string }> }, k: string) => u.buffs.some((x) => x.key === k);

  it('온기 밖의 우리 병력은 느려지고, 서리족은 그대로다', () => {
    const b = battle('emberRoad'), far = put(b, 'hel_ray', 'player', 700, 1500), frost = put(b, 'bor_rifle', 'player', 760, 1500), near = put(b, 'hel_ray', 'player', 300, 900);
    near.hp = 10; for (let i = 0; i < 20; i++) step(b.state, b.ctx);
    expect(has(far, COLD_KEY)).toBe(true); expect(has(frost, COLD_KEY)).toBe(false); expect(has(near, COLD_KEY)).toBe(false); expect(near.hp).toBeGreaterThan(10);
    expect(far.stats.moveSpeed).toBeLessThan(near.stats.moveSpeed);
  });
  it('온기 안의 적은 장갑이 낮아진다', () => {
    const b = battle('emberRoad'), e = put(b, 'en_coldHusk', 'enemy', 330, 960), was = e.stats.armor; for (let i = 0; i < 20; i++) step(b.state, b.ctx);
    expect(has(e, THAW_KEY)).toBe(true); expect(e.stats.armor).toBeLessThan(was);
  });
  it('화톳불을 차지하면 온기가 늘고, 불씨가 따라 움직인다', () => {
    const b = battle('emberRoad'); step(b.state, b.ctx); const n = warmSpots(b.state, b.ctx.mission).length; expect(n).toBe(2);
    own(b, ['fire1']); expect(warmSpots(b.state, b.ctx.mission)).toHaveLength(n + 1);
  });
  it('작전 설명에 나온다', () => {
    expect(fieldNotes(byId('emberRoad')).map((x) => x.name)).toContain('추위와 온기'); expect(fieldNotes(byId('dayReturn')).map((x) => x.name)).toContain('빛 돌려주기');
    expect(fieldNotes(byId('weAreGate')).map((x) => x.name)).not.toContain('추위와 온기');
  });
});

describe('빛 돌려주기', () => {
  const ready = () => { const b = battle('dayReturn'); b.state.units = b.state.units.filter((u) => u.side === 'player'); const i = b.ctx.mission.objectives.findIndex((o) => o.id === 'give'); own(b, M); for (const id of ['m1', 'm2', 'm3']) b.state.objectiveCompletedAt[id] = 0; b.state.objectiveIndex = i; b.state.objectiveStartedAt = 0; return b; };
  const run = (b: B, sec: number, on: string[]) => { for (let i = 0; i < sec * 30 && b.state.outcome === 'running'; i++) { for (const id of M) b.state.points[id].owner = on.includes(id) ? 'player' : null; b.state.points.playerBase.hp = b.ctx.pointDefs.get('playerBase')!.hp!; step(b.state, b.ctx); } };

  it('탑을 다 켜기 전에는 흐르지 않는다', () => { const b = battle('dayReturn'); own(b, ['mirror1']); for (let i = 0; i < 90; i++) step(b.state, b.ctx); expect(b.state.fw?.given ?? 0).toBe(0); });
  it('켠 탑 수만큼 빨리 차고, 다 꺼지면 멈춘다', () => {
    const all = ready(); run(all, 10, M); const one = ready(); run(one, 10, ['mirror2']); const none = ready(); run(none, 10, []);
    expect(all.state.fw!.given!).toBeCloseTo((75 / 210) * 10, 0); expect(one.state.fw!.given!).toBeCloseTo(all.state.fw!.given! / 3, 1); expect(none.state.fw!.given!).toBe(0);
    expect(darkMirrors(one.state, one.ctx.mission).map((p) => p.id)).toEqual(['mirror1', 'mirror3']);
    expect(objectiveStatus(one.state, one.ctx).detail).toContain('켠 거울탑 1/3');
  });
  it('75%에서 싸움이 멎고, 새 적 없이 100%에서 이긴다', () => {
    const b = ready(); step(b.state, b.ctx); b.state.fw!.given = 74.9; const kills = b.state.stats?.kills;
    run(b, 2, M); expect(b.state.fw!.calm).toBe(true); expect(b.state.units.filter((u) => u.side === 'enemy')).toHaveLength(0); expect(b.state.stats?.kills).toBe(kills);
    let foes = 0; for (let i = 0; i < 40 * 30 && b.state.outcome === 'running'; i++) { step(b.state, b.ctx); foes += b.state.units.filter((u) => u.side === 'enemy').length; }
    expect(foes).toBe(0); expect(b.state.outcome).toBe('victory'); expect(b.state.fw!.givenSaid).toBe(byId('dayReturn').giveBack!.said.length);
  });
});

describe('기록·대사·결말', () => {
  it('작전마다 기록이 열린다', () => { for (const id of IDS) expect(CODEX.some((e) => e.unlock === id && e.id.startsWith('p4_')), id).toBe(true); });
  it('모든 사령관이 20장 처음·끝 대사와 그 뒤 이야기를 가지고, 서로 겹치지 않는다', () => {
    expect(CHAPTER_START.emberRoad).toBe('ch20_start'); expect(CHAPTER_END.dayReturn).toBe('ch20_end');
    for (const k of ['ch20_start', 'ch20_end']) {
      const all = commanders.map((c) => (COMMANDER_LINES[c.id] as Record<string, string> | undefined)?.[k]);
      commanders.forEach((c, i) => expect(all[i], `${c.id}.${k}`).toBeTruthy()); expect(new Set(all).size, k).toBe(all.length);
    }
    const ep = commanders.map((c) => PHASE4_COMMANDER_EPILOGUE[c.id]); commanders.forEach((c, i) => expect(ep[i]?.length ?? 0, c.id).toBeGreaterThan(60)); expect(new Set(ep).size).toBe(ep.length);
  });
  it('업적과 보상 색', () => { expect(ACHIEVEMENTS.some((a) => a.id === 'ach_ch20')).toBe(true); expect(UNIT_COLORS.some((c) => c.achievement === 'ach_ch20')).toBe(true); });
  it('결말은 「돌려주는 날」을 깨야 열리고, 끊긴 문장을 잇는다', () => {
    expect(PHASE4_ENDING_MISSION).toBe('dayReturn'); expect(phase4EndingUnlocked({})).toBe(false); expect(phase4EndingUnlocked({ dayReturn: { clears: 1 } })).toBe(true);
    expect(PHASE4_WORLD_EPILOGUE.at(-1)!.text).toContain('우리는 떠나지 않았다. 우리는 문이었다');
    expect(JSON.stringify(byId('dayReturn'))).toContain('다녀왔느냐');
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
