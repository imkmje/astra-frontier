/* 5.108: 비아토르 (천인 · 순례 인도자) — 순례길 · 걸음 · 교리 셋 · 스킬 셋 · 걷는 사당 · 궁극기 */
import { describe, it, expect } from 'vitest';
import { castSkill, commandMove, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { BAREFOOT, pilgrims, planPilgrimage, startPilgrimage, stepsOf, wayCharges } from '../src/engine/pilgrim';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'viator', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#8fb4ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 300, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const mine = (s: BattleState, x: number, y: number, id = 'wa_companion') => spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
const foe = (s: BattleState, x: number, y: number, hp = 5000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'mul', value: -0.98 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
const charge = (s: BattleState, n = 2) => { s.mechanic.wayCharges = n; };
const far = (at: { x: number; y: number }, d = 420) => ({ x: at.x + d, y: at.y });

describe('비아토르 (5.108)', () => {
  it('데이터: 천인 기원, 순서 58, 병력 셋, 순례길, 끝없는 행렬', () => {
    const c = commanderById.get('viator')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['비아토르', '순례 인도자', '천인', 58]);
    expect(c.units.map((u) => u.id)).toEqual(['wa_companion', 'wa_bellman', 'wa_shrine']);
    expect([c.mechanic?.type, c.ultimate?.special?.kind]).toEqual(['pilgrimage', 'endlessParade']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('viator', 'exmachina')?.kind).toBe('숙적');
  });

  it('14초마다 이정표 하나, 둘까지. 병력 곁이나 너무 먼 곳에는 세울 수 없다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y);
    expect(startPilgrimage(s, ctx, far(at))).toEqual({ ok: false, reason: 'charge' });
    run(s, ctx, 14.2); expect(wayCharges(s)).toBe(1);
    run(s, ctx, 29); expect(wayCharges(s)).toBe(2);
    expect(startPilgrimage(s, ctx, { x: s.units[0].pos.x + 40, y: s.units[0].pos.y }).ok).toBe(false);
  });

  it('누르면 가까운 무리만 걸어가고, 닿으면 걸음이 가득 차고 체력을 되찾는다', () => {
    const { s, ctx, at } = setup(); const a = mine(s, at.x, at.y), b = mine(s, at.x - 60, at.y + 30), other = mine(s, at.x - 200, at.y - 420);
    a.hp = a.stats.maxHp * 0.6; charge(s); const to = far(at), hp = a.hp;
    expect(pilgrims(s, to).map((u) => u.uid).sort()).toEqual([a.uid, b.uid].sort());
    const v0 = a.stats.moveSpeed; expect(startPilgrimage(s, ctx, to)).toEqual({ ok: true });
    run(s, ctx, 0.2); expect(a.stats.moveSpeed / v0).toBeCloseTo(1.6, 1); expect(other.march).toBeUndefined();
    run(s, ctx, 8);
    expect([a.march, b.march]).toEqual([undefined, undefined]);
    expect([stepsOf(a), stepsOf(b)]).toEqual([8, 8]);
    expect(Math.hypot(a.pos.x - to.x, a.pos.y - to.y)).toBeLessThan(90);
    expect(a.hp - hp).toBeGreaterThan(a.stats.maxHp * 0.13);
    expect(a.stats.moveSpeed).toBeLessThan(v0 * 1.05);
  });

  it('걸음: 그냥 걸어도 쌓이고 공격력이 오르며, 오래 멈추면 잃는다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y), d0 = u.stats.attackDamage;
    commandMove(s, [u.uid], far(at, 300), false); run(s, ctx, 6);
    const n = stepsOf(u); expect(n).toBeGreaterThanOrEqual(2);
    expect(u.stats.attackDamage / d0).toBeCloseTo(1 + 0.03 * n, 1);
    run(s, ctx, 20); expect(stepsOf(u)).toBe(0); expect(u.stats.attackDamage).toBeCloseTo(d0, 1);
  });

  it('순례 중에 다른 명령을 받으면 순례가 끝나고 빠르기도 돌아온다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y), v0 = u.stats.moveSpeed; charge(s);
    startPilgrimage(s, ctx, far(at, 700)); run(s, ctx, 0.5); expect(u.march).toBeDefined();
    commandMove(s, [u.uid], { x: at.x, y: at.y }, true); run(s, ctx, 0.3);
    expect(u.march).toBeUndefined(); expect(u.stats.moveSpeed).toBeLessThan(v0 * 1.05);
  });

  it('패시브: 다친 병력은 걸으면서 낫는다 (교리를 고르면 사라진다)', () => {
    const got = [undefined, 'wa_docBarefoot'].map((doc) => { const { s, ctx, at } = setup(10, doc); const u = mine(s, at.x, at.y); u.hp = u.stats.maxHp * 0.3; charge(s); startPilgrimage(s, ctx, far(at, 800)); const h = u.hp; run(s, ctx, 2); return (u.hp - h) / u.stats.maxHp; });
    expect(got[0]).toBeGreaterThan(0.06); expect(got[1]).toBeLessThan(0.03);
  });

  it('맨발 교리: 걸음이 열셋까지', () => {
    const { s, ctx, at } = setup(10, 'wa_docBarefoot'); const u = mine(s, at.x, at.y); charge(s);
    startPilgrimage(s, ctx, far(at)); run(s, ctx, 7); expect(stepsOf(u)).toBe(8 + BAREFOOT); expect(BAREFOOT).toBe(5);
  });

  it('돌아오는 길 교리: 닿은 이정표가 크게 다친 병력을 데려온다', () => {
    const { s, ctx, at } = setup(10, 'wa_docReturn'); mine(s, at.x, at.y); charge(s); const to = far(at);
    startPilgrimage(s, ctx, to); run(s, ctx, 6.5);
    const hurt = mine(s, to.x - 380, to.y + 60), ok = mine(s, to.x - 380, to.y - 60); hurt.hp = hurt.stats.maxHp * 0.2;
    run(s, ctx, 0.7);
    expect(Math.hypot(hurt.pos.x - to.x, hurt.pos.y - to.y)).toBeLessThan(80); expect(hurt.hp / hurt.stats.maxHp).toBeGreaterThan(0.4);
    expect(Math.hypot(ok.pos.x - to.x, ok.pos.y - to.y)).toBeGreaterThan(300);
  });

  it('길 위의 노래 교리: 걷는 무리 곁의 적이 다친다', () => {
    const { s, ctx, at } = setup(15, 'wa_docSong'); mine(s, at.x, at.y); const e = foe(s, at.x + 200, at.y + 50); charge(s);
    startPilgrimage(s, ctx, far(at, 500)); run(s, ctx, 4); expect(lost(e)).toBeGreaterThan(20);
  });

  it('지팡이 내리치기 · 샘물 · 앞장서는 빛', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y); s.ether = 500;
    const p = far(at, 260), e = foe(s, p.x, p.y);
    expect(castSkill(s, ctx, 0, p).ok).toBe(true); run(s, ctx, 0.2); expect(lost(e)).toBeGreaterThan(120);
    u.hp = u.stats.maxHp * 0.3;
    expect(castSkill(s, ctx, 1, at).ok).toBe(true); run(s, ctx, 3); expect(u.hp / u.stats.maxHp).toBeGreaterThan(0.37);
    const cd = u.stats.attackCooldown, n = stepsOf(u);
    expect(castSkill(s, ctx, 2, at).ok).toBe(true); run(s, ctx, 0.1);
    expect(stepsOf(u)).toBe(n + 3); expect(u.stats.attackCooldown).toBeLessThan(cd * 0.92);
  });

  it('걷는 사당 곁의 아군이 낫는다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y, 'wa_shrine'); const a = mine(s, at.x + 90, at.y); a.hp = a.stats.maxHp * 0.5;
    run(s, ctx, 5); expect(a.hp / a.stats.maxHp).toBeGreaterThan(0.53);
  });

  it('끝없는 행렬: 길 위의 적은 다치고 길 밖의 적은 멀쩡하다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK); const u = mine(s, at.x, at.y), p = far(at, 320), on = foe(s, p.x, p.y), off = foe(s, p.x, p.y + 260);
    u.hp = u.stats.maxHp * 0.4; s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', p).ok).toBe(true);
    run(s, ctx, 5); expect(lost(on)).toBeGreaterThan(200); expect(lost(off)).toBeLessThan(60);
    run(s, ctx, 6); expect(s.ultRuns?.some((r) => r.kind === 'endlessParade') ?? false).toBe(false);
  });

  it('컴퓨터는 싸움터가 멀 때 무리를 걷게 하고, 안내가 이정표 수에 따라 바뀐다', () => {
    const { s, ctx, at } = setup(); for (let i = 0; i < 5; i++) mine(s, at.x + i * 20, at.y);
    expect(mechanicHint(s)?.key).toBe('way-charge');
    charge(s, 1); expect(mechanicHint(s)?.key).toBe('way-ready');
    expect(planPilgrimage(s, ctx, 'player')).toBe(false);
    foe(s, at.x + 700, at.y); expect(planPilgrimage(s, ctx, 'player')).toBe(true); expect(s.units.filter((u) => u.march).length).toBe(5);
  });
});
