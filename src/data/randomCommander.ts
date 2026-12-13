/**
 * 무작위 사령관 (3.44.0): 정비 화면의 주사위 칸을 누르면 주력 사령관 하나를 뽑는다.
 * - 보상 +40% (4.77.0, 이전 +20%). 무작위 전장(+25%)과 함께면 곱해서 1.75배.
 * - 뽑힌 사령관은 그 판을 치를 때까지 바뀌지 않는다 (마음에 드는 사령관이 나올 때까지 다시 뽑는 것을 막는다).
 * - 뽑은 뒤 직접 다른 사령관으로 바꾸면 보너스는 사라진다.
 * - 아군·부관은 플레이어가 고른다.
 */
export const RANDOM_CMDR_MUL = 1.4;
export const RANDOM_CMDR_KEY = 'astra-frontier.randomCmdr';

/** r 은 0 이상 1 미만의 난수. 지금 주력(avoid)은 다른 후보가 있으면 피한다. */
export function pickRandomCommander(ids: string[], r: number, avoid?: string): string {
  if (!ids.length) return '';
  const list = ids.length > 1 && avoid ? ids.filter((id) => id !== avoid) : ids;
  return list[Math.min(list.length - 1, Math.floor(r * list.length))];
}

/** 이번 판 보상 배수: 뽑힌 사령관이 지금 주력일 때만 */
export const randomCmdrActive = (pick: string, mainId: string): boolean => !!pick && pick === mainId;

export const readRandomCmdr = (): string => { try { return localStorage.getItem(RANDOM_CMDR_KEY) ?? ''; } catch { return ''; } };
export const writeRandomCmdr = (id: string): void => { try { if (id) localStorage.setItem(RANDOM_CMDR_KEY, id); else localStorage.removeItem(RANDOM_CMDR_KEY); } catch { /* 무시 */ } };
