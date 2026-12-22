/**
 * 테레스의 굴 사람들 다시 지음 (예전 모양은 다리 여섯 달린 벌레에 가까워 "젊은 사냥꾼 · 방패 든 전사"라는 설명과 어긋났다).
 * 테레스와 같은 핏줄: 창백한 살빛, 눈을 덮은 천 띠, 가죽옷, 등에 두른 검은 껍질.
 *  - tr_slinger 굴 투석병: 마른 젊은이. 가죽 끈을 머리 뒤로 돌렸다 앞으로 뿌린다. 허리에 돌주머니.
 *  - tr_shield 굴 방패꾼: 떡 벌어진 전사. 굴 짐승의 등딱지로 만든 큰 방패를 앞세우고, 짧은 뼈 몽둥이로 친다.
 *  - tr_beast 울림 사냥짐승: 눈 없는 네발짐승. 길고 낮은 몸, 떨림을 듣는 넓은 귀 판, 앞으로 뛰어들며 문다.
 * 그리고 이그나의 ign_tosser 불씨 투척병: 두꺼운 가죽 앞치마와 방독면, 불붙인 기름병을 팔매질한다.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 · 음수 서 있기 · 3~4 공격. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';
import { cut, facePlate, hull, hullX, joint, kitMat, lit, mesh, ngon, prism, seg, step, strut, tube, type P2 } from '../shapeKit';
import { TAU, V, X, arm, bobOf, legs, oval, upperBody } from '../trooperKit';

const m = (hex: number, r = 0.85, mt = 0.05) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: mt, flatShading: true }));
const cave = () => ({ skin: m(0xc9b8a4), skin2: m(0xa8937d), hide: m(0x8a6440), hide2: m(0x64472f), shell: m(0x2f2a2c, 0.5, 0.2), bone: m(0xe6d9ba, 0.7), cloth: m(0x4a3f38), glow: glowMat(0xd8f6ff, 2.2) });
type C = ReturnType<typeof cave>;

/** 머리: 창백한 얼굴 · 눈을 가린 천 띠(뒤로 두 가닥) · 뒤로 묶은 머리 */
function head(up: THREE.Object3D, M: C, y: number, k: number, sw: number): void {
  up.add(mesh(new THREE.CylinderGeometry(0.05 * k, 0.065 * k, 0.1, 6), M.skin2, 0.01, y - 0.12 * k, 0));
  up.add(mesh(hull([[oval(7, 0.075 * k, 0.075 * k), y - 0.1 * k], [oval(7, 0.12 * k, 0.105 * k, 1.05), y + 0.01], [oval(7, 0.11 * k, 0.1 * k), y + 0.09 * k], [oval(7, 0.05 * k, 0.05 * k), y + 0.14 * k]]), M.skin, 0.03, 0, 0));
  up.add(mesh(new THREE.CylinderGeometry(0.125 * k, 0.125 * k, 0.055 * k, 8).scale(1.05, 1, 0.95), M.cloth, 0.03, y + 0.035, 0));
  up.add(mesh(hull([[oval(7, 0.11 * k, 0.105 * k), y + 0.07 * k], [oval(7, 0.07 * k, 0.07 * k), y + 0.155 * k]]), M.shell, 0.005, 0, 0));
  tube(up, V(-0.08 * k, y + 0.09, 0), V(-0.22 * k, y - 0.03, sw * 0.05), 0.045 * k, 0.015, M.shell);
  for (const s of [-1, 1]) { const t = mesh(facePlate([[-0.02, 0], [0.02, 0], [0.03, -0.2], [-0.015, -0.23]], 0.015, 0.004), M.cloth, -0.11 * k, y + 0.03, s * 0.035); t.rotation.set(s * 0.15, 0, -0.45 - sw * s * 0.15); up.add(t); }
}
/** 등에 두른 껍질 어깨 망토: 겹친 판 셋 */
function shellMantle(up: THREE.Object3D, M: C, y: number, w: number): void {
  for (let i = 0; i < 3; i++) up.add(mesh(hull([[oval(7, 0.13, w - i * 0.03, 0.6, 1.3), 0], [oval(7, 0.07, w * 0.66, 0.5, 1.2), 0.1]]), M.shell, -0.07 - i * 0.03, y - i * 0.1, 0));
}

/* ─────────────── 굴 투석병 ─────────────── */
function slinger(ph0: number): THREE.Group {
  const g = new THREE.Group(), M = cave(), k = strikeOf(ph0), ph = k.ph, sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0, hipY = 0.9 + bobOf(ph, 0.035) - k.on * 0.04;
  legs(g, ph, { hipY, hipZ: 0.09, footZ: 0.12, L1: 0.46, L2: 0.44, w: 0.06, stride: 0.72, duty: 0.6, lift: 0.16, thigh: M.hide2, shin: M.skin2, boot: M.hide, boot3: [0.26, 0.1, 0.1], split: -k.on * 0.16 });
  const up = upperBody(g, ph, hipY, k.n(-0.12, 0.1, -0.34), 0.09); up.rotation.y += k.n(0, -0.5, 0.45);
  up.add(mesh(hull([[oval(7, 0.13, 0.15), -0.16], [oval(7, 0.11, 0.13), 0.12]]), M.hide2));                    // 가죽 치마
  up.add(mesh(hull([[oval(7, 0.1, 0.12), 0.1], [oval(7, 0.14, 0.17, 1.1), 0.4], [oval(7, 0.11, 0.15), 0.58], [oval(7, 0.06, 0.08), 0.64]]), M.hide));
  const belt = mesh(new THREE.BoxGeometry(0.03, 0.5, 0.05), M.cloth, 0.135, 0.36, 0); belt.rotation.x = 0.55; up.add(belt);
  up.add(mesh(new THREE.SphereGeometry(1, 7, 5).scale(0.09, 0.1, 0.07), M.hide2, 0.04, 0.02, 0.17)); for (let i = 0; i < 3; i++) up.add(mesh(new THREE.OctahedronGeometry(0.035, 0), M.bone, 0.02 + i * 0.03, 0.11, 0.15 + (i % 2) * 0.04));
  shellMantle(up, M, 0.56, 0.2); head(up, M, 0.8, 0.95, sw);
  for (let i = 0; i < 4; i++) up.add(mesh(new THREE.ConeGeometry(0.014, 0.07, 4).rotateZ(Math.PI), M.bone, 0.12, 0.54 - Math.abs(i - 1.5) * 0.015, (i - 1.5) * 0.045));   // 이빨 목걸이
  // 오른손 투석끈: 손 → 끈 → 돌. 뒤로 늘어뜨렸다가 머리 위로 돌려 앞으로 뿌리면 돌이 떠난다
  const H = k.v(V(0.02 + sw * 0.05, 0.86, 0.36), V(-0.34, 0.82, 0.36), V(0.52, 0.52, 0.1), V(0.08, 1.12, 0.26));
  const end = H.clone().add(k.v(V(-0.34, 0.12 + sw * 0.05, 0.1), V(-0.42, -0.3, 0.05), V(0.44, -0.12, -0.05), V(-0.1, 0.52, 0)));
  arm(up, V(0, 0.55, 0.18), H, 0.3, 0.32, V(-0.4, -0.3, 1), 0.048, M.skin, M.hide2, M.skin, 0.05);
  for (const s of [-1, 1]) tube(up, H.clone().add(V(0, 0, s * 0.015)), end.clone().add(V(0, 0, s * 0.045)), 0.01, 0.01, M.hide2, 4);
  up.add(mesh(new THREE.SphereGeometry(1, 6, 4).scale(0.08, 0.035, 0.07), M.hide2, end.x, end.y, end.z));
  const st = new THREE.Group(); st.position.copy(end); st.scale.setScalar(1 - 0.97 * k.n(0, 0, 1, 0)); up.add(st); st.add(mesh(new THREE.DodecahedronGeometry(0.085, 0).scale(1.25, 0.9, 0.9), M.bone));
  arm(up, V(0, 0.55, -0.18), k.v(V(0.4, 0.42, -0.2), V(0.5, 0.74, -0.18), V(-0.05, 0.3, -0.34)), 0.3, 0.32, V(-0.2, -1, -0.6), 0.048, M.skin, M.hide2, M.skin, 0.05);
  return g;
}

/* ─────────────── 굴 방패꾼 ─────────────── */
function shieldman(ph0: number): THREE.Group {
  const g = new THREE.Group(), M = cave(), k = strikeOf(ph0), ph = k.ph, sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0, hipY = 0.86 + bobOf(ph, 0.03) - k.on * 0.05;
  legs(g, ph, { hipY, hipZ: 0.15, footZ: 0.2, L1: 0.44, L2: 0.42, w: 0.095, stride: 0.66, duty: 0.62, lift: 0.13, thigh: M.hide2, shin: M.shell, boot: M.hide, boot3: [0.32, 0.16, 0.13], split: k.on * 0.12 });
  const up = upperBody(g, ph, hipY, k.n(-0.1, 0.02, -0.28), 0.05); up.rotation.y += k.n(0, -0.4, 0.4);
  up.add(mesh(hull([[oval(8, 0.2, 0.25), -0.2], [oval(8, 0.17, 0.22), 0.1]]), M.hide2));
  up.add(mesh(hull([[oval(8, 0.16, 0.21), 0.08], [oval(8, 0.22, 0.29, 1.1), 0.4], [oval(8, 0.18, 0.27), 0.58], [oval(8, 0.09, 0.13), 0.67]]), M.skin));
  up.add(mesh(hull([[oval(8, 0.17, 0.22), 0.06], [oval(8, 0.215, 0.27, 1.08), 0.3]]), M.hide));
  shellMantle(up, M, 0.58, 0.34); for (const s of [-1, 1]) up.add(mesh(hull([[oval(7, 0.15, 0.13), 0], [oval(7, 0.08, 0.07), 0.12]]), M.shell, 0, 0.55, s * 0.32));
  head(up, M, 0.83, 1.08, sw);
  // 등딱지 방패: 위아래로 긴 볼록 판 + 뼈 테 + 등줄기 가시 셋 + 울림 무늬
  const S = new THREE.Group(); S.position.set(k.n(0.46, 0.38, 0.5), 0.2, k.n(-0.1, -0.02, -0.3)); S.rotation.set(0, k.n(0.12, 0, 0.5), 0.1); up.add(S);
  const o = (r: number): P2[] => ngon(9, 0.4 * r, 0.62 * r, Math.PI / 2);
  S.add(mesh(facePlate(o(1), 0.06, 0.02), M.bone)); S.add(mesh(hullX([[o(0.93), 0.02], [o(0.72), 0.12], [o(0.36), 0.19]]), M.shell));
  for (const [y, h] of [[0.32, 0.13], [0.0, 0.17], [-0.32, 0.13]] as const) S.add(mesh(new THREE.ConeGeometry(0.055, h, 5).rotateZ(-Math.PI / 2), M.bone, 0.17 + h * 0.4 - Math.abs(y) * 0.15, y, 0));
  for (const s of [-1, 1]) S.add(lit(new THREE.TorusGeometry(0.2, 0.012, 3, 8, 2.2).rotateZ(-1.1).rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2), M.glow, 0.16, 0, 0));
  arm(up, V(0, 0.54, -0.31), V(S.position.x - 0.08, 0.24, S.position.z - 0.04), 0.3, 0.3, V(-0.3, -1, -0.7), 0.075, M.skin, M.hide2, M.skin, 0.075);
  // 뼈 몽둥이
  const H = k.v(V(0.26 - sw * 0.1, 0.16, 0.42), V(-0.12, 0.95, 0.42), V(0.6, 0.18, 0.08), V(0.4, 0.95, 0.26)), d = k.v(V(0.7, 0.7, 0.1), V(-0.5, 0.85, 0.1), V(0.9, -0.35, -0.2), V(0.4, 0.9, 0)).normalize();
  arm(up, V(0, 0.54, 0.31), H, 0.3, 0.32, V(-0.5, -0.6, 0.8), 0.075, M.skin, M.hide2, M.skin, 0.075);
  tube(up, H.clone().addScaledVector(d, -0.14), H.clone().addScaledVector(d, 0.42), 0.03, 0.045, M.bone); const kn = H.clone().addScaledVector(d, 0.47);
  up.add(mesh(new THREE.DodecahedronGeometry(0.1, 0), M.bone, kn.x, kn.y, kn.z)); const gr = H.clone().addScaledVector(d, 0.3); up.add(mesh(new THREE.OctahedronGeometry(0.06, 0), M.hide2, gr.x, gr.y, gr.z));
  return g;
}

/* ─────────────── 울림 사냥짐승 ─────────────── */
function beast(ph0: number): THREE.Group {
  const g = new THREE.Group(), M = cave(), k = strikeOf(ph0), ph = k.ph, walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, y = 0.72 + bobOf(ph, 0.04), dx = k.n(0, -0.16, 0.3);
  // 네 다리: 뒤쪽은 뒤로 꺾인 사냥개 다리
  for (const f of [-1, 1]) for (const s of [-1, 1]) {
    const [px, up] = step(ph, (f > 0 ? 0 : 0.35) + (s > 0 ? 0 : 0.5), 0.74, 0.17, 0.56), hip = V(f * 0.44 + dx * 0.8, y - 0.02, s * 0.15), toe = V(f * 0.46 + px + 0.04 + (f > 0 ? k.n(0, -0.02, 0.2) : 0), up + 0.04, s * 0.19), hock = V(toe.x - 0.1, toe.y + 0.17, toe.z), kn = joint(hip, hock, 0.34, 0.32, V(f, 0, 0));
    for (const [p, q, w, mt] of [[hip, kn, f > 0 ? 0.075 : 0.1, M.skin2], [kn, hock, 0.045, M.skin2], [hock, toe, 0.035, M.shell]] as const) { const [c0, c1] = cut(p, q, 0.01); strut(g, c0, c1, seg(w), w * 1.7, mt, X); }
    g.add(mesh(prism([[-0.06, -0.04], [0.14, -0.04], [0.09, 0.03], [-0.04, 0.04]], 0.1, 0.012), M.shell, toe.x, toe.y, toe.z));
  }
  const b = new THREE.Group(); b.position.set(dx, y, 0); b.rotation.z = k.n(walk ? Math.sin(a * 2) * 0.03 : 0, 0.14, -0.12); g.add(b);
  // 몸: 깊은 가슴 → 잘록한 허리 → 엉덩이, 등줄기의 껍질 판 다섯
  b.add(mesh(hullX([[ngon(7, 0.12, 0.13), -0.62], [ngon(7, 0.17, 0.18), -0.42], [ngon(7, 0.13, 0.13), -0.08, 1, 0.03], [ngon(7, 0.2, 0.23), 0.3, 1, -0.02], [ngon(7, 0.12, 0.14), 0.58, 1, 0.05]]), M.skin));
  for (let i = 0; i < 5; i++) { const p = mesh(prism([[-0.12, 0], [0.1, 0.02], [0.02, 0.07], [-0.17, 0.12]], 0.22 - Math.abs(i - 3) * 0.03, 0.015), M.shell, 0.42 - i * 0.23, 0.17 - Math.abs(i - 1) * 0.015, 0); b.add(p); }
  let t0 = V(-0.6, 0.05, 0); for (let i = 0; i < 3; i++) { const t1 = t0.clone().add(V(-0.2, 0.05 + i * 0.05, Math.sin(a + i) * 0.05)); tube(b, t0, t1, 0.05 - i * 0.012, 0.038 - i * 0.012, M.skin2); t0 = t1; }
  // 목과 머리: 눈이 없고 이마가 매끈한 껍질. 귀 자리에 떨림을 듣는 넓은 판
  const N = V(k.n(0.8, 0.7, 0.95), k.n(0.2, 0.32, 0.06), 0); tube(b, V(0.46, 0.06, 0), N.clone().add(V(-0.08, 0, 0)), 0.13, 0.1, M.skin, 7);
  const h = new THREE.Group(); h.position.copy(N); h.rotation.z = k.n(-0.12, 0.2, -0.2); b.add(h);
  h.add(mesh(hullX([[ngon(7, 0.12, 0.11), -0.1], [ngon(7, 0.13, 0.12), 0.06], [ngon(7, 0.075, 0.055), 0.36, 1, -0.01]]), M.skin)); h.add(mesh(prism([[-0.14, 0.04], [0.28, 0.02], [0.14, 0.11], [-0.1, 0.15]], 0.17, 0.02), M.shell));
  for (const s of [-1, 1]) { const e = mesh(facePlate([[0, -0.05], [0.24, 0.06], [0.27, 0.2], [0.1, 0.18], [0, 0.08]], 0.02, 0.006), M.skin2, -0.05, 0.07, s * 0.09); e.scale.z = -s; e.rotation.y = s * 0.5; h.add(e); h.add(lit(new THREE.BoxGeometry(0.12, 0.012, 0.012), M.glow, 0.1, 0.06, s * 0.1)); }
  // 아래턱: 물 때 크게 벌렸다가 닫는다. 위아래 송곳니
  const J = new THREE.Group(); J.position.set(0.02, -0.06, 0); J.rotation.z = k.n(-0.12, -0.75, -0.05, -0.7); h.add(J); J.add(mesh(hullX([[ngon(6, 0.09, 0.045), -0.02], [ngon(6, 0.05, 0.03), 0.31]]), M.skin2, 0, -0.02, 0));
  for (const s of [-1, 1]) for (const x of [0.2, 0.29]) { J.add(mesh(new THREE.ConeGeometry(0.014, 0.07, 4), M.bone, x, 0.03, s * 0.035)); h.add(mesh(new THREE.ConeGeometry(0.016, 0.09, 4).rotateZ(Math.PI), M.bone, x + 0.03, -0.07, s * 0.045)); }
  return g;
}

/* ─────────────── 불씨 투척병 (이그나) ─────────────── */
function tosser(ph0: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph0), ph = k.ph, sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0, hipY = 0.9 + bobOf(ph, 0.035) - k.on * 0.04;
  const cloth = m(0x5a3a2a), apron = m(0x8a4f2c, 0.75), dark = m(0x2a2422, 0.6, 0.3), brass = m(0xb8823a, 0.4, 0.7), glass = m(0x5f7a3a, 0.25, 0.2), fire = glowMat(0xff9a3c, 3), hot = glowMat(0xffd070, 3);
  legs(g, ph, { hipY, hipZ: 0.12, footZ: 0.14, L1: 0.45, L2: 0.43, w: 0.082, stride: 0.72, duty: 0.6, lift: 0.15, thigh: cloth, shin: dark, boot: dark, knee: brass, boot3: [0.3, 0.13, 0.13], split: -k.on * 0.15 });
  const up = upperBody(g, ph, hipY, k.n(-0.08, 0.12, -0.32), 0.08); up.rotation.y += k.n(0, -0.45, 0.45);
  up.add(mesh(hull([[oval(7, 0.14, 0.17), -0.1], [oval(7, 0.13, 0.17), 0.1], [oval(7, 0.18, 0.22, 1.1), 0.42], [oval(7, 0.14, 0.19), 0.6], [oval(7, 0.07, 0.1), 0.67]]), cloth));
  up.add(mesh(prism([[0.0, -0.42], [0.07, -0.42], [0.09, 0.05], [0.08, 0.5], [0.0, 0.52]], 0.3, 0.02), apron, 0.13, 0, 0)); up.add(mesh(new THREE.BoxGeometry(0.38, 0.05, 0.42), dark, 0, 0.08, 0));
  // 허리의 기름병 셋 + 등의 기름통과 관
  for (let i = 0; i < 3; i++) { const z = (i - 1) * 0.1; up.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.13, 7), glass, 0.0 + Math.abs(i - 1) * -0.02, 0.0, 0.2 + z * 0.12)); up.add(mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.06, 5), dark, 0.05 * (i - 1), 0.09, 0.23)); }
  up.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.4, 9), brass, -0.27, 0.4, 0)); up.add(mesh(new THREE.SphereGeometry(0.13, 9, 5).scale(1, 0.5, 1), brass, -0.27, 0.6, 0)); up.add(lit(new THREE.CylinderGeometry(0.133, 0.133, 0.03, 9), fire, -0.27, 0.36, 0));
  tube(up, V(-0.27, 0.66, 0), V(-0.05, 0.72, 0.12), 0.02, 0.02, dark);
  for (const s of [-1, 1]) up.add(mesh(hull([[oval(6, 0.12, 0.1), 0], [oval(6, 0.07, 0.06), 0.1]]), apron, 0, 0.56, s * 0.24));
  // 방독면 머리: 둥근 두건 · 두 눈알 · 앞으로 나온 정화통
  up.add(mesh(new THREE.SphereGeometry(0.15, 9, 6), cloth, 0.01, 0.83, 0)); up.add(mesh(hullX([[ngon(6, 0.09, 0.1), 0.06], [ngon(6, 0.07, 0.07), 0.16]]), dark, 0, 0.81, 0)); up.add(mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 7).rotateZ(-Math.PI / 2), brass, 0.2, 0.76, 0));
  for (const s of [-1, 1]) up.add(lit(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 8).rotateZ(Math.PI / 2), hot, 0.155, 0.86, s * 0.055));
  // 오른손 기름병: 뒤로 젖혔다 팔매질하면 병이 손을 떠난다 (불꽃째 작아졌다가 다시 꺼내 든다)
  const H = k.v(V(0.06 + sw * 0.06, 0.98, 0.34), V(-0.38, 0.86, 0.34), V(0.56, 0.46, 0.08), V(0.12, 1.16, 0.26)); arm(up, V(0, 0.56, 0.24), H, 0.31, 0.33, V(-0.4, -0.3, 1), 0.06, cloth, dark, apron, 0.06);
  const B = new THREE.Group(); B.position.copy(H); B.rotation.z = k.n(0.12, 0.9, -1.2, 0.1); B.scale.setScalar(1 - 0.97 * k.n(0, 0, 1, 0)); up.add(B);
  B.add(mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.2, 8), glass, 0, 0.09, 0)); B.add(mesh(new THREE.CylinderGeometry(0.02, 0.045, 0.09, 7), glass, 0, 0.23, 0)); B.add(lit(new THREE.CylinderGeometry(0.058, 0.063, 0.09, 8), fire, 0, 0.05, 0)); B.add(lit(new THREE.ConeGeometry(0.05, 0.2, 6), hot, 0, 0.38, 0)); B.add(lit(new THREE.ConeGeometry(0.03, 0.12, 5), fire, 0.03, 0.36, 0.03));
  arm(up, V(0, 0.56, -0.24), k.v(V(0.4, 0.4, -0.22), V(0.5, 0.74, -0.18), V(-0.05, 0.28, -0.38)), 0.31, 0.33, V(-0.2, -1, -0.6), 0.06, cloth, dark, apron, 0.06);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { tr_slinger: slinger, tr_shield: shieldman, tr_beast: beast, ign_tosser: tosser };
