/**
 * 적이 나오는 자리 (5.143.0): 세력마다 다르다. 전에는 어느 세력이든 그을린 선돌 사이에서 나왔다 (파수대는 그대로 쓴다).
 * 크기는 반지름 1 기준. +x 가 전장 안쪽이다: 적이 걸어 나갈 길이라 비워 두고, 큰 것은 뒤(-x)에 세운다.
 */
import * as THREE from 'three';
import type { FoeKind } from '../../data/foeKind';
import { beam, fieldRng } from './shared';
import { Kit } from './towers';

export interface BreachKit {
  root: THREE.Group;
  glow: THREE.MeshStandardMaterial;
  color: number;
  /** t 시각, k 0~1 = 지금 적이 쏟아져 나오는 정도 */
  pose?(t: number, k: number): void;
}
type Rand = () => number;
type Parts = { s: THREE.BufferGeometry[]; d: THREE.BufferGeometry[]; y: THREE.BufferGeometry[]; l: THREE.BufferGeometry[] };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), P2 = Math.PI * 2;
const parts = (): Parts => ({ s: [], d: [], y: [], l: [] });
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (a: number, b: number, h: number, n: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
const lump = (r: number, x: number, y: number, z: number, q: number, sy = 0.8) => new THREE.DodecahedronGeometry(r, 0).scale(1.15, sy, 1).rotateY(q).translate(x, y, z);
/** 굽은 뿔: 바닥 a 에서 b 로 휘며 가늘어진다 */
function horn(out: THREE.BufferGeometry[], a: THREE.Vector3, m: THREE.Vector3, b: THREE.Vector3, w: number, n = 5): void {
  const c = new THREE.QuadraticBezierCurve3(a, m, b); let p = a;
  for (let i = 1; i <= n; i++) { const q = c.getPoint(i / n), k = w * (1 - (i - 0.6) / n * 0.85); out.push(beam(p, q, k, k)); p = q; }
}
const hole = (K: Kit, root: THREE.Group, r: number, y = 0.03): void => {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20).rotateX(-Math.PI / 2).translate(0, y, 0), new THREE.MeshStandardMaterial({ color: 0x070608, roughness: 1 })); root.add(m); void K;
};
/** 뒤쪽 반원에 고르게 늘어놓는다 (open = 앞쪽에 비워 두는 각) */
const around = (n: number, open: number, f: (a: number, i: number) => void): void => { for (let i = 0; i < n; i++) f(open / 2 + ((i + 0.5) / n) * (P2 - open), i); };

const BUILD: Record<Exclude<FoeKind, 'sentinel'>, (r: Rand) => BreachKit> = {
  /** 잔해 군단: 처박힌 수송선의 화물칸이 앞으로 벌어져 있다 */
  wreck(r) {
    const K = new Kit().tint(0x7a6a60, 0x2e2a2a, 0xa8552e, 0.45, 0.7), root = new THREE.Group(), p = parts();
    const ribs = 5; for (let i = 0; i < ribs; i++) { const x = -0.35 - i * 0.3, R = 0.72 - i * 0.05; for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI, b = ((k + 1) / 7) * Math.PI; if (r() < 0.12 && i) continue; p.d.push(beam(V(x, Math.sin(a) * R, Math.cos(a) * R), V(x, Math.sin(b) * R, Math.cos(b) * R), 0.09, 0.1)); } }
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { if (r() < 0.2) continue; const a = ((k + 0.5) / 6) * Math.PI, R = 0.74 - i * 0.05; p.s.push(box(0.29, 0.06, 0.37).translate(0, R, 0).rotateX(Math.PI / 2 - a).translate(-0.5 - i * 0.3, 0, 0)); }
    p.d.push(box(1.5, 0.07, 1.1, -0.9, 0.05), box(0.75, 0.05, 0.95).rotateZ(-0.1).translate(0.1, 0.06, 0)); for (const z of [-0.3, 0, 0.3]) p.y.push(box(0.6, 0.02, 0.06).rotateZ(-0.1).translate(0.1, 0.1, z));
    p.s.push(box(0.9, 0.06, 0.4).rotateY(0.5).rotateX(0.4).translate(-1.0, 0.4, -1.05), box(0.7, 0.05, 0.35).rotateX(-0.7).translate(-0.6, 0.25, 1.1));
    for (let i = 0; i < 5; i++) { const z = (i % 2 ? 1 : -1) * (0.75 + r() * 0.35), x = 0.35 - r() * 0.8, h = 0.16 + r() * 0.12; (i % 3 ? p.s : p.y).push(box(0.3, h, 0.24).rotateY(r() * 3).translate(x, h / 2, z)); }
    for (let i = 0; i < 9; i++) { const a = r() * P2; p.d.push(lump(0.06 + r() * 0.07, Math.cos(a) * 1.25, 0.03, Math.sin(a) * 1.25, a)); }
    p.l.push(box(0.03, 0.06, 0.9, -0.36, 0.62), box(0.7, 0.03, 0.05, -0.8, 0.1, 0.4), box(0.7, 0.03, 0.05, -0.8, 0.1, -0.4), box(0.04, 0.5, 0.6, -1.5, 0.35)); K.part(root, p);
    return { root, glow: K.glow, color: 0xff5a26 };
  },
  /** 연합군(총독파): 강하 발판과 장갑 문, 조명 기둥 */
  union() {
    const K = new Kit().tint(0x7c828a, 0x33373e, 0xc08a2c, 0.5, 0.55), root = new THREE.Group(), p = parts();
    p.d.push(cyl(1.05, 1.12, 0.09, 8, 0, 0.04)); p.s.push(cyl(0.86, 0.9, 0.05, 8, 0, 0.1)); for (let i = 0; i < 3; i++) for (const z of [-1, 1]) p.y.push(box(0.34, 0.015, 0.08).rotateY(z * 0.75).translate(-0.25 + i * 0.3, 0.132, z * 0.13));
    for (const z of [-1, 1]) { p.s.push(box(0.5, 0.95, 0.26, -0.72, 0.5, z * 0.62), box(0.62, 0.42, 0.14).rotateY(z * 0.6).translate(-0.2, 0.24, z * 0.95)); p.d.push(box(0.58, 0.12, 0.34, -0.72, 1.02, z * 0.62)); p.y.push(box(0.52, 0.07, 0.27, -0.72, 0.3, z * 0.62)); p.l.push(box(0.02, 0.5, 0.07, -0.46, 0.6, z * 0.62)); }
    p.d.push(box(0.4, 0.2, 1.3, -0.72, 0.98)); p.s.push(box(0.1, 0.8, 1.0, -0.85, 0.45)); for (let i = 0; i < 4; i++) p.d.push(box(0.03, 0.03, 0.96, -0.79, 0.2 + i * 0.18)); p.l.push(box(0.02, 0.07, 0.9, -0.51, 0.98));
    for (const [x, z] of [[0.55, 1.05], [0.55, -1.05]]) { p.d.push(cyl(0.035, 0.05, 1.15, 6, x, 0.57, z)); p.s.push(box(0.13, 0.13, 0.32, x, 1.18, z)); p.l.push(box(0.02, 0.09, 0.26, x - 0.07, 1.18, z)); }
    around(8, 1.6, (a) => p.l.push(box(0.07, 0.03, 0.07, Math.cos(a) * 0.97, 0.1, Math.sin(a) * 0.97))); K.part(root, p);
    return { root, glow: K.glow, color: 0xffa040 };
  },
  /** 결정 군체: 진액이 굳은 둔덕과 안으로 휜 갈비, 보라 결정 */
  hive(r) {
    const K = new Kit().tint(0x4c4060, 0x282234, 0x9a6cf0, 0.12, 0.5), root = new THREE.Group(), p = parts(); hole(K, root, 0.62);
    K.trim.emissive.setHex(0x5a2cc0); K.trim.emissiveIntensity = 0.55;
    around(15, 0.9, (a) => { const d = 0.78 + r() * 0.12; p.d.push(lump(0.2 + r() * 0.1, Math.cos(a) * d, 0.05, Math.sin(a) * d, r() * 6, 0.7)); });
    around(9, 1.5, (a, i) => { const c = Math.cos(a), s = Math.sin(a), h = 0.75 + 0.55 * Math.sin((i + 0.5) / 9 * Math.PI) + r() * 0.12; horn(p.s, V(c * 1.02, -0.05, s * 1.02), V(c * 1.25, h * 0.75, s * 1.25), V(c * 0.52, h, s * 0.52), 0.2); });
    around(11, 1.2, (a) => { const d = 1.08 + r() * 0.25, h = 0.25 + r() * 0.4; p.y.push(new THREE.ConeGeometry(0.075, h, 5).translate(0, h / 2, 0).rotateZ((r() - 0.5) * 0.9).rotateY(r() * 6).translate(Math.cos(a) * d, 0, Math.sin(a) * d)); });
    p.l.push(new THREE.TorusGeometry(0.6, 0.035, 4, 22).rotateX(Math.PI / 2).translate(0, 0.07, 0)); for (let i = 0; i < 6; i++) { const a = r() * P2, d = r() * 0.4; p.l.push(new THREE.IcosahedronGeometry(0.05 + r() * 0.04, 0).translate(Math.cos(a) * d, 0.05, Math.sin(a) * d)); }
    K.part(root, p); return { root, glow: K.glow, color: 0xb070ff };
  },
  /** 허기 무리: 밑에서 뚫고 올라와 들린 얼음장과 시커먼 물 */
  hunger(r) {
    const K = new Kit().tint(0xb9d4e4, 0x6f93ab, 0xe4f3fa, 0.08, 0.28), root = new THREE.Group(), p = parts(); hole(K, root, 0.74);
    for (let ring = 0; ring < 2; ring++) around(ring ? 9 : 12, ring ? 1.7 : 0.8, (a) => {
      const d = 0.8 + ring * 0.28, w = 0.3 + r() * 0.18, h = (ring ? 0.35 : 0.55) + r() * 0.45, s = new THREE.Shape(); s.moveTo(-w / 2, -0.1); s.lineTo(w / 2, -0.1); s.lineTo(w * (0.25 + r() * 0.2), h * 0.7); s.lineTo(w * (r() - 0.5) * 0.5, h); s.lineTo(-w * 0.42, h * (0.4 + r() * 0.3));
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05).rotateX(0.5 + r() * 0.35).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * d, 0, Math.sin(a) * d); (r() < 0.6 ? p.s : r() < 0.5 ? p.d : p.y).push(g);
    });
    for (let i = 0; i < 6; i++) { const a = r() * P2, d = r() * 0.45; p.s.push(cyl(0.1 + r() * 0.07, 0.12, 0.05, 5, Math.cos(a) * d, 0.05, Math.sin(a) * d)); }
    p.l.push(new THREE.TorusGeometry(0.71, 0.03, 4, 24).rotateX(Math.PI / 2).translate(0, 0.05, 0)); K.part(root, p);
    return { root, glow: K.glow, color: 0x55c8ff };
  },
  /** 미친 심층: 솟은 흙 둘레와 굴 구멍, 구멍을 움켜쥔 뿌리 */
  deep(r) {
    const K = new Kit().tint(0x4d434a, 0x2c2429, 0x6e4a62, 0.03, 0.9), root = new THREE.Group(), p = parts(); hole(K, root, 0.66, 0.05);
    around(20, 0.5, (a) => { const d = 0.86 + r() * 0.14; p.s.push(lump(0.2 + r() * 0.13, Math.cos(a) * d, 0.06, Math.sin(a) * d, r() * 6, 0.9)); });
    around(8, 1.4, (a, i) => { const b = a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5), e = a + (r() - 0.5) * 0.7, h = 0.5 + r() * 0.35; horn(i % 3 ? p.d : p.y, V(Math.cos(b) * (1.35 + r() * 0.3), -0.05, Math.sin(b) * (1.35 + r() * 0.3)), V(Math.cos(a) * 1.0, h * 1.5, Math.sin(a) * 1.0), V(Math.cos(e) * 0.5, -0.1, Math.sin(e) * 0.5), 0.24, 7); });
    around(8, 1.0, (a) => { const d = 0.72 + r() * 0.5; p.l.push(new THREE.SphereGeometry(0.045 + r() * 0.03, 6, 5).translate(Math.cos(a) * d, 0.26, Math.sin(a) * d)); });
    p.l.push(cyl(0.3, 0.3, 0.01, 12, 0, 0.055)); K.part(root, p); return { root, glow: K.glow, color: 0xd040b8 };
  },
  /** 요람 수호기: 땅에 박힌 낙하 캡슐이 앞면을 내려놓았다 */
  cradle(r) {
    const K = new Kit().tint(0xb9bdbb, 0x3c4246, 0xc99a2e, 0.35, 0.5), root = new THREE.Group(), p = parts();
    const wall = (R: number, h: number) => new THREE.CylinderGeometry(R * 0.86, R, h, 10, 1, true, 0.95 - Math.PI / 2 + Math.PI, P2 - 1.9);
    for (const [R, h, y, w] of [[0.62, 0.9, 0.5, 's'], [0.55, 0.9, 0.5, 'd']] as const) { const g = wall(R, h).translate(-0.45, y, 0); (w === 's' ? p.s : p.d).push(g); if (w === 'd') { const q = g.clone(); const ix = q.index!.array as Uint16Array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } p.d.push(q); } }
    p.d.push(cyl(0.7, 0.8, 0.12, 10, -0.45, 0.06), cyl(0.5, 0.56, 0.1, 10, -0.45, 1.0)); p.s.push(cyl(0.2, 0.5, 0.26, 10, -0.45, 1.17)); p.y.push(cyl(0.575, 0.585, 0.06, 10, -0.45, 0.93), cyl(0.05, 0.05, 0.34, 6, -0.45, 1.42)); p.l.push(cyl(0.45, 0.45, 0.03, 10, -0.45, 0.14), new THREE.OctahedronGeometry(0.07).translate(-0.45, 1.64, 0));
    p.s.push(box(0.85, 0.06, 0.66).rotateZ(-0.09).translate(0.5, 0.07, 0)); for (let i = 0; i < 4; i++) p.y.push(box(0.05, 0.02, 0.56).rotateZ(-0.09).translate(0.22 + i * 0.18, 0.125 - i * 0.016, 0));
    for (let i = 0; i < 4; i++) { const a = 0.8 + (i / 3) * (P2 - 1.6), c = Math.cos(a), s = Math.sin(a); p.d.push(beam(V(-0.45 + c * 0.55, 0.6, s * 0.55), V(-0.45 + c * 1.0, 0.03, s * 1.0), 0.09, 0.12)); p.s.push(cyl(0.12, 0.15, 0.06, 6, -0.45 + c * 1.0, 0.04, s * 1.0)); }
    around(10, 1.4, (a) => p.d.push(lump(0.08 + r() * 0.09, Math.cos(a) * 1.25, 0.03, Math.sin(a) * 1.15, a))); K.part(root, p);
    return { root, glow: K.glow, color: 0x7fe0d0 };
  },
  /** 식은 해: 떨어진 껍질 조각이 둘레에 박힌 그을린 구덩이 */
  coldsun(r) {
    const K = new Kit().tint(0x62504a, 0x2c2523, 0x8a5a3a, 0.1, 0.75), root = new THREE.Group(), p = parts(); hole(K, root, 0.6);
    around(16, 0.6, (a) => { const d = 0.8 + r() * 0.12; p.d.push(lump(0.17 + r() * 0.1, Math.cos(a) * d, 0.02, Math.sin(a) * d, r() * 6, 0.6)); });
    around(6, 1.9, (a, i) => { const R = 0.8, g = new THREE.SphereGeometry(R, 7, 5, 0, 0.85 + r() * 0.35, 0.7, 0.85); g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new THREE.Vector3()); const thick = g.clone().scale(0.93, 0.93, 0.93), ix = thick.index!.array as Uint16Array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = t; } for (const [q, l] of [[g, p.s], [thick, i % 2 ? p.y : p.l]] as const) l.push(q.translate(-c.x, -c.y, -c.z).rotateY(-Math.PI / 2 - 0.5).rotateX((r() - 0.5) * 0.3).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 1.08, 0.24 + r() * 0.12, Math.sin(a) * 1.08)); });
    for (let i = 0; i < 9; i++) { const a = r() * P2, d = r() * 0.5; p.l.push(new THREE.TetrahedronGeometry(0.06 + r() * 0.05).translate(Math.cos(a) * d, 0.06, Math.sin(a) * d)); }
    p.l.push(new THREE.TorusGeometry(0.58, 0.03, 4, 20).rotateX(Math.PI / 2).translate(0, 0.06, 0)); K.part(root, p); return { root, glow: K.glow, color: 0xff8a30 };
  },
  /** 아귀: 허공이 세로로 찢겨 검은 조각이 틈 둘레에 떠 있다 */
  agwi(r) {
    const K = new Kit().tint(0x3b3a46, 0x15141c, 0x59566a, 0.2, 0.6), root = new THREE.Group(), p = parts();
    around(14, 0.9, (a) => { const d = 0.9 + r() * 0.25; p.s.push(lump(0.1 + r() * 0.13, Math.cos(a) * d, 0.03, Math.sin(a) * d, r() * 6)); }); K.part(root, p);
    const rim = (k: number): THREE.Vector2[] => { const o: THREE.Vector2[] = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * P2, j = i % 2 ? 1 : 0.74; o.push(new THREE.Vector2(Math.cos(a) * 0.42 * j * k, 0.98 + Math.sin(a) * 0.95 * (i % 2 ? 1 : 0.9) * (0.9 + 0.1 * k))); } return o; };
    const lit = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(rim(1.25))).rotateY(Math.PI / 2).translate(-0.33, 0, 0), K.glow), dark = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(rim(0.95))).rotateY(Math.PI / 2).translate(-0.29, 0, 0), new THREE.MeshStandardMaterial({ color: 0x050408, roughness: 1 }));
    lit.material.side = THREE.DoubleSide; const tear = new THREE.Group(); tear.add(lit, dark); root.add(tear);
    const bits = parts(); for (let i = 0; i < 12; i++) { const a = (i / 12) * P2 + r() * 0.3; (i % 2 ? bits.s : bits.d).push(new THREE.TetrahedronGeometry(0.1 + r() * 0.09).scale(0.6, 1.4, 0.8).rotateX(r() * 6).translate(-0.34 + (r() - 0.5) * 0.25, 1.0 + Math.sin(a) * 1.12, Math.cos(a) * 0.72)); }
    const ring = K.part(root, bits);
    return { root, glow: K.glow, color: 0xff3f5a, pose(t, k) { ring.position.y = Math.sin(t * 0.9) * 0.05; tear.scale.set(1, 1 + Math.sin(t * 2.3) * 0.02 + k * 0.08, 1 + Math.sin(t * 1.7) * 0.05 + k * 0.35); } };
  },
  /** 빈 갑옷: 금 간 황금 문과 찢긴 깃발 */
  hollow(r) {
    const K = new Kit().tint(0xc2ab7c, 0x5c5240, 0xd8a83c, 0.35, 0.5), root = new THREE.Group(), p = parts();
    p.d.push(box(1.5, 0.08, 1.7, -0.25, 0.04)); p.s.push(box(1.2, 0.07, 1.45, -0.35, 0.11));
    for (const z of [-1, 1]) { p.s.push(cyl(0.15, 0.18, 1.25, 10, -0.6, 0.75, z * 0.62)); p.y.push(cyl(0.22, 0.17, 0.12, 10, -0.6, 1.42, z * 0.62), cyl(0.2, 0.24, 0.12, 10, -0.6, 0.18, z * 0.62)); p.l.push(box(0.02, 0.6, 0.05, -0.43, 0.8, z * 0.62)); }
    for (let i = 0; i < 9; i++) { if (i === 5) continue; const a = ((i + 0.5) / 9) * Math.PI; p.s.push(box(0.26, 0.2, 0.25).rotateX(-a + Math.PI / 2).translate(-0.6, 1.46 + Math.sin(a) * 0.6, Math.cos(a) * 0.62)); }
    p.y.push(new THREE.OctahedronGeometry(0.13).translate(-0.6, 2.3, 0)); p.s.push(box(0.26, 0.2, 0.25).rotateY(0.7).translate(0.25, 0.1, -0.95), box(0.3, 0.16, 0.24).rotateY(2).translate(0.1, 0.08, 1.0)); K.part(root, p);
    const cloth = new THREE.MeshStandardMaterial({ color: 0x7a2a2e, roughness: 0.95, side: THREE.DoubleSide }), flags = [-1, 1].map((z) => { const s = new THREE.Shape(); s.moveTo(-0.13, 0); s.lineTo(0.13, 0); s.lineTo(0.13, -0.6 - r() * 0.15); s.lineTo(0.04, -0.5); s.lineTo(-0.03, -0.72); s.lineTo(-0.13, -0.45); const m = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateY(Math.PI / 2), cloth); m.position.set(-0.38, 1.34, z * 0.62); root.add(m); return m; });
    return { root, glow: K.glow, color: 0xffd060, pose(t) { flags.forEach((f, i) => { f.rotation.z = 0.1 + Math.sin(t * 1.4 + i * 1.3) * 0.09; }); } };
  },
};

export const buildBreach = (k: Exclude<FoeKind, 'sentinel'>, seed: number): BreachKit => { const b = BUILD[k](fieldRng(seed + 43)); b.glow.color.setHex(b.color); b.glow.emissive.setHex(b.color); b.glow.emissiveIntensity = 0.9; return b; };
