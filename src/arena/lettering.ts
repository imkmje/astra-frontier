/** 화면 글자 도장: 테두리를 두른 글자는 그릴 때마다 획을 새로 따느라 비싸다. 한 번 그린 것을 작은 그림으로 두고 찍는다 */
const FONT = "'Pretendard Variable', Pretendard, sans-serif";
/** 글자의 모양: 굵기 · 크기 · 채움 · 테두리들 (바깥 것부터 빛깔·두께·짙기) */
export interface Lettering { weight: number; px: number; fill: string; rings: ReadonlyArray<readonly [color: string, width: number, alpha?: number]> }
interface Stamp { cv: HTMLCanvasElement; w: number; h: number; /** 글자만의 너비 */ wide: number }
/** 이만큼만 쥐고, 넘치면 오래 안 쓴 것부터 버린다 */
export const STAMPS = 160;

const loaded = (font: string, text: string): boolean => typeof document === 'undefined' || !document.fonts || document.fonts.check(font, text);

export class Letterer {
  private kept = new Map<string, Stamp>(); private dpr = 0; private meter: CanvasRenderingContext2D | null = null;
  constructor(private make: () => HTMLCanvasElement = () => document.createElement('canvas')) {}
  get size(): number { return this.kept.size; }
  private stamp(text: string, L: Lettering, dpr: number): Stamp {
    if (dpr !== this.dpr) { this.kept.clear(); this.dpr = dpr; }
    const key = `${L.weight}|${L.px}|${L.fill}|${L.rings[0]?.[0] ?? ''}|${text}`, had = this.kept.get(key);
    if (had) { this.kept.delete(key); this.kept.set(key, had); return had; }
    const m = (this.meter ??= this.make().getContext('2d')!), font = `${L.weight} ${L.px}px ${FONT}`; m.font = font;
    const wide = m.measureText(text).width, edge = Math.ceil(L.rings.reduce((a, r) => Math.max(a, r[1]), 0) / 2) + 2, w = Math.ceil(wide) + edge * 2, h = Math.ceil(L.px * 1.5) + edge * 2;
    const cv = this.make(); cv.width = Math.max(1, Math.ceil(w * dpr)); cv.height = Math.max(1, Math.ceil(h * dpr));
    const g = cv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const [color, width, alpha = 1] of L.rings) { g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.strokeText(text, w / 2, h / 2); }
    g.globalAlpha = 1; g.fillStyle = L.fill; g.fillText(text, w / 2, h / 2);
    const s = { cv, w, h, wide }; if (!loaded(font, text)) return s; // 글꼴을 아직 받는 중이면 쥐지 않고 다음에 다시 만든다
    this.kept.set(key, s); if (this.kept.size > STAMPS) this.kept.delete(this.kept.keys().next().value!); return s;
  }
  /** 글자의 너비 (테두리 빼고) */
  width(text: string, L: Lettering, dpr: number): number { return this.stamp(text, L, dpr).wide; }
  /** 가운데가 (x, y) 에 오게 찍는다. k: 크기 배율 */
  put(g: CanvasRenderingContext2D, text: string, L: Lettering, dpr: number, x: number, y: number, k = 1): void { const s = this.stamp(text, L, dpr); g.drawImage(s.cv, x - s.w / 2 * k, y - s.h / 2 * k, s.w * k, s.h * k); }
}
