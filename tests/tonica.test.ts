/* 5.32: 토니카 (잔향 · 합창 지휘자) — 박자 · 악장 바꾸기 · 포르티시모 · 크레셴도 · 쉼표 · 돌림노래 · 레퀴엠 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit, killUnit } from '../src/engine/combat';
import { mstate } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { startEffect } from '../src/engine/effects';
import {
  BEAT_SEC, beatIndex, beatInBar, crescendoMul, fortissimoReady, hushArea, hushed, movementOf, playFortissimo, roundArmed, strongBeat, switchMovement,
} from '../src/engine/tempo';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'tonica') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#8fdccf', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at, base };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'tn_string') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
/** 제자리에서 쏘기는 하는 내 병력 */
const shooter = (s: BattleState, x: number, y: number, id: string) => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }]);
  return u;
};
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const boss = (s: BattleState, x: number, y: number) => still(s, spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!);
/** 다음 강박이 막 지난 때까지 돌린다 */
const toStrong = (s: BattleState, ctx: Ctx) => {
  for (let i = 0; i < 200; i++) { step(s, ctx); if (mstate(s).tempoLast?.strong && s.time - mstate(s).tempoLast!.at < 0.02) return; }
  throw new Error('no strong beat');
};

describe('토니카 (5.32)', () => {
  it('데이터: 잔향 기원, 순서 43, 병력 셋, 박자, 레퀴엠', () => {
    const c = commanderById.get('tonica')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['토니카', '합창 지휘자', '잔향', 43]);
    expect(c.units.map((u) => u.id)).toEqual(['tn_choir', 'tn_string', 'tn_timpani']);
    expect(c.units.find((u) => u.id === 'tn_timpani')!.maxActive).toBe(4);
    const m = c.mechanic!;
    if (m.type !== 'tempo') throw new Error('mech');
    expect([m.recharge, m.accent, m.fortissimo.charge, m.fortissimo.beats, m.fortissimo.radius]).toEqual([12, 1.35, 40, 8, 200]);
    expect(c.ultimate?.special?.kind).toBe('requiem');
    expect(c.skills.map((k) => k.id)).toEqual(['tn_crescendo', 'tn_rest', 'tn_round']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
  });

  it('박: 한 박 0.75초, 네 박이 한 마디, 첫 박이 강박', () => {
    expect(BEAT_SEC).toBe(0.75);
    expect([beatIndex(0.74), beatIndex(0.75), beatIndex(3.0)]).toEqual([0, 1, 4]);
    expect([beatInBar(0), beatInBar(0.8), beatInBar(2.3), beatInBar(3.01)]).toEqual([0, 1, 3, 0]);
    const { s } = setup();
    expect([0, 1, 2, 3, 4, 8].map((b) => strongBeat(s, 'player', b))).toEqual([true, false, false, false, true, true]);
  });

  it('강박이 오면 내 병력 모두의 다음 공격 ×1.35, 한 번 쏘면 없어진다', () => {
    const { s, ctx, at } = setup();
    const a = mine(s, at.x, at.y);
    toStrong(s, ctx);
    expect(a.accent).toBeCloseTo(1.35, 5);
    // 실제로 쏜 피해: 강박 직후 한 발과 그 밖의 발을 비교한다
    const { s: s2, ctx: c2, at: at2 } = setup();
    shooter(s2, at2.x, at2.y, 'tn_choir');
    const f = foe(s2, at2.x + 150, at2.y, 100000);
    const hits: Array<{ d: number; strong: boolean }> = [];
    let last = f.hp;
    for (let i = 0; i < 30 * 15; i++) {
      step(s2, c2);
      if (f.hp < last) { const lb = mstate(s2).tempoLast; hits.push({ d: last - f.hp, strong: !!lb?.strong && s2.time - lb.at < 0.9 }); last = f.hp; }
    }
    const strong = hits.filter((h) => h.strong).map((h) => h.d), weak = hits.filter((h) => !h.strong).map((h) => h.d);
    expect(strong.length).toBeGreaterThan(2);
    expect(weak.length).toBeGreaterThan(2);
    const ratio = Math.max(...strong) / Math.min(...weak);
    expect(ratio).toBeGreaterThan(1.25);
    expect(ratio).toBeLessThan(1.45);
  });

  it('악장: 알레그로로 시작, 충전이 차야 바꾸고, 아다지오는 덜 맞고 느려진다', () => {
    const { s, ctx, at } = setup();
    const a = mine(s, at.x, at.y);
    const b = spawnUnit(s, 'tn_string', 'player', 'player', { x: at.x, y: at.y + 200 }, { type: 'idle' })!;
    run(s, ctx, 1);
    expect(movementOf(s)).toBe('allegro');
    expect(a.buffs.some((x) => x.key === 'tnAllegro')).toBe(true);
    const cdAllegro = a.stats.attackCooldown;
    mstate(s).charge = 0.5;
    expect(switchMovement(s, 'adagio').ok).toBe(false);
    mstate(s).charge = 1;
    expect(switchMovement(s, 'allegro').ok).toBe(false); // 이미 알레그로
    const speed0 = b.stats.moveSpeed;
    expect(switchMovement(s, 'adagio').ok).toBe(true);
    expect(mstate(s).charge).toBe(0);
    expect(a.buffs.some((x) => x.key === 'tnAllegro')).toBe(false);
    expect(a.stats.attackCooldown).toBeGreaterThan(cdAllegro);
    expect(b.stats.moveSpeed / speed0).toBeCloseTo(0.85, 2);
    // 받는 피해: 아다지오 -20%, 알레그로 +10%
    const h0 = b.hp; damageUnit(s, ctx, b, 200, null, 999); const dAd = h0 - b.hp;
    b.hp = b.stats.maxHp;
    mstate(s).charge = 1;
    expect(switchMovement(s, 'allegro').ok).toBe(true);
    const h1 = b.hp; damageUnit(s, ctx, b, 200, null, 999); const dAl = h1 - b.hp;
    expect(dAl / dAd).toBeCloseTo(1.1 / 0.8, 1);
    // 충전 12초
    run(s, ctx, 11.5);
    expect(mstate(s).charge).toBeLessThan(1);
    run(s, ctx, 0.7);
    expect(mstate(s).charge).toBeGreaterThanOrEqual(1);
  });

  it('포르티시모: 40초에 차고, 8박 동안 토니카 병력 곁(200)의 적에게 박마다 피해', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const near = foe(s, at.x + 150, at.y), far = foe(s, at.x + 600, at.y);
    expect(fortissimoReady(s)).toBe(false);
    expect(playFortissimo(s).ok).toBe(false);
    mstate(s).tempoFf = 1;
    expect(playFortissimo(s).ok).toBe(true);
    run(s, ctx, 8 * BEAT_SEC + 0.5);
    const lost = near.stats.maxHp - near.hp;
    expect(lost).toBeGreaterThan(8 * 25 * 0.7);
    expect(lost).toBeLessThan(8 * 25 * 1.05);
    expect(far.hp).toBe(far.stats.maxHp);
    run(s, ctx, 3);
    expect(near.stats.maxHp - near.hp).toBe(lost); // 8박으로 끝
    expect(mstate(s).tempoFfLeft ?? 0).toBe(0);
  });

  it('팀파니 거상은 강박 직후에만 친다', () => {
    const { s, ctx, at } = setup();
    shooter(s, at.x, at.y, 'tn_timpani');
    const f = foe(s, at.x + 180, at.y, 100000);
    const times: number[] = [];
    let last = f.hp;
    for (let i = 0; i < 30 * 13; i++) {
      step(s, ctx);
      if (f.hp < last) { times.push(s.time); last = f.hp; }
    }
    expect(times.length).toBeGreaterThanOrEqual(3);
    for (const t of times) {
      const sinceBar = t - Math.floor(t / (BEAT_SEC * 4) + 1e-6) * BEAT_SEC * 4;
      expect(sinceBar).toBeLessThan(0.65);
    }
  });

  it('크레셴도: 박마다 받는 피해 +3%, 45%에서 멈춘다', () => {
    const { s, ctx, at } = setup();
    const f = foe(s, at.x, at.y);
    const out = foe(s, at.x + 600, at.y);
    startEffect(s, { kind: 'crescendo', radius: 220, duration: 12, per: 0.03, max: 0.45 }, 'player', at, 0, 1, 'tn_crescendo');
    run(s, ctx, 6 * BEAT_SEC + 0.05);
    const mid = crescendoMul(s, f);
    expect(mid).toBeGreaterThan(1.14);
    expect(mid).toBeLessThan(1.22);
    run(s, ctx, 12);
    // 구역이 끝난 뒤 1.6초까지 겹이 남는다 → 끝난 직후를 본다
    const { s: s2, ctx: c2, at: a2 } = setup();
    const g = foe(s2, a2.x, a2.y);
    startEffect(s2, { kind: 'crescendo', radius: 220, duration: 12, per: 0.03, max: 0.45 }, 'player', a2, 0, 1, 'tn_crescendo');
    run(s2, c2, 11.9);
    expect(crescendoMul(s2, g)).toBeCloseTo(1.45, 5);
    expect(crescendoMul(s2, out)).toBe(1);
    const h0 = g.hp; damageUnit(s2, c2, g, 100, null, 999);
    const h1 = out.hp;
    expect(h0 - g.hp).toBeGreaterThan(100);
    expect(h1).toBe(out.hp);
  });

  it('쉼표: 적이 3초 동안 공격하지 못한다, 보스는 절반', () => {
    const { s, ctx, at } = setup();
    const me = spawnUnit(s, 'tn_timpani', 'player', 'player', { x: at.x, y: at.y }, { type: 'idle' })!;
    still(s, me);
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 100, y: at.y }, { type: 'idle' })!;
    keyedBuff(s, e, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }]);
    const B = boss(s, at.x + 150, at.y + 80);
    const n = hushArea(s, 'player', { x: at.x + 100, y: at.y }, 240, 3, 0.5);
    expect(n).toBe(2);
    expect(e.hushUntil! - s.time).toBeCloseTo(3, 5);
    expect(B.hushUntil! - s.time).toBeCloseTo(1.5, 5);
    const hp0 = me.hp;
    run(s, ctx, 1.4);
    expect(hushed(s, e)).toBe(true);
    expect(me.hp).toBe(hp0); // 보스는 공격력 0으로 묶여 있어 보병만 본다
    run(s, ctx, 0.3);
    expect(hushed(s, B)).toBe(false);
    run(s, ctx, 2);
    expect(hushed(s, e)).toBe(false);
    run(s, ctx, 2);
    expect(me.hp).toBeLessThan(hp0);
  });

  it('돌림노래: 다음 스킬이 두 마디(6초) 뒤 같은 곳에서 70% 세기로 한 번 더', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 999;
    const slot = (id: string) => s.skills.findIndex((k) => k.skillId === id);
    expect(castSkill(s, ctx, slot('tn_round'), at, 0).ok).toBe(true);
    step(s, ctx);
    expect(roundArmed(s)).toBe(true);
    expect(castSkill(s, ctx, slot('tn_crescendo'), at, 0).ok).toBe(true);
    expect(roundArmed(s)).toBe(false);
    const count = () => s.effects.filter((e) => e.effect.kind === 'crescendo' && !e.done);
    expect(count().length).toBe(1);
    run(s, ctx, 5.8);
    expect(count().length).toBe(1);
    run(s, ctx, 0.4);
    expect(count().length).toBe(2);
    const scales = count().map((e) => e.scale).sort();
    expect(scales[0] / scales[1]).toBeCloseTo(0.7, 5);
  });

  it('궁극기 레퀴엠: 20초 동안 모든 박이 강박, 박마다 적 모두에게 피해(보스 70%), 쓰러진 적은 곁의 내 병력에 보호막', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const a = mine(s, at.x, at.y);
    const f = foe(s, at.x + 2000, at.y, 100000);
    const weak = foe(s, at.x + 100, at.y, 30);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at, 0).ok).toBe(true);
    expect(strongBeat(s, 'player', 1)).toBe(true);
    run(s, ctx, 4 * BEAT_SEC + 0.05);
    const lost = f.stats.maxHp - f.hp;
    expect(lost).toBeGreaterThan(4 * 22 * 0.7);
    expect(weak.hp).toBeLessThanOrEqual(0);
    expect(a.shield).toBeGreaterThan(0);
    expect(a.shield).toBeLessThanOrEqual(10 + 1e-6);
    run(s, ctx, 20);
    expect(strongBeat(s, 'player', 1)).toBe(false);
    const after = f.hp;
    run(s, ctx, 3);
    expect(f.hp).toBe(after);
    // 보스는 70%
    const { s: s2, ctx: c2, at: a2 } = setup(ULT_UNLOCK);
    const B = boss(s2, a2.x + 800, a2.y);
    B.hp = B.stats.maxHp;
    const n2 = foe(s2, a2.x + 400, a2.y, B.stats.maxHp); // 같은 최대 체력 (궁극기 비례 피해를 맞춘다)
    const b0 = B.hp, n0 = n2.hp;
    s2.ult!.player!.charge = 1;
    castUlt(s2, c2, 'player', a2, 0);
    run(s2, c2, 4 * BEAT_SEC + 0.05);
    const rb = (b0 - B.hp) / (n0 - n2.hp);
    expect(rb).toBeGreaterThan(0.3);
    expect(rb).toBeLessThan(0.75);
  });

  it('봇: 포르티시모가 차 있고 적이 몰리면 울리고, 많이 다치면 아다지오로', () => {
    const { s, ctx, at } = setup();
    const us = [0, 1, 2].map((i) => mine(s, at.x, at.y + i * 40));
    for (let i = 0; i < 4; i++) foe(s, at.x + 120, at.y + i * 30);
    mstate(s).tempoFf = 1; mstate(s).charge = 0;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(mstate(s).tempoFfLeft).toBe(8);
    for (const u of us) u.hp = u.stats.maxHp * 0.3;
    mstate(s).charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(movementOf(s)).toBe('adagio');
    for (const u of us) u.hp = u.stats.maxHp;
    mstate(s).charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(movementOf(s)).toBe('allegro');
  });

  it('토니카 병력이 쓰러지면 앙코르로 포르티시모 막대가 5% 찬다', () => {
    const { s, ctx, at } = setup();
    const a = mine(s, at.x, at.y);
    const before = mstate(s).tempoFf ?? 0;
    killUnit(s, ctx, a);
    expect((mstate(s).tempoFf ?? 0) - before).toBeCloseTo(0.05, 5);
  });

  it('안내 문구와 조합', () => {
    const { s } = setup();
    const h = mechanicHint(s);
    expect(h?.text.length ?? 0).toBeGreaterThan(20);
    expect(pairOf('tonica', 'oyeon')?.kind).toBeTruthy();
    expect(pairOf('tonica', 'rien')?.kind).toBeTruthy();
    expect(pairOf('tonica', 'loco')?.kind).toBeTruthy();
    void hushed; void killUnit;
  });
});
