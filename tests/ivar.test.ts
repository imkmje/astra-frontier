/* 5.109: 이바르 (서리 · 극야의 등대수) — 오로라 장막 · 교리 셋 · 스킬 셋 · 썰매 등대 · 궁극기 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { dazeUnit } from '../src/engine/rift';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { auroraCharges, hangAurora, planAurora } from '../src/engine/aurora';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'ivar', deputyId: undefined, allyId: undefined, doctrineId } as never,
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
const mine = (s: BattleState, x: number, y: number, id = 'iv_signal') => spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
/** 가만히 서 있는 튼튼한 적 */
const foe = (s: BattleState, x: number, y: number, speed = 0.02) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'mul', value: speed - 1 }, { stat: 'attackDamage', op: 'mul', value: -0.95 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
const frozen = (s: BattleState, u: UnitState) => u.slowFactor === 0 && u.slowUntil > s.time;
const hang = (s: BattleState, ctx: Ctx, x: number, y: number) => { s.mechanic.auroraCharges = 2; return hangAurora(s, ctx, { x, y }); };
/** by 가 u 를 때렸을 때 깎이는 체력 */
const strike = (s: BattleState, ctx: Ctx, u: UnitState, by: UnitState, n = 100) => { u.shield = 0; const h = u.hp; damageUnit(s, ctx, u, n, by.uid, 99); return h - u.hp; };

describe('이바르 (5.109)', () => {
  it('데이터: 서리 기원, 순서 59, 병력 셋, 오로라, 하늘이 내려앉는 밤', () => {
    const c = commanderById.get('ivar')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['이바르', '극야의 등대수', '서리', 59]);
    expect(c.units.map((u) => u.id)).toEqual(['iv_warden', 'iv_signal', 'iv_beacon']);
    expect([c.mechanic?.type, c.ultimate?.special?.kind]).toEqual(['aurora', 'lowSky']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('ivar', 'borea')?.kind).toBe('숙적');
  });

  it('13초마다 하나, 둘까지 모인다. 병력에게서 먼 곳에는 드리울 수 없다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y);
    expect(hangAurora(s, ctx, at)).toEqual({ ok: false, reason: 'charge' });
    run(s, ctx, 13.2); expect(auroraCharges(s)).toBe(1);
    run(s, ctx, 27); expect(auroraCharges(s)).toBe(2);
    s.points = {}; expect(hangAurora(s, ctx, { x: at.x + 900, y: at.y }).ok).toBe(false);
  });

  it('장막은 적 쪽을 가로막고 서며, 지나는 내 공격은 30% 세지고 적의 공격은 25% 약해진다', () => {
    const { s, ctx, at } = setup(); const a = mine(s, at.x, at.y), e = foe(s, at.x + 210, at.y + 210);
    const d0 = strike(s, ctx, e, a), h0 = strike(s, ctx, a, e, 20);
    a.hp = a.stats.maxHp;
    expect(hang(s, ctx, at.x + 100, at.y + 100).ok).toBe(true);
    expect(s.curtains![0].ang).toBeCloseTo(Math.PI / 4, 1);
    expect(strike(s, ctx, e, a) / d0).toBeCloseTo(1.3, 2);
    expect(e.slowFactor).toBeLessThan(1);
    expect(strike(s, ctx, a, e, 20) / h0).toBeCloseTo(0.75, 2);
    // 장막 옆으로 비껴가는 공격은 그대로다
    const side = foe(s, at.x - 200, at.y + 40); expect(strike(s, ctx, side, a)).toBeCloseTo(d0, 1);
  });

  it('장막을 건너는 적은 얼고, 같은 장막은 6초 뒤에야 다시 얼린다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y); const e = foe(s, at.x + 150, at.y);
    hang(s, ctx, at.x + 150, at.y); run(s, ctx, 0.6);
    expect(frozen(s, e)).toBe(true); const h = lost(e); expect(h).toBeGreaterThanOrEqual(39);
    s.units = s.units.filter((u) => u.side === 'enemy');
    run(s, ctx, 3); expect(frozen(s, e)).toBe(false); expect(lost(e)).toBeLessThan(h + 1);
    run(s, ctx, 3.5); expect(lost(e)).toBeGreaterThan(h + 35);
  });

  it('16초 뒤에 사라지고, 셋을 넘기면 가장 오래된 것이 사라진다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y);
    for (let i = 0; i < 4; i++) { hang(s, ctx, at.x + 60 + i * 60, at.y); run(s, ctx, 0.2); }
    expect(s.curtains!.length).toBe(3);
    run(s, ctx, 16.5); expect(s.curtains).toBeUndefined();
  });

  it('극야의 눈: 장막 곁의 병력은 사거리가 는다 (교리를 고르면 사라진다)', () => {
    const got = [undefined, 'iv_docLayer'].map((doc) => { const { s, ctx, at } = setup(10, doc); const u = mine(s, at.x, at.y), r = u.stats.attackRange; hang(s, ctx, at.x + 60, at.y); run(s, ctx, 1.2); return u.stats.attackRange / r; });
    expect(got[0]).toBeCloseTo(1.12, 2); expect(got[1]).toBeCloseTo(1, 2);
  });

  it('겹친 하늘 교리: 지나는 장막마다 따로, 셋까지', () => {
    const { s, ctx, at } = setup(10, 'iv_docLayer'); const a = mine(s, at.x, at.y), e = foe(s, at.x + 260, at.y), d0 = strike(s, ctx, e, a);
    for (const x of [60, 120, 180]) hang(s, ctx, at.x + x, at.y);
    expect(strike(s, ctx, e, a) / d0).toBeCloseTo(1.9, 1);
  });

  it('밀려가는 빛 교리: 장막이 적 쪽으로 나아간다', () => {
    const { s, ctx, at } = setup(10, 'iv_docDrift'); mine(s, at.x, at.y); foe(s, at.x + 400, at.y);
    hang(s, ctx, at.x + 60, at.y); run(s, ctx, 5); expect(s.curtains![0].x - at.x).toBeGreaterThan(150);
  });

  it('깨지는 하늘 교리: 사라질 때 곁의 적이 다치고 언다', () => {
    const { s, ctx, at } = setup(15, 'iv_docShatter'); mine(s, at.x, at.y); const e = foe(s, at.x + 210, at.y);
    hang(s, ctx, at.x + 140, at.y); s.units = s.units.filter((u) => u.side === 'enemy');
    run(s, ctx, 15.5); const h = lost(e); run(s, ctx, 0.8);
    expect(lost(e) - h).toBeGreaterThan(140); expect(frozen(s, e)).toBe(true);
  });

  it('고드름 · 하얀 밤 · 뜨거운 찻주전자', () => {
    const { s, ctx, at } = setup(); s.ether = 500; const p = { x: at.x + 420, y: at.y }, e = foe(s, p.x, p.y), u = mine(s, at.x, at.y);
    expect(castSkill(s, ctx, 0, p).ok).toBe(true); run(s, ctx, 0.2); expect(lost(e)).toBe(0); run(s, ctx, 1.4); expect(lost(e)).toBeGreaterThanOrEqual(54);
    const r = e.stats.attackRange, cd = e.stats.attackCooldown;
    expect(castSkill(s, ctx, 1, p).ok).toBe(true); run(s, ctx, 0.5);
    if (r > 90) expect(e.stats.attackRange).toBeLessThan(r * 0.6);
    expect(e.stats.attackCooldown).toBeGreaterThan(cd * 1.2);
    run(s, ctx, 8.5); expect(e.stats.attackCooldown).toBeCloseTo(cd, 2);
    u.hp = u.stats.maxHp * 0.5; dazeUnit(s, u, 3); const h = u.hp;
    expect(castSkill(s, ctx, 2, u.pos).ok).toBe(true); run(s, ctx, 0.1);
    expect(u.hp - h).toBeGreaterThan(u.stats.maxHp * 0.11); expect(u.slowUntil).toBeLessThanOrEqual(s.time);
  });

  it('썰매 등대 곁의 아군은 사거리가 8% 길다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y), r = u.stats.attackRange; mine(s, at.x + 60, at.y, 'iv_beacon');
    run(s, ctx, 1); expect(u.stats.attackRange / r).toBeCloseTo(1.08, 2);
  });

  it('하늘이 내려앉는 밤: 여섯 장막이 서고, 끝나면 크게 터지고, 밖의 적은 멀쩡하다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK); mine(s, at.x, at.y); const p = { x: at.x + 500, y: at.y }, e = foe(s, p.x, p.y), off = foe(s, p.x + 420, p.y);
    s.ult!.player!.charge = 1; expect(castUlt(s, ctx, 'player', p).ok).toBe(true);
    run(s, ctx, 1); expect(s.curtains!.filter((c) => c.ult).length).toBe(6);
    run(s, ctx, 8.5); const h = lost(e); expect(h).toBeGreaterThan(330);
    run(s, ctx, 1); expect(lost(e) - h).toBeGreaterThan(250); expect(lost(off)).toBe(0); expect(frozen(s, e)).toBe(true);
    run(s, ctx, 1); expect(s.curtains).toBeUndefined(); expect(s.ultRuns?.some((r) => r.kind === 'lowSky') ?? false).toBe(false);
  });

  it('컴퓨터는 싸움이 붙었을 때만 드리우고, 안내가 바뀐다', () => {
    const { s, ctx, at } = setup(); for (let i = 0; i < 4; i++) mine(s, at.x, at.y + i * 20);
    expect(mechanicHint(s)?.key).toBe('aur-charge'); s.mechanic.auroraCharges = 1; expect(mechanicHint(s)?.key).toBe('aur-ready');
    expect(planAurora(s, ctx, 'player')).toBe(false);
    for (let i = 0; i < 4; i++) foe(s, at.x + 200, at.y + i * 25);
    expect(planAurora(s, ctx, 'player')).toBe(true); expect(s.curtains!.length).toBe(1);
  });
});
