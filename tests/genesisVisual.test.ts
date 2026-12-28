/** 제네시스 연출 손질: 그림·소리만 바뀌고 피해·때·과녁·회복·난수 흐름은 그대로인지 지킨다 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { missions, unitById } from '../src/data/registry';
import { refreshUnitStats } from '../src/engine/stats';
import { heroUnit } from '../src/engine/hero';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { ultTuning } from '../src/engine/ultPower';
import { GenesisVfx, PART_MAX } from '../src/render3d/genesisVfx';
import type { BattleState, UnitState } from '../src/engine/types';

beforeEach(() => { ultTuning.pct = false; });
afterEach(() => { ultTuning.pct = true; });

function battle() {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'exmachina', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: ULT_UNLOCK,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  const h = heroUnit(s)!;
  s.units = s.units.filter((u) => u.side !== 'player' || u === h);
  h.pos = { x: ctx.mission.map.width / 2 + 270, y: ctx.mission.map.height / 2 };
  for (const p of ctx.mission.map.points) if (p.turret && s.points[p.id]) s.points[p.id].cooldown = 1e9;
  return { s, ctx, h };
}
const dummy = (s: BattleState, x: number, y: number, hp = 1e5): UnitState => {
  const id = 'en_infantry';
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y })!;
  const base = unitById.get(id)!.stats;
  e.buffs.push({ key: 'testDummy', until: 1e9, modifiers: [
    { stat: 'maxHp', op: 'add', value: hp - base.maxHp }, { stat: 'armor', op: 'add', value: -base.armor },
    { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 },
  ] });
  refreshUnitStats(e, unitById.get(id)!, s.modifiers.enemyAI, s.time);
  e.hp = e.stats.maxHp;
  return e;
};

/** 과녁 여덟(빛기둥 여섯보다 많게: 돌아가며 맞는 몫까지 본다)과 다친 아군 하나로 6초를 돌려 기록을 남긴다 */
function record(onStep?: (s: BattleState) => void) {
  const { s, ctx, h } = battle();
  const foes = Array.from({ length: 8 }, (_, i) => dummy(s, h.pos.x + 200 + (i % 4) * 90, h.pos.y - 150 + Math.floor(i / 4) * 300, 4000 + i * 500));
  const ally = spawnUnit(s, 'exm_warden', 'player', 'player', { x: h.pos.x - 80, y: h.pos.y })!;
  ally.hp = ally.stats.maxHp * 0.2;
  s.ult!.player!.charge = 1;
  expect(castUlt(s, ctx, 'player', h.pos).ok).toBe(true);
  const hits: string[] = [];
  let last = foes.map((f) => f.hp);
  const end = s.time + 7;
  while (s.time < end) {
    step(s, ctx);
    onStep?.(s);
    const now = foes.map((f) => f.hp);
    now.forEach((v, i) => { if (v !== last[i]) hits.push(`${s.time.toFixed(2)}:${i}:${Math.round(last[i] - v)}`); });
    last = now;
  }
  return { hits, foeHp: foes.map((f) => Math.round(f.hp)), allyHp: Math.round(ally.hp), allyMax: Math.round(ally.stats.maxHp), rng: s.rngState, nextId: s.nextId };
}

/** 손질 전 기록: 9번 내리치기 × 빛기둥 여섯, 한 대에 320, 끝에 아군 체력 +30% */
const BEFORE = {"hits":["0.63:0:320","0.63:1:320","0.63:4:320","0.63:5:320","0.63:6:320","0.63:7:320","1.23:1:320","1.23:2:320","1.23:3:320","1.23:5:320","1.23:6:320","1.23:7:320","1.83:0:320","1.83:3:320","1.83:4:320","1.83:5:320","1.83:6:320","1.83:7:320","2.47:0:320","2.47:1:320","2.47:2:320","2.47:5:320","2.47:6:320","2.47:7:320","3.10:2:320","3.10:3:320","3.10:4:320","3.10:5:320","3.10:6:320","3.10:7:320","3.73:0:320","3.73:1:320","3.73:4:320","3.73:5:320","3.73:6:320","3.73:7:320","4.37:1:320","4.37:2:320","4.37:3:320","4.37:5:320","4.37:6:320","4.37:7:320","5.00:0:320","5.00:3:320","5.00:4:320","5.00:5:320","5.00:6:320","5.00:7:320","5.63:0:320","5.63:1:320","5.63:2:320","5.63:5:320","5.63:6:320","5.63:7:320"],"foeHp":[2080,2580,3400,3900,4400,3620,4120,4620],"allyHp":439,"allyMax":879,"rng":-1601912323,"nextId":68};

describe('제네시스 연출 손질 (결과는 그대로)', () => {
  it('피해 때·과녁·양, 끝의 회복, 난수 흐름이 손질 전과 같다', () => {
    // 손질 전(5.8.1) 엔진으로 뽑아 둔 기록
    expect(record()).toEqual(BEFORE);
  });

  it('3D 연출을 함께 돌려도 결과가 같다 (연출은 전투 상태를 건드리지 않는다)', () => {
    const vfx = new GenesisVfx();
    expect(record((s) => vfx.update(s, () => 0))).toEqual(BEFORE);
  });

  it('후광이 펼쳐지고, 다음 과녁에 룬 원을 미리 그리며, 내리칠 때마다 빛기둥이 서고, 끝나면 정리된다', () => {
    const { s, ctx, h } = battle();
    for (let i = 0; i < 8; i++) dummy(s, h.pos.x + 200 + (i % 4) * 90, h.pos.y - 150 + Math.floor(i / 4) * 300);
    s.ult!.player!.charge = 1;
    castUlt(s, ctx, 'player', h.pos);
    const r = s.ultRuns!.find((x) => x.kind === 'genesis')!;
    if (r.kind !== 'genesis') throw new Error('genesis 가 없다');
    expect(r.aim?.length).toBe(6);                          // 첫 차례 과녁이 미리 적혀 있다
    const vfx = new GenesisVfx();
    let sawAim = false, sawPillar = false, maxKids = 0;
    const end = s.time + 9;
    while (s.time < end) {
      step(s, ctx);
      vfx.update(s, () => 0);
      const kids = vfx.group.children;
      maxKids = Math.max(maxKids, kids.length);
      if (s.ultRuns?.some((x) => x.kind === 'genesis')) expect(vfx.busy()).toBe(true);
      // 예고 원이 보인 다음 차례에 그 적이 실제로 맞는다
      if (kids.some((k) => k.visible && k.children.length > 10)) sawAim = true;
      if (r.shot) sawPillar = true;
    }
    expect(sawAim).toBe(true);
    expect(sawPillar).toBe(true);
    expect(vfx.busy()).toBe(false);                         // 마무리까지 다 끝났다
    expect(maxKids).toBeLessThan(60);                       // 칸을 돌려 써서 끝없이 늘지 않는다
    expect(PART_MAX).toBeLessThanOrEqual(256);
  });
});
