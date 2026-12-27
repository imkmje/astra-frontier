import { describe, expect, it } from 'vitest';
import type { ArenaLog } from '../src/engine/types';
import { HERO_KEYS } from '../src/arena/heroes';
import { CHALLENGES, FEATS, STEPS_AT, TIERS, TOP, doneIds, gainOf, masteryFrom, masteryOf, pointsOf } from '../src/arena/mastery';
import { mergeArenaLogs, sanitizeArenaLog } from '../src/store/arenaRecords';
import { createArena, stepArena } from '../src/arena/sim';
import { bodyOf, hurt } from '../src/arena/rules';
import { logOf } from '../src/arena/record';

const log = (n: number, o: Partial<ArenaLog> = {}): ArenaLog => ({ at: new Date(1.8e12 + n * 1000).toISOString(), m: 'arena_horizonRoad', c: 'velo', w: true, t: 600, k: 3, d: 2, s: 4, l: 9, ...o });

describe('숙련도', () => {
  it('단계가 점수대로 오르고 끝에서 멈춘다', () => {
    STEPS_AT.forEach((p, i) => { expect(masteryFrom(p).step).toBe(i + 1); if (p) expect(masteryFrom(p - 1).step).toBe(i); });
    expect(masteryFrom(99999)).toMatchObject({ step: TOP, fill: 1, left: 0 }); expect(masteryFrom(0).tier).toBe(TIERS[0]); expect(masteryFrom(99999).tier).toBe(TIERS[TIERS.length - 1]);
  });
  it('이기거나 어려울수록 더 오르고, 제 영웅의 판만 센다', () => {
    expect(pointsOf(log(1))).toBeGreaterThan(pointsOf(log(1, { w: false }))); expect(pointsOf(log(1, { g: 'hard' }))).toBeGreaterThan(pointsOf(log(1))); expect(pointsOf(log(1, { g: 'easy' }))).toBeLessThan(pointsOf(log(1)));
    expect(masteryOf([log(1), log(2, { c: 'ion' })], 'velo').points).toBe(pointsOf(log(1)));
  });
});
describe('도전 과제', () => {
  it('이름표가 겹치지 않고, 한 판도 없으면 이룬 것이 없다', () => { expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(CHALLENGES.length); expect(new Set(CHALLENGES.map((c) => c.name)).size).toBe(CHALLENGES.length); expect(doneIds([]).size).toBe(0); });
  it('이어 이긴 판은 순서대로 센다', () => { const l = [log(4), log(1), log(3), log(2, { w: false })]; expect(doneIds(l).has('row3')).toBe(false); expect(doneIds([...l, log(5)]).has('row3')).toBe(true); });
  it('모든 과제를 이룰 수 있다', () => {
    const many = Array.from({ length: HERO_KEYS.length }, (_, i) => log(i, { c: HERO_KEYS[i % HERO_KEYS.length], g: 'hard', m: ['arena_sylvanCross', 'arena_horizonRoad', 'arena_glaciaDelta', 'arena_stellarBridge', 'arena_solisSquare'][i % 5], t: 500, k: 12, s: 12, d: 0, x: [...FEATS] })), solo = Array.from({ length: 60 }, (_, i) => log(100 + i, { g: 'hard' }));
    expect(CHALLENGES.filter((c) => !doneIds([...many, ...solo, ...['blitz', 'storm', 'duel'].map((r, i) => log(200 + i, { r, w: true })), ...HERO_KEYS.slice(0, 5).map((c, i) => log(300 + i, { r: 'gate', c, w: true, q: { n: 5, day: `2026-01-0${i + 1}` } }))]).has(c.id)).map((c) => c.id)).toEqual([]);
  });
  it('새로 이룬 것만 알려 준다', () => { expect(gainOf([], log(1)).fresh.map((c) => c.id)).toContain('win1'); expect(gainOf([log(1)], log(2)).fresh.map((c) => c.id)).not.toContain('win1'); });
  it('전적에 적은 일이 저장과 합치기를 지나도 남고, 이상한 값은 걸러진다', () => {
    const l = log(1, { x: ['giant'] }); expect(sanitizeArenaLog(JSON.parse(JSON.stringify([l])))).toEqual([l]); expect(mergeArenaLogs([l], [])[0].x).toEqual(['giant']); expect(sanitizeArenaLog([{ ...l, x: 'giant' }])).toEqual([]);
  });
  it('판 안에서 한 일이 적힌다: 이어 쓰러뜨리기, 첫 처치', () => {
    const a = createArena({ hero: 'velo', seed: 9 }); for (const h of a.heroes) h.ai = false; for (let i = 0; i < 30; i++) stepArena(a);
    const by = { hero: 0, uid: null }; for (const i of [3, 4]) hurt(a, bodyOf(a, a.heroes[i])!, 1e6, by); expect([...a.deeds.got].sort()).toEqual(['double', 'first']);
    a.b.time += 11; hurt(a, bodyOf(a, a.heroes[5])!, 1e6, by); expect(a.deeds.got.has('triple')).toBe(false);
    expect(logOf(a).x).toEqual(expect.arrayContaining(['first', 'double']));
  });
});
