/**
 * 공성 전개 모양 (4.7.2).
 * 공성 병종이 전개하면 차체 옆구리에서 버팀다리 넷이 땅으로 뻗어 박히고, 다리 끝에 받침판이 놓인다.
 * 몸은 조금 낮게 웅크리고 포신은 앞으로 길어진다. 해제하면 거꾸로 접힌다.
 */
import * as THREE from 'three';
import type { UnitDef, UnitState } from '../engine/types';

/** 전개 정도 0(이동 상태) ~ 1(완전히 전개) */
export function siegeAmount(u: Pick<UnitState, 'siegeState' | 'siegeTimer'>, def: Pick<UnitDef, 'siege'>): number {
  const t = def.siege?.deployTime ?? 0;
  switch (u.siegeState) {
    case 'sieged': return 1;
    case 'deploying': return t > 0 ? Math.min(1, Math.max(0, 1 - u.siegeTimer / t)) : 1;
    case 'packing': return t > 0 ? Math.min(1, Math.max(0, u.siegeTimer / t)) : 0;
    default: return 0;
  }
}

/** 부드럽게: 처음엔 다리가 천천히 나오다 끝에 땅을 쾅 짚는다 */
export const ease = (k: number) => k * k * (3 - 2 * k);

const X_AXIS = new THREE.Vector3(1, 0, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4();
const LEGS = [Math.PI * 0.27, -Math.PI * 0.27, Math.PI * 0.76, -Math.PI * 0.76];

export class SiegeLayer {
  private struts: THREE.InstancedMesh;
  private pads: THREE.InstancedMesh;
  private n = 0;
  private cap = 0;
  private strutGeo = new THREE.BoxGeometry(1, 1, 1);
  private padGeo = new THREE.CylinderGeometry(0.5, 0.62, 1, 8);
  private strutMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.55, metalness: 0.6 });
  private padMat = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.7, metalness: 0.5, emissive: 0xffb347, emissiveIntensity: 0.18 });

  constructor(private scene: THREE.Object3D) {
    this.struts = this.make(this.strutGeo, this.strutMat, 32);
    this.pads = this.make(this.padGeo, this.padMat, 32);
    this.cap = 32;
  }
  private make(g: THREE.BufferGeometry, m: THREE.Material, cap: number): THREE.InstancedMesh {
    const x = new THREE.InstancedMesh(g, m, cap);
    x.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    x.castShadow = true; x.receiveShadow = true; x.frustumCulled = false; x.count = 0;
    this.scene.add(x);
    return x;
  }
  private grow(): void {
    this.cap *= 2;
    for (const k of ['struts', 'pads'] as const) {
      const old = this[k]; this.scene.remove(old); old.dispose();
      this[k] = this.make(k === 'struts' ? this.strutGeo : this.padGeo, k === 'struts' ? this.strutMat : this.padMat, this.cap);
    }
  }
  begin(): void { this.n = 0; }

  /**
   * 유닛 하나의 버팀다리. x·z: 자리(m), gy: 땅 높이, yaw: 차체 방향,
   * half: 차체 반지름(m), hingeY: 다리가 붙는 높이(땅 기준 m), k: 전개 정도(0~1, 부드럽게 한 값)
   */
  add(x: number, z: number, gy: number, yaw: number, half: number, hingeY: number, k: number): void {
    if (k <= 0.02) return;
    if (this.n + LEGS.length > this.cap) this.grow();
    const thick = Math.max(0.1, half * 0.09);
    for (const off of LEGS) {
      const a = yaw + off;
      const cx = Math.cos(a), cz = -Math.sin(a);
      // 접혀 있을 땐 차체 옆에 붙어 위를 향하고, 펴지면 바깥 아래로 뻗어 땅을 짚는다
      _a.set(x + cx * half * 0.55, gy + hingeY, z + cz * half * 0.55);
      const reach = half * (0.6 + 0.5 * k);
      _b.set(x + cx * reach, gy + hingeY * (1 - k) + 0.02, z + cz * reach);
      _d.subVectors(_b, _a);
      const len = Math.max(0.05, _d.length());
      _q.setFromUnitVectors(X_AXIS, _d.normalize());
      _s.set(len, thick, thick);
      _m.compose(_a.clone().add(_b).multiplyScalar(0.5), _q, _s);
      this.struts.setMatrixAt(this.n, _m);
      // 받침판: 다 펴질수록 커진다
      const pr = thick * 2.2 * k;
      _q.identity(); _s.set(pr, thick * 0.5, pr);
      _m.compose(_b, _q, _s);
      this.pads.setMatrixAt(this.n, _m);
      this.n++;
    }
  }
  end(): void {
    this.struts.count = this.n; this.pads.count = this.n;
    this.struts.instanceMatrix.needsUpdate = true; this.pads.instanceMatrix.needsUpdate = true;
  }
  dispose(): void {
    for (const m of [this.struts, this.pads]) { this.scene.remove(m); m.dispose(); }
    this.strutGeo.dispose(); this.padGeo.dispose(); this.strutMat.dispose(); this.padMat.dispose();
  }
}
