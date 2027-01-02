/* 6.1: 에딕트 (버려진 포대) — 명령문 · 오래된 명령 · 교리 셋 · 스킬 셋 · 마지막 줄을 지운다 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { planWrit, setWrit, writOf, writStack, writTarget, writWait, writMech } from '../src/engine/writ';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(level = 10, doctrineId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'edict', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#a9b27a', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  step(s, ctx);
  return { s, ctx, at: { x: base.pos.x + 300, y: base.pos.y } };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, hp = 50000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'maxShield', op: 'add', value: -(u.stats.maxShield ?? 0) }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackRange', op: 'mul', value: -0.95 }]);
  u.hp = u.stats.maxHp; u.shield = 0; return u;
};
const mine = (s: BattleState, x: number, y: number, id = 'ed_wheel') => spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
const slot = (s: BattleState, id: string) => { s.resources.ether = 999; const i = s.skills.findIndex((k) => k.skillId === id); s.skills[i].cooldownLeft = 0; return i; };
const hit = (s: BattleState, ctx: Ctx, u: UnitState) => { const h = u.hp; damageUnit(s, ctx, u, 100, null, 99); const d = h - u.hp; u.hp = h; return d; };
const mech = (s: BattleState) => writMech(s, 'player')!;

describe('에딕트 (6.1)', () => {
  it('데이터: 강철 기원, 병력 셋, 명령문, 마지막 줄을 지운다, 관계 셋', () => {
    const c = commanderById.get('edict')!;
    expect([c.name, c.origin, c.order]).toEqual(['에딕트', '강철', 70]);
    expect(c.units.map((u) => u.id)).toEqual(['ed_wheel', 'ed_dozer', 'ed_walker']);
    expect(c.mechanic?.type).toBe('writ'); expect(c.ultimate?.name).toBe('마지막 줄을 지운다');
    expect(['ironclad', 'calix', 'riko'].map((id) => pairOf('edict', id)?.kind)).toEqual(['전우', '전우', '숙적']);
  });
  it('처음부터 「가까운 적을 쏜다」가 걸려 사거리가 12% 늘어 있다', () => {
    const { s, ctx, at } = setup(1); const u = mine(s, at.x, at.y), base = u.stats.attackRange; step(s, ctx);
    expect(writOf(s)).toMatchObject({ aim: 'near', acts: ['shoot'] }); expect(u.stats.attackRange / base).toBeCloseTo(1.12, 3);
  });
  it('막는다는 15% 덜 맞고, 쫓는다는 이동 20%·공격 속도를 올린다', () => {
    const { s, ctx, at } = setup(1); const u = mine(s, at.x, at.y); step(s, ctx); const mv = u.stats.moveSpeed, cd = u.stats.attackCooldown, h = hit(s, ctx, u);
    expect(setWrit(s, { act: 'guard' }).ok).toBe(true); step(s, ctx); expect(hit(s, ctx, u) / h).toBeCloseTo(0.85, 3);
    expect(setWrit(s, { act: 'chase' }).ok).toBe(true); step(s, ctx); expect(hit(s, ctx, u) / h).toBeCloseTo(1, 3);
    expect(u.stats.moveSpeed / mv).toBeCloseTo(1.2, 3); expect(u.stats.attackCooldown).toBeLessThan(cd);
  });
  it('바꾸면 20초를 기다려야 하지만, 3초 안에는 다른 칸도 이어서 고칠 수 있다', () => {
    const { s, ctx } = setup(1);
    expect(setWrit(s, { aim: 'near' })).toEqual({ ok: false, reason: 'same' });
    expect(setWrit(s, { aim: 'big' }).ok).toBe(true); run(s, ctx, 2); expect(setWrit(s, { act: 'guard' }).ok).toBe(true);
    run(s, ctx, 1.5); expect(setWrit(s, { act: 'shoot' })).toEqual({ ok: false, reason: 'charge' }); expect(writWait(s)).toBeCloseTo(mech(s).recharge - 3.5, 1);
    run(s, ctx, mech(s).recharge - 3); expect(setWrit(s, { act: 'shoot' }).ok).toBe(true);
  });
  it('지킬수록 공격력이 15%까지 쌓이고 다 쌓이면 8% 덜 맞는다. 바꾸면 처음부터다', () => {
    const { s, ctx, at } = setup(1); const u = mine(s, at.x, at.y); step(s, ctx); const atk = u.stats.attackDamage, h = hit(s, ctx, u), m = mech(s), need = Math.round(m.max / m.step) * m.every;
    run(s, ctx, m.every + 0.2); expect(u.stats.attackDamage / atk).toBeCloseTo(1 + m.step, 3); expect(hit(s, ctx, u) / h).toBeCloseTo(1, 3);
    run(s, ctx, need); expect(u.stats.attackDamage / atk).toBeCloseTo(1.15, 3); expect(hit(s, ctx, u) / h).toBeCloseTo(0.92, 3);
    setWrit(s, { act: 'guard' }); step(s, ctx); expect(u.stats.attackDamage / atk).toBeCloseTo(1, 3); expect(hit(s, ctx, u) / h).toBeCloseTo(0.85, 3);
  });
  it('「누구를」: 사거리 안에서만 큰 적·다친 적을 고르고, 가까운 적이면 늘 하던 대로다', () => {
    const { s, at } = setup(1); const u = mine(s, at.x, at.y), a = foe(s, at.x + 60, at.y, 1000), b = foe(s, at.x + 150, at.y, 9000), c = foe(s, at.x + 120, at.y + 20, 5000); foe(s, at.x + 400, at.y, 90000); c.hp = 200;
    writOf(s); expect(writTarget(s, u, 400)).toBeNull();
    setWrit(s, { aim: 'big' }); expect(writTarget(s, u, 400)?.uid).toBe(b.uid); setWrit(s, { aim: 'hurt' }); expect(writTarget(s, u, 400)?.uid).toBe(c.uid); expect(a.hp).toBe(1000);
  });
  it('밑줄: 가장 큰 적 하나를 모두가 노리고 30% 더 아프게 맞는다', () => {
    const { s, ctx, at } = setup(5); const u = mine(s, at.x, at.y); foe(s, at.x + 50, at.y, 900); const big = foe(s, at.x + 150, at.y, 9000), h = hit(s, ctx, big);
    expect(castSkill(s, ctx, slot(s, 'ed_underline'), { x: at.x + 110, y: at.y }, 0).ok).toBe(true); run(s, ctx, 0.2); expect(s.underline?.uid).toBe(big.uid);
    expect(hit(s, ctx, big) / h).toBeCloseTo(1.3, 3); run(s, ctx, 0.3); expect(u.targetUid).toBe(big.uid); run(s, ctx, 8.2); expect(s.underline).toBeUndefined();
  });
  it('밑줄은 적이 없는 곳에는 안 나간다', () => {
    const { s, ctx, at } = setup(5); const i = slot(s, 'ed_underline'); castSkill(s, ctx, i, at, 0); run(s, ctx, 0.2); expect(s.underline).toBeUndefined(); expect(s.skills[i].cooldownLeft).toBe(0);
  });
  it('예외 조항: 4초 동안 안 맞고 15% 회복하지만 쏘지 않는다', () => {
    const { s, ctx, at } = setup(5); const u = mine(s, at.x, at.y), e = foe(s, at.x + 80, at.y); u.hp = u.stats.maxHp * 0.5;
    castSkill(s, ctx, slot(s, 'ed_exempt'), at, 0); run(s, ctx, 0.1); expect(u.hp / u.stats.maxHp).toBeCloseTo(0.65, 2); expect(hit(s, ctx, u)).toBe(0); const h = e.hp; run(s, ctx, 3.5); expect(e.hp).toBe(h);
    run(s, ctx, 2); expect(e.hp).toBeLessThan(h); expect(hit(s, ctx, u)).toBeGreaterThan(0);
  });
  it('다시 읽기: 「어떻게」가 8초 동안 두 배', () => {
    const { s, ctx, at } = setup(5); const u = mine(s, at.x, at.y), base = u.stats.attackRange; castSkill(s, ctx, slot(s, 'ed_reread'), at, 0); run(s, ctx, 0.2);
    expect(u.stats.attackRange / base).toBeCloseTo(1.24, 3); run(s, ctx, 8.3); expect(u.stats.attackRange / base).toBeCloseTo(1.12, 3);
  });
  it('교리 한 줄: 25%까지 쌓이고 30초 · 고쳐 쓰기: 쌓이지 않고 바꿀 때 빨라진다 · 덧붙임: 둘을 60%로', () => {
    const a = setup(15, 'ed_docLine'); setWrit(a.s, { aim: 'big' }); expect(writOf(a.s).lockUntil - a.s.time).toBeCloseTo(30, 1); run(a.s, a.ctx, 70); expect(writStack(a.s, mech(a.s), 'player').now).toBeCloseTo(0.25, 3);
    const b = setup(15, 'ed_docRewrite'), u = mine(b.s, b.at.x, b.at.y); step(b.s, b.ctx); const cd = u.stats.attackCooldown; setWrit(b.s, { aim: 'big' }); step(b.s, b.ctx); expect(cd / u.stats.attackCooldown).toBeCloseTo(1.3, 2); expect(writOf(b.s).lockUntil - b.s.time).toBeCloseTo(12, 0); run(b.s, b.ctx, 60); expect(writStack(b.s, mech(b.s), 'player').now).toBe(0);
    const c = setup(15, 'ed_docBoth'), v = mine(c.s, c.at.x, c.at.y), r = v.stats.attackRange; expect(writOf(c.s).acts).toEqual(['shoot', 'guard']); step(c.s, c.ctx); expect(v.stats.attackRange / r).toBeCloseTo(1.072, 3); setWrit(c.s, { act: 'chase' }); expect(writOf(c.s).acts).toEqual(['guard', 'chase']);
  });
  it('궁극기: 셋이 모두 걸리고 체력을 회복하며, 끝나도 쌓인 값은 남는다', () => {
    const { s, ctx, at } = setup(15); const u = mine(s, at.x, at.y), r = u.stats.attackRange, atk = u.stats.attackDamage, h = hit(s, ctx, u); u.hp *= 0.5; const hp = u.hp;
    expect(ULT_UNLOCK).toBeLessThanOrEqual(15); s.ult!.player!.charge = 1; expect(castUlt(s, ctx, 'player', at).ok).toBe(true); run(s, ctx, 0.3); expect(u.hp).toBeGreaterThan(hp);
    expect(u.stats.attackRange).toBeGreaterThan(r * 1.11); expect(u.stats.attackDamage).toBeCloseTo(atk * 1.15, 3); expect(hit(s, ctx, u)).toBeLessThan(h * 0.86);
    run(s, ctx, 30); expect(s.ultRuns?.some((x) => x.kind === 'lastLine') ?? false).toBe(false); expect(writStack(s, mech(s), 'player').now).toBeCloseTo(mech(s).max, 3);
  });
  it('컴퓨터: 많이 밀리면 막는다로 바꾼다', () => {
    const { s, ctx, at } = setup(5); for (let i = 0; i < 4; i++) mine(s, at.x, at.y + i * 20).hp = 60; for (let i = 0; i < 3; i++) foe(s, at.x + 300, at.y + i * 20); run(s, ctx, 0.1); s.time += 30; expect(planWrit(s, 'player')).toBe(true); expect(writOf(s).acts).toEqual(['guard']);
  });
});
