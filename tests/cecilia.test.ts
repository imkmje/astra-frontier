/* 5.37: 세실리아 (천인 · 거울 기사) — 거울판 모으기 · 동시에 셋 · 30초 · 금 다섯 번 · 원거리 대신 받아 되돌리기 · 근접 눈부심
 *       · 아군 원거리 +30% 와 튀기(초당 4번) · 성상 세 갈래 · 방패병 20% 되돌림 · 빛 모으기 · 거울 닦기 · 눈부심 · 만화경 · 부관 · 봇 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { damageUnit } from '../src/engine/combat';
import {
  dazzled, flareWanted, mirrorBoost, mirrorBounce, mirrorCharges, mirrorIntercept, mirrorStruck, platesOf, polishWanted, shieldReflect, useMirror,
} from '../src/engine/mirror';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'cecilia', deputy?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: deputy, allyId: undefined } as never,
    theme: { player: '#cfe6ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at, base };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
/** 내 병력: 움직이지 않는다 (공격은 dmg 를 주면 그대로) */
const mine = (s: BattleState, x: number, y: number, id = 'cc_shield', attack = false) => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  const mods = [{ stat: 'moveSpeed' as const, op: 'mul' as const, value: -0.999 }];
  if (!attack) mods.push({ stat: 'attackDamage' as never, op: 'mul', value: -1 });
  keyedBuff(s, u, 'pin', 1e6, mods);
  return u;
};
/** 적: 거의 움직이지 않고 장갑이 없다 (피해를 그대로 잰다). attack 이면 그대로 쏜다 */
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry', attack = false) => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  const mods: Parameters<typeof keyedBuff>[4] = [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'armor', op: 'add', value: -u.stats.armor }];
  if (!attack) mods.push({ stat: 'attackDamage', op: 'mul', value: -1 });
  keyedBuff(s, u, 'test', 1e6, mods);
  u.hp = u.stats.maxHp;
  return u;
};
/** 거울판 하나를 바로 세운다 */
const plate = (s: BattleState, ctx: Ctx, at: { x: number; y: number }): UnitState => {
  mstate(s).mirrorCharges = Math.max(1, mstate(s).mirrorCharges ?? 0);
  const r = useMirror(s, ctx, at, 'player');
  if (!r.ok) throw new Error('mirror ' + r.reason);
  return r.plate;
};

describe('세실리아 (5.37)', () => {
  it('데이터: 천인 기원, 병력 셋, 거울판, 만화경, 교리 6·10·15, 부관, 짝', () => {
    const c = commanderById.get('cecilia')!;
    expect([c.name, c.title, c.origin]).toEqual(['세실리아', '거울 기사', '천인']);
    expect(c.units.map((u) => u.id)).toEqual(['cc_shield', 'cc_archer', 'cc_statue']);
    expect(c.units.map((u) => [u.stats.maxHp, u.stats.attackDamage])).toEqual([[260, 10], [160, 17], [1200, 30]]);
    expect(c.units.map((u) => [u.cost.alloy, u.cost.ether ?? 0])).toEqual([[80, 0], [105, 15], [250, 55]]);
    expect(c.units.map((u) => u.stats.attackRange)).toEqual([40, 280, 300]);
    expect(c.units.find((u) => u.id === 'cc_statue')!.maxActive).toBe(3);
    expect(c.units.find((u) => u.id === 'cc_shield')!.rangedReflect).toBe(0.2);
    expect(c.units.find((u) => u.id === 'cc_statue')!.mirrorSplit).toBe(3);
    const m = c.mechanic!;
    if (m.type !== 'mirror') throw new Error('mech');
    expect([m.recharge, m.maxCharges, m.maxPlates, m.duration, m.cracks, m.guard, m.boost, m.bounceRange, m.bounceMul, m.perSec, m.dazzle, m.dazzleSlow])
      .toEqual([15, 2, 3, 30, 5, 90, 0.3, 300, 0.6, 4, 2, 0.3]);
    expect(c.ultimate?.special).toEqual({ kind: 'kaleidoscope', duration: 15, range: 250, mul: 0.6 });
    expect(c.skills.map((k) => k.id)).toEqual(['cc_flare', 'cc_polish', 'cc_glare']);
    expect(c.skills.map((k) => [k.cooldown, k.etherCost])).toEqual([[26, 25], [22, 15], [24, 20]]);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(c.doctrines?.every((d) => d.description.startsWith('곧은 빛 대신:'))).toBe(true);
    expect(c.deputy?.skill.id).toBe('cc_deputyMirror');
    expect(pairOf('cecilia', 'canon')).toBeTruthy();
  });

  it('거울판 모으기: 15초에 하나, 둘까지. 쓰면 하나 줄고, 가득 찼다 쓰면 그때부터 다시 15초', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    expect(mirrorCharges(s)).toBe(0);
    run(s, ctx, 15.2);
    expect(mirrorCharges(s)).toBe(1);
    run(s, ctx, 15);
    expect(mirrorCharges(s)).toBe(2);
    run(s, ctx, 20);
    expect(mirrorCharges(s)).toBe(2);
    expect(useMirror(s, ctx, { x: at.x + 60, y: at.y }).ok).toBe(true);
    expect(mirrorCharges(s)).toBe(1);
    run(s, ctx, 14);
    expect(mirrorCharges(s)).toBe(1);
    run(s, ctx, 1.3);
    expect(mirrorCharges(s)).toBe(2);
    // 내 병력에서 먼 곳(500 넘게)은 안 된다
    expect(useMirror(s, ctx, { x: at.x + 900, y: at.y }).ok).toBe(false);
  });

  it('동시에 셋: 넷째를 세우면 가장 오래된 것이 깨진다. 30초 지나면 사라진다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const ps = [0, 1, 2].map((i) => plate(s, ctx, { x: at.x + 60, y: at.y - 150 + i * 150 }));
    expect(platesOf(s, 'player').length).toBe(3);
    plate(s, ctx, { x: at.x - 80, y: at.y });
    run(s, ctx, 0.1);
    expect(ps[0].hp).toBeLessThanOrEqual(0);
    expect(platesOf(s, 'player').length).toBe(3);
    run(s, ctx, 29);
    expect(platesOf(s, 'player').length).toBe(3);
    run(s, ctx, 1.5);
    expect(platesOf(s, 'player').length).toBe(0);
  });

  it('금 다섯 번이면 깨진다. 피해 크기와 상관없이 한 번에 금 하나, 체력 막대는 남은 금', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const p = plate(s, ctx, { x: at.x + 60, y: at.y });
    const e = foe(s, at.x + 400, at.y + 300);
    for (let i = 0; i < 4; i++) damageUnit(s, ctx, p, 9999, e.uid);
    expect(p.mirror!.cracks).toBe(4);
    expect(p.hp).toBeCloseTo(p.stats.maxHp * 0.2, 3);
    damageUnit(s, ctx, p, 1, e.uid);
    expect(p.hp).toBeLessThanOrEqual(0);
  });

  it('적 원거리 공격이 거울판 곁(90) 아군을 노리면 거울판이 대신 받고(금 1), 같은 피해를 쏜 적에게 되돌린다', () => {
    const { s, ctx, at } = setup();
    const ally = mine(s, at.x, at.y, 'cc_archer');
    const far = mine(s, at.x, at.y + 400, 'cc_archer');
    const p = plate(s, ctx, { x: at.x + 40, y: at.y });
    const shooter = foe(s, at.x + 300, at.y + 300, 5000, 'en_spitter', true);
    expect(mirrorIntercept(s, shooter, ally)).toBe(p);
    expect(mirrorIntercept(s, shooter, far)).toBeNull();
    // 근접 적은 대신 받지 않는다
    const brute = foe(s, at.x + 30, at.y + 30, 5000, 'en_infantry');
    brute.stats.attackRange = 40;
    expect(mirrorIntercept(s, brute, ally)).toBeNull();
    s.units = s.units.filter((u) => u !== far && u !== brute);
    // 실제 전투: 쏜 적의 체력이 깎이고 아군은 멀쩡, 거울판에 금
    shooter.pos = { x: at.x + 160, y: at.y + 60 };
    const h0 = shooter.hp;
    run(s, ctx, 4);
    expect(ally.hp).toBe(ally.stats.maxHp);
    expect(p.mirror!.cracks).toBeGreaterThan(0);
    expect(shooter.hp).toBeLessThan(h0);
    expect(mstate(s).mirrorReflects).toBe(p.mirror!.cracks);
  });

  it('근접으로 거울판을 친 적: 금 1, 2초 눈부심(이동·공격 속도 -30%)', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const p = plate(s, ctx, { x: at.x + 60, y: at.y });
    const e = foe(s, at.x + 100, at.y, 5000, 'en_infantry');
    e.stats.attackRange = 40;
    const cd0 = e.stats.attackCooldown, mv0 = e.stats.moveSpeed;
    mirrorStruck(s, ctx, p, 12, e.uid);
    expect(p.mirror!.cracks).toBe(1);
    expect(dazzled(s, e)).toBe(true);
    run(s, ctx, 0.05);
    expect(e.stats.attackCooldown).toBeCloseTo(cd0 / 0.7, 2);
    expect(e.stats.moveSpeed).toBeCloseTo(mv0 * 0.7, 2);
    run(s, ctx, 2.1);
    expect(dazzled(s, e)).toBe(false);
  });

  it('아군 원거리가 거울판 곁의 적을 맞히면 +30%, 300 안의 다른 적에게 60% 로 한 번 튄다 (거울판마다 1초에 4번)', () => {
    const { s, ctx, at } = setup();
    const archer = mine(s, at.x, at.y, 'cc_archer');
    const shield = mine(s, at.x, at.y + 30, 'cc_shield');
    const p = plate(s, ctx, { x: at.x + 200, y: at.y });
    const t = foe(s, at.x + 240, at.y);
    const other = foe(s, at.x + 400, at.y + 80);
    const away = foe(s, at.x + 800, at.y);
    expect(mirrorBoost(s, archer, t)?.mul).toBeCloseTo(1.3, 5);
    expect(mirrorBoost(s, archer, away)).toBeNull();
    expect(mirrorBoost(s, shield, t)).toBeNull(); // 근접은 아니다
    const hit = mirrorBoost(s, archer, t)!;
    const o0 = other.hp;
    for (let i = 0; i < 6; i++) mirrorBounce(s, ctx, 10, t, hit, archer);
    expect(o0 - other.hp).toBeCloseTo(4 * 10 * 0.6, 3); // 4번까지만
    expect(p.mirror!.winN).toBe(4);
    run(s, ctx, 1.05);
    mirrorBounce(s, ctx, 10, t, hit, archer);
    expect(o0 - other.hp).toBeCloseTo(5 * 10 * 0.6, 3);
  });

  it('빛 기둥 성상: 거울판 곁의 적을 맞히면 광선이 셋으로 갈라진다', () => {
    const { s, ctx, at } = setup();
    const st = mine(s, at.x, at.y, 'cc_statue');
    plate(s, ctx, { x: at.x + 200, y: at.y });
    const t = foe(s, at.x + 240, at.y);
    const others = [foe(s, at.x + 320, at.y + 60), foe(s, at.x + 320, at.y - 60), foe(s, at.x + 380, at.y), foe(s, at.x + 420, at.y + 120)];
    const hit = mirrorBoost(s, st, t)!;
    mirrorBounce(s, ctx, 30, t, hit, st);
    const hurt = others.filter((o) => o.hp < o.stats.maxHp);
    expect(hurt.length).toBe(3);
    expect(hurt.every((o) => Math.abs(o.stats.maxHp - o.hp - 18) < 0.01)).toBe(true);
  });

  it('거울 방패병: 받은 적 원거리 피해의 20% 를 쏜 적에게 되돌린다 (근접에게는 아니다)', () => {
    const { s, ctx, at } = setup();
    const sh = mine(s, at.x, at.y, 'cc_shield');
    const gun = foe(s, at.x + 200, at.y, 5000, 'en_spitter');
    const h0 = gun.hp;
    shieldReflect(s, ctx, sh, gun, 50);
    expect(h0 - gun.hp).toBeCloseTo(10, 3);
    const brute = foe(s, at.x + 30, at.y, 5000, 'en_infantry');
    brute.stats.attackRange = 40;
    const b0 = brute.hp;
    shieldReflect(s, ctx, sh, brute, 50);
    expect(brute.hp).toBe(b0);
  });

  it('빛 모으기: 3초 뒤 거울판마다 둘레 150 의 적에게 80 피해', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 500;
    mine(s, at.x, at.y);
    plate(s, ctx, { x: at.x + 100, y: at.y });
    plate(s, ctx, { x: at.x + 100, y: at.y + 300 });
    const a = foe(s, at.x + 200, at.y);
    const b = foe(s, at.x + 200, at.y + 300);
    const far = foe(s, at.x + 100, at.y + 600);
    expect(flareWanted(s, 'player', 150)).toBe(false);
    const slot = s.skills.findIndex((k) => k.skillId === 'cc_flare');
    expect(castSkill(s, ctx, slot, at, 0).ok).toBe(true);
    run(s, ctx, 2.8);
    expect(a.hp).toBe(a.stats.maxHp);
    run(s, ctx, 0.4);
    expect(a.stats.maxHp - a.hp).toBeGreaterThanOrEqual(75);
    expect(b.stats.maxHp - b.hp).toBeGreaterThanOrEqual(75);
    expect(far.hp).toBe(far.stats.maxHp);
  });

  it('거울 닦기: 금을 모두 지우고 서 있는 시간 +10초', () => {
    const { s, ctx, at } = setup(10);
    s.resources.ether = 500;
    mine(s, at.x, at.y);
    const p = plate(s, ctx, { x: at.x + 100, y: at.y });
    const e = foe(s, at.x + 300, at.y);
    for (let i = 0; i < 3; i++) damageUnit(s, ctx, p, 5, e.uid);
    expect(p.mirror!.cracks).toBe(3);
    expect(polishWanted(s, 'player')).toBe(true);
    const end0 = p.expireAt!;
    const slot = s.skills.findIndex((k) => k.skillId === 'cc_polish');
    expect(castSkill(s, ctx, slot, at, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    expect(p.mirror!.cracks).toBe(0);
    expect(p.hp).toBeCloseTo(p.stats.maxHp, 3);
    expect(p.expireAt! - end0).toBeCloseTo(10, 3);
  });

  it('눈부심: 지점 반지름 220 안의 적 공격 속도 -40% 4초 (보스는 절반)', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 500;
    mine(s, at.x, at.y);
    const e = foe(s, at.x + 300, at.y);
    const out = foe(s, at.x + 300, at.y + 400);
    const cd0 = e.stats.attackCooldown;
    const slot = s.skills.findIndex((k) => k.skillId === 'cc_glare');
    expect(castSkill(s, ctx, slot, { x: at.x + 300, y: at.y + 50 }, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    expect(e.stats.attackCooldown).toBeCloseTo(cd0 / 0.6, 2);
    expect(dazzled(s, out)).toBe(false);
    run(s, ctx, 4.1);
    expect(dazzled(s, e)).toBe(false);
  });

  it('만화경: 15초 동안 모든 아군 공격이 250 안의 다른 적에게 60% 로 한 번 튄다. 시작할 때 거울판 금이 지워진다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    mine(s, at.x, at.y, 'cc_shield', true);
    const p = plate(s, ctx, { x: at.x - 100, y: at.y });
    const e0 = foe(s, at.x + 500, at.y + 400);
    for (let i = 0; i < 3; i++) damageUnit(s, ctx, p, 5, e0.uid);
    const t = foe(s, at.x + 30, at.y);
    const o = foe(s, at.x + 200, at.y + 50);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at, 0).ok).toBe(true);
    expect(p.mirror!.cracks).toBe(0);
    run(s, ctx, 3);
    expect(t.hp).toBeLessThan(t.stats.maxHp);
    expect(o.hp).toBeLessThan(o.stats.maxHp);
    expect(s.mirrorFx?.some((f) => f.kind === 'kaleido')).toBe(true);
    run(s, ctx, 12.5);
    const o1 = o.hp;
    run(s, ctx, 3);
    expect(o.hp).toBe(o1);
  });

  it('부관 스킬 거울판 세우기: 장치가 없어도 20초짜리 거울판이 서고 원거리 공격을 대신 받는다', () => {
    const { s, ctx, at } = setup(10, 'grida', 'cecilia');
    const ally = mine(s, at.x, at.y, 'gd_infantry');
    const slot = s.skills.findIndex((k) => k.skillId === 'cc_deputyMirror');
    expect(slot).toBeGreaterThanOrEqual(0);
    s.resources.ether = 500;
    expect(castSkill(s, ctx, slot, { x: at.x + 40, y: at.y }, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    const ps = platesOf(s, 'player');
    expect(ps.length).toBe(1);
    expect(ps[0].expireAt! - s.time).toBeCloseTo(20 - 0.1, 0);
    const gun = foe(s, at.x + 300, at.y, 5000, 'en_spitter', true);
    expect(mirrorIntercept(s, gun, ally)).toBe(ps[0]);
  });

  it('봇: 적 원거리가 몰린 쪽 아군 앞에 세운다. 적이 없으면 세우지 않는다', () => {
    const { s, ctx, at } = setup();
    const a = mine(s, at.x, at.y + 300);
    const b = mine(s, at.x, at.y - 300);
    mstate(s).mirrorCharges = 2;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    for (let i = 0; i < 3; i++) foe(s, at.x + 250, at.y - 300 + i * 30, 5000, 'en_spitter');
    foe(s, at.x + 150, at.y + 300, 5000, 'en_infantry').stats.attackRange = 40;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    const [p] = platesOf(s, 'player');
    expect(Math.abs(p.pos.y - b.pos.y)).toBeLessThan(80);
    expect(p.pos.x).toBeGreaterThan(b.pos.x);
    expect(Math.abs(p.pos.y - a.pos.y)).toBeGreaterThan(300);
    expect(mirrorCharges(s)).toBe(1);
  });

  it('장치 안내: 모이는 중 · 세울 준비', () => {
    const { s } = setup();
    const k0 = mechanicHint(s)?.key;
    mstate(s).mirrorCharges = 1;
    const k1 = mechanicHint(s)?.key;
    expect(k0).toBe('mirror-charge');
    expect(k1).toBe('mirror-ready');
  });
});
