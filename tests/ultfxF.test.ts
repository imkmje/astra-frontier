/* 5.27 묶음 F 궁극기 입체 연출 (리엔·에코·카론·크쉬르): 엔진 상태만 읽고 바꾸지 않으며, 할 일이 끝나면 숨는다 */
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createBattle, step } from '../src/engine/simulation';
import { castUlt } from '../src/engine/ultimate';
import { spawnUnit } from '../src/engine/spawn';
import { killUnit } from '../src/engine/combat';
import { heroUnit } from '../src/engine/hero';
import { missions } from '../src/data/registry';
import { LIST_F } from '../src/render3d/ultfx/listF';
import type { VfxCtx } from '../src/render3d/ultfx/types';

const battle = (cmd: string) => {
  const b = createBattle({
    mission: missions[0], loadout: { mainCommanderId: cmd, deputyId: 'dp_hana' } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 20,
  });
  step(b.state, b.ctx);
  b.state.units = b.state.units.filter((u) => u.side !== 'enemy');
  return b;
};

function vctx(): VfxCtx {
  const camera = new THREE.PerspectiveCamera(30, 1.4, 2, 1600);
  camera.position.set(40, 60, 90); camera.lookAt(40, 0, 50); camera.updateMatrixWorld();
  return { ground: () => 0, camera, realTime: 0, heavy: true, topOf: () => 2 };
}

const snapOf = (s: ReturnType<typeof battle>['state']) => JSON.stringify({
  t: s.time, n: s.units.length, e: s.effects.length, p: s.particles.length, hp: s.units.reduce((a, u) => a + u.hp, 0),
  pos: s.units.reduce((a, u) => a + u.pos.x + u.pos.y, 0), runs: s.ultRuns?.length ?? 0, ult: s.ult,
});

describe('묶음 F 궁극기 연출 (5.27)', () => {
  it('네 사령관 궁극기를 그리는 동안 엔진 상태를 바꾸지 않고, 끝나면 숨는다', () => {
    expect(LIST_F.length).toBe(4);
    ['rien', 'echo', 'charon', 'kshir'].forEach((cmd, idx) => {
      const { state: s, ctx } = battle(cmd);
      const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
      const h = heroUnit(s);
      const at = h ? { ...h.pos } : { x: base.x + 260, y: base.y };
      for (let i = 0; i < 4; i++) spawnUnit(s, 'cha_thrall', 'player', 'player', { x: at.x - 40 + i * 20, y: at.y + 30 });
      for (let i = 0; i < 8; i++) {
        const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 60 + (i % 4) * 30, y: at.y + Math.floor(i / 4) * 30 }, { type: 'hold' } as never)!;
        e.stats.moveSpeed = 0;
      }
      if (cmd === 'echo') s.ultFallen = Array.from({ length: 6 }, () => ({ defId: 'en_infantry', hp: 100 }));
      if (cmd === 'charon') for (let i = 0; i < 4; i++) killUnit(s, ctx, spawnUnit(s, 'cha_thrall', 'player', 'player', { x: at.x + 1500, y: at.y + i * 30 })!);
      s.ult!.player!.charge = 1;
      const fx = LIST_F.map((mk) => mk());
      const c = vctx();
      for (const v of fx) v.update(s, c);       // 아무 일도 없을 때
      expect(fx.every((v) => !v.group.visible)).toBe(true);
      expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
      if (cmd === 'kshir') expect(s.units.some((u) => u.blood)).toBe(true);
      let shown = false, kick = 0;
      for (let i = 0; i < 60 * 32; i++) {
        step(s, ctx);
        if (i % 3) continue;
        const snap = snapOf(s);
        c.realTime = s.time;
        fx.forEach((v, k) => { v.update(s, c); kick += v.kick; v.kick = 0; if (k === idx && v.group.visible && v.group.children.some((o) => o.visible)) shown = true; });
        expect(snapOf(s)).toBe(snap);
      }
      expect(shown, cmd).toBe(true);
      expect(kick, cmd).toBeGreaterThan(0);
      for (const v of fx) v.update(s, c);
      expect(fx.map((v) => v.group.visible), cmd).toEqual([false, false, false, false]);
      for (const v of fx) v.dispose();
    });
  });
});
