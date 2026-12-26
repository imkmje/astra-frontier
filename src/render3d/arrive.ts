/**
 * 공세로 나온 적의 등장 (5.144.0): 구멍이 있는 자리에서는 땅 밑에서 솟고, 수송선·문·틈에서는 안쪽에서 걸어 나온다.
 * 화면에서만 그렇게 보인다. 엔진 속 위치와 때는 그대로다.
 */
import type { FoeKind } from '../data/foeKind';
import { waveStartTime } from '../engine/simulation';
import type { BattleState, WaveDef } from '../engine/types';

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

/** 마지막 공세가 시작되고 이만큼 지나면, 그 자리는 조용해진 것으로 본다 */
export const QUIET_AFTER = 25;

/**
 * 5.145 적이 나오는 자리의 낌새: warn = 곧 올 공세가 얼마나 다가왔는가(0~1, 예고가 뜬 때부터 차오른다),
 * spent = 이 자리에서 올 공세가 모두 지나갔는가. waves = 이 자리에서 나오는 공세들.
 */
export function breachMood(s: BattleState, waves: WaveDef[]): { warn: number; spent: boolean } {
  let warn = 0, left = false, last = -Infinity;
  for (const w of waves) {
    const began = s.waveStartedAt[w.id];
    if (began !== undefined) { if (began > last) last = began; continue; }
    left = true;
    const at = waveStartTime(s, w);
    if (at !== null && w.warningLead > 0 && s.time >= at - w.warningLead) warn = Math.max(warn, Math.min(1, 1 - (at - s.time) / w.warningLead));
  }
  return { warn, spent: !left && waves.length > 0 && !s.dynamicWaves.length && s.time - last > QUIET_AFTER };
}
