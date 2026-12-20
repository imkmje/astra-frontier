/* 5.26 묶음 D 궁극기 입체 연출 (헬리아·보레아·벨로): 엔진 상태만 읽고 바꾸지 않으며, 할 일이 끝나면 숨는다 */
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createBattle, step } from '../src/engine/simulation';
import { castUlt } from '../src/engine/ultimate';
import { spawnUnit } from '../src/engine/spawn';
import { missions } from '../src/data/registry';
import { LIST_D } from '../src/render3d/ultfx/listD';
import type { VfxCtx } from '../src/render3d/ultfx/types';

const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
const battle = (cmd: string) => createBattle({
  mission, loadout: { mainCommanderId: cmd, deputyId: undefined } as never,
  theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 20,
});

function vctx(): VfxCtx {
  const camera = new THREE.PerspectiveCamera(30, 1.4, 2, 1600);
  camera.position.set(40, 60, 90); camera.lookAt(40, 0, 50); camera.updateMatrixWorld();
  return { ground: () => 0, camera, realTime: 0, heavy: true, topOf: () => 2 };
}

describe('묶음 D 궁극기 연출 (5.27)', () => {
  it('세 사령관 궁극기를 그리는 동안 엔진 상태를 바꾸지 않고, 끝나면 숨는다', () => {
    expect(LIST_D.length).toBe(3);
    for (const cmd of ['helia', 'borea', 'velo']) {
      const { state: s, ctx } = battle(cmd);
      step(s, ctx);                              // 벨로(영웅)가 나온다
      const base = mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
      const at = { x: base.x + 260, y: base.y };
      for (let i = 0; i < 8; i++) spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + (i % 4) * 30, y: at.y + Math.floor(i / 4) * 30 }, { type: 'hold' } as never);
      s.ult ??= {};
      s.ult.player ??= { commanderId: cmd, charge: 1, uses: 0, level: 20 } as never;
      s.ult.player!.charge = 1;
      const fx = LIST_D.map((mk) => mk());
      const c = vctx();
      for (const v of fx) v.update(s, c);       // 아무 일도 없을 때
      expect(castUlt(s, ctx, 'player', at)).toEqual({ ok: true });
      expect(s.effects.some((e) => e.ult && e.sourceSkillId === `ult_${cmd}` && e.effect.kind === 'zone')).toBe(true);
      let shown = false, kick = 0;
      for (let i = 0; i < 40 * 30; i++) {
        step(s, ctx);
        if (i % 3) continue;
        const snap = JSON.stringify({ t: s.time, n: s.units.length, e: s.effects.length, hp: s.units.reduce((a, u) => a + u.hp, 0) });
        c.realTime = s.time;
        for (const v of fx) { v.update(s, c); kick += v.kick; v.kick = 0; if (v.group.visible && v.group.children.some((o) => o.visible)) shown = true; }
        // 그림은 상태를 바꾸지 않는다
        expect(JSON.stringify({ t: s.time, n: s.units.length, e: s.effects.length, hp: s.units.reduce((a, u) => a + u.hp, 0) })).toBe(snap);
      }
      expect(shown).toBe(true);
      expect(kick).toBeGreaterThan(0);
      // 끝나면 숨는다
      for (const v of fx) expect(v.group.visible).toBe(false);
      for (const v of fx) v.dispose();
    }
  });
});
