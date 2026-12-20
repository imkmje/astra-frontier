/* 5.27: 볼코바 교리 — 요격망 · 군집 사냥 · 자폭 드론. 교리가 없으면 흩어진 몸 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { damageUnit } from '../src/engine/combat';
import { BOMB_BACK, BOMB_DMG, DRONE_HIT, ESCORT_BACK, ESCORT_HP, ESCORT_SHARE, HUNT_MUL, dronesUp, vkDoctrine } from '../src/engine/drones';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'volkova', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const still = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }];
const tough = (s: BattleState, u: UnitState, hp = 50000) => {
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, ...still]);
  u.hp = u.stats.maxHp; return u;
};
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry', hp = 50000) => tough(s, spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!, hp);
const mute = (s: BattleState, id: string, x: number, y: number) => { const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!; keyedBuff(s, u, 'mute', 1e6, still); return u; };

describe('볼코바 교리 (5.27)', () => {
  it('교리 없음: 흩어진 몸 그대로 (드론 2기가 노리는 적을 쏘고, 피해를 대신 맞지 않는다)', () => {
    const { s, ctx, at } = setup();
    expect(vkDoctrine(s)).toBeNull();
    const me = mute(s, 'vk_frame', at.x, at.y);
    const e = foe(s, at.x + 150, at.y);
    run(s, ctx, 0.5);
    const h0 = e.hp;
    run(s, ctx, 4);
    expect(h0 - e.hp).toBeGreaterThanOrEqual(DRONE_HIT * 2 * 3);
    expect(me.droneHp).toBeUndefined();
    const hp = me.hp;
    damageUnit(s, ctx, me, 50);
    expect(hp - me.hp).toBeCloseTo(Math.max(50 * (me.stats.damageTaken ?? 1) - me.stats.armor, 10), 5);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('vk_docMend', 10);
    expect(vkDoctrine(s)).toBeNull();
  });

  it('요격망: 드론은 쏘지 않고, 받는 피해의 절반을 대신 맞다가 부서지면 10초 뒤 다시 생긴다', () => {
    const { s, ctx, at } = setup('vk_docEscort');
    expect(vkDoctrine(s)).toBe('escort');
    const me = mute(s, 'vk_warden', at.x, at.y);
    tough(s, me, 5000);
    keyedBuff(s, me, 'mute', 1e6, still);
    const e = foe(s, at.x + 60, at.y);
    run(s, ctx, 1.2);
    expect(e.hp).toBe(e.stats.maxHp); // 쏘지 않는다
    expect(me.droneHp).toEqual([ESCORT_HP, ESCORT_HP]);
    const k = me.stats.damageTaken ?? 1;
    expect(me.stats.armor).toBe(0);
    const h0 = me.hp;
    damageUnit(s, ctx, me, 40);
    expect(h0 - me.hp).toBeCloseTo(40 * k * (1 - ESCORT_SHARE), 5);
    // 드론 둘을 모두 부순다
    for (let i = 0; i < 10; i++) damageUnit(s, ctx, me, 100);
    expect(dronesUp(s, me)).toBe(0);
    const h1 = me.hp;
    damageUnit(s, ctx, me, 40);
    expect(h1 - me.hp).toBeCloseTo(40 * k, 5);
    run(s, ctx, ESCORT_BACK + 0.2);
    expect(dronesUp(s, me)).toBe(2);
    const h2 = me.hp;
    damageUnit(s, ctx, me, 40);
    expect(h2 - me.hp).toBeCloseTo(40 * k * (1 - ESCORT_SHARE), 5);
  });

  it('군집 사냥: 모든 병력의 드론이 노리는 적 중 체력 높은 적(보스 먼저)에게 몰려가 1.6배로 쏜다', () => {
    const { s, ctx, at } = setup('vk_docSwarm');
    expect(vkDoctrine(s)).toBe('hunt');
    const a = mute(s, 'vk_frame', at.x, at.y);
    const b = mute(s, 'vk_frame', at.x, at.y + 200);
    const weak = foe(s, at.x + 150, at.y, 'en_infantry', 3000);
    const strong = foe(s, at.x + 150, at.y + 200, 'en_infantry', 20000);
    run(s, ctx, 0.6);
    expect(a.targetUid).toBe(weak.uid);
    expect(b.targetUid).toBe(strong.uid);
    expect(s.droneHunt).toBe(strong.uid);
    const w0 = weak.hp, s0 = strong.hp;
    run(s, ctx, 4);
    expect(weak.hp).toBe(w0); // 드론은 약한 적을 쏘지 않는다
    // 4초 × 병력 둘 × 드론 2 × 5 × 1.6 = 128 언저리
    expect(s0 - strong.hp).toBeGreaterThanOrEqual(DRONE_HIT * HUNT_MUL * 2 * 2 * 3);
    expect(s0 - strong.hp).toBeLessThanOrEqual(DRONE_HIT * HUNT_MUL * 2 * 2 * 5);
    // 보스는 체력이 낮아도 먼저
    const t2 = setup('vk_docSwarm');
    const c = mute(t2.s, 'vk_frame', t2.at.x, t2.at.y);
    const d = mute(t2.s, 'vk_frame', t2.at.x, t2.at.y + 300);
    const boss = foe(t2.s, t2.at.x + 150, t2.at.y, 'en_juggernaut', 1000);
    const big = foe(t2.s, t2.at.x + 150, t2.at.y + 300, 'en_infantry', 20000);
    run(t2.s, t2.ctx, 0.6);
    expect(c.targetUid).toBe(boss.uid);
    expect(d.targetUid).toBe(big.uid);
    expect(t2.s.droneHunt).toBe(boss.uid);
  });

  it('자폭 드론: 적이 붙으면 드론 하나가 터져 범위 피해, 15초 뒤 다시 생긴다. 평소엔 쏘지 않는다', () => {
    const { s, ctx, at } = setup('vk_docMend');
    expect(vkDoctrine(s)).toBe('bomb');
    const me = mute(s, 'vk_frame', at.x, at.y);
    tough(s, me, 5000); keyedBuff(s, me, 'mute', 1e6, still);
    const far = foe(s, at.x + 180, at.y);
    run(s, ctx, 2);
    expect(far.hp).toBe(far.stats.maxHp); // 멀리 있는 적은 쏘지 않는다
    const near = foe(s, at.x + 30, at.y);
    const buddy = foe(s, at.x + 50, at.y + 20);
    run(s, ctx, 1.1);
    expect(dronesUp(s, me)).toBe(1);
    expect(near.stats.maxHp - near.hp).toBeGreaterThanOrEqual(BOMB_DMG);
    expect(buddy.hp).toBeLessThan(buddy.stats.maxHp); // 범위 피해
    run(s, ctx, 1.1);
    expect(dronesUp(s, me)).toBe(0);
    run(s, ctx, BOMB_BACK);
    expect(dronesUp(s, me)).toBeGreaterThan(0);
  });

  it('AI 아군 볼코바·다른 진영 병력은 교리 영향을 받지 않는다', () => {
    const { s, ctx, at } = setup('vk_docEscort');
    const ai = spawnUnit(s, 'vk_frame', 'player', 'allyAI', { x: at.x, y: at.y }, { type: 'idle' })!;
    keyedBuff(s, ai, 'mute', 1e6, [...still, { stat: 'drone', op: 'add', value: 2 }]);
    expect(ai.stats.drone).toBe(2);
    const e = foe(s, at.x + 150, at.y);
    run(s, ctx, 3);
    expect(ai.droneHp).toBeUndefined();
    expect(e.hp).toBeLessThan(e.stats.maxHp);
  });
});
