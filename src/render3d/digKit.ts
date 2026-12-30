/**
 * 5.6 땅속 이동 연출 (심층족): 파고들기 → 땅 밑 흙더미가 기어감 → 땅을 뚫고 솟구치기.
 * 엔진은 tunnelTo(들어간 자리·시각, 나올 자리·시각)와 emergedAt 만 적어 두고, 화면은 그 사이를 이 모듈로 그린다.
 * - digState: 유닛을 얼마나 땅에 묻을지(sink 0~1), 아예 감출지(hide)
 * - MoundLayer: 흙더미 (한 종류 모양을 크기·눌림만 바꿔 여러 개 그린다)
 */
import * as THREE from 'three';
import type { UnitState } from '../engine/types';
import { DIG_SEC, EMERGE_SEC, tunnelPos } from '../engine/tunnel';

/** 숨어 있을 때(잠복) 몸을 땅에 묻는 정도 (등만 조금 보인다) */
export const BURROW_SINK = 0.72;
/** 숨은 병력의 흙더미가 몸 반지름 1 에서 어디까지 뻗는가 (엔진 거리로) */
export const MOUND_REACH = 1.05 * 1.25 * 10;

export interface DigState { sink: number; hide: boolean; /** 직접 정한 묻힘(파고들기·솟기)이면 true: 부드럽게 따라가지 않는다 */ fixed: boolean }
const NONE: DigState = { sink: 0, hide: false, fixed: false };

export function digState(u: UnitState, now: number): DigState {
  const tt = u.tunnelTo;
  if (tt && tt.t0 !== undefined) {
    const el = now - tt.t0;
    if (el < DIG_SEC) { const k = Math.max(0, el / DIG_SEC); return { sink: k * k, hide: false, fixed: true }; }
    return { sink: 1, hide: true, fixed: true };
  }
  if (u.emergedAt !== undefined && now - u.emergedAt < EMERGE_SEC && now >= u.emergedAt) {
    const k = (now - u.emergedAt) / EMERGE_SEC;
    return { sink: 1 - (1 - (1 - k) * (1 - k)), hide: false, fixed: true };
  }
  if (u.burrowed) return { sink: BURROW_SINK, hide: false, fixed: false };
  return NONE;
}

/** 울퉁불퉁한 반구 (흙더미) */
function moundGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const n = 1 + 0.16 * Math.sin(a * 5 + y * 4) + 0.1 * Math.sin(a * 11 - y * 7);
    p.setXYZ(i, x * n, y * (0.9 + 0.2 * Math.sin(a * 3)), z * n);
    // 꼭대기는 갓 뒤집힌 젖은 흙(어둡게), 가장자리는 마른 흙
    const k = 0.55 + 0.45 * (1 - y);
    col[i * 3] = 0.42 * k + 0.12; col[i * 3 + 1] = 0.32 * k + 0.09; col[i * 3 + 2] = 0.22 * k + 0.06;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** 꼭짓점에 칠한 흙색의 평균. 땅 색 ÷ 이 값을 곱하면 흙더미가 땅 색이 된다 */
export const SOIL_BASE = [0.44, 0.34, 0.23] as const;
/** 갓 뒤집힌 흙은 둘레 땅보다 조금 어둡다 */
const SOIL_DARK = 0.8;
export const soilColor = (rgb: readonly [number, number, number]): [number, number, number] =>
  [0, 1, 2].map((i) => Math.min(3, rgb[i] / SOIL_BASE[i] * SOIL_DARK)) as [number, number, number];

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class MoundLayer {
  mesh: THREE.InstancedMesh;
  count = 0;
  private cap = 64;
  private geo = moundGeo();
  private mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 0 });
  constructor(private scene: THREE.Object3D) { this.mesh = this.make(); }
  private make(): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
    this.scene.add(m);
    return m;
  }
  /** 5.170 흙더미를 그 전장의 땅 색에 맞춘다 (전에는 돌바닥·눈밭에서도 늘 같은 흙색이라 천 조각처럼 떠 보였다). rgb 는 선형 */
  setSoil(rgb: readonly [number, number, number]): void { this.mat.color.setRGB(...soilColor(rgb)); }
  begin(): void { this.count = 0; }
  /** 흙더미 하나: 화면 좌표(x, z), 땅 높이 y, 반지름 r, 높이 h, 방향 yaw */
  add(x: number, y: number, z: number, r: number, h: number, yaw: number): void {
    if (r <= 0.01 || h <= 0.01) return;
    if (this.count >= this.cap) {
      while (this.count >= this.cap) this.cap *= 2;
      const old = this.mesh; this.scene.remove(old); old.dispose(); this.mesh = this.make();
    }
    _p.set(x, y - h * 0.15, z);
    _q.setFromAxisAngle(UP, yaw);
    _s.set(r * 1.25, h, r);   // 지나가는 쪽으로 조금 길쭉하게
    _m.compose(_p, _q, _s);
    this.mesh.setMatrixAt(this.count++, _m);
  }
  end(): void { this.mesh.count = this.count; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.scene.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); this.mat.dispose(); }
}

/**
 * 한 유닛의 흙더미들을 놓는다. r 은 화면에서의 몸 반지름.
 * - 땅속 이동: 머리 흙더미 + 뒤로 가라앉는 꼬리 넷. 나오기 직전엔 머리가 부풀며 떤다
 * - 파고드는 중·솟는 중: 그 자리에 흙이 솟는다
 * - 잠복: 몸 둘레에 낮게 덮인 흙
 */
export function placeMounds(L: MoundLayer, u: UnitState, now: number, r: number, ground: (x: number, z: number) => number): void {
  const tt = u.tunnelTo;
  if (tt && tt.t0 !== undefined && tt.fx !== undefined && tt.fy !== undefined) {
    const el = now - tt.t0;
    if (el < DIG_SEC) { const k = el / DIG_SEC; L.add(tt.fx * 0.1, ground(tt.fx * 0.1, tt.fy * 0.1), tt.fy * 0.1, r * (0.8 + 0.4 * k), r * 0.45 * k, 0); return; }
    const head = tunnelPos(u, now);
    if (!head) return;
    const yaw = -Math.atan2(tt.y - tt.fy, tt.x - tt.fx);
    const left = tt.at - now;
    const bulge = left < 0.3 ? 1 + (0.3 - left) * 1.6 : 1;
    const shiver = left < 0.3 ? Math.sin(now * 60) * 0.06 * r : 0;
    const hx = head.x * 0.1 + shiver, hz = head.y * 0.1;
    L.add(hx, ground(hx, hz), hz, r * 0.75 * bulge, r * 0.42 * bulge, yaw);
    for (let i = 1; i <= 4; i++) {
      const t = now - i * 0.1;
      if (t - tt.t0 < DIG_SEC) break;
      const p = tunnelPos(u, t);
      if (!p) break;
      if (Math.hypot(p.x - head.x, p.y - head.y) < 2) continue; // 멈춰 있으면 겹치지 않게
      const f = 1 - i * 0.19;
      L.add(p.x * 0.1, ground(p.x * 0.1, p.y * 0.1), p.y * 0.1, r * 0.62 * f, r * 0.3 * f * f, yaw);
    }
    return;
  }
  const X = u.pos.x * 0.1, Z = u.pos.y * 0.1;
  if (u.emergedAt !== undefined && now >= u.emergedAt && now - u.emergedAt < EMERGE_SEC + 0.5) {
    const k = (now - u.emergedAt) / (EMERGE_SEC + 0.5);
    L.add(X, ground(X, Z), Z, r * (1.1 + 0.3 * k), r * 0.5 * (1 - k), 0);
    return;
  }
  if (u.burrowed) L.add(X, ground(X, Z), Z, r * 1.05, r * 0.28, (u.uid * 1.7) % 6.28);
}
