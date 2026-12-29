/**
 * 라훈과 전령대 (폭풍족, 5.192). 앞이 +x, 위가 +y.
 * 타마르의 뱃사람·이르마의 관측대와 달리 옷이 얇고 몸이 가볍다. 발에는 구리 줄을 감은 신발, 목에는 길게 날리는 천이 있다.
 *  - rh_hero 라훈: 마르고 다리가 길다. 한쪽 어깨에만 구리 견갑, 허리에 편지 가방, 목도리 두 가닥이 길게 날린다. 제 키보다 긴 창을 곧게 찌른다.
 *  - rh_hero_dash 질주하는 라훈: 같은 몸. 땅에 닿을 듯 낮게 숙이고 창을 앞으로 뻗은 채 큰 걸음으로 달린다.
 *  - rh_runner 가벼운 창병: 작고 날래다. 두건을 눌러쓰고, 짧은 창과 둥근 구리 방패.
 *  - rh_thrower 투창 전령: 등에 부챗살처럼 꽂은 창 다섯 자루. 한 자루를 뽑아 어깨 너머로 던진다.
 *  - rh_kite 신호 연: 돛천을 이어 붙인 큰 연. 아래 매달린 전령이 구리 막대로 번개를 내려 쏜다.
 * 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { hull, lit, mesh, prism, tube } from '../shapeKit';
import { jar, sailCloth, sash, stormMats, type StormMats } from '../stormKit';
import { strikeOf } from '../strike';
import { TAU, V, arm, bobOf, face, legs, oval, upperBody, w2 } from '../trooperKit';

/** 창: +x 가 촉. 손잡이가 원점, 앞으로 f 뒤로 b */
function spear(p: THREE.Object3D, m: StormMats, f: number, b: number, r: number, blade: number, glow: number): void {
  p.add(mesh(new THREE.CylinderGeometry(r * 0.85, r, f + b, 7).rotateZ(-Math.PI / 2), m.wood, (f - b) / 2, 0, 0));
  for (const x of [-0.12, 0.1]) p.add(mesh(new THREE.CylinderGeometry(r * 1.35, r * 1.35, 0.1, 7).rotateZ(-Math.PI / 2), m.leather2, x, 0, 0));
  for (let i = 0; i < 4; i++) p.add(mesh(new THREE.TorusGeometry(r * 1.8, r * 0.55, 4, 9).rotateY(Math.PI / 2), i % 2 ? m.copper2 : m.copper, f - 0.2 + i * r * 1.5, 0, 0));
  p.add(lit(new THREE.CylinderGeometry(r * 1.2, r * 1.2, r * 6, 7).rotateZ(-Math.PI / 2), m.volt, f - 0.13, 0, 0));
  const s = blade;
  p.add(mesh(prism([[0, -0.05 * s], [0.1 * s, -0.13 * s], [0.24 * s, -0.09 * s], [0.62 * s, 0], [0.24 * s, 0.09 * s], [0.1 * s, 0.13 * s], [0, 0.05 * s]], 0.05 * s, 0.014 * s), m.copper, f, 0, 0));
  p.add(lit(new THREE.OctahedronGeometry(glow, 0).scale(1.7, 1, 1), m.spark, f + 0.62 * s, 0, 0));
  p.add(mesh(new THREE.ConeGeometry(r * 1.5, 0.12, 6).rotateZ(Math.PI / 2), m.copper2, -b - 0.05, 0, 0));
}
/** 목도리 자락: 뒤로 길게 날린다. a 는 자락 끝이 처지는 정도 */
function streamer(up: THREE.Object3D, m: StormMats, z: number, len: number, drop: number, wave: number, w: number): void {
  const a = V(-0.09, 0.6, z), b = V(-0.09, 0.6 - w, z * 1.1), e = V(-0.09 - len, 0.6 - drop + wave * 0.08, z * 2.2 + wave * 0.07), d = V(-0.06 - len, 0.6 - w * 1.3 - drop + wave * 0.08, z * 2.4 + wave * 0.07);
  sailCloth(up, m.sail2, a, e, d, b, V(0, 0.09 * wave + 0.05, 0.07 * wave), 6, 2);
  const q = (t: number, u: THREE.Vector3, v: THREE.Vector3) => u.clone().lerp(v, t).add(V(0, 0.004, z > 0 ? 0.012 : -0.012));
  sailCloth(up, m.sail, q(0.86, a, e), q(0.97, a, e), q(0.97, b, d), q(0.86, b, d), V(0, 0.01, 0), 2, 2);
}
/** 구리 줄을 감은 신발 뒤꿈치 */
const SHOE: [number, number, number] = [0.31, 0.12, 0.13];

/* ═════════════ 라훈 ═════════════ */

function hero(ph: number, dash: boolean): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stormMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const rest = ph < 0 || ph > 1 ? Math.sin(Math.max(0, ph) * TAU) * 0.01 : 0;
  const bob = bobOf(ph, dash ? 0.07 : 0.045) + rest, hipY = (dash ? 0.84 : 0.98) + bob - 0.14 * k.on;
  legs(g, ph, { hipY, hipX: dash ? -0.1 : 0.1 * k.on * k.lunge, hipZ: 0.1, footZ: 0.13, L1: 0.47, L2: 0.46, w: 0.078, stride: dash ? 1.35 : 0.86, duty: dash ? 0.42 : 0.54, lift: dash ? 0.4 : 0.2, split: 0.32 * k.on, thigh: m.cloth, shin: m.leather, boot: m.copper2, knee: m.copper, boot3: SHOE });
  const up = upperBody(g, ph, hipY, dash ? -0.98 : k.n(-0.13, 0.1, -0.46), dash ? 0.16 : 0.12);
  up.rotation.y += k.n(0, 0.55, -0.5);
  // 허리: 짧은 겹옷 자락 · 붉은 띠 · 편지 가방과 비스듬한 끈
  up.add(mesh(hull([[oval(9, 0.185, 0.2), -0.2], [oval(9, 0.16, 0.185), 0.0], [oval(9, 0.14, 0.165), 0.12]]), m.cloth2));
  for (const z of [-1, 1]) up.add(mesh(prism([[0.13, 0.04], [0.17, -0.3], [0.02, -0.34], [-0.03, 0.04]], 0.05, 0.01), m.cloth, 0, 0, z * 0.14));
  sash(up, m, 0.08, 0.16, 0.185, sw * 0.25);
  up.add(mesh(prism([[-0.13, 0], [0.1, 0], [0.12, -0.2], [-0.13, -0.22]], 0.1, 0.02), m.leather, -0.05, 0.03, 0.235)); up.add(mesh(prism([[-0.14, 0.01], [0.11, 0.01], [0.09, -0.11], [-0.11, -0.12]], 0.11, 0.015), m.leather2, -0.05, 0.035, 0.24));
  up.add(mesh(new THREE.BoxGeometry(0.035, 0.035, 0.02), m.copper, -0.05, -0.05, 0.3)); up.add(mesh(prism([[-0.06, 0], [0.04, 0], [0.04, 0.1], [-0.06, 0.08]], 0.02, 0.003), m.bone, -0.02, 0.02, 0.235));
  // 가슴: 몸에 붙는 얇은 옷 · 구리 가슴판 한 장 · 끈
  up.add(mesh(hull([[oval(9, 0.14, 0.165), 0.1], [oval(9, 0.165, 0.225, 1.1), 0.38], [oval(9, 0.14, 0.215), 0.55], [oval(9, 0.07, 0.09), 0.63]]), m.cloth));
  up.add(mesh(prism([[0.03, 0.24], [0.05, 0.36], [0.04, 0.5], [0.0, 0.54], [-0.03, 0.4], [0.0, 0.24]], 0.27, 0.02), m.copper, 0.15, 0, 0)); up.add(lit(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 8).rotateZ(-Math.PI / 2), m.volt, 0.205, 0.41, 0));
  tube(up, V(0.17, 0.12, 0.15), V(0.1, 0.56, -0.16), 0.022, 0.022, m.leather2, 5); tube(up, V(-0.13, 0.1, 0.17), V(-0.09, 0.56, -0.17), 0.022, 0.022, m.leather2, 5);
  // 왼어깨에만 세 겹 구리 견갑과 전기병
  for (let i = 0; i < 3; i++) up.add(mesh(hull([[oval(8, 0.145 - i * 0.022, 0.12 - i * 0.014), 0], [oval(8, 0.08 - i * 0.014, 0.062 - i * 0.01), 0.085]]), i % 2 ? m.copper2 : m.copper, 0, 0.46 + i * 0.05, 0.255 - i * 0.026));
  up.add(mesh(new THREE.TorusGeometry(0.075, 0.022, 5, 10).rotateX(Math.PI / 2), m.rope, 0, 0.5, -0.24));
  jar(up, m, -0.175, 0.2, 0, 0.062, 0.24);
  // 목도리: 두 겹 매듭과 길게 날리는 두 자락
  up.add(mesh(new THREE.TorusGeometry(0.105, 0.045, 5, 11).rotateX(Math.PI / 2).scale(1, 1.1, 1.05), m.sail2, 0.01, 0.625, 0)); up.add(mesh(new THREE.TorusGeometry(0.088, 0.036, 5, 11).rotateX(Math.PI / 2), m.sail2, 0.015, 0.675, 0));
  { const back = dash ? 0.67 : k.n(walk ? 0.78 : 0.5, 0.55, 0.79), fall = dash ? 1.12 : k.n(walk ? 0.3 : 0.62, 0.45, 0.66); streamer(up, m, 0.05, back, fall, 0.6 + sw, 0.15); streamer(up, m, -0.05, back * 0.8, fall + 0.1, 0.4 - sw, 0.13); }
  // 머리: 갸름한 얼굴 · 이마 띠와 구리 장식 · 뒤로 뻗친 머리카락
  const H = new THREE.Group(); H.position.set(0, 0.79, 0); H.rotation.z = dash ? 0.72 : k.n(0.05, 0, 0.3); up.add(H);
  H.add(mesh(new THREE.CylinderGeometry(0.058, 0.07, 0.12, 8), m.skin, 0, -0.13, 0)); H.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.105, 0.132, 0.1), m.skin, 0.02, 0.02, 0));
  face(H, m.skin, m.hair, 0.02, 0.02, 0.105, 0.128, 0.1);
  H.add(mesh(hull([[oval(9, 0.112, 0.108), 0.045], [oval(9, 0.108, 0.106), 0.12], [oval(9, 0.05, 0.055), 0.16]]), m.hair, -0.004, 0, 0));
  for (const [x, y, z, r, l] of [[0.05, 0.13, 0.02, 0.9, 0.13], [0.0, 0.15, -0.04, 1.25, 0.17], [-0.05, 0.13, 0.04, 1.6, 0.19], [-0.08, 0.09, -0.03, 1.95, 0.18], [-0.09, 0.03, 0.03, 2.3, 0.16]] as const) { const c = mesh(new THREE.ConeGeometry(0.042, l, 5).translate(0, l / 2, 0), m.hair, x, y, z); c.rotation.z = r + 0.1 * sw; H.add(c); }
  H.add(mesh(new THREE.CylinderGeometry(0.117, 0.118, 0.035, 10).scale(1, 1, 0.96), m.sail, 0.004, 0.062, 0)); H.add(mesh(new THREE.OctahedronGeometry(0.026, 0).scale(0.6, 1.2, 1), m.copper, 0.124, 0.064, 0));
  up.updateMatrixWorld(true);
  // 창: 걸을 때는 옆구리에 비스듬히, 찌를 때는 뒤로 당겼다가 곧게 뻗는다
  const P = new THREE.Group();
  if (dash) { P.position.set(0.44, 1.0 + bob, -0.24); P.rotation.set(0, 0.08, 0.04); }
  else { P.position.set(k.n(0.12 - sw * 0.05, -0.2, 0.68), k.n(0.98, 1.2, 1.08) + bob, k.n(-0.3, -0.3, -0.08)); P.rotation.set(0, k.n(0.05, 0.02, 0.06), k.n(0.62 + sw * 0.05, 0.06, -0.02)); }
  g.add(P); spear(P, m, 1.16, 0.92, 0.026, 0.72, dash ? 0.075 : k.n(0.042, 0.06, 0.09)); P.updateMatrixWorld(true);
  const at = (x: number) => P.localToWorld(V(x, 0, 0));
  const sr = w2(up, 0, 0.53, -0.22), sl = w2(up, 0, 0.53, 0.22);
  arm(g, sr, at(-0.02), 0.32, 0.32, V(-0.5, -0.6, -0.8), 0.056, m.skin, m.rope, m.leather2, 0.06);
  // 왼손: 걸을 때는 앞뒤로 흔들고, 찌를 때는 창대를 받치며, 질주할 때는 뒤로 뻗는다
  const free = dash ? V(sl.x - 0.5, sl.y + 0.1 + sw * 0.05, sl.z + 0.12) : V(sl.x + 0.1 + sw * 0.24, sl.y - 0.46 + Math.abs(sw) * 0.08, sl.z + 0.08), hold = at(0.42);
  arm(g, sl, free.lerp(hold, k.on), 0.32, 0.32, V(-0.6, -0.7, 0.6), 0.056, m.cloth, m.copper2, m.leather2, 0.06);
  return g;
}

/* ═════════════ 가벼운 창병 ═════════════ */

function runner(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stormMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.04), hipY = 0.82 + bob - 0.1 * k.on;
  legs(g, ph, { hipY, hipX: 0.08 * k.on * k.lunge, hipZ: 0.095, footZ: 0.13, L1: 0.4, L2: 0.39, w: 0.074, stride: 0.74, duty: 0.55, lift: 0.18, split: 0.26 * k.on, thigh: m.cloth2, shin: m.rope, boot: m.leather2, knee: m.copper2, boot3: [0.28, 0.12, 0.12] });
  const up = upperBody(g, ph, hipY, k.n(-0.16, 0.05, -0.42), 0.11); up.rotation.y += k.n(0, 0.5, -0.45);
  up.add(mesh(hull([[oval(8, 0.18, 0.2), -0.18], [oval(8, 0.155, 0.18), 0.02], [oval(8, 0.14, 0.165), 0.12]]), m.leather));
  sash(up, m, 0.09, 0.155, 0.18, sw * 0.2);
  up.add(mesh(hull([[oval(8, 0.14, 0.165), 0.1], [oval(8, 0.165, 0.22, 1.08), 0.36], [oval(8, 0.14, 0.205), 0.52], [oval(8, 0.08, 0.1), 0.6]]), m.cloth));
  up.add(mesh(prism([[0.02, 0.18], [0.045, 0.32], [0.03, 0.46], [-0.03, 0.48], [-0.02, 0.18]], 0.24, 0.014), m.leather, 0.145, 0, 0));
  for (const s of [-1, 1]) up.add(mesh(hull([[oval(7, 0.11, 0.09), 0], [oval(7, 0.05, 0.045), 0.08]]), m.copper, 0, 0.49, s * 0.225));
  tube(up, V(-0.13, 0.5, 0), V(-0.22, 0.96, 0), 0.014, 0.01, m.copper2, 5); up.add(lit(new THREE.SphereGeometry(0.026, 6, 4), m.spark, -0.222, 0.985, 0)); // 등의 가는 침
  { const f = mesh(prism([[0, 0.055], [-0.27 - sw * 0.02, 0.02], [0, -0.055]], 0.012, 0.003), m.sail2, -0.205, 0.87, 0); f.rotation.y = 0.2 + sw * 0.25; up.add(f); }
  // 두건을 눌러쓴 머리
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.105, 0.125, 0.1), m.skin, 0.03, 0.75, 0)); face(up, m.skin, m.hair, 0.03, 0.75, 0.105, 0.122, 0.1);
  up.add(mesh(hull([[oval(9, 0.13, 0.145), 0.58], [oval(9, 0.125, 0.13), 0.66], [oval(9, 0.06, 0.08), 0.68]]), m.sail, 0, 0, 0));
  up.add(mesh(hull([[oval(9, 0.122, 0.122), 0.79], [oval(9, 0.128, 0.122, 1, 1.15), 0.85], [oval(9, 0.07, 0.07, 1, 1.6), 0.92]]), m.sail, 0.0, 0, 0)); up.add(mesh(prism([[0.0, 0.05], [-0.13, -0.02], [-0.09, -0.19], [0.0, -0.16]], 0.2, 0.02), m.sail, -0.07, 0.8, 0));
  up.updateMatrixWorld(true);
  // 둥근 구리 방패 (왼손) · 짧은 창 (오른손)
  const D = new THREE.Group(); D.position.set(k.n(0.3, 0.24, 0.12) - sw * 0.05, k.n(0.98, 1.06, 0.96) + bob, k.n(0.27, 0.28, 0.36)); D.rotation.set(0, k.n(-0.5, -0.3, -0.9), k.n(0.05, 0.1, -0.1)); g.add(D);
  D.add(mesh(new THREE.CylinderGeometry(0.2, 0.215, 0.035, 12).rotateZ(-Math.PI / 2), m.copper2)); D.add(mesh(new THREE.SphereGeometry(1, 11, 4, 0, TAU, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(0.06, 0.175, 0.175), m.copper, 0.015, 0, 0));
  D.add(lit(new THREE.SphereGeometry(0.036, 7, 5), m.volt, 0.078, 0, 0)); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; D.add(mesh(new THREE.SphereGeometry(0.017, 5, 4), m.copper, 0.025, Math.cos(a) * 0.185, Math.sin(a) * 0.185)); }
  D.updateMatrixWorld(true);
  const P = new THREE.Group(); P.position.set(k.n(0.12 - sw * 0.06, -0.22, 0.56), k.n(0.9, 1.12, 1.0) + bob, k.n(-0.29, -0.28, -0.08)); P.rotation.set(0, 0.03, k.n(0.5 + sw * 0.06, 0.05, -0.03)); g.add(P);
  spear(P, m, 0.8, 0.52, 0.022, 0.5, k.n(0.03, 0.04, 0.06)); P.updateMatrixWorld(true);
  arm(g, w2(up, 0, 0.5, 0.215), D.localToWorld(V(-0.04, 0, 0)), 0.28, 0.28, V(-0.4, -1, 0.6), 0.056, m.cloth, m.leather2, m.leather2, 0.058);
  arm(g, w2(up, 0, 0.5, -0.215), P.localToWorld(V(-0.02, 0, 0)), 0.29, 0.29, V(-0.5, -0.7, -0.7), 0.056, m.cloth, m.rope, m.leather2, 0.058);
  return g;
}

/* ═════════════ 투창 전령 ═════════════ */

function thrower(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stormMats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.036), hipY = 0.92 + bob - 0.08 * k.on;
  legs(g, ph, { hipY, hipX: 0.06 * k.on * k.lunge, hipZ: 0.105, footZ: 0.15, L1: 0.44, L2: 0.43, w: 0.082, stride: 0.76, duty: 0.57, lift: 0.16, split: 0.24 * k.on, thigh: m.leather, shin: m.cloth2, boot: m.leather2, knee: m.copper, boot3: [0.29, 0.125, 0.125] });
  const up = upperBody(g, ph, hipY, k.n(-0.07, 0.3, -0.4), 0.08); up.rotation.y += k.n(0, 0.75, -0.6);
  up.add(mesh(hull([[oval(8, 0.2, 0.22), -0.16], [oval(8, 0.17, 0.2), 0.02], [oval(8, 0.15, 0.18), 0.12]]), m.cloth2)); sash(up, m, 0.09, 0.17, 0.2, sw * 0.16);
  // 한쪽 어깨를 드러낸 겉옷 · 가슴을 가로지르는 넓은 구리 띠
  up.add(mesh(hull([[oval(9, 0.15, 0.18), 0.1], [oval(9, 0.19, 0.25, 1.08), 0.38], [oval(9, 0.155, 0.235), 0.54], [oval(9, 0.08, 0.1), 0.62]]), m.skin));
  up.add(mesh(prism([[0.2, 0.12], [0.24, 0.2], [-0.02, 0.6], [-0.12, 0.6], [-0.1, 0.5]], 0.02, 0.004).rotateY(-Math.PI / 2), m.leather, 0.19, 0, 0));
  up.add(mesh(hull([[oval(9, 0.165, 0.19), 0.1], [oval(9, 0.2, 0.235, 1.05), 0.27], [oval(9, 0.205, 0.255, 1.05), 0.31]]), m.sail)); up.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.025, 9).rotateZ(-Math.PI / 2), m.copper, 0.205, 0.37, -0.02));
  for (let i = 0; i < 2; i++) up.add(mesh(hull([[oval(8, 0.14 - i * 0.024, 0.12 - i * 0.02), 0], [oval(8, 0.075, 0.06), 0.09]]), i ? m.copper2 : m.copper, 0, 0.48 + i * 0.055, 0.265 - i * 0.02));
  // 등의 창 통: 부챗살로 꽂힌 창 다섯
  up.add(mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.42, 8), m.leather2, -0.2, 0.3, 0)); up.add(mesh(new THREE.TorusGeometry(0.096, 0.018, 4, 10).rotateX(Math.PI / 2), m.copper, -0.2, 0.5, 0));
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.17, c = new THREE.Group(); c.position.set(-0.2, 0.36, (i - 2) * 0.028); c.rotation.set(a, 0, 0.16); up.add(c); tube(c, V(0, -0.1, 0), V(0, 0.82, 0), 0.014, 0.012, m.wood, 5); c.add(mesh(prism([[-0.035, 0.8], [0.035, 0.8], [0, 1.0]], 0.03, 0.008), m.copper)); c.add(lit(new THREE.SphereGeometry(0.018, 5, 4), m.spark, 0, 0.79, 0)); }
  // 머리: 짧은 머리 · 물안경을 이마로 올림 · 짧은 목도리
  up.add(mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.1, 8), m.skin, 0, 0.64, 0)); up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.11, 0.13, 0.105), m.skin, 0.025, 0.78, 0)); face(up, m.skin, m.hair, 0.025, 0.78, 0.11, 0.128, 0.105);
  up.add(mesh(hull([[oval(9, 0.118, 0.114), 0.8], [oval(9, 0.112, 0.11), 0.88], [oval(9, 0.055, 0.06), 0.925]]), m.hair, 0.004, 0, 0)); up.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.028, 10), m.leather2, 0.008, 0.855, 0));
  for (const s of [-1, 1]) up.add(mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.04, 9).rotateZ(-1.35), m.copper2, 0.122, 0.868, s * 0.042));
  up.add(mesh(new THREE.TorusGeometry(0.105, 0.04, 5, 10).rotateX(Math.PI / 2), m.sail2, 0.01, 0.62, 0));
  up.updateMatrixWorld(true);
  // 던질 창: 어깨 위로 젖혔다가 앞으로 뿌린다. 끝까지 던졌을 때 창은 손을 떠나 앞으로 나가 있다
  const hand = k.v(V(0.16 - sw * 0.05, 1.0 + bob, -0.33), V(-0.4, 1.66, -0.38), V(0.62, 1.2, -0.08), V(0.12, 1.86, -0.3));
  const P = new THREE.Group(); P.position.copy(hand).add(V(k.n(0, 0, 0.8), k.n(0, 0.02, 0.12), 0)); P.rotation.set(0, 0.03, k.n(1.12 + sw * 0.05, 0.16, -0.02)); g.add(P); spear(P, m, 0.72, 0.5, 0.019, 0.42, k.n(0.028, 0.05, 0.07));
  arm(g, w2(up, 0, 0.53, -0.24), hand, 0.31, 0.31, V(-0.4, -0.5, -0.9), 0.066, m.skin, m.rope, m.leather2, 0.064);
  arm(g, w2(up, 0, 0.53, 0.24), k.v(V(0.16 + sw * 0.16, 0.95 + bob, 0.34), V(0.52, 1.5, 0.26), V(-0.1, 1.02, 0.4)), 0.31, 0.31, V(-0.4, -0.8, 0.6), 0.066, m.cloth, m.copper2, m.leather2, 0.064);
  return g;
}

/* ═════════════ 신호 연 ═════════════ */

function kite(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = stormMats(), a = ph >= 0 && ph < 1 ? ph * TAU : 0, sw = Math.sin(a), cw = Math.cos(a);
  // 날개: 앞으로 뾰족한 가오리꼴. 등뼈와 앞전 두 개, 가로 살 하나에 돛천 넉 장
  const K = new THREE.Group(); K.position.set(0, 1.5, 0); K.rotation.set(sw * 0.05, 0, 0.1 + cw * 0.03 + k.n(0, 0.08, -0.1)); g.add(K);
  const nose = V(0.98, 0.16, 0), tail = V(-0.86, 0.02, 0), mid = V(0.1, 0.24, 0), tip = (z: number) => V(-0.2, 0.36 + sw * 0.05 * z, z * 1.52), rear = (z: number) => V(-0.72, 0.1 + cw * 0.04, z * 0.72);
  tube(K, nose, tail, 0.034, 0.024, m.wood, 6); tube(K, mid, tip(1), 0.028, 0.016, m.wood2, 5); tube(K, mid, tip(-1), 0.028, 0.016, m.wood2, 5);
  for (const z of [-1, 1]) {
    tube(K, nose, tip(z), 0.026, 0.018, m.wood, 5); tube(K, mid, rear(z), 0.018, 0.013, m.wood2, 5);
    const b = V(0, 0.13 + 0.03 * cw, 0), f = V(0.98, 0.17, z * 0.01);
    sailCloth(K, m.sail, mid.clone().setZ(z * 0.02), f, tip(z), tip(z).lerp(mid, 0.45), b, 5, 5); // 앞 천
    sailCloth(K, z > 0 ? m.sail2 : m.sail, mid.clone().setZ(z * 0.02), tip(z), rear(z), tail.clone().setZ(z * 0.02), b.clone().multiplyScalar(0.8), 5, 5); // 뒤 천
    const q = tip(z), s0 = q.clone().lerp(nose, 0.12), s1 = q.clone().lerp(rear(z), 0.3), s2 = q.clone().lerp(mid, 0.3), up1 = V(0, 0.05, 0);
    sailCloth(K, m.sail2, s0.add(up1), q.add(up1), s1.add(up1), s2.add(up1), V(0, 0.02, 0), 2, 2); // 날개 끝의 붉은 덧천
    K.add(mesh(new THREE.SphereGeometry(0.045, 7, 5), m.copper, tip(z).x, tip(z).y, tip(z).z)); K.add(lit(new THREE.SphereGeometry(0.026, 6, 4), m.spark, tip(z).x - 0.02, tip(z).y + 0.05, tip(z).z));
  }
  K.add(mesh(new THREE.ConeGeometry(0.06, 0.2, 7).rotateZ(-Math.PI / 2), m.copper, 1.04, 0.165, 0));
  // 꼬리: 나비매듭 네 개가 물결친다
  { let p = tail.clone(); for (let i = 0; i < 4; i++) { const w = Math.sin(a * 2 - i * 1.1), n = V(p.x - 0.27, p.y - 0.05 + w * 0.05, Math.sin(a - i * 0.9) * 0.1 * (i + 1) * 0.6); tube(K, p, n, 0.01, 0.01, m.rope, 4); for (const z of [-1, 1]) K.add(mesh(prism([[0, 0], [0.05, 0.11], [-0.07, 0.1]], 0.014, 0.003).rotateX(z * 1.35), i % 2 ? m.sail : m.sail2, n.x, n.y, n.z)); p = n; } }
  // 매달린 전령: 배를 깔고 엎드려 두 손으로 번개 막대를 쥔다
  const R = new THREE.Group(); R.position.set(0.02, 1.13, 0); R.rotation.z = 0.1 + cw * 0.04 + k.n(0, 0.05, -0.16); g.add(R);
  R.add(mesh(hull([[oval(8, 0.13, 0.16), 0], [oval(8, 0.155, 0.2), 0.26], [oval(8, 0.13, 0.19), 0.42], [oval(8, 0.07, 0.08), 0.5]]).rotateZ(-Math.PI / 2), m.leather, -0.18, 0, 0));
  R.add(mesh(new THREE.TorusGeometry(0.165, 0.026, 4, 11).rotateY(Math.PI / 2), m.sail2, -0.1, 0, 0)); R.add(mesh(prism([[-0.12, 0.13], [0.2, 0.17], [0.2, 0.21], [-0.12, 0.17]], 0.18, 0.01), m.copper));
  for (const z of [-1, 1]) { const l = V(-0.2, -0.01, z * 0.085), n = V(-0.56, -0.04 + sw * 0.03 * z, z * 0.11), f = V(-0.95, 0.05 + sw * 0.05 * z, z * 0.09); tube(R, l, n, 0.075, 0.06, m.cloth2, 7); tube(R, n, f, 0.055, 0.045, m.rope, 7); const s = mesh(prism([[0.03, -0.05], [-0.2, -0.04], [-0.19, 0.04], [0.03, 0.05]], 0.1, 0.015), m.copper2, f.x, f.y, f.z); s.rotation.z = 0.35; R.add(s); }
  R.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.115, 0.115, 0.1), m.skin, 0.41, 0.05, 0)); R.add(mesh(new THREE.SphereGeometry(1, 9, 5, 0, TAU, 0, Math.PI / 2).scale(0.125, 0.115, 0.112), m.leather2, 0.395, 0.065, 0));
  for (const z of [-1, 1]) { R.add(mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.045, 8).rotateZ(-Math.PI / 2), m.copper2, 0.51, 0.055, z * 0.042)); R.add(lit(new THREE.CylinderGeometry(0.025, 0.025, 0.01, 8).rotateZ(-Math.PI / 2), m.volt, 0.536, 0.055, z * 0.042)); }
  { const s = V(0.3, 0.02, 0), wv = sw * 0.06; sailCloth(R, m.sail2, V(0.3, 0.13, -0.05), V(-0.42, 0.24 + wv, -0.03), V(-0.42, 0.14 + wv, 0.07), s.clone().setY(0.1).setZ(0.06), V(0, 0.05, 0), 5, 2); }
  // 매는 줄 넷
  R.updateMatrixWorld(true); K.updateMatrixWorld(true);
  for (const z of [-1, 1]) { tube(g, R.localToWorld(V(0.18, 0.1, z * 0.14)), K.localToWorld(V(0.42, 0.17, z * 0.2)), 0.009, 0.009, m.rope, 4); tube(g, R.localToWorld(V(-0.16, 0.08, z * 0.12)), K.localToWorld(V(-0.4, 0.12, z * 0.2)), 0.009, 0.009, m.rope, 4); }
  // 번개 막대: 아래 앞쪽을 겨눈다
  const B = new THREE.Group(); B.position.set(k.n(0.52, 0.42, 0.62), k.n(0.88, 0.96, 0.84), 0); B.rotation.z = k.n(-0.35, -0.15, -0.55); g.add(B);
  B.add(mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.62, 8).rotateZ(-Math.PI / 2), m.iron, 0.12, 0, 0)); B.add(lit(new THREE.CylinderGeometry(0.046, 0.046, 0.26, 8).rotateZ(-Math.PI / 2), m.volt, 0.2, 0, 0));
  for (let i = 0; i < 5; i++) B.add(mesh(new THREE.TorusGeometry(0.062, 0.017, 4, 10).rotateY(Math.PI / 2), i % 2 ? m.copper2 : m.copper, 0.08 + i * 0.062, 0, 0));
  B.add(mesh(new THREE.SphereGeometry(0.062, 8, 6), m.copper, 0.46, 0, 0)); B.add(lit(new THREE.SphereGeometry(k.n(0.035, 0.07, 0.11), 7, 5), m.spark, 0.54, 0, 0)); B.updateMatrixWorld(true);
  arm(g, R.localToWorld(V(0.2, -0.02, 0.17)), B.localToWorld(V(-0.1, 0, 0.02)), 0.27, 0.27, V(0, -1, 0.7), 0.05, m.leather, m.copper2, m.leather2, 0.055);
  arm(g, R.localToWorld(V(0.2, -0.02, -0.17)), B.localToWorld(V(0.02, 0, -0.02)), 0.27, 0.27, V(0, -1, -0.7), 0.05, m.leather, m.copper2, m.leather2, 0.055);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { rh_hero: (ph) => hero(ph, false), rh_hero_dash: (ph) => hero(ph, true), rh_runner: runner, rh_thrower: thrower, rh_kite: kite };
