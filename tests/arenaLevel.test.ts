import { describe, expect, it } from 'vitest';
import { newRun, readRun } from '../src/arena/gates';
import { pointsOf } from '../src/arena/mastery';
import { GATE_FIRM, GATE_NORMAL, LEVELS, PAL, foeSkill, isLevel, levelNote, type ArenaState, type Level } from '../src/arena/rules';
import { sanitizeArenaLog } from '../src/store/arenaRecords';
import type { ArenaLog } from '../src/engine/types';

const ALL = Object.keys(LEVELS) as Level[], log = (g: Level): ArenaLog => ({ at: `2026-01-0${ALL.indexOf(g) + 1}T00:00:00.000Z`, m: 'arena_horizonRoad', c: 'velo', w: true, t: 600, k: 3, d: 1, s: 2, l: 9, g });
describe('난이도', () => {
  it('뒤로 갈수록 적이 빨라지고, 잘 맞히고, 아프다', () => {
    expect(ALL).toEqual(['easy', 'normal', 'firm', 'hard']);
    for (let i = 1; i < ALL.length; i++) { const p = LEVELS[ALL[i - 1]], q = LEVELS[ALL[i]]; expect(q.think).toBeLessThan(p.think); expect(q.wait).toBeLessThan(p.wait); expect(q.miss).toBeLessThan(p.miss); expect(q.dodge).toBeGreaterThan(p.dodge); expect(q.income).toBeGreaterThan(p.income); expect(q.dmg).toBeGreaterThan(p.dmg); expect(q.team).toBeGreaterThan(p.team); expect(pointsOf(log(ALL[i]))).toBeGreaterThan(pointsOf(log(ALL[i - 1]))); }
  });
  it('설명이 우리 편 동료에 견준 실제 솜씨와 맞는다', () => {
    const { normal, firm, hard } = LEVELS, near = (x: number, y: number) => Math.max(x, y) / Math.min(x, y);
    expect(normal.think).toBeGreaterThan(PAL.think * 1.5); expect(normal.wait).toBeGreaterThan(PAL.wait * 1.5); expect(normal.miss).toBeGreaterThan(PAL.miss * 1.5); // 서툴다
    for (const k of ['think', 'wait', 'dodge', 'miss', 'team'] as const) expect(near(firm[k], PAL[k]), k).toBeLessThan(1.25); // 동료만큼
    expect(hard.think).toBeLessThan(PAL.think); expect(hard.wait).toBeLessThan(PAL.wait); expect(hard.miss).toBeLessThan(PAL.miss); expect(hard.team).toBeGreaterThan(PAL.team); expect(hard.income).toBe(PAL.income); // 더 잘 싸운다. 골드는 똑같이 번다
  });
  it('조금 어려움은 골드와 피해가 아니라 솜씨로 어려워진다', () => { expect(LEVELS.firm.income).toBeLessThan(0.9); expect(LEVELS.firm.dmg).toBeLessThan(0.8); });
  it('관문의 「조금 어려움」은 보통과 한 판짜리 「조금 어려움」의 사이다', () => {
    const { normal, firm } = LEVELS; for (const k of ['think', 'wait', 'miss'] as const) { expect(GATE_FIRM[k], k).toBeLessThan(normal[k]); expect(GATE_FIRM[k], k).toBeGreaterThan(firm[k]); }
    const at = (gate: boolean, level: Level) => foeSkill({ level, heroes: [], ...(gate ? { gate: {} } : {}) } as unknown as ArenaState);
    expect(at(true, 'firm')).toBe(GATE_FIRM); expect(at(false, 'firm')).toBe(firm); for (const l of ['easy', 'hard'] as const) expect(at(true, l)).toBe(LEVELS[l]);
    expect(at(true, 'normal')).toBe(GATE_NORMAL); expect(at(false, 'normal')).toBe(normal); for (const k of ['think', 'wait', 'miss'] as const) expect(GATE_NORMAL[k], k).toBeGreaterThan(normal[k]); expect(GATE_NORMAL.dmg).toBeLessThan(normal.dmg); expect(GATE_NORMAL.income).toBeLessThan(normal.income);
    expect(levelNote('firm', true)).not.toBe(levelNote('firm', false)); expect(levelNote('hard', true)).toBe(LEVELS.hard.note);
  });
  it('어느 난이도의 판도 전적과 하던 관문에서 버려지지 않는다', () => {
    expect(sanitizeArenaLog(ALL.map(log))).toHaveLength(ALL.length); for (const g of ALL) expect(readRun(JSON.stringify(newRun('velo', g, 5)))?.level).toBe(g);
    expect(isLevel('constructor')).toBe(false); expect(isLevel(null)).toBe(false);
  });
});

import { plansFor, matesOf } from '../src/arena/gates';
import { castVoid } from '../src/arena/castwhy';
import { createArena } from '../src/arena/sim';
import { HERO_KEYS } from '../src/arena/heroes';
describe('같은 얼굴이 양쪽에 서지 않는다', () => {
  it('한 판과 연습 판의 적은 내 영웅을 뽑지 않는다', () => {
    for (let s = 0; s < 400; s++) { const hero = HERO_KEYS[s % HERO_KEYS.length], a = createArena({ hero, seed: s, practice: s % 5 === 0 }), foes = a.heroes.filter((h) => h.side === 'enemy').map((h) => h.def.key); expect(foes).toHaveLength(3); expect(new Set(foes).size).toBe(3); expect(foes).not.toContain(hero); }
  });
  it('관문의 적 열다섯에도 내 영웅이 없고, 바꿔 넣은 영웅은 동료나 다른 적과 겹치지 않는다', () => {
    let swapped = 0;
    for (let s = 1; s < 120; s++) for (const hero of [HERO_KEYS[s % HERO_KEYS.length], HERO_KEYS[(s * 7) % HERO_KEYS.length]]) {
      const p = plansFor(s * 977, hero), foes = p.flatMap((x) => x.foes); expect(foes).not.toContain(hero); expect(new Set(foes).size).toBe(15); for (const m of matesOf(s * 977, hero)) expect(foes).not.toContain(m); expect(plansFor(s * 977, hero)).toEqual(p);
    }
    for (const hero of HERO_KEYS) if (JSON.stringify(plansFor(4242, hero)) !== JSON.stringify(plansFor(4242, HERO_KEYS[0] === hero ? HERO_KEYS[1] : HERO_KEYS[0]))) swapped++;
    expect(swapped).toBeGreaterThan(0);
  });
  it('야누의 「층 바꾸기」는 곁에 적이 없어도 되묻지 않는다', () => {
    const a = createArena({ hero: 'janu', seed: 3 }), h = a.heroes[0]; h.level = 10; const i = h.def.skills.findIndex((s) => s.id === 'layer'); expect(i).toBeGreaterThanOrEqual(0); expect(castVoid(a, h, i)).toBe(false);
    const j = h.def.skills.findIndex((s) => s.id !== 'layer' && s.dmg > 0 && s.use !== 'dash'); if (j >= 0) expect(typeof castVoid(a, h, j)).toBe('boolean');
  });
});

describe('우리 편과 적이 같은 영웅을 뽑지 않는다', () => {
  it('씨앗을 바꿔 가며 만든 판에서 적 셋은 우리 편 셋과 겹치지 않는다', () => {
    for (let seed = 1; seed <= 80; seed++) {
      const a = createArena({ hero: 'velo', seed }), ours = a.heroes.filter((h) => h.side === 'player').map((h) => h.def.key);
      for (const h of a.heroes.filter((x) => x.side === 'enemy')) expect(ours).not.toContain(h.def.key);
    }
  });
});
