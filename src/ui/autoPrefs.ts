/**
 * 자동 생산할 병종 · 자동으로 쓸 스킬 목록을 기기에 기억 (다음 전투에도 그대로).
 * 목록이 비어 있으면 자동이 꺼진 것. 카드·스킬 버튼을 길게 눌러 넣고 뺀다.
 */
const KEY = 'astra-frontier.auto';

export interface AutoPrefs {
  produceSet: string[]; skillSet: string[];
  /** (3.27) 한 번에 켜기: 사령관이 바뀌어도 그 사령관의 모든 병종을 자동 생산 */
  produceAll?: boolean;
  /** (4.26) 고유 장치 자동 사용 */
  mechanic?: boolean;
  /** (4.68) 전투 업그레이드 자동 구매 */
  upgrade?: boolean;
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export function loadAutoPrefs(): AutoPrefs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    // 0.5~0.6 형식: produce 스위치가 꺼져 있었다면 목록도 쓰지 않는다
    const produceSet = v.produce === false ? [] : strings(v.produceSet);
    return { produceSet, skillSet: strings(v.skillSet), produceAll: v.produceAll === true, mechanic: v.mechanic === true, upgrade: v.upgrade === true };
  } catch {
    return { produceSet: [], skillSet: [] };
  }
}

export function saveAutoPrefs(p: AutoPrefs): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 저장 공간 없음: 무시 */ }
}

/** 목록에 있으면 빼고 없으면 넣는다 */
export const toggleIn = (list: string[], id: string): string[] =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
