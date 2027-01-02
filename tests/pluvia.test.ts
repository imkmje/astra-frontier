/* 7.0: 플루비아 (여럿이 된 하나) · 새 기원 물결족 — 흘러듦 · 나눠 담기 · 교리 셋 · 스킬 셋 · 하나의 바다 */
import { describe, it, expect } from 'vitest';
import { activeCount, armyCount, castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { missions, commanders, unitById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { ORIGINS, originSynergy } from '../src/data/origins';
import { defenseIdsFor } from '../src/data/defenses';
import { planPour, pourPlan, usePour } from '../src/engine/pour';
import { mechanicAimRadius, rechargeSeconds, useMechanicAt } from '../src/engine/mechanics';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(level = 10, doctrineId?: string, main = 'pluvia') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#a9d9d2', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = []; s.resources.ether = 999;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  step(s, ctx);
  return { s, ctx, at: { x: base.pos.x + 400, y: base.pos.y } };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, hp = 50000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp; u.shield = 0; return u;
};
const mine = (s: BattleState, x: number, y: number, id = 'pl_cup', who: 'player' | 'allyAI' = 'player') => spawnUnit(s, id, 'player', who, { x, y }, { type: 'idle' })!;
const slot = (s: BattleState, id: string) => s.skills.findIndex((k) => k.skillId === id);
const full = (s: BattleState) => { s.mechanic.charge = 1; };
const three = (s: BattleState, at: { x: number; y: number }, id = 'pl_cup', n = 3) => Array.from({ length: n }, (_, i) => mine(s, at.x + i * 30, at.y, id));
const big = (s: BattleState, id = 'pl_cupBig') => s.units.filter((u) => u.defId === id && u.hp > 0);
const live = (s: BattleState, id: string) => s.units.filter((u) => u.defId === id && u.hp > 0);
const merged = (s: BattleState, ctx: Ctx, at: { x: number; y: number }, id = 'pl_cup', n = 3): UnitState => { three(s, at, id, n); run(s, ctx, 0.1); full(s); expect(usePour(s, ctx, at)).toEqual({ ok: true }); run(s, ctx, 0.1); return big(s, `${id}Big`)[0]; };

describe('7.0 물결족과 플루비아', () => {
  it('병력 셋·짝 셋·기원 특성·방어 시설이 있다', () => {
    const c = commanders.find((x) => x.id === 'pluvia')!; expect(c.units).toHaveLength(3); expect(c.origin).toBe('물결');
    for (const o of ['borea', 'tonica', 'igna']) expect(pairOf('pluvia', o), o).toBeTruthy();
    expect(ORIGINS['물결']?.trait.name).toBe('흘러듦'); expect(defenseIdsFor('물결')).toEqual(['df_tideJar', 'df_springBowl']); for (const d of defenseIdsFor('물결')) expect(unitById.get(d)).toBeTruthy();
    expect(originSynergy(c, null, undefined).count).toBe(1);
  });
  it('흘러듦: 쓰러지면 곁의 가장 다친 아군이 최대 체력의 20%만큼 낫는다', () => {
    const { s, ctx, at } = setup(); const [a, b, c] = three(s, at); run(s, ctx, 0.1); const far = mine(s, at.x + 400, at.y); b.hp = 50; c.hp = 150; far.hp = 10; const k = a.stats.maxHp * 0.2;
    damageUnit(s, ctx, a, 1e6, 0); expect(b.hp).toBeCloseTo(50 + k, 3); expect(c.hp).toBe(150); expect(far.hp).toBe(10);
  });
  it('셋을 합치면 체력은 셋의 합, 공격력은 합의 90%', () => {
    const { s, ctx, at } = setup(1); const [a, b] = three(s, at); run(s, ctx, 0.1); const hp = a.stats.maxHp, atk = a.stats.attackDamage; a.hp = hp / 2; b.hp = hp / 2; const n = armyCount(s);
    full(s); expect(useMechanicAt(s, ctx, { ...at })).toEqual({ ok: true }); expect(s.mechanic.charge).toBe(0); run(s, ctx, 0.05);
    const u = big(s)[0]; expect(live(s, 'pl_cup')).toHaveLength(0); expect(u.stats.maxHp / (hp * 3)).toBeCloseTo(1, 2); expect(u.stats.attackDamage / (atk * 3)).toBeCloseTo(0.9, 1); expect(u.hp / u.stats.maxHp).toBeCloseTo(2 / 3 + 0.15, 2);
    expect(armyCount(s)).toBe(n); expect(rechargeSeconds(s)).toBeCloseTo(8, 3); expect(mechanicAimRadius(s)).toBe(110);
  });
  it('물동이도 셋의 합과 90%', () => { const { s, ctx, at } = setup(1); const j = mine(s, at.x, at.y + 300, 'pl_jar'); run(s, ctx, 0.1); const u = merged(s, ctx, at, 'pl_jar'); expect(u.stats.maxHp / (j.stats.maxHp * 3)).toBeCloseTo(1, 2); expect(u.stats.attackDamage / (j.stats.attackDamage * 3)).toBeCloseTo(0.9, 1); });
  it('큰 몸을 누르면 셋으로 나뉘어 같은 체력 비율을 갖고 빨라진다', () => {
    const { s, ctx, at } = setup(); const u = merged(s, ctx, at); u.hp = u.stats.maxHp * 0.4; const n = armyCount(s); full(s); expect(usePour(s, ctx, { ...u.pos })).toEqual({ ok: true }); run(s, ctx, 0.05);
    const l = live(s, 'pl_cup'); expect(l).toHaveLength(3); expect(big(s)).toHaveLength(0); for (const x of l) expect(x.hp / x.stats.maxHp).toBeCloseTo(0.55, 2); expect(armyCount(s)).toBe(n); const fast = l[0].stats.moveSpeed; run(s, ctx, 4.2); expect(fast / l[0].stats.moveSpeed).toBeCloseTo(1.4, 2);
  });
  it('둘뿐이거나 멀면 합치지 못하고, 수문은 대상이 아니다', () => {
    const { s, at } = setup(); three(s, at, 'pl_cup', 2); mine(s, at.x + 500, at.y); mine(s, at.x, at.y + 300, 'pl_gate'); full(s); expect(pourPlan(s, at)).toMatchObject({ ok: false, reason: 'few', have: 2 }); expect(pourPlan(s, { x: at.x, y: at.y + 300 })).toMatchObject({ ok: false, reason: 'noTarget' });
  });
  it('큰 물: 다섯을 합치고 공격력은 합의 100%', () => {
    const { s, ctx, at } = setup(15, 'pl_docGreat'); const o = mine(s, at.x, at.y + 400); three(s, at, 'pl_cup', 4); run(s, ctx, 0.1); full(s); expect(pourPlan(s, at)).toMatchObject({ ok: false, reason: 'few' }); const atk = o.stats.attackDamage, hp = o.stats.maxHp;
    mine(s, at.x, at.y + 40); usePour(s, ctx, at); run(s, ctx, 0.1); const u = big(s)[0]; expect(u.poured).toBe(5); expect(u.stats.maxHp / (hp * 5)).toBeCloseTo(1, 1); expect(u.stats.attackDamage / (atk * 5)).toBeCloseTo(1, 1); expect(u.hp / u.stats.maxHp).toBeCloseTo(1, 2);
    full(s); usePour(s, ctx, { ...u.pos }); expect(live(s, 'pl_cup')).toHaveLength(6);
  });
  it('잔물결: 넷으로 나뉘고 넷째는 12초 뒤 사라지며 합칠 수 없다', () => {
    const { s, ctx, at } = setup(15, 'pl_docRipple'); const u = merged(s, ctx, at); full(s); usePour(s, ctx, { ...u.pos }); expect(live(s, 'pl_cup')).toHaveLength(4); full(s); const p = pourPlan(s, at); expect(p.ok && p.units.every((x) => x.expireAt === undefined)).toBe(true); run(s, ctx, 12.3); expect(live(s, 'pl_cup')).toHaveLength(3);
  });
  it('스며듦: 합칠 때와 나눌 때 주변의 적이 90 피해를 입는다', () => {
    const { s, ctx, at } = setup(15, 'pl_docSeep'); const e = foe(s, at.x - 100, at.y), hold = (u: UnitState) => { u.stats = { ...u.stats }; }; three(s, at); run(s, ctx, 0.03); void hold; const h0 = e.hp; full(s); usePour(s, ctx, at); expect(h0 - e.hp).toBeCloseTo(90, 0); const h1 = e.hp; full(s); usePour(s, ctx, { ...big(s)[0].pos }); expect(h1 - e.hp).toBeCloseTo(90, 0);
  });
  it('물벼락: 피해를 주고 바깥으로 민다', () => {
    const { s, ctx, at } = setup(); const e = foe(s, at.x + 40, at.y), hp = e.hp; e.buffs[0].modifiers = e.buffs[0].modifiers.filter((m) => m.stat !== 'moveSpeed'); e.stats.moveSpeed = 1; const x = e.pos.x; castSkill(s, ctx, slot(s, 'pl_fall'), at, 0); run(s, ctx, 0.8); expect(hp - e.hp).toBeGreaterThan(150); expect(e.pos.x).toBeGreaterThan(x + 10);
  });
  it('얕은 여울: 적은 35% 느려지고 아군은 낫는다', () => {
    const { s, ctx, at } = setup(); const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 20, y: at.y }, { type: 'idle' })!, sp = e.stats.moveSpeed, u = mine(s, at.x - 60, at.y); u.stats.armor = 0; keyedBuff(s, e, 't', 1e6, [{ stat: 'maxHp', op: 'add', value: 1e6 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); e.hp = 1e6; u.hp = 60; castSkill(s, ctx, slot(s, 'pl_shoal'), at, 0); run(s, ctx, 2); expect(e.stats.moveSpeed / sp).toBeCloseTo(0.65, 2); expect(u.hp).toBeGreaterThan(64); run(s, ctx, 8); expect(s.shoals).toBeUndefined(); run(s, ctx, 1.2); expect(e.stats.moveSpeed / sp).toBeCloseTo(1, 2);
  });
  it('넘치는 잔: 큰 몸은 보호막 25%, 작은 몸은 공격이 30% 빨라진다', () => {
    const { s, ctx, at } = setup(); const u = merged(s, ctx, at), c = mine(s, at.x - 60, at.y); run(s, ctx, 0.1); const cd = c.stats.attackCooldown; castSkill(s, ctx, slot(s, 'pl_brim'), at, 0); run(s, ctx, 0.8); expect(u.shield / u.stats.maxHp).toBeCloseTo(0.25, 2); expect(cd / c.stats.attackCooldown).toBeCloseTo(1.3, 2); expect(c.shield).toBe(0); run(s, ctx, 8.3); expect(u.shield).toBe(0); expect(c.stats.attackCooldown).toBeCloseTo(cd, 3);
  });
  const ult = (s: BattleState, ctx: Ctx, at: { x: number; y: number }) => { s.ult!.player!.charge = 1; expect(castUlt(s, ctx, 'player', { ...at })).toBeTruthy(); run(s, ctx, 1.2); };
  it('하나의 바다: 모두 녹아 하나가 되고, 끝나면 남은 체력으로 돌아온다', () => {
    const { s, ctx, at } = setup(Math.max(10, ULT_UNLOCK)); three(s, at); const g = mine(s, at.x, at.y + 60, 'pl_gate'), b = mine(s, at.x, at.y - 60, 'pl_jarBig'); run(s, ctx, 0.1); const sum = live(s, 'pl_cup').reduce((a, u) => a + u.stats.maxHp, 0) + g.stats.maxHp + b.stats.maxHp, n = armyCount(s), one = live(s, 'pl_cup')[0].stats.attackDamage;
    ult(s, ctx, at); const sea = live(s, 'pl_sea'); expect(sea).toHaveLength(1); expect(live(s, 'pl_cup')).toHaveLength(0); expect(sea[0].stats.maxHp).toBeGreaterThan(sum); expect(sea[0].stats.attackDamage).toBeGreaterThan(one * 6); expect(armyCount(s)).toBe(n); expect(activeCount(s, 'pl_gate')).toBe(1);
    sea[0].hp = sea[0].stats.maxHp * 0.6; run(s, ctx, 15); expect(live(s, 'pl_sea')).toHaveLength(0); expect(live(s, 'pl_cup')).toHaveLength(3); expect(live(s, 'pl_gate')).toHaveLength(1); expect(live(s, 'pl_jarBig')).toHaveLength(1); for (const u of s.units.filter((x) => x.controller === 'player')) expect(u.hp / u.stats.maxHp).toBeGreaterThan(0.55);
  });
  it('하나의 바다가 먼저 쓰러져도 25%로 돌아온다', () => { const { s, ctx, at } = setup(Math.max(10, ULT_UNLOCK)); three(s, at); run(s, ctx, 0.1); ult(s, ctx, at); damageUnit(s, ctx, live(s, 'pl_sea')[0], 1e7, 0); run(s, ctx, 0.1); const l = live(s, 'pl_cup'); expect(l).toHaveLength(3); expect(l[0].hp / l[0].stats.maxHp).toBeCloseTo(0.25, 1); });
  it('바다는 3초마다 주변의 적을 밀어낸다', () => { const { s, ctx, at } = setup(Math.max(10, ULT_UNLOCK)); three(s, at); run(s, ctx, 0.1); const e = foe(s, at.x + 150, at.y); ult(s, ctx, at); const d0 = Math.hypot(e.pos.x - at.x, e.pos.y - at.y), hp = e.hp; run(s, ctx, 3); expect(e.hp).toBeLessThan(hp); const u = live(s, 'pl_sea')[0]; expect(Math.hypot(e.pos.x - u.pos.x, e.pos.y - u.pos.y)).toBeGreaterThan(40); void d0; });
  it('컴퓨터도 싸움이 붙으면 합치고, 크게 다치면 나눈다', () => {
    const { s, ctx, at } = setup(); three(s, at); full(s); expect(planPour(s, ctx, 'player')).toBe(false); foe(s, at.x + 200, at.y); expect(planPour(s, ctx, 'player')).toBe(true); run(s, ctx, 0.05); const u = big(s)[0]; expect(u).toBeTruthy(); u.hp = u.stats.maxHp * 0.2; full(s); expect(planPour(s, ctx, 'player')).toBe(true); expect(live(s, 'pl_cup')).toHaveLength(3);
  });
});
