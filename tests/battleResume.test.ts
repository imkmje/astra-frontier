/** 판 번호가 조금 올라가도 하던 전투를 이어 한다 */
import { describe, expect, it } from 'vitest';
import { unitById } from '../src/data/registry';
import { step } from '../src/engine/simulation';
import type { BattleState } from '../src/engine/types';
import { fillFrom, samePlay, stillOnRun } from '../src/store/battleSnapshot';
import { startBot } from './bot';

describe('하던 전투 이어 하기', () => {
  it('셋째 자리만 다르면 잇고, 앞 두 자리가 다르면 버린다', () => {
    expect(samePlay('5.198.3', '5.198.15')).toBe(true);
    expect(samePlay('5.197.9', '5.198.0')).toBe(false);
    expect(samePlay('4.198.1', '5.198.1')).toBe(false);
    expect(samePlay(undefined, '5.198.1')).toBe(false);
    expect(samePlay('', '')).toBe(false);
    expect(samePlay('5.198.17', '6.0.0')).toBe(true);
    expect(samePlay('5.197.9', '6.0.0')).toBe(false);
    expect(samePlay('6.0.1', '6.1.0')).toBe(false);
  });
  it('예전 판에 없던 칸은 새로 채우고, 하던 것은 그대로 두고, 사라진 병력은 뺀 뒤 계속 돌아간다', () => {
    const a = startBot({ missionId: 'firstSalvo', main: 'valkyrie07', deputy: 'logan' });
    for (let i = 0; i < 30 * 60; i++) step(a.s, a.ctx);
    const old = JSON.parse(JSON.stringify({ ...a.s, particles: [], sounds: [], floatTexts: [] })) as BattleState;
    const pt = Object.keys(old.points)[1]; delete old.points[pt];
    delete (old as Partial<BattleState>).timeline;
    const n = old.units.length; old.units.push({ ...structuredClone(old.units[0]), uid: 999999, defId: 'zz_gone' });
    const b = startBot({ missionId: 'firstSalvo', main: 'valkyrie07', deputy: 'logan' });
    const s = fillFrom(old, b.s, (id) => unitById.has(id));
    expect(s.time).toBeCloseTo(a.s.time); expect(s.resources).toEqual(old.resources);
    expect(s.units.length).toBe(n); expect(s.points[pt]).toBeDefined(); expect(Array.isArray(s.timeline)).toBe(true);
    for (let i = 0; i < 30 * 30; i++) step(s, b.ctx);
    expect(s.time).toBeGreaterThan(a.s.time + 25);
  });
  it('새로 시작한 도전에는 옛 전투의 승패를 적지 않는다', () => {
    const lo = { mainCommanderId: 'logan', deputyId: 'brix' } as never;
    const ab = { missionId: 'm1', loadout: lo, abyss: { floor: 4, seed: 7, relics: [] } };
    const run = { seed: 7, floor: 4, missionId: 'm1', history: [], relics: [], commanderId: 'logan', difficulty: 'normal', carry: { baseHp: 1, units: [] } } as never as { seed: number };
    expect(stillOnRun(ab, { abyss: run as never })).toBe(true);
    expect(stillOnRun(ab, { abyss: { ...run, seed: 8 } as never })).toBe(false);
    expect(stillOnRun(ab, { abyss: { ...run, floor: 1 } as never })).toBe(false);
    expect(stillOnRun(ab, {})).toBe(false);
    const fr = { missionId: 'm1', loadout: lo, frontier: { nodeId: 'a', kinds: {} } };
    const map = { seed: 1, nodes: [{ id: 'a', biome: '', missionId: 'm1' }], owned: [], signals: 3, difficulty: 'normal', battles: 0 };
    expect(stillOnRun(fr, { frontier: { ...map, target: 'a' } as never })).toBe(true);
    expect(stillOnRun(fr, { frontier: map as never })).toBe(false);
    const ex = { missionId: 'm1', loadout: lo, expedition: true };
    const exp = { seed: 1, missionIds: ['m0', 'm1'], stage: 1, commanderId: 'logan', difficulty: 'normal', carry: {}, picks: [] };
    expect(stillOnRun(ex, { expedition: exp as never })).toBe(true);
    expect(stillOnRun(ex, { expedition: { ...exp, stage: 0 } as never })).toBe(false);
    expect(stillOnRun({ missionId: 'm1', loadout: lo }, {})).toBe(true);
  });
});
