/** 4.48 궁극기: 해금 · 게이지 · 쓰기 · 보스 절반 · 얼리기 · 영웅형 · AI 아군 */
import { describe, expect, it } from 'vitest';
import { commanders, missions, unitById } from '../src/data/registry';
import { damageArea } from '../src/engine/combat';
import { startEffect, updateEffects } from '../src/engine/effects';
import { heroUnit } from '../src/engine/hero';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_KILL_CAP, ULT_START, ULT_TIME_FILL, ULT_UNLOCK, canUlt, castUlt, ultOnKill, updateUlt } from '../src/engine/ultimate';

function battle(main = 'helia', level = ULT_UNLOCK, ally?: string) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: main, deputyId: 'dp_hana', ...(ally ? { allyId: ally } : {}) },
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level, allyLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  return { s, ctx };
}
const center = (s: ReturnType<typeof battle>['s']) => {
  const b = s.units.find((u) => u.side === 'player')!;
  return { x: b.pos.x + 300, y: b.pos.y };
};

describe('궁극기 (4.48)', () => {
  it(`${ULT_UNLOCK}레벨에 열리고, 처음엔 조금 차 있다`, () => {
    expect(battle('helia', ULT_UNLOCK - 1).s.ult).toBeUndefined();
    const { s } = battle('helia', ULT_UNLOCK);
    expect(s.ult?.player?.commanderId).toBe('helia');
    expect(s.ult!.player!.charge).toBeGreaterThanOrEqual(ULT_START);
    expect(s.ult!.player!.charge).toBeLessThan(ULT_START + 0.01);
  });

  it('궁극기가 없는 사령관은 게이지도 없다', () => {
    const none = commanders.find((c) => !c.ultimate);
    if (none) expect(battle(none.id).s.ult).toBeUndefined();
  });

  it('게이지: 시간으로 천천히, 적을 잡으면 더 (한 기당 상한)', () => {
    const { s, ctx } = battle();
    const st = s.ult!.player!;
    st.charge = 0;
    updateUlt(s, ctx, 60);
    expect(st.charge).toBeCloseTo(60 / ULT_TIME_FILL, 5);
    const c0 = st.charge;
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', center(s));
    ultOnKill(s, boss);
    expect(st.charge - c0).toBeCloseTo(ULT_KILL_CAP, 5);
    const mite = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', center(s));
    const c1 = st.charge;
    ultOnKill(s, mite);
    expect(st.charge - c1).toBeGreaterThan(0);
    expect(st.charge - c1).toBeLessThan(ULT_KILL_CAP);
    updateUlt(s, ctx, ULT_TIME_FILL * 2);
    expect(st.charge).toBe(1);
  });

  it('덜 찼으면 못 쓰고, 다 차면 쓰고 게이지가 비며 효과가 궁극기 표시를 단다', () => {
    const { s, ctx } = battle();
    expect(castUlt(s, ctx, 'player', center(s))).toEqual({ ok: false, reason: 'charge' });
    s.ult!.player!.charge = 1;
    const n0 = s.effects.length;
    expect(castUlt(s, ctx, 'player', center(s)).ok).toBe(true);
    expect(s.ult!.player!.charge).toBe(0);
    expect(s.ult!.player!.uses).toBe(1);
    const added = s.effects.slice(n0);
    expect(added.length).toBeGreaterThan(0);
    expect(added.every((e) => e.ult && e.sourceSkillId === 'ult_helia')).toBe(true);
  });

  it('지도 밖은 고를 수 없다', () => {
    const { s, ctx } = battle();
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', { x: -50, y: 10 })).toEqual({ ok: false, reason: 'range' });
    expect(s.ult!.player!.charge).toBe(1);
  });

  it('궁극기 피해는 보스에게 절반만', () => {
    const { s, ctx } = battle();
    const p = center(s);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', p);
    boss.stats.armor = 0; boss.stats.maxShield = 0; boss.shield = 0;
    const h0 = boss.hp;
    damageArea(s, ctx, 'player', p, 80, 400, 1, null, 999, 0.5);
    const half = h0 - boss.hp;
    const h1 = boss.hp;
    damageArea(s, ctx, 'player', p, 80, 400, 1, null, 999);
    const full = h1 - boss.hp;
    expect(half).toBeGreaterThan(0);
    expect(half / full).toBeCloseTo(0.5, 1);
  });

  it('얼리기: 지연 뒤 안의 적을 멈춰 세우고, 보스는 짧게', () => {
    const { s, ctx } = battle();
    const p = center(s);
    const mite = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', p);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: p.x + 40, y: p.y });
    const far = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: p.x + 900, y: p.y });
    startEffect(s, { kind: 'freeze', radius: 200, seconds: 3, delay: 1 }, 'player', p, 0, 1);
    updateEffects(s, ctx, 0.5, () => 'player');
    expect(mite.slowUntil ?? 0).toBeLessThan(s.time + 1);
    updateEffects(s, ctx, 0.6, () => 'player');
    expect(mite.slowFactor).toBe(0);
    expect(mite.slowUntil - s.time).toBeCloseTo(3, 1);
    expect(boss.slowUntil - s.time).toBeCloseTo(1.2, 1);
    expect(far.slowUntil ?? 0).toBeLessThan(s.time + 1);
  });

  it('벨로 · 항성 낙인: 기사 자리에서 쓰고, 기사가 쓰러져 있으면 못 쓴다', () => {
    const { s, ctx } = battle('velo');
    const h = heroUnit(s)!;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', { x: 0, y: 0 }).ok).toBe(true);
    const zone = s.effects.find((e) => e.ult && e.effect.kind === 'zone')!;
    expect(zone.pos).toEqual(h.pos);
    s.ult!.player!.charge = 1;
    h.hp = 0;
    expect(canUlt(s, 'player')).toEqual({ ok: false, reason: 'hero' });
  });

  it('AI 아군: 가득 차면 적이 많이 몰린 곳에 쓴다 (적이 적으면 아낀다)', () => {
    const { s, ctx } = battle('ironclad', ULT_UNLOCK, 'helia');
    const a = s.ult!.allyAI!;
    expect(a.commanderId).toBe('helia');
    a.charge = 1;
    const p = center(s);
    spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', p);
    updateUlt(s, ctx, 0.01);
    expect(a.uses).toBe(0);
    for (let i = 0; i < 12; i++) spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: p.x + (i % 4) * 20, y: p.y + Math.floor(i / 4) * 20 });
    updateUlt(s, ctx, 0.01);
    expect(a.uses).toBe(1);
    expect(a.charge).toBe(0);
  });

  it('데이터: 궁극기가 부르는 병종은 모두 있고, 지정형은 미리보기 반지름이 있다', () => {
    for (const c of commanders) {
      const u = c.ultimate;
      if (!u) continue;
      for (const e of u.effects) if (e.kind === 'spawnUnits') expect(unitById.get(e.unitId), `${c.id} ${e.unitId}`).toBeTruthy();
      if (u.targeting.type === 'point') expect(u.targeting.previewRadius).toBeGreaterThan(0);
      if (u.atHero) expect(c.hero, c.id).toBeTruthy();
    }
    expect(commanders.filter((c) => c.ultimate).map((c) => c.id).sort()).toEqual(['borea', 'helia', 'valkyrie07', 'velo']);
  });
});
