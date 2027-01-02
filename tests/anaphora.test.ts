/* 6.2: 아나포라 (대답하는 산울림) — 따라 하기 · 메아리 셈 · 교리 셋 · 스킬 셋 · 병력 둘의 울림 · 골짜기의 합창 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { missions, commanders, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { hearSkill, lastHeard, mimicOf, mimicable, planMimic, useMimic } from '../src/engine/mimic';
import { mechanicAimSide, mechanicAimTargets, rechargeSeconds, useMechanicAt } from '../src/engine/mechanics';
import type { BattleState, SkillDef, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(level = 10, doctrineId?: string, main = 'anaphora', deputyId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId, allyId: undefined, doctrineId } as never,
    theme: { player: '#6fe3c1', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  step(s, ctx);
  return { s, ctx, at: { x: base.pos.x + 400, y: base.pos.y } };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, hp = 50000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'maxShield', op: 'add', value: -(u.stats.maxShield ?? 0) }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackRange', op: 'mul', value: -0.95 }]);
  u.hp = u.stats.maxHp; u.shield = 0; return u;
};
const mine = (s: BattleState, x: number, y: number, id = 'an_answer') => spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
const slot = (s: BattleState, id: string) => { s.resources.ether = 999; const i = s.skills.findIndex((k) => k.skillId === id); s.skills[i].cooldownLeft = 0; return i; };
const skillOf = (id: string): SkillDef => commanders.flatMap((c) => [...c.skills, c.deputy.skill]).find((k) => k.id === id)!;
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
const full = (s: BattleState) => { s.mechanic.charge = 1; };

describe('아나포라 (6.2)', () => {
  it('데이터: 망령 기원, 병력 셋, 따라 하기, 골짜기의 합창, 관계 셋', () => {
    const c = commanderById.get('anaphora')!;
    expect([c.name, c.origin, c.order]).toEqual(['아나포라', '잔향', 71]);
    expect(c.units.map((u) => u.id)).toEqual(['an_answer', 'an_belfry', 'an_valley']);
    expect(c.mechanic?.type).toBe('mimic'); expect(c.ultimate?.name).toBe('골짜기의 합창');
    expect(['echo', 'tonica', 'lethe'].map((id) => pairOf('anaphora', id)?.kind)).toEqual(['전우', '전우', '숙적']);
  });
  it('들은 것이 없으면 제 외침을 60% 세기로 따라 하고, 막대를 비운다', () => {
    const { s, ctx, at } = setup(1); const e = foe(s, at.x, at.y); full(s);
    expect(lastHeard(s)?.skillId).toBe('an_shout'); expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(s.mechanic.charge).toBe(0); expect(useMimic(s, at).ok).toBe(false);
    run(s, ctx, 0.3); expect(lost(e)).toBeCloseTo(170 * 0.6, 0); run(s, ctx, 1.1); expect(lost(e)).toBeCloseTo(240 * 0.6, 0);
  });
  it('내 스킬과 부관의 스킬을 듣고, 가장 나중 것을 기억한다. 따라 한 것은 다시 듣지 않는다', () => {
    const { s, ctx, at } = setup(10, undefined, 'anaphora', 'edict'); foe(s, at.x, at.y); mine(s, at.x - 60, at.y);
    const dep = s.skills.find((k) => !k.skillId.startsWith('an_'))!.skillId;
    expect(castSkill(s, ctx, slot(s, 'an_still'), at, 0).ok).toBe(true); expect(lastHeard(s)?.skillId).toBe('an_still');
    expect(castSkill(s, ctx, slot(s, dep), at, 0).ok).toBe(true); expect(lastHeard(s)?.skillId).toBe(dep);
    full(s); useMimic(s, at); expect(mimicOf(s).heard.map((h) => h.skillId)).toEqual(['an_still', dep]);
  });
  it('AI 아군의 스킬도 듣고, 판 전체 스킬과 영웅의 몸에서 나오는 스킬은 기억하지 않는다', () => {
    const { s, at } = setup(); const sk = skillOf('tn_rest');
    hearSkill(s, 'allyAI', sk, sk.effects, at, 1); expect(lastHeard(s)).toMatchObject({ skillId: 'tn_rest', by: 'allyAI' });
    const g = skillOf('ed_reread'); expect(mimicable(g)).toBe(false); hearSkill(s, 'player', g, g.effects, at, 1); expect(lastHeard(s)?.skillId).toBe('tn_rest');
    const hero = commanders.flatMap((c) => c.skills).find((k) => k.fromHero)!; expect(mimicable(hero)).toBe(false);
  });
  it('병력을 부르는 스킬은 절반만 부른다', () => {
    const sk = commanders.flatMap((c) => c.skills).find((k) => mimicable(k) && k.effects.some((e) => e.kind === 'spawnUnits' && e.count >= 2))!;
    const { s, at } = setup(); hearSkill(s, 'player', sk, sk.effects, at, 1);
    const n = (l: readonly { kind: string }[]) => l.reduce((v, e) => v + (e.kind === 'spawnUnits' ? (e as unknown as { count: number }).count : 0), 0);
    expect(n(lastHeard(s)!.effects)).toBe(sk.effects.reduce((v, e) => v + (e.kind === 'spawnUnits' ? Math.ceil(e.count / 2) : 0), 0));
  });
  it('메아리 셈: 스킬마다 공격 속도 4%, 다섯 겹까지, 8초 뒤 사라진다', () => {
    const { s, ctx, at } = setup(1); const u = mine(s, at.x, at.y); step(s, ctx); const cd = u.stats.attackCooldown, sk = skillOf('an_shout');
    hearSkill(s, 'player', sk, sk.effects, at, 1); step(s, ctx); expect(cd / u.stats.attackCooldown).toBeCloseTo(1.04, 3);
    for (let i = 0; i < 7; i++) hearSkill(s, 'player', sk, sk.effects, at, 1); step(s, ctx); expect(cd / u.stats.attackCooldown).toBeCloseTo(1.2, 3);
    run(s, ctx, 9.2); expect(u.stats.attackCooldown).toBeCloseTo(cd, 3);
  });
  it('또렷한 메아리: 90% 세기, 34초. 메아리 셈은 없다', () => {
    const { s, ctx, at } = setup(10, 'an_docClear'); const e = foe(s, at.x, at.y); full(s); useMimic(s, at); expect(mimicOf(s).n).toBe(0);
    expect(rechargeSeconds(s)).toBeCloseTo(34, 3); run(s, ctx, 0.3); expect(lost(e)).toBeCloseTo(170 * 0.9, 0);
  });
  it('긴 메아리: 40% 세기로 두 번', () => {
    const { s, ctx, at } = setup(10, 'an_docLong'); const e = foe(s, at.x, at.y); full(s); useMimic(s, at);
    run(s, ctx, 1.4); expect(lost(e)).toBeCloseTo(240 * 0.4, 0); run(s, ctx, 1.8); expect(lost(e)).toBeCloseTo(480 * 0.4, 0);
  });
  it('제 목소리: 부관과 AI 아군의 스킬은 듣지 않는다. 75%, 18초', () => {
    const { s, ctx, at } = setup(15, 'an_docOwn'); const sk = skillOf('tn_rest'), own = skillOf('an_shout'); const e = foe(s, at.x, at.y);
    hearSkill(s, 'player', sk, sk.effects, at, 1); expect(mimicOf(s).heard).toHaveLength(0);
    hearSkill(s, 'player', own, own.effects, at, 1); expect(lastHeard(s)?.skillId).toBe('an_shout'); expect(rechargeSeconds(s)).toBeCloseTo(18, 3);
    full(s); useMimic(s, at); run(s, ctx, 0.3); expect(lost(e)).toBeCloseTo(170 * 0.75, 0);
  });
  it('고요: 적은 3초 동안 공격하지 못하고, 보스는 느려지기만 한다', () => {
    const { s, ctx, at } = setup(); const e = foe(s, at.x, at.y), b = foe(s, at.x + 40, at.y, 50000, 'en_hiveMother');
    castSkill(s, ctx, slot(s, 'an_still'), at, 0); run(s, ctx, 0.3);
    expect(e.hushUntil! - s.time).toBeGreaterThan(2.4); expect(b.hushUntil).toBeUndefined(); expect(b.slowFactor).toBeCloseTo(0.6, 3);
  });
  it('맞받아치기: 받은 피해의 40%를 때린 적에게 돌려준다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y, 'an_valley'), e = foe(s, at.x + 500, at.y);
    castSkill(s, ctx, slot(s, 'an_return'), at, 0); run(s, ctx, 0.3); const h = u.hp, f = e.hp; damageUnit(s, ctx, u, 100, e.uid, 99);
    expect(f - e.hp).toBeCloseTo((h - u.hp) * 0.4, 1); run(s, ctx, 6.2); const f2 = e.hp; damageUnit(s, ctx, u, 100, e.uid, 99); expect(e.hp).toBe(f2);
  });
  it('빈 종루는 맞으면 주변의 적에게 14 피해, 1.2초에 한 번', () => {
    const { s, ctx, at } = setup(1); const u = mine(s, at.x, at.y, 'an_belfry'), e = foe(s, at.x + 50, at.y), far = foe(s, at.x + 200, at.y);
    damageUnit(s, ctx, u, 20, far.uid); damageUnit(s, ctx, u, 20, far.uid); expect(lost(e)).toBeCloseTo(14, 1); expect(lost(far)).toBe(0);
  });
  it('먼 골짜기: 떨어진 자리가 1초 뒤 40%로 한 번 더 울린다', () => {
    const { s, ctx, at } = setup(1); const u = mine(s, at.x, at.y, 'an_valley'), e = foe(s, at.x + 200, at.y);
    let first = 0; for (let i = 0; i < 150 && !first; i++) { step(s, ctx); first = lost(e); }
    expect(first).toBeGreaterThan(50); u.cooldown = 99; run(s, ctx, 0.8); expect(lost(e)).toBeCloseTo(first, 0); run(s, ctx, 0.5); expect(lost(e) / first).toBeCloseTo(1.4, 1);
  });
  it('골짜기의 합창: 들은 스킬 넷이 차례로, 모자라면 외침으로 채운다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK); const e = foe(s, at.x, at.y, 200000); const st = skillOf('an_still');
    hearSkill(s, 'player', st, st.effects, at, 1); s.ult!.player!.charge = 1; expect(castUlt(s, ctx, 'player', at)).toBeTruthy(); run(s, ctx, 0.4);
    const r = s.ultRuns!.find((q) => q.kind === 'valleyChoir')!; expect(r.kind === 'valleyChoir' && r.heard.map((h) => h.skillId)).toEqual(['an_still', 'an_shout', 'an_shout', 'an_shout']);
    run(s, ctx, 5); expect(s.ultRuns?.some((q) => q.kind === 'valleyChoir')).toBeFalsy(); expect(lost(e)).toBeGreaterThan(240 * 0.8 * 3 - 5);
  });
  it('겨눌 때 들은 스킬이 닿을 상대를 센다', () => {
    const { s, at } = setup(); foe(s, at.x, at.y); foe(s, at.x + 30, at.y); const u = mine(s, at.x, at.y + 20); full(s);
    expect(mechanicAimSide(s)).toBe('foe'); expect(mechanicAimTargets(s, at)).toHaveLength(2);
    const g = skillOf('an_return'); hearSkill(s, 'player', g, g.effects, at, 1); expect(mechanicAimSide(s)).toBe('ally'); expect(mechanicAimTargets(s, at)).toEqual([u]);
  });
  it('컴퓨터도 적이 모인 곳에 따라 한다', () => {
    const { s, ctx, at } = setup(); for (let i = 0; i < 6; i++) foe(s, at.x + 120 + i * 15, at.y + (i % 2) * 20); for (let i = 0; i < 4; i++) mine(s, at.x, at.y + i * 15); full(s);
    expect(planMimic(s, ctx, 'player')).toBe(true); expect(s.mechanic.charge).toBe(0);
  });
  it('따라 할 수 있는 모든 스킬이 탈 없이 일어난다', () => {
    const all = commanders.flatMap((c) => [...c.skills, c.deputy.skill]).filter(mimicable); expect(all.length).toBeGreaterThan(100);
    const { s, ctx, at } = setup(); const quiet: string[] = [];
    for (const sk of all) {
      s.units = []; s.effects = []; s.projectiles = []; for (let i = 0; i < 5; i++) foe(s, at.x + i * 25 - 50, at.y, 4000); for (let i = 0; i < 5; i++) { const u = mine(s, at.x + i * 25 - 50, at.y + 30); u.hp *= 0.3; }
      hearSkill(s, 'player', sk, sk.effects, at, 1); full(s); const n = s.units.length, h0 = JSON.stringify(s.units.map((u) => [u.hp, u.buffs.length]));
      expect(useMimic(s, at).ok, sk.id).toBe(true); run(s, ctx, 1.5);
      for (const u of s.units) expect(Number.isFinite(u.hp) && Number.isFinite(u.pos.x), sk.id).toBe(true);
      if (s.units.length === n && JSON.stringify(s.units.map((u) => [u.hp, u.buffs.length])) === h0) quiet.push(sk.id);
    }
    expect(quiet).toEqual([]);
  });
});
