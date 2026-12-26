/**
 * 자세 튐 막기. 손을 무기에 붙이는 셈은 팔이 거의 펴지거나 무기가 반대쪽을 볼 때 답이 둘이 되어, 한 장면 사이에 팔이 뒤집히곤 한다.
 *  · swivel: 팔꿈치가 굽은 쪽을 기억해 두었다가 천천히 돌린다 (뒤집히는 까닭을 없앤다)
 *  · Steady: 그래도 남는 껑충은, 동작 자료가 움직인 만큼보다 훨씬 빨리 도는 뼈만 몇 장면에 나눠 돌린다
 */
import * as THREE from 'three';
import type { Doll } from './stage';

const _p = new THREE.Vector3(), _x = new THREE.Vector3(), _q = new THREE.Quaternion(), _a = new THREE.Quaternion(), _b = new THREE.Quaternion();
/** 지난번에 팔이 뻗은 쪽과 팔꿈치가 굽은 쪽 (몸 기준) */
export interface Elbow { axis: THREE.Vector3; pole: THREE.Vector3; on: boolean }
export const elbow = (): Elbow => ({ axis: new THREE.Vector3(), pole: new THREE.Vector3(), on: false });
/** 팔꿈치가 굽을 쪽 h(axis 에 수직)를 지난번 쪽에서 돌아갈 만큼만 돌려 단위 길이로 돌려준다. clear 0~1: 굽은 쪽이 얼마나 뚜렷한가. 흐릿할 때는 거의 붙들어 둔다 */
export function swivel(h: THREE.Vector3, axis: THREE.Vector3, was: Elbow, body: THREE.Quaternion, clear: number, dt: number): void {
  h.addScaledVector(axis, -h.dot(axis)).normalize(); _q.copy(body).invert();
  if (was.on) { // 지난번 굽은 쪽을, 팔이 돌아간 만큼 함께 돌려 와서 견준다
    _p.copy(was.axis).applyQuaternion(body); _a.setFromUnitVectors(_p, axis); _p.copy(was.pole).applyQuaternion(body).applyQuaternion(_a);
    const a = Math.atan2(_x.crossVectors(_p, h).dot(axis), _p.dot(h)), most = (4 + 30 * Math.min(1, clear)) * dt; if (Math.abs(a) > most) h.copy(_p).applyAxisAngle(axis, Math.sign(a) * most); h.addScaledVector(axis, -h.dot(axis)).normalize();
  }
  was.on = true; was.pole.copy(h).applyQuaternion(_q); was.axis.copy(axis).applyQuaternion(_q);
}

/** 1초에 이만큼(라디안)까지는 그대로 둔다. 그 위로는 동작 자료가 스스로 돈 만큼만 더 봐준다 */
const FAST = 27;
export class Steady {
  private was: THREE.Quaternion[]; private film: Float32Array; private on = false; private bones: THREE.Bone[]; private left: boolean[];
  /** body: 동작 자료가 움직이는 뼈의 번호 (자료의 차례대로) */
  constructor(private doll: Doll, body: ArrayLike<number>) { this.bones = Array.from(body, (b) => doll.bones[b]); this.left = this.bones.map((b) => /^(upperarm|lowerarm|hand)_l$/.test(b.name)); this.was = this.bones.map(() => new THREE.Quaternion()); this.film = new Float32Array(this.bones.length * 4); }
  /** 순간 이동했거나 한참 안 보였다: 다음 장면은 붙들지 않는다 */
  reset(): void { this.on = false; }
  /** 지금까지 셈한 자세에서 너무 빨리 돈 뼈를 붙든다. film: 동작 자료의 지금 자세. 같은 장면에 여러 번 불러도 된다. early: 왼팔은 아직 손을 붙이기 전이라 놓아둔다 */
  calm(film: ArrayLike<number>, dt: number, early = false): void {
    if (!this.on || dt <= 0) return; let hit = false;
    for (let i = 0; i < this.bones.length; i++) { if (early && this.left[i]) continue; const q = this.bones[i].quaternion, a = this.was[i].angleTo(q); if (a < FAST * dt) continue; const most = FAST * dt + _a.fromArray(film as number[], i * 4).angleTo(_b.fromArray(this.film, i * 4)); if (a > most) { q.copy(_a.copy(this.was[i]).rotateTowards(q, most)); hit = true; } }
    if (hit) this.doll.root.updateMatrixWorld(true);
  }
  /** 이 장면에 보인 자세를 적어 둔다 */
  keep(film: ArrayLike<number>): void { this.on = true; for (let i = 0; i < this.bones.length; i++) this.was[i].copy(this.bones[i].quaternion); this.film.set(film); }
}
