/** 5.132 포격 피하기 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { commandMove, createBattle, step } from '../src/engine/simulation';
import { startEffect } from '../src/engine/effects';
import { spawnUnit } from '../src/engine/spawn';
import { commandDodge, strikeAlarmOf } from '../src/engine/dodge';
import type { UnitState } from '../src/engine/types';

const front = missions.find((m) => m.id === 'endlessFront')!;
const AT = { x: 1518, y: 700 };
function battle(ally = false) {
  const { state: s, ctx } = createBattle({ mission: front, loadout: { mainCommanderId: 'borea', deputyId: 'dp_hana', ...(ally ? { allyId: 'logan' } : {}) }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20, allyLevel: 10 });
  s.units = s.units.filter((u) => u.stats.moveSpeed === 0);
  (s as { waves?: unknown[] }).waves = [];
  const run = (sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
  const strike = () => startEffect(s, { kind: 'damageArea', radius: 95, damage: 300, delay: 3 }, 'enemy', { ...AT }, 0, 1);
  return { s, ctx, run, strike };
}
const pack = (b: ReturnType<typeof battle>, who: 'player' | 'allyAI' = 'player') =>
  [0, 1, 2, 3].map((i) => spawnUnit(b.s, 'bor_rifle', 'player', who, { x: 1500 + i * 12, y: 700 })!);
const away = (u: UnitState) => Math.hypot(u.pos.x - AT.x, u.pos.y - AT.y);

describe('포격 피하기 (5.132)', () => {
  it('위험한 병력이 있을 때만 경보가 뜬다', () => {
    const b = battle();
    b.strike();
    expect(strikeAlarmOf(b.s)).toBeNull();
    pack(b);
    expect(strikeAlarmOf(b.s)).toMatchObject({ count: 4, left: 3 });
  });

  it('1초 뒤 눌러도 다치지 않고, 포격이 끝나면 제자리로 돌아온다', () => {
    const b = battle(), us = pack(b);
    b.run(0.5);
    b.strike(); b.run(1);
    const hp = us.map((u) => u.hp);
    expect(commandDodge(b.s, b.ctx)).toBe(4);
    expect(strikeAlarmOf(b.s)).toBeNull();
    b.run(2.1);
    us.forEach((u, i) => expect(u.hp).toBeGreaterThanOrEqual(hp[i]));
    b.run(5);
    us.forEach((u) => expect(away(u)).toBeLessThan(95));
  });

  it('누르지 않으면 맞는다', () => {
    const b = battle(), us = pack(b), hp = us.map((u) => u.hp);
    b.strike(); b.run(3.2);
    us.forEach((u, i) => expect(u.hp).toBeLessThan(hp[i]));
  });

  it('피한 뒤 하던 명령을 잇고, 도중에 새 명령을 받으면 그 명령을 따른다', () => {
    const b = battle(), us = pack(b);
    commandMove(b.s, us.map((u) => u.uid), { x: 2200, y: 700 }, true);
    const first = us[0].order;
    b.strike(); commandDodge(b.s, b.ctx);
    commandMove(b.s, [us[1].uid], { x: 900, y: 700 }, false);
    b.run(3.4);
    expect(us[0].order).toBe(first);
    expect(us[1].order).toMatchObject({ type: 'move' });
    expect(us[1].pos.x).toBeLessThan(1500);
  });

  it('AI 아군은 스스로 피하고, 내 병력은 누르기 전에는 움직이지 않는다', () => {
    const b = battle(true), ally = pack(b, 'allyAI'), mine = pack(b);
    const ha = ally.map((u) => u.hp), hm = mine.map((u) => u.hp);
    b.strike(); b.run(3.2);
    ally.forEach((u, i) => expect(u.hp).toBeGreaterThanOrEqual(ha[i]));
    mine.forEach((u, i) => expect(u.hp).toBeLessThan(hm[i]));
  });
});
