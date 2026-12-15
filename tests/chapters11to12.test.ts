/* 11~12장 · 좌표 7 / 문을 여는 자 + 페이즈 2 결말 */
import { describe, expect, it } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit, FRONT_GUARD_ARC } from '../src/engine/combat';
import { updateHungerSeep } from '../src/engine/phase2Rules';
import { commanders, missions, unitById } from '../src/data/registry';
import { CHAPTERS, chapterOf, phaseOf } from '../src/data/chapters';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { UNIT_COLORS } from '../src/data/cosmetics';
import { CODEX } from '../src/data/lore/codex';
import { CHAPTER_END, CHAPTER_START, COMMANDER_LINES } from '../src/data/lore/commanderLines';
import {
  PHASE2_COMMANDER_EPILOGUE, PHASE2_ENDING_MISSION, PHASE2_LAST_LINE, PHASE2_WORLD_EPILOGUE, phase2EndingUnlocked,
} from '../src/data/lore/ending';
import type { MissionDef } from '../src/engine/types';
import { runBot } from './bot';

const byId = (id: string) => missions.find((m) => m.id === id)!;

function battle(id: string, cmd = 'ironclad', seed = 1) {
  const mission = byId(id);
  const deputy = commanders.find((c) => c.id !== cmd)!.id;
  return createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: deputy }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: mission.recommendedLevel, difficulty: 'normal', seed,
  });
}

describe('11~12장 작전 구성', () => {
  const ch11 = missions.filter((m) => chapterOf(m) === 11).sort((a, b) => a.order - b.order);
  const ch12 = missions.filter((m) => chapterOf(m) === 12).sort((a, b) => a.order - b.order);

  it('장 이름이 있고 페이즈 2 에 속한다', () => {
    expect(CHAPTERS[11].name).toContain('좌표 7');
    expect(CHAPTERS[12].name).toContain('문을 여는 자');
    expect(phaseOf(11)?.id).toBe(2);
    expect(phaseOf(12)?.id).toBe(2);
  });

  it('작전 셋씩, 정한 순서대로', () => {
    expect(ch11.map((m) => [m.id, m.order])).toEqual([['seventhAnchor', 36], ['homeGuard', 37], ['theRift', 38]]);
    expect(ch12.map((m) => [m.id, m.order])).toEqual([['lastEvac', 39], ['flagshipFall', 40], ['theFork', 41]]);
  });

  it('추천 레벨 15~17, 보너스 목표 셋, 보상은 8장보다 많고 점점 늘어난다', () => {
    const ch8 = missions.filter((m) => chapterOf(m) === 8);
    const ch8Max = Math.max(...ch8.map((m) => m.rewards.commanderExp));
    let prev = ch8Max;
    for (const m of [...ch11, ...ch12]) {
      expect(m.recommendedLevel, m.id).toBeGreaterThanOrEqual(15);
      expect(m.recommendedLevel, m.id).toBeLessThanOrEqual(17);
      expect(m.bonusObjectives?.length, m.id).toBe(3);
      expect(m.rewards.commanderExp, m.id).toBeGreaterThan(prev);
      prev = m.rewards.commanderExp;
    }
  });

  it('작전마다 정한 목표 형태', () => {
    const types = (m: MissionDef) => m.objectives.map((o) => o.type);
    expect(types(byId('seventhAnchor')).filter((t) => t === 'capture').length).toBeGreaterThanOrEqual(3);
    expect(byId('seventhAnchor').hungerSeep).toBeTruthy();
    expect(types(byId('homeGuard'))).toContain('bossRush');
    expect(types(byId('theRift'))).toEqual(expect.arrayContaining(['destroy', 'holdOut']));
    expect(byId('theRift').reinforcements?.length).toBeGreaterThanOrEqual(1);
    expect(types(byId('lastEvac'))).toEqual(expect.arrayContaining(['escort', 'escape']));
    expect(byId('lastEvac').convoy?.leaveOnArrive).toBe(true);
    expect(types(byId('flagshipFall'))).toEqual(expect.arrayContaining(['destroy', 'capture']));
    expect(types(byId('theFork'))).toContain('bossRush');
  });

  it('친위대 셋, 최종전 셋이 보스 연전 단계로 차례로 나온다', () => {
    const stages = (id: string) => {
      const o = byId(id).objectives.find((x) => x.type === 'bossRush');
      return o && o.type === 'bossRush' ? o.stages.map((st) => st.unitId) : [];
    };
    expect(stages('homeGuard')).toEqual(['ug_bulwark', 'ug_hawkeye', 'ug_hammer']);
    expect(stages('theFork')).toEqual(['un_flagship', 'un_gateEngine', 'un_governor']);
    for (const id of [...stages('homeGuard'), ...stages('theFork')]) {
      const d = unitById.get(id)!;
      expect(d.tags, id).toContain('boss');
      expect(d.phases?.length, id).toBeGreaterThanOrEqual(1);
    }
    expect(unitById.get('ug_bulwark')!.stats.frontGuard).toBeGreaterThan(0);
    expect(unitById.get('ug_hammer')!.projectile?.cleave?.slam).toBe(true);
  });
});

describe('11장 새 규칙', () => {
  it('앞쪽 방패(frontGuard): 겨눈 쪽에서 맞으면 덜 아프고, 옆·뒤에서는 그대로', () => {
    const { state: s, ctx } = battle('homeGuard');
    s.units = [];
    const shield = spawnUnit(s, 'ug_bulwark', 'enemy', 'enemyAI', { x: 1000, y: 1000 })!;
    const front = spawnUnit(s, 'ug_guard', 'player', 'player', { x: 1200, y: 1000 })!;
    const back = spawnUnit(s, 'ug_guard', 'player', 'player', { x: 800, y: 1000 })!;
    shield.turretAngle = 0; // 오른쪽(front 쪽)을 겨눈다
    const hit = (from: number) => {
      shield.shield = 0; shield.hp = shield.stats.maxHp;
      damageUnit(s, ctx, shield, 400, from, 1);
      return shield.stats.maxHp - shield.hp;
    };
    const fromFront = hit(front.uid);
    const fromBack = hit(back.uid);
    expect(fromFront).toBeLessThan(fromBack * 0.8);
    expect(FRONT_GUARD_ARC).toBeGreaterThan(0);
  });

  it('새어 나오는 굶주림: 우리 편과 연합 편을 번갈아 노리고, 예고 원 두 개(양쪽 피해)를 띄운다', () => {
    const { state: s, ctx } = battle('theRift');
    s.units = []; s.effects = [];
    const c = ctx.pointDefs.get('anchor')!.pos;
    for (let i = 0; i < 4; i++) spawnUnit(s, 'ug_guard', 'player', 'player', { x: c.x + i * 10, y: c.y });
    for (let i = 0; i < 4; i++) spawnUnit(s, 'ug_guard', 'enemy', 'enemyAI', { x: c.x + i * 10, y: c.y + 400 });
    s.seepNext = s.time; s.seepFoe = 'player';
    updateHungerSeep(s, ctx);
    const first = s.effects.filter((e) => e.effect.kind === 'damageArea');
    expect(first.map((e) => e.side).sort()).toEqual(['enemy', 'player']);
    expect(Math.abs(first[0].pos.y - c.y)).toBeLessThan(50); // 먼저 우리 편 무리
    s.effects = []; s.seepNext = s.time;
    updateHungerSeep(s, ctx);
    expect(Math.abs(s.effects[0].pos.y - (c.y + 400))).toBeLessThan(50); // 다음은 연합 무리
  });

  it('오텔의 지원군: 정한 때 우리 지휘를 받는 연합 병력이 나타난다', () => {
    const { state: s, ctx } = battle('theRift');
    const r = ctx.mission.reinforcements![0];
    const at = r.trigger.type === 'time' ? r.trigger.at : 0;
    const before = s.units.filter((u) => u.controller === 'player' && u.defId.startsWith('un_')).length;
    while (s.time < at + 1 && s.outcome === 'running') step(s, ctx);
    const after = s.units.filter((u) => u.controller === 'player' && u.side === 'player' && u.defId.startsWith('un_')).length;
    const want = r.groups.reduce((n, g) => n + g.count, 0);
    expect(after - before).toBeGreaterThanOrEqual(want - 1);
  });
});

describe('12장 새 규칙', () => {
  it('피난 차량은 정원에 닿으면 떠나고(leaveOnArrive), 그 뒤로는 부서질 일이 없다', () => {
    const { state: s, ctx } = battle('lastEvac');
    step(s, ctx);
    const cv = s.units.find((u) => u.uid === s.convoy!.uid)!;
    const path = ctx.mission.map.paths!.find((p) => p.id === ctx.mission.convoy!.pathId)!;
    const end = ctx.pointDefs.get(path.points[path.points.length - 1])!.pos;
    // 적은 치우고 호위 하나를 곁에 둔다 (호위가 있어야 차량이 움직인다)
    s.units = s.units.filter((u) => u.side !== 'enemy');
    s.convoy!.index = path.points.length - 1;
    cv.pos = { x: end.x - 4, y: end.y };
    spawnUnit(s, 'ug_guard', 'player', 'player', { x: end.x - 60, y: end.y });
    for (let i = 0; i < 30; i++) step(s, ctx);
    expect(s.convoy!.arrived).toBe(true);
    expect(s.convoy!.gone).toBe(true);
    expect(s.units.some((u) => u.uid === cv.uid && u.hp > 0)).toBe(false);
    for (let i = 0; i < 60; i++) step(s, ctx);
    expect(s.outcome === 'defeat' && /차량|호송/.test(s.endReason ?? '')).toBe(false);
  });
});

describe('기록·대사·업적', () => {
  const ids = ['seventhAnchor', 'homeGuard', 'theRift', 'lastEvac', 'flagshipFall', 'theFork'];
  it('작전마다 기록 보관소 항목이 열린다', () => {
    for (const id of ids) expect(CODEX.some((e) => e.unlock === id), id).toBe(true);
  });
  it('장 처음·끝 대사가 이어진다', () => {
    expect(CHAPTER_START.seventhAnchor).toBe('ch11_start');
    expect(CHAPTER_START.lastEvac).toBe('ch12_start');
    expect(CHAPTER_END.theRift).toBe('ch11_end');
    expect(CHAPTER_END.theFork).toBe('ch12_end');
    const cids = new Set(commanders.map((c) => c.id));
    const who = Object.entries(COMMANDER_LINES).filter(([, v]) => v.ch12_end);
    expect(who.length).toBeGreaterThanOrEqual(8);
    for (const [id, v] of who) {
      expect(cids.has(id), id).toBe(true);
      // 8장 대사도 그대로 남아 있다 (합치면서 지워지지 않는다)
      expect(v.ch8_start, id).toBeTruthy();
      for (const k of ['ch11_start', 'ch11_end', 'ch12_start'] as const) expect(v[k], `${id}.${k}`).toBeTruthy();
    }
  });
  it('11·12장 업적과 보상 색', () => {
    for (const a of ['ach_ch11', 'ach_ch12']) {
      expect(ACHIEVEMENTS.some((x) => x.id === a), a).toBe(true);
      expect(UNIT_COLORS.some((c) => c.achievement === a), a).toBe(true);
    }
  });
});

describe('페이즈 2 결말', () => {
  it('「갈림길」을 깨야 열리고, 세상 카드와 마지막 줄이 있다', () => {
    expect(PHASE2_ENDING_MISSION).toBe('theFork');
    expect(phase2EndingUnlocked({})).toBe(false);
    expect(phase2EndingUnlocked({ theFork: { clears: 1 } })).toBe(true);
    expect(PHASE2_WORLD_EPILOGUE.length).toBeGreaterThanOrEqual(5);
    const all = PHASE2_WORLD_EPILOGUE.map((c) => c.text).join(' ');
    expect(all).toContain('본국은 굶고 있었네. 나는 빵을 가지러 왔을 뿐이야.');
    expect(all).toMatch(/오텔/);
    expect(all).toMatch(/닻/);
    expect(PHASE2_LAST_LINE).toEqual({ who: '하나', text: '본국에 보낼 편지를 써야겠어요. 빵 대신, 씨앗을 보내 달라고.' });
    const cids = new Set(commanders.map((c) => c.id));
    for (const k of Object.keys(PHASE2_COMMANDER_EPILOGUE)) expect(cids.has(k), k).toBe(true);
  });
});

describe('봇이 보통 난이도·권장 레벨로 끝까지 깬다', () => {
  // 사령관·시드는 시험 때마다 같은 결과가 나오도록 고정. 조정 기록: 작전마다 사령관 10명 × 시드 2판에서 55~90% 승리
  const runs: Array<[string, string, number]> = [
    ['seventhAnchor', 'ironclad', 1],
    ['homeGuard', 'ironclad', 1],
    ['theRift', 'ironclad', 1],
    ['lastEvac', 'ironclad', 1],
    ['flagshipFall', 'ironclad', 1],
    ['theFork', 'ironclad', 1],
  ];
  for (const [id, cmd, seed] of runs) {
    it(`${id} (${cmd})`, { timeout: 600_000 }, () => {
      const { state: s, ctx } = battle(id, cmd, seed);
      s.auto.produceSet = [...s.buildable];
      s.auto.skillSet = s.skills.map((k) => k.skillId);
      runBot(s, ctx, 1500);
      expect(s.outcome, `${id}: ${s.endReason ?? ''} t=${Math.round(s.time)}`).toBe('victory');
      // 8~15분 안팎 (봇은 사람보다 느슨하게 움직인다)
      expect(s.time).toBeGreaterThan(300);
      expect(s.time).toBeLessThan(1000);
    });
  }
});
