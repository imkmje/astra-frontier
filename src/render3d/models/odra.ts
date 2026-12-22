/**
 * 오드라 병력 (심층족 굴착 무리): 5.66 애벌레·딱정벌레 모양을 버리고 외계 생물로 다시 지음.
 * 황토빛 돌판이 살 위로 자라고, 판과 판 사이 틈에서 금빛이 샌다. 미친 심층 무리(cd_*)도 같은 몸을 쓴다.
 */
import * as THREE from 'three';
import { glowMat, idlePhase } from '../frontierModels';
import { strikeOf } from '../strike';
import { TAU, V, hullX, kitMat, lit, mesh, ngon, step } from '../shapeKit';
import { alienMats, flesh, hulk, scythe, strands, tripod, type AlienMats } from '../alienKit';

const mats = () => ({ ...alienMats(0xc09450, 0x86602f, 0x744a38, 0x4e3226, 0xeadcb4, 0xffc23a, 1.6), sac: kitMat(glowMat(0xffa51e, 0.7)) });
/** 모난 돌판 한 장 (윗면이 깎인 다각 기둥) */
const slab = (g: THREE.Object3D, x: number, y: number, z: number, l: number, h: number, w: number, rx: number, rz: number, m: THREE.Material) => { const o = mesh(new THREE.CylinderGeometry(0.62, 1, 1, 6).rotateY(Math.PI / 6).scale(l, h, w), m, x, y, z); o.rotation.set(rx, 0, rz); g.add(o); };
/** 세 갈래로 벌어지는 돌 부리. 오므리면 땅을 뚫는 송곳이 된다 */
function drill(h: THREE.Object3D, open: number, len: number, r: number, m: AlienMats): void {
  h.add(lit(new THREE.IcosahedronGeometry(r * 0.6, 1), m.glow, r * 0.2, 0, 0));
  for (let i = 0; i < 3; i++) { const o = new THREE.Group(); o.rotation.x = ((i + 1.5) / 3) * TAU; h.add(o); const p = new THREE.Group(); p.position.y = r * 0.35; p.rotation.z = open; o.add(p); p.add(mesh(hullX([[ngon(5, r * 0.45, r * 0.8), -r * 0.7], [ngon(5, r * 0.4, r * 0.7), len * 0.35, 1, 0], [ngon(5, r * 0.06, r * 0.08), len, 1, -r * 0.4]]), i === 0 ? m.rim : m.shell)); for (const u of [0.3, 0.55]) p.add(mesh(new THREE.ConeGeometry(r * 0.1, r * 0.45, 4).rotateZ(Math.PI + 0.3), m.blade, len * u, -r * 0.35, 0)); }
}

/** 굴벌레: 뒷다리가 없다. 굵은 두 팔로 땅을 끌어당기며 돌 부리를 앞세워 헤엄치듯 나아간다 */
function worm(ph0: number): THREE.Group {
  const m = mats(), k = strikeOf(ph0), ph = k.ph, walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, id = idlePhase(ph0), br = id >= 0 ? Math.sin(id) : 0, g = new THREE.Group();
  const dx = k.n(0, -0.16, 0.3), y = 0.4 + (walk ? 0.04 * Math.cos(a * 2) : 0) + br * 0.025 + k.n(0, 0.12, -0.04);
  for (const s of [-1, 1]) { const [px, up] = step(ph, s > 0 ? 0 : 0.5, 0.56, 0.2, 0.56), toe = V(k.n(0.52 + px, 0.3 + px, 0.78), 0.05 + up + k.n(0, 0.42, 0), s * 0.44), el = V(0.18 + dx + px * 0.4, y + 0.24 + k.n(0, 0.2, 0), s * 0.48); flesh(g, [V(0.12 + dx, y + 0.02, s * 0.18), el, toe], [0.14, 0.12, 0.09], m.flesh, 5, 1);
    slab(g, el.x, el.y + 0.03, el.z, 0.15, 0.14, 0.14, s * 0.3, 0.2, m.shell); for (const q of [-0.5, 0.1, 0.7]) g.add(mesh(new THREE.ConeGeometry(0.045, 0.24, 4).rotateZ(-Math.PI / 2).rotateY(-s * q), m.blade, toe.x + 0.11, toe.y, toe.z + s * q * 0.14)); }
  const w = (i: number) => 0.09 * Math.sin(a - i) + 0.04 * br * i * 0.5, c = [V(0.3 + dx, y, 0), V(0 + dx * 0.7, y + 0.03, w(0.5)), V(-0.42, 0.26, w(1.4)), V(-0.86, 0.15, w(2.3)), V(-1.3, 0.12, w(3.2))]; flesh(g, c, [0.16, 0.24, 0.19, 0.11, 0.01], m.flesh, 7);
  for (let i = 0; i < 4; i++) { const p = c[0].clone().lerp(c[2], i / 3), q = 1 - i * 0.17; slab(g, p.x - 0.04, p.y + 0.21 * q, p.z, 0.19 * q, 0.24 * q, 0.27 * q, 0, 0.35, i % 2 ? m.rim : m.shell); if (i) g.add(lit(new THREE.BoxGeometry(0.05, 0.12, 0.36 * q), m.glow, p.x + 0.13, p.y + 0.2 * q, p.z)); }
  const h = new THREE.Group(); h.position.set(0.42 + dx, y, 0); h.rotation.z = k.n(0.05 + br * 0.06, 0.4, -0.2); g.add(h); drill(h, k.n(0.2 + 0.05 * br, 0.85, 0.04), 0.52, 0.2, m); return g;
}
/** 산낭 포격충: 짧은 세 다리 위의 돌 화분에 산주머니가 앉아 있고, 앞으로 휜 돌 대롱으로 쏘아 올린다 */
function spitter(ph: number): THREE.Group {
  const m = mats(), A = tripod(ph, m, { y: 0.82, span: 0.86, slim: 0.62, body: 0.46, spike: 0 }), { b, k, br, a } = A, q = k.n(1 + 0.03 * br + 0.02 * Math.sin(a), 1.16, 0.84);
  b.add(mesh(new THREE.IcosahedronGeometry(0.5, 2).scale(q, q, q), m.sac, -0.1, 0.52, 0)); for (let i = 0; i < 6; i++) { const t = ((i + 0.5) / 6) * TAU, c = Math.cos(t), s = Math.sin(t), R = 0.5 * q; scythe(b, [V(-0.1 + c * 0.4, 0.12, s * 0.4), V(-0.1 + c * R * 1.12, 0.52, s * R * 1.12), V(-0.1 + c * R * 0.62, 0.62 + R * 0.72, s * R * 0.62)], 0.11, m.shell, m.rim, 0.8); slab(b, c * 0.36, 0.06, s * 0.36, 0.2, 0.24, 0.2, 0, 0, i % 2 ? m.shell : m.rim); }
  const e = V(k.n(0.62, 0.34, 0.86), k.n(1.02, 1.34, 0.92), 0); flesh(b, [V(-0.02, 0.86, 0), V(0.2, 1.12, 0), e], [0.2, 0.13, 0.15], m.flesh, 8); const d = Math.atan2(e.y - 1.12, e.x - 0.2); b.add(mesh(new THREE.TorusGeometry(0.15, 0.055, 5, 9).rotateY(Math.PI / 2).rotateZ(d), m.shell, e.x, e.y, 0)); b.add(lit(new THREE.IcosahedronGeometry(k.n(0.1, 0.17, 0.05), 1), m.glow, e.x, e.y, 0)); return A.g;
}
/** 굴착 거수: 절벽 한 조각을 등에 진 거구. 두 손은 바위를 파는 돌 삽 */
function digger(ph: number): THREE.Group {
  const m = mats(), A = hulk(ph, m, { arm: 'spade', wide: 1.1, elbow: 1.05 }), { b, h, k, br } = A;
  for (const [x, y, z, l, hh, w, rx, rz] of [[0.34, 0.5, 0, 0.42, 0.5, 0.62, 0, -0.25], [-0.16, 0.66, 0.2, 0.42, 0.72, 0.42, 0.18, 0.1], [-0.2, 0.6, -0.28, 0.4, 0.56, 0.36, -0.25, 0.12], [-0.62, 0.52, 0.04, 0.4, 0.62, 0.52, 0, 0.35], [-1.0, 0.26, 0, 0.32, 0.42, 0.36, 0, 0.6]] as const) slab(b, x, y, z, l, hh, w, rx, rz, Math.abs(z) > 0.25 || x < -0.9 ? m.rim : m.shell);
  for (const [x, y] of [[0.1, 0.52], [-0.42, 0.55], [-0.82, 0.36]] as const) b.add(lit(new THREE.TorusGeometry(0.5, 0.035, 4, 10, Math.PI).rotateY(Math.PI / 2).scale(1, 0.8, 1.05), m.glow, x, y - 0.32, 0));
  drill(h, k.n(0.2 + 0.04 * br, 0.75, 0.04), 0.72, 0.32, m); return A.g;
}
/** 알집 운반자: 납작한 등에 돌기둥 울타리를 두르고 그 안에 빛나는 알을 품은 거구 */
function eggsac(ph: number): THREE.Group {
  const m = mats(), A = hulk(ph, m, { arm: 'club', y: 0.86, wide: 1.05, elbow: 0.7 }), { b, h, a, br } = A;
  for (const [i, [x, y, z, r]] of ([[0.2, 0.62, 0.2, 0.27], [0.12, 0.6, -0.24, 0.25], [-0.28, 0.64, 0.26, 0.28], [-0.36, 0.62, -0.22, 0.27], [-0.72, 0.52, 0.06, 0.25], [-0.08, 0.98, 0, 0.27], [-0.44, 0.92, 0.04, 0.24]] as const).entries()) { const q = r * (1 + 0.05 * Math.sin(a * 2 + i) + 0.05 * br); b.add(mesh(new THREE.IcosahedronGeometry(1, 1).scale(q, q * 1.2, q), m.sac, x, y, z)); }
  for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU, c = Math.cos(t), s = Math.sin(t), l = 0.62 + 0.2 * ((i * 4) % 3); scythe(b, [V(-0.24 + c * 0.66, 0.24, s * 0.5), V(-0.24 + c * 0.86, 0.3 + l * 0.6, s * 0.68), V(-0.24 + c * 0.6, 0.4 + l, s * 0.46)], 0.17, m.shell, m.rim, 0.85); }
  drill(h, A.k.n(0.16 + 0.03 * br, 0.5, 0.05), 0.42, 0.24, m); slab(b, 0.68, 0.24, 0, 0.26, 0.26, 0.34, 0, -0.35, m.shell); strands(b, [V(0.1, -0.36, 0.2), V(-0.2, -0.4, -0.16), V(-0.5, -0.36, 0.12)], 0.3, 0.07, m.dark, a, br); return A.g;
}
export const ODRA_ALIENS = { worm, spitter, digger, eggsac };
