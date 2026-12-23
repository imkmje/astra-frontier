/* 베일 교리 — 후송 관문 · 집결 도약 · 수호기 관문. 교리가 없으면 접힌 걸음과 평범한 위상 관문 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { baseGate, mstate, useMechanicAt } from '../src/engine/mechanics';
import { keyedBuff } from '../src/engine/fear';
import { LEAP_DMG, LEAP_RECHARGE, MEND_DONE, MEND_MAX, WARDEN_GUARD, vlDoctrine } from '../src/engine/veilDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'veil', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#7ff0ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  step(s, ctx);
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 700, y: base.pos.y };
  return { s, ctx, at, base, home: baseGate(ctx) };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const foe = (s: BattleState, x: number, y: number, hp = 2000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.99 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const mine = (s: BattleState, id: string, p: { x: number; y: number }, quiet = true) => {
  const u = spawnUnit(s, id, 'player', 'player', p, { type: 'idle' })!;
  if (quiet) keyedBuff(s, u, 'quiet', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]);
  return u;
};
const gate = (s: BattleState, ctx: Ctx, p: { x: number; y: number }) => { mstate(s).charge = 1; return useMechanicAt(s, ctx, p); };

describe('베일 교리', () => {
  it('교리 없음: 접힌 걸음, 먼 곳으로 가는 병력은 관문을 건너 공격 속도가 빨라진다', () => {
    const { s, ctx, at, home } = setup();
    expect(vlDoctrine(s)).toBeNull();
    mine(s, 'vel_lancer', { x: at.x - 50, y: at.y });
    expect(gate(s, ctx, at).ok).toBe(true);
    const u = mine(s, 'vel_lancer', { x: home.x, y: home.y + 120 });
    const cd0 = u.stats.attackCooldown;
    u.order = { type: 'move', pos: { x: at.x + 200, y: at.y } };
    run(s, ctx, 2.5);
    expect(d(u.pos, at)).toBeLessThan(260);
    expect(u.stats.attackCooldown).toBeLessThan(cd0);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(vlDoctrine(setup('vel_docMirage', 14).s)).toBeNull();
    expect(vlDoctrine(setup('vel_docMirage', 15).s)).toBe('warden');
  });

  it('후송 관문: 앞 관문 곁에서 크게 다친 병력이 기지 관문 속에서 회복하고 다시 나간다', () => {
    const { s, ctx, at, home } = setup('vel_docShear');
    expect(vlDoctrine(s)).toBe('mend');
    mine(s, 'vel_lancer', { x: at.x - 50, y: at.y });
    expect(gate(s, ctx, at).ok).toBe(true);
    const u = mine(s, 'vel_warden', { x: at.x + 60, y: at.y });
    u.hp = u.stats.maxHp * 0.2;
    step(s, ctx);
    expect(u.vlMend).toBe(true);
    expect(d(u.pos, home)).toBeLessThan(120);
    const e = foe(s, u.pos.x + 30, u.pos.y);
    void e;
    const hp = u.hp;
    run(s, ctx, 2);
    expect(u.hp).toBeGreaterThan(hp + u.stats.maxHp * 0.035);
    expect(u.vlMend).toBe(true);
    run(s, ctx, 35);
    expect(u.vlMend).toBeUndefined();
    expect(u.hp).toBeGreaterThanOrEqual(u.stats.maxHp * MEND_DONE - 1);
    expect(d(u.pos, at)).toBeLessThan(120);
    // 한 병력은 50초에 한 번만 물러난다
    u.hp = u.stats.maxHp * 0.15;
    step(s, ctx);
    expect(u.vlMend).toBeUndefined();
    u.hp = u.stats.maxHp;
    // 관문을 건너도 공격 속도는 그대로
    const w = mine(s, 'vel_lancer', { x: home.x, y: home.y + 120 });
    const cd0 = w.stats.attackCooldown;
    w.order = { type: 'move', pos: { x: at.x + 200, y: at.y } };
    run(s, ctx, 2.5);
    expect(d(w.pos, at)).toBeLessThan(260);
    expect(w.stats.attackCooldown).toBe(cd0);
  });

  it('후송 관문: 관문 속에는 한꺼번에 4기까지', () => {
    const { s, ctx, at } = setup('vel_docShear');
    mine(s, 'vel_lancer', { x: at.x - 50, y: at.y });
    expect(gate(s, ctx, at).ok).toBe(true);
    const hurt = [0, 1, 2, 3, 4, 5].map((i) => { const u = mine(s, 'vel_lancer', { x: at.x + 40, y: at.y + i * 20 - 50 }); u.hp = u.stats.maxHp * 0.1; return u; });
    step(s, ctx);
    expect(hurt.filter((u) => u.vlMend).length).toBe(MEND_MAX);
  });

  it('집결 도약: 걸어서 건너지 않고, 관문을 세우는 순간 먼 병력이 모두 건너간다', () => {
    const { s, ctx, at, home } = setup('vel_docVeil');
    expect(vlDoctrine(s)).toBe('leap');
    mine(s, 'vel_lancer', { x: at.x - 50, y: at.y });
    const far = [0, 1, 2].map((i) => mine(s, 'vel_lancer', { x: home.x + 10, y: home.y + i * 20 }));
    const busy = mine(s, 'vel_skimmer', { x: home.x, y: home.y - 420 });
    foe(s, busy.pos.x + 60, busy.pos.y, 9000); // 싸우는 병력은 남는다
    const hit = foe(s, at.x + 60, at.y, 2000);
    expect(gate(s, ctx, at).ok).toBe(true);
    for (const u of far) expect(d(u.pos, at)).toBeLessThan(140);
    expect(d(busy.pos, at)).toBeGreaterThan(400);
    expect(hit.stats.maxHp - hit.hp).toBeGreaterThanOrEqual(LEAP_DMG * 0.5);
    // 나중에 기지 관문에 선 병력은 걸어서 건너지 않는다
    const late = mine(s, 'vel_lancer', { x: home.x, y: home.y + 120 });
    late.order = { type: 'move', pos: { x: at.x + 200, y: at.y } };
    run(s, ctx, 2.5);
    expect(d(late.pos, at)).toBeGreaterThan(350);
    // 충전이 느리다
    mstate(s).charge = 0;
    run(s, ctx, 22);
    expect(mstate(s).charge).toBeLessThan(1);
    expect(mstate(s).charge).toBeCloseTo(22 / (22 * LEAP_RECHARGE), 1);
  });

  it('수호기 관문: 앞 관문이 수호기를 따라 움직이고, 수호기가 없으면 없다', () => {
    const { s, ctx, at, home } = setup('vel_docMirage');
    expect(vlDoctrine(s)).toBe('warden');
    run(s, ctx, 0.1);
    expect(mstate(s).gates?.length).toBe(1);
    const w = mine(s, 'vel_warden', { ...at });
    const t0 = w.stats.damageTaken ?? 1;
    run(s, ctx, 0.5);
    expect(mstate(s).gates?.length).toBe(2);
    expect(d(mstate(s).gates![1], w.pos)).toBeLessThan(1);
    expect(w.stats.damageTaken ?? 1).toBeCloseTo(t0 * (1 - WARDEN_GUARD), 3);
    // 땅에 세우지 않는다: 수호기가 없는 곳을 누르면 안 된다
    mine(s, 'vel_lancer', { x: at.x - 900, y: at.y + 300 });
    expect(gate(s, ctx, { x: at.x - 900, y: at.y + 300 }).ok).toBe(false);
    // 수호기가 걸어가면 관문도 간다
    w.order = { type: 'move', pos: { x: at.x + 150, y: at.y + 100 } };
    run(s, ctx, 3);
    expect(d(mstate(s).gates![1], w.pos)).toBeLessThan(5);
    // 기지 관문의 병력이 수호기 곁으로 건너간다
    const u = mine(s, 'vel_lancer', { x: home.x, y: home.y + 120 });
    u.order = { type: 'move', pos: { x: w.pos.x + 200, y: w.pos.y } };
    run(s, ctx, 2.5);
    expect(d(u.pos, w.pos)).toBeLessThan(200);
    // 수호기가 쓰러지면 앞 관문도 없다
    w.hp = 0;
    run(s, ctx, 0.2);
    expect(mstate(s).gates?.length).toBe(1);
  });

  it('수호기 관문: 장치로 고른 수호기가 관문이 된다', () => {
    const { s, ctx, at } = setup('vel_docMirage');
    const a = mine(s, 'vel_warden', { ...at });
    const b = mine(s, 'vel_warden', { x: at.x - 400, y: at.y + 150 });
    run(s, ctx, 0.2);
    expect(d(mstate(s).gates![1], a.pos)).toBeLessThan(1);
    expect(gate(s, ctx, b.pos).ok).toBe(true);
    run(s, ctx, 0.2);
    expect(d(mstate(s).gates![1], b.pos)).toBeLessThan(1);
    void (null as unknown as UnitState);
  });
});
