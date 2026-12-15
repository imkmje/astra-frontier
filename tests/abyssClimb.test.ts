/** 심연 등반: 층 강화·작전 변수 쌓기·유물·저장과 이어 하기·최고 기록·보상 */
import { describe, expect, it } from 'vitest';
import { commanders, missions, researchNodes, unitById } from '../src/data/registry';
import {
  ABYSS_BASE_MEND, ABYSS_RELICS, ABYSS_TIERS, ABYSS_UNLOCK_MISSION, abyssBattleMods, abyssBonus, abyssPool, abyssRelicById, abyssTierOf, abyssUnlocked,
  afterAbyssBattle, closeAbyss, floorScale, hasBoss, isBossFloor, pickFloorMission, pickRelic, recordAbyssFloor, relicChoices, relicMods,
  ruleCountAt, rulesAt, startAbyss, type AbyssSave,
} from '../src/data/abyssClimb';
import { mutators } from '../src/data/weekly';
import { createBattle, step } from '../src/engine/simulation';
import { damagePoint } from '../src/engine/combat';
import { defenseCostOf, defenseListOf } from '../src/engine/defenses';
import { spawnUnit } from '../src/engine/spawn';
import { createDefaultSave, sanitizeSave } from '../src/store/saveManager';
import { mergeSaves } from '../src/store/mergeSave';
import { applyBattleRecords } from '../src/store/records';
import type { MissionDef, StatModifier } from '../src/engine/types';

const all = () => 1;
const pool = abyssPool(missions, all);
const freshSave = () => createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: commanders[0].id, deputyId: commanders[1].id });
const mission = missions.find((m) => m.id === 'siegeRing')!;
const main = commanders[0];
function battle(player: StatModifier[] = [], enemyAI: StatModifier[] = []) {
  return createBattle({ mission, loadout: { mainCommanderId: main.id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10,
    extraModifiers: { player, enemyAI } });
}
/** 유물들을 실제 전투 설정 경로(abyssBattleMods)로 얹은 1층 전투 */
const withRelics = (relics: string[]) => { const m = abyssBattleMods({ seed: 1, floor: 1, relics }); return battle(m.player, m.enemyAI); };
const firstUnit = (s: ReturnType<typeof battle>['state']) => s.units.find((u) => u.controller === 'player')!;

describe('심연 등반: 열림과 작전 후보', () => {
  it('3장 「성소의 문」을 깨야 열리고, 특수 작전·외전·끝없는 전선은 층에 나오지 않는다', () => {
    expect(abyssUnlocked(() => 0)).toBe(false);
    expect(abyssUnlocked((id) => (id === ABYSS_UNLOCK_MISSION ? 1 : 0))).toBe(true);
    expect(missions.some((m) => m.id === ABYSS_UNLOCK_MISSION && m.chapter === 3)).toBe(true);
    expect(pool.length).toBeGreaterThan(10);
    expect(pool.some((m) => m.mode === 'endless' || m.convoy || m.chapter === 90 || m.chapter === 95)).toBe(false);
    expect(abyssPool(missions, () => 0)).toHaveLength(0);
    expect(startAbyss([], 1, 'nox', 'normal')).toBeNull();
  });

  it('5층마다 보스가 나오는 작전, 바로 앞 층과는 다른 땅·다른 작전', () => {
    const run = startAbyss(pool, 77, 'nox', 'normal')!;
    let history: string[] = [];
    let prev: MissionDef | undefined = missions.find((m) => m.id === run.missionId);
    history.push(run.missionId);
    for (let f = 2; f <= 30; f++) {
      const m = pickFloorMission(pool, 77, f, history)!;
      if (isBossFloor(f)) expect(hasBoss(m)).toBe(true);
      expect(m.id).not.toBe(prev!.id);
      if (!isBossFloor(f)) expect(m.map.terrain.biome ?? 'dust').not.toBe(prev!.map.terrain.biome ?? 'dust');
      history = [...history, m.id].slice(-12);
      prev = m;
    }
    // 같은 난수·같은 층이면 늘 같은 작전 (앱을 다시 켜도 바뀌지 않는다)
    expect(pickFloorMission(pool, 5, 3, ['a'])!.id).toBe(pickFloorMission(pool, 5, 3, ['a'])!.id);
    // 3장까지만 깼어도 보스 층을 채울 작전이 있다
    const early = abyssPool(missions, (id) => (missions.find((m) => m.id === id)!.chapter ?? 1) <= 3 ? 1 : 0);
    expect(early.some(hasBoss)).toBe(true);
  });
});

describe('심연 등반: 층 강화와 작전 변수', () => {
  it('적 체력 +7%, 공격력 +5%를 층마다 곱해 쌓는다 (10층 어렵게, 20층 매우 어렵게)', () => {
    expect(floorScale(1)).toEqual({ hp: 1, dmg: 1 });
    expect(floorScale(2).hp).toBeCloseTo(1.07, 5);
    expect(floorScale(10).hp).toBeCloseTo(1.07 ** 9, 5);
    expect(floorScale(10).hp).toBeGreaterThan(1.8);
    expect(floorScale(20).hp).toBeGreaterThan(3.5);
    expect(floorScale(20).dmg).toBeCloseTo(1.05 ** 19, 5);
    for (let f = 1; f < 40; f++) expect(floorScale(f + 1).hp).toBeGreaterThan(floorScale(f).hp);
  });

  it('엔진: 그 층의 적이 실제로 그만큼 단단하고 세다', () => {
    const plain = battle();
    const m = abyssBattleMods({ seed: 1, floor: 10, relics: [] });
    const hard = battle(m.player, m.enemyAI);
    const id = mission.map.points.flatMap((p) => p.garrison ?? []).map((g) => g.unitId)[0] ?? 'en_crusher';
    const a = spawnUnit(plain.state, id, 'enemy', 'enemyAI', { x: 300, y: 300 })!;
    const b = spawnUnit(hard.state, id, 'enemy', 'enemyAI', { x: 300, y: 300 })!;
    const sc = floorScale(10);
    expect(b.stats.maxHp / a.stats.maxHp).toBeCloseTo(sc.hp, 2);
    expect(b.stats.attackDamage / a.stats.attackDamage).toBeCloseTo(sc.dmg, 2);
  });

  it('3층마다 작전 변수가 하나씩 쌓이고, 앞 층의 변수는 그대로 남는다', () => {
    expect([1, 2, 3].map(ruleCountAt)).toEqual([0, 0, 0]);
    expect([4, 6, 7, 10, 13].map(ruleCountAt)).toEqual([1, 1, 2, 3, 4]);
    expect(ruleCountAt(200)).toBe(mutators.length);
    for (let f = 1; f < 34; f++) {
      const a = rulesAt(9, f), b = rulesAt(9, f + 1);
      expect(b.slice(0, a.length).map((r) => r.id)).toEqual(a.map((r) => r.id));
      expect(new Set(b.map((r) => r.id)).size).toBe(b.length);
    }
    // 공세 규칙이 섞이면 공세 배율도 붙는다
    const f = 31;
    const ids = rulesAt(9, f).map((r) => r.id);
    expect(ids).toContain('mu_swarm');
    expect(abyssBattleMods({ seed: 9, floor: f, relics: [] }).waveMods?.count).toBeCloseTo(1.3, 5);
  });
});

describe('심연 등반: 유물', () => {
  it('유물이 20개 넘게 있고, 이름·설명·효과가 다 있다', () => {
    expect(ABYSS_RELICS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(ABYSS_RELICS.map((r) => r.id)).size).toBe(ABYSS_RELICS.length);
    for (const r of ABYSS_RELICS) {
      expect(r.name && r.short && r.text && r.glyph).toBeTruthy();
      expect(!!r.mods?.length || !!r.mend).toBe(true);
    }
  });

  it('공격력·공격 속도·체력 유물이 병력에 들어가고, 같은 유물을 또 고르면 또 쌓인다', () => {
    const base = firstUnit(battle().state);
    const one = firstUnit(withRelics(['ar_edge']).state);
    const two = firstUnit(withRelics(['ar_edge', 'ar_edge']).state);
    expect(one.stats.attackDamage / base.stats.attackDamage).toBeCloseTo(1.1, 3);
    expect(two.stats.attackDamage / base.stats.attackDamage).toBeCloseTo(1.21, 3);
    const fast = firstUnit(withRelics(['ar_trigger']).state);
    expect(fast.stats.attackCooldown / base.stats.attackCooldown).toBeCloseTo(0.9, 3);
    const tough = firstUnit(withRelics(['ar_vital', 'ar_edge']).state);
    expect(tough.stats.maxHp / base.stats.maxHp).toBeCloseTo(1.12, 3);
    expect(tough.stats.attackDamage / base.stats.attackDamage).toBeCloseTo(1.1, 3);
  });

  it('시작 자재·궁극기 충전·고유 장치 충전 같은 전역 효과', () => {
    const a = battle().state, b = withRelics(['ar_cache', 'ar_cache']).state;
    expect(b.resources.alloy - a.resources.alloy).toBe(400);
    const mods = relicMods(['ar_heart', 'ar_resonator']);
    expect(mods.find((m) => m.stat === 'ultCharge')?.value).toBe(1);
    expect(mods.find((m) => m.stat === 'mechCharge')?.value).toBeCloseTo(0.3);
  });

  it('기지 보강판: 기지가 받는 피해 -20%, 석공의 망치: 방어 시설 값 -20%', () => {
    const a = battle(), b = withRelics(['ar_bulwark']);
    const baseId = mission.map.points.find((p) => p.kind === 'playerBase')!.id;
    const h0 = a.state.points[baseId].hp!;
    damagePoint(a.state, baseId, 100); damagePoint(b.state, baseId, 100);
    expect(h0 - a.state.points[baseId].hp!).toBeCloseTo(100);
    expect(h0 - b.state.points[baseId].hp!).toBeCloseTo(80);
    const d = defenseListOf(a.state)[0];
    const c = withRelics(['ar_mason']).state;
    expect(defenseCostOf(a.state, d).alloy).toBe(d.cost.alloy);
    expect(defenseCostOf(c, d).alloy).toBe(Math.round(d.cost.alloy * 0.8));
  });

  it('피의 서약: 적이 쓰러지면 곁의 다친 내 병력이 회복한다', () => {
    const run = (relics: string[]) => {
      const { state, ctx } = withRelics(relics);
      state.units = state.units.filter((u) => u.controller === 'player').slice(0, 1);
      (state as { waves?: unknown[] }).waves = [];
      const me = state.units[0];
      me.hp = me.stats.maxHp * 0.5;
      const foe = spawnUnit(state, 'en_crusher', 'enemy', 'enemyAI', { x: me.pos.x + 30, y: me.pos.y })!;
      foe.hp = 0.001; foe.stats.attackDamage = 0;
      for (let i = 0; i < 60; i++) step(state, ctx);
      return { ratio: me.hp / me.stats.maxHp, killed: state.kills };
    };
    const without = run([]), withOath = run(['ar_oath']);
    expect(withOath.killed).toBeGreaterThan(0);
    expect(withOath.ratio).toBeGreaterThan(without.ratio + 0.02);
  });

  it('후보 셋은 같은 층이면 늘 같고, 가진 유물은 (여러 번 고를 수 있는 것 말고는) 다시 나오지 않는다', () => {
    const run: AbyssSave = { ...startAbyss(pool, 3, 'nox', 'normal')!, floor: 2, awaitingRelic: true };
    expect(relicChoices(run).map((r) => r.id)).toEqual(relicChoices(run).map((r) => r.id));
    expect(relicChoices(run)).toHaveLength(3);
    const owned = ABYSS_RELICS.filter((r) => !r.repeat).map((r) => r.id);
    const late = { ...run, relics: owned };
    const ch = relicChoices(late);
    expect(ch).toHaveLength(3);
    expect(ch.every((r) => r.repeat)).toBe(true);
  });

  it('유물 고르기: 고를 때만, 후보에 있는 것만. 수리반 호출은 바로 기지·병력을 고친다', () => {
    let run: AbyssSave = { ...startAbyss(pool, 3, 'nox', 'normal')!, floor: 2, awaitingRelic: true, carry: { baseHp: 0.3, units: [{ defId: 'x', hp: 0.2 }] } };
    const id = relicChoices(run)[0].id;
    expect(pickRelic(run, 'nope')).toBe(run);
    const picked = pickRelic(run, id);
    expect(picked.relics).toEqual([id]);
    expect(picked.awaitingRelic).toBe(false);
    expect(pickRelic(picked, relicChoices(picked)[1].id)).toBe(picked);
    // 수리반 호출이 후보에 나오는 층을 찾아 고른다
    for (let f = 2; f < 80; f++) {
      run = { ...run, floor: f };
      if (relicChoices(run).some((r) => r.id === 'ar_repair')) break;
    }
    const mended = pickRelic(run, 'ar_repair');
    expect(mended.carry.baseHp).toBeCloseTo(0.7);
    expect(mended.carry.units[0].hp).toBe(1);
  });
});

describe('심연 등반: 층 넘기기·끝내기·기록·보상', () => {
  it('이기면 다음 층(유물 고를 차례, 병력 이어짐, 기지 조금 수리), 지거나 물러나면 끝', () => {
    const run = startAbyss(pool, 11, 'nox', 'normal')!;
    expect(afterAbyssBattle(run, pool, { victory: false, carry: { baseHp: 0, units: [] } })).toEqual({ kind: 'failed', cleared: 0 });
    const won = afterAbyssBattle(run, pool, { victory: true, carry: { baseHp: 0.4, units: [{ defId: 'u', hp: 0.5 }] } });
    expect(won.kind).toBe('continue');
    if (won.kind !== 'continue') return;
    expect(won.cleared).toBe(1);
    expect(won.run.floor).toBe(2);
    expect(won.run.awaitingRelic).toBe(true);
    expect(won.run.history).toEqual([run.missionId]);
    expect(won.run.missionId).not.toBe(run.missionId);
    expect(won.run.carry.baseHp).toBeCloseTo(0.4 + ABYSS_BASE_MEND);
    expect(won.run.carry.units).toEqual([{ defId: 'u', hp: 0.5 }]);
    const lost = afterAbyssBattle({ ...won.run, floor: 7, awaitingRelic: false }, pool, { victory: false, carry: { baseHp: 0, units: [] } });
    expect(lost).toEqual({ kind: 'failed', cleared: 6 });
  });

  it('끝 보상: 돌파한 층이 많을수록 더 (25n + 2n²)', () => {
    expect(abyssBonus(0)).toBe(0);
    expect(abyssBonus(3)).toBe(93);
    expect(abyssBonus(10)).toBe(450);
    expect(abyssBonus(20)).toBe(1300);
    expect(abyssBonus(30)).toBe(2550);
  });

  it('최고 층은 사령관별·전체로 적고, 등반을 끝내면 보상을 받고 등반은 지워진다', () => {
    const save = freshSave();
    const run = startAbyss(pool, 3, 'nox', 'normal')!;
    let s = recordAbyssFloor({ ...save, abyss: run }, 'nox', 4);
    expect(s.records.abyssBest).toBe(4);
    expect(s.records.abyssBestBy).toEqual({ nox: 4 });
    s = recordAbyssFloor(s, 'vespa', 2);
    expect(s.records.abyssBest).toBe(4);
    expect(s.records.abyssBestBy).toEqual({ nox: 4, vespa: 2 });
    expect(recordAbyssFloor(s, 'nox', 3)).toBe(s);
    const c = closeAbyss({ ...s, abyss: { ...run, floor: 13 } }, 12);
    expect(c.bonus).toBe(abyssBonus(12));
    expect(c.save.abyss).toBeUndefined();
    expect(c.save.account.frontierData).toBe(s.account.frontierData + abyssBonus(12));
    expect(c.save.records.abyssRuns).toBe(1);
    expect(c.save.records.abyssBest).toBe(12);
    expect(c.save.records.abyssBestBy?.nox).toBe(12);
    // 칭호·테두리
    expect(abyssTierOf(9)).toBeNull();
    expect(abyssTierOf(12)?.title).toBe(ABYSS_TIERS[0].title);
    expect(abyssTierOf(20)?.floor).toBe(20);
    expect(abyssTierOf(45)?.floor).toBe(30);
  });

  it('10·20·30층 도전 과제는 층을 돌파한 그 판에 잡힌다', () => {
    const s = recordAbyssFloor(freshSave(), 'nox', 10);
    const r = applyBattleRecords(s, {
      missionId: 'siegeRing', victory: true, difficulty: 'normal', time: 300, kills: 10, baseHpRatio: 1, allBonus: false, daily: false, doctrine: false, endless: false,
      chapterMissions: {}, commanderIds: [], mainCommanderId: 'nox', noReward: false,
    });
    const ids = r.unlocked.map((a) => a.id);
    expect(ids).toContain('ach_abyss5');
    expect(ids).toContain('ach_abyss10');
    expect(ids).not.toContain('ach_abyss20');
    // 판이 끝나도 등반·원정 기록이 지워지지 않는다
    expect(r.save.records.abyssBest).toBe(10);
    const withExp = { ...s, records: { ...s.records, expeditionBest: 2 } };
    expect(applyBattleRecords(withExp, { missionId: 'x', victory: false, difficulty: 'normal', time: 1, kills: 0, baseHpRatio: 1, allBonus: false, daily: false, doctrine: false, endless: false,
      chapterMissions: {}, commanderIds: [], mainCommanderId: 'nox', noReward: false }).save.records.expeditionBest).toBe(2);
  });

  it('저장·이어 하기: 진행 중인 등반이 그대로 살아나고, 망가진 값은 고치거나 버린다', () => {
    const save = freshSave();
    const run: AbyssSave = { ...startAbyss(pool, 21, 'nox', 'hard')!, floor: 6, history: ['a', 'b'], relics: ['ar_edge', 'ar_edge', 'ar_heart'], awaitingRelic: true,
      carry: { baseHp: 0.62, units: [{ defId: 'u', hp: 0.4 }] } };
    const back = sanitizeSave(JSON.parse(JSON.stringify(recordAbyssFloor({ ...save, abyss: run }, 'nox', 5))));
    expect(back?.abyss).toEqual(run);
    expect(back?.records.abyssBestBy).toEqual({ nox: 5 });
    const fixed = sanitizeSave(JSON.parse(JSON.stringify({ ...save, abyss: { ...run, carry: { baseHp: 9, units: [{ defId: 'u', hp: -2 }, 5] }, difficulty: 'zzz' } })));
    expect(fixed?.abyss?.carry).toEqual({ baseHp: 1, units: [{ defId: 'u', hp: 0 }] });
    expect(fixed?.abyss?.difficulty).toBe('normal');
    expect(sanitizeSave(JSON.parse(JSON.stringify({ ...save, abyss: { ...run, floor: 0 } })))?.abyss).toBeUndefined();
    expect(sanitizeSave(JSON.parse(JSON.stringify({ ...save, abyss: { ...run, missionId: 3 } })))?.abyss).toBeUndefined();
  });

  it('두 기기 기록을 합치면 최고 층은 큰 쪽을 따른다', () => {
    const a = recordAbyssFloor(freshSave(), 'nox', 7);
    const b = recordAbyssFloor(recordAbyssFloor(freshSave(), 'nox', 3), 'vespa', 9);
    const m = mergeSaves(a, b, researchNodes);
    expect(m.records.abyssBest).toBe(9);
    expect(m.records.abyssBestBy).toEqual({ nox: 7, vespa: 9 });
  });

  it('유물 효과에 쓰는 병종·작전은 모두 실제로 있다', () => {
    expect(unitById.has('en_crusher')).toBe(true);
    expect(abyssRelicById.get('ar_repair')?.repeat).toBe(true);
  });
});
