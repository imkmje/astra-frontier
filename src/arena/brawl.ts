/**
 * 난전 덜기: 영웅과 병사가 한데 몰려 스킬을 퍼부을 때만 일을 줄인다. 여기 있는 것은 모두 그림에만 닿고 규칙은 건드리지 않는다.
 *  · Crush: 연기와 불길이 화면을 몇 겹이나 덮는지 재어, 많이 겹치면 큰 뭉치부터 몇 장씩 작게 접는다 (둘이 싸울 때는 그대로)
 *  · Keeper: 싸움 전에 만들어 둔 셰이더의 마지막 준비를 조용한 때 하나씩 마치고, 한 번 쓴 셰이더는 판이 끝날 때까지 붙든다
 *  · ease: 감춘 것의 자리 셈을 건너뛴다
 * 화면 선명도를 맞추는 조절기(render3d/pacer.ts)는 걸린 시간을 보고, 여기서는 겹친 넓이만 본다. 서로의 값을 읽지 않으므로 엎치락뒤치락하지 않는다.
 */
import type * as THREE from 'three';

/** free: 이만큼(화면 몇 장 넓이)까지는 그대로 둔다 · least: 아무리 겹쳐도 남기는 몫 · big: 이보다 좁은 것(m²)은 건드리지 않는다 · fall·rise: 접고 펴는 빠르기(1초에) */
export const CRUSH = { free: 1.1, least: 0.45, big: 5, fall: 2.4, rise: 0.8 };
const C01 = (x: number): number => Math.min(1, Math.max(0, x));

/** 남길 몫. cover: 겹친 넓이가 화면의 몇 배인가 */
export const keepOf = (cover: number): number => (cover > CRUSH.free ? Math.max(CRUSH.least, CRUSH.free / cover) : 1);
/** 차례 번호가 n 인 조각의 크기 배율. keep 이 천천히 바뀌면 한 장씩 스르르 줄고, 빈자리로 두어 남은 조각의 무늬는 그대로다 */
export function shareOf(n: number, keep: number): number { return keep >= 1 ? 1 : C01((keep - ((n * 0.7548776662) % 1) * 0.88) / 0.12); }

/** 지금 몫(keep)과, 이번 장면에 모으는 넓이(m²). 한 화면에 전장은 하나뿐이라 함께 쓴다 */
export const crush = { keep: 1, area: 0, /** 끄면 언제나 그대로 그린다 (견주어 볼 때) */ on: true, /** 느린 기기에서 남기는 몫의 상한 (thrift.ts) */ most: 1 };
export function crushReset(): void { crush.keep = crush.most = 1; crush.area = 0; }
/** 장면마다 한 번. view: 화면에 담긴 땅의 넓이(m²), more: 다른 곳에서 잰 넓이 */
export function crushStep(view: number, dt: number, more = 0): number {
  const to = crush.on && view > 0 ? Math.min(crush.most, keepOf((crush.area + more) / view)) : 1, d = to - crush.keep, t = Math.min(0.1, Math.max(0, dt)); crush.area = 0;
  crush.keep += Math.max(-CRUSH.fall * t, Math.min(CRUSH.rise * t, d)); return crush.keep;
}

/** 셰이더 하나 (three 의 WebGLProgram 가운데 쓰는 것만) */
interface Program { usedTimes: number; isReady(): boolean; getUniforms(): unknown }
/**
 * 셰이더 지킴이. three 는 셰이더를 처음 그리는 순간에 값의 자리를 하나하나 물어보느라 멈칫하고, 그 셰이더를 쓰던 그림이 다 사라지면 셰이더까지 버려 다음에 다시 만든다.
 */
export class Keeper {
  private met = new WeakSet<Program>(); private wait: Program[] = []; private n = 0;
  /** 이번 판에서 싸우는 도중에 새로 만든 셰이더의 수 (첫 장면에 있던 것은 빼고) */ late = 0;
  /** 장면마다 한 번. 새로 생긴 것을 붙들고, 다 만들어진 것 하나를 마무리한다 */
  step(all: Program[] | null | undefined): void {
    if (!all) return;
    if (all.length !== this.n) { const first = this.n === 0; for (const p of all) if (!this.met.has(p)) { this.met.add(p); p.usedTimes++; this.wait.push(p); if (!first) this.late++; } this.n = all.length; }
    const i = this.wait.findIndex((p) => p.isReady()); if (i >= 0) this.wait.splice(i, 1)[0].getUniforms();
  }
  get left(): number { return this.wait.length; }
}

/** 바로 밑에 감춰 둔 묶음은 자리 셈을 하지 않는다. 다시 보일 때는 밑까지 모두 새로 셈한다 */
export function ease(o: THREE.Object3D): void {
  o.updateMatrixWorld = function (this: THREE.Object3D, force?: boolean): void {
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) { if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); else this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; force = true; }
    for (const c of this.children) if (c.visible) c.updateMatrixWorld(force); else c.matrixWorldNeedsUpdate = true;
  };
}

/** 화면 밖인가: 카메라가 보는 틀에서 r(m) 넘게 벗어난 둥근 자리 */
export function offscreen(f: THREE.Frustum, x: number, y: number, z: number, r: number): boolean {
  for (const p of f.planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -r) return true;
  return false;
}
