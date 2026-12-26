/**
 * 차지하는 거점의 생김새 (5.142.0): 돌기둥·제단·굴 문·굴착기·펌프·분출구·신호기·초소·단말·도관·관문·등불.
 * 전에는 이름이 달라도 모두 같은 신호탑이었다.
 * 신호탑과 같은 규칙: 주인이 없으면 접혀 있고, 차지하면 펼쳐져 주인 색으로 빛난다. 크기는 반지름 1 기준.
 */
import * as THREE from 'three';
import type { PostLook } from '../../engine/types';
import { beam, fieldRng } from './shared';
import { Kit, plinth, type TowerKit } from './towers';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const P2 = Math.PI * 2;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (a: number, b: number, h: number, n: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
/** 바닥에 반쯤 묻힌 돌덩이 */
const stone = (r: number, x: number, z: number, q: number, up = 0.35) => new THREE.DodecahedronGeometry(r, 0).scale(1.15, 0.8, 1).rotateY(q).translate(x, r * up, z);
type Parts = { s: THREE.BufferGeometry[]; d: THREE.BufferGeometry[]; y: THREE.BufferGeometry[]; l: THREE.BufferGeometry[] };
const parts = (): Parts => ({ s: [], d: [], y: [], l: [] });

/** 앞뒤가 있는 거점은 카메라 쪽(+z)을 비스듬히 본다 */
export function postFacing(look: PostLook, x: number): number {
  const wob = Math.sin(x * 1.7) * 0.18;
  if (look === 'tunnel' || look === 'terminal' || look === 'altar') return wob + 0.15;
  if (look === 'gate') return 0.55 + wob;
  if (look === 'pump' || look === 'conduit') return -0.4 + wob;
  return look === 'outpost' ? 0.3 + wob : x * 0.013;
}

const BUILD: Record<PostLook, (r: () => number) => TowerKit> = {
  /** 봉인 기둥: 포개진 돌 토막이 떠올라 틈으로 빛이 샌다 */
  pillar(r) {
    const K = new Kit().tint(0x9a9282, 0x565047, 0xa98746), root = new THREE.Group(), b = plinth(8, 0.92);
    for (let i = 0; i < 5; i++) { const a = r() * P2; b.d.push(stone(0.1 + r() * 0.1, Math.cos(a) * 1.15, Math.sin(a) * 1.15, a)); }
    b.s.push(cyl(0.4, 0.52, 0.34, 8, 0, 0.4)); K.part(root, b);
    const drums = [0, 1, 2, 3].map((i) => {
      const w = 0.4 - i * 0.035, h = 0.56, p = parts();
      p.s.push(cyl(w, w * 1.04, h, 8, 0, h / 2)); p.d.push(cyl(w * 1.1, w * 1.1, 0.07, 8, 0, 0.06), cyl(w * 1.1, w * 1.1, 0.07, 8, 0, h - 0.06));
      for (let k = 0; k < 4; k++) p.l.push(box(0.03, h * 0.46, 0.1, w * 0.95, h / 2).rotateY((k / 4) * P2 + 0.39));
      if (i === 3) p.y.push(cyl(0.05, w * 1.05, 0.34, 8, 0, h + 0.15));
      return K.part(root, p);
    });
    const core = new THREE.Mesh(cyl(0.13, 0.13, 1, 8, 0, 0.5), K.glow); core.position.y = 0.55; root.add(core);
    const slabs = [0, 1, 2, 3].map((i) => {
      const hub = new THREE.Group(); hub.rotation.y = ((i + 0.5) / 4) * P2; root.add(hub);
      const w = K.part(hub, { s: [box(0.14, 0.8, 0.32, 0, 0.4), box(0.1, 0.14, 0.24, 0, 0.86)], l: [box(0.03, 0.42, 0.06, -0.07, 0.44)] }); w.position.x = 0.8; return w;
    });
    return { root, glow: K.glow, pose(o, t, run) {
      const gap = mix(0, 0.15, o); drums.forEach((d, i) => { d.position.y = 0.55 + i * (0.56 + gap) + Math.sin(t * 1.3 + i * 0.9) * 0.018 * run; d.rotation.y = o * (i % 2 ? -1 : 1) * 0.39 + Math.sin(t * 0.35 + i) * 0.25 * run; });
      core.scale.y = 2.0 + gap * 3; slabs.forEach((w) => { w.position.y = mix(-0.55, 0.08, o); w.rotation.z = mix(0, -0.12, o); });
    } };
  },
  /** 제단: 네 귀 뿔돌이 솟고 가운데 빛돌이 떠오른다 */
  altar(r) {
    const K = new Kit().tint(0x948b7c, 0x504a42, 0xb08d48), root = new THREE.Group(), p = parts();
    p.d.push(box(2.0, 0.16, 2.0, 0, 0.08)); p.s.push(box(1.62, 0.16, 1.62, 0, 0.23), box(1.22, 0.14, 1.22, 0, 0.37));
    p.s.push(cyl(0.3, 0.38, 0.4, 8, 0, 0.62)); p.d.push(cyl(0.5, 0.4, 0.14, 8, 0, 0.88)); p.y.push(cyl(0.52, 0.52, 0.04, 8, 0, 0.965)); p.l.push(cyl(0.4, 0.4, 0.03, 8, 0, 0.98));
    for (let i = 0; i < 4; i++) p.l.push(box(0.5, 0.02, 0.05, 0, 0.32, 0.72).rotateY((i / 4) * P2));
    for (let i = 0; i < 4; i++) { const a = r() * P2; p.d.push(stone(0.12, Math.cos(a) * 1.35, Math.sin(a) * 1.35, a)); }
    K.part(root, p);
    const horns = [0, 1, 2, 3].map((i) => {
      const hub = new THREE.Group(); hub.rotation.y = (i / 4) * P2 + Math.PI / 4; root.add(hub);
      const w = K.part(hub, { s: [beam(V(0, 0, 0), V(0.06, 0.95, 0), 0.24, 0.24), beam(V(0.06, 0.92, 0), V(-0.24, 1.5, 0), 0.17, 0.17)], y: [box(0.28, 0.07, 0.28, 0.05, 0.8)], l: [new THREE.OctahedronGeometry(0.09).translate(-0.28, 1.6, 0)] });
      w.position.x = 1.08; return w;
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0).scale(0.8, 1.5, 0.8), K.glow); root.add(gem);
    const ring = K.part(root, { y: [new THREE.TorusGeometry(0.52, 0.035, 5, 28).rotateX(Math.PI / 2)] });
    return { root, glow: K.glow, pose(o, t, run) {
      horns.forEach((h) => { h.position.y = mix(-0.95, 0.1, o); });
      gem.position.y = mix(1.12, 1.8, o) + Math.sin(t * 1.6) * 0.05 * run; gem.rotation.y = t * 0.8; gem.scale.setScalar(mix(0.55, 1.1, o));
      ring.position.y = gem.position.y; ring.scale.setScalar(mix(0.6, 1, o)); ring.rotation.set(Math.sin(t * 0.8) * 0.35 * run, 0, Math.cos(t * 0.6) * 0.35 * run); ring.visible = o > 0.05;
    } };
  },
  /** 굴 문: 바위 언덕에 박은 쇠 문틀. 차지하면 두 문짝이 갈라져 안쪽 불빛이 보인다 */
  tunnel(r) {
    const K = new Kit().tint(0x7d776f, 0x37342f, 0xb8862e, 0.25, 0.75), root = new THREE.Group(), p = parts();
    for (let i = 0; i < 13; i++) { const a = Math.PI + (i / 12) * Math.PI, d = 0.78 + r() * 0.18; p.s.push(stone(0.4 + r() * 0.2, Math.cos(a) * d, Math.sin(a) * d * 0.75 - 0.18, r() * 6, 0.55)); }
    for (let i = 0; i < 7; i++) { const x = -0.75 + i * 0.25; p.s.push(stone(0.4 + r() * 0.12, x, -0.42 - r() * 0.2, r() * 6, 0).translate(0, 1.18 - Math.abs(x) * 0.5, 0)); }
    p.d.push(box(0.24, 1.35, 0.4, -0.66, 0.67, 0.3), box(0.24, 1.35, 0.4, 0.66, 0.67, 0.3), box(1.7, 0.26, 0.46, 0, 1.44, 0.3));
    p.y.push(box(1.74, 0.06, 0.48, 0, 1.6, 0.3), box(0.27, 0.08, 0.43, -0.66, 0.4, 0.3), box(0.27, 0.08, 0.43, 0.66, 0.4, 0.3));
    p.d.push(box(1.2, 0.05, 1.0, 0, 0.03, 0.85)); for (const x of [-0.2, 0.2]) p.s.push(box(0.05, 0.05, 1.1, x, 0.08, 0.85));
    p.l.push(box(0.9, 0.08, 0.04, 0, 1.44, 0.545)); for (const x of [-0.66, 0.66]) p.l.push(box(0.09, 0.42, 0.03, x, 0.9, 0.51));
    K.part(root, p);
    const hole = new THREE.Mesh(box(1.12, 1.32, 0.05, 0, 0.66, 0.12), new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 1 })); root.add(hole);
    const deep = new THREE.Mesh(box(0.62, 0.05, 0.03, 0, 1.0, 0.17), K.glow); root.add(deep);
    const doors = [-1, 1].map((s) => K.part(root, { s: [box(0.54, 1.3, 0.09, 0, 0.66)], d: [box(0.46, 0.08, 0.12, 0, 0.35), box(0.46, 0.08, 0.12, 0, 0.98)], y: [box(0.05, 1.22, 0.11, -s * 0.24, 0.66)] }));
    const lamps = [-1, 1].map((s) => { const g = K.part(root, { d: [cyl(0.035, 0.05, 1.0, 6, 0, 0.5)], l: [box(0.14, 0.12, 0.14, 0, 1.04)] }); g.position.set(s * 1.0, 0, 0.95); return g; });
    return { root, glow: K.glow, pose(o, t, run) {
      doors.forEach((d, i) => { d.position.set((i ? 1 : -1) * mix(0.27, 0.76, o), 0, 0.24); });
      deep.position.y = Math.sin(t * 2) * 0.01 * run; lamps.forEach((l) => { l.position.y = mix(-0.8, 0, o); });
    } };
  },
  /** 굴착기: 땅에 누웠던 탑이 솟고 송곳이 돈다 */
  drill(r) {
    const K = new Kit(), root = new THREE.Group(), p = plinth(8, 0.95);
    p.d.push(new THREE.TorusGeometry(0.3, 0.09, 6, 14).rotateX(Math.PI / 2).translate(0, 0.3, 0)); p.s.push(box(0.55, 0.42, 0.42, -0.95, 0.3, 0.5)); p.d.push(box(0.4, 0.1, 0.46, -0.95, 0.54, 0.5)); p.y.push(box(0.57, 0.06, 0.44, -0.95, 0.2, 0.5));
    p.l.push(box(0.22, 0.12, 0.02, -0.95, 0.36, 0.72));
    K.part(root, p);
    const dirt = new Kit().tint(0x6d5c49, 0x51443a, 0x6d5c49); dirt.part(root, { s: [new THREE.ConeGeometry(0.5, 0.42, 9).translate(1.1, 0.16, 0.45), new THREE.ConeGeometry(0.36, 0.3, 8).translate(1.2, 0.1, -0.3)], d: Array.from({ length: 6 }, () => stone(0.07 + r() * 0.08, 0.9 + r() * 0.6, r() * 1.4 - 0.6, r() * 6)) });
    const q = parts(), H = 2.3, w = 0.55, n = 0.16;
    const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => (k: number) => V(x * mix(w, n, k), H * k, z * mix(w, n, k)));
    for (let i = 0; i < 4; i++) { const a = c[i], e = c[(i + 1) % 4]; q.s.push(beam(a(0), a(1), 0.08, 0.08)); for (const [u, v] of [[0.08, 0.4], [0.4, 0.7], [0.7, 0.95]]) q.d.push(beam(a(u), e(v), 0.04, 0.04), beam(a(v), e(v), 0.04, 0.04)); }
    q.d.push(box(0.46, 0.14, 0.46, 0, H + 0.04)); q.y.push(box(0.5, 0.05, 0.5, 0, H + 0.13)); q.l.push(new THREE.OctahedronGeometry(0.12).translate(0, H + 0.32, 0));
    for (let i = 0; i < 4; i++) q.l.push(box(0.2, 0.05, 0.02, 0, H * 0.72, 0.31).rotateY((i / 4) * P2));
    const mast = K.part(root, q), s = parts();
    s.d.push(cyl(0.055, 0.055, 1.5, 8, 0, 0.95)); s.y.push(new THREE.ConeGeometry(0.22, 0.42, 8).rotateX(Math.PI).translate(0, 0.08, 0)); s.s.push(box(0.36, 0.24, 0.3, 0, 1.7));
    for (let i = 0; i < 9; i++) s.s.push(box(0.4, 0.035, 0.1, 0, 0.25 + i * 0.09).rotateY(i * 0.7));
    const bit = K.part(root, s);
    return { root, glow: K.glow, pose(o, t, run) { mast.position.y = mix(-1.35, 0.24, o); bit.position.y = mix(-1.0, 0.3, o) + Math.sin(t * 1.1) * 0.13 * run; bit.rotation.y = -t * 5 * run; } };
  },
  /** 펌프: 큰 지렛대가 오르내리며 관으로 밀어 올린다 */
  pump() {
    const K = new Kit(), root = new THREE.Group(), p = parts();
    p.d.push(box(2.3, 0.14, 1.1, 0, 0.07)); p.y.push(box(2.32, 0.04, 0.06, 0, 0.13, 0.54), box(2.32, 0.04, 0.06, 0, 0.13, -0.54));
    for (const z of [-0.26, 0.26]) p.s.push(beam(V(-0.4, 0.14, z), V(0, 1.42, z * 0.5), 0.1, 0.1), beam(V(0.4, 0.14, z), V(0, 1.42, z * 0.5), 0.1, 0.1), beam(V(-0.22, 0.7, z * 0.75), V(0.22, 0.7, z * 0.75), 0.05, 0.05));
    p.d.push(cyl(0.1, 0.1, 0.42, 8).rotateX(Math.PI / 2).translate(0, 1.44, 0)); p.s.push(box(0.5, 0.5, 0.62, -0.88, 0.38)); p.l.push(box(0.3, 0.14, 0.02, -0.88, 0.46, 0.32));
    p.s.push(cyl(0.16, 0.2, 0.36, 8, 0.98, 0.3)); p.d.push(cyl(0.06, 0.06, 0.5, 6, 0.98, 0.6)); p.l.push(cyl(0.175, 0.175, 0.05, 8, 0.98, 0.36));
    p.s.push(cyl(0.38, 0.38, 0.95, 12, 0.45, 0.48, -1.0)); p.d.push(cyl(0.4, 0.4, 0.06, 12, 0.45, 0.25, -1.0), cyl(0.2, 0.4, 0.14, 12, 0.45, 1.02, -1.0)); p.l.push(cyl(0.392, 0.392, 0.07, 12, 0.45, 0.68, -1.0)); p.d.push(beam(V(0.98, 0.25, 0), V(0.5, 0.25, -0.9), 0.1, 0.1));
    K.part(root, p);
    const arm = K.part(root, { s: [box(1.95, 0.17, 0.17)], y: [new THREE.CylinderGeometry(0.36, 0.36, 0.16, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).translate(0.9, -0.06, 0)], d: [box(0.36, 0.44, 0.34, -0.92, -0.06)], l: [box(1.1, 0.035, 0.18, 0, 0.1)] }); arm.position.y = 1.5;
    const rod = K.part(root, { d: [cyl(0.03, 0.03, 0.85, 6, 0, -0.4)] });
    return { root, glow: K.glow, pose(o, t, run) { const a = mix(-0.42, Math.sin(t * 1.9) * 0.3 * run, o); arm.rotation.z = a; rod.position.set(1.0, 1.5 + Math.sin(a) * 0.95, 0); } };
  },
  /** 열 분출구: 바위 굴뚝에 채운 쇠 덮개가 꽃처럼 열린다 */
  vent(r) {
    const K = new Kit().tint(0x77706c, 0x3a3a3f, 0xb8862e, 0.3, 0.7), root = new THREE.Group(), p = parts();
    for (let ring = 0; ring < 3; ring++) for (let i = 0, n = 11 - ring * 2; i < n; i++) { const a = (i / n) * P2 + ring * 0.4, d = 1.0 - ring * 0.2; p.s.push(stone(0.2 + r() * 0.2, Math.cos(a) * d, Math.sin(a) * d, r() * 6, 0.45).translate(0, ring * 0.27, 0)); }
    p.d.push(new THREE.CylinderGeometry(0.52, 0.66, 0.6, 12, 1, true).translate(0, 0.86, 0), new THREE.TorusGeometry(0.52, 0.075, 6, 18).rotateX(Math.PI / 2).translate(0, 1.16, 0));
    for (let i = 0; i < 6; i++) { p.y.push(box(0.1, 0.32, 0.14, 0.62, 0.9).rotateY((i / 6) * P2)); }
    p.l.push(cyl(0.47, 0.47, 0.04, 16, 0, 1.0)); K.part(root, p);
    const lids = [0, 1, 2, 3, 4, 5].map((i) => {
      const hub = new THREE.Group(); hub.position.y = 1.2; hub.rotation.y = (i / 6) * P2; root.add(hub);
      const s = new THREE.Shape(); s.moveTo(0, -0.27); s.lineTo(0.5, 0); s.lineTo(0, 0.27);
      const w = K.part(hub, { s: [new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2).rotateY(Math.PI)], y: [box(0.07, 0.08, 0.3)] }); w.position.x = 0.5; return w;
    });
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.1, 8).translate(0, 0.55, 0), K.glow); jet.position.y = 1.0; root.add(jet);
    return { root, glow: K.glow, pose(o, t, run) { lids.forEach((l) => { l.rotation.z = mix(0, -2.0, o); }); jet.visible = o > 0.25; const f = 0.8 + 0.2 * Math.sin(t * 7) * run + 0.12 * Math.sin(t * 17) * run; jet.scale.set(f * 0.9, Math.max(0.05, o) * f, f * 0.9); jet.rotation.y = t * 2; } };
  },
  /** 신호기: 세 발 받침에서 등대 머리가 솟아 돈다 */
  signal() {
    const K = new Kit(), root = new THREE.Group(), p = plinth(6, 0.8);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * P2; p.s.push(beam(V(Math.cos(a) * 0.95, 0.05, Math.sin(a) * 0.95), V(Math.cos(a) * 0.16, 1.2, Math.sin(a) * 0.16), 0.11, 0.13)); p.y.push(cyl(0.17, 0.2, 0.1, 8, Math.cos(a) * 0.98, 0.07, Math.sin(a) * 0.98)); }
    p.d.push(cyl(0.22, 0.26, 0.3, 6, 0, 1.2)); K.part(root, p);
    const pole = K.part(root, { s: [cyl(0.09, 0.11, 1.35, 8, 0, 0.1)], y: [0, 1, 2].map((i) => cyl(0.115, 0.115, 0.07, 8, 0, 0.12 + i * 0.24)) });
    const head = new THREE.Group(); head.position.y = 0.86; pole.add(head);
    K.part(head, { d: [cyl(0.3, 0.24, 0.1, 8), cyl(0.12, 0.34, 0.16, 8, 0, 0.5)], s: [0, 1, 2].map((i) => box(0.05, 0.4, 0.05, 0.24, 0.24).rotateY((i / 3) * P2)), l: [cyl(0.17, 0.17, 0.32, 10, 0, 0.24)] });
    const eye = K.part(head, { d: [box(0.12, 0.26, 0.36, 0.27, 0.24)], l: [box(0.03, 0.2, 0.28, 0.34, 0.24)] });
    const rings = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.018, 4, 26).rotateX(Math.PI / 2), K.glow); m.position.y = 0.24; head.add(m); return m; });
    return { root, glow: K.glow, pose(o, t, run) { pole.position.y = mix(0.45, 1.3, o); eye.rotation.y = t * 1.6 * run; rings.forEach((m, i) => { const k = (t * 0.45 + i * 0.5) % 1; m.visible = run > 0.3; m.scale.setScalar(0.5 + k * 1.5); }); } };
  },
  /** 초소: 모래주머니를 두른 진지. 차지하면 망루가 서고 탐조등이 돈다 */
  outpost(r) {
    const K = new Kit().tint(0x858b86, 0x3d4144, 0xa8843a, 0.3, 0.7), root = new THREE.Group(), sand = new Kit().tint(0x9a8a68, 0x7f7156, 0x9a8a68), a: THREE.BufferGeometry[] = [], b: THREE.BufferGeometry[] = [];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 26; i++) {
      const q = ((i + (row % 2) * 0.5) / 26) * P2; if (Math.abs(Math.sin(q / 2 - 0.4)) < 0.16 || (row === 2 && Math.sin(q * 2) > 0.3)) continue;
      (r() < 0.5 ? a : b).push(new THREE.CapsuleGeometry(0.075, 0.13, 2, 5).rotateX(Math.PI / 2).scale(1.15, 0.85, 1).translate(1.2, 0.07 + row * 0.115, 0).rotateY(-q));
    }
    sand.part(root, { s: a, d: b });
    K.part(root, { d: [cyl(1.02, 1.06, 0.06, 12, 0, 0.03)], s: [box(0.36, 0.28, 0.3, 0.6, 0.2, 0.5), box(0.26, 0.22, 0.26, 0.72, 0.17, 0.12)], y: [box(0.38, 0.05, 0.31, 0.6, 0.28, 0.5), box(0.27, 0.04, 0.27, 0.72, 0.22, 0.12)] });
    const q = parts(); for (const x of [-1, 1]) for (const z of [-1, 1]) q.s.push(beam(V(x * 0.42, 0, z * 0.42), V(x * 0.3, 1.5, z * 0.3), 0.08, 0.08), box(0.05, 0.5, 0.05, x * 0.36, 1.8, z * 0.36));
    for (const z of [-0.37, 0.37]) q.d.push(beam(V(-0.38, 0.35, z), V(0.34, 1.2, z), 0.04, 0.04)); for (const x of [-0.37, 0.37]) q.d.push(beam(V(x, 0.35, 0.38), V(x, 1.2, -0.34), 0.04, 0.04));
    q.d.push(box(0.94, 0.08, 0.94, 0, 1.52)); for (let i = 0; i < 4; i++) q.s.push(box(0.86, 0.26, 0.05, 0, 1.7, 0.42).rotateY((i / 4) * P2)); q.d.push(new THREE.ConeGeometry(0.76, 0.34, 4).rotateY(Math.PI / 4).translate(0, 2.2, 0));
    for (let i = 0; i < 4; i++) q.l.push(box(0.62, 0.05, 0.02, 0, 1.75, 0.45).rotateY((i / 4) * P2)); q.y.push(cyl(0.02, 0.02, 0.5, 5, 0, 2.55)); q.l.push(new THREE.OctahedronGeometry(0.09).translate(0, 2.84, 0));
    const tower = K.part(root, q); tower.position.set(-0.22, 0, -0.18);
    const lamp = K.part(tower, { d: [cyl(0.13, 0.13, 0.2, 10).rotateZ(Math.PI / 2).translate(0.5, 0, 0)], l: [cyl(0.115, 0.115, 0.02, 10).rotateZ(Math.PI / 2).translate(0.61, 0, 0)] }); lamp.position.y = 1.96;
    return { root, glow: K.glow, pose(o, t, run) { tower.position.y = mix(-1.45, 0.04, o); lamp.rotation.y = -0.6 + Math.sin(t * 0.7) * 1.1 * run; } };
  },
  /** 기록 단말: 접힌 화면 셋이 펴지고 위에 빛 고리가 뜬다 */
  terminal() {
    const K = new Kit(), root = new THREE.Group(), p = plinth(8, 0.95);
    p.d.push(cyl(0.42, 0.56, 0.62, 8, 0, 0.5)); p.s.push(cyl(0.5, 0.46, 0.1, 8, 0, 0.84), box(0.7, 0.07, 0.4, 0, 0.78, 0.6)); p.l.push(box(0.56, 0.02, 0.26, 0, 0.825, 0.62));
    for (const x of [-0.9, 0.9]) { p.s.push(box(0.3, 0.85, 0.34, x, 0.6, -0.35)); p.d.push(box(0.32, 0.06, 0.36, x, 0.4, -0.35), box(0.32, 0.06, 0.36, x, 0.72, -0.35)); p.l.push(box(0.2, 0.05, 0.02, x, 0.88, -0.17), box(0.12, 0.05, 0.02, x, 0.56, -0.17)); }
    K.part(root, p);
    const arms = [-1, 0, 1].map((i) => { const hub = new THREE.Group(); hub.position.set(0, 0.9, -0.12); root.add(hub);
      const w = K.part(hub, { d: [box(0.8, 0.62, 0.06, 0, 0.42)], s: [box(0.86, 0.06, 0.08, 0, 0.75), box(0.86, 0.06, 0.08, 0, 0.09), box(0.08, 0.2, 0.06, 0, 0)], l: [0, 1, 2, 3].map((k) => box([0.62, 0.42, 0.54, 0.3][(k + i + 1) % 4], 0.055, 0.02, -0.05, 0.6 - k * 0.12, 0.04)) }); return { hub, w, i }; });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 5, 28).rotateX(Math.PI / 2), K.glow); root.add(halo);
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), K.glow); root.add(orb);
    return { root, glow: K.glow, pose(o, t, run) {
      arms.forEach(({ hub, w, i }) => { hub.rotation.y = -i * 0.75 * o; hub.position.x = i * 0.72 * o; hub.position.z = -0.12 + Math.abs(i) * 0.2 * o - Math.abs(i) * 0.05 * (1 - o); w.rotation.x = mix(1.2, -0.12, o); w.position.y = mix(-0.05, 0.12, o); });
      halo.position.y = orb.position.y = mix(0.95, 2.15, o) + Math.sin(t * 1.7) * 0.04 * run; halo.rotation.set(Math.sin(t) * 0.4 * run, 0, Math.cos(t * 0.8) * 0.4 * run); halo.scale.setScalar(mix(0.3, 1.15, o)); orb.rotation.y = t * 1.4; orb.scale.setScalar(mix(0.5, 1, o));
    } };
  },
  /** 도관: 땅을 가로지르는 굵은 관의 이음매. 잠금 고리가 돌아 열리면 빛이 흐른다 */
  conduit() {
    const K = new Kit(), root = new THREE.Group(), p = parts();
    const tube = (R: number, L: number, x: number) => cyl(R, R, L, 12).rotateZ(Math.PI / 2).translate(x, 0.62, 0);
    p.s.push(tube(0.36, 0.72, -1.15), tube(0.36, 0.72, 1.15)); p.d.push(tube(0.43, 0.12, -0.8), tube(0.43, 0.12, 0.8), tube(0.43, 0.12, -1.5), tube(0.43, 0.12, 1.5), tube(0.29, 1.5, 0)); p.l.push(tube(0.37, 0.1, -1.15), tube(0.37, 0.1, 1.15));
    for (const x of [-1.15, 1.15]) p.d.push(box(0.4, 0.4, 0.9, x, 0.2)); for (const x of [-1.62, 1.62]) p.s.push(new THREE.SphereGeometry(0.37, 12, 8).translate(x, 0.62, 0), cyl(0.36, 0.36, 0.7, 12, x, 0.27)); for (const x of [-1.62, 1.62]) p.d.push(cyl(0.46, 0.5, 0.14, 12, x, 0.05)); for (const z of [-1, 1]) { p.s.push(box(1.5, 0.3, 0.26, 0, 0.15, z * 0.72)); p.y.push(box(1.5, 0.05, 0.28, 0, 0.31, z * 0.72)); }
    p.d.push(box(0.28, 0.5, 0.3, 0.42, 0.5, 0.78)); p.l.push(box(0.18, 0.12, 0.02, 0.42, 0.62, 0.935)); K.part(root, p);
    const rings = [-0.42, 0, 0.42].map((x, i) => { const q = parts(), R = i === 1 ? 0.66 : 0.52; q.s.push(new THREE.TorusGeometry(R, 0.085, 6, 20).rotateY(Math.PI / 2)); for (let k = 0; k < 6; k++) q.y.push(box(0.2, 0.13, 0.16, 0, R + 0.04).rotateX((k / 6) * P2)); const g = K.part(root, q); g.position.set(x, 0.62, 0); return g; });
    const flow = new THREE.Mesh(tube(0.31, 1.35, 0), K.glow); root.add(flow);
    const fins = [0, 1].map(() => K.part(root, { s: [beam(V(0, 0, 0), V(0, 0.95, 0), 0.34, 0.1)], l: [box(0.05, 0.6, 0.11, 0, 0.55)], y: [box(0.36, 0.07, 0.12, 0, 0.93)] }));
    return { root, glow: K.glow, pose(o, t, run) { rings.forEach((g, i) => { g.rotation.x = o * (i % 2 ? -1 : 1) * 1.05 + t * (i % 2 ? -0.5 : 0.35) * run; }); flow.visible = o > 0.4; fins.forEach((f, i) => { f.position.set(0, mix(0.1, 0.42, o), (i ? 1 : -1) * 0.74); f.rotation.x = (i ? 1 : -1) * mix(0, 0.4, o); }); } };
  },
  /** 관문: 두 기둥 사이 차단봉이 올라간다 */
  gate() {
    const K = new Kit(), root = new THREE.Group(), p = parts();
    p.d.push(box(2.5, 0.08, 1.2, 0, 0.04)); for (let i = 0; i < 5; i++) p.y.push(box(0.22, 0.02, 0.1, -0.8 + i * 0.4, 0.09, 0.5));
    for (const x of [-1.05, 1.05]) { p.s.push(box(0.4, 1.7, 0.5, x, 0.85), box(0.3, 0.5, 0.4, x, 1.9)); p.d.push(box(0.5, 0.2, 0.62, x, 0.16), box(0.46, 0.1, 0.56, x, 1.68)); p.y.push(box(0.42, 0.09, 0.52, x, 0.5)); p.l.push(box(0.12, 0.7, 0.02, x, 1.1, 0.26), box(0.12, 0.7, 0.02, x, 1.1, -0.26)); }
    p.d.push(box(2.3, 0.16, 0.3, 0, 2.08)); p.s.push(box(2.0, 0.1, 0.42, 0, 2.2)); p.l.push(box(1.3, 0.07, 0.02, 0, 2.08, 0.16), box(1.3, 0.07, 0.02, 0, 2.08, -0.16));
    p.s.push(box(0.6, 0.85, 0.6, 1.5, 0.46, -0.75)); p.d.push(box(0.7, 0.08, 0.7, 1.5, 0.92, -0.75)); p.l.push(box(0.4, 0.2, 0.02, 1.5, 0.62, -0.44)); K.part(root, p);
    const bar = K.part(root, { s: [0, 2, 4].map((i) => box(0.33, 0.1, 0.09, 0.17 + i * 0.33)), y: [1, 3].map((i) => box(0.33, 0.1, 0.09, 0.17 + i * 0.33)), d: [box(0.26, 0.2, 0.16, -0.05)] }); bar.position.set(-0.8, 0.62, 0.36);
    const beacons = [-1.05, 1.05].map((x) => { const g = K.part(root, { d: [cyl(0.12, 0.14, 0.08, 8)], l: [box(0.18, 0.13, 0.07, 0, 0.1)] }); g.position.set(x, 2.2, 0); return g; });
    return { root, glow: K.glow, pose(o, t, run) { bar.rotation.z = o * 1.35; beacons.forEach((b, i) => { b.rotation.y = t * 2.6 * run * (i ? -1 : 1); }); } };
  },
  /** 회랑 등불: 굽은 기둥 끝에 매달린 등 */
  lantern() {
    const K = new Kit().tint(0x8f8fa2, 0x3c3b48, 0xb8954e, 0.4, 0.5), root = new THREE.Group(), p = plinth(8, 0.8);
    p.d.push(cyl(0.2, 0.32, 0.5, 8, 0, 0.45)); K.part(root, p);
    const q = parts(); let was = V(0, 0, 0); for (let i = 1; i <= 9; i++) { const k = i / 9, n = V(k < 0.6 ? -Math.sin(k * 2.6) * 0.16 : -0.16 + (k - 0.6) * 2.0, 2.3 * Math.sin(Math.min(1, k * 1.12) * 1.5), 0); q.s.push(beam(was, n, 0.13 - k * 0.05, 0.13 - k * 0.05)); was = n; }
    q.y.push(cyl(0.16, 0.16, 0.06, 8, 0, 0.1), new THREE.OctahedronGeometry(0.1).translate(was.x + 0.04, was.y, 0)); const post = K.part(root, q);
    const lamp = K.part(post, { d: [cyl(0.02, 0.02, 0.3, 5, 0, -0.15), new THREE.ConeGeometry(0.34, 0.22, 6).translate(0, -0.36, 0), cyl(0.27, 0.2, 0.09, 6, 0, -0.98)], y: [0, 1, 2, 3, 4, 5].map((i) => box(0.035, 0.5, 0.035, 0.25, -0.7).rotateY((i / 6) * P2)), l: [new THREE.OctahedronGeometry(0.2).scale(1, 1.2, 1).translate(0, -0.7, 0)] }); lamp.position.copy(was);
    const motes = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), K.glow); m.userData.a = (i / 3) * P2; root.add(m); return m; });
    return { root, glow: K.glow, pose(o, t, run) { post.position.y = mix(-0.75, 0.55, o); lamp.rotation.z = Math.sin(t * 1.2) * 0.12 * run; motes.forEach((m, i) => { const a = (m.userData.a as number) + t * 0.6 * run; m.position.set(Math.cos(a) * 0.72, mix(0.3, 0.75 + i * 0.3, o) + Math.sin(t * 1.4 + i) * 0.05, Math.sin(a) * 0.72); m.visible = o > 0.1; }); } };
  },
};

export function buildPost(look: PostLook, seed: number): TowerKit { return BUILD[look](fieldRng(seed + 29)); }
