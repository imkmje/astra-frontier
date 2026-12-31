/**
 * 느린 기기의 단계적 절약. 화면 선명도 조절기(render3d/pacer.ts)가 바닥까지 낮췄거나 선명도 탓이 아니라고 보는데도 오래 느리면,
 * 눈에 덜 띄는 것부터 한 단계씩 줄이고 여유가 돌아오면 한 단계씩 되돌린다. 등의 수와 재질은 건드리지 않으므로 바뀌는 순간에 끊기지 않는다.
 * 줄여도 나아지지 않으면(기기의 절전 제한 등) 모두 되돌리고 한동안 쉰다.
 */
import type { Battle3D } from '../render3d/battle3d';
import { crush } from './brawl';
import { CARE } from './hero/cloth';

/** low: 이보다 느리면 줄인다 · easy: 이보다 빠르면 되돌린다 · wait: 줄이기 전에 참는 초 · calm: 되돌리기 전에 지켜보는 초 · longest: 되돌렸다 다시 느려질 때마다 두 배로 늘어나는 calm 의 끝 · gain: 이만큼은 나아져야 줄인 보람이 있다 · rest: 보람이 없을 때 쉬는 초 */
export const THRIFT = { low: 42, easy: 50, wait: 4, calm: 10, longest: 80, gain: 1.05, rest: 150 };
/** 단계마다: 그림자와 바닥 표시를 묵히는 장면 수 · 연기와 불티의 몫 · 이름표 그림의 선명도 상한 · 천을 맞추는 셈 · 바닥까지 낮춘 선명도를 더 낮추는 몫 */
export const STEPS = [{ spare: 0, puff: 1, dpr: 2, cloth: 5, blur: 1 }, { spare: 1, puff: 0.8, dpr: 1.5, cloth: 5, blur: 1 }, { spare: 1, puff: 0.62, dpr: 1.5, cloth: 3, blur: 0.9 }, { spare: 2, puff: 0.45, dpr: 1.25, cloth: 3, blur: 0.8 }] as const;
const TOP = STEPS.length - 1;

export class Thrift {
  level = 0; /** 이 판에서 가장 높았던 단계 */ most = 0; /** 끝까지 줄여도 보람이 없었다 */ futile = false;
  private slow = 0; private fast = 0; private rest = 0; private calm = THRIFT.calm; private from = 0; private back = 1e9; /** 줄인 보람이 있었다: 싸움이 더 거세져 다시 느려져도 되돌리지 않는다 */ private worth = false;
  /** 장면마다 한 번. stuck: 선명도로는 더 할 것이 없다. 단계가 바뀌면 true */
  step(dt: number, fps: number, stuck: boolean): boolean {
    const t = Math.min(0.25, Math.max(0, dt)); this.rest = Math.max(0, this.rest - t); this.back += t;
    if (fps < THRIFT.low) { this.fast = 0; this.slow = stuck ? this.slow + t : 0; } else { this.slow = 0; this.fast = fps > THRIFT.easy ? this.fast + t : 0; }
    if (this.slow > THRIFT.wait && this.rest <= 0) {
      this.slow = 0;
      if (this.level === TOP) { if (this.worth ||= fps >= this.from * THRIFT.gain) return false; this.level = 0; this.rest = THRIFT.rest; this.futile = true; return true; }
      if (this.level === 0) { this.from = fps; this.worth = false; } if (this.back < 30) this.calm = Math.min(THRIFT.longest, this.calm * 2); this.most = Math.max(this.most, ++this.level); return true;
    }
    if (this.level && this.fast > this.calm) { this.fast = 0; this.back = 0; this.level--; return true; }
    return false;
  }
}
/** 단계에 맞춰 그림의 손잡이를 돌린다. 이름표 그림의 선명도는 view 가 STEPS 에서 읽는다 */
export function applyThrift(level: number, b3: Battle3D | null): void { const s = STEPS[level]; if (b3) { b3.spare = s.spare; b3.squeeze = s.blur; } crush.most = s.puff; CARE.turns = s.cloth; }
