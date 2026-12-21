/* 우르샤 교리 — 진창 깔기 · 끌어당기는 손 · 떠도는 촉수 (교리가 없으면 붙잡힘 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { useMechanicAt } from '../src/engine/mechanics';
import { MIRE_R, MIRE_SLOW, ROAM_BIND, ROAM_WAIT, ursDoctrine } from '../src/engine/urshaDoc';
import { missions, commanderById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'ursha', doctrineId: doc } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 500, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const mute = { stat: 'attackDamage' as const, op: 'mul' as const, value: -1 };
const foe = (s: BattleState, x: number, y: number, hp = 5000, move = false): UnitState => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, mute, ...(move ? [] : [{ stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }])]);
  u.hp = u.stats.maxHp; return u;
};
const mine = (s: BattleState, id: string, x: number, y: number, quiet = false): UnitState => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  if (quiet) keyedBuff(s, u, 'q', 1e6, [mute]);
  return u;
};
/** 같은 적을 같은 병력이 쳐서 깎은 체력 (붙잡힘 비교용) */
function slowedHit(doc?: string): number {
  const { s, ctx, at } = setup(doc);
  mine(s, 'urs_tendril', at.x, at.y);
  const e = foe(s, at.x + 90, at.y);
  e.slowFactor = 0.5; e.slowUntil = 1e9;
  run(s, ctx, 3);
  return e.stats.maxHp - e.hp;
}

describe('우르샤 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 붙잡힘 대신이고 붙잡힘 피해가 없다', () => {
    const c = commanderById.get('ursha')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['urs_docMire', 'urs_docReach', 'urs_docCrush']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['진창 깔기 교리', '끌어당기는 손 교리', '떠도는 촉수 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) {
      expect(d.description.startsWith('붙잡힘 대신:'), d.id).toBe(true);
      expect(d.modifiers.some((m) => m.stat === 'shatter'), d.id).toBe(false);
    }
  });

  it('교리 없음: 느려진 적에게 더 세고, 진창도 끌기도 없다', () => {
    const base = slowedHit();
    expect(base).toBeGreaterThan(slowedHit('urs_docMire') * 1.15);
    const { s, ctx, at } = setup();
    expect(ursDoctrine(s)).toBeNull();
    mine(s, 'urs_tendril', at.x, at.y, true);
    const e = foe(s, at.x + 60, at.y, 5000, true);
    e.order = { type: 'move', pos: { x: at.x + 400, y: at.y } } as never;
    run(s, ctx, 3);
    expect(e.slowFactor === 1 || e.slowUntil <= s.time).toBe(true);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('urs_docCrush', 10);
    expect(ursDoctrine(s)).toBeNull();
  });

  it('진창 깔기: 가만히 선 병력 발밑의 적이 느려지고, 움직이는 병력 곁은 그렇지 않다', () => {
    const { s, ctx, at } = setup('urs_docMire');
    expect(ursDoctrine(s)).toBe('mire');
    const u = mine(s, 'urs_bog', at.x, at.y, true);
    run(s, ctx, 2);
    expect(u.stillFor).toBeGreaterThan(1.5);
    const e = foe(s, at.x + MIRE_R - 10, at.y, 5000, true);
    const far = foe(s, at.x + MIRE_R + 120, at.y, 5000, true);
    run(s, ctx, 0.5);
    expect(e.slowUntil).toBeGreaterThan(s.time);
    expect(e.slowFactor).toBeCloseTo(1 - MIRE_SLOW, 5);
    expect(far.slowUntil <= s.time || far.slowFactor === 1).toBe(true);
  });

  it('끌어당기는 손: 맞은 적이 친 병력 쪽으로 끌려온다 (교리가 없으면 그대로)', () => {
    const gap = (doc?: string) => {
      const { s, ctx, at } = setup(doc);
      mine(s, 'urs_inker', at.x, at.y);
      const e = foe(s, at.x + 220, at.y, 5000, true);
      keyedBuff(s, e, 'crawl', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.97 }]); // 거의 서 있다 (움직일 수는 있어야 끌린다)
      run(s, ctx, 3);
      return e.pos.x - at.x;
    };
    const plain = gap();
    const pulled = gap('urs_docReach');
    expect(plain).toBeGreaterThan(215);
    expect(pulled).toBeLessThan(plain - 30);
  });

  it('떠도는 촉수: 감은 적이 풀리면 땅속으로 옮겨 다른 큰 적을 감는다', () => {
    const { s, ctx, at } = setup('urs_docCrush');
    mine(s, 'urs_tendril', at.x - 300, at.y, true);
    const p = { x: at.x + 100, y: at.y };
    const a = foe(s, p.x + 20, p.y, 9000);
    const b = foe(s, p.x + 320, p.y + 60, 6000);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, p).ok).toBe(true);
    const t = s.units.find((u) => u.defId === 'urs_tentacle' && u.hp > 0)!;
    expect(t.targetUid).toBe(a.uid);
    const from = { ...t.pos };
    run(s, ctx, 4 + ROAM_WAIT + 0.6);
    expect(t.ursHops).toBe(1);
    expect(t.targetUid).toBe(b.uid);
    expect(Math.hypot(t.pos.x - b.pos.x, t.pos.y - b.pos.y)).toBeLessThan(120);
    expect(Math.hypot(t.pos.x - from.x, t.pos.y - from.y)).toBeGreaterThan(150);
    expect(b.slowFactor).toBe(0);
    expect(b.slowUntil).toBeGreaterThan(s.time + ROAM_BIND - 1.5);
  });

  it('교리가 없으면 촉수는 제자리에 머문다', () => {
    const { s, ctx, at } = setup();
    const p = { x: at.x + 100, y: at.y };
    mine(s, 'urs_tendril', at.x - 300, at.y, true);
    foe(s, p.x + 20, p.y, 9000); foe(s, p.x + 320, p.y + 60, 6000);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, p).ok).toBe(true);
    const t = s.units.find((u) => u.defId === 'urs_tentacle' && u.hp > 0)!;
    const from = { ...t.pos };
    run(s, ctx, 7);
    expect(t.ursHops ?? 0).toBe(0);
    expect(Math.hypot(t.pos.x - from.x, t.pos.y - from.y)).toBeLessThan(30);
  });
});
