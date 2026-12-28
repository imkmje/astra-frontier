/* 자르칸 교리 — 맞받아치기 · 투지 폭발 · 제자 가르치기. 교리가 없으면 혹의 맥박(재생)과 투지 공격 속도 그대로 */
import { describe, expect, it } from 'vitest';
import { missions, unitById } from '../src/data/registry';
import { refreshUnitStats } from '../src/engine/stats';
import { BRAWL_FURY, setFury } from '../src/engine/brawl';
import { heroUnit } from '../src/engine/hero';
import { mstate } from '../src/engine/mechanics';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { BURST_AT, BURST_R, COUNTER_STEP, FRENZY_KEY, PUPIL_EVERY, STRUCK_GAP, TEACH_R, zrkDoctrine } from '../src/engine/zarkanDoc';
import type { BattleState, UnitState } from '../src/engine/types';

function battle(doctrineId?: string, level = 20) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'zarkan', deputyId: undefined, doctrineId } as never,
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  const h = heroUnit(s)!;
  s.units = s.units.filter((u) => u.side !== 'player' || u === h);
  s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  h.pos = { x: ctx.mission.map.width / 2 + 270, y: ctx.mission.map.height / 2 };
  for (const p of ctx.mission.map.points) if (p.turret && s.points[p.id]) s.points[p.id].cooldown = 1e9;
  return { s, ctx, h };
}
type Ctx = ReturnType<typeof battle>['ctx'];
const dummy = (s: BattleState, x: number, y: number, hp = 1e6, id = 'en_infantry', hits = false): UnitState => {
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y })!;
  const base = unitById.get(id)!.stats;
  e.buffs.push({ key: 'testDummy', until: 1e9, modifiers: [
    { stat: 'maxHp', op: 'add', value: hp - base.maxHp }, { stat: 'armor', op: 'add', value: -base.armor },
    ...(hits ? [] : [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }]), { stat: 'moveSpeed', op: 'mul', value: -1 },
  ] });
  refreshUnitStats(e, unitById.get(id)!, s.modifiers.enemyAI, s.time);
  e.hp = e.stats.maxHp;
  return e;
};
const run = (s: BattleState, ctx: Ctx, sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
const furyBuff = (h: UnitState) => h.buffs.find((b) => b.key === BRAWL_FURY);

describe('자르칸 교리', () => {
  it('교리 없음: 재생이 있고, 투지는 공격 속도, 맞아도 투지가 오르지 않는다', () => {
    const { s, ctx, h } = battle();
    expect(zrkDoctrine(s)).toBeNull();
    expect(h.stats.regen).toBeGreaterThan(0);
    setFury(s, 'player', 30);
    expect(furyBuff(h)!.modifiers[0].stat).toBe('attackCooldown');
    const e = dummy(s, h.pos.x + 30, h.pos.y);
    const f0 = mstate(s, 'player').fury!;
    damageUnit(s, ctx, h, 10, e.uid);
    expect(mstate(s, 'player').fury).toBe(f0);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    const { s } = battle('zrk_docArena', 14);
    expect(zrkDoctrine(s)).toBeNull();
  });

  it('맞받아치기: 맞으면 투지가 오르고(간격 있음), 투지는 받는 피해를 줄인다', () => {
    const { s, ctx, h } = battle('zrk_docDojo');
    expect(zrkDoctrine(s)).toBe('counter');
    expect(h.stats.regen ?? 0).toBeCloseTo((battle().h.stats.regen ?? 0) - 0.005, 5); // 혹의 맥박 재생이 꺼진다
    const e = dummy(s, h.pos.x + 300, h.pos.y);
    damageUnit(s, ctx, h, 5, e.uid);
    damageUnit(s, ctx, h, 5, e.uid); // 같은 틱: 한 번만
    expect(mstate(s, 'player').fury).toBe(1);
    run(s, ctx, STRUCK_GAP + 0.05);
    damageUnit(s, ctx, h, 5, e.uid);
    expect(mstate(s, 'player').fury).toBe(2);
    const cd = h.stats.attackCooldown, taken = h.stats.damageTaken ?? 1;
    setFury(s, 'player', 50);
    expect(furyBuff(h)!.modifiers[0].stat).toBe('damageTaken');
    expect(h.stats.attackCooldown).toBeCloseTo(cd, 5);
    expect(h.stats.damageTaken).toBeCloseTo(taken * (1 - COUNTER_STEP * 5), 5);
  });

  it('맞받아치기: 어퍼컷을 맞은 적과 곁의 적이 자르칸을 노린다', () => {
    const { s, ctx, h } = battle('zrk_docDojo');
    const e = dummy(s, h.pos.x + 30, h.pos.y);
    const side = dummy(s, h.pos.x - 80, h.pos.y + 40);
    for (let i = 0; i < 300 && side.tauntUid === undefined; i++) step(s, ctx);
    expect(e.tauntUid).toBe(h.uid);
    expect(side.tauntUid).toBe(h.uid);
  });

  it('투지 폭발: 20에 이르면 둘레 적에게 큰 피해·기절, 폭주 (투지는 그대로)', () => {
    const { s, ctx, h } = battle('zrk_docBlood');
    expect(zrkDoctrine(s)).toBe('burst');
    const e = dummy(s, h.pos.x + 30, h.pos.y);
    const near = dummy(s, h.pos.x - 100, h.pos.y, 1e6);
    const far = dummy(s, h.pos.x + BURST_R + 120, h.pos.y, 1e6);
    setFury(s, 'player', BURST_AT - 1);
    mstate(s, 'player').furyAt = s.time;
    const hp0 = near.hp;
    for (let i = 0; i < 200 && (s.zkDoc?.bursts ?? 0) === 0; i++) step(s, ctx);
    expect(s.zkDoc?.bursts).toBe(1);
    expect(mstate(s, 'player').fury).toBeGreaterThanOrEqual(BURST_AT);
    expect(hp0 - near.hp).toBeGreaterThan(h.stats.attackDamage * 3);
    expect(near.slowUntil).toBeGreaterThan(s.time + 0.5);
    expect(far.hp).toBe(far.stats.maxHp);
    expect(h.buffs.some((b) => b.key === FRENZY_KEY)).toBe(true);
    expect(e.hp).toBeLessThan(e.stats.maxHp);
  });

  it('교리 없음: 투지가 가득 차도 터지지 않는다', () => {
    const { s, ctx, h } = battle();
    dummy(s, h.pos.x + 30, h.pos.y);
    setFury(s, 'player', 49);
    run(s, ctx, 3);
    expect(s.zkDoc?.bursts ?? 0).toBe(0);
    expect(mstate(s, 'player').fury).toBe(50);
  });

  it('제자 가르치기: 자르칸 곁의 수련생은 네 번째 주먹이 어퍼컷, 멀면 아니다. 자르칸 공격력 -10%', () => {
    const { s, ctx, h } = battle('zrk_docArena');
    expect(zrkDoctrine(s)).toBe('teach');
    const b = battle();
    expect(h.stats.attackDamage / b.h.stats.attackDamage).toBeCloseTo(0.9 / 1.08, 2); // 기본은 혹의 맥박 +8%
    // 자르칸은 싸우지 않게 묶어 둔다
    h.buffs.push({ key: 'testStill', until: 1e9, modifiers: [{ stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 }] });
    refreshUnitStats(h, unitById.get(h.defId)!, s.modifiers.player, s.time);
    const nv = spawnUnit(s, 'zrk_novice', 'player', 'player', { x: h.pos.x + 100, y: h.pos.y })!;
    const e = dummy(s, nv.pos.x + 25, nv.pos.y);
    const hits: number[] = [];
    for (let i = 0; i < 2000 && hits.length < PUPIL_EVERY * 2; i++) {
      const hp = e.hp; step(s, ctx);
      if (e.hp < hp) hits.push(Math.round(hp - e.hp));
    }
    const small = Math.min(...hits), big = Math.max(...hits);
    expect(Math.abs(big / small - 2)).toBeLessThan(0.1);   // 피해를 반올림한 값이라 조금 어긋난다
    expect(hits.filter((x) => x === big)).toHaveLength(2);
    expect(s.zkDoc?.pupil).toBe(2);
    // 멀리 있는 수련생은 세지 않는다
    nv.pos = { x: h.pos.x + TEACH_R + 300, y: h.pos.y }; e.pos = { x: nv.pos.x + 25, y: nv.pos.y };
    const before = s.zkDoc!.pupil;
    run(s, ctx, 6);
    expect(s.zkDoc!.pupil).toBe(before);
  });
});
