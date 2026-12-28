/** 5.9 천인 방어 시설: 심판의 첨탑(같은 적을 잇달아 쏠수록 세짐) · 후광 성소(곁 아군 피해 감소·회복) */
import { describe, expect, it } from 'vitest';
import { DEFENSE_SETS, defenseIdsFor } from '../src/data/defenses';
import { commanderById, missions, unitById } from '../src/data/registry';
import { focusMul } from '../src/engine/combat';
import { heroUnit } from '../src/engine/hero';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { refreshUnitStats } from '../src/engine/stats';
import type { BattleState, UnitState } from '../src/engine/types';

function battle() {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'exmachina', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 10,
  });
  step(s, ctx);
  const h = heroUnit(s);
  s.units = s.units.filter((u) => u === h);
  // 영웅은 멀리 치워 둔다 (후광·공격이 시험에 끼지 않게)
  if (h) { h.pos = { x: 40, y: 40 }; h.stats.attackDamage = 0; }
  for (const p of ctx.mission.map.points) if (p.turret && s.points[p.id]) s.points[p.id].cooldown = 1e9;
  const c = { x: ctx.mission.map.width / 2 + 270, y: ctx.mission.map.height / 2 };
  return { s, ctx, c };
}
type Ctx = ReturnType<typeof battle>['ctx'];

/** 시험이 직접 놓은 적만 남긴다 (물결로 나온 적은 치운다) */
const mine = new WeakSet<UnitState>();
function tick(s: BattleState, ctx: Ctx): void {
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy' || mine.has(u));
}
/** 움직이지도 쏘지도 않게 묶는다 */
function pin(s: BattleState, u: UnitState): void {
  u.buffs.push({ key: 'testPin', until: 1e9, modifiers: [{ stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 }] });
  refreshUnitStats(u, unitById.get(u.defId)!, s.modifiers[u.controller], s.time);
}

/** 맞아도 쓰러지지 않고 움직이지도 쏘지도 않는 적 */
const dummy = (s: BattleState, x: number, y: number): UnitState => {
  const id = 'en_infantry';
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y })!;
  mine.add(e);
  const base = unitById.get(id)!.stats;
  e.buffs.push({ key: 'testDummy', until: 1e9, modifiers: [
    { stat: 'maxHp', op: 'add', value: 1e5 - base.maxHp }, { stat: 'armor', op: 'add', value: -base.armor },
    { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 },
  ] });
  refreshUnitStats(e, unitById.get(id)!, s.modifiers.enemyAI, s.time);
  e.hp = e.stats.maxHp;
  return e;
};

/** sec 초 동안 돌리며 대상들이 한 틱에 깎인 체력을 차례로 모은다 */
function hits(s: BattleState, ctx: Ctx, targets: UnitState[], sec: number): number[] {
  const out: number[] = [];
  const end = s.time + sec;
  let prev = targets.map((t) => t.hp);
  while (s.time < end) {
    tick(s, ctx);
    targets.forEach((t, i) => { const d = prev[i] - t.hp; if (d > 0.01) out.push(d); });
    prev = targets.map((t) => t.hp);
  }
  return out;
}

describe('천인 방어 시설 (5.9)', () => {
  it('천인 [건설] 목록은 심판의 첨탑·후광 성소', () => {
    expect(DEFENSE_SETS['천인']).toEqual(['df_judgmentSpire', 'df_haloSanctum']);
    expect(defenseIdsFor('천인')).toEqual(['df_judgmentSpire', 'df_haloSanctum']);
    expect(commanderById.get('exmachina')?.origin).toBe('천인');
    const { s } = battle();
    expect(s.defenseIds).toEqual(['df_judgmentSpire', 'df_haloSanctum']);
  });

  it('집중 배율: 같은 대상이면 한 발마다 +25%, 최대 두 배, 대상이 바뀌면 처음부터', () => {
    const pj = unitById.get('df_judgmentSpire')!.projectile;
    const u = { uid: 1 } as UnitState, a = { uid: 2 } as UnitState, b = { uid: 3 } as UnitState;
    const seq = [a, a, a, a, a, a, b, b].map((t) => focusMul(u, t, pj));
    expect(seq).toEqual([1, 1.25, 1.5, 1.75, 2, 2, 1, 1.25]);
    // 집중이 없는 탄은 늘 1배
    expect(focusMul(u, a, unitById.get('df_turret')!.projectile)).toBe(1);
  });

  it('첨탑은 같은 적을 잇달아 쏠수록 세지고(최대 두 배), 다른 적으로 바꾸면 다시 처음 피해', () => {
    const { s, ctx, c } = battle();
    const t = spawnUnit(s, 'df_judgmentSpire', 'player', 'defense', c)!;
    const e1 = dummy(s, c.x + 200, c.y);
    const first = hits(s, ctx, [e1], 8);
    expect(first.length).toBeGreaterThanOrEqual(6);
    const base = first[0];
    expect(first[1]).toBeCloseTo(base * 1.25, 1);
    expect(first[2]).toBeCloseTo(base * 1.5, 1);
    expect(first[4]).toBeCloseTo(base * 2, 1);
    expect(Math.max(...first)).toBeCloseTo(base * 2, 1);
    // 첫 적이 멀어지고 새 적이 오면 배율이 처음으로
    e1.pos = { x: c.x + 2000, y: c.y + 2000 };
    const e2 = dummy(s, c.x - 200, c.y);
    const second = hits(s, ctx, [e1, e2], 3);
    expect(second.length).toBeGreaterThanOrEqual(2);
    expect(second[0]).toBeCloseTo(base, 1);
    expect(second[1]).toBeCloseTo(base * 1.25, 1);
    expect(t.focusUid).toBe(e2.uid);
  });

  it('후광 성소: 반지름 안 아군은 받는 피해가 12% 줄고 더 빨리 아물며, 밖의 아군과 적은 받지 않는다', () => {
    const { s, ctx, c } = battle();
    const unitId = commanderById.get('exmachina')!.units[0].id;
    spawnUnit(s, 'df_haloSanctum', 'player', 'defense', c);
    const near = spawnUnit(s, unitId, 'player', 'player', { x: c.x + 150, y: c.y })!;
    const far = spawnUnit(s, unitId, 'player', 'player', { x: c.x + 600, y: c.y })!;
    const foe = dummy(s, c.x + 1200, c.y + 1200);
    const foeNear = dummy(s, c.x, c.y + 100);
    for (const u of [near, far]) { pin(s, u); u.hp = u.stats.maxHp * 0.5; }
    const h0 = [near.hp, far.hp];
    for (let i = 0; i < 30; i++) tick(s, ctx);
    expect(near.buffs.some((b) => b.key === 'aura_haloSanctum')).toBe(true);
    expect(far.buffs.some((b) => b.key === 'aura_haloSanctum')).toBe(false);
    expect(foeNear.buffs.some((b) => b.key === 'aura_haloSanctum')).toBe(false);
    expect(near.stats.damageTaken!).toBeCloseTo(far.stats.damageTaken! * 0.88, 3);
    expect((near.stats.regen ?? 0) - (far.stats.regen ?? 0)).toBeCloseTo(0.006, 4);
    for (let i = 0; i < 60; i++) tick(s, ctx);
    const gainNear = near.hp - h0[0], gainFar = far.hp - h0[1];
    expect(gainNear).toBeGreaterThan(0);
    expect(gainNear).toBeGreaterThan(gainFar + near.stats.maxHp * 0.006 * 2);
    expect(foe.hp).toBe(foe.stats.maxHp);
  });
});
