/**
 * 작은 화면의 선명도. 휴대폰은 화면이 작아 칠할 점이 아이패드의 3분의 1도 안 되는데, 같은 비율로 낮추면 점이 눈에 보일 만큼 굵어진다.
 * 작은 만큼 더 촘촘히 그리고, 조금 느려졌다고 낮춘 선명도가 그대로 굳지 않게 되돌리는 문턱을 낮춘다.
 */
import { PACE, type Pace } from '../render3d/pacer';

/** full: 이만큼 넓은 화면(가로×세로)까지는 더 촘촘히 그린다 · most: 그 끝 */
export const SHARP = { full: 900_000, most: 1.35 };
/** 이 화면에서 점을 몇 배 촘촘히 그리나 (아이패드와 탭은 1) */
export const grainOf = (w: number, h: number): number => Math.max(1, Math.min(SHARP.most, Math.sqrt(SHARP.full / Math.max(1, w * h))));
/** 1초 60번 화면은 실제로 55번 안팎을 오간다. 57 을 넘어야 되돌리면 한 번 낮춘 선명도가 돌아오지 않는다 */
export const tuneOf = (w: number, h: number): Pace => ({ ...PACE, want: 50, easy: 54, floor: grainOf(w, h) > 1 ? 0.65 : PACE.floor });
