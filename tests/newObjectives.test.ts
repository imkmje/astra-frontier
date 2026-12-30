/** 새 목표 3종: 철수(escape) · 추격(chase) · 보스 연전(bossRush) */
import { describe, expect, it } from 'vitest';
import { missionById } from '../src/data/registry';
import { killUnit } from '../src/engine/combat';
import { goalSpot } from '../src/engine/goalMarch';
import { ESCAPE_WAIT, bossRushInfo, chaseInfo, evacWaiting, evacWeight } from '../src/engine/goals';
import { heroUnit } from '../src/engine/hero';
import { spawnUnit } from '../src/engine/spawn';
import { objectiveStatus } from '../src/engine/objectives';
import { createBattle, step } from '../src/engine/simulation';
import type { BattleState, MissionDef, ObjectiveDef, UnitState } from '../src/engine/types';
import type { BattleCtx } from '../src/engine/combat';
import { runBot } from './bot';

/** 시험용 작전: 「궤도 중계탑 탈환」 지도를 빌려 웨이브·수비대·대본을 지우고 목표만 바꾼다 */
function testMission(objectives: ObjectiveDef[]): MissionDef {
  const base = missionById.get('relayCapture')!;
  return {
    ...base,
    id: 'testGoals',
    waves: [],
    radioScript: [],
    supplies: [],
    bonusObjectives: [],
    dialogue: undefined,
    timeLimit: undefined,
    objectives,
    map: {
      ...base.map,
      points: [
        ...base.map.points.map((p) => ({ ...p, garrison: undefined })),
        // 도주로: 아래쪽 가장자리를 따라 동쪽 출구로 (기지에서 멀다)
        { id: 'run0', kind: 'waypoint' as const, pos: { x: 900, y: 1330 }, radius: 30 },
        { id: 'run1', kind: 'waypoint' as const, pos: { x: 1500, y: 1330 }, radius: 30 },
        { id: 'runExit', kind: 'waypoint' as const, pos: { x: 2300, y: 1330 }, radius: 30, label: '도주 출구' },
      ],
      paths: [{ id: 'runaway', points: ['run0', 'run1', 'runExit'] }],
    },
  };
}

function battle(objectives: ObjectiveDef[], main = 'helia', allyId?: string): { s: BattleState; ctx: BattleCtx } {
  const { state: s, ctx } = createBattle({
    mission: testMission(objectives), loadout: { mainCommanderId: main, deputyId: 'dp_hana', allyId },
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10,
  });
  step(s, ctx);
  return { s, ctx };
}

const run = (s: BattleState, ctx: BattleCtx, sec: number) => { for (let i = 0; i < Math.round(sec * 30) && s.outcome === 'running'; i++) step(s, ctx); };
const mine = (s: BattleState) => s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.stats.moveSpeed > 0);
/** 유닛을 그 자리에 붙잡아 둔다 (다음 틱에 움직이지 않게) */
const park = (u: UnitState, pos: { x: number; y: number }) => { u.pos = { ...pos }; u.order = { type: 'move', pos: { ...pos } }; };

const ZONE = { pos: { x: 600, y: 700 }, radius: 120 };
const escape = (extra: Partial<Extract<ObjectiveDef, { type: 'escape' }>> = {}): ObjectiveDef =>
  ({ id: 'out', type: 'escape', label: '철수 지점으로 병력 빼내기', zone: ZONE, timeLimit: 60, need: 3, ...extra });
const chase = (extra: Partial<Extract<ObjectiveDef, { type: 'chase' }>> = {}): ObjectiveDef =>
  ({ id: 'hunt', type: 'chase', label: '도주하는 수송 열차 격파', unitId: 'en_cargoCar', pathId: 'runaway', speed: 60, delay: 2, escorts: [{ unitId: 'en_raider', count: 2 }], ...extra });
const rush: ObjectiveDef = {
  id: 'rush', type: 'bossRush', label: '보스 연전',
  stages: [
    { unitId: 'en_hiveMother', spawnAt: 'spE', intermission: 1 },
    { unitId: 'en_bossTrain', spawnAt: { x: 2000, y: 300 }, escorts: [{ unitId: 'en_infantry', count: 2 }], intermission: 4 },
  ],
};

describe('철수 (escape)', () => {
  it('지점 안에 1초 머문 병력이 빠져나가고, need 에 닿으면 승리', () => {
    const { s, ctx } = battle([escape()]);
    const before = mine(s).length;
    expect(before).toBeGreaterThanOrEqual(3);
    mine(s).slice(0, 2).forEach((u) => park(u, ZONE.pos));
    run(s, ctx, 0.5);
    expect(s.escape!.count).toBe(0); // 아직 1초가 안 됐다
    run(s, ctx, 0.7);
    expect(s.escape!.count).toBe(2);
    expect(mine(s).length).toBe(before - 2); // 전장에서 사라졌다
    expect(s.evacFx!.length).toBe(2); // 빛기둥
    expect(objectiveStatus(s, ctx)!.detail).toMatch(/^철수 2\/3 · 전장에 \d+기 · 남은 \d+초$/);
    expect(s.outcome).toBe('running');
    park(mine(s)[0], ZONE.pos);
    run(s, ctx, 1.2);
    expect(s.escape!.count).toBe(3);
    expect(s.outcome).toBe('victory');
  });

  it('지점에서 나가면 머문 시간이 처음부터 다시 센다', () => {
    const { s, ctx } = battle([escape()]);
    const u = mine(s)[0];
    park(u, ZONE.pos);
    run(s, ctx, 0.6);
    park(u, { x: 300, y: 300 });
    run(s, ctx, 0.2);
    park(u, ZONE.pos);
    run(s, ctx, 0.6);
    expect(s.escape!.count).toBe(0);
  });

  it('시간 안에 다 못 빼내면 패배', () => {
    const { s, ctx } = battle([escape({ timeLimit: 5 })]);
    park(mine(s)[0], ZONE.pos);
    run(s, ctx, 6);
    expect(s.escape!.count).toBe(1);
    expect(s.outcome).toBe('defeat');
    expect(s.endReason).toContain('철수 시간이 다 됐습니다');
  });

  it('5.175 큰 병력은 여러 기로 센다', () => {
    const { s, ctx } = battle([escape({ need: 9 })]);
    run(s, ctx, 0.1);
    s.units = s.units.filter((u) => u.controller !== 'player');
    const big = spawnUnit(s, 'lgn_rockCitadel', 'player', 'player', ZONE.pos)!;
    expect(evacWeight(big)).toBe(4);
    expect(evacWaiting(s)).toBe(4);
    park(big, ZONE.pos);
    run(s, ctx, 1.2);
    expect(s.escape!.count).toBe(4);
  });

  it('5.175 절반 넘게 태웠으면 마감 때 한 번만 더 기다린다', () => {
    const { s, ctx } = battle([escape({ timeLimit: 5 })]);
    mine(s).slice(0, 2).forEach((u) => park(u, ZONE.pos));
    run(s, ctx, 6);
    expect(s.escape!.count).toBe(2);
    expect(s.outcome).toBe('running');
    expect(s.escape!.extra).toBe(ESCAPE_WAIT);
    run(s, ctx, ESCAPE_WAIT + 1);
    expect(s.outcome).toBe('defeat');
  });

  it('5.180 직접 나선 사령관은 맨 마지막에 탄다', () => {
    const { s, ctx } = battle([escape({ need: 3, hero: true })], 'bran');
    run(s, ctx, 0.2);
    const hero = heroUnit(s)!;
    park(hero, ZONE.pos);
    run(s, ctx, 3);
    expect(s.escape!.heroOut).toBe(false);
    expect(s.units).toContain(hero);
    s.escape!.count = 2;
    run(s, ctx, 0.2);
    expect(s.escape!.heroOut).toBe(true);
    expect(s.outcome).toBe('victory');
  });
  it('5.196.4 철수 지점 끝에 걸쳐 선 사령관도 탄다', () => {
    const { s, ctx } = battle([escape({ need: 3, hero: true })], 'bran');
    run(s, ctx, 0.2);
    const hero = heroUnit(s)!;
    s.escape!.count = 3;
    park(hero, { x: ZONE.pos.x + ZONE.radius + 40, y: ZONE.pos.y });
    run(s, ctx, 2);
    expect(s.outcome).toBe('running');
    park(hero, { x: ZONE.pos.x + ZONE.radius + 4, y: ZONE.pos.y });
    run(s, ctx, 2);
    expect(s.outcome).toBe('victory');
  });

  it('5.196.4 병력은 다 태웠는데 사령관이 밖이면 진 까닭을 그대로 알린다', () => {
    const { s, ctx } = battle([escape({ need: 3, hero: true, timeLimit: 5 })], 'bran');
    run(s, ctx, 0.2);
    s.escape!.count = 3;
    park(heroUnit(s)!, { x: 300, y: 300 });
    run(s, ctx, 6 + ESCAPE_WAIT);
    expect(s.outcome).toBe('defeat');
    expect(s.endReason).toContain('사령관이 철수 지점에');
  });

  it('영웅 조건: 영웅형 사령관이면 영웅도 빠져나가야 달성, 빠진 영웅은 다시 나오지 않는다', () => {
    const { s, ctx } = battle([escape({ need: 1, hero: true })], 'bran');
    run(s, ctx, 0.2);
    const hero = heroUnit(s)!;
    expect(hero).toBeTruthy();
    const other = mine(s).find((u) => u.uid !== hero.uid)!;
    park(other, ZONE.pos);
    run(s, ctx, 1.2);
    expect(s.escape!.count).toBe(1);
    expect(s.outcome).toBe('running'); // 수는 찼지만 영웅이 아직
    expect(objectiveStatus(s, ctx)!.detail).toContain('사령관도 철수해야 함');
    park(hero, ZONE.pos);
    run(s, ctx, 1.2);
    expect(s.escape!.heroOut).toBe(true);
    expect(s.heroes!.player!.evacuated).toBe(true);
    expect(s.outcome).toBe('victory');
  });

  it('영웅 조건은 영웅형이 아닌 사령관에게는 무시된다', () => {
    const { s, ctx } = battle([escape({ need: 1, hero: true })]);
    park(mine(s)[0], ZONE.pos);
    run(s, ctx, 1.2);
    expect(s.outcome).toBe('victory');
  });

  it('AI 아군은 철수 지점으로 가서 엄호한다 (빠져나가지는 않는다)', () => {
    const { s, ctx } = battle([escape()], 'helia', 'logan');
    run(s, ctx, 40); // 아군이 병력을 뽑을 시간
    s.ally!.thinkTimer = 0; // 바로 판단하게
    step(s, ctx);
    const ally = s.units.filter((u) => u.controller === 'allyAI' && u.hp > 0 && u.stats.moveSpeed > 0);
    expect(ally.length).toBeGreaterThan(0);
    // 지점에 이미 와 있거나(도착하면 제자리 대기) 지점으로 가는 중
    for (const u of ally) {
      const goal = u.order.type === 'attackMove' ? u.order.pos : u.pos;
      expect(Math.hypot(goal.x - ZONE.pos.x, goal.y - ZONE.pos.y)).toBeLessThan(220);
    }
    expect(s.escape!.count).toBe(0); // AI 아군은 세지 않는다
  });
});

describe('추격 (chase)', () => {
  it('정한 때에 표적과 호위가 나타나 경로를 따라 달아나고, 부수면 승리', () => {
    const { s, ctx } = battle([chase()]);
    expect(objectiveStatus(s, ctx)!.detail).toMatch(/표적이 \d+초 뒤 나타남/);
    run(s, ctx, 1.5);
    expect(s.chase!.uid).toBeNull();
    run(s, ctx, 1);
    const ob = ctx.mission.objectives[0] as Extract<ObjectiveDef, { type: 'chase' }>;
    const c0 = chaseInfo(s, ctx, ob);
    expect(c0.unit).toBeTruthy();
    expect(s.chase!.escorts.length).toBe(2);
    run(s, ctx, 3);
    const c1 = chaseInfo(s, ctx, ob);
    expect(c1.remaining).toBeLessThan(c0.remaining - 100); // 출구 쪽으로 움직였다
    expect(objectiveStatus(s, ctx)!.detail).toMatch(/^표적 체력 100% · 출구까지 \d+% \(약 \d+초\)$/);
    killUnit(s, ctx, c1.unit!);
    step(s, ctx); step(s, ctx);
    expect(s.chase!.down).toBe(true);
    expect(s.outcome).toBe('victory');
  });

  it('5.197.3 표적이 나오기 전에는 출구가 아니라 길목에서 기다린다', () => {
    const { s, ctx } = battle([chase()]);
    const ob = ctx.mission.objectives[0] as Extract<ObjectiveDef, { type: 'chase' }>;
    const c = chaseInfo(s, ctx, ob);
    expect(c.unit).toBeNull();
    const start = ctx.pointDefs.get(ctx.mission.map.paths.find((p) => p.id === ob.pathId)!.points[0])!.pos;
    const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
    expect(d(c.wait!, start)).toBeGreaterThan(20);
    expect(d(c.wait!, c.exit!)).toBeGreaterThan(d(c.wait!, start)); // 출구보다 나오는 곳에 가깝다
    expect(goalSpot(s, ctx, start)!.pos).toEqual(c.wait);
  });

  it('출구에 닿으면 패배, 그 전에 경고한다', () => {
    const { s, ctx } = battle([chase({ speed: 400, delay: 0, escorts: [], warnSeconds: 3 })]);
    let warnedBeforeEnd = false;
    for (let i = 0; i < 30 * 10 && s.outcome === 'running'; i++) { step(s, ctx); if (s.chase?.warned) warnedBeforeEnd = true; }
    expect(warnedBeforeEnd).toBe(true);
    expect(s.radio.some((r) => r.text.includes('곧 빠져나갑니다'))).toBe(true);
    expect(s.chase!.escaped).toBe(true);
    expect(s.outcome).toBe('defeat');
    expect(s.endReason).toContain('빠져나갔습니다');
  });

  it('AI 아군은 표적을 집중 공격한다', () => {
    const { s, ctx } = battle([chase({ delay: 40, speed: 20 })], 'helia', 'logan');
    run(s, ctx, 46);
    const t = s.units.find((u) => u.uid === s.chase!.uid)!;
    expect(t).toBeTruthy();
    const ally = s.units.filter((u) => u.controller === 'allyAI' && u.hp > 0 && u.siegeState === 'mobile' && u.stats.moveSpeed > 0);
    expect(ally.length).toBeGreaterThan(0);
    expect(ally.every((u) => u.order.type === 'attack' && u.order.targetUid === t.uid)).toBe(true);
  });
});

describe('보스 연전 (bossRush)', () => {
  it('보스 체력이 도로 오르면 「회복 중」, 멈추거나 줄면 사라진다 (5.165)', () => {
    const { s, ctx } = battle([rush]);
    run(s, ctx, 1.1);
    const b = () => bossRushInfo(s, rush as Extract<ObjectiveDef, { type: 'bossRush' }>).boss!;
    b().hp = b().stats.maxHp * 0.5;
    run(s, ctx, 5.2);
    b().hp += b().stats.maxHp * 0.1;
    run(s, ctx, 5.2);
    expect(objectiveStatus(s, ctx)).toMatchObject({ warn: true });
    expect(objectiveStatus(s, ctx)!.detail).toMatch(/체력 \d+% · 회복 중 \(\d+%까지\)$/);
    b().hp -= b().stats.maxHp * 0.2;
    run(s, ctx, 5.2);
    expect(objectiveStatus(s, ctx)!.detail).toMatch(/체력 \d+%$/);
  });

  it('mend: 보스를 하나 쓰러뜨리면 버티는 지점이 최대치의 일부만큼 낫는다 (5.164)', () => {
    const mend = { pointIds: ['playerBase'], ratio: 0.25, text: '숨을 돌립니다.' };
    const go = (hp: number, on: boolean) => {
      const { s, ctx } = battle([{ ...rush, ...(on ? { mend } : {}) } as ObjectiveDef]);
      run(s, ctx, 1.1);
      const max = ctx.pointDefs.get('playerBase')!.hp!;
      s.points.playerBase.hp = max * hp;
      killUnit(s, ctx, bossRushInfo(s, rush as Extract<ObjectiveDef, { type: 'bossRush' }>).boss!);
      step(s, ctx);
      return s.points.playerBase.hp! / max;
    };
    expect(go(0.4, true)).toBeCloseTo(0.65, 1);
    expect(go(0.4, false)).toBeCloseTo(0.4, 1);
    expect(go(0.9, true)).toBeLessThanOrEqual(1);
  });

  it('앞 보스가 쓰러지고 쉬는 시간이 지나야 다음 보스, 마지막 보스를 쓰러뜨리면 승리', () => {
    const { s, ctx } = battle([rush]);
    const ob = rush as Extract<ObjectiveDef, { type: 'bossRush' }>;
    expect(objectiveStatus(s, ctx)!.detail).toMatch(/^첫 보스까지 1초/);
    run(s, ctx, 1.1);
    const b1 = bossRushInfo(s, ob).boss!;
    expect(b1.defId).toBe('en_hiveMother');
    expect(objectiveStatus(s, ctx)!.detail).toMatch(/^보스 1\/2 · 체력 \d+%$/);
    killUnit(s, ctx, b1);
    step(s, ctx); step(s, ctx);
    expect(bossRushInfo(s, ob).boss).toBeNull();
    expect(s.bossRush!.stage).toBe(1);
    expect(objectiveStatus(s, ctx)!.detail).toMatch(/^다음 보스까지 4초 · 1\/2 격파$/);
    run(s, ctx, 3);
    expect(bossRushInfo(s, ob).boss).toBeNull(); // 아직 쉬는 시간
    run(s, ctx, 1.2);
    const b2 = bossRushInfo(s, ob).boss!;
    expect(b2.defId).toBe('en_bossTrain');
    expect(s.units.filter((u) => u.defId === 'en_infantry').length).toBe(2); // 호위
    expect(s.outcome).toBe('running');
    killUnit(s, ctx, b2);
    step(s, ctx); step(s, ctx);
    expect(s.outcome).toBe('victory');
  });

  it('보스가 기지를 무너뜨리면 패배 (기지 보호 실패 조건)', () => {
    const { s, ctx } = battle([rush]);
    run(s, ctx, 1.1);
    expect(s.bossRush!.uid).not.toBeNull();
    s.points.playerBase.hp = 0;
    step(s, ctx);
    expect(s.outcome).toBe('defeat');
  });
});

describe('목표 이어 가기', () => {
  it('추격 → 철수 → 보스 연전 순서로 넘어가며, 다음 목표의 시간은 그 목표가 시작된 때부터 센다', () => {
    const { s, ctx } = battle([chase({ delay: 0 }), escape({ need: 1, timeLimit: 10 }), rush]);
    step(s, ctx);
    killUnit(s, ctx, s.units.find((u) => u.uid === s.chase!.uid)!);
    step(s, ctx); step(s, ctx);
    expect(s.objectiveIndex).toBe(1);
    expect(s.outcome).toBe('running');
    run(s, ctx, 5);
    expect(s.outcome).toBe('running'); // 철수 10초는 막 시작됐다
    park(mine(s)[0], ZONE.pos);
    run(s, ctx, 1.2);
    expect(s.objectiveIndex).toBe(2);
    expect(s.bossRush?.obId).toBe('rush');
    expect(s.outcome).toBe('running');
  });
});

describe('시험 봇', () => {
  it('철수·추격·보스 연전을 봇이 혼자 끝낸다', () => {
    const { s, ctx } = battle([
      escape({ need: 2, timeLimit: 90 }),
      chase({ delay: 10, speed: 30, escorts: [] }),
      { id: 'rush', type: 'bossRush', label: '보스 연전', stages: [{ unitId: 'en_raider', spawnAt: 'spE', intermission: 3 }, { unitId: 'en_crusher', spawnAt: 'spN' }] },
    ]);
    s.auto.produceSet = [...s.buildable];
    s.auto.skillSet = s.skills.map((k) => k.skillId);
    runBot(s, ctx, 300);
    expect(s.objectiveCompletedAt.out).toBeDefined();
    expect(s.objectiveCompletedAt.hunt).toBeDefined();
    expect(s.outcome).toBe('victory');
  });
});
