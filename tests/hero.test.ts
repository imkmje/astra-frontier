/** 4.28: 영웅형 사령관 (브란) — 등장·부활·단계·스킬 사거리 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions } from '../src/data/registry';
import { heroCreditKill, heroState, heroUnit, respawnSecOf } from '../src/engine/hero';
import { canCast, castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';

function battle(level = 1) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'bran', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: level,
  });
  step(s, ctx);
  return { s, ctx };
}
const def = commanderById.get('bran')!.hero!;

describe('영웅형 사령관 (4.28)', () => {
  it('첫 틱에 기지 앞에 거신이 나온다 (생산 목록에는 없다)', () => {
    const { s } = battle();
    const h = heroUnit(s);
    expect(h?.defId).toBe('brn_colossus');
    expect(s.buildable).not.toContain('brn_colossus');
  });

  it('쓰러지면 패배가 아니고, 레벨에 맞춘 시간 뒤 다시 나온다', () => {
    const { s, ctx } = battle(10);
    heroUnit(s)!.hp = 0;
    step(s, ctx);
    expect(s.outcome).toBe('running');
    expect(heroUnit(s)).toBeUndefined();
    const st = heroState(s)!;
    expect(st.deaths).toBe(1);
    expect(st.respawnAt! - s.time).toBeCloseTo(respawnSecOf(def, 10) - 0.05, 0);
    expect(respawnSecOf(def, 1)).toBe(60);
    expect(respawnSecOf(def, 20)).toBe(41);
    while (s.time < st.respawnAt! + 0.2) step(s, ctx);
    expect(heroUnit(s)).toBeTruthy();
  });

  it('거신이 잡은 적 수로 단계가 오르고, 부활해도 단계가 남는다', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    const hp0 = h.stats.maxHp;
    for (let i = 0; i < 8; i++) {
      const e = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: 50, y: 50 })!;
      e.lastAttacker = h.uid;
      heroCreditKill(s, e);
    }
    expect(heroState(s)!.rank).toBe(1);
    expect(heroUnit(s)!.stats.maxHp).toBeCloseTo(hp0 * 1.08, 0);
    heroUnit(s)!.hp = 0;
    step(s, ctx);
    while (!heroUnit(s)) step(s, ctx);
    expect(heroState(s)!.rank).toBe(1);
    expect(heroUnit(s)!.stats.maxHp).toBeCloseTo(hp0 * 1.08, 0);
  });

  it('다른 병력이 잡은 적은 단계에 들지 않는다', () => {
    const { s } = battle();
    const e = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: 50, y: 50 })!;
    e.lastAttacker = -5;
    heroCreditKill(s, e);
    expect(heroState(s)!.xp).toBe(0);
  });

  it('주력 스킬은 거신 곁에서만, 거신이 쓰러져 있으면 못 쓴다', () => {
    const { s, ctx } = battle();
    s.resources.ether = 999;
    const slot = s.skills.findIndex((k) => k.skillId === 'brn_stomp');
    const h = heroUnit(s)!;
    const far = { x: h.pos.x + def.castRange + 200, y: h.pos.y };
    expect(castSkill(s, ctx, slot, far, 0)).toEqual({ ok: false, reason: 'far' });
    expect(castSkill(s, ctx, slot, { x: h.pos.x + 100, y: h.pos.y }, 0).ok).toBe(true);
    s.skills[slot].cooldownLeft = 0;
    h.hp = 0;
    step(s, ctx);
    expect(canCast(s, slot)).toEqual({ ok: false, reason: 'hero' });
  });

  it('부관 스킬은 거신과 상관없다', () => {
    const { s, ctx } = battle();
    s.resources.ether = 999;
    heroUnit(s)!.hp = 0;
    step(s, ctx);
    const slot = s.skills.findIndex((k) => k.source === 'deputy');
    if (slot >= 0) expect(canCast(s, slot).ok).toBe(true);
  });
  it('4.81 전과: 직접 잡으면 1점(정예 3), 곁에서 아군이 잡으면 1/3점, 멀리서 잡힌 적은 0점', () => {
    const { s } = battle();
    const h = heroUnit(s)!, st = heroState(s)!;
    const mk = (dx: number) => spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: h.pos.x + dx, y: h.pos.y })!;
    const a = mk(50); a.lastAttacker = h.uid; heroCreditKill(s, a);
    expect(st.xp).toBe(1);
    const b = mk(100); b.lastAttacker = -5; heroCreditKill(s, b);
    expect(st.xp).toBeCloseTo(1.33, 2);
    const c = mk(2000); c.lastAttacker = -5; heroCreditKill(s, c);
    expect(st.xp).toBeCloseTo(1.33, 2);
    const e = mk(60); e.elite = true; e.lastAttacker = h.uid; heroCreditKill(s, e);
    expect(st.xp).toBeCloseTo(4.33, 2);
  });
});

describe('용광로 분사 (5.118)', () => {
  it('누른 자리가 아니라 거신 몸에서 그쪽으로 나가고, 걷는 거신을 따라간다', () => {
    const { s, ctx } = battle(20);
    const h = heroUnit(s)!, slot = s.skills.findIndex((k) => k.skillId === 'brn_furnace');
    s.resources.ether = 500;
    expect(castSkill(s, ctx, slot, { x: h.pos.x + 60, y: h.pos.y + 60 }, 0).ok).toBe(true);
    const e = s.effects.find((x) => x.sourceSkillId === 'brn_furnace')!;
    expect(e.pos).toEqual({ x: h.pos.x, y: h.pos.y });
    expect(e.dir).toBeCloseTo(Math.PI / 4, 3);
    h.pos.x += 80; const x = h.pos.x;
    step(s, ctx);
    expect(Math.abs(e.pos.x - x)).toBeLessThan(10);
  });
});
