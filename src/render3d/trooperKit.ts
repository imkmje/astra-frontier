/**
 * 사람 보병 공용 뼈대: shapeKit 의 깎인 판·관절·딛는 걸음으로 다리·팔을 잇는다.
 * 체형(엉덩이 높이·다리 길이·굵기·벌림)과 걸음(보폭·딛는 비율)을 병종마다 달리 주어 서로 다른 몸이 되게 한다.
 * 앞이 +x, 위가 +y. 자세가 바뀌어도 부품 수가 같다(자세 섞기).
 */
import * as THREE from 'three';
import { TAU, V, X, Z, cut, joint, mesh, prism, seg, step, strut, type P2 } from './shapeKit';

export interface LegSpec {
  /** 공격할 때 앞뒤로 벌려 딛기 (오른발 앞) */ split?: number;
  /** 엉덩이 높이 (출렁임 포함) */
  hipY: number;
  hipX?: number;
  /** 엉덩이 반벌림 · 발 반벌림 */
  hipZ: number; footZ: number;
  /** 넓적다리 · 정강이 길이 */
  L1: number; L2: number;
  /** 넓적다리 반두께 (정강이는 조금 가늘다) */
  w: number;
  stride: number; duty: number; lift: number;
  thigh: THREE.Material; shin: THREE.Material; boot: THREE.Material;
  /** 무릎 덧대 (있으면 늘 붙는다) */
  knee?: THREE.Material;
  /** 장화 길이·폭·높이 */
  boot3?: [number, number, number];
  /** 발 앞뒤 자리 (몸 기준) */
  footX?: number;
  /** 한쪽 다리 위상 차이 (기본 0.5: 번갈아) */
  off?: number;
}

/** 두 다리. 딛는 걸음(보폭 ÷ 딛는 비율 = 한 주기 나아가는 거리) */
export function legs(g: THREE.Object3D, ph: number, s: LegSpec): void {
  const [bl, bw, bh] = s.boot3 ?? [0.3, 0.12, 0.11];
  for (const k of [-1, 1]) {
    const [dx, up] = step(ph, k > 0 ? 0 : (s.off ?? 0.5), s.stride, s.lift, s.duty);
    const hip = V(s.hipX ?? -0.02, s.hipY, k * s.hipZ), foot = V((s.footX ?? 0.03) + dx + k * (s.split ?? 0), up, k * s.footZ);
    const ankle = foot.clone().add(V(-0.03, bh * 0.95, 0));
    const knee = joint(hip, ankle, s.L1, s.L2, X);
    const [t0, t1] = cut(hip, knee, 0.02);
    strut(g, t0, t1, seg(s.w), s.w * 1.8, s.thigh, X);
    const [s0, s1] = cut(knee, ankle, 0.02);
    strut(g, s0, s1, seg(s.w * 0.82, 0.8), s.w * 1.5, s.shin, X);
    if (s.knee) g.add(mesh(new THREE.IcosahedronGeometry(s.w * 0.98, 0).scale(0.7, 1.2, 0.95), s.knee, knee.x + s.w * 0.42, knee.y, knee.z));
    const ft = mesh(prism([[bl * 0.62, 0], [bl * 0.5, bh * 0.55], [bl * 0.12, bh], [-bl * 0.38, bh * 0.95], [-bl * 0.38, 0]], bw, 0.02), s.boot, foot.x, foot.y, foot.z);
    ft.rotation.z = -up * 0.8; g.add(ft);
  }
}

/** 팔: 어깨 S → 손 H (두 마디, 팔꿈치는 pole 쪽). 손은 작은 덩어리 */
export function arm(g: THREE.Object3D, S: THREE.Vector3, H: THREE.Vector3, L1: number, L2: number, pole: THREE.Vector3, w: number,
  upper: THREE.Material, lower: THREE.Material, hand: THREE.Material, hs = 0.065): THREE.Vector3 {
  const el = joint(S, H, L1, L2, pole);
  const [a0, a1] = cut(S, el, 0.015);
  strut(g, a0, a1, seg(w), w * 1.7, upper, Z);
  const [b0, b1] = cut(el, H, 0.015);
  strut(g, b0, b1, seg(w * 0.9, 0.85), w * 1.6, lower, Z);
  g.add(mesh(new THREE.IcosahedronGeometry(hs * 0.98, 0).scale(1.08, 0.92, 0.9), hand, H.x, H.y, H.z));
  return el;
}

/** 사람 얼굴: 눈썹뼈 · 눈 두 점 · 코 · 턱 · 귀. (x,y) 는 머리 가운데, rx·ry·rz 는 머리 반지름 */
export function face(up: THREE.Object3D, skin: THREE.Material, eye: THREE.Material, x: number, y: number, rx: number, ry: number, rz: number): void {
  const at = (geo: THREE.BufferGeometry, m: THREE.Material, dx: number, dy: number, dz: number) => up.add(mesh(geo, m, x + dx * rx, y + dy * ry, dz * rz));
  at(prism([[0, 0], [rx * 0.3, 0], [rx * 0.24, ry * 0.2], [0, ry * 0.24]], rz * 1.25, 0.006), skin, 0.72, 0.2, 0);
  for (const s of [-1, 1]) {
    at(new THREE.BoxGeometry(rx * 0.12, ry * 0.15, rz * 0.32), eye, 0.92, 0.1, s * 0.4);
    at(new THREE.IcosahedronGeometry(rz * 0.24, 0).scale(1, 1.2, 0.6), skin, -0.05, 0.02, s * 1.02);
  }
  at(prism([[0, 0], [rx * 0.38, 0.0], [rx * 0.1, ry * 0.4], [0, ry * 0.42]], rz * 0.26, 0.005), skin, 0.85, -0.25, 0);
  at(prism([[0, 0], [rx * 0.5, ry * 0.04], [rx * 0.55, ry * 0.36], [0, ry * 0.4]], rz * 0.95, 0.012), skin, 0.4, -0.98, 0);
}

/** 위 몸 묶음: 엉덩이 자리에서 앞으로 숙이고(lean) 걸음에 맞춰 살짝 비튼다 */
export function upperBody(g: THREE.Object3D, ph: number, hipY: number, lean: number, twist = 0.07): THREE.Group {
  const sway = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0;
  const up = new THREE.Group(); up.position.set(0, hipY, 0); up.rotation.set(sway * 0.03, sway * twist, lean); g.add(up);
  up.updateMatrixWorld(true);
  return up;
}

/** 걸을 때 엉덩이 출렁임 (한 주기에 두 번) */
export const bobOf = (ph: number, a: number) => (ph >= 0 && ph < 1 ? a * Math.cos(ph * TAU * 2) : 0);

/** 위 몸 좌표 → 바깥 좌표 */
export const w2 = (up: THREE.Object3D, x: number, y: number, z: number) => up.localToWorld(V(x, y, z));

/** 앞뒤로 긴 타원 고리 (x 반지름 rx, z 반지름 rz), 앞쪽 끝을 조금 뾰족하게 */
export const oval = (n: number, rx: number, rz: number, fx = 1, bx = 1): P2[] =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, c = Math.cos(a); return [c * rx * (c > 0 ? fx : bx), Math.sin(a) * rz] as P2; });

export { V, X, Z, TAU };
