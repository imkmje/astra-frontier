/**
 * 누비 부대 (공생: 홀씨 우편국 사람들, 5.110 · 5.189 군체답게 다시 지음). 앞이 +x, 위가 +y.
 * 이 부대만의 표지는 「우편 모자와 가죽 가방」 · 「검푸른 갑각」 · 「살굿빛 포자」다. 군체 생물이 사람 몸에 붙어 함께 일한다.
 *  - nb_porter 우편 방패꾼: 땅딸막한 몸에 우편 모자. 왼팔을 감싼 군체가 겹겹이 펼친 갑각이 방패다. 오른손에 뼈 자루 도장 망치.
 *  - nb_blower 홀씨 사수: 마르고 키가 크다. 등에 업힌 군체의 포자 주머니와 이어진 살아 있는 관을 불어 쏜다.
 *  - nb_wagon  홀씨 마차: 공기주머니로 떠다니는 커다란 포자 생물. 옆구리에 우편 가방을 메고, 뒤로 휜 팔이 소포를 던진다.
 * 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glowMat } from '../frontierModels';
import { hull, kitMat, lit, mesh, prism, slab, tube, type P2 } from '../shapeKit';
import { strikeOf } from '../strike';
import { alienMats, flesh, plate, scythe, strands, vent, type AlienMats } from '../alienKit';
import { TAU, V, arm, bobOf, face, legs, oval, upperBody, w2 } from '../trooperKit';

const std = (hex: number, r: number, m: number, em = 0, ei = 0, two = false) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: m, emissive: em, emissiveIntensity: ei, flatShading: true, side: two ? THREE.DoubleSide : THREE.FrontSide }));
function mats() {
  return {
    coat: std(0x6d6b42, 0.85, 0.02, 0x1c1a0a, 0.4), coat2: std(0x45442b, 0.88, 0.02), cream: std(0xefe4cf, 0.85, 0), scarf: std(0xe98a5e, 0.85, 0, 0x4a1c0a, 0.35, true),
    hide: std(0x96603a, 0.75, 0.02), hide2: std(0x64402a, 0.8, 0.02), husk: std(0xd8ac74, 0.62, 0.02, 0x4a2c10, 0.25, true), husk2: std(0x8c5a34, 0.75, 0.02), stalk: std(0x8fae5a, 0.75, 0),
    fluff: std(0xfff0e4, 0.95, 0, 0xffb59a, 0.42, true), brass: std(0xc79a4a, 0.35, 0.8, 0x3a2608, 0.4), dark: std(0x1c2524, 0.7, 0.15), paper: std(0xfaf5ea, 0.9, 0), red: std(0xc9432f, 0.7, 0.02, 0x3a0c06, 0.3),
    skin: std(0xc98f68, 0.75, 0), skin2: std(0x7a4c34, 0.75, 0), glow: glowMat(0xffa27a, 1.5),
  };
}
/** 누비와 함께 다니는 군체: 검푸른 갑각, 창백한 뼈, 살굿빛 포자 */
const brood = (): AlienMats => alienMats(0x1f3a38, 0x47786a, 0x5d6f62, 0x283a36, 0xe9dcc6, 0xffa27a, 1.5);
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
  const g = new THREE.Group(), m = mats(), c = brood(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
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
  const seam = kitMat(glowMat(0xff8a5c, 0.7));
  // 팔을 감싼 군체의 몸통에서 갑각 다섯 장이 위아래로 겹쳐 펴진다. 사이로 포자 빛이 샌다
  flesh(sh, [V(-0.02, 0.42, 0), V(0.03, 0.1, 0), V(0.02, -0.22, 0), V(-0.04, -0.5, 0.02)], [0.05, 0.13, 0.11, 0.03], c.flesh, 7);
  for (const [y, h, w, r] of [[-0.42, 0.24, 0.2, -0.34], [-0.2, 0.27, 0.3, -0.16], [0.06, 0.29, 0.36, 0], [0.32, 0.26, 0.31, 0.2], [0.53, 0.2, 0.2, 0.44]] as const) {
    const o = new THREE.Group(); o.position.set(0.06 - Math.abs(y - 0.06) * 0.12, y, 0); o.rotation.z = r; sh.add(o);
    const pl = (k: number, e: number): P2[] => [[0.13 * k - e, 0], [0.08 * k - e, w * 0.55 * k], [-0.05 - e, w * k], [-0.09 - e, w * 0.9 * k], [-0.09 - e, -w * 0.9 * k], [-0.05 - e, -w * k], [0.08 * k - e, -w * 0.55 * k]];
    o.add(mesh(hull([[pl(0.72, 0.02), -h * 0.72], [pl(1, 0), -h * 0.1], [pl(0.9, 0), h * 0.5]]), c.shell)); o.add(mesh(hull([[pl(0.96, 0.03), h * 0.36], [pl(1.03, 0.02), h * 0.56], [pl(0.8, 0.03), h * 0.64]]), c.rim));
    o.add(lit(new THREE.BoxGeometry(0.03, 0.016, w * 0.8), seam, 0.08, -h * 0.62, 0));
  }
  for (const s of [-1, 1]) for (const [y, l] of [[0.36, 0.2], [0.08, 0.24], [-0.2, 0.2]] as const) scythe(sh, [V(-0.02, y, s * 0.26), V(0.05, y + 0.04, s * (0.3 + l * 0.6)), V(0.2, y + 0.12, s * (0.3 + l * 0.7))], 0.055, c.rim, c.blade, 0.6);
  // 어깨까지 타고 오른 갑각
  plate(up, 0.0, 0.5, -0.27, 0.2, 0.17, 0.19, 0.1, c.shell, c.rim); plate(up, -0.08, 0.36, -0.31, 0.16, 0.13, 0.14, 0.2, c.shell, c.rim);
  // 오른손: 도장 망치. 뒤로 크게 들었다가 찍는다
  const HR = V(k.n(0.2, -0.2, 0.56) - sw * 0.08, k.n(0.84, 1.46, 0.84) + bob, k.n(0.4, 0.34, 0.1));
  arm(g, w2(up, 0, 0.52, 0.29), HR, 0.28, 0.28, V(-0.3, -1, 0.6), 0.078, m.coat, m.coat, m.hide2, 0.075);
  const P = new THREE.Group(); P.position.copy(HR); P.rotation.set(k.n(0.1, 0.1, -0.05), 0, k.n(-0.32 - sw * 0.1, 0.85, -1.5)); g.add(P);
  P.add(mesh(new THREE.CylinderGeometry(0.03, 0.036, 1.02, 7), c.blade, 0, 0.24, 0)); for (const y of [0.0, 0.16]) P.add(mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.07, 7), m.hide2, 0, y, 0));
  P.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 10).rotateZ(Math.PI / 2), c.shell, 0.02, 0.76, 0)); scythe(P, [V(-0.14, 0.76, 0), V(-0.3, 0.84, 0), V(-0.42, 0.72, 0)], 0.09, c.rim, c.blade, 0.6);
  for (const x of [-0.12, 0.13]) P.add(mesh(new THREE.CylinderGeometry(0.163, 0.163, 0.045, 10).rotateZ(Math.PI / 2), m.brass, x, 0.76, 0));
  P.add(mesh(new THREE.CylinderGeometry(0.155, 0.14, 0.07, 10).rotateZ(Math.PI / 2), m.red, 0.215, 0.76, 0));
  P.add(mesh(new THREE.TorusGeometry(0.095, 0.02, 4, 12).rotateY(Math.PI / 2), m.cream, 0.255, 0.76, 0));
  P.add(mesh(new THREE.SphereGeometry(0.045, 7, 5), m.brass, 0, -0.29, 0));
  return g;
}

/* ═════════════ 홀씨 사수 ═════════════ */

function blower(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), c = brood(), walk = ph >= 0 && ph < 1, sw = walk ? Math.sin(ph * TAU) : 0;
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
  // 등에 업힌 군체: 포자 주머니 셋이 숨쉴 때마다 부푼다. 발톱이 어깨와 허리를 붙든다
  const sac = (x: number, y: number, z: number, r: number) => { up.add(mesh(new THREE.IcosahedronGeometry(1, 2).scale(r, r * 1.15, r), c.rim, x, y, z)); up.add(lit(new THREE.IcosahedronGeometry(1, 1).scale(r * 0.5, r * 0.6, r * 0.5), m.glow, x - r * 0.62, y + r * 0.35, z)); };
  flesh(up, [V(-0.18, 0.0, 0), V(-0.29, 0.2, 0), V(-0.29, 0.46, 0), V(-0.2, 0.66, 0)], [0.06, 0.15, 0.16, 0.06], c.flesh, 7);
  sac(-0.38, 0.5, 0.13, 0.15 * br); sac(-0.4, 0.44, -0.14, 0.13 * br); sac(-0.36, 0.22, 0.02, 0.13 * br);
  for (const [y, s, r] of [[0.7, 0.2, 0.6], [0.52, 0.24, 0.3], [0.32, 0.22, 0.05]] as const) plate(up, -0.33, y, 0, s * 0.75, s * 0.7, s, r + 0.7, c.shell, c.rim);
  for (const s of [-1, 1]) for (const [y, e] of [[0.52, 0.4], [0.12, 0.08]] as const) scythe(up, [V(-0.24, y, s * 0.12), V(-0.06, y + 0.06, s * 0.27), V(0.14, e, s * 0.17)], 0.045, c.rim, c.blade, 0.7);
  for (const [x, z, h] of [[-0.3, 0.1, 0.3], [-0.38, -0.08, 0.38]] as const) { tube(up, V(x, 0.6, z), V(x - 0.06 + sw * 0.02, 0.62 + h, z * 1.3), 0.018, 0.01, c.rim, 4); puff(up, m, 0.1, 12, x - 0.06 + sw * 0.02, 0.66 + h, z * 1.3); }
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
  flesh(pipe, [V(-0.02, 0, 0), V(0.25, -0.012, 0), V(0.6, 0.012, 0), V(1.0, 0, 0), V(L - 0.08, 0, 0)], [0.03, 0.05, 0.042, 0.052, 0.07], c.flesh, 8);
  for (let i = 0; i < 5; i++) plate(pipe, 0.2 + i * 0.24, 0.018, 0, 0.12, 0.055, 0.06, 0.06, c.shell, c.rim);
  pipe.add(mesh(new THREE.IcosahedronGeometry(1, 2).scale(0.14 + puffy, 0.1 + puffy, 0.1 + puffy), c.rim, 0.46, -0.07, 0)); pipe.add(lit(new THREE.IcosahedronGeometry(1, 1).scale(0.07 + puffy, 0.05 + puffy, 0.05 + puffy), m.glow, 0.46, -0.13, 0)); // 공기주머니
  pipe.add(mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.05, 8).rotateZ(-Math.PI / 2), m.brass, 0.0, 0, 0));
  for (let i = 0; i < 6; i++) { const h = new THREE.Group(); h.position.set(L - 0.1, 0, 0); h.rotation.x = i / 6 * TAU; pipe.add(h); const o = k.n(0.13, 0.08, 0.2); const pt = mesh(prism([[-0.02, -0.055], [0.1, -0.09], [0.19, 0], [0.1, 0.09], [-0.02, 0.055]], 0.022, 0.006).rotateX(Math.PI / 2), i % 2 ? c.rim : c.shell); pt.position.set(0, 0.055, 0); pt.rotation.z = 0.25 + o * 2.6; h.add(pt); }
  pipe.add(lit(new THREE.SphereGeometry(0.055, 7, 5), m.glow, L - 0.05, 0, 0));
  pipe.updateMatrixWorld(true);
  const at = (x: number, y: number, z: number) => pipe.localToWorld(V(x, y, z));
  { const s = w2(up, -0.22, 0.4, 0.16), e = at(0.46, -0.1, 0.05); flesh(g, [s, s.clone().lerp(e, 0.4).add(V(0, -0.16, 0.12)), e], [0.045, 0.034, 0.04], c.dark, 6, 3); } // 등의 주머니와 관을 잇는 숨줄
  arm(g, w2(up, 0, 0.54, 0.2), at(0.2, -0.05, 0.03), 0.28, 0.28, V(-0.3, -1, 0.7), 0.052, m.coat, m.cream, m.hide2, 0.058);
  arm(g, w2(up, 0, 0.54, -0.2), at(0.62, -0.06, -0.03), 0.31, 0.32, V(-0.1, -1, -0.6), 0.052, m.coat, m.cream, m.hide2, 0.058);
  return g;
}

/* ═════════════ 홀씨 마차 ═════════════ */

function wagon(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const g = new THREE.Group(), m = mats(), c = brood(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, W = walk ? 1 : 0;
  // 공기주머니로 떠다니는 포자 생물. 앞으로 갈 때는 몸을 숙이고, 던질 때는 뒤로 젖혔다가 앞으로 쏠린다
  const br = Math.sin((walk ? ph : 0) * TAU), tilt = -W * 0.05 + W * br * 0.035 + k.n(0, 0.11, -0.16);
  const B = new THREE.Group(); B.position.set(k.n(0, -0.08, 0.06), 1.3 + W * Math.sin(a * 2) * 0.04, 0); B.rotation.z = tilt; g.add(B);
  // 몸통: 배가 부른 큰 주머니 · 좌우의 작은 주머니
  const S = 1 + 0.02 * br, sac = (x: number, y: number, z: number, r: number, sy: number) => B.add(mesh(new THREE.IcosahedronGeometry(1, 2).scale(r * 1.1 * S, r * sy * S, r * S), c.rim, x, y, z));
  flesh(B, [V(-1.02, 0.1, 0), V(-0.6, 0.2, 0), V(0, 0.24, 0), V(0.58, 0.14, 0), V(0.96, -0.06, 0)], [0.1, 0.42 * S, 0.62 * S, 0.44 * S, 0.13], c.flesh, 10, 3);
  for (const s of [-1, 1]) { sac(0.3, 0.42, s * 0.44, 0.3, 1.05); sac(-0.3, 0.46, s * 0.46, 0.34, 1.05); }
  // 등을 덮은 갑각과 그 사이의 포자 굴뚝
  for (const [x, y, r, z] of [[0.62, 0.42, 0.36, -0.42], [0.24, 0.66, 0.5, -0.16], [-0.2, 0.7, 0.54, 0.06], [-0.6, 0.54, 0.42, 0.32]] as const) plate(B, x, y, 0, r * 0.82, r * 0.62, r, z, c.shell, c.rim);
  for (const [x, z, l] of [[0.1, 0.2, 0.34], [-0.18, -0.24, 0.42], [-0.42, 0.18, 0.3]] as const) vent(B, V(x, 0.86, z), V(-0.35, 1, z * 0.8), l, 0.075 + 0.006 * br, c);
  for (const [x, z, h, r] of [[0.3, -0.12, 0.62, 0.26], [-0.05, 0.1, 0.86, 0.34], [-0.42, -0.06, 0.6, 0.24]] as const) { const o = W * Math.sin(a + x * 3) * 0.05; tube(B, V(x, 0.9, z), V(x - 0.1 + o, 0.94 + h, z * 1.4), 0.035, 0.016, c.rim, 5); puff(B, m, r, r > 0.3 ? 34 : 22, x - 0.1 + o, 0.98 + h, z * 1.4); }
  // 머리: 눈 없는 덮개와 아래로 드리운 더듬이 넷, 턱 밑의 등불
  plate(B, 0.86, 0.06, 0, 0.32, 0.22, 0.27, -0.5, c.shell, c.rim); for (const s of [-1, 1]) { scythe(B, [V(0.86, -0.02, s * 0.14), V(1.16, -0.06, s * 0.24), V(1.3, -0.34, s * 0.14)], 0.08, c.rim, c.blade, 0.6); B.add(lit(new THREE.SphereGeometry(1, 6, 4).scale(0.07, 0.03, 0.03), m.glow, 1.0, 0.1, s * 0.17)); }
  tube(B, V(0.98, -0.1, 0), V(1.06, -0.32, 0), 0.02, 0.014, m.hide2, 4); B.add(lit(new THREE.SphereGeometry(0.075, 8, 6), m.glow, 1.06, -0.4, 0)); B.add(mesh(new THREE.TorusGeometry(0.085, 0.014, 4, 12), m.brass, 1.06, -0.4, 0));
  // 배 밑의 실뿌리: 앞으로 가면 뒤로 끌린다
  strands(B, [V(0.4, -0.2, 0.16), V(0.2, -0.32, -0.18), V(-0.05, -0.34, 0.12), V(-0.3, -0.26, -0.14), V(-0.52, -0.16, 0.1)], 0.72, 0.06, c.dark, a, br);
  // 안장띠와 양옆의 우편 가방 · 소포
  for (const x of [0.12, -0.2]) B.add(mesh(new THREE.TorusGeometry(1, 0.035, 4, 22).rotateY(Math.PI / 2).scale(1, 0.72, 0.8), m.hide2, x, 0.26, 0));
  for (const s of [-1, 1]) {
    const bag = new THREE.Group(); bag.position.set(-0.04, -0.06, s * 0.8); bag.rotation.set(-s * 0.16 + s * W * Math.sin(a) * 0.05, s > 0 ? 0 : Math.PI, 0); B.add(bag);
    bag.add(mesh(prism([[-0.34, -0.26], [0.34, -0.26], [0.38, 0.16], [-0.38, 0.16]], 0.26, 0.04), m.hide)); bag.add(mesh(prism([[-0.39, 0.19], [0.39, 0.19], [0.33, -0.06], [0, -0.14], [-0.33, -0.06]], 0.05, 0.015), m.hide2, 0, 0, 0.15));
    bag.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 8).rotateX(Math.PI / 2), m.brass, 0, -0.06, 0.19)); letters(bag, m, -0.16, 0.22, 0, 1.5); letters(bag, m, 0.12, 0.2, -0.02, 1.4);
    B.add(mesh(new THREE.BoxGeometry(0.26, 0.22, 0.2), m.cream, 0.42, -0.02, s * 0.66)); B.add(mesh(new THREE.BoxGeometry(0.27, 0.23, 0.04), m.scarf, 0.42, -0.02, s * 0.66)); B.add(mesh(new THREE.BoxGeometry(0.04, 0.23, 0.21), m.scarf, 0.42, -0.02, s * 0.66));
  }
  // 꼬리 쪽에서 솟은 던지는 팔: 뒤로 휘었다가 앞으로 튕긴다
  const N = 6, th = k.n(0.6, 1.3, -0.9), P: THREE.Vector3[] = [V(-0.72, 0.4, 0)]; let ang = 0.55 + th * 0.2;
  for (let i = 0; i < N; i++) { const q = P[P.length - 1]; P.push(q.clone().add(V(-Math.sin(ang) * 0.25, Math.cos(ang) * 0.25, 0))); ang += th * 0.26 - 0.12; }
  flesh(B, P, [0.17, 0.14, 0.12, 0.1, 0.085, 0.07, 0.06], c.flesh, 7); for (const i of [1, 2, 3, 4]) plate(B, P[i].x - 0.04, P[i].y, 0, 0.13 - i * 0.012, 0.09, 0.14 - i * 0.012, 1.2 + ang * 0.3, c.shell, c.rim);
  const cup = new THREE.Group(); cup.position.copy(P[N]); cup.rotation.z = ang; B.add(cup);
  for (let i = 0; i < 4; i++) { const h = new THREE.Group(); h.rotation.y = (i + 0.5) / 4 * TAU; cup.add(h); const o = k.n(0.17, 0.17, 0.27); scythe(h, [V(0.03, 0, 0), V(o, 0.14, 0), V(o * 0.75, 0.34, 0)], 0.055, c.rim, c.blade, 0.6); }
  const ps = k.n(1, 1, 0.02), pc = mesh(new THREE.BoxGeometry(0.21, 0.19, 0.21), m.hide, 0, 0.16, 0), pt = mesh(new THREE.BoxGeometry(0.22, 0.2, 0.04), m.scarf, 0, 0.16, 0); pc.scale.setScalar(ps); pt.scale.setScalar(ps); cup.add(pc, pt);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { nb_porter: porter, nb_blower: blower, nb_wagon: wagon };
