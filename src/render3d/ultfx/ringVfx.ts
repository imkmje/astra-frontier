/**
 * 5.100 고리 신호 (그림만). 전투 규칙이 emit(…, 'ring', …) 으로 보내는 충격파·걸림 표시를 그린다.
 * 3.44 에서 2D 전장을 걷어 낼 때 그리는 쪽이 함께 지워져, 396곳에서 보내는 고리가 아무 데도 나오지 않았다.
 *
 *  · 작은 고리(병력 하나에 걸린 것): 여기서 병력 발치에 띄운다
 *  · 큰 고리(구역): 땅의 굴곡을 따라야 해서 바닥층(renderer.ts)이 그린다
 */
import * as THREE from 'three';
import type { BattleState, ParticleState } from '../../engine/types';
import { RING_FLOOR, ringsShown } from '../../engine/renderer';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Sprites, disposeTex } from './kitB';
import { thinRing } from './fKit';

const MAX = 120;
/** 총알이 맞을 때마다 나오는 아주 작은 고리는 뺀다: 불꽃과 섬광이 이미 있고, 많으면 어지럽다 */
export const RING_MIN = 27;

/** 이 고리를 여기서 그리나: 지름(px)과 밝기. 아니면 null */
export function ringShown(q: ParticleState): { d: number; k: number } | null {
  if (q.kind !== 'ring' || q.life <= 0 || q.size < RING_MIN || q.size > RING_FLOOR) return null;
  const a = Math.min(1, q.life / q.maxLife), p = 1 - a;
  // 빠르게 퍼지다 느려지며 옅어진다
  return { d: 2 * q.size * (0.35 + 0.65 * (1 - (1 - p) ** 3)) * 0.8, k: 0.95 * Math.min(1, p * 8) * a };
}

export function makeRingVfx(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const tex = thinRing(0.07), rings = new Sprites(MAX, tex, true, true, 6), c = new THREE.Color();
  group.add(rings.mesh);
  return {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      let n = 0;
      rings.begin(ctx.camera);
      if (ringsShown()) for (let i = state.particles.length - 1; i >= 0 && n < MAX; i--) {
        const q = state.particles[i], r = ringShown(q);
        if (!r) continue;
        n++;
        const x = q.pos.x * S, z = q.pos.y * S;
        c.set(q.color);
        rings.add(x, ctx.ground(x, z) + 0.28, z, r.d * S, c, r.k);
      }
      rings.end();
      group.visible = n > 0;
    },
    dispose(): void { rings.dispose(); disposeTex(tex); },
  };
}
