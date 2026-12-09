/**
 * 그래픽 품질 (0.13.0): 기기에만 저장한다 (기기마다 성능이 다르므로).
 *  높음: GPU 빛 층(기기 해상도) + 넓은 번짐 + 그을음 자국 + 그림자
 *  보통: GPU 빛 층(해상도 1배) + 그을음 + 그림자   ← 기본
 *  절전: GPU 층 없이 예전 방식, 그을음·그림자 끔, 화면 해상도 1.5배로 제한 (발열·배터리 우선)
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

/**
 * 전장 화면 방식. 3.0.0 부터 3D 가 기본, 2D 는 절전 모드. 기기에만 저장.
 * 한 번도 고른 적 없으면 3D (단, 이 기기가 WebGL2 를 못 쓰면 2D)
 */
const KEY3D = 'astra-frontier.view3d';
export function loadView3D(): boolean {
  try {
    const v = localStorage.getItem(KEY3D);
    if (v === '1') return true;
    if (v === '0') return false;
    return canUse3D();
  } catch { return false; }
}
let gl2: boolean | null = null;
/** 이 기기에서 3D(WebGL2)를 쓸 수 있나 */
export function canUse3D(): boolean {
  if (gl2 === null) {
    try { gl2 = typeof document !== 'undefined' && !!document.createElement('canvas').getContext('webgl2'); } catch { gl2 = false; }
  }
  return gl2;
}
export function saveView3D(on: boolean): void {
  try { localStorage.setItem(KEY3D, on ? '1' : '0'); } catch { /* 무시 */ }
}

/** 초당 장면 수 표시 (2.6.0). 기기에만 저장 */
const KEYFPS = 'astra-frontier.fpsMeter';
export function loadFpsMeter(): boolean {
  try { return localStorage.getItem(KEYFPS) === '1'; } catch { return false; }
}
export function saveFpsMeter(on: boolean): void {
  try { localStorage.setItem(KEYFPS, on ? '1' : '0'); } catch { /* 무시 */ }
}
