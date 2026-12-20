/* 5.27 묶음 E 궁극기 입체 연출 (베일·우르샤·마그나): 엔진 상태만 읽고 바꾸지 않으며, 할 일이 끝나면 숨는다 */
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createBattle, step } from '../src/engine/simulation';
import { castUlt } from '../src/engine/ultimate';
import { spawnUnit } from '../src/engine/spawn';
import { missions } from '../src/data/registry';
import { LIST_E } from '../src/render3d/ultfx/listE';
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

const snapOf = (s: ReturnType<typeof battle>['state']) => JSON.stringify({
  t: s.time, n: s.units.length, e: s.effects.length, r: s.ultRuns?.length ?? 0,
  hp: s.units.reduce((a, u) => a + u.hp, 0), p: s.units.reduce((a, u) => a + u.pos.x * 3 + u.pos.y, 0),
});

describe('묶음 E 궁극기 연출 (5.27)', () => {
  it('세 사령관 궁극기를 그리는 동안 엔진 상태를 바꾸지 않고, 끝나면 숨는다', () => {
    expect(LIST_E.length).toBe(3);
    ['veil', 'ursha', 'magna'].forEach((cmd, idx) => {
      const { state: s, ctx } = battle(cmd);
      const base = mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
      const at = { x: base.x + 300, y: base.y };
      for (let i = 0; i < 8; i++) spawnUnit(s, i % 4 ? 'en_infantry' : 'en_crusher', 'enemy', 'enemyAI', { x: at.x - 60 + (i % 4) * 40, y: at.y - 30 + Math.floor(i / 4) * 50 }, { type: 'hold' } as never);
      s.ult ??= {};
      s.ult.player ??= { commanderId: cmd, charge: 1, uses: 0, level: 20 } as never;
      s.ult.player!.charge = 1;
      const fx = LIST_E.map((mk) => mk());
      const c = vctx();
      for (const v of fx) v.update(s, c);       // 아무 일도 없을 때
      expect(fx.every((v) => !v.group.visible)).toBe(true);
      expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
      let shown = false, kick = 0, thrown = false;
      for (let i = 0; i < 20 * 30; i++) {
        step(s, ctx);
        if (i % 3) continue;
        const snap = snapOf(s);
        c.realTime = s.time;
        for (const v of fx) { v.update(s, c); kick += v.kick; v.kick = 0; }
        const mine = fx[idx];
        if (mine.group.visible && mine.group.children.some((o) => o.visible)) shown = true;
        // 베일: 엔진이 적을 튕긴 순간을 읽어 사라진 자리·떨어진 자리에 틈 섬광을 낸다
        if (cmd === 'ursha' && (mine as unknown as { binds: Array<{ on: boolean }> }).binds.some((b) => b.on)) thrown = true;
        if (cmd === 'veil' && (mine as unknown as { flashes: Array<{ on: boolean; big: boolean }> }).flashes.some((f) => f.on && f.big)) thrown = true;
        // 그림은 상태를 바꾸지 않는다
        expect(snapOf(s)).toBe(snap);
      }
      expect(shown).toBe(true);
      // 베일: 튕김 섬광 / 우르샤: 감긴 적의 조임 고리
      if (cmd !== 'magna') expect(thrown).toBe(true);
      expect(kick).toBeGreaterThan(0);
      // 20초 뒤: 모두 끝나 숨는다
      expect(fx.every((v) => !v.group.visible)).toBe(true);
      for (const v of fx) v.dispose();
    });
  });
});
