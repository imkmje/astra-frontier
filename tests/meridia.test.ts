/* 5.105: 메리디아 (항성 · 해시계지기) — 해시계 세우기 · 도는 볕 · 정오 · 정각의 종 · 교리 셋 · 한낮 · 태엽 감기 · 차양 · 해바늘 · 열두 번의 정오 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { CHIME, NOON_MUL, STILL, TWIN, dialCharges, dialOf, planDial, touchDial } from '../src/engine/sundial';
import { castIdle } from '../src/engine/castReady';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'meridia', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#ffd27a', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
// 거의 멈춰 세운다 (이동 속도 0 은 시설로 쳐서 잠들지 않는다)
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.98 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'md_ward') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }]);
  u.hp = u.stats.maxHp;
  return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;

const charge = (s: BattleState, n = 2) => { s.mechanic.dialCharges = n; };
const E0 = 0;

describe('메리디아 (5.105)', () => {
  it('데이터: 항성 기원, 순서 55, 병력 셋, 해시계, 열두 번의 정오', () => {
    const c = commanderById.get('meridia')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['메리디아', '해시계지기', '항성', 55]);
    expect(c.units.map((u) => u.id)).toEqual(['md_ward', 'md_archer', 'md_needle']);
    expect(c.mechanic?.type).toBe('sundial');
    expect(c.ultimate?.special?.kind).toBe('twelveNoons');
    expect(c.skills.map((k) => k.id)).toEqual(['md_flare', 'md_wind', 'md_awning']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('meridia', 'nox')?.kind).toBe('숙적');
  });

  it('14초마다 볕 하나. 밖을 누르면 세우거나 옮기고, 안을 누르면 바늘이 그쪽에 멈춘다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y);
    expect(touchDial(s, ctx, at)).toEqual({ ok: false, reason: 'charge' });
    run(s, ctx, 14.2); expect(dialCharges(s)).toBe(1);
    expect(touchDial(s, ctx, { x: at.x + 900, y: at.y })).toEqual({ ok: false, reason: 'noTarget' });
    expect(touchDial(s, ctx, at)).toEqual({ ok: true });
    const d = dialOf(s)!; expect([d.x, d.y]).toEqual([at.x, at.y]);
    charge(s); expect(touchDial(s, ctx, { x: at.x, y: at.y + 100 }).ok).toBe(true);
    expect(dialOf(s)!.ang).toBeCloseTo(Math.PI / 2, 5);
    run(s, ctx, 4.5); expect(dialOf(s)!.ang).toBeCloseTo(Math.PI / 2, 5); // 정오 5초
    run(s, ctx, 1.5); expect(dialOf(s)!.ang).toBeGreaterThan(Math.PI / 2 + 0.3);
    charge(s); expect(touchDial(s, ctx, { x: at.x + 330, y: at.y }).ok).toBe(true);
    expect(dialOf(s)!.x).toBeCloseTo(at.x + 330, 5);
  });

  it('볕에 든 적만 타고, 한 바퀴에 한 번 종이 울린다', () => {
    const { s, ctx, at } = setup(), u = mine(s, at.x - 60, at.y); charge(s); keyedBuff(s, u, 'noAtk', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]);
    touchDial(s, ctx, at); dialOf(s)!.ang = Math.PI / 2;
    const lit = still(s, foe(s, at.x, at.y + 140, 9000)), dark = still(s, foe(s, at.x, at.y - 140, 9000));
    run(s, ctx, 0.9);
    expect(lost(lit)).toBeGreaterThan(20); expect(lost(dark)).toBe(0);
    run(s, ctx, 5.3); expect(lost(dark)).toBeGreaterThan(20); // 반 바퀴 뒤에 반대쪽
    const h = lost(lit); u.hp = u.stats.maxHp * 0.4;
    run(s, ctx, 5.9);
    expect(lost(lit) - h).toBeGreaterThanOrEqual(CHIME.damage - 1);
    expect(u.hp / u.stats.maxHp).toBeGreaterThan(0.45);
  });

  it('정오: 볕이 1.5배로 세지고, 볕에 든 아군은 공격이 빨라진다', () => {
    const burn = (noon: boolean) => {
      const { s, ctx, at } = setup(), u = mine(s, at.x + 60, at.y); charge(s); touchDial(s, ctx, at);
      const e = still(s, foe(s, at.x + 150, at.y, 9000)), cd = u.stats.attackCooldown;
      keyedBuff(s, u, 'noAtk', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]);
      if (noon) touchDial(s, ctx, { x: at.x + 150, y: at.y }); else dialOf(s)!.ang = -0.2;
      run(s, ctx, 0.76);
      expect(u.stats.attackCooldown).toBeLessThan(cd * 0.85);
      return lost(e);
    };
    expect(burn(true) / burn(false)).toBeCloseTo(NOON_MUL, 1);
  });

  it('두 바늘: 앞뒤를 함께, 75%씩 태운다. 종은 울리지 않는다', () => {
    const { s, ctx, at } = setup(15, 'md_docTwin'), u = mine(s, at.x - 60, at.y); charge(s); keyedBuff(s, u, 'noAtk', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]); touchDial(s, ctx, at); dialOf(s)!.ang = Math.PI / 2;
    const a = still(s, foe(s, at.x, at.y + 140, 9000)), b = still(s, foe(s, at.x, at.y - 140, 9000));
    run(s, ctx, 0.76);
    expect(lost(a)).toBeGreaterThan(15); expect(lost(b)).toBeCloseTo(lost(a), 0);
    expect(lost(a)).toBeLessThanOrEqual(60 * TWIN * 0.76);
  });

  it('그늘: 볕 반대쪽 아군은 덜 맞고 적은 느려진다', () => {
    const { s, ctx, at } = setup(15, 'md_docShade'), u = mine(s, at.x - 120, at.y), v = mine(s, at.x + 120, at.y); charge(s); touchDial(s, ctx, at);
    touchDial(s, ctx, { x: at.x + 100, y: at.y });
    const e = foe(s, at.x - 150, at.y + 20);
    run(s, ctx, 0.5);
    expect(e.slowFactor).toBeLessThan(1); expect(e.slowUntil).toBeGreaterThan(s.time);
    const [hu, hv] = [u.hp, v.hp];
    damageUnit(s, ctx, u, 100, null, 999); damageUnit(s, ctx, v, 100, null, 999);
    expect(hu - u.hp).toBeCloseTo((hv - v.hp) * 0.75, 0);
  });

  it('멈춘 해: 돌지 않고, 오래 비출수록 세진다', () => {
    const { s, ctx, at } = setup(15, 'md_docStill'); mine(s, at.x, at.y + 60); charge(s); touchDial(s, ctx, at); dialOf(s)!.ang = E0;
    const e = still(s, foe(s, at.x + 140, at.y, 30000));
    run(s, ctx, 1); const first = lost(e);
    run(s, ctx, 11); expect(dialOf(s)!.ang).toBeCloseTo(E0, 5);
    const h = lost(e); run(s, ctx, 1);
    expect((lost(e) - h) / first).toBeGreaterThan(1 + STILL.max * 0.7);
  });

  it('한낮은 볕에 든 적을 1.6배로 친다. 태엽 감기는 해시계가 있어야 하고 세 배로 돈다. 차양은 낫게 하고 덜 맞게 한다', () => {
    const { s, ctx, at } = setup(); s.ether = 999;
    const wind = commanderById.get('meridia')!.skills[1];
    expect(castIdle(s, wind)).toContain('해시계가 없습니다');
    const u = mine(s, at.x, at.y + 80); charge(s); touchDial(s, ctx, at); touchDial(s, ctx, { x: at.x + 60, y: at.y });
    const a = still(s, foe(s, at.x + 60, at.y, 9000)), b = still(s, foe(s, at.x - 60, at.y, 9000));
    expect(castSkill(s, ctx, 0, at).ok).toBe(true); step(s, ctx); step(s, ctx);
    expect(lost(a) / lost(b)).toBeGreaterThan(1.5);
    expect(castIdle(s, wind)).toBeNull();
    const g = dialOf(s)!.ang; expect(castSkill(s, ctx, 1, at).ok).toBe(true); run(s, ctx, 1);
    expect(dialOf(s)!.ang - g).toBeGreaterThan(1.3);
    u.hp = u.stats.maxHp * 0.3; expect(castSkill(s, ctx, 2, u.pos).ok).toBe(true); step(s, ctx); step(s, ctx);
    expect(u.hp / u.stats.maxHp).toBeGreaterThan(0.41);
    expect(u.stats.damageTaken ?? 1).toBeCloseTo(0.8, 2);
  });

  it('떠도는 해바늘은 둘레를 태우고, 그 둘레도 볕이다 (볕살 사수 +30%)', () => {
    const { s, ctx, at } = setup(), n = mine(s, at.x, at.y, 'md_needle'), ar = mine(s, at.x - 100, at.y, 'md_archer');
    const e = still(s, foe(s, at.x + 60, at.y, 9000)), far = still(s, foe(s, at.x + 400, at.y, 9000));
    keyedBuff(s, n, 'q', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]); run(s, ctx, 1);
    expect(lost(e)).toBeGreaterThan(8); expect(lost(far)).toBe(0);
    s.dialOn = true;
    const [h1, h2] = [e.hp, far.hp];
    damageUnit(s, ctx, e, 100, ar.uid, 999); damageUnit(s, ctx, far, 100, ar.uid, 999);
    expect((h1 - e.hp) / (h2 - far.hp)).toBeCloseTo(1.3, 1);
  });

  it('열두 번의 정오: 열두 시부터 한 바퀴 치고, 끝에 모두 터진다', () => {
    const { s, ctx, at } = setup(Math.max(10, ULT_UNLOCK));
    const n = still(s, foe(s, at.x, at.y - 200, 30000)), q = still(s, foe(s, at.x, at.y + 200, 30000)), out = still(s, foe(s, at.x + 700, at.y, 30000));
    s.ult!.player!.charge = 1; expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    run(s, ctx, 1); expect(lost(n)).toBeGreaterThan(100); expect(lost(q)).toBe(0);
    run(s, ctx, 4); expect(lost(q)).toBeGreaterThan(100);
    const h = lost(q); run(s, ctx, 5); expect(lost(q) - h).toBeGreaterThan(200); expect(lost(out)).toBe(0);
    expect(s.ultRuns?.some((r) => r.kind === 'twelveNoons') ?? false).toBe(false);
  });

  it('컴퓨터: 맞붙은 자리에 세우고, 적이 많은 쪽에 정오를 세운다. 안내는 정오를 세울 때까지 뜬다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 3; i++) mine(s, at.x, at.y + i * 25);
    expect(mechanicHint(s)?.key).toBe('dial-charge'); charge(s, 2);
    expect(planDial(s, ctx, 'player')).toBe(false); expect(mechanicHint(s)?.key).toBe('dial-ready');
    for (let i = 0; i < 6; i++) still(s, foe(s, at.x + 120 + (i % 3) * 25, at.y + (i % 2) * 25));
    expect(planDial(s, ctx, 'player')).toBe(true); expect(mechanicHint(s)?.key).toBe('dial-noon');
    expect(planDial(s, ctx, 'player')).toBe(true); expect(mechanicHint(s)).toBeNull();
    expect(dialOf(s)!.noonUntil).toBeGreaterThan(s.time);
  });
});
