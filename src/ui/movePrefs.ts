/**
 * 5.11 땅 누르기 기본 동작: 이동(기본) / 공격 이동. 기기마다 기억한다.
 * 지휘 패드의 세로 버튼은 기본의 반대(공격 이동 ↔ 이동)를 "다음 한 번만" 켠다.
 */
const KEY = 'astra-frontier.tapAttack';

let cached: boolean | null = null;

export function loadTapAttack(): boolean {
  if (cached !== null) return cached;
  try { cached = localStorage.getItem(KEY) === '1'; } catch { cached = false; }
  return cached;
}

export function saveTapAttack(on: boolean): void {
  cached = on;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 저장 공간 없음: 무시 */ }
}

/** 땅을 눌렀을 때 공격 이동인가: 기본값을 패드 버튼(켜졌으면 한 번 뒤집기)이 뒤집는다 */
export const tapIsAttack = (attackDefault: boolean, toggled: boolean): boolean => attackDefault !== toggled;
