/**
 * 자동 점검: `npm test`
 * 버전을 올릴 때마다 돌려서, 새로 고친 것이 예전 기능을 망가뜨리지 않았는지 확인한다.
 */
import { SIDE_CHAPTER } from '../src/data/chapters';
import { describe, expect, it } from 'vitest';
import { commanders, missions, researchNodes, progression, validateRegistry } from '../src/data/registry';
import { validateChangelog } from '../src/data/changelogCheck';
import { createDefaultSave, purchaseResearch, sanitizeSave } from '../src/store/saveManager';
import { step } from '../src/engine/simulation';
import { digest, findBroken, runBot, startBot } from './bot';

const deputyFor = (id: string) => commanders.find((c) => c.id !== id)!.id;

describe('데이터', () => {
  it('레지스트리 검증 오류 없음', () => {
    const errors = [...validateRegistry(), ...validateChangelog()].filter((i) => i.level === 'error');
    expect(errors).toEqual([]);
  });
});

describe('전투 시뮬레이션 (봇)', () => {
  for (const c of commanders) {
    for (const m of missions) {
      it(`${c.name} × ${m.name}: 4분 동안 오류·NaN 없음`, { timeout: 20_000 }, () => {
        const { s, ctx } = startBot({ missionId: m.id, main: c.id, deputy: deputyFor(c.id), level: 10 });
        runBot(s, ctx, 240);
        expect(findBroken(s)).toBeNull();
        expect(s.time).toBeGreaterThan(10);
      });
    }
  }

  it('같은 조건이면 결과가 똑같다 (결정론)', () => {
    const run = () => { const { s, ctx } = startBot({ missionId: missions[0].id, main: commanders[0].id, deputy: deputyFor(commanders[0].id), seed: 7 }); runBot(s, ctx, 120); return digest(s); };
    expect(run()).toBe(run());
  });

  it('이어 하기: 저장(JSON)했다 되살린 전투가 원래 전투와 똑같이 흘러간다', () => {
    const m = missions.find((x) => x.mode === 'endless') ?? missions[0];
    const c = commanders[1] ?? commanders[0];
    const { s, ctx } = startBot({ missionId: m.id, main: c.id, deputy: deputyFor(c.id), level: 10 });
    runBot(s, ctx, 90);
    const copy = JSON.parse(JSON.stringify(s));
    for (let i = 0; i < 30 * 60; i++) { step(s, ctx); step(copy, ctx); }
    expect(digest(copy)).toBe(digest(s));
  });
});

describe('성장', () => {
  it('레벨 보상 수치가 전투에 들어간다', () => {
    const c = commanders.find((x) => x.levels.some((l) => l.perks.some((p) => p.type === 'modifier' && p.modifier.stat === 'startAlloy')))!;
    const lvl = c.levels.find((l) => l.perks.some((p) => p.type === 'modifier' && p.modifier.stat === 'startAlloy'))!.level;
    const m = missions[0];
    const lo = startBot({ missionId: m.id, main: c.id, deputy: deputyFor(c.id), level: lvl - 1 });
    const hi = startBot({ missionId: m.id, main: c.id, deputy: deputyFor(c.id), level: lvl });
    expect(hi.s.resources.alloy).toBeGreaterThan(lo.s.resources.alloy);
  });

  it('연구가 전투에 들어가고, 구매는 데이터를 차감한다', () => {
    const save = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: commanders[0].id, deputyId: commanders[1].id });
    save.account.frontierData = 1000;
    const node = researchNodes.find((n) => n.id === 'rs_startAlloy')!;
    const r = purchaseResearch(save, node);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.save.account.frontierData).toBe(1000 - node.costPerRank[0]);
    const m = missions[0];
    const a = startBot({ missionId: m.id, main: commanders[0].id, deputy: commanders[1].id });
    const b = startBot({ missionId: m.id, main: commanders[0].id, deputy: commanders[1].id, research: r.save.account.research });
    expect(b.s.resources.alloy - a.s.resources.alloy).toBe(25);
  });

  it('세이브 정리(sanitize)를 거쳐도 내용이 유지된다', () => {
    const save = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: commanders[0].id, deputyId: commanders[1].id });
    save.account.frontierData = 123;
    const back = sanitizeSave(JSON.parse(JSON.stringify(save)), progression.maxCommanderLevel);
    expect(back.account.frontierData).toBe(123);
    expect(back.loadout).toEqual(save.loadout);
  });
});

describe('경제', () => {
  it('끝없는 전선 8분: 기지 보급이 수입의 중심이고, 전투 수입(잔해+격퇴)도 의미 있게 들어온다', () => {
    const m = missions.find((x) => x.mode === 'endless');
    if (!m) return;
    const { s, ctx } = startBot({ missionId: m.id, main: commanders[0].id, deputy: deputyFor(commanders[0].id), level: 5 });
    runBot(s, ctx, 480);
    const e = s.earned;
    const fight = e.salvage + e.waves;
    expect(e.base).toBeGreaterThan(1500);
    expect(fight).toBeGreaterThan(e.base * 0.15);
    expect(fight).toBeLessThan(e.base * 1.2);
  }, 30000); // 다른 작업과 겹치면 5초를 넘을 수 있다
});

describe('AI 아군 (0.10)', () => {
  for (const m of missions) {
    it(`${m.name}: 아군이 병력을 뽑아 싸우고 오류가 없다`, () => {
      const [a, b] = commanders;
      const r = startBotWithAlly(m.id, a.id, b.id, commanders[2]?.id ?? b.id);
      // (4.21.1) 강화된 작전에서는 아군이 잠깐 전멸했다가 다시 뽑을 수 있으므로, 도중에 한 번이라도 병력이 있었는지 본다
      let seen = false;
      for (let t = 0; t < 8; t++) { runBot(r.s, r.ctx, 30); seen ||= r.s.units.some((u) => u.controller === 'allyAI'); }
      expect(findBroken(r.s)).toBeNull();
      expect(r.s.ally).not.toBeNull();
      expect(seen).toBe(true);
    }, 30000); // 혼자 돌면 3~4초지만 다른 작업과 겹치면 5초를 넘을 수 있다
  }
  it('아군은 주력과 같은 사령관이면 생기지 않는다', () => {
    const r = startBotWithAlly(missions[0].id, commanders[0].id, commanders[1].id, commanders[0].id);
    expect(r.s.ally).toBeNull();
  });
});

import { createBattle } from '../src/engine/simulation';
function startBotWithAlly(missionId: string, main: string, deputy: string, ally: string) {
  const mission = missions.find((m) => m.id === missionId)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: main, deputyId: deputy, allyId: ally }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: Math.max(5, mission.recommendedLevel), allyLevel: Math.max(5, mission.recommendedLevel),
  });
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  return { s, ctx };
}

import { DEFENSE_LIMIT, placeDefense } from '../src/engine/defenses';
import { dailyOperation } from '../src/data/daily';
import { spawnUnit } from '../src/engine/spawn';

describe('0.12: 방어 시설·무전·통계·오늘의 작전', () => {
  const setup = () => {
    const r = startBot({ missionId: missions[0].id, main: commanders[0].id, deputy: deputyFor(commanders[0].id), level: 5 });
    r.s.auto.produceSet = []; r.s.auto.skillSet = [];
    r.s.resources.alloy = 5000; r.s.resources.ether = 500;
    const base = r.ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
    return { ...r, base };
  };

  it('기지 근처에만 지을 수 있고, 지어지면 움직이지 않으며 다가온 적을 쏜다', () => {
    const { s, ctx, base } = setup();
    const spot = { x: base.pos.x + base.radius + 120, y: base.pos.y };
    expect(placeDefense(s, ctx, 'df_turret', { x: ctx.mission.map.width - 30, y: ctx.mission.map.height / 2 })).toEqual({ ok: false, reason: 'range' });
    expect(placeDefense(s, ctx, 'df_turret', spot).ok).toBe(true);
    expect(placeDefense(s, ctx, 'df_turret', { x: spot.x + 10, y: spot.y }).ok).toBe(false); // 너무 붙음
    for (let i = 0; i < 30 * 7; i++) step(s, ctx);
    const t = s.units.find((u) => u.controller === 'defense');
    expect(t).toBeDefined();
    expect(s.radio.some((r) => r.who === '공병')).toBe(true);
    const foe = spawnUnit(s, 'en_lancer', 'enemy', 'enemyAI', { x: spot.x + 200, y: spot.y }, { type: 'idle' })!;
    const hp0 = foe.hp;
    for (let i = 0; i < 30 * 3; i++) step(s, ctx);
    expect(t!.pos).toEqual(spot);
    expect(foe.hp).toBeLessThan(hp0);
  });

  it(`동시에 ${DEFENSE_LIMIT}개까지`, () => {
    const { s, ctx, base } = setup();
    let ok = 0;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      if (placeDefense(s, ctx, 'df_turret', { x: base.pos.x + Math.cos(a) * (base.radius + 150), y: base.pos.y + Math.sin(a) * (base.radius + 150) }).ok) ok++;
    }
    expect(ok).toBeLessThanOrEqual(DEFENSE_LIMIT);
  });

  it('공세가 오면 무전이 남고, 10초마다 통계가 기록된다', () => {
    const { s, ctx } = startBot({ missionId: missions[0].id, main: commanders[0].id, deputy: deputyFor(commanders[0].id), level: 5 });
    runBot(s, ctx, 180);
    expect(s.radio.some((r) => r.who === '관제')).toBe(true);
    expect(s.timeline.length).toBeGreaterThanOrEqual(17);
    expect(s.timeline.every((p) => Number.isFinite(p.army) && Number.isFinite(p.baseHp))).toBe(true);
  });

  it('오늘의 작전은 날짜가 같으면 같고, 무한 모드는 고르지 않는다', () => {
    const a = dailyOperation('2026-12-08', missions, 10);
    const b = dailyOperation('2026-12-08', missions, 10);
    expect(a?.mission.id).toBe(b?.mission.id);
    expect(a?.twist.id).toBe(b?.twist.id);
    for (let d = 1; d <= 28; d++) expect(dailyOperation(`2027-01-${String(d).padStart(2, '0')}`, missions, 10)?.mission.mode).not.toBe('endless');
  });
});

describe('1.0: 안전망', () => {
  it('숫자가 깨진 유닛은 1초 안에 치워지고 전투는 계속된다', () => {
    const { s, ctx } = startBot({ missionId: missions[0].id, main: commanders[0].id, deputy: deputyFor(commanders[0].id), level: 5 });
    runBot(s, ctx, 20);
    const u = s.units.find((x) => x.side === 'player')!;
    u.pos.x = NaN;
    s.resources.alloy = Infinity;
    for (let i = 0; i < 40; i++) step(s, ctx);
    expect(s.units.includes(u)).toBe(false);
    expect(s.resources.alloy).toBeLessThan(100); // 0 으로 바로잡힌 뒤 수입만큼만
    runBot(s, ctx, 30);
    expect(findBroken(s)).toBeNull();
  });
});

import { startEffect } from '../src/engine/effects';
import { defenseCount } from '../src/engine/defenses';
import { deputyOptions } from '../src/data/registry';

describe('1.1: 공중 유닛·소환 포탑·새 사령관', () => {
  const setup = () => {
    const r = startBot({ missionId: missions[0].id, main: 'morgan', deputy: 'dp_hana', level: 5 });
    r.s.auto.produceSet = []; r.s.auto.skillSet = [];
    return r;
  };

  it('공중 유닛은 지형에 막히지 않는다', () => {
    const { s, ctx } = setup();
    const poly = ctx.mission.map.terrain.blockers[0];
    if (!poly) return;
    const c = { x: poly.reduce((a, p) => a + p.x, 0) / poly.length, y: poly.reduce((a, p) => a + p.y, 0) / poly.length };
    const wasp = spawnUnit(s, 'srp_wasp', 'player', 'player', c, { type: 'idle' })!;
    const tank = spawnUnit(s, 'mrg_sentry', 'player', 'player', c, { type: 'idle' })!;
    for (let i = 0; i < 3; i++) step(s, ctx);
    expect(Math.hypot(wasp.pos.x - c.x, wasp.pos.y - c.y)).toBeLessThan(5);
    expect(Math.hypot(tank.pos.x - c.x, tank.pos.y - c.y)).toBeGreaterThan(5);
  });

  it('투하된 자동 포탑은 방어 시설로 서지만 개수 제한에 들지 않고, 40초 뒤 사라진다', () => {
    const { s, ctx } = setup();
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
    const at = { x: base.pos.x + base.radius + 100, y: base.pos.y };
    startEffect(s, { kind: 'spawnUnits', unitId: 'mrg_autoTurret', count: 2, scatter: 40, delay: 0.5 }, 'player', at, 0, 1);
    for (let i = 0; i < 30 * 2; i++) step(s, ctx);
    const ts = s.units.filter((u) => u.defId === 'mrg_autoTurret');
    expect(ts.length).toBe(2);
    expect(ts.every((u) => u.controller === 'defense')).toBe(true);
    expect(defenseCount(s)).toBe(0);
    for (let i = 0; i < 30 * 41; i++) step(s, ctx);
    expect(s.units.some((u) => u.defId === 'mrg_autoTurret')).toBe(false);
  });

  it('다섯 사령관과 부관 전용 인물이 모두 고를 수 있다', () => {
    expect(commanders.map((c) => c.id)).toEqual(expect.arrayContaining(['seraph', 'morgan']));
    expect(deputyOptions.map((d) => d.id)).toEqual(expect.arrayContaining(['dp_hana', 'dp_rook', 'dp_vex']));
  });

  it('세라프·모르간으로 한 판을 끝까지 돌려도 깨진 값이 없다', () => {
    for (const main of ['seraph', 'morgan']) {
      const { s, ctx } = startBot({ missionId: missions[0].id, main, deputy: 'dp_vex', level: 6 });
      runBot(s, ctx, 240);
      expect(findBroken(s)).toBeNull();
    }
  });
});

describe('1.3: 보스 장치·지형 우회·대본 무전', () => {
  const setup = (missionId: string) => {
    const r = startBot({ missionId, main: 'logan', deputy: 'dp_rook', level: 9 });
    r.s.auto.produceSet = []; r.s.auto.skillSet = [];
    r.s.units = r.s.units.filter((u) => u.side !== 'enemy');
    return r;
  };

  it('여왕 군체는 주기적으로 진드기를 낳고, 체력이 떨어지면 단계가 바뀐다', () => {
    const { s, ctx } = setup('hiveHeart');
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: 2000, y: 800 }, { type: 'idle' })!;
    for (let i = 0; i < 30 * 12; i++) step(s, ctx);
    const kids = s.units.filter((u) => u.parentUid === boss.uid);
    expect(kids.length).toBeGreaterThanOrEqual(4);
    expect(kids.length).toBeLessThanOrEqual(16);
    const armor0 = boss.stats.armor;
    boss.hp = boss.stats.maxHp * 0.5;
    step(s, ctx);
    expect(boss.phase).toBe(1);
    expect(boss.stats.damageTaken ?? 1).toBeLessThan(1);
    expect(s.radio.some((r) => r.text.includes('모태'))).toBe(true);
    boss.hp = boss.stats.maxHp * 0.2;
    const cd = boss.stats.attackCooldown;
    step(s, ctx);
    expect(boss.phase).toBe(2);
    expect(boss.stats.attackCooldown).toBeLessThan(cd);
  });

  it('바위 한가운데로 곧장 가던 유닛도 옆으로 돌아 지나간다', () => {
    const { s, ctx } = setup('hiveHeart');
    // 지휘소(240,800)를 향해 서쪽으로 가면 (900~1080, 680~920) 바위 정중앙에 부딪힌다
    const us = [790, 800, 810].map((y) => spawnUnit(s, 'en_carapace', 'enemy', 'enemyAI', { x: 1300, y }, { type: 'advance', pointId: 'playerBase' })!);
    for (let i = 0; i < 30 * 25; i++) step(s, ctx);
    for (const u of us) expect(u.pos.x).toBeLessThan(880);
  });

  it('미션 대본 무전은 정해진 때 한 번만 나온다', () => {
    const { s, ctx } = setup('crystalFoothold');
    for (let i = 0; i < 30 * 5; i++) step(s, ctx);
    expect(s.radio.filter((r) => r.who === '하나').length).toBe(1);
  });
});

import { passiveAuras } from '../src/engine/auras';

describe('1.4: 사령관 교리', () => {
  const make = (main: string, doctrineId: string | undefined, level: number) => createBattle({
    mission: missions[1], loadout: { mainCommanderId: main, deputyId: 'dp_hana', doctrineId }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  }).state;

  it('레벨이 모자라면 기본 패시브, 되면 교리로 바뀐다', () => {
    const base = commanders.find((c) => c.id === 'valkyrie07')!.passive.modifiers;
    const low = make('valkyrie07', 'vk_docOrbital', 5);
    expect(low.loadout.doctrineId).toBeUndefined();
    for (const m of base) expect(low.modifiers.player.filter((x) => x === m).length).toBe(1);
    const ok = make('valkyrie07', 'vk_docOrbital', 6);
    expect(ok.loadout.doctrineId).toBe('vk_docOrbital');
    for (const m of base) expect(ok.modifiers.player.filter((x) => x === m).length).toBe(0);
  });

  it('다른 사령관의 교리 id 는 무시된다', () => {
    expect(make('logan', 'vk_docOrbital', 10).loadout.doctrineId).toBeUndefined();
  });

  it('교리를 고르면 기본 패시브의 주변 효과(오라)도 빠진다', () => {
    const logan = commanders.find((c) => c.id === 'logan')!;
    if (!logan.passive.auras?.length) return;
    expect(passiveAuras(make('logan', undefined, 10)).length).toBeGreaterThan(0);
    expect(passiveAuras(make('logan', 'lg_docCounter', 10)).length).toBe(0);
  });

  it('세이브를 정리해도 고른 교리가 남고, 경험치를 받아도 지워지지 않는다', () => {
    const save = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: 'logan', deputyId: 'dp_hana' });
    save.commanders.logan = { level: 10, exp: 99999, doctrine: 'lg_docCounter' };
    expect(sanitizeSave(JSON.parse(JSON.stringify(save))).commanders.logan.doctrine).toBe('lg_docCounter');
  });
});

import { applyBattleRecords } from '../src/store/records';

describe('1.5: 기록·도전 과제', () => {
  const base = () => createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: 'logan', deputyId: 'dp_hana' });
  const facts = (o: Partial<Parameters<typeof applyBattleRecords>[1]> = {}) => ({
    missionId: missions[1].id, victory: true, difficulty: 'normal' as const, time: 600, kills: 80, baseHpRatio: 0.7, allBonus: false,
    daily: false, doctrine: false, endless: false, chapterMissions: { 1: [missions[1].id] }, commanderIds: commanders.map((c) => c.id),
    mainCommanderId: 'logan', noReward: false, ...o,
  });

  it('승리하면 기록이 쌓이고 「첫 승리」가 한 번만 달성된다', () => {
    const a = applyBattleRecords(base(), facts());
    expect(a.save.records).toMatchObject({ battles: 1, wins: 1, kills: 80, playSeconds: 600, winsBy: { logan: 1 } });
    expect(a.unlocked.map((x) => x.id)).toContain('ach_firstWin');
    const b = applyBattleRecords(a.save, facts());
    expect(b.unlocked.map((x) => x.id)).not.toContain('ach_firstWin');
    expect(b.save.records!.wins).toBe(2);
  });

  it('패배는 출격 수만 늘고, 테스트 해금 출격은 아무것도 남기지 않는다', () => {
    const a = applyBattleRecords(base(), facts({ victory: false }));
    expect(a.save.records).toMatchObject({ battles: 1, wins: 0 });
    expect(a.unlocked.length).toBe(0);
    const t = applyBattleRecords(base(), facts({ noReward: true }));
    expect(t.save.records).toEqual({ battles: 0, wins: 0, kills: 0, playSeconds: 0, winsBy: {} });
  });

  it('어려움·무손상·교리 조건을 알아본다', () => {
    const ids = applyBattleRecords(base(), facts({ difficulty: 'hard', baseHpRatio: 1, doctrine: true })).unlocked.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['ach_hard', 'ach_flawless', 'ach_doctrine']));
  });

  it('매우 어려움 승리는 어려움 업적도 함께 준다 (4.27)', () => {
    const ids = applyBattleRecords(base(), facts({ difficulty: 'veryHard' })).unlocked.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['ach_hard', 'ach_veryHard']));
    expect(ids).not.toContain('ach_extreme');
    expect(applyBattleRecords(base(), facts({ difficulty: 'extreme' })).unlocked.map((x) => x.id)).toEqual(expect.arrayContaining(['ach_hard', 'ach_veryHard', 'ach_extreme']));
  });

  it('기록과 도전 과제, 부대 색은 세이브 정리 뒤에도 남는다', () => {
    const a = applyBattleRecords(base(), facts()).save;
    a.settings.unitColor = 'gold';
    const back = sanitizeSave(JSON.parse(JSON.stringify(a)));
    expect(back.records).toEqual(a.records);
    expect(back.achievements).toEqual(a.achievements);
    expect(back.settings.unitColor).toBe('gold');
  });
});

import { UNIT_COLORS } from '../src/data/cosmetics';
import { ACHIEVEMENTS } from '../src/data/achievements';
it('부대 색이 가리키는 도전 과제가 모두 있다', () => {
  for (const c of UNIT_COLORS) if (c.achievement) expect(ACHIEVEMENTS.some((a) => a.id === c.achievement)).toBe(true);
});

import { migrateSave, pushRestorePoint, listRestorePoints, readRestorePoint } from '../src/store/saveManager';
import { mergeSaves } from '../src/store/mergeSave';

describe('2.0: 세이브 v2', () => {
  const v1 = () => {
    const s = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: 'logan', deputyId: 'dp_hana' }) as unknown as Record<string, unknown>;
    s.saveVersion = 1;
    delete s.records; delete s.achievements;
    return s;
  };

  it('v1(기록 없음) → v2: 빈 기록과 빈 도전 과제가 생긴다', () => {
    const r = migrateSave(v1());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(1);
    expect(r.data.saveVersion).toBe(2);
    expect(r.data.records.battles).toBe(0);
    expect(r.data.achievements).toEqual({});
  });

  it('1.5 에서 쌓인 기록·도전 과제·교리는 v2 로 그대로 옮겨진다', () => {
    const s = v1();
    s.records = { battles: 7, wins: 5, kills: 333, playSeconds: 4000, winsBy: { logan: 5 } };
    s.achievements = { ach_firstWin: '2026-12-01T00:00:00.000Z' };
    (s.commanders as Record<string, { doctrine?: string }>).logan.doctrine = 'lg_docCounter';
    const r = migrateSave(s);
    if (!r.ok) throw new Error(r.error);
    expect(r.data.records.kills).toBe(333);
    expect(r.data.achievements.ach_firstWin).toBeDefined();
    expect(r.data.commanders.logan.doctrine).toBe('lg_docCounter');
  });

  it('v3 처럼 더 새 세이브는 거부해 덮어쓰지 않는다', () => {
    const r = migrateSave({ ...v1(), saveVersion: 3 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.newerVersion).toBe(true);
  });

  it('두 기기 합치기: 교리는 나중 쪽, 기록은 큰 쪽, 도전 과제는 양쪽 모두', () => {
    const mk = () => createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: 'logan', deputyId: 'dp_hana' });
    const a = mk(); const b = mk();
    a.updatedAt = '2026-12-01T00:00:00.000Z'; b.updatedAt = '2026-12-02T00:00:00.000Z';
    a.commanders.logan = { level: 10, exp: 9000, doctrine: 'lg_docUnbroken' };
    b.commanders.logan = { level: 8, exp: 5000, doctrine: 'lg_docCounter' };
    a.records = { battles: 10, wins: 4, kills: 500, playSeconds: 100, winsBy: { logan: 4 } };
    b.records = { battles: 3, wins: 3, kills: 900, playSeconds: 50, winsBy: { seraph: 3 } };
    a.achievements = { ach_firstWin: '2026-11-01T00:00:00.000Z' };
    b.achievements = { ach_firstWin: '2026-11-05T00:00:00.000Z', ach_hard: '2026-11-06T00:00:00.000Z' };
    const m = mergeSaves(a, b, researchNodes);
    expect(m.commanders.logan).toEqual({ level: 10, exp: 9000, doctrine: 'lg_docCounter' });
    expect(m.records).toEqual({ battles: 10, wins: 4, kills: 900, playSeconds: 100, winsBy: { logan: 4, seraph: 3 } });
    expect(m.achievements).toEqual({ ach_firstWin: '2026-11-01T00:00:00.000Z', ach_hard: '2026-11-06T00:00:00.000Z' });
  });

  it('되돌리기 지점은 최근 5개까지 남고, 읽으면 세이브로 돌아온다', () => {
    const mem = new Map<string, string>();
    const fake = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    const g = globalThis as unknown as { localStorage?: unknown };
    const prev = g.localStorage;
    g.localStorage = fake;
    try {
      const s = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: 'logan', deputyId: 'dp_hana' });
      for (let i = 0; i < 7; i++) { s.account.frontierData = i; pushRestorePoint(s, `지점 ${i}`); }
      const list = listRestorePoints();
      expect(list.length).toBe(5);
      expect(list[0].label).toBe('지점 6');
      const r = readRestorePoint(4);
      expect(r.ok && r.data.account.frontierData).toBe(2);
    } finally { g.localStorage = prev; }
  });
});

import { ARMY_CAP, armyCount, commandProduce } from '../src/engine/simulation';
it(`밸런스: 생산으로는 병력을 ${ARMY_CAP}기까지만 늘릴 수 있다 (소환은 예외)`, () => {
  const { s } = startBot({ missionId: missions[1].id, main: 'logan', deputy: 'dp_hana', level: 10 });
  s.auto.produceSet = []; s.resources.alloy = 1e6; s.resources.ether = 1e6;
  while (armyCount(s) < ARMY_CAP) spawnUnit(s, s.buildable[0], 'player', 'player', { x: 300, y: 300 });
  const r = commandProduce(s, s.buildable[0]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toBe('cap');
  spawnUnit(s, 'mrg_autoTurret', 'player', 'defense', { x: 320, y: 300 });
  expect(armyCount(s)).toBe(ARMY_CAP);
});

import { damageUnit } from '../src/engine/combat';
import { MUTATION_KEY, mechanicTargetValid, useMechanicAt } from '../src/engine/mechanics';

describe('2.2: 공생 기원 셀린', () => {
  const setup = () => {
    const r = startBot({ missionId: missions[0].id, main: 'selin', deputy: 'dp_hana', level: 5 });
    r.s.auto.produceSet = []; r.s.auto.skillSet = [];
    const base = r.ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
    const at = { x: base.pos.x + base.radius + 160, y: base.pos.y };
    return { ...r, at };
  };

  it('셀린의 기원은 공생, 베일은 위상, 나머지는 기원을 적지 않아 강철로 본다', () => {
    expect(commanders.find((c) => c.id === 'selin')?.origin).toBe('공생');
    expect(commanders.find((c) => c.id === 'veil')?.origin).toBe('위상');
    expect(commanders.find((c) => c.id === 'grit')?.origin).toBe('고철');
    expect(commanders.find((c) => c.id === 'helia')?.origin).toBe('항성');
    expect(commanders.find((c) => c.id === 'rien')?.origin).toBe('잔향');
    expect(commanders.find((c) => c.id === 'arche')?.origin).toBe('공생');
    expect(commanders.find((c) => c.id === 'orr')?.origin).toBe('위상');
    expect(commanders.find((c) => c.id === 'nox')?.origin).toBe('항성');
    expect(commanders.find((c) => c.id === 'echo')?.origin).toBe('잔향');
    expect(commanders.find((c) => c.id === 'magna')?.origin).toBe('고철');
    expect(commanders.find((c) => c.id === 'borea')?.origin).toBe('서리');
    expect(commanders.find((c) => c.id === 'skadi')?.origin).toBe('서리');
    expect(commanders.find((c) => c.id === 'velo')?.origin).toBe('항성');
    expect(commanders.find((c) => c.id === 'ion')?.origin).toBe('위상');
    expect(commanders.find((c) => c.id === 'charon')?.origin).toBe('잔향');
    for (const id of ['odra', 'kshir', 'ursha']) expect(commanders.find((c) => c.id === id)?.origin).toBe('심층');
    expect(commanders.find((c) => c.id === 'exmachina')?.origin).toBe('천인');
    expect(commanders.find((c) => c.id === 'tamar')?.origin).toBe('폭풍');
    expect(commanders.find((c) => c.id === 'irma')?.origin).toBe('폭풍');
    expect(commanders.find((c) => c.id === 'rahun')?.origin).toBe('폭풍');
    expect(commanders.find((c) => c.id === 'dor')?.origin).toBe('파수');
    expect(commanders.find((c) => c.id === 'calix')?.origin).toBe('파수');
    expect(commanders.find((c) => c.id === 'mos')?.origin).toBe('파수');
    expect(commanders.find((c) => c.id === 'pluvia')?.origin).toBe('물결');
    expect(commanders.filter((c) => !['pluvia', 'vacant', 'anaphora', 'mos', 'calix', 'dor', 'rahun', 'irma', 'sigur', 'muyoung', 'selin', 'arche', 'orr', 'nox', 'echo', 'magna', 'veil', 'grit', 'bran', 'helia', 'rien', 'borea', 'skadi', 'vespa', 'linnea', 'velo', 'ion', 'charon', 'halvar', 'aster', 'maren', 'igna', 'zarkan', 'odra', 'kshir', 'ursha', 'exmachina', 'oyeon', 'teres', 'aurea', 'miro', 'evan', 'silla', 'loco', 'canon', 'tonica', 'fornax', 'janu', 'grida', 'kecht', 'cecilia', 'ruen', 'riko', 'rael', 'velken', 'lethe', 'meridia', 'nadir', 'hagen', 'viator', 'ivar', 'nubi', 'kaya', 'tamar'].includes(c.id)).every((c) => (c.origin ?? '강철') === '강철')).toBe(true);
  });

  it('재생 조직: 다친 생체 병력이 스스로 회복하고, 생체가 아닌 병력은 회복하지 않는다', () => {
    const { s, ctx, at } = setup();
    const bug = spawnUnit(s, 'sel_stalker', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    bug.hp = bug.stats.maxHp * 0.5;
    const before = bug.hp;
    for (let i = 0; i < 30 * 5; i++) step(s, ctx);
    // 초당 1% × 5초 ≈ 최대 체력의 5%
    expect(bug.hp - before).toBeGreaterThan(bug.stats.maxHp * 0.04);
  });

  it('생체 병력 곁에서 적이 죽으면 생체량이 쌓이고, 멀리서 죽으면 쌓이지 않는다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'sel_stalker', 'player', 'player', at, { type: 'idle' });
    const enemyId = 'en_carapace';
    const far = spawnUnit(s, enemyId, 'enemy', 'enemyAI', { x: at.x + 2000, y: at.y }, { type: 'idle' })!;
    damageUnit(s, ctx, far, 1e6);
    expect(s.mechanic.charge).toBe(0);
    const near = spawnUnit(s, enemyId, 'enemy', 'enemyAI', { x: at.x + 60, y: at.y }, { type: 'idle' })!;
    damageUnit(s, ctx, near, 1e6);
    expect(s.mechanic.charge).toBeGreaterThan(0);
  });

  it('생체량이 가득 차면 구역 안 생체 병력이 한 번만 변이한다 (체력 회복 + 강화)', () => {
    const { s, ctx, at } = setup();
    const bug = spawnUnit(s, 'sel_behemoth', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    const hp0 = bug.stats.maxHp;
    bug.hp = 10;
    expect(mechanicTargetValid(s, ctx, at)).toBe(false); // 아직 비어 있음
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at)).toEqual({ ok: true });
    expect(bug.buffs.some((b) => b.key === MUTATION_KEY)).toBe(true);
    expect(bug.stats.maxHp).toBeCloseTo(hp0 * 1.35, 0);
    expect(bug.hp).toBeCloseTo(bug.stats.maxHp, 0);
    expect(s.mechanic.charge).toBe(0);
    // 이미 변이한 유닛뿐이면 다시 쓸 수 없다
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at)).toEqual({ ok: false, reason: 'range' });
    // 전투가 길어져도 변이는 풀리지 않는다
    for (let i = 0; i < 30 * 20; i++) step(s, ctx);
    if (bug.hp > 0) expect(bug.buffs.some((b) => b.key === MUTATION_KEY)).toBe(true);
  });

  it('포자낭이 새끼 군체충을 낳되 4마리를 넘지 않는다', () => {
    const { s, ctx, at } = setup();
    const mom = spawnUnit(s, 'sel_broodmother', 'player', 'player', at, { type: 'idle' })!;
    for (let i = 0; i < 30 * 25; i++) step(s, ctx);
    const kids = s.units.filter((u) => u.parentUid === mom.uid && u.hp > 0);
    expect(kids.length).toBeGreaterThan(0);
    expect(kids.length).toBeLessThanOrEqual(4);
  });
});

import { HISTORY_MAX, summarizeHistory } from '../src/store/records';

describe('3.18 내 플레이 기록', () => {
  const base = () => createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: 'logan', deputyId: 'dp_hana' });
  const f = (o: Record<string, unknown> = {}) => ({
    missionId: missions[1].id, victory: true, difficulty: 'normal' as const, time: 600.4, kills: 80, baseHpRatio: 0.734, allBonus: false,
    daily: false, doctrine: false, endless: false, chapterMissions: {}, commanderIds: commanders.map((c) => c.id),
    mainCommanderId: 'logan', noReward: false, outcome: 'victory' as const, allyId: 'veil', mechanicUses: 3, ...o,
  });
  it('판마다 한 줄이 최신 순으로 쌓이고 300판까지만 남는다', () => {
    let s = base();
    s = applyBattleRecords(s, f()).save;
    s = applyBattleRecords(s, f({ victory: false, outcome: 'retreat' })).save;
    const h = s.records!.history!;
    expect(h[0]).toMatchObject({ o: 'retreat', c: 'logan', a: 'veil' });
    expect(h[1]).toMatchObject({ o: 'victory', t: 600, b: 0.73, k: 80, u: 3 });
    for (let i = 0; i < HISTORY_MAX + 5; i++) s = applyBattleRecords(s, f()).save;
    expect(s.records!.history!.length).toBe(HISTORY_MAX);
  });
  it('저장을 다시 읽어도 기록이 남고, 망가진 줄은 버린다', () => {
    const s = applyBattleRecords(base(), f()).save;
    const raw = JSON.parse(JSON.stringify(s));
    raw.records.history.push({ at: 1, m: 'x' });
    const back = sanitizeSave(raw);
    expect(back.records.history!.length).toBe(1);
  });
  it('묶어 보기: 승률·평균 승리 시간', () => {
    let s = base();
    s = applyBattleRecords(s, f({ time: 300 })).save;
    s = applyBattleRecords(s, f({ time: 500 })).save;
    s = applyBattleRecords(s, f({ victory: false, outcome: 'defeat' })).save;
    const m = summarizeHistory(s.records!.history!, (l) => l.c).get('logan')!;
    expect(m).toMatchObject({ n: 3, w: 2, avgWinTime: 400 });
  });
});

import { RANDOM_REWARD_MUL, pickRandomMission, randomPool } from '../src/data/randomOp';
describe('3.19 무작위 전장', () => {
  it('무한 모드는 빼고, 갈 수 있는 작전만 뽑는다', () => {
    const pool = randomPool(missions, 1, () => 0);
    expect(pool.length).toBeGreaterThan(0);
    expect(pool.every((m) => m.mode !== 'endless' && m.recommendedLevel <= 2)).toBe(true);
    const all = randomPool(missions, 1, () => 0, true);
    // 5.4 외전은 무작위 전장에 나오지 않는다
    expect(all.length).toBe(missions.filter((m) => m.mode !== 'endless' && m.chapter !== SIDE_CHAPTER).length);
    const cleared = randomPool(missions, 1, (id) => (id === 'hiveHeart' ? 1 : 0));
    expect(cleared.some((m) => m.id === 'hiveHeart')).toBe(true);
  });
  it('직전 작전은 피하고, 난수 끝값에서도 범위를 넘지 않는다', () => {
    const pool = randomPool(missions, 10, () => 0);
    for (const r of [0, 0.5, 0.999999]) {
      const m = pickRandomMission(pool, r, pool[0].id)!;
      expect(m.id).not.toBe(pool[0].id);
    }
    expect(pickRandomMission([], 0.3)).toBeNull();
    expect(RANDOM_REWARD_MUL).toBeGreaterThan(1);
  });
  it('무작위 전장은 기록에 표시된다', () => {
    const s = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: 'logan', deputyId: 'dp_hana' });
    const out = applyBattleRecords(s, { missionId: missions[1].id, victory: true, difficulty: 'normal', time: 300, kills: 10, baseHpRatio: 1, allBonus: false,
      daily: false, doctrine: false, endless: false, chapterMissions: {}, commanderIds: commanders.map((c) => c.id), mainCommanderId: 'logan', noReward: false, random: true });
    expect(out.save.records!.history![0].rnd).toBe(true);
  });
});

/* 3.27: 처치 보너스는 실제로 나오는 적 수로 달성할 수 있어야 한다 */
import { missions as allMissions } from '../src/data/registry';
describe('처치 보너스 달성 가능', () => {
  it('처치 목표는 전장에 나올 수 있는 적의 65% 이하', () => {
    for (const m of allMissions) {
      if (m.endless) continue;
      const garrison = m.map.points.reduce((a, p) => a + (p.garrison ?? []).reduce((b, g) => b + g.count, 0), 0);
      const waves = m.waves.reduce((a, w) => a + w.groups.reduce((b, g) => b + g.count, 0), 0);
      for (const b of m.bonusObjectives ?? []) if (b.type === 'kills') expect(b.count, `${m.id}`).toBeLessThanOrEqual((garrison + waves) * 0.65);
    }
  });
});
