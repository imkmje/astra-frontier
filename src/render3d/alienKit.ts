/**
 * 5.65 외계 생물 뼈대. 지구 동물의 틀(네 발·목·주둥이)도 벌레의 틀(더듬이·겹눈·가는 여섯 다리)도 쓰지 않는다.
 * 몸: runner(두 다리 + 땅을 짚는 낫 팔) · column(두 다리와 꼬리로 선 기둥) · hulk(거대한 앞기둥 둘) · tripod(세 다리 탑)
 * · 5.70 strider(높은 두 다리) · gulper(통째로 입) · slither(다리 없이 미끄러짐).
 * 머리와 등은 부르는 쪽에서 h·b 에 붙인다. 앞이 +x, 위가 +y. 자세가 바뀌어도 부품·꼭짓점 수는 같다.
 */
import * as THREE from 'three';
import { glowMat, idlePhase } from './frontierModels';
import { strikeOf, type Strike } from './strike';
import { TAU, V, hullX, joint, kitMat, lit, mesh, ngon, step } from './shapeKit';
import { hideMat } from './beastKit';

type V3 = THREE.Vector3;
export interface AlienMats { shell: THREE.Material; rim: THREE.Material; flesh: THREE.Material; dark: THREE.Material; blade: THREE.Material; tip: THREE.Material; glow: THREE.Material }
export const alienMats = (shell: number, rim: number, flesh: number, dark: number, blade: number, glow: number, k = 1.5): AlienMats => {
  const bl = hideMat(blade, 0.35); bl.userData.noPanels = true; /* 뼈 칼날은 매끈하게 */ return { shell: hideMat(shell, 0.3, 0.15), rim: hideMat(rim, 0.42, 0.1), flesh: hideMat(flesh, 0.55), dark: hideMat(dark, 0.62), blade: bl, tip: bl, glow: kitMat(glowMat(glow, k)) };
};
const geo = (P: number[]) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.computeVertexNormals(); return G; };
const put = (P: number[], ...v: V3[]) => { for (const q of v) P.push(q.x, q.y, q.z); };
/** 점들을 부드럽게 잇는 살: 마디에 공을 붙이지 않고 굵기만 이어서 바꾼다 */
export function flesh(g: THREE.Object3D, pts: V3[], r: number[], m: THREE.Material, sides = 6, sub = 2): void {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n = (pts.length - 1) * sub, rings: V3[][] = []; let N: V3 | null = null;
  for (let i = 0; i <= n; i++) {
    const u = i / n, d = c.getTangent(u), t = u * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(t)), f = t - j, s = f * f * (3 - 2 * f), R = Math.max(0.003, r[j] + (r[j + 1] - r[j]) * s);
    N = (N ?? (Math.abs(d.z) > 0.85 ? V(0, 1, 0) : V(0, 0, 1))).clone(); N.addScaledVector(d, -N.dot(d)).normalize(); const B = d.clone().cross(N), o = c.getPoint(u);
    rings.push(Array.from({ length: sides }, (_, q) => { const a = (q / sides) * TAU; return o.clone().addScaledVector(N!, Math.cos(a) * R).addScaledVector(B, Math.sin(a) * R); }));
  }
  const P: number[] = []; for (let i = 0; i < n; i++) for (let q = 0; q < sides; q++) { const w = (q + 1) % sides, [a, b, e, f] = [rings[i][q], rings[i][w], rings[i + 1][q], rings[i + 1][w]]; put(P, a, b, e, b, f, e); }
  g.add(mesh(geo(P), m));
}
/** 납작하고 휘어진 낫. 뿌리 절반은 root, 끝 절반은 tip 재질 (끝이 결정이거나 뼈) */
export function scythe(g: THREE.Object3D, p: V3[], w: number, root: THREE.Material, tip: THREE.Material = root, thick = 0.3): void {
  const c = new THREE.CatmullRomCurve3(p, false, 'centripetal'), n = 5, ring = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, o = c.getPoint(u), d = c.getTangent(u), s = Math.abs(d.z) > 0.9 ? V(1, 0, 0) : V(0, 0, 1); s.addScaledVector(d, -s.dot(d)).normalize(); const up = s.clone().cross(d), k = w * Math.pow(1 - u, 0.7) + 0.004; return [o.clone().addScaledVector(up, k), o.clone().addScaledVector(s, k * thick), o.clone().addScaledVector(up, -k * 0.8), o.clone().addScaledVector(s, -k * thick)]; });
  for (const [a, b, m] of [[0, 2, root], [2, n, tip]] as const) { const P: number[] = []; for (let i = a; i < b; i++) for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; put(P, ring[i][j], ring[i][k], ring[i + 1][j], ring[i][k], ring[i + 1][k], ring[i + 1][j]); } g.add(mesh(geo(P), m)); }
}
/** 껍질판: 앞으로 갈수록 뾰족해지는 덮개. 테두리(rim)가 한 겹 드러난다 */
export function plate(g: THREE.Object3D, x: number, y: number, z: number, sx: number, sy: number, sz: number, rz: number, m: THREE.Material, rim?: THREE.Material, ry = 0): void {
  const shape = (k: number, e: number) => { const G = new THREE.SphereGeometry(1, 10, 3, 0, TAU, 0, 1.5), a = G.attributes.position; for (let i = 0; i < a.count; i++) { const X = a.getX(i); a.setXYZ(i, X * (X > 0 ? 1.3 : 1) * sx * k, a.getY(i) * sy * k - e, a.getZ(i) * (X > 0 ? 1 - 0.55 * X * X : 1) * sz * k); } G.computeVertexNormals(); return G; };
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(0, ry, rz); g.add(o); o.add(mesh(shape(1, 0), m)); if (rim) o.add(mesh(shape(1.05, sy * 0.13), rim));
}
/** 두 짝 턱: 좌우로 벌어지는 큰 덫. n 개의 이빨 */
export function trap(h: THREE.Object3D, x: number, open: number, len: number, w: number, m: AlienMats, n = 3, tilt = 0): void {
  for (const s of [-1, 1]) { const j = new THREE.Group(); j.position.set(x, 0, s * w * 0.5); j.rotation.set(s * tilt, -s * open, 0); h.add(j); scythe(j, [V(-0.05, 0, 0), V(len * 0.4, 0, s * w * 0.9), V(len, 0, 0)], len * 0.2, m.shell, m.blade, 0.45);
    for (let i = 0; i < n; i++) { const u = 0.35 + i * 0.5 / n; j.add(mesh(new THREE.ConeGeometry(len * 0.05, len * 0.3, 4).rotateX(-s * Math.PI / 2), m.blade, len * u, 0, s * (w * 0.72 * Math.sin(u * Math.PI) - len * 0.12))); } }
}
/** 둥근 입: 이빨 고리 속의 빛 */
export function ringMaw(b: THREE.Object3D, x: number, y: number, r: number, m: AlienMats, n = 8): void {
  b.add(lit(new THREE.SphereGeometry(1, 8, 5).scale(r * 0.4, r, r), m.glow, x, y, 0)); b.add(mesh(new THREE.TorusGeometry(r * 1.15, r * 0.3, 5, 12).rotateY(Math.PI / 2), m.rim, x, y, 0));
  for (let i = 0; i < n; i++) { const t = (i / n) * TAU; b.add(mesh(new THREE.ConeGeometry(r * 0.15, r * 0.75, 4).rotateX(Math.PI + t), m.blade, x + r * 0.35, y + Math.cos(t) * r * 0.85, Math.sin(t) * r * 0.85)); }
}
/** 굴뚝: 껍질 관 끝에서 빛이 샌다 */
export function vent(b: THREE.Object3D, at: V3, dir: V3, len: number, r: number, m: AlienMats): void {
  const e = at.clone().addScaledVector(dir.clone().normalize(), len); flesh(b, [at, at.clone().lerp(e, 0.5).add(V(-len * 0.08, 0, 0)), e], [r * 1.35, r * 0.85, r], m.rim, 7, 1); const o = lit(new THREE.IcosahedronGeometry(r * 0.8, 0), m.glow, e.x, e.y, e.z); b.add(o);
}
/** 이마까지 덮는 눈 없는 투구머리. 뒤로 갈라진 뿔(back)과 좌우로 벌어지는 턱 */
export function crest(h: THREE.Object3D, k: Strike, m: AlienMats, back = 0.6, r = 0.17, jaw = 0.4): void {
  h.add(mesh(hullX([[ngon(6, r * 0.25, r * 0.15), r * 2, 1, -r * 0.1], [ngon(6, r, r * 0.55), r * 0.6, 1, r * 0.3], [ngon(6, r * 0.8, r * 0.4), -r * 1.4, 1, r * 0.8]]), m.shell));
  if (back) for (const s of [-1, 1]) scythe(h, [V(-r, r * 0.8, s * r * 0.5), V(-back * 0.6, r * 1.7, s * r), V(-back - r, r * 1.4, s * r * 1.2)], r * 0.42, m.shell, m.tip);
  h.add(lit(new THREE.BoxGeometry(r * 1.8, r * 0.15, r * 1.25), m.glow, r * 0.45, 0, 0)); if (jaw) trap(h, 0, k.n(0.1, 0.75, 0), jaw, r, m, 0);
}

export interface Alien { g: THREE.Group; b: THREE.Group; h: THREE.Group; k: Strike; a: number; br: number; top: V3 }
const pose = (ph0: number) => { const k = strikeOf(ph0), ph = k.ph, walk = ph >= 0 && ph < 1, id = idlePhase(ph0); return { k, ph, walk, a: walk ? ph * TAU : 0, br: id >= 0 ? Math.sin(id) : 0 }; };
const claw = (g: THREE.Object3D, t: V3, r: number, m: THREE.Material) => { for (const q of [-0.45, 0.45]) g.add(mesh(new THREE.ConeGeometry(r * 0.32, r * 1.9, 4).rotateZ(-Math.PI / 2).rotateY(-q), m, t.x + r * 0.7, t.y, t.z + q * r)); };

/** 달리는 몸. arm 낫 길이 · bulk 몸 굵기 · tail 꼬리 길이. 걸음 0.6 ÷ 0.5 */
export function runner(ph0: number, m: AlienMats, o: { arm?: number; bulk?: number; tail?: number; lite?: boolean; y?: number } = {}): Alien {
  const { k, ph, a, br, walk } = pose(ph0), g = new THREE.Group(), A = o.arm ?? 1, B = o.bulk ?? 1, T = o.tail ?? 1, n = o.lite ? 4 : 6, sub = o.lite ? 1 : 2;
  const dx = k.n(0, -0.16, 0.3), y = (o.y ?? 0.52) + (walk ? 0.05 * Math.cos(a * 2) : 0) + br * 0.02;
  for (const s of [-1, 1]) {
    const [px, up] = step(ph, s > 0 ? 0 : 0.5, 0.6, 0.18, 0.5), hip = V(-0.22 + dx, y + 0.02, s * 0.14 * B), toe = V(-0.12 + px, up + 0.04, s * 0.27), hock = V(toe.x - 0.27, toe.y + 0.28, s * 0.28), kn = joint(hip, hock, 0.3, 0.26, V(1, 0.4, s * 0.5));
    flesh(g, [hip, kn, hock, toe], [0.14 * B, 0.115 * B, 0.05, 0.035], m.flesh, n, sub); if (o.lite) g.add(mesh(new THREE.ConeGeometry(0.05, 0.2, 4).rotateZ(-Math.PI / 2), m.blade, toe.x + 0.07, toe.y, toe.z)); else claw(g, toe, 0.1, m.blade);
    const [qx, qu] = step(ph, s > 0 ? 0.55 : 0.05, 0.6, 0.14, 0.5), sh = V(0.2 + dx, y + 0.08, s * 0.16 * B), el = V(0.18 + dx + k.n(qx * 0.4, -0.12, 0.3), y + k.n(0.3, 0.56, 0.3) * A, s * 0.33), tip = V(k.n(0.55 + qx, 0.3, 1.0 + 0.1 * A), k.n(0.03 + qu, y + 0.62 * A, 0.1), s * k.n(0.3, 0.42, 0.14));
    flesh(g, [sh, el], [0.1 * B, 0.055], m.flesh, n, sub); scythe(g, [el.clone().add(V(-0.05, 0.03, 0)), el.clone().lerp(tip, 0.45).add(V(k.n(0.15, 0.06, 0.16), k.n(0.08, 0.04, 0.12), 0)), tip], 0.09 * (0.6 + 0.4 * A), m.shell, m.tip);
  }
  const b = new THREE.Group(); b.position.set(dx, y, 0); b.rotation.z = k.n(-0.08, 0.22, -0.24); g.add(b); const w = Math.sin(a) * 0.06 + br * 0.03;
  flesh(b, [V(-0.5 - 0.5 * T, 0.22 + 0.24 * T, w * 1.6), V(-0.55, 0.16, w), V(-0.2, 0.05, 0), V(0.14, 0.03, 0), V(0.38, 0.02, 0)], [0.008, 0.07 * B, 0.18 * B, 0.2 * B, 0.1 * B], m.flesh, o.lite ? 5 : 8, sub);
  const h = new THREE.Group(); h.position.set(0.38, 0.05, 0); h.rotation.z = k.n(0.08 + br * 0.06, 0.34, -0.12); b.add(h);
  return { g, b, h, k, a, br, top: V(-0.04, 0.18 * B, 0) };
}
/** 기둥 몸. tall 키 · fat 굵기 · lean 공격 때 젖히는 정도. 걸음 0.42 ÷ 0.6. c = 기둥의 점들(전장 좌표) */
export function column(ph0: number, m: AlienMats, o: { tall?: number; fat?: number; lean?: number; tail?: number; plates?: number } = {}): Alien & { c: V3[]; y: number } {
  const { k, ph, a, br, walk } = pose(ph0), g = new THREE.Group(), H = o.tall ?? 1, F = o.fat ?? 1, T = o.tail ?? 1, y = 0.62 + (walk ? 0.03 * Math.cos(a * 2) : 0) + br * 0.015;
  for (const s of [-1, 1]) { const [px, up] = step(ph, s > 0 ? 0 : 0.5, 0.42, 0.13, 0.6), hip = V(-0.02, y, s * 0.2 * F), toe = V(0.16 + px, up + 0.05, s * 0.42), hock = V(toe.x - 0.25, toe.y + 0.24, s * 0.44), kn = joint(hip, hock, 0.34, 0.32, V(1, 0.3, s));
    flesh(g, [hip, kn, hock, toe], [0.2 * F, 0.17 * F, 0.08, 0.06], m.flesh, 6); claw(g, toe, 0.14, m.blade); scythe(g, [kn.clone().add(V(0.02, -0.02, s * 0.06)), kn.clone().add(V(0, 0.18, s * 0.14)), kn.clone().add(V(-0.14, 0.4, s * 0.16))], 0.08, m.shell); }
  const w = 0.12 * Math.sin(a) + 0.04 * br; flesh(g, [V(0, y + 0.08, 0), V(-0.48, 0.34, w * 0.4), V(-0.48 - 0.44 * T, 0.22, w), V(-0.48 - 0.84 * T, 0.2, w * 0.4), V(-0.48 - 1.1 * T, 0.3, -w)], [0.27 * F, 0.22 * F, 0.15 * F, 0.08, 0.008], m.dark, 7);
  const L = k.n(0.03 * br, -0.24, 0.3) * (o.lean ?? 1), c = [V(-0.02, y - 0.12, 0), V(-0.1 + L * 0.4, y + 0.42 * H, 0), V(0.08 + L, y + 0.84 * H, 0), V(0.34 + L * 1.4, y + 1.06 * H - Math.max(0, L) * 0.4, 0)];
  flesh(g, c, [0.3 * F, 0.27 * F, 0.19 * F, 0.13 * F], m.flesh, 8); const curve = new THREE.CatmullRomCurve3(c, false, 'centripetal'), n = o.plates ?? 5;
  for (let i = 0; i < n; i++) { const u = 0.14 + i * 0.7 / n, p = curve.getPoint(u), d = curve.getTangent(u); plate(g, p.x - d.y * 0.13 * F, p.y + d.x * 0.13 * F, 0, 0.28 * F, 0.17 * F, (0.32 - i * 0.025) * F, Math.atan2(d.y, d.x), m.shell); }
  const h = new THREE.Group(); h.position.copy(c[3]); h.rotation.z = k.n(-0.12 + br * 0.05, 0.35, -0.35); g.add(h);
  const b = new THREE.Group(); b.position.copy(c[1]); b.rotation.z = -L * 0.6; g.add(b);
  return { g, b, h, k, a, br, c, y, top: V(-0.2 * F, 0.1, 0) };
}
/** 거구. arm 'blade' 낫 기둥 · 'club' 뭉툭한 기둥 · 'spade' 넓적한 삽손. low 몸을 낮추는 정도. 걸음 0.6 ÷ 0.64 */
export function hulk(ph0: number, m: AlienMats, o: { arm?: 'blade' | 'club' | 'spade'; y?: number; wide?: number; elbow?: number } = {}): Alien {
  const { k, ph, a, br, walk } = pose(ph0), g = new THREE.Group(), y = (o.y ?? 1.05) + (walk ? 0.03 * Math.cos(a * 2) : 0) + br * 0.025, dx = k.n(0, -0.16, 0.24), W = o.wide ?? 1, E = o.elbow ?? 1, S = y / 1.05;
  for (const s of [-1, 1]) {
    const [px, up] = step(ph, s > 0 ? 0.35 : 0.85, 0.6, 0.12, 0.64), hip = V(-0.68 + dx * 0.4, y - 0.12, s * 0.28 * W), toe = V(-0.78 + px, up + 0.08, s * 0.48 * W), kn = joint(hip, toe, 0.5 * S, 0.48 * S, V(1, 0, s * 0.6));
    flesh(g, [hip, kn, toe], [0.28, 0.22, 0.12], m.flesh, 7); g.add(mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.14, 6), m.shell, toe.x, toe.y, toe.z));
    const [qx, qu] = step(ph, s > 0 ? 0 : 0.5, 0.6, 0.2, 0.64), sh = V(0.24 + dx, y + 0.1, s * 0.4 * W), el = V(0.4 + dx + k.n(qx * 0.3, 0, 0.3), y + k.n(0.5, 0.9, 0.42) * E, s * 0.86 * W), tip = V(k.n(0.7 + qx, 0.55, 1.4), k.n(0.03 + qu, 0.95 * S, 0.05), s * k.n(0.82, 1.05, 0.6) * W);
    if (o.arm === 'club') { const e2 = el.clone().lerp(tip, 0.5).add(V(0.08, -0.02, s * 0.06)), f = tip.clone().add(V(0, 0.16, 0)); flesh(g, [sh, el, e2, f], [0.32, 0.25, 0.2, 0.25], m.flesh, 8); g.add(mesh(new THREE.CylinderGeometry(0.26, 0.31, 0.22, 7), m.shell, f.x, f.y - 0.06, f.z)); for (const q of [-0.6, 0, 0.6]) g.add(mesh(new THREE.ConeGeometry(0.08, 0.3, 4).rotateZ(-Math.PI / 2 - 0.2).rotateY(-q), m.blade, f.x + 0.32 * Math.cos(q), f.y - 0.08, f.z + 0.3 * Math.sin(q))); }
    else if (o.arm === 'spade') { // 바위를 파는 넓적한 돌 삽손
      const w = el.clone().lerp(tip, 0.55).add(V(0.02, 0.02, 0)); flesh(g, [sh, el, w], [0.33, 0.27, 0.2], m.flesh, 8); const q = new THREE.Group(); q.position.copy(w); q.rotation.set(s * -0.15, 0, Math.atan2(tip.y - w.y, tip.x - w.x)); g.add(q); const L = w.distanceTo(tip);
      q.add(mesh(new THREE.IcosahedronGeometry(1, 1).scale(L * 0.62, 0.15, 0.4), m.shell, L * 0.42, 0, 0)); for (const z of [-0.26, 0, 0.26]) scythe(q, [V(L * 0.6, 0, z), V(L * 0.92, 0.03, z * 1.15), V(L * 1.12 - Math.abs(z) * 0.3, -0.02, z * 1.1)], 0.1, m.blade, m.blade, 0.8);
    } else { flesh(g, [sh, sh.clone().lerp(el, 0.6).add(V(-0.05, 0.08, 0)), el], [0.34, 0.27, 0.2], m.flesh, 8); scythe(g, [el.clone().add(V(-0.12, 0.1, 0)), el.clone().lerp(tip, 0.4).add(V(0.24, 0.08, s * 0.05)), tip], 0.32, m.shell, m.tip, 0.34); }
    plate(g, el.x - 0.04, el.y - 0.02, el.z, 0.32, 0.3, 0.3, 0.5, m.shell, m.rim, -s * 0.5);
  }
  const b = new THREE.Group(); b.position.set(dx, y, 0); b.rotation.z = k.n(0.03, 0.16, -0.14); g.add(b);
  flesh(b, [V(-1.25, -0.16, 0), V(-0.72, 0, 0), V(-0.1, 0.08, 0), V(0.4, 0.05, 0), V(0.8, -0.02, 0)], [0.06, 0.42, 0.56, 0.46, 0.24], m.flesh, 9);
  const h = new THREE.Group(); h.position.set(0.8, -0.02, 0); h.rotation.z = k.n(br * 0.04, 0.12, -0.12); b.add(h);
  return { g, b, h, k, a, br, top: V(-0.2, 0.55, 0) };
}
/** 세 다리 탑. 공격은 앞다리 하나를 치켜들었다가 앞으로 내리찍는다. slim 다리 가늘기 · y 몸 높이 · pace 보폭. 걸음 pace ÷ 0.7 */
export function tripod(ph0: number, m: AlienMats, o: { y?: number; slim?: number; span?: number; body?: number; spike?: number; pace?: number } = {}): Alien {
  const { k, ph, a, br, walk } = pose(ph0), g = new THREE.Group(), Y = o.y ?? 1.75, F = o.slim ?? 1, R = o.span ?? 1.35, D = o.body ?? 0.8, y = Y + (walk ? 0.04 * Math.cos(a * 3) : 0) + br * 0.035 + k.n(0, 0.2, -0.26) * (Y / 1.75), dx = k.n(0, -0.16, 0.28);
  for (let i = 0; i < 3; i++) { const t = ((i + 0.5) / 3) * TAU, d = V(Math.cos(t), 0, Math.sin(t)), [px, up] = step(ph, i / 3, o.pace ?? 0.7, 0.24 * ((o.pace ?? 0.7) / 0.7), 0.7), sl = i === 0 ? 1 : 0, hip = V(d.x * D * 0.35 + dx, y, d.z * D * 0.35), toe = V(d.x * R + px + sl * k.n(0, 0.1, 0.55), up + 0.07 + sl * k.n(0, 0.62 * Y, 0), d.z * R * (1 - sl * k.n(0, 0, 0.35))), kn = joint(hip, toe, 0.6 * Y, 0.78 * Y, V(d.x, 0.7, d.z));
    flesh(g, [hip, kn, kn.clone().lerp(toe, 0.55).addScaledVector(d, 0.05), toe], [0.42 * F, 0.32 * F, 0.19 * F, 0.12 * F], m.flesh, 8); plate(g, kn.x, kn.y - 0.03, kn.z, 0.4 * F, 0.36 * F, 0.38 * F, -0.4, m.shell, m.rim, -t); if (o.spike !== 0) scythe(g, [kn, kn.clone().add(V(d.x * 0.26, 0.42, d.z * 0.26)), kn.clone().add(V(d.x * 0.12, 0.95 * (o.spike ?? 1), d.z * 0.12))], 0.15 * F, m.shell, m.tip, 0.5);
    for (const q of [-0.7, 0, 0.7]) { const e = d.clone().applyAxisAngle(V(0, 1, 0), q); scythe(g, [toe, toe.clone().addScaledVector(e, 0.24 * F).add(V(0, 0.05, 0)), toe.clone().addScaledVector(e, 0.5 * F).setY(toe.y - 0.05)], 0.1 * F, m.blade, m.blade, 0.6); } }
  const b = new THREE.Group(); b.position.set(dx, y, 0); b.rotation.z = k.n(0, 0.12, -0.2); g.add(b);
  b.add(mesh(new THREE.IcosahedronGeometry(D, 1).scale(1, 0.78, 1), m.flesh)); flesh(b, [V(0, -0.4 * D, 0), V(0, -0.95 * D, 0), V(-0.05, Math.max(-1.55 * D, 0.35 - Y), 0.04 * Math.sin(a))], [0.55 * D, 0.32 * D, 0.01], m.dark, 8);
  const h = new THREE.Group(); h.position.set(D * 0.98, 0, 0); b.add(h);
  return { g, b, h, k, a, br, top: V(0, D * 0.6, 0) };
}
/** 높은 두 다리: 작은 몸을 긴 다리 위에 얹고 성큼성큼 걷는다. 팔은 아래로 늘어뜨린 칼. leg 키 · thin 가늘기 · arm 칼 길이(0 이면 없음). 걸음 0.7 ÷ 0.5 */
export function strider(ph0: number, m: AlienMats, o: { leg?: number; thin?: number; arm?: number } = {}): Alien {
  const { k, ph, a, br, walk } = pose(ph0), g = new THREE.Group(), H = o.leg ?? 1, F = o.thin ?? 1, A = o.arm ?? 1, dx = k.n(0, -0.16, 0.26), y = 1.02 * H + (walk ? 0.05 * Math.cos(a * 2) : 0) + br * 0.025 + k.n(0, 0.05, -0.16);
  for (const s of [-1, 1]) {
    const [px, up] = step(ph, s > 0 ? 0 : 0.5, 0.7, 0.24, 0.5), hip = V(-0.06 + dx, y, s * 0.13), toe = V(0.02 + px, up + 0.04, s * 0.2), hock = V(toe.x - 0.3, toe.y + 0.46 * H, s * 0.23), kn = joint(hip, hock, 0.42 * H, 0.4 * H, V(1, 0.2, s * 0.4));
    flesh(g, [hip, kn, hock, toe], [0.15 * F, 0.11 * F, 0.05 * F, 0.04 * F], m.flesh, 5); claw(g, toe, 0.1, m.blade); scythe(g, [hock.clone().add(V(0.03, -0.06, 0)), hock.clone().add(V(-0.1, 0.1, 0)), hock.clone().add(V(-0.2, 0.32, 0))], 0.06 * F, m.shell);
    if (A) { const sh = V(0.2 + dx, y + 0.1, s * 0.14), el = V(k.n(0.3, 0.02, 0.6) + dx, y + k.n(-0.16, 0.42, 0.08), s * k.n(0.32, 0.36, 0.22)), tip = V(k.n(0.46, 0.2, 1.22) + dx, y + k.n(-0.2 - 0.5 * A, 0.5 + 0.5 * A, -0.28), s * k.n(0.24, 0.36, 0.08)); flesh(g, [sh, el], [0.09 * F, 0.055 * F], m.flesh, 5, 1); scythe(g, [el, el.clone().lerp(tip, 0.45).add(V(k.n(0.1, -0.08, 0.06), k.n(0, 0.06, 0.12), 0)), tip], 0.1, m.shell, m.tip); }
  }
  const b = new THREE.Group(); b.position.set(dx, y, 0); b.rotation.z = k.n(0.1 + 0.03 * br, 0.3, -0.24); g.add(b);
  flesh(b, [V(-0.44, -0.02, 0), V(-0.2, 0.04, 0), V(0.08, 0.1, 0), V(0.3, 0.2, 0)], [0.05, 0.17 * F, 0.2 * F, 0.1 * F], m.flesh, 7);
  const h = new THREE.Group(); h.position.set(0.32, 0.22, 0); h.rotation.z = k.n(-0.12 + br * 0.05, 0.2, -0.05); b.add(h);
  return { g, b, h, k, a, br, top: V(-0.05, 0.2 * F, 0) };
}
/** 입 몸: 몸통이 통째로 위아래로 벌어지는 입이다. 굵은 두 발로 콩콩 뛴다. h 는 위턱(등), size 몸 크기. 걸음 0.44 ÷ 0.5 */
export function gulper(ph0: number, m: AlienMats, o: { size?: number; teeth?: number } = {}): Alien {
  const { k, ph, a, br, walk } = pose(ph0), g = new THREE.Group(), R = 0.4 * (o.size ?? 1), n = o.teeth ?? 4, dx = k.n(0, -0.16, 0.3), y = 0.52 + (walk ? 0.08 * Math.abs(Math.sin(a)) : 0) + br * 0.02 + k.n(0, -0.06, 0.12);
  for (const s of [-1, 1]) { const [px, up] = step(ph, s > 0 ? 0 : 0.5, 0.44, 0.16, 0.5), toe = V(0.04 + px, up + 0.05, s * 0.26), hip = V(-0.1 + dx, y - 0.06, s * 0.2), kn = V((hip.x + toe.x) / 2 + 0.1, (y + toe.y) * 0.52, s * 0.36); flesh(g, [hip, kn, toe], [0.17, 0.13, 0.09], m.flesh, 6); claw(g, toe, 0.12, m.blade); }
  const b = new THREE.Group(); b.position.set(dx - R * 0.7, y, 0); b.rotation.z = k.n(0.12 + 0.02 * br, 0.3, -0.1); g.add(b);
  const open = k.n(0.26 + 0.04 * br + (walk ? 0.05 * Math.cos(a * 2) : 0), 0.62, 0.05);
  b.add(lit(new THREE.IcosahedronGeometry(1, 1).scale(R * 0.62, R * 0.42, R * 0.62), m.glow, R * 0.55, 0, 0));
  const jaw = (up: number) => { const j = new THREE.Group(); j.rotation.z = up * open; b.add(j); const G = new THREE.SphereGeometry(1, 9, 4, 0, TAU, 0, Math.PI / 2).scale(R * 1.3, R * (up > 0 ? 0.95 : 0.7), R), p = G.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) > 0) p.setZ(i, p.getZ(i) * (1 - 0.35 * p.getX(i) / (R * 1.3))); if (up < 0) G.rotateX(Math.PI); G.computeVertexNormals(); j.add(mesh(G, up > 0 ? m.shell : m.flesh, R * 0.8, 0, 0));
    for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * 2.1; j.add(mesh(new THREE.ConeGeometry(R * 0.1, R * (up > 0 ? 0.42 : 0.34), 4).rotateX(up > 0 ? Math.PI : 0), m.blade, R * (0.8 + 1.2 * Math.cos(t)), -up * R * 0.13, R * 0.72 * Math.sin(t))); } return j; };
  const h = jaw(1); jaw(-1);
  return { g, b, h, k, a, br, top: V(R * 0.6, R * 0.95, 0) };
}
/** 미끄러지는 몸: 다리가 없다. 뒤는 바닥을 끌고 앞은 고리처럼 일으켜 세웠다가 내리꽂는다. rear 세운 높이 · len 끌리는 길이 · fat 굵기. c = 몸의 점들 */
export function slither(ph0: number, m: AlienMats, o: { rear?: number; len?: number; fat?: number } = {}): Alien & { c: V3[] } {
  const { k, a, br, walk } = pose(ph0), g = new THREE.Group(), E = o.rear ?? 1, L = o.len ?? 1, F = o.fat ?? 1, w = (i: number) => (walk ? 0.13 * Math.sin(a - i * 1.1) : 0.09 * Math.sin(i * 1.7)) + 0.02 * br * i, q = k.n(0, -0.26, 0.42);
  const c = [V(0.3 + q * 1.5, 0.92 * E + br * 0.03 + k.n(0, 0.12, -0.5 * E), 0), V(0.04 + q * 1.1, 1.0 * E + br * 0.025 + k.n(0, 0.08, -0.36 * E), w(0.4) * 0.4), V(-0.16 + q * 0.5, 0.56 * E, w(1) * 0.6), V(0.02, 0.16 * F, w(1.6) * 0.6), V(-0.36 * L, 0.13 * F, w(2.4)), V(-0.8 * L, 0.09 * F, w(3.2)), V(-1.2 * L, 0.03, w(4))];
  flesh(g, c, [0.12 * F, 0.15 * F, 0.17 * F, 0.2 * F, 0.17 * F, 0.1 * F, 0.008], m.flesh, 7);
  const h = new THREE.Group(); h.position.copy(c[0]); h.rotation.z = k.n(-0.3 + 0.05 * br, 0.25, -0.5); g.add(h);
  const b = new THREE.Group(); b.position.copy(c[1]); b.rotation.z = -q * 0.8; g.add(b);
  return { g, b, h, k, a, br, c, top: V(-0.1, 0.1, 0) };
}
/** 늘어진 실촉수 */
export function strands(b: THREE.Object3D, at: V3[], len: number, r: number, m: THREE.Material, a: number, br: number): void {
  at.forEach((p, i) => { const w = 0.07 * Math.sin(a + i * 1.3) + 0.04 * br; flesh(b, [p, p.clone().add(V(w, -len * 0.45, 0)), p.clone().add(V(-w - 0.06, -len, w))], [r, r * 0.8, 0.005], m, 5); });
}
