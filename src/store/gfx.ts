/**
 * 그래픽 품질 (0.13.0): 기기에만 저장한다 (기기마다 성능이 다르므로).
 *  높음: 3D 고화질 (느려지면 선명도를 낮춰 초당 52장 안팎을 지킨다)
 *  보통: 3D 기본 화질   ← 기본
 *  절전: 3D 저화질, 바닥 그림자 끔, 화면 해상도 1.5배로 제한 (발열·배터리 우선)
 */
export type GfxQuality = 'high' | 'normal' | 'saver';
const KEY = 'astra-frontier.gfx';

export const GFX_LABEL: Record<GfxQuality, string> = { high: '높음', normal: '보통', saver: '절전' };

export function loadGfx(): GfxQuality {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'high' || v === 'saver' ? v : 'normal';
  } catch { return 'normal'; }
}
export function saveGfx(q: GfxQuality): void {
  try { localStorage.setItem(KEY, q); } catch { /* 무시 */ }
}

/** 3.44 부터 전장은 3D 뿐이다. 이 기기가 WebGL2 를 못 쓰면 전투 화면이 안내를 띄운다 */
let gl2: boolean | null = null;
/** 이 기기에서 3D(WebGL2)를 쓸 수 있나 */
export function canUse3D(): boolean {
  if (gl2 === null) {
    try { gl2 = typeof document !== 'undefined' && !!document.createElement('canvas').getContext('webgl2'); } catch { gl2 = false; }
  }
  return gl2;
}

/** 초당 장면 수 표시 (2.6.0). 기기에만 저장 */
const KEYFPS = 'astra-frontier.fpsMeter';
export function loadFpsMeter(): boolean {
  try { return localStorage.getItem(KEYFPS) === '1'; } catch { return false; }
}
export function saveFpsMeter(on: boolean): void {
  try { localStorage.setItem(KEYFPS, on ? '1' : '0'); } catch { /* 무시 */ }
}

/** 5.23.1 체력이 가득 찬 병력은 골라 놓아도 체력 막대를 숨긴다. 기기에만 저장 */
const KEYHP = 'astra-frontier.hideFullHp';
export function loadHideFullHp(): boolean {
  try { return localStorage.getItem(KEYHP) === '1'; } catch { return false; }
}
export function saveHideFullHp(on: boolean): void {
  try { localStorage.setItem(KEYHP, on ? '1' : '0'); } catch { /* 무시 */ }
}
