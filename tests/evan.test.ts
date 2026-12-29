/* 5.21: 에반 (공생 · 잠식된 소대장) — 잠식 탄 · 결정화 연쇄 · 포자 폭풍의 기억 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { CORRODE_DECAY, CORRODE_MAX, corrodeStacks, releaseChain } from '../src/engine/corrode';
import { startEffect } from '../src/engine/effects';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'evan', deputyId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx); // 장치가 한 번 돌아 잠식 탄을 켠다
  return { s, ctx, at, base };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const tough = (s: BattleState, u: UnitState, hp = 5000) => { keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }]); u.hp = u.stats.maxHp; u.stats.attackDamage = 0; return u; };
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry') => tough(s, spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!);
/** 멀리 떨어져 쏘지 못하는 내 소총병 (피해를 줄 때 공격자로만 쓴다) */
const shooter = (s: BattleState, x: number, y: number) => { const u = spawnUnit(s, 'ev_rifle', 'player', 'player', { x, y }, { type: 'idle' })!; u.stats.attackRange = 0; return u; };

describe('에반 (5.21)', () => {
  it('데이터: 공생 기원, 사령관형, 생체 병력 넷, 결정화 연쇄, 포자 폭풍의 기억, 순서 38', () => {
    const c = commanderById.get('evan')!;
    expect(c.name).toBe('에반');
    expect(c.title).toBe('잠식된 소대장');
    expect(c.origin).toBe('공생');
    expect(c.order).toBe(38);
    expect(c.hero).toBeUndefined();
    expect(c.units.map((u) => u.id)).toEqual(['ev_rifle', 'ev_charger', 'ev_flamer', 'ev_hulk']);
    for (const u of c.units) expect(u.tags, u.id).toContain('bio');
    expect(c.mechanic?.type).toBe('crystalChain');
    expect(c.ultimate?.effects[0]?.kind).toBe('sporeStorm');
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    // 교리마다 잠식이 그대로 쌓인다 (세기만 다름)
    for (const d of c.doctrines ?? []) expect(d.modifiers.some((m) => m.stat === 'corrode'), d.id).toBe(true);
  });

  it('잠식 탄: 맞힐 때마다 1겹, 10겹에서 멈추고, 8초 동안 안 맞으면 모두 사라진다', () => {
    const { s, ctx, at } = setup();
    const me = shooter(s, at.x, at.y);
    expect(me.stats.corrode).toBe(1);
    const e = foe(s, at.x + 1200, at.y);
    damageUnit(s, ctx, e, 10, me.uid);
    expect(corrodeStacks(s, e)).toBe(1);
    for (let i = 0; i < 14; i++) damageUnit(s, ctx, e, 10, me.uid);
    expect(corrodeStacks(s, e)).toBe(CORRODE_MAX);
    // 다른 공격(공격자 없음·적이 친 것)은 쌓지 않는다
    const e2 = foe(s, at.x + 1200, at.y + 300);
    damageUnit(s, ctx, e2, 10, null);
    expect(corrodeStacks(s, e2)).toBe(0);
    // 계속 맞으면 사라지지 않는다
    run(s, ctx, CORRODE_DECAY - 2);
    damageUnit(s, ctx, e, 10, me.uid);
    run(s, ctx, 3);
    expect(corrodeStacks(s, e)).toBe(CORRODE_MAX);
    run(s, ctx, CORRODE_DECAY);
    expect(corrodeStacks(s, e)).toBe(0);
  });

  it('보스도 잠식이 쌓인다', () => {
    const { s, ctx, at } = setup();
    const me = shooter(s, at.x, at.y);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x + 1200, y: at.y }, { type: 'idle' })!;
    for (let i = 0; i < 4; i++) damageUnit(s, ctx, boss, 5, me.uid);
    expect(corrodeStacks(s, boss)).toBe(4);
  });

  it('10겹 가득 찬 적은 누구에게 맞든 15% 더 아프게 맞는다', () => {
    const { s, ctx, at } = setup();
    const me = shooter(s, at.x, at.y);
    const a = foe(s, at.x + 1200, at.y), b = foe(s, at.x + 1200, at.y + 300);
    for (let i = 0; i < 9; i++) { damageUnit(s, ctx, a, 1, me.uid); damageUnit(s, ctx, b, 1, me.uid); }
    damageUnit(s, ctx, a, 1, me.uid);
    expect(corrodeStacks(s, a)).toBe(10);
    expect(corrodeStacks(s, b)).toBe(9);
    const ha = a.hp, hb = b.hp;
    damageUnit(s, ctx, a, 200, null); damageUnit(s, ctx, b, 200, null);
    const armor = a.stats.armor;
    expect((ha - a.hp) / (hb - b.hp)).toBeCloseTo((230 - armor) / (200 - armor), 3);
  });

  it('결정화 연쇄: 겹 × 12 피해, 겹의 절반이 곁으로 번지지만 번진 겹은 이번에 터지지 않는다', () => {
    const { s, ctx, at } = setup(1);
    const m = mechanicOf(s)!;
    if (m.type !== 'crystalChain') throw new Error('mech');
    const me = shooter(s, at.x, at.y);
    const A = foe(s, at.x + 1200, at.y);            // 10겹
    const B = foe(s, at.x + 1260, at.y);            // 0겹, A 곁
    const C = foe(s, at.x + 1200, at.y + 600);      // 4겹, 멀리
    for (let i = 0; i < 10; i++) damageUnit(s, ctx, A, 1, me.uid);
    for (let i = 0; i < 4; i++) damageUnit(s, ctx, C, 1, me.uid);
    const [ha, hb, hc] = [A.hp, B.hp, C.hp];
    // 충전이 없으면 못 쓴다
    mstate(s).charge = 0.5;
    expect(useMechanicAt(s, ctx, at).ok).toBe(false);
    mstate(s).charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(mstate(s).charge).toBe(0);
    const pierce = (dmg: number, u: UnitState) => Math.max(dmg - Math.max(0, u.stats.armor - 6), dmg * 0.2);
    expect(ha - A.hp).toBeCloseTo(pierce(10 * m.perStack, A), 3);
    expect(hc - C.hp).toBeCloseTo(pierce(4 * m.perStack, C), 3);
    expect(B.hp).toBe(hb);                           // 번진 겹은 터지지 않았다
    expect(corrodeStacks(s, B)).toBe(5);             // 10겹의 절반이 번졌다
    expect(corrodeStacks(s, A)).toBe(0);             // 터진 겹은 사라진다
    expect(corrodeStacks(s, C)).toBe(0);             // 곁에 적이 없어 번지지 않았다
    expect(mstate(s).chainBursts).toBe(2);
    expect(mstate(s).uses).toBe(1);
  });

  it('잠식된 적이 없으면 충전을 아낀다', () => {
    const { s, ctx, at } = setup(1);
    foe(s, at.x + 1200, at.y);
    mstate(s).charge = 1;
    const r = releaseChain(s, ctx);
    expect(r.ok).toBe(false);
    expect(mstate(s).charge).toBe(1);
  });

  it('보스는 연쇄 피해를 60%만 받는다', () => {
    const { s, ctx, at } = setup(1);
    const me = shooter(s, at.x, at.y);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x + 1200, y: at.y }, { type: 'idle' })!;
    boss.stats.attackDamage = 0;
    for (let i = 0; i < 10; i++) damageUnit(s, ctx, boss, 0.01, me.uid);
    const h = boss.hp;
    mstate(s).charge = 1;
    expect(releaseChain(s, ctx).ok).toBe(true);
    const m = mechanicOf(s)!; if (m.type !== 'crystalChain') throw new Error('mech');
    const raw = 10 * m.perStack * 0.6;
    expect(h - boss.hp).toBeCloseTo(Math.max(raw - Math.max(0, boss.stats.armor - 6), raw * 0.2) * (boss.stats.damageTaken ?? 1), 1);
  });

  it('장치 AI: 5겹 넘게 잠식된 적이 다섯이면 터뜨리고, 적으면 아낀다', () => {
    const { s, ctx, at } = setup(1);
    const me = shooter(s, at.x, at.y);
    const fs = [0, 1, 2, 3, 4].map((i) => foe(s, at.x + 1200 + i * 200, at.y));
    for (const f of fs.slice(0, 4)) for (let i = 0; i < 6; i++) damageUnit(s, ctx, f, 1, me.uid);
    mstate(s).charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    for (let i = 0; i < 6; i++) damageUnit(s, ctx, fs[4], 1, me.uid);
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(mstate(s).charge).toBe(0);
  });

  it('궁극기: 15초 동안 한 대에 3겹, 쓰러진 적의 겹은 곁으로 모두 옮고, 끝나면 모두 터진다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const me = shooter(s, at.x, at.y);
    const a = foe(s, at.x + 1200, at.y), b = foe(s, at.x + 1280, at.y), far = foe(s, at.x + 1200, at.y + 700);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    run(s, ctx, 0.1);
    damageUnit(s, ctx, a, 1, me.uid);
    expect(corrodeStacks(s, a)).toBe(3);
    damageUnit(s, ctx, a, 1, me.uid); damageUnit(s, ctx, a, 1, me.uid);
    damageUnit(s, ctx, far, 1, me.uid);
    expect(corrodeStacks(s, a)).toBe(9);
    // a 가 쓰러지면 9겹이 곁의 b 에게 옮는다 (멀리 있는 적은 아니다)
    damageUnit(s, ctx, a, 1e6, null);
    expect(a.hp).toBeLessThanOrEqual(0);
    expect(corrodeStacks(s, b)).toBe(9);
    expect(corrodeStacks(s, far)).toBe(3);
    // 폭풍이 그치면 잠식된 적이 모두 터진다 (계속 맞혀 겹이 사라지지 않게 둔다)
    const hb = b.hp, hf = far.hp;
    for (let t = 0; t < 16; t++) {
      damageUnit(s, ctx, far, 0.01, me.uid);
      if (s.corrodeStorm) { const n = corrodeStacks(s, b); damageUnit(s, ctx, b, 0.01, me.uid); expect(corrodeStacks(s, b)).toBe(Math.min(10, n + 3)); }
      run(s, ctx, 1);
    }
    expect(s.corrodeStorm).toBeUndefined();
    expect(hb - b.hp).toBeGreaterThan(100);
    expect(hf - far.hp).toBeGreaterThan(100);
    expect(corrodeStacks(s, b)).toBeLessThan(10);
    // 폭풍이 그친 뒤엔 다시 1겹씩
    const n0 = corrodeStacks(s, b);
    damageUnit(s, ctx, b, 0.01, me.uid);
    expect(corrodeStacks(s, b)).toBe(n0 + 1);
  });

  it('스킬: 포자 수류탄은 피해와 둔화, 결정 갑각 경화는 생체 병력 받는 피해 -25%, 엄호 사격은 소총·화염병 공격 속도 +30%', () => {
    const { s, ctx, at } = setup();
    const c = commanderById.get('evan')!;
    const sk = (id: string) => c.skills.find((k) => k.id === id)!;
    const e = foe(s, at.x + 900, at.y);
    const h0 = e.hp;
    for (const ef of sk('ev_sporeGrenade').effects) startEffect(s, ef, 'player', e.pos, 0, 1, 'ev_sporeGrenade');
    run(s, ctx, 1);
    expect(h0 - e.hp).toBeGreaterThan(60);
    expect(e.slowFactor).toBeLessThan(1);
    const h1 = e.hp;
    run(s, ctx, 2);
    expect(e.hp).toBeLessThan(h1);                  // 포자가 남아 계속 태운다

    const rifle = spawnUnit(s, 'ev_rifle', 'player', 'player', { ...at }, { type: 'idle' })!;
    const flamer = spawnUnit(s, 'ev_flamer', 'player', 'player', { x: at.x, y: at.y + 40 }, { type: 'idle' })!;
    const charger = spawnUnit(s, 'ev_charger', 'player', 'player', { x: at.x, y: at.y + 80 }, { type: 'idle' })!;
    const cd = [rifle.stats.attackCooldown, flamer.stats.attackCooldown, charger.stats.attackCooldown];
    const dt = rifle.stats.damageTaken ?? 1;
    startEffect(s, sk('ev_harden').effects[0], 'player', at, 0, 1, 'ev_harden');
    startEffect(s, sk('ev_coverFire').effects[0], 'player', at, 0, 1, 'ev_coverFire');
    run(s, ctx, 0.2);
    expect(rifle.stats.damageTaken).toBeCloseTo(dt * 0.75, 3);
    expect(rifle.stats.attackCooldown).toBeCloseTo(cd[0] * 0.7, 3);
    expect(flamer.stats.attackCooldown).toBeCloseTo(cd[1] * 0.7, 3);
    expect(charger.stats.attackCooldown).toBeCloseTo(cd[2], 3); // 돌격병은 근접이라 엄호 사격을 받지 않는다
    run(s, ctx, 9);
    expect(rifle.stats.damageTaken).toBeCloseTo(dt, 3);
  });

  it('포자 화염병: 부채꼴 안의 적 모두에게 잠식을 쌓는다. 돌격병은 흡혈한다', () => {
    const { s, ctx, at } = setup();
    const fl = spawnUnit(s, 'ev_flamer', 'player', 'player', { ...at }, { type: 'idle' })!;
    const es = [0, 1, 2].map((i) => foe(s, at.x + 70, at.y - 15 + i * 15));
    run(s, ctx, 3);
    for (const e of es) expect(corrodeStacks(s, e)).toBeGreaterThanOrEqual(2);
    const ch = spawnUnit(s, 'ev_charger', 'player', 'player', { x: at.x, y: at.y + 400 }, { type: 'idle' })!;
    expect(ch.stats.lifesteal).toBeGreaterThanOrEqual(0.15);
  });

  it('부관: 생체 병력 재생(모두 +0.2%/초, 생체 +0.4%/초 더), 약한 포자 수류탄', () => {
    const { s } = setup(5, 'logan', 'evan');
    expect(s.modifiers.player.some((m) => m.stat === 'regen' && m.value === 0.004)).toBe(true);
    expect(s.skills.some((k) => k.skillId === 'ev_deputyGrenade')).toBe(true);
    const c = commanderById.get('evan')!;
    const dep = c.deputy!.skill.effects.find((e) => e.kind === 'damageArea');
    const main = c.skills[0].effects.find((e) => e.kind === 'damageArea');
    if (dep?.kind !== 'damageArea' || main?.kind !== 'damageArea') throw new Error('effect');
    expect(dep.damage).toBeLessThan(main.damage);
    expect(dep.radius).toBeLessThan(main.radius);
  });

  it('조합: 셀린(전우)·베스파(숙적)·로건(전우)', () => {
    expect(pairOf('evan', 'selin')?.kind).toBe('전우');
    expect(pairOf('vespa', 'evan')?.kind).toBe('숙적');
    expect(pairOf('evan', 'logan')?.kind).toBe('전우');
  });
});
