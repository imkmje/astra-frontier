/**
 * 누비 부대 (공생: 홀씨 우편국 사람들, 5.110). 앞이 +x, 위가 +y.
 * 이 부대만의 표지는 「짙은 청록 우편복」 · 「가죽 가방」 · 「살굿빛 홀씨 송이」다. 셀린·아르케의 군체와 달리 사람이 살아 있는 식물을 도구로 쓴다.
 *  - nb_porter 우편 방패꾼: 땅딸막한 몸에 차양 달린 우편 모자. 왼팔에 제 몸만 한 씨앗 꼬투리 방패, 오른손에 긴 자루 도장 망치.
 *  - nb_blower 홀씨 사수: 키가 크고 마르다. 긴 목도리와 큰 두건. 제 키만 한 마디진 대롱을 입에 대고 분다. 등에 홀씨 송이를 꽂은 바구니.
 *  - nb_wagon  홀씨 마차: 커다란 홀씨 송이에 밧줄로 매달려 떠 있는 배 모양 짐칸. 뒤의 휘는 줄기 팔이 소포를 던진다.
 * 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glowMat } from '../frontierModels';
import { hull, kitMat, lit, mesh, prism, slab, tube, type P2 } from '../shapeKit';
import { strikeOf } from '../strike';
import { TAU, V, arm, bobOf, face, legs, oval, upperBody, w2 } from '../trooperKit';

const std = (hex: number, r: number, m: number, em = 0, ei = 0, two = false) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: m, emissive: em, emissiveIntensity: ei, flatShading: true, side: two ? THREE.DoubleSide : THREE.FrontSide }));
function mats() {
  return {
    coat: std(0x2f6f66, 0.8, 0.02, 0x0a2420, 0.5), coat2: std(0x1b4743, 0.85, 0.02), cream: std(0xefe4cf, 0.85, 0), scarf: std(0xe98a5e, 0.85, 0, 0x4a1c0a, 0.35, true),
    hide: std(0x96603a, 0.75, 0.02), hide2: std(0x64402a, 0.8, 0.02), husk: std(0xd8ac74, 0.62, 0.02, 0x4a2c10, 0.25, true), husk2: std(0x8c5a34, 0.75, 0.02), stalk: std(0x8fae5a, 0.75, 0),
    fluff: std(0xfff0e4, 0.95, 0, 0xffb59a, 0.42, true), brass: std(0xc79a4a, 0.35, 0.8, 0x3a2608, 0.4), dark: std(0x1c2524, 0.7, 0.15), paper: std(0xfaf5ea, 0.9, 0), red: std(0xc9432f, 0.7, 0.02, 0x3a0c06, 0.3),
    skin: std(0xc98f68, 0.75, 0), skin2: std(0x7a4c34, 0.75, 0), glow: glowMat(0xffa27a, 1.5),
  };
}
type Mats = ReturnType<typeof mats>;
type G3 = THREE.Object3D;
const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
const merge = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map(flat), false)!;

/** 갓털 하나: 바깥으로 벌어지는 가는 살 열 가닥 */
function tuft(L: number, w: number): THREE.BufferGeometry {
  const v: number[] = [], c = Math.cos(0.5) * L, s = Math.sin(0.5) * L;
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, ca = Math.cos(a), sa = Math.sin(a); v.push(0, 0, 0, ca * c - sa * w, s, sa * c + ca * w, ca * c + sa * w, s, sa * c - ca * w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
/** 홀씨 송이: 가운데 씨방에서 줄기 n 개가 뻗고, 끝마다 갓털이 우산처럼 편다 */
const puffCache = new Map<string, [THREE.BufferGeometry, THREE.BufferGeometry]>();
function puff(p: G3, m: Mats, r: number, n: number, x: number, y: number, z: number): void {
  const key = `${r}:${n}`;
  let c = puffCache.get(key);
  if (!c) {
    const st: THREE.BufferGeometry[] = [], tf: THREE.BufferGeometry[] = [], q = new THREE.Quaternion(), up = V(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const h = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, s = Math.sqrt(1 - h * h), d = V(Math.cos(a) * s, h, Math.sin(a) * s), k = 0.92 + 0.08 * Math.sin(i * 5.3);
      q.setFromUnitVectors(up, d);
      st.push(new THREE.CylinderGeometry(r * 0.012, r * 0.02, r * 0.62, 3, 1, true).translate(0, r * 0.55, 0).applyQuaternion(q));
      tf.push(tuft(r * 0.3, r * 0.018).translate(0, r * (k - 0.13), 0).applyQuaternion(q));
    }
    c = [merge(st), merge(tf)]; puffCache.set(key, c);
  }
  p.add(mesh(new THREE.IcosahedronGeometry(r * 0.26, 1), m.husk2, x, y, z));
  p.add(mesh(c[0].clone(), m.stalk, x, y, z)); p.add(mesh(c[1].clone(), m.fluff, x, y, z));
}
/** 편지 묶음 */
function letters(p: G3, m: Mats, x: number, y: number, z: number, s: number): void {
  for (let i = 0; i < 3; i++) { const o = mesh(new THREE.BoxGeometry(0.02 * s, 0.13 * s, 0.17 * s), m.paper, x + i * 0.03 * s, y + (i % 2) * 0.02 * s, z); o.rotation.x = (i - 1) * 0.12; p.add(o); }
}

/* ═════════════ 우편 방패꾼 ═════════════ */

function porter(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.032), hipY = 0.68 + bob - 0.05 * k.on * k.lunge;
  legs(g, ph, { hipY, hipX: 0.07 * k.on * k.lunge, hipZ: 0.13, footZ: 0.17, L1: 0.34, L2: 0.33, w: 0.105, stride: 0.5, duty: 0.62, lift: 0.11, split: 0.17 * k.on, thigh: m.coat2, shin: m.cream, boot: m.hide2, knee: m.hide, boot3: [0.31, 0.16, 0.14] });
  const up = upperBody(g, ph, hipY, k.n(-0.05, 0.18, -0.36), 0.09);
  up.rotation.y += k.n(0, -0.5, 0.45);
  // 우편복: 둥근 몸통 · 짧은 자락 · 단추 두 줄 · 크림빛 깃
  up.add(mesh(hull([[oval(9, 0.28, 0.32, 1, 1.1), -0.12], [oval(9, 0.23, 0.27), 0.08], [oval(9, 0.25, 0.31, 1.05), 0.34], [oval(9, 0.18, 0.27), 0.54], [oval(9, 0.11, 0.15), 0.62]]), m.coat));
  up.add(mesh(new THREE.TorusGeometry(1, 0.032, 3, 14).rotateX(Math.PI / 2).scale(0.29, 1, 0.33), m.cream, -0.01, -0.11, 0));
  up.add(mesh(new THREE.TorusGeometry(1, 0.036, 3, 12).rotateX(Math.PI / 2).scale(0.235, 1, 0.275), m.hide2, 0, 0.08, 0));
  for (const y of [0.2, 0.32, 0.44]) for (const s of [-1, 1]) up.add(mesh(new THREE.IcosahedronGeometry(0.023, 0), m.brass, 0.262 - (y - 0.2) * 0.1, y, s * 0.075));
  up.add(mesh(hull([[oval(9, 0.17, 0.2), 0.54], [oval(9, 0.14, 0.16), 0.66]]), m.cream));
  for (const s of [-1, 1]) up.add(mesh(hull([[oval(8, 0.14, 0.12), 0], [oval(8, 0.1, 0.085), 0.09]]), m.coat2, 0, 0.48, s * 0.29));
  // 가로지른 가방끈 · 옆구리의 큰 우편 가방 (편지가 비죽 나왔다)
  up.add(mesh(new THREE.TorusGeometry(0.33, 0.026, 3, 18), m.hide2, 0, 0.28, 0).rotateY(Math.PI / 2).rotateX(0.62));
  const bag = new THREE.Group(); bag.position.set(-0.2, 0.0, 0.33); bag.rotation.set(0.12, 0.35, sw * 0.12); up.add(bag);
  bag.add(mesh(prism([[-0.19, -0.19], [0.19, -0.19], [0.21, 0.08], [-0.21, 0.08]], 0.17, 0.03), m.hide));
  bag.add(mesh(prism([[-0.215, 0.1], [0.215, 0.1], [0.18, -0.07], [0, -0.12], [-0.18, -0.07]], 0.03, 0.01), m.hide2, 0, 0, 0.1));
  bag.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8).rotateX(Math.PI / 2), m.brass, 0, -0.06, 0.125));
  letters(bag, m, -0.06, 0.13, 0, 1);
  // 머리: 우편 모자(납작한 정수리 · 반달 차양) · 모자에 꽂은 홀씨
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.128, 0.145, 0.122), m.skin, 0.02, 0.78, 0));
  face(up, m.skin, m.dark, 0.02, 0.79, 0.128, 0.142, 0.122);
  up.add(mesh(hull([[oval(10, 0.148, 0.145), 0.85], [oval(10, 0.155, 0.152), 0.92], [oval(10, 0.2, 0.195, 1, 1), 1.0], [oval(10, 0.17, 0.165), 1.04]]), m.coat, -0.01, 0, 0));
  up.add(mesh(new THREE.TorusGeometry(0.153, 0.017, 3, 14).rotateX(Math.PI / 2), m.scarf, -0.01, 0.885, 0));
  const visor: P2[] = [[0.27, 0.07], [0.29, 0], [0.27, -0.07], [0.12, -0.15], [0.05, 0], [0.12, 0.15]];
  const vz = mesh(slab(visor, 0.025, 0.008), m.dark, 0, 0.845, 0); vz.rotation.z = -0.14; up.add(vz);
  up.add(mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 8).rotateZ(Math.PI / 2), m.brass, 0.15, 0.93, 0));
  puff(up, m, 0.13, 16, -0.12, 1.16, -0.13); tube(up, V(-0.1, 0.92, -0.12), V(-0.12, 1.12, -0.13), 0.01, 0.01, m.stalk, 4);
  up.updateMatrixWorld(true);
  // 왼팔: 씨앗 꼬투리 방패. 칠 때는 옆으로 비킨다
  const HL = V(k.n(0.36, 0.34, 0.12) + sw * 0.03, k.n(0.86, 0.92, 0.9) + bob, k.n(-0.26, -0.3, -0.5));
  arm(g, w2(up, 0, 0.52, -0.29), HL, 0.27, 0.27, V(-0.4, -1, -0.5), 0.078, m.coat, m.coat, m.hide2, 0.075);
  const sh = new THREE.Group(); sh.position.set(HL.x + 0.07, HL.y - 0.02, HL.z - 0.02); sh.rotation.set(0, k.n(0.18, 0.3, 0.75), k.n(0.06, 0.12, 0.2)); g.add(sh);
  const shell = (y: number): number => 0.31 * Math.sqrt(Math.max(0.03, 1 - ((y + 0.03) / 0.6) ** 2));
  sh.add(mesh(hull([-0.6, -0.42, -0.18, 0.1, 0.34, 0.54].map((y) => { const w = shell(y); return [[[0.05 + w * 0.42, 0], [0.03 + w * 0.32, w * 0.55], [0, w], [-0.045, w * 0.9], [-0.045, -w * 0.9], [0, -w], [0.03 + w * 0.32, -w * 0.55]] as P2[], y]; })), m.husk));
  for (const z of [-0.5, 0, 0.5]) for (let i = 0; i < 4; i++) { const y0 = -0.46 + i * 0.23, y1 = y0 + 0.23, a = shell(y0), b = shell(y1), f = (w: number) => 0.06 + w * (z ? 0.33 : 0.43); tube(sh, V(f(a), y0, z * a * 1.08), V(f(b), y1, z * b * 1.08), 0.02, 0.02, m.husk2, 5); }
  sh.add(lit(new THREE.SphereGeometry(1, 8, 6).scale(0.03, 0.075, 0.055), m.glow, 0.205, 0.02, 0));
  tube(sh, V(0.02, 0.52, 0), V(-0.05, 0.72, 0.03), 0.025, 0.014, m.stalk, 5);
  // 오른손: 도장 망치. 뒤로 크게 들었다가 찍는다
  const HR = V(k.n(0.2, -0.2, 0.56) - sw * 0.08, k.n(0.84, 1.46, 0.84) + bob, k.n(0.4, 0.34, 0.1));
  arm(g, w2(up, 0, 0.52, 0.29), HR, 0.28, 0.28, V(-0.3, -1, 0.6), 0.078, m.coat, m.coat, m.hide2, 0.075);
  const P = new THREE.Group(); P.position.copy(HR); P.rotation.set(k.n(0.1, 0.1, -0.05), 0, k.n(-0.32 - sw * 0.1, 0.85, -1.5)); g.add(P);
  P.add(mesh(new THREE.CylinderGeometry(0.03, 0.034, 1.02, 7), m.hide2, 0, 0.24, 0));
  P.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 10).rotateZ(Math.PI / 2), m.husk2, 0.02, 0.76, 0));
  for (const x of [-0.12, 0.13]) P.add(mesh(new THREE.CylinderGeometry(0.163, 0.163, 0.045, 10).rotateZ(Math.PI / 2), m.brass, x, 0.76, 0));
  P.add(mesh(new THREE.CylinderGeometry(0.155, 0.14, 0.07, 10).rotateZ(Math.PI / 2), m.red, 0.215, 0.76, 0));
  P.add(mesh(new THREE.TorusGeometry(0.095, 0.02, 4, 12).rotateY(Math.PI / 2), m.cream, 0.255, 0.76, 0));
  P.add(mesh(new THREE.SphereGeometry(0.045, 7, 5), m.brass, 0, -0.29, 0));
  return g;
}

/* ═════════════ 홀씨 사수 ═════════════ */

function blower(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
  const bob = bobOf(ph, 0.034), hipY = 0.88 + bob - 0.1 * k.on;
  legs(g, ph, { hipY, hipZ: 0.095, footZ: 0.115, L1: 0.42, L2: 0.41, w: 0.07, stride: 0.7, duty: 0.6, lift: 0.15, split: 0.2 * k.on, thigh: m.coat2, shin: m.cream, boot: m.hide2, knee: m.hide, boot3: [0.27, 0.115, 0.13] });
  const up = upperBody(g, ph, hipY, k.n(-0.04, 0.12, -0.16), 0.08);
  // 짧은 우편 외투 · 허리띠 · 숨을 들이마시면 부푸는 가슴
  const br = k.n(1, 1.2, 0.94);
  up.add(mesh(hull([[oval(8, 0.21, 0.235, 1, 1.15), -0.14], [oval(8, 0.15, 0.175), 0.08]]), m.coat));
  up.add(mesh(hull([[oval(8, 0.14, 0.17), 0.08], [oval(8, 0.165 * br, 0.205 * br, 1.1), 0.36], [oval(8, 0.13, 0.18), 0.55], [oval(8, 0.08, 0.1), 0.62]]), m.coat));
  up.add(mesh(new THREE.TorusGeometry(1, 0.03, 3, 12).rotateX(Math.PI / 2).scale(0.152, 1, 0.18), m.hide2, 0, 0.08, 0));
  up.add(mesh(new THREE.BoxGeometry(0.04, 0.06, 0.09), m.brass, 0.155, 0.08, 0));
  for (const s of [-1, 1]) up.add(mesh(new THREE.BoxGeometry(0.1, 0.13, 0.075), m.hide, 0.05, 0.03, s * 0.2));
  // 등 바구니: 홀씨 송이 셋
  up.add(mesh(hull([[oval(8, 0.09, 0.12), 0.02], [oval(8, 0.13, 0.17), 0.42]]), m.hide, -0.27, 0, 0));
  for (const y of [0.12, 0.28, 0.42]) up.add(mesh(new THREE.TorusGeometry(1, 0.018, 3, 12).rotateX(Math.PI / 2).scale(0.1 + y * 0.09, 1, 0.13 + y * 0.1), m.hide2, -0.27, y, 0));
  [[-0.27, 0.86, 0.13, 0.15], [-0.36, 0.98, -0.06, 0.17], [-0.2, 0.78, -0.17, 0.13]].forEach(([x, y, z, r]) => { tube(up, V(-0.27, 0.4, z * 0.4), V(x + sw * 0.02, y, z), 0.013, 0.011, m.stalk, 4); puff(up, m, r, 18, x + sw * 0.02, y, z); });
  // 목도리: 목을 두르고 뒤로 길게 날린다
  up.add(mesh(new THREE.TorusGeometry(0.125, 0.058, 5, 12).rotateX(Math.PI / 2), m.scarf, 0.01, 0.63, 0));
  for (const s of [0, 1]) { const o = mesh(prism([[0, 0.05], [-0.22, 0.09 - s * 0.05], [-0.5, 0.0 - s * 0.1], [-0.52, -0.1 - s * 0.1], [-0.24, -0.02 - s * 0.05], [0, -0.05]], 0.05, 0.01), m.scarf, -0.08, 0.6, s ? 0.13 : 0.09); o.rotation.set(0, 0.22 + s * 0.2, -0.3 - (walk ? -0.22 + sw * 0.1 : 0) + s * 0.1); up.add(o); }
  // 머리 · 큰 두건
  up.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.105, 0.128, 0.1), m.skin2, 0.03, 0.8, 0));
  face(up, m.skin2, m.dark, 0.03, 0.81, 0.105, 0.125, 0.1);
  up.add(mesh(hull([[[[0.07, 0.115], [-0.05, 0.145], [-0.13, 0.08], [-0.13, -0.08], [-0.05, -0.145], [0.07, -0.115]], 0.66], [[[0.1, 0.125], [-0.04, 0.155], [-0.16, 0.09], [-0.16, -0.09], [-0.04, -0.155], [0.1, -0.125]], 0.86], [[[0.13, 0.07], [0, 0.11], [-0.15, 0.06], [-0.15, -0.06], [0, -0.11], [0.13, -0.07]], 0.97], [[[0.02, 0.03], [-0.06, 0.05], [-0.16, 0.02], [-0.16, -0.02], [-0.06, -0.05], [0.02, -0.03]], 1.02]]), m.coat2, -0.025, 0, 0));
  up.add(mesh(new THREE.TorusGeometry(1, 0.014, 3, 14).scale(0.1, 0.125, 1).rotateY(Math.PI / 2), m.scarf, 0.095, 0.82, 0));
  up.updateMatrixWorld(true);
  // 대롱: 걸을 때는 어깨에 비스듬히, 쏠 때는 입에 대고 앞으로. 분 뒤 끝이 튀어 오른다
  const mouth = w2(up, 0.15, 0.765, 0), gx = k.n(0.12, mouth.x, mouth.x + 0.02), gy = k.n(hipY + 0.22, mouth.y, mouth.y), gz = k.n(0.18, 0, 0);
  const pipe = new THREE.Group(); pipe.position.set(gx, gy, gz); pipe.rotation.set(0, k.n(-0.25, 0, 0), k.n(0.92 + sw * 0.04, -0.03, 0.17)); g.add(pipe);
  const L = 1.35, puffy = k.n(0, 0.05, 0);
  pipe.add(mesh(new THREE.CylinderGeometry(0.045, 0.036, L, 8).rotateZ(-Math.PI / 2), m.husk, L / 2 - 0.02, 0, 0));
  for (let i = 0; i < 5; i++) pipe.add(mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.035, 8).rotateZ(-Math.PI / 2), m.husk2, 0.12 + i * 0.27, 0, 0));
  pipe.add(mesh(new THREE.SphereGeometry(1, 9, 7).scale(0.13 + puffy, 0.1 + puffy, 0.1 + puffy), m.stalk, 0.48, -0.05, 0));   // 공기주머니
  pipe.add(mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.05, 8).rotateZ(-Math.PI / 2), m.brass, 0.0, 0, 0));
  for (let i = 0; i < 6; i++) { const q = i / 6 * TAU, o = mesh(prism([[0, -0.045], [0.12, -0.065], [0.2, 0], [0.12, 0.065], [0, 0.045]], 0.016, 0.004).rotateX(Math.PI / 2), m.scarf); const h = new THREE.Group(); h.position.set(L - 0.04, 0, 0); h.rotation.x = q; o.position.set(0, 0.045, 0); o.rotation.z = 0.62 + k.n(0, -0.25, 0.35); h.add(o); pipe.add(h); }
  pipe.add(lit(new THREE.SphereGeometry(0.05, 7, 5), m.glow, L - 0.02, 0, 0));
  pipe.updateMatrixWorld(true);
  const at = (x: number, y: number, z: number) => pipe.localToWorld(V(x, y, z));
  arm(g, w2(up, 0, 0.54, 0.2), at(0.2, -0.05, 0.03), 0.28, 0.28, V(-0.3, -1, 0.7), 0.052, m.coat, m.cream, m.hide2, 0.058);
  arm(g, w2(up, 0, 0.54, -0.2), at(0.62, -0.06, -0.03), 0.31, 0.32, V(-0.1, -1, -0.6), 0.052, m.coat, m.cream, m.hide2, 0.058);
  return g;
}

/* ═════════════ 홀씨 마차 ═════════════ */

function wagon(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, W = walk ? 1 : 0;
  // 송이는 앞서고 짐칸은 흔들흔들 따라온다
  const tilt = W * Math.sin(a) * 0.05 + k.n(0, 0.08, -0.14), y0 = 0.5 + W * Math.sin(a * 2) * 0.03;
  const B = new THREE.Group(); B.position.set(k.n(0, -0.06, 0.05), y0, 0); B.rotation.z = tilt; g.add(B);
  // 짐칸: 씨앗 껍질을 반으로 가른 배
  const half = (y: number, s: number): P2[] => [[0.86 * s, 0], [0.6 * s, 0.27 * s], [0, 0.42 * s], [-0.6 * s, 0.36 * s], [-0.82 * s, 0], [-0.6 * s, -0.36 * s], [0, -0.42 * s], [0.6 * s, -0.27 * s]].map(([x, z]) => [x + y * 0.02, z] as P2);
  B.add(mesh(hull([[half(0, 0.3), 0], [half(0, 0.72), 0.12], [half(0, 0.95), 0.3], [half(0, 1), 0.5]]), m.husk));
  B.add(mesh(hull([[half(0, 1.05), 0.48], [half(0, 1.05), 0.55]]), m.husk2));
  B.add(mesh(hull([[half(0, 0.92), 0.5], [half(0, 0.9), 0.56]]), m.hide2));
  for (const x of [-0.45, 0, 0.42]) for (const s of [-1, 1]) { tube(B, V(x * 0.7, 0.1, s * 0.22), V(x, 0.33, s * 0.4), 0.022, 0.022, m.husk2, 5); tube(B, V(x, 0.33, s * 0.4), V(x, 0.5, s * 0.42), 0.022, 0.022, m.husk2, 5); }
  tube(B, V(0.78, 0.4, 0), V(1.12, 0.72, 0), 0.05, 0.03, m.stalk, 6); B.add(lit(new THREE.SphereGeometry(0.075, 8, 6), m.glow, 1.14, 0.76, 0)); // 뱃머리 등
  B.add(mesh(new THREE.TorusGeometry(0.085, 0.014, 4, 12), m.brass, 1.14, 0.76, 0));
  // 밑에 매단 뿌리수염: 바람에 끌린다
  for (let i = 0; i < 5; i++) { const x = -0.4 + i * 0.2, d = 0.16 + (i % 2) * 0.08; tube(B, V(x, 0.03, (i % 2 ? 1 : -1) * 0.06), V(x - 0.1 - W * 0.06 - W * Math.sin(a + i) * 0.05, -d, (i % 2 ? 1 : -1) * 0.1), 0.02, 0.006, m.stalk, 4); }
  // 짐: 소포 상자 · 끈 · 편지 자루
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, ry: number, mt: THREE.Material) => { const o = new THREE.Group(); o.position.set(x, y + h / 2, z); o.rotation.y = ry; o.add(mesh(new THREE.BoxGeometry(w, h, d), mt)); o.add(mesh(new THREE.BoxGeometry(w * 1.03, h * 1.03, 0.035), m.scarf)); o.add(mesh(new THREE.BoxGeometry(0.035, h * 1.03, d * 1.03), m.scarf)); B.add(o); };
  box(0.38, 0.55, 0.08, 0.28, 0.24, 0.26, 0.2, m.hide); box(0.1, 0.55, -0.17, 0.3, 0.2, 0.24, -0.15, m.cream); box(0.12, 0.55, 0.18, 0.22, 0.28, 0.2, 0.1, m.hide); box(0.2, 0.76, -0.1, 0.2, 0.15, 0.2, 0.5, m.hide);
  B.add(mesh(hull([[oval(7, 0.13, 0.13), 0.55], [oval(7, 0.16, 0.16), 0.72], [oval(7, 0.07, 0.07), 0.88], [oval(7, 0.11, 0.11), 0.94]]), m.cream, -0.2, 0, 0.2)); letters(B, m, -0.24, 0.97, 0.2, 1);
  // 던지는 줄기 팔: 뒤로 휘었다가 앞으로 튕긴다
  const base = V(-0.5, 0.55, -0.02), th = k.n(0.55, 1.25, -0.75), N = 5; let q = base.clone(), ang = th * 0.25;
  B.add(mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.12, 8), m.husk2, base.x, base.y + 0.04, base.z));
  for (let i = 0; i < N; i++) { const nx = q.clone().add(V(-Math.sin(ang) * 0.17, Math.cos(ang) * 0.17, 0)); tube(B, q, nx, 0.06 - i * 0.007, 0.053 - i * 0.007, m.stalk, 6); q = nx; ang += th * 0.28; }
  const cup = new THREE.Group(); cup.position.copy(q); cup.rotation.z = ang; B.add(cup);
  cup.add(mesh(new THREE.SphereGeometry(0.16, 9, 5, 0, TAU, Math.PI * 0.5, Math.PI * 0.5), m.husk, 0, 0.13, 0));
  const ps = k.n(1, 1, 0.02); const pc = mesh(new THREE.BoxGeometry(0.19, 0.17, 0.19), m.hide, 0, 0.15, 0); pc.scale.setScalar(ps); cup.add(pc); const pt = mesh(new THREE.BoxGeometry(0.2, 0.18, 0.035), m.scarf, 0, 0.15, 0); pt.scale.setScalar(ps); cup.add(pt);
  // 뒤 꼬리 깃발
  tube(B, V(-0.78, 0.52, 0), V(-0.98, 1.0, 0), 0.02, 0.016, m.hide2, 5);
  const fl = mesh(prism([[0, 0.13], [-0.34, 0.1], [-0.25, 0], [-0.34, -0.1], [0, -0.13]], 0.02, 0.005), m.scarf, -0.95, 0.88, 0); fl.rotation.y = W * Math.sin(a * 2) * 0.35; B.add(fl);
  // 큰 홀씨 송이와 밧줄
  const cx = 0.1 + W * 0.1 + k.n(0, 0.04, -0.06), cy = y0 + 2.0 + W * Math.sin(a * 2 + 0.8) * 0.03; puff(g, m, 0.86, 96, cx, cy, 0);
  B.updateMatrixWorld(true);
  for (const [x, z] of [[0.62, 0.25], [0.62, -0.25], [-0.62, 0.32], [-0.62, -0.32]]) { const p = B.localToWorld(V(x, 0.55, z)); tube(g, p, V(cx + x * 0.12, cy - 0.16, z * 0.3), 0.014, 0.014, m.cream, 4); }
  tube(g, V(cx, cy - 0.15, 0), V(cx - 0.02, cy - 0.98, 0), 0.05, 0.035, m.stalk, 6);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { nb_porter: porter, nb_blower: blower, nb_wagon: wagon };
