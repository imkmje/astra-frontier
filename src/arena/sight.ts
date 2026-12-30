/** 화면 가로에 담을 전장 폭(지도 px). 너무 좁으면 적이 안 보이고 너무 넓으면 손가락보다 작다. 설정에서 고른다 */
export const SIGHTS = { near: { name: '가까이', w: 1060 }, mid: { name: '보통', w: 1430 }, far: { name: '멀리', w: 1700 } } as const;
export type Sight = keyof typeof SIGHTS;
export const SIGHT_KEY = 'astra-arena.sight';
export const saveSight = (s: Sight): void => { try { localStorage.setItem(SIGHT_KEY, s); } catch { /* 이번만 */ } };
export const savedSight = (): Sight => { try { const v = localStorage.getItem(SIGHT_KEY); return v === 'near' || v === 'far' ? v : 'mid'; } catch { return 'mid'; } };
/** 휴대폰에서는 같은 시야라도 이만큼만 담는다. 화면이 작아 영웅이 태블릿의 절반 크기로 보이기 때문이다. 더 좁히면 사거리 400인 스킬의 끝이 위아래로 잘린다 */
export const PHONE_SIGHT = 0.88;
export const spanOf = (s: Sight, phone: boolean): number => SIGHTS[s].w * (phone ? PHONE_SIGHT : 1);
