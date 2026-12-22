/**
 * 5.59 묵직한 한 방의 손맛 (화면에서만).
 * - 멈칫: 친 쪽의 공격 동작 시계만 닿은 순간에 HOLD 초 멈췄다가 이어 간다. 전투 시간은 멈추지 않는다.
 * - 밀림: 맞은 쪽이 맞은 방향으로 짧게 밀렸다가 제자리로 돌아온다. 실제 자리는 그대로다.
 */
export const HITCH_HOLD = 0.07;
export const JOLT_DUR = 0.28;

/** 공격을 시작한 지 e 초일 때 동작 시계가 가리킬 시각. land: 닿는 순간(초), hold: 멈칫하는 시간(초) */
export const hitchClock = (e: number, land: number, hold: number): number => (e <= land || hold <= 0 ? e : Math.max(land, e - hold));

/** 맞은 지 e 초일 때 밀린 정도 (0~1): 0.04초 만에 밀리고 천천히 돌아온다 */
export function joltPush(e: number): number {
  if (e < 0 || e >= JOLT_DUR) return 0;
  if (e < 0.04) return e / 0.04;
  const k = 1 - (e - 0.04) / (JOLT_DUR - 0.04);
  return k * k;
}

/** 화면 흔들림: 세게 맞을수록 크지만 아무리 겹쳐도 이 이상은 흔들리지 않는다 */
export const THUMP_MAX = 0.16;
export const thumpOf = (k: number): number => (k < 0.45 ? 0 : Math.min(THUMP_MAX, (k - 0.35) * 0.25));
