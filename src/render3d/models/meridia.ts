/* 5.105 메리디아 (항성 · 해시계지기) 병력. 앞 = +x, 위 = +y. 자세마다 조각 수가 같다.
 * 같은 태양족이지만 불을 때는 포르낙스와 달리 '재는 도구'다: 흰 석회석 몸에 놋쇠 눈금 고리. 머리는 해시계의 세모 바늘, 발밑은 불꽃 대신 도는 눈금 고리.
 * 볕막이: 몸보다 큰 해시계 판을 방패로 · 볕살 사수: 두 손 사이에 큰 볼록 유리 고리 · 떠도는 해바늘: 눈금 고리를 두른 흰 돌기둥 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { AX, AY, AZ, TAU, V, aim, cut, hotMat, hull, joint, kitMat, lit, mesh, ring, rod, seg, strut, type P2 } from '../formKit';
import { prism } from '../shapeKit';

const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  kitMat(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));
const mats = () => ({
  stone: std(0xd9cdb4, 0.82, 0.02, { flatShading: true }),
  shade: std(0x8f8470, 0.88, 0.02, { flatShading: true }),
  brass: std(0xc08a34, 0.3, 1, { emissive: 0x4a2c06, emissiveIntensity: 0.5 }),
  dark: std(0x3a3026, 0.5, 0.8, { flatShading: true }),
  cloth: std(0x6e2f22, 0.9, 0.02, { flatShading: true, side: THREE.DoubleSide }),
  sun: hotMat(0xffe2a0, 3.2),
  warm: hotMat(0xffb040, 2.4),
});
type MM = ReturnType<typeof mats>;
const ngon = (rx: number, rz: number, n = 8, rot = Math.PI / 8): P2[] => Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * TAU; return [Math.cos(a) * rx, Math.sin(a) * rz] as P2; });

/** 눈금 고리: 놋쇠 고리 + 열두 눈금 (정각마다 긴 것) */
function tickRing(g: THREE.Object3D, M: MM, r: number, y: number, w: number, spin: number, tilt = 0): THREE.Group {
  const o = new THREE.Group(); o.position.y = y; o.rotation.set(tilt, spin, 0); g.add(o);
  ring(o, V(0, 0, 0), AY, r, M.brass, w, 28);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, L = i % 3 ? 0.05 : 0.09, b = mesh(new THREE.BoxGeometry(L, w * 1.3, w * 0.9), M.brass, Math.cos(a) * (r - L / 2), 0, Math.sin(a) * (r - L / 2)); b.rotation.y = -a; o.add(b); }
  return o;
}
/** 허리 아래: 거꾸로 선 돌 뿔 + 도는 눈금 고리 + 바닥의 옅은 빛 */
function base(g: THREE.Object3D, M: MM, r: number, y0: number, y1: number, spin: number): void {
  g.add(mesh(hull([[ngon(r * 0.12, r * 0.12), y0], [ngon(r * 0.62, r * 0.62), y0 + (y1 - y0) * 0.6], [ngon(r * 0.78, r * 0.78), y1]]), M.stone));
  tickRing(g, M, r * 1.12, y0 + (y1 - y0) * 0.42, 0.022, spin, 0.12);
  g.add(lit(new THREE.SphereGeometry(r * 0.13, 8, 6), M.sun, 0, y0 - 0.01, 0));
  g.add(lit(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.012, 14), M.warm, 0, 0.012, 0));
}
/** 바늘 머리: 돌 목 위의 놋쇠 고리와, 그 안을 지르는 세모 바늘. 얼굴 자리에는 가는 빛 틈 */
function gnomonHead(g: THREE.Object3D, M: MM, x: number, y: number, r: number): void {
  g.add(mesh(new THREE.CylinderGeometry(r * 0.38, r * 0.5, r * 0.7, 8), M.shade, x, y - r * 0.95, 0));
  g.add(mesh(hull([[ngon(r * 0.55, r * 0.5), y - r * 0.7], [ngon(r * 0.78, r * 0.68), y], [ngon(r * 0.5, r * 0.42), y + r * 0.62]]), M.stone, x, 0, 0));
  g.add(lit(new THREE.BoxGeometry(r * 0.08, r * 0.95, r * 0.13), M.sun, x + r * 0.72, y - r * 0.02, 0));
  // 세모 바늘: 뒤에서 앞 위로 솟는다
  const sh = new THREE.Shape([[-1.15, 0.05], [0.55, 0.42], [0.95, 1.75]].map(([a, b]) => new THREE.Vector2(a * r, b * r)));
  g.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: r * 0.16, bevelEnabled: false }).translate(0, 0, -r * 0.08), M.brass, x - r * 0.1, y, 0));
  ring(g, V(x, y + r * 0.42, 0), AY, r * 1.12, M.brass, r * 0.1, 18);
}
/** 두 마디 돌 팔 + 놋쇠 관절 */
function arm(g: THREE.Object3D, M: MM, S: THREE.Vector3, H: THREE.Vector3, L: number, pole: THREE.Vector3, w: number): void {
  const el = joint(S, H, L, L, pole), [a0, a1] = cut(S, el, 0.012), [b0, b1] = cut(el, H, 0.012);
  strut(g, a0, a1, seg(w), w * 1.6, M.stone, AZ); strut(g, b0, b1, seg(w * 1.1, 0.9), w * 1.8, M.stone, AZ);
  g.add(mesh(new THREE.SphereGeometry(w * 0.85, 8, 6), M.brass, el.x, el.y, el.z));
  g.add(mesh(new THREE.BoxGeometry(w * 1.9, w * 1.7, w * 1.9), M.dark, H.x, H.y, H.z));
}
/** 가슴: 깎은 돌 몸통 + 놋쇠 목테 · 허리테 + 앞에 드리운 붉은 띠 */
function chest(up: THREE.Object3D, M: MM, y: number, h: number, rx: number, rz: number): void {
  up.add(mesh(hull([[ngon(rx * 0.7, rz * 0.68), y], [ngon(rx * 0.95, rz * 0.9), y + h * 0.45], [ngon(rx, rz), y + h * 0.78], [ngon(rx * 0.62, rz * 0.6), y + h]]), M.stone));
  ring(up, V(0, y + 0.02, 0), AY, (rx + rz) * 0.36, M.brass, 0.022, 16);
  ring(up, V(0, y + h * 0.97, 0), AY, (rx + rz) * 0.33, M.brass, 0.024, 16);
  up.add(mesh(hull([[[[rx * 0.9, 0.05], [rx * 1.02, 0], [rx * 0.9, -0.05]], y + h * 0.7, 1], [[[rx * 0.86, 0.07], [rx * 1.05, 0], [rx * 0.86, -0.07]], y - 0.02, 1], [[[rx * 0.9, 0.1], [rx * 1.15, 0], [rx * 0.9, -0.1]], y - 0.26, 1]]), M.cloth));
}

/** 해시계 판 (앞 = +x 를 보는 원판): 돌 원판 + 놋쇠 테 · 눈금 + 튀어나온 바늘 + 빛나는 시각선 하나 */
function dialPlate(g: THREE.Object3D, M: MM, r: number, hand: number): void {
  g.add(mesh(new THREE.CylinderGeometry(r, r * 0.95, 0.06, 20).rotateZ(-Math.PI / 2), M.stone));
  ring(g, V(0.01, 0, 0), AX, r, M.brass, 0.042, 26); ring(g, V(0.035, 0, 0), AX, r * 0.62, M.brass, 0.016, 22);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, L = i % 3 ? 0.07 : 0.12, b = mesh(new THREE.BoxGeometry(0.018, L, 0.022), M.brass, 0.038, Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); b.rotation.x = a; g.add(b); }
  const h = lit(new THREE.BoxGeometry(0.014, r * 0.74, 0.045), M.sun, 0.045, Math.cos(hand) * r * 0.4, Math.sin(hand) * r * 0.4); h.rotation.x = hand; g.add(h);
  const sh = new THREE.Shape([new THREE.Vector2(0, -r * 0.3), new THREE.Vector2(0, r * 0.45), new THREE.Vector2(r * 0.42, r * 0.45)]);
  g.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }).translate(0.03, 0, -0.015), M.brass));
}

/** 볕막이: 왼팔의 해시계 판을 앞세우고 오른손 놋쇠 곤봉을 내려친다 */
function ward(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph); ph = k.ph;
  const mv = ph >= 0, bob = mv ? Math.sin(ph * TAU) * 0.03 : 0;
  const up = new THREE.Group(); up.position.set(k.n(0, -0.07, 0.15) * (k.on ? k.lunge : 1), bob, 0); up.rotation.z = k.n(mv ? -0.08 : 0, 0.12, -0.2); up.rotation.y = k.n(0, 0.35, -0.3); g.add(up);
  base(up, M, 0.27, 0.2, 0.56, mv ? ph * TAU : 0.1);
  chest(up, M, 0.56, 0.48, 0.21, 0.27);
  gnomonHead(up, M, 0.02, 1.2, 0.12);
  for (const s of [-1, 1]) { up.add(mesh(hull([[ngon(0.13, 0.12), -0.04], [ngon(0.12, 0.11), 0.04], [ngon(0.06, 0.05), 0.09]]), M.shade, 0, 0.96, s * 0.29)); ring(up, V(0, 0.93, s * 0.29), AY, 0.125, M.brass, 0.016, 12); }
  const P = new THREE.Group(); P.position.copy(k.v(V(0.4, 0.74, 0.13), V(0.36, 0.76, 0.2), V(0.4, 0.68, 0.28))); P.rotation.y = k.n(-0.12, -0.35, -0.55); up.add(P);
  dialPlate(P, M, 0.36, mv ? ph * TAU : 0.6);
  arm(up, M, V(0, 0.93, 0.28), P.position.clone().add(V(-0.07, 0, 0.02)), 0.24, V(0, -1, 0.6), 0.042);
  const H = k.v(V(0.24, 0.66, -0.38), V(-0.1, 1.24, -0.4), V(0.5, 0.66, -0.2)), dir = k.v(V(0.35, 0.94, -0.05), V(-0.5, 0.86, -0.1), V(0.88, -0.34, 0.32)).normalize();
  arm(up, M, V(0, 0.93, -0.28), H, 0.24, V(-0.4, -0.6, -1), 0.042);
  const tip = H.clone().addScaledVector(dir, 0.42);
  rod(up, H.clone().addScaledVector(dir, -0.12), tip, 0.02, 0.02, M.dark, 6);
  up.add(aim(mesh(new THREE.CylinderGeometry(0.085, 0.06, 0.15, 8), M.brass), tip, dir));
  up.add(lit(new THREE.SphereGeometry(0.05, 8, 6), M.sun, tip.x + dir.x * 0.09, tip.y + dir.y * 0.09, tip.z + dir.z * 0.09));
  return g;
}

/** 볕살 사수: 두 손으로 볼록 유리 고리를 가슴 앞에 들고, 등 뒤의 작은 해에서 온 빛을 모아 쏜다 */
function archer(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph); ph = k.ph;
  const mv = ph >= 0, bob = mv ? Math.sin(ph * TAU) * 0.035 : 0;
  const up = new THREE.Group(); up.position.set(k.n(0, 0.03, -0.07), bob, 0); up.rotation.z = k.n(mv ? -0.1 : 0, -0.03, 0.1); g.add(up);
  base(up, M, 0.21, 0.22, 0.62, mv ? -ph * TAU : 0.2);
  chest(up, M, 0.62, 0.42, 0.15, 0.2);
  gnomonHead(up, M, 0.02, 1.2, 0.105);
  // 유리 고리: 앞을 보는 큰 고리, 안에 볼록 유리, 밖에 작은 눈금 고리가 엇갈려 돈다
  const L = new THREE.Group(); L.position.copy(k.v(V(0.36, 0.86, 0), V(0.3, 0.98, 0), V(0.46, 0.96, 0), V(0.38, 0.95, 0))); L.rotation.z = k.n(0.25, 0.05, 0); up.add(L);
  const gl = k.n(0.75, 1.1, 0.95);
  ring(L, V(0, 0, 0), AX, 0.23, M.brass, 0.034, 24);
  L.add(lit(new THREE.SphereGeometry(0.2, 14, 10).scale(0.22 * gl, 1, 1), kitMat(new THREE.MeshBasicMaterial({ color: 0xffd888, transparent: true, opacity: 0.5, depthWrite: false })), 0, 0, 0));
  L.add(lit(new THREE.SphereGeometry(0.07 * gl, 8, 6), M.sun, 0, 0, 0));
  const O = new THREE.Group(); O.rotation.set(mv ? ph * TAU : 0.5, 0.5, 0); L.add(O); ring(O, V(0, 0, 0), AX, 0.29, M.brass, 0.014, 24);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; O.add(mesh(new THREE.BoxGeometry(0.03, 0.06, 0.03), M.brass, 0, Math.cos(a) * 0.29, Math.sin(a) * 0.29)); }
  for (const s of [-1, 1]) {
    up.add(mesh(hull([[ngon(0.09, 0.08), -0.03], [ngon(0.085, 0.075), 0.03], [ngon(0.04, 0.035), 0.07]]), M.shade, 0, 0.97, s * 0.215));
    arm(up, M, V(0, 0.95, s * 0.21), L.position.clone().add(V(-0.02, -0.04, s * 0.25)), 0.21, V(-0.2, -1, s * 0.9), 0.032);
  }
  // 등 뒤의 작은 해: 놋쇠 받침대에 걸려 있다
  rod(up, V(-0.12, 0.8, 0), V(-0.3, 1.12, 0), 0.016, 0.016, M.dark, 5);
  up.add(lit(new THREE.IcosahedronGeometry(0.085 * k.n(1, 1.35, 0.75), 1), M.sun, -0.32, 1.2, 0)); ring(up, V(-0.32, 1.2, 0), AZ, 0.13, M.brass, 0.016, 18);
  return g;
}

/** 떠도는 해바늘: 땅에서 떠 있는 흰 돌기둥. 도는 눈금 고리 둘, 꼭대기의 해. 칠 때 기둥째 앞으로 기울어 빛을 쏟는다 */
function needle(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), k = strikeOf(ph); ph = k.ph;
  const mv = ph >= 0, bob = mv ? Math.sin(ph * TAU) * 0.05 : 0, a = mv ? ph * TAU : 0.15;
  const up = new THREE.Group(); up.position.set(k.n(0, -0.1, 0.12), 0.16 + bob, 0); up.rotation.z = k.n(mv ? -0.06 : 0, 0.14, -0.3); g.add(up);
  const Q = (r: number): P2[] => [[r, 0], [r * 0.3, r * 0.92], [-r * 0.85, r * 0.7], [-r * 0.85, -r * 0.7], [r * 0.3, -r * 0.92]];
  // 기둥: 아래는 뾰족한 뿌리, 가운데가 가장 굵고 위로 갈수록 가늘다
  up.add(mesh(hull([[Q(0.03), 0], [Q(0.24), 0.42], [Q(0.3), 0.62]]), M.shade));
  up.add(mesh(hull([[Q(0.32), 0.64], [Q(0.29), 1.05], [Q(0.22), 1.62], [Q(0.17), 1.86]]), M.stone));
  for (const [y, r] of [[0.63, 0.31], [1.06, 0.29], [1.63, 0.225]] as const) up.add(mesh(hull([[Q(r * 1.12), y - 0.03], [Q(r * 1.12), y + 0.03]]), M.brass));
  // 앞면의 세로 빛 틈과 눈금
  const sl = lit(new THREE.BoxGeometry(0.03, 0.74, 0.05), M.sun, 0.292, 1.33, 0); sl.rotation.z = 0.12; up.add(sl);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) up.add(mesh(new THREE.BoxGeometry(0.03, 0.018, 0.075), M.brass, 0.262 - i * 0.017, 1.1 + i * 0.12, s * 0.075));
  // 꼭대기: 세모 바늘과 해
  const sh = new THREE.Shape([new THREE.Vector2(-0.16, 0), new THREE.Vector2(0.17, 0), new THREE.Vector2(0.24, 0.36)]);
  up.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }).translate(0, 0, -0.025), M.brass, 0, 1.86, 0));
  up.add(lit(new THREE.IcosahedronGeometry(0.11 * k.n(1, 1.4, 1.1), 1), M.sun, 0.27, 2.3, 0)); ring(up, V(0.27, 2.3, 0), AY, 0.17, M.brass, 0.018, 18);
  // 네 귀의 돌 날개(놋쇠 모서리) · 가운데 띠에서 늘어진 붉은 천 두 장 · 앞면의 작은 눈금판
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group(); f.rotation.y = Math.PI / 4 + i * Math.PI / 2; up.add(f);
    f.add(mesh(prism([[0.2, 0.66], [0.5, 0.92], [0.53, 1.12], [0.3, 1.5], [0.18, 1.56]], 0.07, 0.015), M.shade));
    f.add(mesh(prism([[0.49, 0.9], [0.54, 0.92], [0.57, 1.13], [0.33, 1.53], [0.29, 1.5], [0.52, 1.11]], 0.095, 0.008), M.brass));
  }
  for (const s of [-1, 1]) { const c = mesh(prism([[-0.09, 0], [0.09, 0], [0.1, -0.5], [0, -0.62], [-0.1, -0.5]], 0.02, 0.004), M.cloth, -0.03, 1.6, s * 0.235); c.rotation.x = -s * 0.14; up.add(c); }
  { const d = new THREE.Group(); d.position.set(0.36, 0.86, 0); d.rotation.z = -0.12; up.add(d);
    d.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 20).rotateZ(-Math.PI / 2), M.stone)); ring(d, V(0.02, 0, 0), AX, 0.2, M.brass, 0.02, 24);
    for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, b = mesh(new THREE.BoxGeometry(0.02, i % 3 ? 0.03 : 0.055, 0.016), M.dark, 0.035, Math.cos(q) * 0.15, Math.sin(q) * 0.15); b.rotation.x = q; d.add(b); }
    const h = lit(new THREE.BoxGeometry(0.02, 0.16, 0.022).translate(0, 0.07, 0), M.sun, 0.045, 0, 0); h.rotation.x = -a * 4; d.add(h); }
  // 뿌리 둘레를 천천히 도는 받침돌 여섯 조각
  for (let i = 0; i < 6; i++) { const w = new THREE.Group(); w.rotation.y = i / 6 * TAU + (mv ? -ph * TAU : 0); g.add(w); w.add(mesh(prism([[0.34, 0.1], [0.54, 0.13], [0.5, 0.26], [0.37, 0.3]], 0.24, 0.02), i % 2 ? M.shade : M.stone)); }
  // 도는 고리 둘 + 고리에 매달린 추
  tickRing(up, M, 0.62, 0.86, 0.036, a, 0.1); const R2 = tickRing(up, M, 0.44, 1.36, 0.026, -a, -0.16);
  for (let i = 0; i < 3; i++) { const q = i / 3 * TAU; R2.add(mesh(new THREE.OctahedronGeometry(0.06, 0), M.dark, Math.cos(q) * 0.44, -0.09, Math.sin(q) * 0.44)); }
  g.add(lit(new THREE.CylinderGeometry(0.3, 0.3, 0.014, 18), M.warm, 0, 0.012, 0));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { md_ward: ward, md_archer: archer, md_needle: needle };
