/** 4.85: 궤도 연구 「지휘 궤도」 10개 — 영웅·궁극기·고유 장치·보상 */
import { describe, expect, it } from 'vitest';
import { commanders, missions, researchNodes, unitById } from '../src/data/registry';
import { heroState, heroUnit } from '../src/engine/hero';
import { createBattle, step } from '../src/engine/simulation';
import { mechanicOf } from '../src/engine/mechanics';
import { researchRewardMul } from '../src/engine/perks';
import { ULT_START } from '../src/engine/ultimate';

const MAXED = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, researchNodes.find((n) => n.id === id)!.maxRank]));

function battle(cmd: string, research: Record<string, number> = {}) {
  const mission = missions.find((m) => m.id === 'cradleWake')!;
  const { state: s, ctx } = createBattle({
    mission: { ...mission, waves: [] }, loadout: { mainCommanderId: cmd, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 20, seed: 3, research,
  });
  step(s, ctx);
  return { s, ctx };
}

describe('지휘 궤도 연구 (4.85)', () => {
  it('11개가(5.2 보스 관통 탄두 포함) 있고, 갈래가 command 이며, 선행 연구가 모두 실제로 있다', () => {
    const cmd = researchNodes.filter((n) => n.branch === 'command');
    expect(cmd).toHaveLength(11);
    for (const n of cmd) {
      expect(n.costPerRank).toHaveLength(n.maxRank);
      for (const r of n.requires ?? []) expect(researchNodes.some((x) => x.id === r.nodeId)).toBe(true);
    }
  });

  it('영웅 유닛에는 hero 꼬리표가 붙고, 일반 병력에는 없다', () => {
    for (const c of commanders) {
      if (c.hero) expect(unitById.get(c.hero.unit.id)?.tags).toContain('hero');
      for (const u of c.units) expect(u.tags).not.toContain('hero');
    }
  });

  it('영웅 강화 골격·무장 개량: 영웅만 체력·공격력이 오른다', () => {
    const a = battle('zarkan');
    const b = battle('zarkan', MAXED(['rs3_heroFrame', 'rs3_heroEdge']));
    const ha = heroUnit(a.s)!, hb = heroUnit(b.s)!;
    expect(hb.stats.maxHp / ha.stats.maxHp).toBeCloseTo(1.06 ** 3, 2);
    expect(hb.stats.attackDamage / ha.stats.attackDamage).toBeCloseTo(1.06 ** 3, 2);
    const ua = a.s.units.find((u) => u.controller === 'player' && u.uid !== ha.uid && !unitById.get(u.defId)?.tags.includes('structure'));
    const ub = b.s.units.find((u) => u.controller === 'player' && u.defId === ua?.defId);
    if (ua && ub) expect(ub.stats.maxHp).toBe(ua.stats.maxHp);
  });

  it('긴급 재투입: 쓰러진 영웅이 더 빨리 돌아온다', () => {
    const wait = (research: Record<string, number>) => {
      const { s, ctx } = battle('zarkan', research);
      heroUnit(s)!.hp = 0;
      step(s, ctx); step(s, ctx);
      return heroState(s)!.respawnAt! - s.time;
    };
    const base = wait({}), fast = wait(MAXED(['rs3_heroFrame', 'rs3_redeploy']));
    expect(fast / base).toBeCloseTo(0.92 ** 3, 1);
  });

  it('궁극기 축전기·예비 충전: 시작 게이지가 더 차 있고, 더 빨리 찬다', () => {
    const a = battle('zarkan');
    const b = battle('zarkan', MAXED(['rs3_ultCapacitor', 'rs3_ultReserve']));
    expect(b.s.ult!.player!.charge - a.s.ult!.player!.charge).toBeCloseTo(0.2, 1);
    expect(a.s.ult!.player!.charge).toBeLessThan(ULT_START + 0.05);
    const ca = a.s.ult!.player!.charge, cb = b.s.ult!.player!.charge;
    for (let i = 0; i < 300; i++) { step(a.s, a.ctx); step(b.s, b.ctx); }
    const ga = a.s.ult!.player!.charge - ca, gb = b.s.ult!.player!.charge - cb;
    expect(gb / ga).toBeCloseTo(1.06 ** 3, 1);
  });

  it('장치 예열·장치 증폭: 고유 장치가 더 빨리 차고 범위가 넓다', () => {
    const cmd = 'igna';
    const a = battle(cmd);
    const b = battle(cmd, MAXED(['rs3_mechWarmup', 'rs3_mechAmp']));
    const ma = mechanicOf(a.s, 'player')!, mb = mechanicOf(b.s, 'player')!;
    if (ma.type !== 'furnace' || mb.type !== 'furnace') throw new Error('furnace');
    expect(mb.radius / ma.radius).toBeCloseTo(1.05 ** 2, 2);
    a.s.mechanic.charge = 0; b.s.mechanic.charge = 0;
    for (let i = 0; i < 120; i++) { step(a.s, a.ctx); step(b.s, b.ctx); }
    expect(b.s.mechanic.charge / a.s.mechanic.charge).toBeCloseTo(1.05 ** 3, 1);
  });

  it('데이터 수집·전투 기록: 보상 배율이 랭크만큼 오른다', () => {
    expect(researchRewardMul({})).toEqual({ data: 1, exp: 1 });
    const r = researchRewardMul(MAXED(['rs3_dataMining', 'rs3_fieldReports']));
    expect(r.data).toBeCloseTo(1.05 ** 3, 5);
    expect(r.exp).toBeCloseTo(1.05 ** 3, 5);
  });
});
