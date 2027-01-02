/**
 * 요람 부대 (개척 연합: 첫 개척선 요람호의 정비 기계들, 6.3). 앞이 +x, 위가 +y.
 *  - yr_guard 선체 경비기: 둥근 등불 눈 하나를 단 두 다리 기계. 오른팔의 리벳총을 겨누고 쏜다. 등에 승무원 이름표 판.
 *  - yr_keeper 격실 문지기: 배의 둥근 격실 문을 두 팔로 든 땅딸막한 기계. 문을 뒤로 당겼다가 앞으로 밀어붙인다.
 *  - yr_nurse 돌봄 기계: 떠다니는 둥근 몸에 등불 갓을 쓰고, 가는 팔 넷이 아래로 드리운다. 팔 끝의 푸른 빛이 고친다.
 *  - yr_hangar 격납고 보행기: 짐 집게 두 개 대신 굴착 대포를 단 네 다리 보행기. 가운데의 짐칸에 얼음 침대 하나가 실려 있다.
 * 도색: 빛바랜 흰 선체 · 짙은 남색 · 드러난 쇠. 눈과 등불은 호박빛, 냉각관은 얼음빛. 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { TAU, V, Y, facePlate, hull, joint, kitMat, lit, mesh, ngon, prism, rivet, seg, slab, step, strut, tube } from '../shapeKit';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';

const std = (c: number, r: number, k: number) => kitMat(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k, flatShading: true }));
type Mats = ReturnType<typeof mats>;
const mats = () => ({
  hull: std(0xd6d2c4, 0.6, 0.15), hull2: std(0xa9a79c, 0.65, 0.2), navy: std(0x2f4560, 0.6, 0.25), iron: std(0x565c60, 0.5, 0.65), dark: std(0x23282d, 0.65, 0.45),
  amber: std(0xc98a3a, 0.5, 0.4), lamp: glowMat(0xffc978, 3), ice: glowMat(0x8fdcff, 2.2), glass: std(0x6fa9c4, 0.15, 0.3),
});
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cylX = (r1: number, r2: number, h: number, n = 12) => new THREE.CylinderGeometry(r1, r2, h, n).rotateZ(-Math.PI / 2);
/** 등불 눈: 둥근 테 안의 큰 등. 가운데가 원점, 앞 +x */
function lampEye(g: THREE.Object3D, m: Mats, x: number, y: number, z: number, r: number): void {
  g.add(mesh(cylX(r, r * 1.12, r * 0.55, 14), m.iron, x, y, z)); g.add(lit(new THREE.SphereGeometry(r * 0.72, 12, 8).scale(0.55, 1, 1), m.lamp, x + r * 0.26, y, z));
  g.add(mesh(new THREE.TorusGeometry(r * 0.86, r * 0.15, 5, 16).rotateY(Math.PI / 2), m.hull2, x + r * 0.28, y, z));
  for (let i = 0; i < 3; i++) { const q = i / 3 * TAU + 0.5; rivet(g, V(x + r * 0.36, y + Math.sin(q) * r * 0.9, z + Math.cos(q) * r * 0.9), r * 0.09, m.dark); }
}
/** 이름표 판: 글자 없이 줄만 셋 */
function tag(g: THREE.Object3D, m: Mats, x: number, y: number, z: number, s: number): void {
  g.add(mesh(box(0.03, 0.2 * s, 0.3 * s), m.navy, x, y, z)); for (let i = 0; i < 3; i++) g.add(mesh(box(0.035, 0.022 * s, (0.22 - i * 0.05) * s), m.hull, x, y + (0.055 - i * 0.055) * s, z));
}

/* ═════════════ 선체 경비기 ═════════════ */

function guard(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const B = new THREE.Group(); B.position.set(k.n(0, 0.02, -0.06), 0.84 + (walk ? Math.sin(a * 2) * 0.025 : 0) - 0.03 * k.on, 0); B.rotation.set(0, walk ? Math.sin(a) * 0.07 : k.n(0, -0.16, -0.06), (walk ? -0.06 : 0) + k.n(0, -0.03, 0.09)); g.add(B);
  // 다리: 뒤로 꺾인 무릎, 둥근 발판
  for (const s of [-1, 1]) {
    const [dx, lift] = step(ph, s > 0 ? 0 : 0.5, 0.5, 0.17, 0.6), ft = V((walk ? dx : s * 0.1) , lift + 0.07, s * 0.19), hip = B.localToWorld(V(0, -0.06, s * 0.17)), knee = joint(hip, ft, 0.42, 0.42, V(1, 0.1, 0));
    strut(g, hip, knee, seg(0.08), 0.13, m.hull, V(0, 0, 1)); strut(g, knee, ft, seg(0.065), 0.1, m.navy, V(0, 0, 1)); g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.15, 9).rotateX(Math.PI / 2), m.iron, knee.x, knee.y, knee.z));
    const o = mesh(slab([[0.2, 0.06], [0.12, 0.11], [-0.11, 0.1], [-0.15, 0], [-0.11, -0.1], [0.12, -0.11], [0.2, -0.06]], 0.07, 0.015), m.iron, ft.x, lift, ft.z); o.rotation.z = walk ? -lift * 0.9 : 0; g.add(o);
  }
  B.add(mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.14, 10), m.dark, 0, -0.04, 0));
  // 몸통: 둥글린 달걀꼴 선체판, 앞의 등, 등의 냉각관
  B.add(mesh(hull([[ngon(10, 0.19, 0.17), 0.02], [ngon(10, 0.29, 0.25), 0.16], [ngon(10, 0.31, 0.27), 0.36], [ngon(10, 0.24, 0.21), 0.54], [ngon(10, 0.12, 0.11), 0.6]]), m.hull));
  B.add(mesh(new THREE.TorusGeometry(0.295, 0.025, 5, 20).rotateX(Math.PI / 2).scale(0.88, 1, 1), m.navy, 0, 0.17, 0)); lampEye(B, m, 0.25, 0.33, 0, 0.12); tag(B, m, -0.275, 0.33, 0, 0.9);
  for (const s of [-1, 1]) { B.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 8), m.iron, -0.2, 0.34, s * 0.19)); B.add(lit(new THREE.CylinderGeometry(0.053, 0.053, 0.035, 8), m.ice, -0.2, 0.42, s * 0.19)); }
  // 머리: 낮은 갓과 작은 탐지창
  const H = new THREE.Group(); H.position.set(0.02, 0.64, 0); H.rotation.y = walk ? -Math.sin(a) * 0.07 : k.n(0, 0.14, 0.05); B.add(H);
  H.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.07, 9), m.dark)); H.add(mesh(new THREE.SphereGeometry(0.165, 12, 5, 0, TAU, 0, Math.PI / 2).scale(1.05, 0.85, 1), m.hull, 0, 0.05, 0)); H.add(mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.03, 14), m.navy, 0, 0.055, 0));
  for (const s of [-1, 1]) H.add(lit(new THREE.SphereGeometry(0.028, 7, 5), m.lamp, 0.155, 0.09, s * 0.055)); tube(H, V(-0.06, 0.14, 0.08), V(-0.1, 0.36, 0.1), 0.01, 0.007, m.dark, 4);
  // 오른팔의 리벳총: 어깨에서 앞으로, 왼손이 받친다
  B.updateMatrixWorld(true); const rc = k.n(0, 0.04, -0.15), up = k.n(-0.05, 0.05, 0.05), W = new THREE.Group(); W.position.set(0.34 + rc, 0.24 + up, 0.24); W.rotation.z = k.n(-0.16, 0, 0.1); B.add(W);
  W.add(mesh(prism([[-0.2, -0.06], [0.16, -0.07], [0.2, 0], [0.14, 0.09], [-0.2, 0.08]], 0.11, 0.015), m.iron)); W.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.13, 10).rotateX(Math.PI / 2), m.amber, -0.02, -0.11, 0));
  tube(W, V(0.16, 0.015, 0), V(0.44, 0.015, 0), 0.034, 0.03, m.dark, 8); tube(W, V(0.38, 0.015, 0), V(0.47, 0.015, 0), 0.05, 0.05, m.iron, 8); W.add(lit(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 8).rotateZ(Math.PI / 2), m.lamp, 0.475, 0.015, 0));
  W.updateMatrixWorld(true);
  for (const s of [1, -1]) {
    const sh = B.localToWorld(V(0.02, 0.44, s * 0.31)), hd = W.localToWorld(s > 0 ? V(-0.14, -0.07, 0) : V(0.2, -0.05, -0.05)), el = joint(sh, hd, 0.28, 0.3, V(-0.3, -1, s * 0.5));
    g.add(mesh(new THREE.SphereGeometry(0.1, 9, 7), m.navy, sh.x, sh.y, sh.z)); tube(g, sh, el, 0.055, 0.045, m.hull2, 7); tube(g, el, hd, 0.05, 0.042, m.hull, 7); g.add(mesh(new THREE.SphereGeometry(0.055, 7, 5), m.iron, el.x, el.y, el.z)); g.add(mesh(new THREE.SphereGeometry(0.05, 7, 5), m.dark, hd.x, hd.y, hd.z));
  }
  return g;
}

/* ═════════════ 격실 문지기 ═════════════ */

function keeper(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const B = new THREE.Group(); B.position.set(k.n(-0.04, -0.2, 0.2), 0.62 + (walk ? Math.sin(a * 2) * 0.022 : 0) - 0.05 * k.on, 0); B.rotation.set(walk ? Math.sin(a) * 0.045 : 0, k.n(0, 0.2, -0.05), k.n(0, 0.14, -0.18)); g.add(B);
  for (const s of [-1, 1]) {
    const [dx, lift] = step(ph, s > 0 ? 0 : 0.5, 0.42, 0.13, 0.64), ft = V((walk ? dx : s * 0.13) - 0.05, lift + 0.09, s * 0.32), hip = B.localToWorld(V(-0.04, -0.02, s * 0.26)), knee = joint(hip, ft, 0.34, 0.34, V(1, 0, s * 0.25));
    strut(g, hip, knee, seg(0.13), 0.2, m.hull2, V(0, 0, 1)); strut(g, knee, ft, seg(0.14), 0.2, m.navy, V(0, 0, 1)); g.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.23, 9).rotateX(Math.PI / 2), m.iron, knee.x, knee.y, knee.z));
    g.add(mesh(slab([[0.27, 0.1], [0.18, 0.17], [-0.18, 0.16], [-0.22, 0], [-0.18, -0.16], [0.18, -0.17], [0.27, -0.1]], 0.1, 0.02), m.iron, ft.x, lift, ft.z));
  }
  // 몸통: 넓은 통꼴. 뒤에 두꺼운 경첩 기둥과 냉각통
  B.add(mesh(hull([[ngon(10, 0.33, 0.27), -0.08], [ngon(10, 0.46, 0.36), 0.14], [ngon(10, 0.5, 0.39), 0.44], [ngon(10, 0.42, 0.33), 0.68], [ngon(10, 0.24, 0.2), 0.78]]), m.hull)); B.add(mesh(new THREE.TorusGeometry(0.475, 0.035, 5, 20).rotateX(Math.PI / 2).scale(0.8, 1, 1), m.navy, 0, 0.2, 0));
  tag(B, m, -0.4, 0.4, 0, 1.3); for (const s of [-1, 1]) { B.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.42, 9), m.iron, -0.31, 0.42, s * 0.28)); for (const y of [0.3, 0.52]) B.add(lit(new THREE.CylinderGeometry(0.083, 0.083, 0.03, 9), m.ice, -0.31, y, s * 0.28)); }
  const H = new THREE.Group(); H.position.set(0.06, 0.84, 0); H.rotation.y = k.n(0, -0.18, 0.04); B.add(H); H.add(mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.1, 10), m.dark)); H.add(mesh(new THREE.SphereGeometry(0.22, 12, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.75, 1), m.navy, 0, 0.05, 0)); lampEye(H, m, 0.17, 0.07, 0, 0.095);
  // 격실 문: 둥근 문짝, 둘레의 빗장, 가운데 손바퀴와 작은 창
  const D = new THREE.Group(); D.position.set(0.56 + k.n(0, -0.14, 0.34), 0.66 + k.n(0, 0.12, 0.02) + (walk ? Math.sin(a * 2) * 0.018 : 0), k.n(0, 0.14, 0)); D.rotation.set(0, k.n(0, 0.42, -0.04), k.n(0.04, 0.2, -0.16)); g.add(D);
  D.add(mesh(facePlate(ngon(16, 0.56, 0.62), 0.11, 0.025), m.hull)); D.add(mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 24).rotateY(Math.PI / 2).scale(1, 1.1, 1), m.navy, 0.02, 0, 0)); D.add(mesh(facePlate(ngon(12, 0.37, 0.41), 0.05, 0.015), m.hull2, 0.07, 0, 0));
  for (let i = 0; i < 8; i++) { const q = i / 8 * TAU + TAU / 16, o = mesh(box(0.08, 0.17, 0.1), m.iron, 0.055, Math.sin(q) * 0.52, Math.cos(q) * 0.47); o.rotation.x = -q + Math.PI / 2; D.add(o); }
  D.add(mesh(new THREE.TorusGeometry(0.17, 0.026, 5, 18).rotateY(Math.PI / 2), m.amber, 0.17, -0.07, 0)); for (let i = 0; i < 3; i++) { const q = i / 3 * TAU + k.n(0, 0.5, 0.1); tube(D, V(0.16, -0.07, 0), V(0.17, -0.07 + Math.sin(q) * 0.17, Math.cos(q) * 0.17), 0.018, 0.018, m.amber, 5); } D.add(mesh(cylX(0.045, 0.055, 0.12, 8), m.iron, 0.13, -0.07, 0));
  D.add(mesh(facePlate([[-0.14, -0.04], [0.14, -0.04], [0.14, 0.04], [-0.14, 0.04]], 0.05, 0.015), m.iron, 0.09, 0.24, 0)); D.add(lit(box(0.02, 0.045, 0.23), m.lamp, 0.125, 0.24, 0));
  for (let i = 0; i < 4; i++) { const o = mesh(box(0.012, 0.18, 0.05), i % 2 ? m.dark : m.amber, 0.1, -0.33, -0.12 + i * 0.08); o.rotation.x = 0.5; D.add(o); }
  for (const s of [-1, 1]) D.add(mesh(box(0.1, 0.1, 0.24), m.iron, -0.1, -0.02, s * 0.33)); D.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const sh = B.localToWorld(V(0.04, 0.56, s * 0.5)), hd = D.localToWorld(V(-0.14, -0.02, s * 0.34)), el = joint(sh, hd, 0.36, 0.36, V(-0.5, -0.8, s));
    g.add(mesh(new THREE.SphereGeometry(0.17, 10, 7), m.navy, sh.x, sh.y, sh.z)); strut(g, sh, el, seg(0.095), 0.16, m.hull2, Y); strut(g, el, hd, seg(0.1), 0.17, m.hull, Y); g.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), m.iron, el.x, el.y, el.z));
  }
  return g;
}

/* ═════════════ 돌봄 기계 ═════════════ */

function nurse(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const B = new THREE.Group(); B.position.set(k.n(0, 0, 0.12), 0.95 + (walk ? Math.sin(a) * 0.05 : 0), 0); B.rotation.z = (walk ? -0.14 : 0) + k.n(0, 0.06, -0.2); B.scale.setScalar(0.8); g.add(B);
  // 몸: 납작한 공. 아래쪽은 남색, 허리에 얼음빛 테
  B.add(mesh(hull([[ngon(12, 0.14, 0.14), -0.24], [ngon(12, 0.29, 0.29), -0.13], [ngon(12, 0.36, 0.36), 0.02], [ngon(12, 0.32, 0.32), 0.16], [ngon(12, 0.16, 0.16), 0.26]]), m.hull)); B.add(mesh(new THREE.CylinderGeometry(0.3, 0.17, 0.13, 12), m.navy, 0, -0.17, 0)); B.add(lit(new THREE.TorusGeometry(0.35, 0.018, 4, 24).rotateX(Math.PI / 2), m.ice, 0, 0.0, 0));
  lampEye(B, m, 0.3, 0.04, 0, 0.115); tag(B, m, -0.35, 0.06, 0, 0.8);
  // 등불 갓: 넓은 챙과 꼭대기의 등
  B.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), m.iron, 0, 0.32, 0)); B.add(mesh(new THREE.CylinderGeometry(0.12, 0.44, 0.15, 14, 1).translate(0, 0.46, 0), m.navy)); B.add(mesh(new THREE.TorusGeometry(0.44, 0.022, 5, 22).rotateX(Math.PI / 2), m.hull2, 0, 0.39, 0)); B.add(lit(new THREE.SphereGeometry(0.1, 10, 7), m.lamp, 0, 0.37, 0)); B.add(mesh(new THREE.TorusGeometry(0.05, 0.014, 4, 10), m.iron, 0, 0.58, 0));
  // 밑의 부양판
  B.add(mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.08, 10), m.iron, 0, -0.28, 0)); B.add(lit(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 10), m.ice, 0, -0.33, 0));
  // 가는 팔 넷: 앞의 둘은 고칠 곳으로 뻗고 뒤의 둘은 늘어진다
  for (const s of [-1, 1]) for (const f of [1, -1]) {
    const sway = walk ? Math.sin(a + s + f * 1.5) * 0.05 : 0, sh = V(f * 0.16, -0.16, s * 0.25), hd = f > 0 ? V(0.46 + k.n(0, -0.14, 0.3) + sway, -0.42 + k.n(0, 0.1, 0.24), s * (0.2 - k.n(0, 0, 0.06))) : V(-0.34 + sway - (walk ? 0.12 : 0), -0.58, s * 0.24), el = joint(sh, hd, 0.32, 0.32, V(f, 0.4, s * 0.9));
    B.add(mesh(new THREE.SphereGeometry(0.055, 7, 5), m.iron, sh.x, sh.y, sh.z)); tube(B, sh, el, 0.03, 0.025, m.hull2, 6); tube(B, el, hd, 0.026, 0.02, m.hull, 6); B.add(mesh(new THREE.SphereGeometry(0.036, 7, 5), m.iron, el.x, el.y, el.z)); B.add(lit(new THREE.SphereGeometry(f > 0 ? 0.045 : 0.03, 8, 6), m.ice, hd.x, hd.y, hd.z));
    for (const e of [-1, 1]) tube(B, hd, hd.clone().add(V(f * 0.09, -0.04 * e, e * 0.035)), 0.013, 0.006, m.iron, 4);
  }
  return g;
}

/* ═════════════ 격납고 보행기 ═════════════ */

function hangar(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const B = new THREE.Group(); B.position.set(k.n(0, 0.03, -0.12), (walk ? Math.sin(a * 2) * 0.022 : 0) - 0.04 * k.on, 0); B.rotation.set(walk ? Math.sin(a) * 0.018 : 0, 0, k.n(0, -0.025, 0.05)); g.add(B);
  for (const fx of [-1, 1]) for (const s of [-1, 1]) {
    const [dx, lift] = step(ph, fx * s > 0 ? 0 : 0.5, 0.5, 0.17, 0.62), ft = V(fx * 0.62 + dx, lift + 0.11, s * 0.72), hip = B.localToWorld(V(fx * 0.36, 0.92, s * 0.4)), knee = joint(hip, ft, 0.62, 0.72, V(fx * 0.7, 1, s * 0.8));
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.23, 0.11, 10), m.iron, ft.x, lift + 0.055, ft.z)); strut(g, hip, knee, seg(0.14), 0.22, m.hull, Y); strut(g, knee, ft, seg(0.11), 0.17, m.navy, V(fx, 0, 0)); g.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.27, 10).rotateX(Math.PI / 2), m.iron, knee.x, knee.y, knee.z)); g.add(mesh(new THREE.SphereGeometry(0.19, 9, 7), m.navy, hip.x, hip.y, hip.z));
    const p0 = hip.clone().lerp(knee, 0.3).add(V(0, 0.13, 0)), p1 = knee.clone().lerp(ft, 0.4).add(V(fx * 0.12, 0, 0)); tube(g, p0, p0.clone().lerp(p1, 0.6), 0.042, 0.042, m.dark, 6); tube(g, p0.clone().lerp(p1, 0.5), p1, 0.024, 0.024, m.hull2, 5);
  }
  // 몸통: 배의 앞머리를 잘라 온 듯한 둥근 선체
  B.add(mesh(hull([[[[0.5, 0.3], [0.5, -0.3], [-0.6, -0.34], [-0.6, 0.34]], 0.74], [[[0.66, 0.4], [0.66, -0.4], [-0.7, -0.44], [-0.7, 0.44]], 0.96], [[[0.62, 0.38], [0.62, -0.38], [-0.7, -0.44], [-0.7, 0.44]], 1.16], [[[0.4, 0.3], [0.4, -0.3], [-0.64, -0.36], [-0.64, 0.36]], 1.34]]), m.hull)); for (const s of [-1, 1]) B.add(mesh(box(1.2, 0.07, 0.03), m.navy, -0.03, 1.07, s * 0.44));
  B.add(mesh(box(0.05, 0.3, 0.5), m.dark, 0.63, 1.03, 0)); lampEye(B, m, 0.66, 1.06, 0, 0.17); for (const s of [-1, 1]) B.add(lit(new THREE.SphereGeometry(0.04, 7, 5), m.lamp, 0.67, 1.2, s * 0.26));
  for (let i = 0; i < 4; i++) B.add(mesh(box(0.03, 0.035, 0.5), m.dark, -0.71, 0.9 + i * 0.08, 0)); for (const s of [-1, 1]) { tube(B, V(-0.5, 1.3, s * 0.34), V(-0.56, 1.66, s * 0.38), 0.055, 0.06, m.iron, 8); B.add(lit(new THREE.CylinderGeometry(0.063, 0.063, 0.03, 8), m.ice, -0.545, 1.56, s * 0.372)); }
  // 등에 실은 얼음 침대: 유리 덮개 밑에서 얼음빛이 비친다
  const P = new THREE.Group(); P.position.set(-0.14, 1.38, 0); P.rotation.z = 0.12; B.add(P); P.add(mesh(box(0.86, 0.12, 0.44), m.hull2)); P.add(lit(box(0.66, 0.05, 0.26), m.ice, 0, 0.07, 0)); P.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.74, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.85, 1), m.glass, 0, 0.06, 0)); for (const x of [-0.36, -0.12, 0.12, 0.36]) P.add(mesh(new THREE.TorusGeometry(0.205, 0.02, 4, 10, Math.PI).rotateY(Math.PI / 2).scale(1, 0.88, 1), m.navy, x, 0.06, 0)); P.add(lit(new THREE.SphereGeometry(0.05, 8, 6), m.lamp, 0.43, 0.13, 0));
  // 두 팔의 굴착 대포: 차례로 물러난다
  [-1, 1].forEach((s, i) => {
    const rec = i ? k.n(0, 0.03, -0.34) : k.n(0, -0.16, -0.05), A = new THREE.Group(); A.position.set(0.24, 1.12, s * 0.64); A.rotation.set(0, 0, (walk ? Math.sin(a + i * Math.PI) * 0.04 : 0) + k.n(-0.06, 0.02, i ? 0.12 : 0.02)); B.add(A);
    A.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 11).rotateX(Math.PI / 2), m.navy, 0, 0, -s * 0.06)); const C = new THREE.Group(); C.position.x = rec; A.add(C);
    C.add(mesh(prism([[-0.3, -0.15], [0.34, -0.17], [0.42, 0], [0.34, 0.17], [-0.3, 0.17]], 0.27, 0.03), m.hull, 0.14, 0, s * 0.06)); C.add(mesh(cylX(0.13, 0.15, 0.2, 10), m.iron, 0.58, 0, s * 0.06)); tube(C, V(0.6, 0, s * 0.06), V(0.96, 0, s * 0.06), 0.085, 0.075, m.dark, 9);
    for (let j = 0; j < 3; j++) { const q = j / 3 * TAU; const o = mesh(prism([[0, -0.03], [0.3, 0], [0, 0.05]], 0.05, 0.008), m.amber, 0.82, Math.cos(q) * 0.12, s * 0.06 + Math.sin(q) * 0.12); o.rotation.x = q; C.add(o); } C.add(lit(cylX(0.055, 0.055, 0.02, 9), m.lamp, 0.97, 0, s * 0.06)); for (const z of [-0.08, 0.08]) rivet(C, V(-0.05, 0.19, s * 0.06 + z), 0.025, m.iron);
  });
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { yr_guard: guard, yr_keeper: keeper, yr_nurse: nurse, yr_hangar: hangar };
