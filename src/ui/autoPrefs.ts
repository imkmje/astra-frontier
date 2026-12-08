/** 자동 생산·자동 스킬 켜짐 여부를 기기에 기억 (다음 전투에도 그대로) */
const KEY = 'astra-frontier.auto';

export interface AutoPrefs { produce: boolean; skills: boolean; produceSet: string[] }

export function loadAutoPrefs(): AutoPrefs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { produce: !!v.produce, skills: !!v.skills, produceSet: Array.isArray(v.produceSet) ? v.produceSet.filter((x: unknown) => typeof x === 'string') : [] };
  } catch {
    return { produce: false, skills: false, produceSet: [] };
  }
}

export function saveAutoPrefs(p: AutoPrefs): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 저장 공간 없음: 무시 */ }
}
