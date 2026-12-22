/**
 * 우르샤 병력 (심층족 심해 무리): 5.69 문어·오징어·아귀 모양과 만화 같은 눈을 버리고 심해의 외계 생물로 다시 지음.
 * 짙은 남빛 살과 외투막, 틈마다 새는 얼음빛. 미친 심층 무리(cd_*)도 같은 몸을 쓴다.
 */
import * as THREE from 'three';
import { idlePhase } from '../frontierModels';
import { strikeOf } from '../strike';
import { TAU, V, lit, mesh, step } from '../shapeKit';
import { alienMats, flesh, plate, scythe, strands } from '../alienKit';

const mats = () => alienMats(0x24598a, 0x4d8fb8, 0x2f5478, 0x16304c, 0xbcd8e6, 0xa8ecff, 1.7);
type V3 = THREE.Vector3;
const pose = (ph0: number) => {
  const k = strikeOf(ph0), ph = k.ph, walk = ph >= 0 && ph < 1, id = idlePhase(ph0);
  return { k, ph, walk, a: walk ? ph * TAU : 0, br: id >= 0 ? Math.sin(id) : 0 };
};
const ball = (g: THREE.Object3D, p: V3, x: number, y: number, z: number, m: THREE.Material) => g.add(mesh(new THREE.IcosahedronGeometry(1, 2).scale(x, y, z), m, p.x, p.y, p.z));

/** 촉수 유생: 꼿꼿이 선 줄기 끝에 다섯 갈래로 벌어지는 입. 굵은 밑동 셋을 말아 가며 기고, 늘어뜨린 두 팔을 감아올렸다가 후려친다 */
function tendril(ph0: number): THREE.Group {
  const m = mats(), { k, ph, walk, a, br } = pose(ph0), g = new THREE.Group();
  const dx = k.n(0, -0.12, 0.2), y = 0.34 + (walk ? 0.03 * Math.cos(a * 3) : 0) + br * 0.015, w = 0.05 * Math.sin(a) + 0.03 * br;
  for (let i = 0; i < 3; i++) { // 땅을 짚고 바깥으로 말리는 밑동
    const t = ((i + 0.5) / 3) * TAU, d = V(Math.cos(t), 0, Math.sin(t)), [px, up] = step(ph, i / 3, 0.4, 0.1, 0.62), f = V(d.x * 0.46 + px, 0.08 + up, d.z * 0.46), n = d.clone().applyAxisAngle(V(0, 1, 0), 0.9);
    flesh(g, [V(d.x * 0.06, y + 0.08, d.z * 0.06), V(d.x * 0.3 + px * 0.5, y * 0.75 + up * 0.5, d.z * 0.3), f, f.clone().addScaledVector(d, 0.16).addScaledVector(n, 0.12), f.clone().addScaledVector(n, 0.26).add(V(0, 0.06, 0))], [0.2, 0.17, 0.12, 0.07, 0.01], m.flesh, 7);
  }
  const L = k.n(w, -0.26, 0.34), top = V(0.1 + L + dx, y + 0.84 - Math.max(0, L) * 0.35, 0);
  flesh(g, [V(0, y - 0.02, 0), V(-0.08 + dx * 0.5, y + 0.34, w * 0.5), V(-0.02 + L * 0.6 + dx, y + 0.64, 0), top], [0.23, 0.16, 0.13, 0.17], m.flesh, 9);
  // 줄기를 감싸 오르는 외투막 두 겹
  for (const [u, s] of [[0.1, 1], [0.32, -1]] as const) scythe(g, [V(0.12, y + u, s * 0.14), V(-0.2 + dx * 0.5, y + u + 0.2, s * 0.12), V(-0.2 + L * 0.5 + dx, y + u + 0.52, -s * 0.12)], 0.19, m.shell, m.rim, 0.3);
  const h = new THREE.Group(); h.position.copy(top); h.rotation.z = k.n(0.35 + br * 0.06, 0.95, -0.35); g.add(h);
  h.add(lit(new THREE.IcosahedronGeometry(0.15, 1).scale(0.6, 1, 1), m.glow, 0.07, 0, 0));
  const open = k.n(0.26 + br * 0.03 + 0.02 * Math.sin(a), 0.44, 0.16);
  for (let i = 0; i < 5; i++) { const o = new THREE.Group(); o.rotation.x = (i / 5) * TAU; h.add(o); scythe(o, [V(-0.06, 0.1, 0), V(0.2, 0.17 + open * 0.6, 0), V(0.46, 0.08 + open, 0)], 0.17, m.shell, m.rim, 0.28); }
  // 목에서 늘어진 굵은 채찍 팔 둘. 끝은 안으로 말린다
  for (const s of [-1, 1]) {
    const q = 0.05 * Math.sin(a + s) + 0.03 * br * s, r = V(-0.02 + L * 0.6 + dx, y + 0.6, s * 0.1);
    const e1 = V(k.n(0.06, -0.3, 0.55) + dx, y + k.n(0.52, 0.95, 0.5), s * k.n(0.44, 0.42, 0.32)), e2 = V(k.n(0.24, -0.42, 1.0) + q, y + k.n(0.06, 1.3, 0.08), s * k.n(0.56, 0.48, 0.22)), e3 = V(k.n(0.5, -0.12, 1.34) + q, k.n(0.18, y + 1.5, 0.12), s * k.n(0.44, 0.4, 0.06));
    flesh(g, [r, e1, e2, e3], [0.11, 0.095, 0.08, 0.012], m.flesh, 7, 3);
  }
  return g;
}

/** 묵액 사출충: 부푼 먹주머니에서 굵기가 다른 관 셋이 솟아 앞으로 휜다. 관을 뒤로 젖혔다가 내밀며 먹을 뿜는다 */
function inker(ph0: number): THREE.Group {
  const m = mats(), { k, ph, walk, a, br } = pose(ph0), g = new THREE.Group();
  const y = 0.5 + (walk ? 0.03 * Math.cos(a * 2) : 0) + br * 0.015, q = k.n(1 + 0.03 * br, 1.14, 0.86);
  // 바닥을 미는 넓은 자락 여섯
  for (let i = 0; i < 6; i++) {
    const t = ((i + 0.5) / 6) * TAU, d = V(Math.cos(t), 0, Math.sin(t)), [px, up] = step(ph, i % 2 ? 0.5 : 0, 0.36, 0.1, 0.6), toe = V(d.x * 0.62 + px, 0.03 + up, d.z * 0.62);
    scythe(g, [V(d.x * 0.26, y - 0.04, d.z * 0.26), V(d.x * 0.52 + px * 0.5, y * 0.55 + up * 0.6, d.z * 0.52), toe], 0.2, m.shell, m.rim, 0.32);
  }
  ball(g, V(-0.2, y + 0.22, 0), 0.42 * q, 0.38 * q, 0.42 * q, m.dark); ball(g, V(0.02, y + 0.02, 0), 0.38, 0.17, 0.36, m.flesh);
  for (let i = 0; i < 5; i++) { const t = (i / 5 - 0.4) * 2.6; scythe(g, [V(0.02, y + 0.12, Math.sin(t) * 0.3), V(-0.24, y + 0.3 + 0.34 * q * Math.cos(t), Math.sin(t) * 0.48 * q), V(-0.62 * q, y + 0.2, Math.sin(t) * 0.24)], 0.07, m.rim, m.shell, 0.5); }
  // 관 셋
  const L = k.n(0.04 * br + 0.03 * Math.sin(a), -0.3, 0.3);
  for (const [z, H, r, f] of [[0, 1.05, 0.135, 0.62], [-0.25, 0.78, 0.1, 0.46], [0.24, 0.62, 0.115, 0.5]] as const) {
    const e = V(f + L * 1.25, y + H - Math.max(0, L) * 0.5, z * 1.25), c = [V(-0.06, y + 0.2, z * 0.6), V(-0.1 + L * 0.5, y + H * 0.66, z), V(f * 0.45 + L, y + H * 1.06, z * 1.2), e];
    flesh(g, c, [r * 1.5, r, r * 0.85, r * 1.15], m.flesh, 8, 3); const o = new THREE.Group(); o.position.copy(e); o.rotation.z = -0.22 + L * -0.3; g.add(o);
    o.add(mesh(new THREE.TorusGeometry(r * 1.12, r * 0.34, 5, 10).rotateY(Math.PI / 2), m.rim)); o.add(lit(new THREE.IcosahedronGeometry(r * 0.85, 1).scale(0.6, 1, 1), m.glow, r * 0.1, 0, 0));
    for (const u of [0.35, 0.6]) { const p = new THREE.CatmullRomCurve3(c, false, 'centripetal').getPoint(u); g.add(mesh(new THREE.TorusGeometry(r * 1.08, r * 0.2, 4, 9).rotateX(Math.PI / 2).rotateZ(-0.35), m.shell, p.x, p.y, p.z)); }
  }
  return g;
}

/** 늪 거수: 겹겹이 처진 외투막을 끌고 다니는 넓은 거구. 말린 두 팔을 들어 땅을 내리치고, 가슴의 세로로 갈라진 입에서 빛이 샌다 */
function bog(ph0: number): THREE.Group {
  const m = mats(), { k, ph, walk, a, br } = pose(ph0), g = new THREE.Group();
  const y = 0.95 + (walk ? 0.03 * Math.cos(a * 2) : 0) + br * 0.025, dx = k.n(0, -0.16, 0.22);
  for (const s of [-1, 1]) for (const back of [0, 1]) { // 외투막 밑의 뭉툭한 발
    const [px, up] = step(ph, (s > 0) === !back ? 0 : 0.5, 0.56, 0.12, 0.62), toe = V((back ? -0.8 : 0.1) + px, 0.1 + up, s * 0.56);
    flesh(g, [V(toe.x * 0.7, y - 0.1, s * 0.4), toe.clone().add(V(0, 0.32, 0)), toe], [0.32, 0.24, 0.28], m.dark, 8);
  }
  const b = new THREE.Group(); b.position.set(dx, y, 0); b.rotation.z = k.n(0.02 * br, 0.18, -0.14); g.add(b);
  flesh(b, [V(-1.5, -0.62, 0.05 * Math.sin(a)), V(-1.0, -0.12, 0), V(-0.35, 0.16, 0), V(0.3, 0.12, 0), V(0.66, -0.06, 0)], [0.1, 0.46, 0.68, 0.56, 0.26], m.flesh, 10);
  // 겹겹의 외투막과 처진 자락
  for (let i = 0; i < 4; i++) plate(b, 0.3 - i * 0.42, 0.2 - i * i * 0.05, 0, 0.6 - i * 0.03, 0.6 - i * 0.07, 0.96 - i * 0.09, 0.12 + i * 0.12, m.shell, m.rim);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = 0.3 - i * 0.38, wv = 0.07 * Math.sin(a + i * 1.1) + 0.03 * br;
    scythe(b, [V(x, 0.02 - i * 0.05, s * 0.76), V(x - 0.04, -0.3, s * (1.0 - i * 0.05) + wv * s), V(x - 0.12 + wv, -0.72 + (i % 2) * 0.12, s * (0.9 - i * 0.06))], 0.22, m.shell, m.rim, 0.28);
  }
  // 등에서 솟아 머리 위로 굽는 두건 막
  scythe(b, [V(-0.62, 0.42, 0), V(-0.36, 1.12, 0), V(0.62, 1.2 + 0.03 * br, 0)], 0.62, m.shell, m.rim, 0.2);
  for (const s of [-1, 1]) scythe(b, [V(-0.7, 0.36, s * 0.34), V(-0.62, 0.95, s * 0.72), V(0.16, 1.0 + 0.03 * br, s * 0.92)], 0.36, m.shell, m.rim, 0.24);
  // 세로로 갈라진 입: 좌우로 벌어지는 두 잎
  const h = new THREE.Group(); h.position.set(0.72, 0.02, 0); b.add(h); const open = k.n(0.2 + 0.05 * br, 0.62, 0.1);
  h.add(lit(new THREE.IcosahedronGeometry(1, 1).scale(0.12, 0.36, 0.13), m.glow, 0.04, 0, 0));
  for (const s of [-1, 1]) {
    const o = new THREE.Group(); o.position.z = s * 0.1; o.rotation.y = -s * open; h.add(o);
    scythe(o, [V(-0.12, 0.46, s * 0.1), V(0.24, 0.04, s * 0.13), V(-0.08, -0.46, s * 0.06)], 0.2, m.rim, m.rim, 0.55);
    for (let i = 0; i < 4; i++) o.add(mesh(new THREE.ConeGeometry(0.035, 0.2, 4).rotateX(-s * Math.PI / 2), m.blade, 0.2 - Math.abs(i - 1.5) * 0.07, 0.24 - i * 0.16, -s * 0.02));
  }
  // 끝이 말린 두 팔
  for (const s of [-1, 1]) {
    const [px, up] = step(ph, s > 0 ? 0.25 : 0.75, 0.56, 0.18, 0.62), hand = V(k.n(1.02 + px, 0.5, 1.62), k.n(0.3 + up, 2.05, 0.28), s * k.n(0.86, 0.72, 0.5));
    const el = V(k.n(0.78 + px * 0.4, 0.32, 1.05) + dx * 0.5, k.n(1.18 + up * 0.4, 1.72, 1.12), s * k.n(1.2, 1.16, 0.88));
    flesh(g, [V(0.28 + dx, y + 0.16, s * 0.62), el, hand.clone().lerp(el, 0.35).add(V(0.1, 0, 0)), hand], [0.36, 0.3, 0.25, 0.22], m.flesh, 9, 3);
    // 소용돌이로 말린 끝
    const c: V3[] = [], R: number[] = []; for (let i = 0; i < 7; i++) { const t = -1.9 + i * 0.95, r = 0.27 * (1 - i / 8.5); c.push(V(hand.x + 0.06 + Math.cos(t) * r, hand.y + 0.02 + Math.sin(t) * r, hand.z + s * i * 0.018)); R.push(0.19 * (1 - i / 8)); }
    flesh(g, c, R, m.flesh, 7); g.add(lit(new THREE.IcosahedronGeometry(0.09, 0), m.glow, hand.x + 0.06, hand.y + 0.02, hand.z + s * 0.15));
    plate(g, el.x - 0.02, el.y - 0.02, el.z, 0.36, 0.3, 0.34, 0.3, m.shell, m.rim, -s * 0.5);
    for (const u of [0.25, 0.55, 0.85]) { const p = el.clone().lerp(hand, u); g.add(lit(new THREE.IcosahedronGeometry(0.05, 0), m.glow, p.x + 0.06, p.y + 0.02, p.z + s * 0.24)); }
  }
  return g;
}

/** 심해 감시안: 끊어진 고리 둘이 검은 구슬을 감싸고 떠다닌다. 구슬에 세로로 갈라진 빛 한 줄기가 앞을 훑는다 */
function eye(ph0: number): THREE.Group {
  const m = mats(), walk = ph0 >= 0 && ph0 < 1, id = idlePhase(ph0), t = walk ? ph0 * TAU : id >= 0 ? id : 0, live = walk || id >= 0 ? 1 : 0, g = new THREE.Group();
  const y = 1.5 + 0.07 * Math.sin(t) * live, look = 0.22 * Math.sin(t) * live;
  const o = new THREE.Group(); o.position.y = y; o.rotation.set(0, look, 0.1); g.add(o);
  o.add(mesh(new THREE.IcosahedronGeometry(0.4, 2), m.dark)); o.add(lit(new THREE.IcosahedronGeometry(1, 2).scale(0.1, 0.33, 0.075), m.glow, 0.36, 0, 0));
  for (const s of [-1, 1]) scythe(o, [V(0.14, 0.42, s * 0.1), V(0.36, 0, s * 0.27), V(0.14, -0.42, s * 0.1)], 0.13, m.rim, m.rim, 0.5);
  // 끊어진 고리 둘
  const ring = (r: number, w: number, from: number, len: number, rx: number, ry: number, mt: THREE.Material, tip: THREE.Material) => {
    const q = new THREE.Group(); q.position.y = y; q.rotation.set(rx, ry, 0); g.add(q);
    const at = (u: number) => V(Math.cos(from + u * len) * r, Math.sin(from + u * len) * r, 0), pts = Array.from({ length: 9 }, (_, i) => at(i / 8));
    flesh(q, pts, [0.012, w * 0.7, w, w, w, w, w, w * 0.7, 0.012], mt, 6); for (const u of [0.25, 0.5, 0.75]) { const p = at(u).multiplyScalar(1.08); scythe(q, [at(u), p, at(u - 0.1).multiplyScalar(1.38)], w * 1.4, mt, tip, 0.5); }
  };
  ring(0.66, 0.085, 0.7, 4.9, 0.25 * Math.sin(t) * live, 0.35, m.shell, m.rim); ring(0.56, 0.06, 2.0, 4.4, Math.PI / 2 + 0.2 * Math.cos(t) * live, 0.25, m.rim, m.blade);
  // 아래로 끌리는 베일
  strands(g, [V(-0.1, y - 0.34, 0), V(0.02, y - 0.36, 0.17), V(0.02, y - 0.36, -0.17), V(-0.24, y - 0.28, 0.14), V(-0.24, y - 0.28, -0.14)], 0.95, 0.075, m.flesh, t * live, 0);
  for (let i = 0; i < 3; i++) g.add(lit(new THREE.IcosahedronGeometry(0.05, 0), m.glow, -0.12 - i * 0.03, y - 0.52 - i * 0.2, 0));
  return g;
}
export const URSHA_ALIENS = { tendril, inker, bog, eye };
