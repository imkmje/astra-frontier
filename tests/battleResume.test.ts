/** 판 번호가 조금 올라가도 하던 전투를 이어 한다 */
import { describe, expect, it } from 'vitest';
import { unitById } from '../src/data/registry';
import { step } from '../src/engine/simulation';
import type { BattleState } from '../src/engine/types';
import { fillFrom, samePlay } from '../src/store/battleSnapshot';
import { startBot } from './bot';

describe('하던 전투 이어 하기', () => {
  it('셋째 자리만 다르면 잇고, 앞 두 자리가 다르면 버린다', () => {
    expect(samePlay('5.198.3', '5.198.15')).toBe(true);
    expect(samePlay('5.197.9', '5.198.0')).toBe(false);
    expect(samePlay('4.198.1', '5.198.1')).toBe(false);
    expect(samePlay(undefined, '5.198.1')).toBe(false);
    expect(samePlay('', '')).toBe(false);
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
});
