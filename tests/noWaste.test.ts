/** 5.157 헛쓰지 않게: 아무 일도 못 할 때는 에테르·궁극기 게이지가 줄지 않고 까닭을 알려 준다 */
import { describe, expect, it } from 'vitest';
import { castIdle } from '../src/engine/castReady';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { castUlt, canUlt } from '../src/engine/ultimate';
import { useMechanicAt } from '../src/engine/mechanics';
import { missions, skillById } from '../src/data/registry';

function setup(cid: string) {
  const { state: s, ctx } = createBattle({ mission: missions.find((m) => m.id !== 'tutorial' && m.map)!, loadout: { mainCommanderId: cid, deputyId: 'dp_hana', allyId: null } as never, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20, allyLevel: 20 });
  s.auto.produceSet = []; s.auto.skillSet = [];
  for (let i = 0; i < 40; i++) step(s, ctx);
  s.units = s.units.filter((u) => u.side === 'player'); s.resources.ether = 400;
  return { s, ctx, slot: (id: string) => { const k = s.skills.findIndex((x) => x.skillId === id); s.skills[k].cooldownLeft = 0; return k; } };
}
const add = (s: ReturnType<typeof setup>['s'], def: string, x: number, y: number) => { const u = spawnUnit(s, def, 'player', 'player', { x, y }, { type: 'idle' })!; if (!s.units.includes(u)) s.units.push(u); return u; };

describe('헛쓰지 않게', () => {
  it('일제 사격: 고정된 포대가 없거나 닿지 않으면 쓰지 않는다', () => {
    const { s, ctx, slot } = setup('ironclad'), k = slot('icl_siegeVolley');
    const none = castSkill(s, ctx, k, { x: 600, y: 700 }, 0);
    expect(none).toMatchObject({ ok: false, reason: 'idle' });
    const u = add(s, 'icl_siegeWalker', 500, 700); u.siegeState = 'sieged';
    const far = castSkill(s, ctx, k, { x: 500 + u.stats.attackRange * 1.5 + 60, y: 700 }, 0);
    expect(far).toMatchObject({ ok: false, reason: 'idle' });
    expect(s.resources.ether).toBe(400); expect(s.skills[k].cooldownLeft).toBe(0);
    const n = s.projectiles.length;
    expect(castSkill(s, ctx, k, { x: 640, y: 700 }, 0).ok).toBe(true);
    step(s, ctx); expect(s.projectiles.length).toBeGreaterThan(n);
  });
  it('대이동: 굴 입구가 없으면 쓰지 않고, 있으면 병력이 땅속으로 들어간다', () => {
    const { s, ctx, slot } = setup('odra'), k = slot('odr_migrate');
    expect(castIdle(s, skillById.get('odr_migrate')!)).toContain('굴 입구가 없습니다');
    expect(castSkill(s, ctx, k, { x: 700, y: 700 }, 0).ok).toBe(false);
    expect(s.resources.ether).toBe(400);
    s.mechanic.charge = 1;
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
    expect(useMechanicAt(s, ctx, { x: base.x + 150, y: base.y }).ok).toBe(true);
    expect(castIdle(s, skillById.get('odr_migrate')!)).toBeNull();
  });
  it('망자의 행진·망자의 행렬: 일으킬 넋이 없으면 게이지가 그대로 남는다', () => {
    for (const cid of ['charon', 'echo']) {
      const { s, ctx } = setup(cid);
      s.graves = []; s.ultFallen = []; s.ult!.player!.charge = 1;
      const r = castUlt(s, ctx, 'player', { x: 700, y: 700 });
      expect(r, cid).toMatchObject({ ok: false, reason: 'empty' });
      expect(s.ult!.player!.charge, cid).toBe(1);
      if (cid === 'charon') s.graves.push({ defId: 'chr_acolyte', who: 'player', at: s.time - 16, maxHp: 100 });
      if (cid === 'charon') { expect(canUlt(s).ok).toBe(false); s.graves[0].at = s.time - 5; } else s.ultFallen.push({ defId: 'en_infantry', hp: 100 });
      expect(canUlt(s).ok, cid).toBe(true);
    }
  });
});
