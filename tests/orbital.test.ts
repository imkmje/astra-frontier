/** 4.86 페이즈 2 기반: 궤도 포격 규칙 · 연합 본대 · 페이즈 묶음 */
import { describe, expect, it } from 'vitest';
import { missions, unitById } from '../src/data/registry';
import { PHASES, SIDE_CHAPTER, SPECIAL_CHAPTER, chapterOf, phaseOf } from '../src/data/chapters';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ORBITAL_WARN, RADAR_WARN_BONUS } from '../src/engine/orbital';
import type { MissionDef } from '../src/engine/types';

const front = missions.find((m) => m.id === 'endlessFront')!;
const OS = { start: 2, interval: 20, radius: 90, damage: 300 };
const mission: MissionDef = { ...front, orbitalStrike: { ...OS, spotterUnitId: 'un_spotter' } };
const run = (s: ReturnType<typeof createBattle>['state'], ctx: ReturnType<typeof createBattle>['ctx'], sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
function battle(m: MissionDef = mission) {
  const { state: s, ctx } = createBattle({ mission: m, loadout: { mainCommanderId: 'borea', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20 });
  s.units = s.units.filter((u) => u.stats.moveSpeed === 0);
  (s as { waves?: unknown[] }).waves = [];
  return { s, ctx };
}
const strikes = (s: ReturnType<typeof createBattle>['state']) => s.effects.filter((e) => !e.done && e.side === 'enemy' && e.effect.kind === 'damageArea');

describe('궤도 포격 (4.86)', () => {
  it('뭉친 병력 위에 예고 원을 띄우고, 예고 시간이 지나야 터진다', () => {
    const { s, ctx } = battle({ ...front, orbitalStrike: OS });
    const pack = [0, 1, 2, 3].map((i) => spawnUnit(s, 'bor_rifle', 'player', 'player', { x: 1500 + i * 12, y: 700 })!);
    for (const u of pack) u.stats.moveSpeed = 0;
    run(s, ctx, OS.start + 0.2);
    const fx = strikes(s);
    expect(fx.length).toBe(1);
    expect(fx[0].effect.kind === 'damageArea' && fx[0].effect.delay).toBe(ORBITAL_WARN);
    expect(Math.hypot(fx[0].pos.x - 1518, fx[0].pos.y - 700)).toBeLessThan(40);
    const hp0 = pack[0].hp;
    run(s, ctx, ORBITAL_WARN - 0.5);
    expect(pack[0].hp).toBe(hp0);
    run(s, ctx, 1);
    expect(pack.every((u) => u.hp < hp0 || u.hp <= 0)).toBe(true);
  });

  it('예고 원 밖으로 피한 병력은 맞지 않는다', () => {
    const { s, ctx } = battle({ ...front, orbitalStrike: OS });
    const pack = [0, 1, 2, 3].map((i) => spawnUnit(s, 'bor_rifle', 'player', 'player', { x: 1500 + i * 12, y: 700 })!);
    run(s, ctx, OS.start + 0.2);
    for (const u of pack) u.pos = { x: u.pos.x, y: u.pos.y + 300 };
    const hp0 = pack.map((u) => u.hp);
    run(s, ctx, ORBITAL_WARN + 0.5);
    pack.forEach((u, i) => expect(u.hp).toBe(hp0[i]));
  });

  it('궤도 레이더를 가지면 예고가 길어진다', () => {
    const { s, ctx } = battle({ ...front, orbitalStrike: OS });
    const radar = front.map.points.find((p) => p.relic === 'radar')!;
    s.points[radar.id].owner = 'player';
    for (let i = 0; i < 4; i++) spawnUnit(s, 'bor_rifle', 'player', 'player', { x: 1500 + i * 12, y: 700 });
    run(s, ctx, OS.start + 0.2);
    const fx = strikes(s).find((e) => e.effect.kind === 'damageArea' && e.effect.delay! >= ORBITAL_WARN)!;
    expect(fx.effect.kind === 'damageArea' && fx.effect.delay).toBe(ORBITAL_WARN + RADAR_WARN_BONUS);
  });

  it('궤도 관측병이 살아 있으면 다음 포격이 더 빨리 온다', () => {
    const a = battle(), b = battle();
    for (const { s } of [a, b]) for (let i = 0; i < 4; i++) spawnUnit(s, 'bor_rifle', 'player', 'player', { x: 1500 + i * 12, y: 700 });
    spawnUnit(b.s, 'un_spotter', 'enemy', 'enemyAI', { x: 200, y: 200 }, { type: 'idle' });
    run(a.s, a.ctx, OS.start + 0.2); run(b.s, b.ctx, OS.start + 0.2);
    expect(b.s.orbitalNext! - b.s.time).toBeLessThan(a.s.orbitalNext! - a.s.time - 5);
  });

  it('궤도 포격이 없는 작전에서는 아무 일도 없다', () => {
    const { s, ctx } = battle(front);
    for (let i = 0; i < 4; i++) spawnUnit(s, 'bor_rifle', 'player', 'player', { x: 1500 + i * 12, y: 700 });
    run(s, ctx, 10);
    expect(s.orbitalNext).toBeUndefined();
  });
});

describe('연합 본대 · 페이즈 (4.86)', () => {
  it('연합 본대 병종이 모두 등록되어 있고 기계·보병으로 그려진다', () => {
    for (const id of ['un_rifle', 'un_walker', 'un_howitzer', 'un_gunship', 'un_spotter']) {
      const d = unitById.get(id)!;
      expect(d, id).toBeTruthy();
      expect(d.side).toBe('enemy');
      expect(d.tags.some((t) => ['infantry', 'mech', 'vehicle', 'air'].includes(t))).toBe(true);
    }
  });

  it('이야기 장은 모두 한 페이즈에 속하고, 특수 작전은 페이즈 밖에 있다', () => {
    const story = missions.filter((m) => m.mode !== 'endless');
    for (const m of story) {
      const ch = chapterOf(m);
      if (ch === SPECIAL_CHAPTER || ch === SIDE_CHAPTER) expect(phaseOf(ch)).toBeUndefined();
      else expect(phaseOf(ch), `${m.id} ${ch}장`).toBeTruthy();
    }
    expect(PHASES[0].chapters).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(PHASES[1].chapters).toEqual([8, 9, 10, 11, 12]);
  });
});
