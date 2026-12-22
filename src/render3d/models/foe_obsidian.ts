/**
 * 성소의 흑요석 병력 다시 지음 + 모르간 공병대.
 *  - en_shard 파편 수호체: 떠 있는 검은 조각들이 사람 꼴로 모였다. 틈으로 불씨가 보이고 한 팔은 칼날.
 *  - en_spear 창날 부유체: 앞을 겨눈 긴 창날 하나와 둘레를 도는 조각 여섯.
 *  - en_obelisk 공명 오벨리스크: 돌 발 여섯으로 기는 기운 돌기둥. 꼭대기의 불씨 눈에서 포탄이 나온다.
 *  - mrg_sapper 모르간 공병대: 노란 안전모, 도면 통, 용접기와 커다란 연장.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { hull, hullX, kitMat, lit, mesh, ngon, prism, step, tube } from '../shapeKit';
import { TAU, V, arm, bobOf, legs, oval, upperBody } from '../trooperKit';

const stone = (hex: number, r = 0.22) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: 0.35, flatShading: true }));
const obs = () => ({ a: stone(0x2c2229), b: stone(0x44343d, 0.3), c: stone(0x18121a, 0.15), ember: glowMat(0xff8a3a, 3), hot: glowMat(0xffc070, 3) });
const go = (ph: number) => (ph >= 0 && ph < 1 ? ph : 0);
/** 깨진 조각: 위아래가 뾰족한 다섯 모 돌 */
const shard = (r: number, h: number, k = 0.3, z = 1) => hull([[ngon(5, r * 0.12, r * 0.12 * z), -h * (1 - k)], [ngon(5, r, r * z, 0.4), 0], [ngon(5, r * 0.75, r * 0.75 * z, 0.9), h * k * 0.55], [ngon(5, r * 0.1, r * 0.1 * z), h * k]]);

function guardian(ph: number): THREE.Group {
  const g = new THREE.Group(), M = obs(), a = go(ph) * TAU, w = ph >= 0 && ph < 1 ? 1 : 0, y = 0.16 + (w ? Math.sin(a * 2) * 0.03 : 0);
  const b = new THREE.Group(); b.position.y = y; b.rotation.z = -0.08 - w * 0.12; g.add(b);
  for (const s of [-1, 1]) { const sw = Math.sin(a + (s > 0 ? 0 : Math.PI)) * w, l = mesh(shard(0.13, 0.95, 0.25), M.a, sw * 0.2, 0.75, s * 0.15); l.rotation.z = -sw * 0.35; b.add(l); }
  b.add(mesh(shard(0.2, 0.5, 0.45, 1.25), M.c, 0, 0.95, 0)); b.add(lit(new THREE.OctahedronGeometry(0.13, 0).scale(1, 1.5, 1.2), M.ember, 0.02, 1.24, 0));
  // 가슴: 불씨를 감싼 조각 넷
  for (const s of [-1, 1]) { const p = mesh(shard(0.2, 0.62, 0.42, 0.8), s > 0 ? M.a : M.b, 0.06, 1.38, s * 0.17); p.rotation.set(s * 0.22, 0, 0.08); b.add(p); const q = mesh(shard(0.16, 0.5, 0.5, 1), M.c, -0.16, 1.36, s * 0.13); q.rotation.set(s * 0.2, 0, 0.3); b.add(q); const sh = mesh(shard(0.17, 0.42, 0.7, 0.9), M.b, -0.02, 1.62, s * 0.38); sh.rotation.x = s * 0.75; b.add(sh); }
  b.add(mesh(shard(0.12, 0.42, 0.6), M.a, 0.05, 1.9, 0)); b.add(lit(new THREE.BoxGeometry(0.03, 0.035, 0.13), M.hot, 0.15, 1.92, 0)); for (let i = 0; i < 3; i++) { const c = mesh(shard(0.07, 0.36 - i * 0.07, 0.75, 0.6), M.c, -0.1 - i * 0.07, 2.02 - i * 0.12, 0); c.rotation.z = 1.05 + i * 0.25; b.add(c); }   // 뒤로 누운 볏
  // 칼날 팔(오른쪽)과 작은 갈퀴 팔
  const sw = Math.sin(a) * w; const B = new THREE.Group(); B.position.set(0.12 - sw * 0.1, 1.42, 0.48); B.rotation.z = -1.05 + sw * 0.2; b.add(B);
  B.add(mesh(shard(0.1, 0.3, 0.5), M.b)); B.add(mesh(prism([[-0.07, 0.15], [0.09, 0.15], [0.12, 0.6], [0.0, 1.3], [-0.05, 0.7]], 0.07, 0.02), M.a)); B.add(lit(prism([[0.095, 0.25], [0.125, 0.6], [0.02, 1.22], [0.06, 0.6]], 0.03, 0.004), M.ember));
  const L = new THREE.Group(); L.position.set(0.2 + sw * 0.1, 1.28, -0.46); L.rotation.z = 0.5; b.add(L); L.add(mesh(shard(0.1, 0.42, 0.4), M.b)); for (let i = 0; i < 3; i++) { const f = mesh(shard(0.035, 0.22, 0.2), M.c, 0.03, -0.32, (i - 1) * 0.07); f.rotation.x = (1 - i) * 0.25; L.add(f); }
  for (let i = 0; i < 4; i++) { const t = i * TAU / 4 + 0.6; const r = mesh(shard(0.05, 0.16, 0.5), M.b, Math.cos(t) * 0.36, 0.3 + (i % 2) * 0.18, Math.sin(t) * 0.36); r.rotation.set(t, t, 0); b.add(r); }
  return g;
}

function spear(ph: number): THREE.Group {
  const g = new THREE.Group(), M = obs(), a = go(ph) * TAU / 6, b = new THREE.Group(); b.position.y = 1.25; b.rotation.z = -0.06; g.add(b);
  // 창날: 두 겹 돌 사이로 불씨 줄
  for (const s of [-1, 1]) b.add(mesh(hullX([[ngon(5, 0.05, 0.03), 2.3], [ngon(5, 0.24, 0.11), 1.2], [ngon(5, 0.34, 0.15), 0.1], [ngon(5, 0.2, 0.1), -0.7], [ngon(5, 0.04, 0.03), -1.35]]), s > 0 ? M.a : M.b, 0, s * 0.14, 0));
  b.add(lit(hullX([[ngon(4, 0.03, 0.02), 2.1], [ngon(4, 0.16, 0.05), 0.9], [ngon(4, 0.2, 0.06), -0.3], [ngon(4, 0.03, 0.02), -1.1]]), M.ember)); b.add(lit(new THREE.OctahedronGeometry(0.2, 0), M.hot, -0.05, 0, 0));
  for (const s of [-1, 1]) for (const [x, k] of [[0.35, 1], [-0.35, 0.75]] as const) { const p = mesh(prism([[0.55, 0], [-0.1, 0.42], [-0.5, 0.34], [-0.2, 0]], 0.07, 0.02), M.c, x, 0, s * 0.3); p.scale.setScalar(k); p.rotation.x = s * 1.25; b.add(p); }
  for (let i = 0; i < 6; i++) { const t = a + i * TAU / 6, p = mesh(shard(0.09, 0.42, 0.5), i % 2 ? M.a : M.b, -0.25, Math.cos(t) * 0.72, Math.sin(t) * 0.72); p.rotation.set(-t, 0, 1.2, 'XYZ'); b.add(p); }
  return g;
}

function obelisk(ph: number): THREE.Group {
  const g = new THREE.Group(), M = obs();
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const [dx, up] = step(ph, ((i + (s > 0 ? 0 : 1)) % 2) * 0.5, 0.6, 0.18, 0.62), x = (1 - i) * 0.85, f = V(x * 1.15 + dx, up, s * 1.15), h = V(x * 0.8, 0.95, s * 0.5);
    g.add(mesh(prism([[0.34, 0], [0.2, 0.34], [-0.2, 0.4], [-0.32, 0]], 0.36, 0.03), M.a, f.x, f.y, f.z)); tube(g, h, V(f.x, f.y + 0.28, f.z), 0.17, 0.12, M.b, 5);
  }
  g.add(mesh(hull([[ngon(6, 1.0, 0.8), 0.55], [ngon(6, 1.15, 0.95), 0.85], [ngon(6, 0.75, 0.62), 1.2]]), M.c)); g.add(lit(hull([[ngon(6, 0.78, 0.65), 1.14], [ngon(6, 0.74, 0.62), 1.22]]), M.ember));
  const T = new THREE.Group(); T.position.y = 1.2; g.add(T); g.userData.turret = T; const P = new THREE.Group(); P.rotation.z = -0.3; T.add(P);
  const sq = (k: number) => ngon(4, k, k * 0.85, Math.PI / 4);
  P.add(mesh(hull([[sq(0.66), 0], [sq(0.56), 1.15]]), M.a)); P.add(lit(hull([[sq(0.5), 1.12], [sq(0.5), 1.28]]), M.ember)); P.add(mesh(hull([[sq(0.55), 1.26], [sq(0.42), 2.6], [sq(0.05), 3.1]]), M.a));
  // 앞면 글자 홈과 꼭대기의 눈, 떠 있는 고리 조각
  for (let i = 0; i < 4; i++) { P.add(lit(new THREE.BoxGeometry(0.05, 0.05, 0.34 - (i % 2) * 0.14), M.hot, 0.46 - i * 0.035, 0.25 + i * 0.22, 0)); P.add(lit(new THREE.BoxGeometry(0.05, 0.16, 0.05), M.hot, 0.45 - i * 0.035, 0.32 + i * 0.22, (i % 2 ? 1 : -1) * 0.12)); }
  P.add(mesh(new THREE.TorusGeometry(0.26, 0.07, 4, 8).rotateY(Math.PI / 2), M.b, 0.36, 2.15, 0)); P.add(lit(new THREE.SphereGeometry(0.19, 8, 6), M.hot, 0.36, 2.15, 0)); const m = new THREE.Object3D(); m.position.set(0.6, 2.15, 0); P.add(m); g.userData.muzzle = m;
  for (let i = 0; i < 5; i++) { const t = i * TAU / 5, p = mesh(prism([[-0.2, -0.1], [0.2, -0.1], [0.14, 0.1], [-0.14, 0.1]], 0.1, 0.02), M.b, Math.sin(t) * 0.86, 1.75, Math.cos(t) * 0.86); p.rotation.y = t; P.add(p); }
  return g;
}

function sapper(ph: number): THREE.Group {
  const g = new THREE.Group(), m = (hex: number, r = 0.8, mt = 0.1) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: mt, flatShading: true }));
  const suit = m(0x5d6552), vest = m(0xc8742e), dark = m(0x2c2e30, 0.5, 0.5), skin = m(0xc79a78), hat = m(0xe0b32c, 0.45, 0.2), steel = m(0x9aa3a8, 0.35, 0.8), paper = m(0xdfe8ee), band = glowMat(0xfff0a8, 1.6), arc = glowMat(0x8fe4ff, 3);
  const sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0, hipY = 0.86 + bobOf(ph, 0.035);
  legs(g, ph, { hipY, hipZ: 0.11, footZ: 0.13, L1: 0.44, L2: 0.42, w: 0.075, stride: 0.66, duty: 0.6, lift: 0.14, thigh: suit, shin: suit, boot: dark, knee: steel, boot3: [0.3, 0.13, 0.13] });
  const up = upperBody(g, ph, hipY, -0.08, 0.07);
  up.add(mesh(hull([[oval(7, 0.14, 0.17), -0.1], [oval(7, 0.13, 0.17), 0.1], [oval(7, 0.17, 0.21, 1.1), 0.42], [oval(7, 0.13, 0.18), 0.58], [oval(7, 0.07, 0.09), 0.64]]), suit));
  up.add(mesh(hull([[oval(7, 0.15, 0.19), 0.1], [oval(7, 0.19, 0.225, 1.1), 0.42], [oval(7, 0.15, 0.19), 0.57]]), vest)); up.add(lit(new THREE.CylinderGeometry(0.2, 0.185, 0.035, 9).scale(0.95, 1, 1.12), band, 0.01, 0.3, 0));
  up.add(mesh(new THREE.BoxGeometry(0.36, 0.07, 0.42), dark, 0, 0.06, 0)); for (const [x, z] of [[0.1, 0.2], [-0.05, 0.22], [0.1, -0.2]] as const) up.add(mesh(new THREE.BoxGeometry(0.1, 0.13, 0.07), vest, x, 0.0, z));
  // 안전모와 보호안경
  up.add(mesh(new THREE.SphereGeometry(0.125, 9, 6), skin, 0.02, 0.77, 0)); up.add(mesh(new THREE.SphereGeometry(0.16, 9, 4, 0, TAU, 0, Math.PI / 2).scale(1.05, 0.95, 0.95), hat, 0.01, 0.8, 0)); up.add(mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.025, 10).scale(1.1, 1, 0.95), hat, 0.04, 0.8, 0)); up.add(mesh(new THREE.BoxGeometry(0.3, 0.035, 0.04), hat, 0, 0.955, 0));
  up.add(lit(new THREE.BoxGeometry(0.04, 0.045, 0.17), arc, 0.14, 0.765, 0)); up.add(lit(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 7).rotateZ(Math.PI / 2), band, 0.18, 0.87, 0));
  // 등: 용접 가스통 둘 + 도면 통(흰 말이) + 접은 삽
  for (const s of [-1, 1]) up.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.4, 8), s > 0 ? steel : vest, -0.23, 0.36, s * 0.085)); up.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.36), dark, -0.24, 0.44, 0));
  tube(up, V(-0.36, 0.1, -0.24), V(-0.28, 0.9, 0.22), 0.055, 0.055, paper, 8); tube(up, V(-0.3, 0.78, 0.15), V(-0.29, 0.84, 0.185), 0.065, 0.065, vest, 8); tube(up, V(-0.2, -0.1, 0.27), V(-0.2, 0.5, 0.3), 0.02, 0.02, dark); up.add(mesh(prism([[-0.09, 0], [0.09, 0], [0.07, 0.2], [0, 0.26], [-0.07, 0.2]], 0.02, 0.005), steel, -0.2, 0.5, 0.3));
  // 오른손 용접 총, 왼손 큰 렌치
  const H = V(0.42 + sw * 0.04, 0.32, 0.14); arm(up, V(0, 0.52, 0.22), H, 0.29, 0.3, V(-0.3, -1, 0.6), 0.058, suit, suit, dark, 0.055);
  up.add(mesh(new THREE.BoxGeometry(0.26, 0.09, 0.07), dark, H.x + 0.08, H.y + 0.03, H.z)); tube(up, V(H.x + 0.2, H.y + 0.04, H.z), V(H.x + 0.42, H.y, H.z), 0.028, 0.018, steel, 6); up.add(lit(new THREE.OctahedronGeometry(0.05, 0), arc, H.x + 0.45, H.y - 0.01, H.z)); tube(up, V(H.x - 0.03, H.y, H.z), V(-0.2, 0.22, 0.16), 0.018, 0.018, dark, 5);
  const W = V(0.2 - sw * 0.14, 0.08, -0.3); arm(up, V(0, 0.52, -0.22), W, 0.29, 0.3, V(-0.5, -0.8, -0.6), 0.058, suit, suit, dark, 0.055); tube(up, V(W.x - 0.16, W.y - 0.1, W.z), V(W.x + 0.32, W.y + 0.2, W.z), 0.028, 0.028, steel, 6); const j = mesh(prism([[-0.05, -0.04], [0.05, -0.08], [0.16, -0.06], [0.08, 0], [0.16, 0.07], [0.05, 0.09], [-0.05, 0.05]], 0.05, 0.01), steel, W.x + 0.36, W.y + 0.225, W.z); j.rotation.z = 0.55; up.add(j);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { en_shard: guardian, en_spear: spear, en_obelisk: obelisk, mrg_sapper: sapper };
