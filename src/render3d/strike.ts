/**
 * 5.49 가까이서 싸우는 병력의 공격 자세 도구.
 * 모델은 "평소 자세 · 뒤로 감은 자세 · 끝까지 친 자세"(필요하면 지나가는 자세)만 적고, 여섯 단계 사이는 여기서 섞는다.
 * 공격이 아닐 때는 늘 평소 자세 값을 그대로 돌려준다 → 걷기·서기 모양은 바뀌지 않는다.
 */
import * as THREE from 'three';
import { ATTACK_POSE, IDLE_POSE, swingAt } from './frontierModels';

export interface Strike {
  /** 다리·몸통에 넘길 자세 번호: 공격 중이면 -1(서 있기), 아니면 받은 그대로 */
  ph: number;
  /** 공격 자세가 얼마나 살아 있나 (0 평소 ~ 1 공격) */
  on: number;
  /** 앞으로 내딛는 정도 0~1 */
  lunge: number;
  /** 평소 → (뒤로 감기 → 지나가기 → 끝까지 치기) */
  n(rest: number, back: number, front: number, mid?: number): number;
  v(rest: THREE.Vector3, back: THREE.Vector3, front: THREE.Vector3, mid?: THREE.Vector3): THREE.Vector3;
}

export function strikeOf(ph: number): Strike {
  const hit = ph >= ATTACK_POSE && ph < IDLE_POSE;
  const s = hit ? swingAt(ph - ATTACK_POSE) : { sw: 0, rest: 1, lunge: 0 };
  const p = (s.sw + 1) / 2, on = 1 - s.rest;
  const n = (r: number, b: number, f: number, m = (b + f) / 2) => {
    if (!hit) return r;
    // 가운데 자세를 정확히 지나는 곡선 (팔이 직선이 아니라 둥글게 돈다)
    const x = b * (1 - p) * (1 - 2 * p) + m * 4 * p * (1 - p) + f * p * (2 * p - 1);
    return r + (x - r) * on;
  };
  return { ph: hit ? -1 : ph, on: hit ? on : 0, lunge: s.lunge, n,
    v: (r, b, f, m) => new THREE.Vector3(n(r.x, b.x, f.x, m?.x), n(r.y, b.y, f.y, m?.y), n(r.z, b.z, f.z, m?.z)) };
}
