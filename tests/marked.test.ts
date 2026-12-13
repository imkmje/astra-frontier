/** 4.77 표적 지휘관: 20레벨 사령관의 어려운 전장 */
import { describe, expect, it } from 'vitest';
import { enemyUnits, missions, unitById as byId } from '../src/data/registry';
import { createBattle, forecastWaves, makeElite, waveSchedule } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ELITE_TWO_AT, MARKED_LEVEL, markedEligible, markedEnemyMods, markedWaveMods } from '../src/data/marked';
import { applyBattleRecords } from '../src/store/records';
import { sanitizeSave } from '../src/store/saveManager';
import { commanders } from '../src/data/registry';
import type { WaveDef } from '../src/engine/types';

const story = missions.find((m) => m.mode !== 'endless' && m.order === 2)!;
const tutorial = missions.find((m) => m.order === 1)!;

describe('표적 지휘관 (4.77)', () => {
  it('20레벨부터, 첫 작전(튜토리얼)은 빼고 걸린다', () => {
    expect(markedEligible(MARKED_LEVEL - 1, story)).toBe(false);
    expect(markedEligible(MARKED_LEVEL, story)).toBe(true);
    expect(markedEligible(MARKED_LEVEL, tutorial)).toBe(false);
  });

  it('공세 배율은 작전 변수 배율과 곱해진다', () => {
    expect(markedWaveMods()).toEqual({ count: 1.35, time: 0.85 });
    const m = markedWaveMods({ count: 1.2, time: 0.9 });
    expect(m.count).toBeCloseTo(1.62);
    expect(m.time).toBeCloseTo(0.765);
  });

  it('공세마다 가장 단단한 병종이 정예로 붙는다 (많으면 2기)', () => {
    const w = story.waves.find((x) => x.groups.length >= 1)!;
    const plain = waveSchedule(w);
    const marked = waveSchedule(w, 1, true);
    const extra = marked.filter((e) => e.elite);
    expect(extra.length).toBe(plain.length > ELITE_TWO_AT ? 2 : 1);
    const hpOf = (id: string) => byId.get(id)!.stats.maxHp;
    const top = Math.max(...w.groups.map((g) => byId.get(g.unitId)!).filter((d) => !d.tags.includes('boss') && !d.tags.includes('structure')).map((d) => d.stats.maxHp));
    expect(hpOf(extra[0].unitId)).toBe(top);
    // 큰 공세는 2기
    const big: WaveDef = { ...w, groups: [{ ...w.groups[0], count: ELITE_TWO_AT + 1 }] };
    expect(waveSchedule(big, 1, true).filter((e) => e.elite)).toHaveLength(2);
  });

  it('정예는 체력 +50%, 공격력 +20%, 표시가 붙는다', () => {
    const { state } = createBattle({ mission: { ...story, waves: [] }, loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20, seed: 3 });
    const id = story.waves[0].groups[0].unitId;
    const a = spawnUnit(state, id, 'enemy', 'enemyAI', { x: 100, y: 100 })!;
    const b = spawnUnit(state, id, 'enemy', 'enemyAI', { x: 120, y: 100 })!;
    makeElite(state, b);
    expect(b.elite).toBe(true);
    expect(b.stats.maxHp).toBeCloseTo(a.stats.maxHp * 1.5, 0);
    expect(b.hp).toBe(b.stats.maxHp);
    expect(b.stats.attackDamage).toBeCloseTo(a.stats.attackDamage * 1.2, 1);
  });

  it('적 체력이 오르고 보스는 더 오른다, 공세 예고에 ◆', () => {
    const base = { mission: story, loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20, seed: 3 };
    const n = createBattle(base);
    const m = createBattle({ ...base, marked: true, waveMods: markedWaveMods(), extraModifiers: { player: [], enemyAI: markedEnemyMods() } });
    const id = story.waves[0].groups[0].unitId;
    const un = spawnUnit(n.state, id, 'enemy', 'enemyAI', { x: 100, y: 100 })!;
    const um = spawnUnit(m.state, id, 'enemy', 'enemyAI', { x: 100, y: 100 })!;
    expect(um.stats.maxHp / un.stats.maxHp).toBeCloseTo(1.15, 2);
    const boss = enemyUnits.find((u) => u.tags.includes('boss'))!;
    const bn = spawnUnit(n.state, boss.id, 'enemy', 'enemyAI', { x: 100, y: 100 })!;
    const bm = spawnUnit(m.state, boss.id, 'enemy', 'enemyAI', { x: 100, y: 100 })!;
    const r = bm.stats.maxHp / bn.stats.maxHp;
    expect(r).toBeGreaterThan(1.2);
    expect(r).toBeLessThan(1.3);
    expect(forecastWaves(m.state, m.ctx)[0]?.label.endsWith('◆')).toBe(true);
    expect(forecastWaves(n.state, n.ctx)[0]?.label.endsWith('◆')).toBe(false);
  });

  it('이기면 그 사령관의 표적 승리가 쌓이고 저장을 거쳐도 남는다', () => {
    const facts = { missionId: story.id, victory: true, difficulty: 'normal' as const, time: 600, kills: 40, baseHpRatio: 0.8, allBonus: false,
      daily: false, doctrine: false, endless: false, chapterMissions: {}, commanderIds: commanders.map((c) => c.id), mainCommanderId: 'borea', noReward: false };
    let s = sanitizeSave({});
    s = applyBattleRecords(s, { ...facts, marked: true }).save;
    s = applyBattleRecords(s, { ...facts, marked: true }).save;
    s = applyBattleRecords(s, { ...facts, marked: false }).save;
    s = applyBattleRecords(s, { ...facts, marked: true, victory: false }).save;
    expect(s.records.markedWinsBy).toEqual({ borea: 2 });
    expect(sanitizeSave(JSON.parse(JSON.stringify(s))).records.markedWinsBy).toEqual({ borea: 2 });
  });

  it('표적 승리 도전 과제: 첫 승리 · 사령관 셋', () => {
    const facts = { missionId: story.id, victory: true, difficulty: 'normal' as const, time: 600, kills: 40, baseHpRatio: 0.8, allBonus: false,
      daily: false, doctrine: false, endless: false, chapterMissions: {}, commanderIds: commanders.map((c) => c.id), noReward: false, marked: true };
    let s = sanitizeSave({});
    const a = applyBattleRecords(s, { ...facts, mainCommanderId: 'borea' });
    expect(a.unlocked.map((u) => u.id)).toContain('ach_marked1');
    s = a.save;
    s = applyBattleRecords(s, { ...facts, mainCommanderId: 'skadi' }).save;
    const c = applyBattleRecords(s, { ...facts, mainCommanderId: 'logan' });
    expect(c.unlocked.map((u) => u.id)).toContain('ach_marked3cmd');
  });
});
