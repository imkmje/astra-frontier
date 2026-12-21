/* 베스파 교리 — 생기 나누기 · 숙주 갈아타기 · 길들인 숙주 (교리가 없으면 기생 흡수 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { damageUnit } from '../src/engine/combat';
import { mechanicOf, mstate, useMechanicAt } from '../src/engine/mechanics';
import { HOP_MAX, HOP_SEC, SHARE_R, TAME_MAX, TAME_RECHARGE, vesDoctrine } from '../src/engine/vespaDoc';
import { missions, commanderById, unitById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'vespa', doctrineId: doc } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 700, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }];
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry', hp?: number): UnitState => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [...(hp ? [{ stat: 'maxHp' as const, op: 'add' as const, value: hp - u.stats.maxHp }] : []), ...still]);
  u.hp = u.stats.maxHp; return u;
};
const mine = (s: BattleState, id: string, x: number, y: number, mute = true): UnitState => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, mute ? still : [{ stat: 'moveSpeed', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp; return u;
};

describe('베스파 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 기생 흡수 대신', () => {
    const c = commanderById.get('vespa')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['ves_docSwarm', 'ves_docGorge', 'ves_docHive']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['생기 나누기 교리', '숙주 갈아타기 교리', '길들인 숙주 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) expect(d.description.startsWith('기생 흡수 대신:'), d.id).toBe(true);
  });

  it('교리 없음: 친 병력이 자기 체력을 채우고, 쓰러져도 옮아가지 않는다', () => {
    const { s, ctx, at } = setup();
    expect(vesDoctrine(s)).toBeNull();
    const st = mine(s, 'ves_stinger', at.x, at.y, false);
    const hurt = mine(s, 'ves_larva', at.x + 40, at.y);
    st.hp = st.stats.maxHp * 0.5; hurt.hp = hurt.stats.maxHp * 0.2;
    foe(s, at.x + 180, at.y, 'en_infantry', 20000);
    const a0 = st.hp, b0 = hurt.hp;
    run(s, ctx, 3);
    expect(st.hp - a0).toBeGreaterThan(hurt.hp - b0 + 10); // 친 쪽만 채운다 (곁 병력은 기원 재생만)
    // 쓰러진 유충 곁의 적은 그대로
    const lv = mine(s, 'ves_larva', at.x - 200, at.y);
    const e = foe(s, at.x - 260, at.y);
    damageUnit(s, ctx, lv, 1e6, null, 999);
    expect(e.hp).toBeGreaterThan(0);
    expect(s.units.some((u) => u.vesHost)).toBe(false);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('ves_docHive', 10);
    expect(vesDoctrine(s)).toBeNull();
  });

  it('생기 나누기: 빨아들인 체력이 곁에서 가장 다친 베스파 병력에게 간다 (멀면 안 간다)', () => {
    const { s, ctx, at } = setup('ves_docSwarm');
    expect(vesDoctrine(s)).toBe('share');
    const st = mine(s, 'ves_stinger', at.x, at.y, false);
    const hurt = mine(s, 'ves_larva', at.x + 40, at.y);
    const far = mine(s, 'ves_larva', at.x - SHARE_R - 60, at.y);
    st.hp = st.stats.maxHp * 0.5; hurt.hp = hurt.stats.maxHp * 0.2; far.hp = far.stats.maxHp * 0.1;
    foe(s, at.x + 180, at.y, 'en_infantry', 20000);
    const a0 = st.hp, b0 = hurt.hp, c0 = far.hp;
    run(s, ctx, 3);
    const regen = st.hp - a0; // 친 쪽은 기원 재생만
    expect(hurt.hp - b0).toBeGreaterThan(regen + 10);
    expect(far.hp - c0).toBeLessThan(regen + 2);
  });

  it('숙주 갈아타기: 쓰러진 베스파 병력의 기생체가 곁의 가장 단단한 작은 적을 12초 빼앗는다 (큰 적·멀리 있는 적은 안 된다)', () => {
    const { s, ctx, at } = setup('ves_docGorge');
    expect(vesDoctrine(s)).toBe('hop');
    const lv = mine(s, 'ves_larva', at.x, at.y);
    const ref = setup();
    expect(lv.stats.lifesteal ?? 0).toBeCloseTo((mine(ref.s, 'ves_larva', ref.at.x, ref.at.y).stats.lifesteal ?? 0) - 0.15, 5); // 기생 흡수 15% 꺼짐
    const small = foe(s, at.x + 60, at.y);
    const big = foe(s, at.x + 70, at.y + 20, 'en_infantry', 5000); // 지금 체력은 크지만 원래 최대 체력으로 본다
    const far = foe(s, at.x + 400, at.y);
    const kills = s.kills;
    damageUnit(s, ctx, lv, 1e6, null, 999);
    const hosts = s.units.filter((u) => u.hp > 0 && u.vesHost === 'hop');
    expect(hosts).toHaveLength(1);
    expect(s.kills).toBe(kills + 1);
    expect(hosts[0].controller).toBe('player');
    expect(hosts[0].expireAt! - s.time).toBeCloseTo(HOP_SEC, 5);
    expect([small, big].filter((u) => u.hp <= 0)).toHaveLength(1);
    expect(far.hp).toBeGreaterThan(0);
    run(s, ctx, HOP_SEC + 1);
    expect(s.units.filter((u) => u.hp > 0 && u.vesHost === 'hop')).toHaveLength(0);
  });

  it('숙주 갈아타기: 동시에 6기까지, 숙주가 쓰러져도 다시 옮지 않고, 큰 적은 안 된다', () => {
    const { s, ctx, at } = setup('ves_docGorge');
    for (let i = 0; i < HOP_MAX + 2; i++) foe(s, at.x + 60, at.y + i * 12);
    for (let i = 0; i < HOP_MAX + 2; i++) { const lv = mine(s, 'ves_larva', at.x, at.y + i * 12); damageUnit(s, ctx, lv, 1e6, null, 999); }
    const hosts = s.units.filter((u) => u.hp > 0 && u.vesHost === 'hop');
    expect(hosts).toHaveLength(HOP_MAX);
    const n = s.units.length;
    damageUnit(s, ctx, hosts[0], 1e6, null, 999);
    expect(s.units.filter((u) => u.hp > 0 && u.vesHost === 'hop')).toHaveLength(HOP_MAX - 1);
    expect(s.units.length).toBe(n);
    // 보스급(원래 최대 체력이 큰 적)은 빼앗지 못한다
    const b = setup('ves_docGorge');
    const bigId = [...unitById.values()].find((d) => d.side === 'enemy' && d.stats.maxHp > 700 && d.stats.maxHp < 3000 && !['boss', 'structure', 'train'].some((t) => d.tags.includes(t as never)))!.id;
    const tank = spawnUnit(b.s, bigId, 'enemy', 'enemyAI', { x: b.at.x + 60, y: b.at.y }, { type: 'idle' })!;
    const lv = mine(b.s, 'ves_larva', b.at.x, b.at.y);
    damageUnit(b.s, b.ctx, lv, 1e6, null, 999);
    expect(tank.hp).toBeGreaterThan(0);
  });

  it('길들인 숙주: 숙주 장악으로 빼앗은 숙주가 풀리지 않고, 4기를 넘으면 가장 오래된 숙주가 풀린다. 충전은 1.5배', () => {
    const { s, ctx, at } = setup('ves_docHive');
    expect(vesDoctrine(s)).toBe('tame');
    const m = mechanicOf(s)!;
    if (m.type !== 'hostTakeover') throw new Error('mech');
    mine(s, 'ves_larva', at.x, at.y);
    const taken: UnitState[] = [];
    for (let i = 0; i < TAME_MAX + 1; i++) {
      const p = { x: at.x + 120, y: at.y - 200 + i * 100 };
      foe(s, p.x, p.y);
      mstate(s).charge = 1;
      expect(useMechanicAt(s, ctx, p).ok).toBe(true);
      const h = s.units.filter((u) => u.hp > 0 && u.vesHost === 'tame' && !taken.includes(u));
      expect(h).toHaveLength(1);
      taken.push(h[0]);
      run(s, ctx, 0.2);
    }
    expect(taken.slice(1).every((u) => u.expireAt === undefined)).toBe(true);
    expect(taken[0].expireAt).toBeDefined();
    run(s, ctx, m.duration + 3);
    expect(taken[0].hp).toBeLessThanOrEqual(0);
    expect(taken.slice(1).every((u) => u.hp > 0)).toBe(true);
    // 충전: 기본 m.recharge 초 → 1.5배
    mstate(s).charge = 0;
    run(s, ctx, m.recharge);
    expect(mstate(s).charge).toBeCloseTo(1 / TAME_RECHARGE, 1);
  });
});
