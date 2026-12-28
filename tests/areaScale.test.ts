/* 3.45: 레벨·숙련에 따른 범위 성장 */
import { describe, it, expect } from 'vitest';
import { createBattle, castSkill, step } from '../src/engine/simulation';
import { heroUnit } from '../src/engine/hero';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf } from '../src/engine/mechanics';
import { areaMul, scaleEffect, scaleSpecialArea, scaleTargeting } from '../src/engine/areaScale';
import { missions, commanders, enemyUnits, skillById } from '../src/data/registry';

const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
const battle = (level: number, mastery?: { troops: number; command: number; signature: number }) => createBattle({
  mission, loadout: { mainCommanderId: 'helia', deputyId: undefined } as never,
  theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, mastery: mastery ? { main: mastery } : undefined,
});

describe('범위 성장 (3.45)', () => {
  it('레벨마다 2.5%, 숙련 1점마다 1%', () => {
    expect(areaMul(1)).toBe(1);
    expect(areaMul(10)).toBeCloseTo(1.225);
    expect(areaMul(10, { troops: 10, command: 10, signature: 10 })).toBeCloseTo(1.525);
    expect(areaMul(20)).toBeCloseTo(1.325); // 4.25: 11~20레벨은 1%씩
    expect(areaMul(99)).toBeCloseTo(1.325); // 레벨은 20까지만
  });
  it('반경만 키우고 피해는 그대로', () => {
    const e = scaleEffect({ kind: 'damageArea', radius: 100, damage: 50 }, 1.5);
    expect(e).toEqual({ kind: 'damageArea', radius: 150, damage: 50 });
  });
  it('전투에서 스킬 효과와 고유 장치 반경이 넓어진다', () => {
    const lo = battle(1).state, hi = battle(10, { troops: 0, command: 0, signature: 10 }).state;
    expect(hi.areaMul?.player).toBeCloseTo(1.325);
    const r = (m: ReturnType<typeof mechanicOf>) => (m && 'radius' in m ? m.radius : 0);
    expect(r(mechanicOf(hi))).toBeGreaterThan(r(mechanicOf(lo)) * 1.3);
    // 범위 스킬 하나를 써 본다
    const { state: s, ctx } = battle(10);
    s.resources.ether = 9999;
    const i = s.skills.findIndex((sl) => (skillById.get(sl.skillId)?.effects ?? []).some((e) => e.kind === 'damageArea'));
    expect(i).toBeGreaterThanOrEqual(0);
    s.skills[i].cooldownLeft = 0;
    const base = mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
    const res = castSkill(s, ctx, i, { x: base.x + 200, y: base.y }, 0);
    expect(res.ok).toBe(true);
    const def = skillById.get(s.skills[i].skillId)!.effects.find((e) => e.kind === 'damageArea') as { radius: number };
    const fx = s.effects.find((f) => f.effect.kind === 'damageArea')!;
    expect((fx.effect as { radius: number }).radius).toBeCloseTo(def.radius * 1.225);
    expect(commanders.find((c) => c.id === 'helia')).toBeTruthy();
  });
});

describe('조준 원과 실제 범위 (5.160)', () => {
  // 땅을 고르는 원이 아니라 고를 상대·놓을 자리를 찾는 거리라 자라지 않는 것
  const PICK = new Set(['ruTransplant', 'snowSplit', 'rescue', 'banish']);
  it('조준 원이 넓어지는 스킬은 그 안의 모든 효과가 같이 넓어진다', () => {
    for (const c of commanders) for (const k of [...c.skills, c.deputy.skill]) for (const e of k.effects) {
      const r = (e as { radius?: number }).radius;
      if (PICK.has(e.kind) || typeof r !== 'number' || (e as { global?: boolean }).global) continue;
      expect((scaleEffect(e, 1.5) as { radius: number }).radius, `${c.name} ${k.name} ${e.kind}`).toBeCloseTo(r * 1.5);
    }
  });
  it('조준 원이 넓어지면 실제로 넓어지는 효과가 있어야 한다', () => {
    const own = new Set(['ruFertilize', 'starMove']); // 규칙 쪽에서 스스로 넓힌 거리·이미 넓어진 별자리를 쓴다
    const selfUlt = new Set(['maelstrom', 'heartbeat']);
    for (const c of commanders) for (const k of [...c.skills, c.deputy.skill, ...(c.ultimate ? [c.ultimate] : [])]) {
      if (k.targeting.type !== 'point' || k.targeting.fixed) continue;
      const sp = 'special' in k ? k.special : undefined;
      const grows = k.effects.some((e) => own.has(e.kind) || JSON.stringify(scaleEffect(e, 1.5)) !== JSON.stringify(e))
        || (!!sp && (selfUlt.has(sp.kind) || JSON.stringify(scaleSpecialArea(sp, 1.5)) !== JSON.stringify(sp)));
      expect(grows, `${c.name} ${k.name}`).toBe(true);
    }
  });
  it('부채꼴 스킬의 조준 표시는 맞는 부채꼴과 같다', () => {
    let n = 0;
    for (const c of commanders) for (const k of [...c.skills, c.deputy.skill]) for (const e of k.effects) {
      if (e.kind !== 'cone') continue;
      n++;
      const t = scaleTargeting(k.targeting, 1.4), g = scaleEffect(e, 1.4);
      expect([t.type === 'line' && t.length, t.type === 'line' && t.arc], k.name).toEqual(g.kind === 'cone' && [g.range, g.arc]);
    }
    expect(n).toBeGreaterThan(1);
  });
  it('땅을 고르는 궁극기 규칙은 조준 원만큼 넓어진다', () => {
    const self = new Set(['firestorm', 'maelstrom', 'heartbeat', 'twelveCross']); // ultRun.ts·dash.ts 가 시작할 때 키운다
    for (const c of commanders) {
      const u = c.ultimate, sp = u?.special as { kind: string; radius?: number; reach?: number; global?: boolean } | undefined;
      if (!u || !sp || u.targeting.type !== 'point' || sp.global || self.has(sp.kind)) continue;
      const size = sp.reach ?? sp.radius;
      if (size === undefined || size !== u.targeting.previewRadius) continue; // 원의 크기가 규칙의 크기인 것만
      const g = scaleSpecialArea(u.special!, 1.5) as { radius?: number; reach?: number };
      expect(g.reach ?? g.radius, `${c.name} ${u.name}`).toBeCloseTo(size * 1.5);
    }
  });
  it('케일 「서리 휩쓸기」: 넓어진 원 바깥쪽 적도 언다', () => {
    const { state: s, ctx } = createBattle({ mission, loadout: { mainCommanderId: 'halvar', deputyId: undefined } as never, theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 20 });
    s.resources.ether = 9999;
    const def = commanders.find((c) => c.id === s.loadout.mainCommanderId)!.skills.find((k) => k.effects.some((e) => e.kind === 'freeze'))!;
    const i = s.skills.findIndex((sl) => sl.skillId === def.id), r = (def.effects.find((e) => e.kind === 'freeze') as { radius: number }).radius;
    s.skills[i].cooldownLeft = 0;
    for (let k = 0; k < 90 && !heroUnit(s); k++) step(s, ctx, 1 / 30);
    const h = heroUnit(s)!;
    const at = { x: h.pos.x + 60, y: h.pos.y };
    const foe = spawnUnit(s, enemyUnits.find((u) => u.stats.maxHp > 900 && !u.tags.includes('boss') && !u.tags.includes('structure'))!.id, 'enemy', 'enemyAI', { x: at.x, y: at.y + r * 1.2 })!;
    expect(castSkill(s, ctx, i, at, 0).ok).toBe(true);
    for (let k = 0; k < 12; k++) step(s, ctx, 1 / 30);
    expect(foe.slowFactor).toBe(0);
  });
});
