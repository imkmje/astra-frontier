/* 15~16장 · 놓지 않는 손 / 선주의 방 + 페이즈 3 결말 */
import { describe, expect, it } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { killUnit } from '../src/engine/combat';
import { bossRushInfo } from '../src/engine/goals';
import { commanders, missions, unitById, validateRegistry } from '../src/data/registry';
import { CHAPTERS, chapterOf, phaseOf } from '../src/data/chapters';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { UNIT_COLORS } from '../src/data/cosmetics';
import { CODEX } from '../src/data/lore/codex';
import { CHAPTER_END, CHAPTER_START, COMMANDER_LINES } from '../src/data/lore/commanderLines';
import {
  PHASE3_COMMANDER_EPILOGUE, PHASE3_DEFAULT_EPILOGUE, PHASE3_ENDING_MISSION, PHASE3_LAST_LINE, PHASE3_WORLD_EPILOGUE, phase3EndingUnlocked,
} from '../src/data/lore/ending';
import type { MissionDef, ObjectiveDef } from '../src/engine/types';
import { runBot } from './bot';

const byId = (id: string) => missions.find((m) => m.id === id)!;
const CH15 = ['kshirHunger', 'rootGrove', 'holdingHand'];
const CH16 = ['deepestDoor', 'firstRoom', 'rootHeart'];
const ALL = [...CH15, ...CH16];

function battle(id: string, cmd = 'ironclad', seed = 1) {
  const mission = byId(id);
  const deputy = commanders.find((c) => c.id !== cmd)!.id;
  return createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: deputy }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: mission.recommendedLevel, difficulty: 'normal', seed,
  });
}

describe('15~16장 작전 구성', () => {
  const ch15 = missions.filter((m) => chapterOf(m) === 15).sort((a, b) => a.order - b.order);
  const ch16 = missions.filter((m) => chapterOf(m) === 16).sort((a, b) => a.order - b.order);

  it('자료 점검에 오류가 없다', () => {
    expect(validateRegistry().filter((i) => i.level === 'error')).toEqual([]);
  });

  it('장 이름이 있고 페이즈 3 에 속한다', () => {
    expect(CHAPTERS[15].name).toContain('놓지 않는 손');
    expect(CHAPTERS[16].name).toContain('선주의 방');
    expect(phaseOf(15)?.id).toBe(3);
    expect(phaseOf(16)?.id).toBe(3);
  });

  it('작전 셋씩, 정한 순서대로', () => {
    expect(ch15.map((m) => [m.id, m.order])).toEqual([['kshirHunger', 48], ['rootGrove', 49], ['holdingHand', 50]]);
    expect(ch16.map((m) => [m.id, m.order])).toEqual([['deepestDoor', 51], ['firstRoom', 52], ['rootHeart', 53]]);
  });

  it('추천 레벨 19~20, 보너스 목표 셋, 보상은 12장보다 많고 점점 늘어난다', () => {
    const ch12Max = Math.max(...missions.filter((m) => chapterOf(m) === 12).map((m) => m.rewards.frontierData ?? 0));
    let prev = ch12Max;
    for (const m of [...ch15, ...ch16]) {
      expect(m.recommendedLevel, m.id).toBeGreaterThanOrEqual(chapterOf(m) === 16 ? 20 : 19);
      expect(m.recommendedLevel, m.id).toBeLessThanOrEqual(20);
      expect(m.bonusObjectives?.length, m.id).toBe(3);
      expect(m.rewards.frontierData ?? 0, m.id).toBeGreaterThan(prev);
      prev = m.rewards.frontierData ?? 0;
    }
  });

  it('처치 보너스는 전장에 나오는 적의 65% 이하', () => {
    for (const id of ALL) {
      const m = byId(id);
      const garrison = m.map.points.reduce((a, p) => a + (p.garrison ?? []).reduce((b, g) => b + g.count, 0), 0);
      const waves = m.waves.reduce((a, w) => a + w.groups.reduce((b, g) => b + g.count, 0), 0);
      const k = m.bonusObjectives!.find((b) => b.type === 'kills');
      expect(k, id).toBeTruthy();
      if (k && k.type === 'kills') expect(k.count, id).toBeLessThanOrEqual((garrison + waves) * 0.65);
    }
  });

  it('작전마다 정한 목표 형태', () => {
    const types = (m: MissionDef) => m.objectives.map((o) => o.type);
    expect(types(byId('kshirHunger'))).toEqual(expect.arrayContaining(['intercept', 'escape']));
    expect(types(byId('rootGrove'))).toEqual(expect.arrayContaining(['destroy', 'bossRush']));
    expect(types(byId('holdingHand'))).toContain('bossRush');
    expect(byId('holdingHand').failConditions!.filter((f) => f.type === 'protect').length).toBeGreaterThanOrEqual(4);
    expect(types(byId('deepestDoor')).filter((t) => t === 'capture').length).toBe(3);
    expect(byId('deepestDoor').collapses!.length).toBeGreaterThanOrEqual(4);
    expect(types(byId('firstRoom'))).toContain('destroy');
    expect(types(byId('rootHeart'))).toContain('bossRush');
    // 땅 밑 규칙: 굴·붕괴가 작전마다 쓰인다
    for (const id of ALL) {
      const m = byId(id);
      expect((m.tunnels?.length ?? 0) + (m.collapses?.length ?? 0), id).toBeGreaterThan(0);
    }
  });

  it('보스 연전 단계: 붙잡은 손은 뿌리 짐승 셋, 뿌리 심장은 핵 → 거수 → 심장', () => {
    const stages = (id: string) => {
      const o = byId(id).objectives.find((x) => x.type === 'bossRush');
      return o && o.type === 'bossRush' ? o.stages.map((st) => st.unitId) : [];
    };
    expect(stages('holdingHand')).toEqual(['cd15_maw', 'cd15_bog', 'cd15_digger']);
    expect(stages('rootHeart')).toEqual(['cd15_core', 'cd15_colossus', 'cd_rootHeart']);
    expect(stages('rootGrove')).toEqual(['cd_tangle']);
    for (const id of [...stages('holdingHand'), ...stages('rootHeart')]) {
      const d = unitById.get(id)!;
      expect(d, id).toBeTruthy();
      expect(d.tags, id).toContain('boss');
      expect(d.tags, id).toContain('corrupted');
    }
  });
});

describe('작전이 열리고 굴러간다', () => {
  for (const id of ALL) {
    it(`${id}: 30초 동안 오류 없이 돌아간다`, () => {
      const { state: s, ctx } = battle(id);
      for (let i = 0; i < 30 * 30 && s.outcome === 'running'; i++) step(s, ctx);
      expect(s.outcome).toBe('running');
      expect(s.units.some((u) => u.side === 'player' && u.hp > 0)).toBe(true);
    });
  }

  it('우리 편 지점(ally): 처음부터 우리 것이고, 부서지면 패배', () => {
    const { state: s, ctx } = battle('firstRoom');
    expect(s.points.desk.owner).toBe('player');
    expect(s.points.desk.hp).toBeGreaterThan(0);
    s.points.desk.hp = 0;
    step(s, ctx);
    expect(s.outcome).toBe('defeat');
  });

  it('우르샤의 촉수 셋은 모두 우리 편 지점이다', () => {
    const { state: s } = battle('holdingHand');
    for (const id of ['armN', 'armC', 'armS']) expect(s.points[id].owner, id).toBe('player');
  });

  it('뿌리 심장: 보스 셋을 차례로 쓰러뜨리면 승리', () => {
    const { state: s, ctx } = battle('rootHeart');
    const idx = ctx.mission.objectives.findIndex((o) => o.type === 'bossRush');
    const ob = ctx.mission.objectives[idx] as Extract<ObjectiveDef, { type: 'bossRush' }>;
    s.objectiveIndex = idx;
    s.objectiveStartedAt = s.time;
    const seen: string[] = [];
    for (let i = 0; i < 30 * 400 && s.outcome === 'running'; i++) {
      s.points.playerBase.hp = ctx.pointDefs.get('playerBase')!.hp!; // 기지는 버틴다고 치고 단계만 본다
      const b = bossRushInfo(s, ob).boss;
      if (b) { seen.push(b.defId); killUnit(s, ctx, b); }
      step(s, ctx);
    }
    expect(seen).toEqual(['cd15_core', 'cd15_colossus', 'cd_rootHeart']);
    expect(s.outcome).toBe('victory');
  });
});

describe('기록·대사·업적', () => {
  it('작전마다 기록 보관소 항목(p3b_)이 열린다', () => {
    for (const id of ALL) expect(CODEX.some((e) => e.unlock === id && e.id.startsWith('p3b_')), id).toBe(true);
  });

  it('장 처음·끝 대사가 이어진다', () => {
    expect(CHAPTER_START.kshirHunger).toBe('ch15_start');
    expect(CHAPTER_START.deepestDoor).toBe('ch16_start');
    expect(CHAPTER_END.holdingHand).toBe('ch15_end');
    expect(CHAPTER_END.rootHeart).toBe('ch16_end');
    const cids = new Set(commanders.map((c) => c.id));
    for (const id of ['odra', 'kshir', 'ursha', 'morgan', 'selin', 'logan']) {
      expect(cids.has(id), id).toBe(true);
      for (const k of ['ch15_start', 'ch15_end', 'ch16_start', 'ch16_end'] as const) expect(COMMANDER_LINES[id]?.[k], `${id}.${k}`).toBeTruthy();
    }
    // 앞 장 대사는 합치면서 지워지지 않는다
    expect(COMMANDER_LINES.logan.ch12_end).toBeTruthy();
  });

  it('15·16장 업적과 보상 색', () => {
    for (const a of ['ach_ch15', 'ach_ch16']) {
      expect(ACHIEVEMENTS.some((x) => x.id === a), a).toBe(true);
      expect(UNIT_COLORS.some((c) => c.achievement === a), a).toBe(true);
    }
    expect(new Set(UNIT_COLORS.map((c) => c.id)).size).toBe(UNIT_COLORS.length);
  });

  it('선주의 기록: 문지기와 「남아야 했다」는 밝히고, 마지막 줄은 끊긴다', () => {
    const rec = CODEX.find((e) => e.id === 'p3b_record')!.body;
    expect(rec).toContain('누군가는 아래에 남아야 했다');
    expect(rec).toContain('「우리는 떠나지 않았다. 우리는 ―」');
    expect(CODEX.find((e) => e.id === 'p3b_gatekeepers')!.body).toMatch(/우르샤/);
  });
});

describe('페이즈 3 결말', () => {
  it('「뿌리 심장」을 깨야 열리고, 세상 카드와 마지막 줄이 있다', () => {
    expect(PHASE3_ENDING_MISSION).toBe('rootHeart');
    expect(phase3EndingUnlocked({})).toBe(false);
    expect(phase3EndingUnlocked({ rootHeart: { clears: 1 } })).toBe(true);
    expect(PHASE3_WORLD_EPILOGUE.length).toBeGreaterThanOrEqual(5);
    const all = PHASE3_WORLD_EPILOGUE.map((c) => c.text).join(' ');
    expect(all).toMatch(/우르샤/);
    expect(all).toMatch(/버팀대/);
    expect(all).toMatch(/등/);
    expect(all).toContain('…백 날째.');
    expect(PHASE3_LAST_LINE).toEqual({ who: '하나', text: '끝까지 읽지 못했어요. 그래도 괜찮아요. 이어 쓸 사람이 생겼으니까.' });
    const cids = new Set(commanders.map((c) => c.id));
    for (const k of Object.keys(PHASE3_COMMANDER_EPILOGUE)) expect(cids.has(k), k).toBe(true);
  });

  it('천인은 가볍게만 (5.14): 관측자가 한 번 말하고, 흰 빛은 마지막에 물러간다. 선주 기록·결말 문장에는 나오지 않는다', () => {
    const lines = ALL.flatMap((id) => {
      const m = byId(id);
      return [...(m.dialogue?.intro ?? []), ...(m.dialogue?.outro ?? []), ...(m.radioScript ?? [])];
    });
    const celestial = lines.filter((l) => /천인|흰 빛/.test(l.text) || l.who.includes('천인'));
    expect(celestial.length).toBeGreaterThanOrEqual(2);
    expect(celestial.length).toBeLessThanOrEqual(4);
    expect(lines.filter((l) => l.who === '천인 관측자').length).toBe(1);
    expect(byId('rootHeart').dialogue!.outro!.some((l) => l.text.includes('흰 빛'))).toBe(true);
    for (const l of celestial) expect(l.text).not.toMatch(/선주/);
    const texts = [
      JSON.stringify(PHASE3_WORLD_EPILOGUE), JSON.stringify(PHASE3_COMMANDER_EPILOGUE), PHASE3_DEFAULT_EPILOGUE, PHASE3_LAST_LINE.text,
      ...ALL.map((id) => byId(id).briefing),
      ...CODEX.filter((e) => e.id.startsWith('p3b_')).map((e) => e.body + e.title),
    ];
    for (const t of texts) expect(t).not.toContain('천인');
  });

  it('모든 사령관이 13~16장 처음·끝 대사를 다 가진다 (5.14)', () => {
    const keys = [13, 14, 15, 16].flatMap((n) => [`ch${n}_start`, `ch${n}_end`] as const);
    for (const c of commanders) for (const k of keys) {
      const t = (COMMANDER_LINES[c.id] as Record<string, string> | undefined)?.[k];
      expect(t && t.length > 0, `${c.id}.${k}`).toBe(true);
    }
    // 같은 장 같은 자리에서 두 사령관이 똑같은 말을 하지 않는다
    for (const k of keys) {
      const all = commanders.map((c) => COMMANDER_LINES[c.id]?.[k]).filter(Boolean);
      expect(new Set(all).size, k).toBe(all.length);
    }
  });
});

describe('봇이 보통 난이도·권장 레벨로 끝까지 깬다', () => {
  // 사령관·시드는 시험 때마다 같은 결과가 나오도록 고정. 조정 기록: 작전마다 사령관 10명 × 시드 1판에서 60~70% 승리
  // (5.12 재조정: 사령관 10명 × 시드 3판에서 작전마다 77~97% 승리)
  const runs: Array<[string, string, number]> = [
    ['kshirHunger', 'ironclad', 1],
    ['rootGrove', 'ironclad', 1],
    ['holdingHand', 'ironclad', 1],
    ['deepestDoor', 'ironclad', 1],
    ['firstRoom', 'ironclad', 1],
    ['rootHeart', 'ironclad', 1],
  ];
  for (const [id, cmd, seed] of runs) {
    it(`${id} (${cmd})`, { timeout: 600_000 }, () => {
      const { state: s, ctx } = battle(id, cmd, seed);
      s.auto.produceSet = [...s.buildable];
      s.auto.skillSet = s.skills.map((k) => k.skillId);
      runBot(s, ctx, 1500);
      expect(s.outcome, `${id}: ${s.endReason ?? ''} t=${Math.round(s.time)}`).toBe('victory');
      // 5.156: 시드 8판에서 293~344초로 흔들려(평균 305~311초) 300초 기준은 운에 걸린다. 너무 짧아졌는지만 본다
      expect(s.time).toBeGreaterThan(280);
      expect(s.time).toBeLessThan(1000);
    });
  }
});
