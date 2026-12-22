/**
 * 5.62 네발짐승 뼈대. 벌레처럼 보이던 병력(가는 여섯·여덟 다리, 부푼 배, 더듬이)을 짐승으로 다시 짓는 데 함께 쓴다.
 * 다리 넷(뒷다리는 뒤로 꺾인 사냥개 다리), 이어진 몸통, 목과 머리, 물 때 벌어지는 아래턱까지 여기서 세우고
 * 뿔·갑옷·등가시처럼 병종을 가르는 것만 부르는 쪽에서 b(몸)·h(머리)·J(아래턱)에 붙인다.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 · 음수 서 있기 · 3~4 공격 · 5~6 숨쉬기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf, type Strike } from './strike';
import { idlePhase } from './frontierModels';
import { TAU, V, X, cut, hullX, joint, kitMat, lit, mesh, ngon, prism, seg, step, strut, tube } from './shapeKit';

export const hideMat = (hex: number, rough = 0.8, metal = 0.05) => { const m = kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, flatShading: true })); m.userData.surface = 'hide'; return m; };

export interface BeastMats { hide: THREE.Material; hide2: THREE.Material; claw: THREE.Material }
export interface BeastSpec {
  /** 어깨 높이 · 앞다리/뒷다리가 붙는 x · 엉덩이와 발의 옆 폭 */
  y: number; fore: number; hind: number; hipZ: number; footZ: number;
  /** 허벅지·정강이 굵기 · 발 크기 */
  thigh: number; shin: number; paw: number;
  stride: number; duty: number; lift: number;
  /** 몸통 단면들: [x, 옆 반지름, 위아래 반지름, 높이 차] (뒤 → 앞) */
  torso: Array<[number, number, number, number]>;
  /** 머리 자리 (몸 기준) · 목 굵기 [밑, 위] */
  head: [number, number]; neck: [number, number];
  /** 꼬리 길이·밑동 굵기 (0 이면 없음) · 치켜든 정도 */
  tail: number; tailR: number; tailUp: number;
  /** 무릎이 옆으로 벌어지는 정도 (0 = 몸 아래로 곧은 다리) */
  splay?: number;
  /** 공격할 때 앞으로 뛰어드는 거리 · 머리를 치켜드는 정도 */
  lunge?: number; rear?: number;
  /** 떼로 나오는 작은 병력: 다리·발·꼬리를 아주 단순하게 (꼭짓점 1/3) */
  lite?: boolean;
}
export interface Beast { g: THREE.Group; b: THREE.Group; h: THREE.Group; k: Strike; a: number; walk: boolean; breath: number }

/** 뼈대를 세운다 */
export function beast(ph0: number, s: BeastSpec, M: BeastMats): Beast {
  const g = new THREE.Group(), k = strikeOf(ph0), ph = k.ph, walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const idle = idlePhase(ph0), breath = idle >= 0 ? Math.sin(idle) : 0;
  const S = s.y / 0.72, L = s.lunge ?? 0.3, R = s.rear ?? 1;
  const y = s.y + (walk ? 0.04 * S * Math.cos(a * 2) : 0) + breath * 0.018 * S, dx = k.n(0, -0.5 * L, L);
  for (const f of [-1, 1]) for (const z of [-1, 1]) {
    const [px, up] = step(ph, (f > 0 ? 0 : 0.35) + (z > 0 ? 0 : 0.5), s.stride, s.lift, s.duty), hx = f > 0 ? s.fore : s.hind;
    const hip = V(hx + dx * 0.8, y - 0.02, z * s.hipZ), toe = V(hx + px + 0.04 * S + (f > 0 ? k.n(0, 0, L * 0.65) : 0), up + s.paw * 0.4, z * s.footZ);
    const hock = V(toe.x - 0.1 * S, toe.y + 0.17 * S, toe.z - z * (s.footZ - s.hipZ) * 0.15), kn = joint(hip, hock, 0.34 * S, 0.32 * S, V(f, 0, z * (s.splay ?? 0)));
    if (s.lite) {
      tube(g, hip, kn, s.thigh * (f > 0 ? 0.7 : 0.9), s.shin, M.hide, 4); tube(g, kn, toe, s.shin, s.shin * 0.7, M.hide2, 4);
      g.add(mesh(new THREE.ConeGeometry(s.paw * 0.55, s.paw * 1.9, 4).rotateZ(-Math.PI / 2), M.claw, toe.x + s.paw * 0.4, toe.y, toe.z));
      continue;
    }
    for (const [p, q, w, mt] of [[hip, kn, f > 0 ? s.thigh * 0.78 : s.thigh, M.hide], [kn, hock, s.shin, M.hide2], [hock, toe, s.shin * 0.8, M.hide2]] as const) {
      const [c0, c1] = cut(p, q, 0.01); strut(g, c0, c1, seg(w), w * 1.7, mt, X);
    }
    const c = s.paw; g.add(mesh(prism([[-0.6 * c, -0.4 * c], [1.4 * c, -0.4 * c], [0.9 * c, 0.3 * c], [-0.4 * c, 0.4 * c]], c, c * 0.12), M.hide2, toe.x, toe.y, toe.z));
    for (const i of [-1, 0, 1]) g.add(mesh(new THREE.ConeGeometry(c * 0.14, c * 0.7, 4).rotateZ(-Math.PI / 2 - 0.25), M.claw, toe.x + c * 1.45, toe.y - c * 0.12, toe.z + i * c * 0.32));
  }
  const b = new THREE.Group(); b.position.set(dx, y, 0); b.rotation.z = k.n(walk ? Math.sin(a * 2) * 0.03 : 0, 0.14 * R, -0.12 * R); g.add(b);
  b.add(mesh(hullX(s.torso.map(([x, rz, ry, dy]) => [ngon(s.lite ? 6 : 8, rz, ry), x, 1, dy])), M.hide));
  const [bx, , , by] = s.torso[0]; let t0 = V(bx + 0.04, by + 0.02, 0);
  for (let i = 0; i < (s.lite ? 1 : 3); i++) {
    const t1 = t0.clone().add(V(-s.tail / 3, s.tailUp * (0.3 + i * 0.3), Math.sin(a + i + breath) * 0.05 * S * (walk || idle >= 0 ? 1 : 0)));
    tube(b, t0, t1, s.tailR * (1 - i * 0.26), s.tailR * (0.74 - i * 0.26), M.hide2); t0 = t1;
  }
  const [nx, ny] = s.head, N = V(k.n(nx, nx - 0.1 * S * R, nx + 0.15 * S), k.n(ny + breath * 0.01, ny + 0.12 * S * R, ny - 0.12 * S * R), 0);
  const c = s.torso[s.torso.length - 1]; tube(b, V(c[0] - 0.12 * S, c[3], 0), N.clone().add(V(-0.05 * S, 0, 0)), s.neck[0], s.neck[1], M.hide, 8);
  const h = new THREE.Group(); h.position.copy(N); h.rotation.z = k.n(-0.12 + breath * 0.06, 0.2, -0.2); b.add(h);
  return { g, b, h, k, a, walk, breath };
}

/** 머리통(+x 로 좁아지는 주둥이)과 아래턱. 돌려주는 J 는 턱(이빨을 붙일 자리), len 은 주둥이 길이 */
export function skull(B: Beast, r: number, len: number, M: BeastMats, open = 0.75, rest = 0.1, snout = 0.5): THREE.Group {
  const { h, k } = B;
  h.add(mesh(hullX([[ngon(8, r * 0.95, r * 0.85), -r * 0.8], [ngon(8, r, r), r * 0.4], [ngon(8, r * snout, r * snout * 0.75), len, 1, -r * 0.12]]), M.hide));
  const J = new THREE.Group(); J.position.set(r * 0.15, -r * 0.45, 0); J.rotation.z = k.n(-rest, -open, -0.04, -open * 0.95); h.add(J);
  J.add(mesh(hullX([[ngon(6, r * 0.75, r * 0.36), -r * 0.2], [ngon(6, r * snout * 0.85, r * 0.2), len * 0.86]]), M.hide2, 0, -r * 0.14, 0));
  return J;
}
/** 휘어진 뿔·엄니: 점들을 잇는 마디 관 (끝으로 갈수록 가늘다) */
export function horn(g: THREE.Object3D, pts: THREE.Vector3[], r: number, m: THREE.Material, sides = 6): void {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) tube(g, pts[i], pts[i + 1], r * (1 - i / n), Math.max(0.004, r * (1 - (i + 1) / n)), m, sides);
}
/** 등줄기 갑옷판: 뒤로 눕는 겹판 n 장. 판마다 틈으로 빛이 샌다 */
export function backPlates(b: THREE.Object3D, n: number, x0: number, gap: number, y: (i: number) => number, w: (i: number) => number, h: number, m: THREE.Material, glow?: THREE.Material): void {
  for (let i = 0; i < n; i++) {
    b.add(mesh(prism([[-gap * 0.55, 0], [gap * 0.5, 0.02], [gap * 0.1, h * 0.55], [-gap * 0.8, h]], w(i), 0.015), m, x0 - i * gap, y(i), 0));
    if (glow) b.add(lit(new THREE.BoxGeometry(gap * 0.16, h * 0.16, w(i) * 0.82), glow, x0 - i * gap + gap * 0.56, y(i) + h * 0.04, 0));
  }
}
/** 이빨 줄 */
export function teeth(g: THREE.Object3D, xs: number[], y: number, z: (i: number) => number, len: number, r: number, m: THREE.Material, up: boolean): void {
  xs.forEach((x, i) => { for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(r, len, 4).rotateZ(up ? 0 : Math.PI), m, x, y, s * z(i))); });
}
/** 눈 한 쌍 (짐승의 눈: 옆으로 길쭉한 빛) */
export function eyes(h: THREE.Object3D, x: number, y: number, z: number, r: number, m: THREE.Material): void {
  for (const s of [-1, 1]) { const e = lit(new THREE.SphereGeometry(1, 7, 5).scale(r * 1.5, r * 0.6, r * 0.6), m, x, y, s * z); e.rotation.set(0, s * 0.5, 0.25); h.add(e); }
}
/** 실·힘줄: 점들을 잇는 고른 굵기의 줄 (빛나는 줄은 glow) */
export function thread(g: THREE.Object3D, pts: THREE.Vector3[], r: number, m: THREE.Material, glow = true): void {
  for (let i = 0; i < pts.length - 1; i++) tube(g, pts[i], pts[i + 1], r, r, m, 4, glow);
}
/** 결정 하나: 밑동 at 에서 dir 쪽으로 자란 여섯모 기둥. 끝은 뾰족하다 */
export function crystal(g: THREE.Object3D, at: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, m: THREE.Material, sides = 5): void {
  const o = mesh(new THREE.CylinderGeometry(r, r * 0.62, len * 0.7, sides, 1, true).translate(0, len * 0.35, 0), m), c = mesh(new THREE.ConeGeometry(r, len * 0.32, sides, 1, true).translate(0, len * 0.86, 0), m);
  for (const q of [o, c]) { q.position.copy(at); q.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); g.add(q); }
}
