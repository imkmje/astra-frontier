/** 5.112 카야 (유랑단 · 현상금 사냥꾼): 정조준 · 이어 쏘기 · 현상금 · 교리 셋 · 올가미 · 연막 구르기 · 정오의 여섯 발 · 부관 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions, skillById, unitById } from '../src/data/registry';
import { BIG, BOUNTY, KY_HERO, LINE, TWIN_REACH, deadeyeMech, deadeyeOpen, deadeyeReady, killShot, shotDamage } from '../src/engine/bounty';
import { damageUnit } from '../src/engine/combat';
import { startEffect } from '../src/engine/effects';
import { keyedBuff } from '../src/engine/fear';
import { heroUnit } from '../src/engine/hero';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, canUlt, castUlt } from '../src/engine/ultimate';
import type { BattleCtx, BattleState, UnitState } from '../src/engine/types';

function battle(doctrineId?: string, level = 20) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'kaya', deputyId: 'dp_hana', doctrineId }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy' && u.defId === KY_HERO);
  s.auto.produceSet = []; s.auto.skillSet = [];
  const h = heroUnit(s)!; h.order = { type: 'idle' };
  keyedBuff(s, h, 'quiet', 1e6, [{ stat: 'attackRange', op: 'mul', value: -0.99 }]); // 평타가 끼어들지 않게
  return { s, ctx, h };
}
const foe = (s: BattleState, x: number, y: number, hp?: number, id = 'en_infantry') => {
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, e, 'still', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 }, ...(hp ? [{ stat: 'maxHp' as const, op: 'add' as const, value: hp - e.stats.maxHp }] : [])]);
  e.hp = e.stats.maxHp; return e;
};
const run = (s: BattleState, ctx: BattleCtx, sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
const charge = (s: BattleState) => { mstate(s, 'player').charge = 1; };
const aim = (s: BattleState, ctx: BattleCtx, u: UnitState) => useMechanicAt(s, ctx, { ...u.pos });

describe('카야 자료', () => {
  it('유랑단의 영웅형이고 스킬 셋·교리 셋·궁극기를 갖췄다', () => {
    const c = commanderById.get('kaya')!;
    expect(c.origin).toBe('고철'); expect(c.hero!.unit.id).toBe(KY_HERO);
    expect(c.skills).toHaveLength(3); expect(c.doctrines!.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(c.ultimate!.special).toMatchObject({ kind: 'highNoon', shots: 6 });
    for (const u of c.units) expect(unitById.get(u.id)).toBeTruthy();
  });
});

describe('정조준', () => {
  it('겨눈 뒤 쏘고, 쓰러뜨리면 충전 없이 이어 쏜다. 여섯 발이 끝이다', () => {
    const { s, ctx, h } = battle(); charge(s);
    const list = Array.from({ length: 8 }, (_, i) => foe(s, h.pos.x + 200 + i * 40, h.pos.y + (i % 2 ? 120 : -120), 200));
    for (let i = 0; i < 6; i++) {
      expect(deadeyeReady(s), `${i}`).toBe(true);
      expect(aim(s, ctx, list[i])).toMatchObject({ ok: true, pending: true });
      expect(list[i].hp).toBeGreaterThan(0); // 아직 겨누는 중
      run(s, ctx, 1.2);
      expect(list[i].hp).toBeLessThanOrEqual(0);
    }
    expect(deadeyeReady(s)).toBe(false);
    expect(mstate(s, 'player').deadeyeBest).toBe(6);
    expect(aim(s, ctx, list[6])).toMatchObject({ ok: false });
  });
  it('못 쓰러뜨리면 이어지지 않는다', () => {
    const { s, ctx, h } = battle(); charge(s);
    const e = foe(s, h.pos.x + 200, h.pos.y, 9000); aim(s, ctx, e); run(s, ctx, 1.2);
    expect(e.hp).toBeLessThan(9000); expect(e.hp).toBeGreaterThan(8000);
    expect(deadeyeReady(s)).toBe(false); expect(mstate(s, 'player').charge).toBeLessThan(0.2);
  });
  it('겨누는 사이 다른 손에 쓰러지면 총알은 남는다. 창이 지나면 닫힌다', () => {
    const { s, ctx, h } = battle(); charge(s);
    const e = foe(s, h.pos.x + 200, h.pos.y); aim(s, ctx, e); run(s, ctx, 0.3);
    damageUnit(s, ctx, e, 99999, null, 999); run(s, ctx, 0.2);
    expect(deadeyeOpen(s)).toBe(true); expect(mstate(s, 'player').deadeye!.left).toBe(6);
    run(s, ctx, 5.2); expect(deadeyeOpen(s)).toBe(false);
  });
  it('겨누는 동안 서 있고, 쏘고 나면 다시 움직인다', () => {
    const { s, ctx, h } = battle(); charge(s); const speed = h.stats.moveSpeed;
    aim(s, ctx, foe(s, h.pos.x + 200, h.pos.y)); expect(h.stats.moveSpeed).toBe(0);
    run(s, ctx, 1.2); expect(h.stats.moveSpeed).toBeCloseTo(speed, 3);
  });
  it('표시된 적은 정말 한 발에 쓰러진다', () => {
    for (const hp of [150, 300, 500, 700]) {
      const { s, ctx, h } = battle(); charge(s);
      const e = foe(s, h.pos.x + 220, h.pos.y, hp); e.hp = hp * 0.7;
      const k = killShot(s, deadeyeMech(s, 'player')!, e);
      aim(s, ctx, e); run(s, ctx, 1.2); expect(e.hp <= 0, String(hp)).toBe(k);
    }
  });
  it('컴퓨터는 쓰러뜨릴 수 있는 적 가운데 가장 튼튼한 적을 고른다', () => {
    const { s, ctx, h } = battle(); charge(s);
    foe(s, h.pos.x + 150, h.pos.y, 60); const mid = foe(s, h.pos.x + 200, h.pos.y + 150, 240); foe(s, h.pos.x + 200, h.pos.y - 200, 5000);
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(mstate(s, 'player').deadeye!.aim!.uid).toBe(mid.uid);
  });
});

describe('현상금과 교리', () => {
  it('카야가 직접 쓰러뜨리면 자재를 받고, 교리를 고르면 받지 않는다', () => {
    for (const doc of [undefined, 'ky_docBig']) {
      const { s, ctx, h } = battle(doc); const e = foe(s, h.pos.x + 100, h.pos.y), f = foe(s, h.pos.x + 140, h.pos.y);
      damageUnit(s, ctx, f, 99999, null, 999); expect(mstate(s, 'player').bounty ?? 0).toBe(0);
      damageUnit(s, ctx, e, 99999, h.uid, 999); expect(mstate(s, 'player').bounty ?? 0).toBe(doc ? 0 : BOUNTY.normal);
    }
  });
  it('짧은 총열: 가까이만 겨눈다', () => {
    const { s, ctx, h } = battle('ky_docTwin'); charge(s);
    expect(aim(s, ctx, foe(s, h.pos.x + TWIN_REACH + 100, h.pos.y))).toMatchObject({ ok: false });
    expect(aim(s, ctx, foe(s, h.pos.x + TWIN_REACH - 60, h.pos.y))).toMatchObject({ ok: true });
  });
  it('꿰뚫는 탄: 길 위의 적이 모두 맞고 세 발까지다', () => {
    const { s, ctx, h } = battle('ky_docLine'); charge(s);
    const a = foe(s, h.pos.x + 150, h.pos.y, 900), b = foe(s, h.pos.x + 300, h.pos.y, 900), off = foe(s, h.pos.x + 200, h.pos.y + 120, 900);
    aim(s, ctx, b); expect(mstate(s, 'player').deadeye!.left).toBe(LINE.shots - 1); run(s, ctx, 1.2);
    expect(a.hp).toBeLessThan(900); expect(b.hp).toBeLessThan(900); expect(off.hp).toBe(900);
  });
  it('큰 건만: 더 아프고, 버틴 적은 피해를 더 받는다', () => {
    const p = battle(), q = battle('ky_docBig'); charge(q.s);
    const e = foe(p.s, p.h.pos.x + 200, p.h.pos.y, 9000), f = foe(q.s, q.h.pos.x + 200, q.h.pos.y, 9000);
    const base = shotDamage(p.s, deadeyeMech(p.s, 'player')!, e, 'player') / (p.h.stats.attackDamage / q.h.stats.attackDamage);
    expect(shotDamage(q.s, deadeyeMech(q.s, 'player')!, f, 'player') / base).toBeCloseTo(BIG.mul, 1);
    const before = f.stats.damageTaken ?? 1; aim(q.s, q.ctx, f); run(q.s, q.ctx, 1.2);
    expect(f.stats.damageTaken! / before).toBeCloseTo(1 + BIG.taken, 2); expect(deadeyeReady(q.s)).toBe(false);
  });
});

describe('스킬과 궁극기', () => {
  const cast = (s: BattleState, ctx: BattleCtx, id: string, pos: { x: number; y: number }) => { for (const e of skillById.get(id)!.effects) startEffect(s, e, 'player', pos, 0, 1, id); step(s, ctx); };
  it('올가미: 끌려와 묶이고 다친다', () => {
    const { s, ctx, h } = battle(); const e = foe(s, h.pos.x + 290, h.pos.y, 900), p = { x: h.pos.x + 200, y: h.pos.y };
    cast(s, ctx, 'ky_lasso', p); expect(e.hp).toBeLessThan(900); expect(e.pos.x - p.x).toBeLessThan(60); expect(e.slowFactor).toBe(0);
  });
  it('연막 구르기: 적 반대로 구르고, 연막 안의 적은 사거리가 짧아진다', () => {
    const { s, ctx, h } = battle(); const x = h.pos.x, e = foe(s, x + 60, h.pos.y, 90000), r = e.stats.attackRange;
    h.pos.x = x; mstate(s, 'player').charge = 0; cast(s, ctx, 'ky_roll', { x: 0, y: 0 });
    expect(h.pos.x).toBeLessThan(x - 20); expect(mstate(s, 'player').charge).toBeGreaterThan(0.29);
    run(s, ctx, 0.2); expect(e.stats.attackRange).toBeCloseTo(r * 0.6, 1); run(s, ctx, 6.6); expect(e.stats.attackRange).toBeCloseTo(r, 1);
  });
  it('부관의 한 발: 가장 튼튼한 적 하나만', () => {
    const { s, ctx, h } = battle(); const a = foe(s, h.pos.x + 200, h.pos.y, 900), b = foe(s, h.pos.x + 230, h.pos.y, 500);
    for (const e of commanderById.get('kaya')!.deputy.skill.effects) startEffect(s, e, 'player', { ...a.pos }, 0, 1); step(s, ctx);
    expect(900 - a.hp).toBeGreaterThanOrEqual(340); expect(900 - a.hp).toBeLessThan(400); expect(b.hp).toBe(500);
  });
  it('정오의 여섯 발: 여섯 발을 다 쏘고, 겨눈 적이 사라지면 다음 적을 쏜다', () => {
    const { s, ctx, h } = battle(undefined, Math.max(20, ULT_UNLOCK)); s.ult!.player!.charge = 1;
    const list = Array.from({ length: 4 }, (_, i) => foe(s, h.pos.x + 150 + i * 60, h.pos.y + 80, 380));
    const big = foe(s, h.pos.x + 200, h.pos.y - 150, 9000);
    expect(canUlt(s, 'player').ok).toBe(true); expect(castUlt(s, ctx, 'player', h.pos).ok).toBe(true); step(s, ctx);
    const r = s.ultRuns!.find((x) => x.kind === 'highNoon'); expect(r).toBeTruthy();
    run(s, ctx, 3.6);
    expect(list.every((e) => e.hp <= 0)).toBe(true); expect(big.hp).toBeLessThan(8000);
    expect(s.ultRuns!.some((x) => x.kind === 'highNoon')).toBe(false);
  });
});
