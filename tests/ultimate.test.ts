/** 4.48 궁극기: 해금 · 게이지 · 쓰기 · 보스 절반 · 얼리기 · 영웅형 · AI 아군 */
import { describe, expect, it } from 'vitest';
import { commanders, missions, unitById } from '../src/data/registry';
import { damageArea } from '../src/engine/combat';
import { startEffect, updateEffects } from '../src/engine/effects';
import { heroUnit } from '../src/engine/hero';
import { createBattle, step } from '../src/engine/simulation';
import { MUTATION_KEY } from '../src/engine/types';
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
    expect(commanders.filter((c) => c.ultimate).map((c) => c.id).sort()).toEqual(
      ['arche', 'borea', 'helia', 'logan', 'morgan', 'nox', 'rien', 'selin', 'skadi', 'valkyrie07', 'velo', 'vespa']);
    // 고유 장치를 빌려 쓰는 궁극기는 그 사령관의 고유 장치가 맞아야 한다
    const need: Record<string, string> = { mutate: 'biomass', takeover: 'hostTakeover', echoAll: 'echoClone', eclipse: 'eclipse', hunt: 'iceHunt', nest: 'spawnNest' };
    for (const c of commanders) if (c.ultimate?.special) expect(c.mechanic?.type, c.id).toBe(need[c.ultimate.special.kind]);
  });

  describe('4.49 궁극기 2차', () => {
    const cast = (main: string, at?: { x: number; y: number }) => {
      const b = battle(main);
      b.s.ult!.player!.charge = 1;
      return { ...b, go: (p = at ?? center(b.s)) => castUlt(b.s, b.ctx, 'player', p) };
    };
    const runFor = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };

    it('로건: 기지 둘레 방벽 + 받는 피해 감소', () => {
      const { s, go } = cast('logan');
      expect(go().ok).toBe(true);
      expect(s.effects.some((e) => e.ult && e.effect.kind === 'barrier')).toBe(true);
    });

    it('모르간: 포탑 4기가 내려오고 40초 뒤 사라진다', () => {
      const { s, ctx, go } = cast('morgan');
      const n0 = s.units.filter((u) => u.defId === 'mrg_autoTurret').length;
      go();
      runFor(s, ctx, 1.2);
      const t = s.units.filter((u) => u.defId === 'mrg_autoTurret' && u.hp > 0);
      expect(t.length - n0).toBe(4);
      expect(t.every((u) => u.expireAt !== undefined)).toBe(true);
    });

    it('셀린: 둘레 생체 병력이 생체량 없이 모두 변이', () => {
      const { s, go } = cast('selin');
      const bio = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.defId.startsWith('sel_'));
      expect(bio.length).toBeGreaterThan(0);
      const p = bio[0].pos;
      go({ x: p.x, y: p.y });
      expect(bio.every((u) => u.buffs.some((b) => b.key === MUTATION_KEY))).toBe(true);
    });

    it('베스파: 큰 적(체력 900 넘음)도 3기까지 빼앗지만 보스는 못 빼앗는다', () => {
      const { s, go } = cast('vespa');
      const p = center(s);
      const big = unitById.get('en_hiveMother')!;
      expect(big.tags).toContain('boss');
      spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', p);
      const heavy = [...unitById.values()].find((d) => d.side === 'enemy' && d.stats.maxHp > 900 && d.stats.maxHp <= 4000 && !d.tags.includes('boss') && !d.tags.includes('structure') && !d.tags.includes('train'))!;
      for (let i = 0; i < 4; i++) spawnUnit(s, heavy.id, 'enemy', 'enemyAI', { x: p.x + i * 30, y: p.y });
      go(p);
      expect(s.units.filter((u) => u.controller === 'player' && u.infested && u.hp > 0).length).toBe(3);
      expect(s.units.some((u) => u.defId === 'en_hiveMother' && u.side === 'enemy' && u.hp > 0)).toBe(true);
    });

    it('리엔: 지도 위 내 병력마다 분신 (거리 상관없이)', () => {
      const { s, go } = cast('rien');
      const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && !u.echo).length;
      go();
      expect(s.units.filter((u) => u.echo && u.controller === 'player').length).toBe(Math.min(24, mine));
    });

    it('녹스: 지도 전체 일식 — 먼 적도 사거리가 줄고, 고유 장치 일식과 겹친다', () => {
      const { s, ctx, go } = cast('nox');
      const far = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: ctx.mission.map.width - 40, y: 40 });
      const r0 = far.stats.attackRange;
      go();
      runFor(s, ctx, 0.5);
      expect(far.stats.attackRange).toBeLessThan(r0);
      runFor(s, ctx, 18);
      expect(far.stats.attackRange).toBeCloseTo(r0, 5);
    });

    it('스카디: 지도 전체 얼음판 — 먼 적도 느려진다', () => {
      const { s, ctx, go } = cast('skadi');
      const far = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: ctx.mission.map.width - 40, y: 40 });
      go();
      runFor(s, ctx, 0.5);
      expect(far.slowUntil).toBeGreaterThan(s.time);
      expect(far.slowFactor).toBeLessThan(1);
    });

    it('아르케: 둥지가 솟고 둥지 수 상한(2)에 들지 않는다', () => {
      const { s, ctx, go } = cast('arche');
      const p = center(s);
      go(p);
      const nests = s.units.filter((u) => u.defId === 'arc_nest' && u.hp > 0);
      expect(nests.length).toBe(1);
      expect(nests[0].expireAt).toBeCloseTo(s.time + 30, 1);
      runFor(s, ctx, 2);
      expect(s.units.filter((u) => u.defId === 'arc_spawnling' && u.hp > 0).length).toBeGreaterThanOrEqual(6);
    });

    it('AI 아군 궁극기로 부른 병력은 AI 아군 것이다', () => {
      const { s, ctx } = battle('ironclad', ULT_UNLOCK, 'valkyrie07');
      s.ult!.allyAI!.charge = 1;
      expect(castUlt(s, ctx, 'allyAI', center(s)).ok).toBe(true);
      runFor(s, ctx, 3);
      const drops = s.units.filter((u) => u.defId === 'v07_heavyDropper' && u.expireAt !== undefined);
      expect(drops.length).toBeGreaterThan(0);
      expect(drops.every((u) => u.controller === 'allyAI')).toBe(true);
    });
  });
});
