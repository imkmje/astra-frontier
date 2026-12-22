/** 실라 병력: 5.65 외계 생물로 다시 지음 (네발짐승 모양은 ../beastArchive 에 보관). 잿빛 살에 진주빛 뼈, 몸 밖으로 드러난 빛나는 신경 실 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { TAU, V, kitMat, lit, mesh } from '../shapeKit';
import { hideMat, thread } from '../beastKit';
import { alienMats, column, crest, flesh, hulk, plate, scythe, strands, strider, tripod } from '../alienKit';

const mats = () => ({ ...alienMats(0x4a4560, 0x8a86a2, 0x6f6a84, 0x454158, 0xe6e0ea, 0xe8e0ff, 1.0), silk: hideMat(0xdcd5e2, 0.7), gold: kitMat(glowMat(0xffcf70, 1.3)) });

function spinner(ph: number): THREE.Group {
  const m = mats(), A = strider(ph, m, { leg: 1.12, thin: 0.72, arm: 1.15 }), { b, h, k, a, br } = A; crest(h, k, m, 0, 0.13, 0.3);
  // 머리 뒤로 끌리는 신경 실 다섯 가닥과 실이 지나는 등고리
  for (let i = 0; i < 5; i++) { const z = (i - 2) * 0.06, w = 0.06 * Math.sin(a + i) + 0.03 * br; thread(b, [V(0.3, 0.3, z), V(-0.1, 0.46, z * 1.6), V(-0.55, 0.36 + w, z * 2.6), V(-1.0, 0.02 - w, z * 3.6)], 0.012, m.glow); }
  for (const [x, r] of [[0.02, 0.2], [-0.26, 0.17]] as const) b.add(mesh(new THREE.TorusGeometry(r, 0.03, 5, 12).rotateY(Math.PI / 2), m.blade, x, 0.2, 0)); return A.g;
}
/** 거미줄 사수: 머리 대신 가로로 벌어진 뼈 활. 시위에 실 뭉치를 메겨 쏜다 */
function webber(ph: number): THREE.Group {
  const m = mats(), A = column(ph, m, { tall: 0.85, fat: 0.95, plates: 4 }), { h, k, br } = A, pull = k.n(-0.02, -0.42, 0.24), open = k.n(0, -0.12, 0.08);
  const tips = [-1, 1].map((s) => { const e = V(0.12 + open, 0.16, s * (0.84 + open * 0.6)); scythe(h, [V(0.02, 0, s * 0.03), V(0.32, 0.06, s * 0.42), e], 0.12, m.blade, m.blade, 0.6); return e; }), n = V(0.1 + pull, 0.05, 0);
  thread(h, [tips[0], n, tips[1]], 0.016, m.glow); h.add(mesh(new THREE.IcosahedronGeometry(0.15 + 0.008 * br, 1), m.silk, n.x + 0.06, n.y, 0)); h.add(lit(new THREE.TorusGeometry(0.155, 0.018, 4, 10), m.glow, n.x + 0.06, n.y, 0)); plate(h, -0.1, 0.03, 0, 0.24, 0.2, 0.22, -0.1, m.shell, m.rim);
  for (const s of [-1, 1]) thread(A.g, [A.c[2].clone().add(V(-0.1, 0, s * 0.16)), A.c[1].clone().add(V(-0.24, 0.1, s * 0.3)), V(-0.4, 0.5, s * 0.2)], 0.014, m.glow); return A.g;
}
/** 고치 수호충: 껍질 대신 엇갈려 감은 실 갑옷을 두른 거구 */
function cocoon(ph: number): THREE.Group {
  const m = mats(), A = hulk(ph, m, { arm: 'club', y: 1.0, elbow: 0.9 }), { b, h, k } = A;
  b.add(mesh(new THREE.DodecahedronGeometry(0.72, 1).scale(1.15, 0.86, 0.98), m.silk, -0.18, 0.26, 0)); for (const [x, y, z] of [[0.5, 0.5, 0.1], [0.5, -0.5, 0.2], [1.2, 0.3, 0.1], [1.2, -0.4, -0.2], [0, 0.9, 0.3]] as const) { const o = mesh(new THREE.TorusGeometry(0.74, 0.05, 5, 16).scale(1.12, 0.88, 1), m.blade, -0.18, 0.26, 0); o.rotation.set(x, y, z); b.add(o); }
  for (const z of [-0.5, 0.5]) { const o = lit(new THREE.TorusGeometry(0.77, 0.016, 4, 18).scale(1.1, 0.86, 1), m.glow, -0.18, 0.26, 0); o.rotation.set(z, z * 1.4, 0); b.add(o); }
  for (const s of [-1, 1]) scythe(h, [V(-0.14, 0.1, s * 0.22), V(0.28, 0.24, s * 0.5), V(0.62, -0.02, s * 0.3)], 0.13, m.shell, m.blade, 0.7); plate(h, -0.12, 0.1, 0, 0.3, 0.28, 0.32, -0.3, m.shell, m.rim); h.add(lit(new THREE.BoxGeometry(0.05, 0.05, k.n(0.26, 0.34, 0.2)), m.glow, 0.2, -0.02, 0)); return A.g;
}
/** 거대 직조충: 가늘고 높은 세 다리. 등 위의 두 뼈 기둥 사이에 금빛 신경 실을 베틀처럼 걸었다 */
function weaver(ph: number): THREE.Group {
  const m = mats(), A = tripod(ph, m, { y: 2.1, slim: 0.72, span: 1.3, body: 0.62, spike: 0.8 }), { b, h, k, a, br } = A, W = k.n(1, 1.12, 0.9);
  const arc = (s: number) => new THREE.CatmullRomCurve3([V(-0.05, 0.3, s * 0.28), V(-0.1, 0.95, s * 0.86 * W), V(0, 1.6, s * 0.92 * W), V(0.14, 2.15, s * 0.5 * W)]); for (const s of [-1, 1]) { const c = arc(s); scythe(b, c.points, 0.17, m.shell, m.blade, 0.6); }
  const L = arc(-1), R = arc(1); for (let i = 0; i < 8; i++) { const u = 0.18 + i * 0.1, v = 0.18 + ((i * 3) % 8) * 0.1, p = L.getPoint(u), q = R.getPoint(v); thread(b, [p, p.clone().lerp(q, 0.5).add(V(0.04 * Math.sin(a + i) + 0.03 * br, 0, 0)), q], 0.014, m.gold); }
  b.add(lit(new THREE.IcosahedronGeometry(k.n(0.13, 0.22, 0.09), 1), m.gold, 0, 1.15, 0)); for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU; plate(b, Math.cos(t) * 0.32, 0.18, Math.sin(t) * 0.32, 0.32, 0.28, 0.34, -0.7, m.shell, m.rim, -t); }
  crest(h, k, m, 0, 0.17, 0.4); for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU, w = 0.08 * Math.sin(a + i); thread(b, [V(Math.cos(t) * 0.4, -0.24, Math.sin(t) * 0.4), V(Math.cos(t) * 0.5 + w, -0.8, Math.sin(t) * 0.5), V(Math.cos(t) * 0.4 - w, -1.35, Math.sin(t) * 0.4)], 0.014, m.glow); }
  strands(b, [V(0.1, -0.3, 0.2), V(0.1, -0.3, -0.2), V(-0.2, -0.3, 0)], 0.7, 0.06, m.flesh, a, br); flesh(b, [V(0.2, 0, 0), V(0.5, -0.02, 0)], [0.2, 0.14], m.flesh, 7, 1); return A.g;
}
/** 걸음: 한 주기에 몸이 나아가는 거리 = 보폭 ÷ 딛는 비율 (knightModel KNIGHT_STRIDE 에 넣는 값) */
export const SILLA_STRIDE = { sl_spinner: 1.4, sl_webber: 0.7, sl_cocoon: 0.9375, sl_weaver: 1.0 } as const;
export const MODELS: Record<string, (ph: number) => THREE.Group> = { sl_spinner: spinner, sl_webber: webber, sl_cocoon: cocoon, sl_weaver: weaver };
