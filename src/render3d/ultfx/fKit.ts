/**
 * 묶음 F (리엔·에코·카론·크쉬르) 궁극기 연출이 함께 쓰는 작은 도구.
 *  · CastWatch : state.ult[쪽].lastAt 이 바뀌면 '방금 썼다'로 안다 (플레이어·AI 아군 둘 다)
 *  · 바닥 고리·연기 그림 (한 번만 만든다)
 */
import type * as THREE from 'three';
import type { BattleState, MechanicOwner, UnitState } from '../../engine/types';
import { canvasTex } from './kitB';

export const OWNERS: MechanicOwner[] = ['player', 'allyAI'];

export class CastWatch {
  private last: Record<MechanicOwner, number> = { player: -1, allyAI: -1 };
  constructor(readonly commanderId: string) {}
  /** 새로 쓴 쪽마다 fn(쪽, 쓴 때). 장면을 막 열었을 때 옛 기록·1초 넘게 지난 기록은 건너뛴다 */
  poll(s: BattleState, fn: (who: MechanicOwner, at: number) => void): void {
    for (const who of OWNERS) {
      const u = s.ult?.[who];
      if (!u || u.commanderId !== this.commanderId || u.lastAt === undefined || u.lastAt === this.last[who]) continue;
      const first = this.last[who] < 0 && s.time - u.lastAt > 0.5;
      this.last[who] = u.lastAt;
      if (first || s.time - u.lastAt > 1 || s.time < u.lastAt) continue;
      fn(who, u.lastAt);
    }
  }
}

/** 살아 있는 병력 uid → 병력 (매 프레임 다시 채운다) */
export function aliveMap(s: BattleState, out: Map<number, UnitState>, pick: (u: UnitState) => boolean): Map<number, UnitState> {
  out.clear();
  for (const u of s.units) if (u.hp > 0 && pick(u)) out.set(u.uid, u);
  return out;
}

/** 가는 고리 (바닥에 눕혀 퍼지는 물결·폭발 고리) */
export function thinRing(w = 0.08): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const gr = g.createRadialGradient(c, c, c * (1 - w * 3), c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.25)');
    gr.addColorStop(0.85, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 뭉게 연기 한 덩이 (가장자리 흐릿) */
export function puffTex(seed = 1): THREE.Texture | null {
  return canvasTex(128, (g, c) => {
    for (let i = 0; i < 14; i++) {
      const h1 = Math.sin((i + seed) * 91.7) * 43758.5; const a = (h1 - Math.floor(h1)) * Math.PI * 2;
      const h2 = Math.sin((i + seed) * 37.3) * 12345.6; const r = c * 0.35 * (h2 - Math.floor(h2));
      const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r, R = c * 0.5;
      const gr = g.createRadialGradient(x, y, 0, x, y, R);
      gr.addColorStop(0, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
    }
  });
}
