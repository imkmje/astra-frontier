/* 5.35: 그리다 (서리 · 눈사태 장군) — 눈덩이 키우기 · 말아 넣기 · 정예 밀어내기 · 보스에 막힘 · 지형 부서짐 · 언 적 1.5배 · 두 개 모으기
 *       · 산악 보병 작은 눈덩이 · 설산 거인 걷어차기 · 눈더미 · 눈사태 경보 · 급속 동결 · 대눈사태 · 봇 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { ballDamage, ballRadius, burstWanted, frozen, snowCharges, splitWanted, useAvalanche } from '../src/engine/avalanche';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, Snowball, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'grida') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#9fd8ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at, base };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const mine = (s: BattleState, x: number, y: number, id = 'gd_infantry') => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  return u;
};
/** 적: 공격하지 않고 거의 움직이지 않는다 (움직임이 0 이면 시설로 본다) */
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const boss = (s: BattleState, x: number, y: number) => foe(s, x, y, 50000, 'en_hiveMother');
/** at 에서 오른쪽(+x)으로 굴린다 */
const roll = (s: BattleState, ctx: Ctx, at: { x: number; y: number }, n = 2) => {
  mstate(s).snowCharges = n;
  const r = useAvalanche(s, ctx, { x: at.x + 600, y: at.y }, 'player', { ...at });
  if (!r.ok) throw new Error('roll ' + r.reason);
  return r.balls;
};
const balls = (s: BattleState): Snowball[] => s.snowballs ?? [];

describe('그리다 (5.35)', () => {
  it('데이터: 서리 기원, 병력 셋, 눈사태, 대눈사태, 교리 6·10·15, 부관, 짝', () => {
    const c = commanderById.get('grida')!;
    expect([c.name, c.title, c.origin]).toEqual(['그리다', '눈사태 장군', '서리']);
    expect(c.units.map((u) => u.id)).toEqual(['gd_infantry', 'gd_slinger', 'gd_giant']);
    expect(c.units.map((u) => [u.stats.maxHp, u.stats.attackDamage])).toEqual([[300, 14], [220, 18], [1400, 45]]);
    expect(c.units.map((u) => [u.cost.alloy, u.cost.ether ?? 0])).toEqual([[75, 0], [110, 15], [230, 50]]);
    expect(c.units.find((u) => u.id === 'gd_slinger')!.stats.attackRange).toBe(240);
    expect(c.units.find((u) => u.id === 'gd_giant')!.maxActive).toBe(3);
    const m = c.mechanic!;
    if (m.type !== 'avalanche') throw new Error('mech');
    expect([m.reach, m.speed, m.startRadius, m.growEvery, m.maxRadius, m.damage, m.maxDamage, m.maxHeld, m.heldDps, m.release]).toEqual([1100, 220, 40, 25, 90, 40, 160, 6, 20, 2]);
    expect([m.bossDamage, m.crashRadius, m.crashDamage, m.frozenMul, m.recharge, m.maxCharges]).toEqual([250, 150, 60, 1.5, 25, 2]);
    expect(c.ultimate?.special?.kind).toBe('avalancheWall');
    expect(c.skills.map((k) => k.id)).toEqual(['gd_drift', 'gd_alarm', 'gd_flash']);
    expect(c.skills.map((k) => [k.cooldown, k.etherCost])).toEqual([[25, 20], [30, 20], [28, 25]]);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(c.deputy?.skill.id).toBe('gd_deputyRoll');
    expect(pairOf('grida', 'borea')).toBeTruthy();
  });

  it('눈덩이: 25 구를 때마다 반지름 +1, 90 에서 멈추고, 접촉 피해도 40 → 160 으로 오른다', () => {
    const { s, ctx, at } = setup();
    const [b] = roll(s, ctx, at);
    expect(ballRadius(b)).toBe(40);
    expect(ballDamage(b)).toBe(40);
    run(s, ctx, 1);
    expect(ballRadius(b)).toBeCloseTo(40 + b.rolled / 25, 3);
    expect(b.rolled).toBeCloseTo(220, -1);
    // 지형을 비켜 가도록 직접 굴린 거리만 바꿔 본다
    b.rolled = 1000;
    expect(ballRadius(b)).toBe(80);
    b.rolled = 1300;
    expect(ballRadius(b)).toBe(90);
    expect(ballDamage(b)).toBe(160);
  });

  it('말아 넣기: 일반 적은 6까지 말리고(못 움직이고 초당 20), 나머지는 밀린다. 멈추면 풀려나며 2초 얼어붙는다', () => {
    const { s, ctx, at } = setup();
    const foes = Array.from({ length: 8 }, (_, i) => foe(s, at.x + 120 + i * 30, at.y + (i % 2 ? 8 : -8)));
    const [b] = roll(s, ctx, at);
    b.reach = 500;
    run(s, ctx, 1.2);
    expect(b.held.length).toBe(6);
    const held = foes.filter((u) => u.snowBall === b.id);
    expect(held.length).toBe(6);
    expect(held.every((u) => frozen(s, u))).toBe(true);
    const h0 = held[0].hp;
    run(s, ctx, 0.5);
    expect(h0 - held[0].hp).toBeGreaterThan(8);
    run(s, ctx, 1.5); // 500 다 굴러 멈춘다
    expect(balls(s).length).toBe(0);
    expect(held.every((u) => u.snowBall === undefined && frozen(s, u))).toBe(true);
    run(s, ctx, 2.2);
    expect(held.some((u) => frozen(s, u))).toBe(false);
  });

  it('정예·중장갑: 말리지 않고 밀려나며 냉기', () => {
    const { s, ctx, at } = setup();
    const el = foe(s, at.x + 200, at.y);
    el.elite = true;
    const hv = foe(s, at.x + 200, at.y + 30, 5000, 'en_crusher');
    const x0 = el.pos.x, x1 = hv.pos.x;
    const [b] = roll(s, ctx, at);
    run(s, ctx, 1);
    expect(b.held.length).toBe(0);
    expect(el.snowBall).toBeUndefined();
    expect(el.pos.x - x0).toBeGreaterThan(50);
    expect(hv.pos.x - x1).toBeGreaterThan(50);
    expect(el.chilledUntil ?? 0).toBeGreaterThan(s.time);
    expect(el.hp).toBeLessThan(el.stats.maxHp);
  });

  it('보스: 눈덩이를 멈추고 250 × (반지름/90) 피해, 눈덩이는 부서진다', () => {
    const { s, ctx, at } = setup();
    const bs = boss(s, at.x + 400, at.y);
    const [b] = roll(s, ctx, at);
    let r = 0;
    for (let i = 0; i < 90 && balls(s).length; i++) { r = ballRadius(b); step(s, ctx); }
    expect(balls(s).length).toBe(0);
    const dealt = bs.stats.maxHp - bs.hp;
    expect(dealt).toBeGreaterThan(250 * (r / 90) * 0.8);
    expect(dealt).toBeLessThan(250 * (r / 90) * 1.3);
    expect(s.snowFx?.some((f) => f.kind === 'boss')).toBe(true);
  });

  it('지형에 부딪히면 부서지며 반경 150 냉기 폭발 (60 피해 + 냉기)', () => {
    const { s, ctx, at } = setup();
    const wx = at.x + 300;
    const rock = [{ x: wx, y: at.y - 60 }, { x: wx + 80, y: at.y - 60 }, { x: wx + 80, y: at.y + 60 }, { x: wx, y: at.y + 60 }];
    const map = { ...ctx.mission.map, terrain: { ...(ctx.mission.map.terrain ?? {}), blockers: [rock] } };
    const c2 = { ...ctx, mission: { ...ctx.mission, map } } as Ctx;
    const side = foe(s, wx - 40, at.y + 110); // 길 밖, 바위 곁
    roll(s, c2, at);
    run(s, c2, 2);
    expect(balls(s).length).toBe(0);
    expect(s.snowFx?.some((f) => f.kind === 'crash')).toBe(true);
    expect(side.stats.maxHp - side.hp).toBeGreaterThanOrEqual(55);
    expect(side.chilledUntil ?? 0).toBeGreaterThan(s.time);
  });

  it('이미 언 적을 말면 접촉 피해와 말린 피해가 1.5배', () => {
    const { s, ctx, at } = setup();
    const a = foe(s, at.x + 150, at.y - 10), f = foe(s, at.x + 150, at.y + 10);
    f.slowFactor = 0; f.slowUntil = s.time + 5; f.chilledUntil = s.time + 5;
    const [b] = roll(s, ctx, at);
    run(s, ctx, 0.6);
    expect(b.held.map((h) => h.uid).sort()).toEqual([a.uid, f.uid].sort());
    expect(b.held.find((h) => h.uid === f.uid)!.mul).toBe(1.5);
    expect(b.held.find((h) => h.uid === a.uid)!.mul).toBe(1);
    const da = a.stats.maxHp - a.hp, df = f.stats.maxHp - f.hp;
    expect(df / da).toBeGreaterThan(1.4);
  });

  it('두 개까지 모은다: 25초마다 하나, 다 쓰면 굴릴 수 없다', () => {
    const { s, ctx, at } = setup();
    expect(snowCharges(s)).toBe(0);
    run(s, ctx, 25.2);
    expect(snowCharges(s)).toBe(1);
    run(s, ctx, 25.2);
    expect(snowCharges(s)).toBe(2);
    run(s, ctx, 30);
    expect(snowCharges(s)).toBe(2);
    expect(useAvalanche(s, ctx, { x: at.x + 600, y: at.y }, 'player', at).ok).toBe(true);
    expect(useAvalanche(s, ctx, { x: at.x + 600, y: at.y }, 'player', at).ok).toBe(true);
    const r = useAvalanche(s, ctx, { x: at.x + 600, y: at.y }, 'player', at);
    expect(r.ok ? '' : r.reason).toBe('charge');
  });

  it('산악 보병: 12초마다 작은 눈덩이(반지름 20, 40 피해, 말지 않음)', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const f = foe(s, at.x + 250, at.y);
    run(s, ctx, 6.2);
    const sm = balls(s).filter((b) => b.kind === 'small');
    expect(sm.length).toBe(1);
    expect(ballRadius(sm[0])).toBe(20);
    run(s, ctx, 2);
    expect(f.snowBall).toBeUndefined();
    expect(f.stats.maxHp - f.hp).toBeGreaterThanOrEqual(38);
    expect(f.stats.maxHp - f.hp).toBeLessThanOrEqual(45);
    run(s, ctx, 6);
    expect(balls(s).filter((b) => b.kind === 'small').length).toBe(0);
    run(s, ctx, 4.5);
    expect(balls(s).some((b) => b.kind === 'small')).toBe(true); // 다음 한 번
  });

  it('설산 거인: 곁(150)을 지나는 내 눈덩이를 적 무리 쪽으로 걷어차 20% 키운다, 눈덩이마다 한 번', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x + 200, at.y + 120, 'gd_giant');
    mine(s, at.x + 300, at.y + 120, 'gd_giant');
    const f = foe(s, at.x + 300, at.y - 400);
    foe(s, at.x + 330, at.y - 420);
    const [b] = roll(s, ctx, at);
    run(s, ctx, 1.5);
    expect(b.kicked).toBe(true);
    expect(b.bonus).toBeGreaterThan(8);
    expect(b.bonus).toBeLessThan(12);
    expect(Math.sin(b.dir)).toBeLessThan(-0.5); // 위쪽 적 무리로
    expect(s.snowFx?.filter((x) => x.kind === 'kick').length).toBe(1);
    run(s, ctx, 2.5);
    expect(f.hp).toBeLessThan(f.stats.maxHp);
  });

  it('눈더미 쌓기: 지나가는 눈덩이 +15 (한 번), 안의 적 이동 -20%', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 500;
    const slot = s.skills.findIndex((k) => k.skillId === 'gd_drift');
    expect(castSkill(s, ctx, slot, { x: at.x + 300, y: at.y }, 0).ok).toBe(true);
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 300, y: at.y + 150 }, { type: 'idle' })!;
    run(s, ctx, 0.2);
    expect(e.slowFactor).toBeCloseTo(0.8, 5);
    const [b] = roll(s, ctx, at);
    b.dir = 0;
    run(s, ctx, 3);
    expect(b.bonus).toBe(15);
    expect(b.drifts?.length).toBe(1);
  });

  it('눈사태 경보: 다음 눈덩이가 셋으로 갈라진다(±20°, 최대 반지름 60)', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 500;
    const slot = s.skills.findIndex((k) => k.skillId === 'gd_alarm');
    expect(castSkill(s, ctx, slot, at, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    const bs = roll(s, ctx, at);
    expect(bs.length).toBe(3);
    const d = bs.map((b) => Math.round((b.dir * 180) / Math.PI)).sort((a, c) => a - c);
    expect(d).toEqual([-20, 0, 20]);
    expect(bs.every((b) => b.maxR === 60)).toBe(true);
    expect(roll(s, ctx, at).length).toBe(1); // 한 번만
  });

  it('급속 동결: 굴러가는 눈덩이가 그 자리에서 터진다 (반경 180, 120 × 크기/90), 말린 적은 3초 얼어붙는다', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 500;
    const a = foe(s, at.x + 120, at.y);
    const side = foe(s, at.x + 320, at.y + 150);
    const [b] = roll(s, ctx, at);
    run(s, ctx, 1);
    expect(a.snowBall).toBe(b.id);
    const r = ballRadius(b), a0 = a.hp, s0 = side.hp;
    const slot = s.skills.findIndex((k) => k.skillId === 'gd_flash');
    expect(castSkill(s, ctx, slot, at, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    expect(balls(s).length).toBe(0);
    expect(a.snowBall).toBeUndefined();
    expect(a0 - a.hp).toBeGreaterThan(120 * (r / 90) * 0.9);
    expect(s0 - side.hp).toBeGreaterThan(0);
    run(s, ctx, 2.5);
    expect(frozen(s, a)).toBe(true);
    run(s, ctx, 0.8);
    expect(frozen(s, a)).toBe(false);
  });

  it('대눈사태: 군대 뒤에서 눈 벽이 6초 쓸고 간다 — 200 피해(보스 절반)·밀어내고 3초 얼림(보스는 냉기만), 끝나면 눈덩이 가득', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    mine(s, at.x, at.y);
    const e = foe(s, at.x + 300, at.y + 50);
    const bs = boss(s, at.x + 320, at.y - 120);
    const far = foe(s, at.x + 300, at.y + 500);
    const same = foe(s, at.x + 250, at.y + 150, 50000); // 보스와 체력이 같은 일반 적
    mstate(s).snowCharges = 0;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', { x: at.x + 600, y: at.y }, 0).ok).toBe(true);
    const x0 = e.pos.x;
    run(s, ctx, 3);
    expect(e.stats.maxHp - e.hp).toBeGreaterThanOrEqual(190);
    expect(e.pos.x - x0).toBeGreaterThan(60);
    expect(frozen(s, e)).toBe(true);
    const bd = bs.stats.maxHp - bs.hp;
    // 궁극기 비례 피해가 더해지므로 값 대신 같은 체력의 일반 적과 견준다 (보스는 절반 · 비례 피해 상한)
    expect(bd).toBeGreaterThan(0);
    expect(bd).toBeLessThan((same.stats.maxHp - same.hp) * 0.75);
    expect(frozen(s, bs)).toBe(false);
    expect(far.hp).toBe(far.stats.maxHp);
    expect(snowCharges(s)).toBe(0);
    run(s, ctx, 3.2);
    expect(snowCharges(s)).toBe(2);
  });

  it('봇: 적이 몰린 곳(멀리 있는 무리 우선)으로 굴린다. 적이 없으면 쓰지 않는다. 경보·동결도 때를 본다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    mstate(s).snowCharges = 2;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    for (let i = 0; i < 6; i++) foe(s, at.x + 600 + i * 25, at.y + (i % 2) * 20);
    expect(splitWanted(s, 'player')).toBe(true);
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    const [b] = balls(s);
    expect(Math.abs(Math.sin(b.dir))).toBeLessThan(0.2);
    expect(snowCharges(s)).toBe(1);
    run(s, ctx, 3);
    expect(burstWanted(s, 'player', 180)).toBe(true);
  });

  it('장치 안내: 모이는 중 · 굴릴 준비', () => {
    const { s } = setup();
    const k0 = mechanicHint(s)?.key;
    mstate(s).snowCharges = 1;
    const k1 = mechanicHint(s)?.key;
    expect(k0).toBeTruthy();
    expect(k1).toBeTruthy();
    expect(k0).not.toBe(k1);
  });
});
