/**
 * 5.76 화면 밖 장식 빼기: 바위·절벽·나무는 지도 전체를 한 묶음으로 그리므로, 묶음이 조금만 보여도 전부 그렸다.
 * 하나하나의 자리를 기억해 두고, 화면(과 그림자가 들어올 만한 둘레)에 드는 것만 추려 앞에서부터 채운다.
 * 시점이 웬만큼 움직였을 때만 다시 추린다.
 */
import { upload } from '../lean';
import { FIELD_LEAN } from './shared';
import * as THREE from 'three';

interface Batch { im: THREE.InstancedMesh; mats: Float32Array; tints: Float32Array | null; balls: Float32Array; /** 화면에 드는 수 · 그림자까지 드는 수 */ near: number; all: number; split: boolean }
/** 화면 밖이어도 그리는 둘레(m): 긴 그림자와, 다시 추리기 전까지 움직이는 거리를 덮는다 */
export const CULL_PAD = 14;
/** 화면에 그리는 것의 둘레(m): 다시 추리기 전까지 시점이 움직이는 거리(2m)보다 넉넉하면 된다 */
export const VIEW_PAD = 3;

export class InstanceCull {
  private batches: Batch[] = [];
  private frustum = new THREE.Frustum();
  private m = new THREE.Matrix4();
  private at = new THREE.Vector3(Infinity, 0, 0);
  private look = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private aspect = 0;
  private far: number[] = [];

  add(im: THREE.InstancedMesh): void {
    const n = im.count; if (!n) return;
    if (!im.geometry.boundingSphere) im.geometry.computeBoundingSphere();
    const s = im.geometry.boundingSphere!, c = new THREE.Vector3(), balls = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      im.getMatrixAt(i, this.m);
      c.copy(s.center).applyMatrix4(this.m);
      balls.set([c.x, c.y, c.z, s.radius * this.m.getMaxScaleOnAxis()], i * 4);
    }
    const b: Batch = { im, balls, mats: Float32Array.from(im.instanceMatrix.array.subarray(0, n * 16)), tints: im.instanceColor ? Float32Array.from(im.instanceColor.array.subarray(0, n * 3)) : null, near: n, all: n, split: FIELD_LEAN.split && im.castShadow };
    if (b.split) { const was = im.onBeforeShadow, end = im.onAfterShadow; im.onBeforeShadow = (...q) => { was.apply(im, q); im.count = b.all; }; im.onAfterShadow = (...q) => { end.apply(im, q); im.count = b.near; }; }
    this.batches.push(b);
  }

  /** 5.187 땅이 꺼진 자리(반지름 r) 안의 작은 것들을 치운다. 다시 메워져도 돌아오지 않는다 */
  swallow(x: number, z: number, r: number): void {
    for (const { balls: B } of this.batches) for (let k = 0; k < B.length; k += 4) if (B[k + 3] < r * 0.45 && Math.hypot(B[k] - x, B[k + 2] - z) < r * 0.94) B[k + 1] = -1e6;
    this.at.x = Infinity;
  }

  /** 시점이 바뀌었으면 다시 추린다. 추렸으면 true */
  update(cam: THREE.PerspectiveCamera): boolean {
    cam.getWorldDirection(this.dir);
    if (cam.position.distanceToSquared(this.at) < 4 && this.dir.dot(this.look) > 0.9998 && cam.aspect === this.aspect) return false;
    this.at.copy(cam.position); this.look.copy(this.dir); this.aspect = cam.aspect;
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem);
    const P = this.frustum.planes;
    for (const b of this.batches) {
      const out = b.im.instanceMatrix.array as Float32Array, tint = b.im.instanceColor?.array as Float32Array | undefined, B = b.balls;
      const put = (i: number): void => { out.set(b.mats.subarray(i * 16, i * 16 + 16), n * 16); if (b.tints && tint) tint.set(b.tints.subarray(i * 3, i * 3 + 3), n * 3); n++; };
      let n = 0; this.far.length = 0;
      for (let i = 0, k = 0; k < B.length; i++, k += 4) {
        let gap = Infinity;
        for (let p = 0; p < 6 && gap >= -CULL_PAD; p++) { const q = P[p].normal; gap = Math.min(gap, q.x * B[k] + q.y * B[k + 1] + q.z * B[k + 2] + P[p].constant + B[k + 3]); }
        if (gap < -CULL_PAD) continue;
        if (b.split && gap < -VIEW_PAD) this.far.push(i); else put(i);
      }
      const near = n; for (const i of this.far) put(i);
      b.near = near; b.all = n; b.im.count = near;
      upload(b.im.instanceMatrix, n);
      if (b.im.instanceColor) upload(b.im.instanceColor, n);
    }
    return true;
  }
}
