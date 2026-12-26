/**
 * 공세로 나온 적의 등장 (5.144.0): 구멍이 있는 자리에서는 땅 밑에서 솟고, 수송선·문·틈에서는 안쪽에서 걸어 나온다.
 * 화면에서만 그렇게 보인다. 엔진 속 위치와 때는 그대로다.
 */
import type { FoeKind } from '../data/foeKind';

/** x, z = 안쪽(뒤)으로 물러난 거리(3D 단위) */
export interface Arrival { rise: boolean; x: number; z: number }
export const ARRIVE_SEC = 0.9;
const HOLES: FoeKind[] = ['hive', 'hunger', 'deep', 'coldsun'];

/** face = 자리가 바라보는 방향(root.rotation.y), size = 자리의 반지름(3D 단위) */
export function arrivalOf(foe: FoeKind, face: number, size: number): Arrival {
  return HOLES.includes(foe) ? { rise: true, x: 0, z: 0 } : { rise: false, x: -Math.cos(face) * size * 0.6, z: Math.sin(face) * size * 0.6 };
}

export function arriveState(born: number, now: number, a: Arrival | undefined, air: boolean): { size: number; sink: number; x: number; z: number } | null {
  if (!a || now < born || now - born >= ARRIVE_SEC) return null;
  const k = (now - born) / ARRIVE_SEC, left = (1 - k) * (1 - k);
  if (a.rise && !air) return { size: 1, sink: left, x: 0, z: 0 };
  return { size: 0.35 + 0.65 * (1 - left), sink: 0, x: a.x * left, z: a.z * left };
}
