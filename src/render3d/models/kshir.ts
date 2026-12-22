/**
 * 크쉬르 병력 (심층족 사냥 무리): 5.65 외계 생물로 다시 지음 (네발짐승 모양은 ../beastArchive 에 보관).
 * 핏빛 살, 그을린 껍질, 뼈빛 가시. 모두 좌우로 벌어지는 덫 턱을 가졌다. 미친 심층 무리(cd_*)도 같은 몸을 쓴다.
 */
import * as THREE from 'three';
import { TAU, V, lit, mesh } from '../shapeKit';
import { hideMat, thread } from '../beastKit';
import { alienMats, column, flesh, hulk, plate, runner, scythe, trap } from '../alienKit';

const mats = () => ({ ...alienMats(0x331a1a, 0x6e2a22, 0x8c3428, 0x4a1c1a, 0xe2cfae, 0xff8a4a, 1.4), cord: hideMat(0xb89a70, 0.8) });

/** 송곳턱: 몸길이만 한 덫 턱을 앞세워 달린다 */
function jaw(ph: number): THREE.Group {
  const m = mats(), A = runner(ph, m, { arm: 0.75, bulk: 1.15, tail: 1.1, y: 0.56 }), { b, h, k, br } = A; trap(h, -0.06, k.n(0.28 + 0.04 * br, 1.05, 0), 0.82, 0.3, m, 4); h.add(lit(new THREE.IcosahedronGeometry(0.09, 1), m.glow)); plate(h, -0.16, 0.05, 0, 0.26, 0.2, 0.22, -0.1, m.shell, m.rim);
  for (let i = 0; i < 4; i++) scythe(b, [V(0.14 - i * 0.18, 0.18, 0), V(-0.02 - i * 0.18, 0.44 - i * 0.03, 0), V(-0.28 - i * 0.18, 0.54 - i * 0.05, 0)], 0.075, m.shell, m.blade); return A.g;
}
/** 가시 투척꾼: 등에 부챗살로 꽂힌 긴 가시. 몸을 숙이며 튕겨 낸다 */
function thrower(ph: number): THREE.Group {
  const m = mats(), A = column(ph, m, { tall: 0.78, fat: 1.1, plates: 3, lean: 1.4 }), { b, h, k, br } = A; trap(h, -0.04, k.n(0.2, 0.7, 0.05), 0.42, 0.2, m, 2); h.add(lit(new THREE.IcosahedronGeometry(0.07, 1), m.glow)); plate(h, -0.12, 0.04, 0, 0.2, 0.17, 0.18, -0.1, m.shell, m.rim);
  const f = new THREE.Group(); f.position.set(-0.16, 0.12, 0); f.rotation.z = k.n(0.04 * br, 0.55, -0.95); b.add(f); for (let i = 0; i < 9; i++) { const t = (i / 8 - 0.5) * 2.5, l = 1.15 - Math.abs(t) * 0.24, c = Math.cos(t), s = Math.sin(t); scythe(f, [V(0, c * 0.08, s * 0.12), V(-0.2, c * l * 0.55, s * l * 0.55), V(-0.1, c * l, s * l)], 0.055, m.rim, m.blade, 0.7); } return A.g;
}
/** 덫거미: 바닥에 납작 엎드린 넓은 껍질. 앞으로 열린 덫과 등의 끈 타래 */
function trapper(ph: number): THREE.Group {
  const m = mats(), A = hulk(ph, m, { y: 0.62, wide: 1.25, elbow: 0.75 }), { b, h, k } = A; for (const [x, sx, sz, r] of [[-0.55, 0.52, 0.62, 0.16], [-0.05, 0.56, 0.78, 0.04], [0.42, 0.44, 0.6, -0.12]] as const) plate(b, x, 0.18, 0, sx, 0.3, sz, r, m.shell, m.rim);
  trap(h, -0.02, k.n(0.42, 1.0, 0), 0.8, 0.5, m, 4); h.add(lit(new THREE.IcosahedronGeometry(0.1, 1), m.glow, 0, -0.02, 0));
  for (let i = 0; i < 4; i++) b.add(mesh(new THREE.TorusGeometry(0.2, 0.055, 5, 12), m.cord, -0.18, 0.62, (i - 1.5) * 0.1)); for (const s of [-1, 1]) scythe(b, [V(-0.2, 0.36, s * 0.26), V(-0.24, 0.66, s * 0.34), V(-0.06, 0.94, s * 0.24)], 0.09, m.shell, m.blade, 0.6); thread(b, [V(0.02, 0.62, 0.1), V(0.4, 0.62, 0.16), V(0.78, 0.2, 0.1)], 0.022, m.cord, false); return A.g;
}
/** 대턱 거수: 몸통이 통째로 거대한 덫 턱을 떠받친다 */
function maw(ph: number): THREE.Group {
  const m = mats(), A = hulk(ph, m, { wide: 1.1, elbow: 0.95 }), { b, h, k, br } = A; for (let i = 0; i < 4; i++) plate(b, 0.36 - i * 0.36, 0.22 - i * 0.05, 0, 0.42, 0.44, [0.6, 0.66, 0.56, 0.42][i], -0.2 + i * 0.16, m.shell, m.rim);
  trap(h, -0.1, k.n(0.3 + 0.04 * br, 1.05, 0), 1.35, 0.72, m, 5, 0.12); trap(h, -0.1, k.n(0.2, 0.75, 0), 0.9, 0.4, m, 0, -0.4); h.add(lit(new THREE.IcosahedronGeometry(0.2, 1), m.glow, 0, 0, 0)); flesh(h, [V(0.04, -0.06, 0), V(0.34, -0.12, 0.04 * Math.sin(A.a)), V(0.66, 0.0, 0.1 * Math.sin(A.a))], [0.1, 0.07, 0.01], m.dark, 6);
  for (let i = 0; i < 7; i++) { const t = (i / 7) * TAU; if (Math.sin(t) < -0.5) continue; scythe(b, [V(-0.1 + 0.5 * Math.cos(t), 0.5, 0.3 * Math.cos(t * 2)), V(-0.35 + 0.5 * Math.cos(t), 0.85, 0.4 * Math.cos(t * 2)), V(-0.7 + 0.5 * Math.cos(t), 1.0, 0.36 * Math.cos(t * 2))], 0.1, m.shell, m.blade, 0.6); } return A.g;
}
export const KSHIR_BEASTS = { jaw, thrower, trapper, maw };
