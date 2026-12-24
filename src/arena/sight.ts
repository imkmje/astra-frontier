/** 화면 가로에 담을 전장 폭(지도 px). 너무 좁으면 적이 안 보이고 너무 넓으면 손가락보다 작다. 멈춤 창에서 고른다 */
export const SIGHTS = { near: { name: '가까이', w: 1060 }, mid: { name: '보통', w: 1430 }, far: { name: '멀리', w: 1700 } } as const;
export type Sight = keyof typeof SIGHTS;
export const SIGHT_KEY = 'astra-arena.sight';
export const savedSight = (): Sight => { try { const v = localStorage.getItem(SIGHT_KEY); return v === 'near' || v === 'far' ? v : 'mid'; } catch { return 'mid'; } };
