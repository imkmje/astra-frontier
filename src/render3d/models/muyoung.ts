/* 5.113 무영 (잔향 · 탈춤꾼) 과 놀이패. 앞 = +x, 위 = +y. 자세마다 조각 수·점 수가 같다.
 * 무너진 장터에 남은 놀이패의 넋. 바랜 흰 무명 옷에 붉고 푸른 띠, 얼굴은 모두 나무 탈로 가렸다.
 *  - mu_hero   무영: 가늘고 길다. 바닥까지 끌리는 흰 소매(한삼)를 크게 휘두르며 돈다. 뒷머리에 안 쓰는 탈 둘을 찼다
 *  - mu_sogo   소고잡이: 땅딸막한 넋. 왼손의 작은북을 방패처럼 들고 오른손 북채로 내리친다
 *  - mu_piper  피리 부는 넋: 뒤로 젖힌 가는 몸에 나팔 끝이 벌어진 긴 피리
 *  - mu_ribbon 상모돌이: 벙거지 꼭대기의 긴 흰 띠가 머리 둘레를 돈다. 칠 때는 띠가 크게 펴진다
 *  - mu_drum   큰북 수레: 틀에 매단 큰북, 등롱 둘, 수레 위에서 북채를 든 고수 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { maskParts } from '../maskKit';
import { boneMat, bob, clothMat, cyc, figure, glowMat, grp, hand, metalMat, put, ribbon, rod, shell, sleeve, TAU, V, veilMat, voidMat } from '../spectreKit';

const C = { cloth: 0xd9d2c4, red: 0xc23a2c, blue: 0x3f5aa8, gold: 0xe3b24c, wood: 0x6a4630, skin: 0xe6d3ab };
/** vest: 어깨에 걸친 저고리·조끼 색 */
const mats = (vest = 0xece4d4) => ({
  cloth: clothMat(C.cloth, 0xb8a894, 0.24), mantle: clothMat(vest, vest, 0.26),
  core: veilMat(0xff9a7c, 0.5, 1.5), dark: voidMat(0x080506), eye: voidMat(0x080506), bone: boneMat(0xd8cfc0),
});
const dye = () => ({ red: clothMat(C.red, C.red, 0.35), blue: clothMat(C.blue, C.blue, 0.38), gold: metalMat(C.gold, 0.7, 0.35), wood: metalMat(C.wood, 0.05, 0.8), skin: metalMat(C.skin, 0, 0.75), pale: clothMat(0xf4eee2, 0xe8dcc8, 0.4) });
/** 나무 탈: 머리에 붙인다 */
function mask(p: THREE.Object3D, face: 0 | 1 | 2, r: number, x: number, y: number, z = 0, ry = 0, rz = 0): void {
  const g = grp(p, x, y, z, 0, ry, rz), m = new Map<number, THREE.Material>(); g.scale.setScalar(r);
  for (const { geo, color } of maskParts(face)) { if (!m.has(color)) m.set(color, clothMat(color, color, 0.2)); put(g, geo, m.get(color)!); }
}
/** 엇갈려 멘 두 색 띠와 허리띠, 뒤로 늘어진 매듭 */
function sashes(body: THREE.Group, L: number, rs: number, d: ReturnType<typeof dye>, u: number, moving: boolean): void {
  for (const s of [-1, 1]) {
    const m = s > 0 ? d.red : d.blue;
    put(body, ribbon([V(-0.2 * rs, L * 1.03, s * rs * 0.75), V(rs * 0.98, L * 0.86, s * rs * 0.5), V(rs * 1.02, L * 0.68, 0), V(rs * 0.86, L * 0.5, -s * rs * 0.6)], [0.05, 0.055, 0.055, 0.05], V(0, 0.8, s * 0.6)), m);
    const f = moving ? Math.sin(u * TAU * 2 + s) * 0.08 : 0;
    put(body, ribbon([V(-rs * 0.8, L * 0.48, s * 0.06), V(-rs * 1.5, L * 0.34, s * (0.12 + f)), V(-rs * 2.3, L * 0.12 + f, s * (0.16 + f * 2)), V(-rs * 3.1, -0.02 - f, s * (0.18 + f * 3))], [0.05, 0.075, 0.075, 0.03], V(0, 0.35, 1)), m);
  }
  put(body, new THREE.TorusGeometry(rs * 0.84, 0.045, 5, 18).rotateX(Math.PI / 2).scale(1, 1.3, 0.92), d.red, 0, L * 0.48, 0);
}
/** 손끝에서 흘러내리는 긴 소매 (한삼): dir 로 뻗다가 아래로 휜다 */
function hansam(p: THREE.Object3D, from: THREE.Vector3, dir: THREE.Vector3, len: number, drop: number, w: number, m: THREE.Material, wave: number): void {
  const side = new THREE.Vector3().crossVectors(dir, V(0, 1, 0)); if (side.lengthSq() < 1e-3) side.set(0, 0, 1); side.normalize();
  const n = 7, cs: THREE.Vector3[] = [], hw: number[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n; cs.push(from.clone().addScaledVector(dir, len * (t - 0.18 * t * t)).addScaledVector(side, Math.sin(t * 4.2 + wave) * 0.13 * t).add(V(0, -drop * t * t + Math.sin(t * 6 + wave) * 0.05 * t, 0))); hw.push(w * (0.75 + 0.55 * t)); }
  put(p, ribbon(cs, hw, V(side.x * 0.5, 0.85, side.z * 0.5).normalize(), 0.5, side), m);
}

/** 무영 */
function hero(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), d = dye(), u = cyc(ph), moving = ph >= 0, L = 1.12, w = u * TAU;
  // 걸음마다 한 팔을 들고 한 팔을 내린다: 온몸이 좌우로 넘실거린다
  const sw = moving ? Math.sin(w) : 0.35, hop = moving ? Math.abs(Math.sin(w)) * 0.09 : 0;
  const f = figure({ ph, base: 0.66 + hop, len: L, maxDrop: 0.44, rs: 0.19, rh: 0.34, hoodR: 0.17, ...m, nStrips: 7, stripLen: 0.56, lean: k.n(0.05, -0.14, 0.26), headTilt: 0, mantleLen: 0.2, peak: 0.55, seed: 13, sz: 0.95, waist: 0.68 });
  const { body } = f; body.rotation.y = k.n(sw * 0.4, -0.95, 0.75); body.rotation.x = k.n(sw * 0.1, 0, 0); body.position.x += k.on * 0.16 * k.lunge;
  sashes(body, L, 0.19, d, u, moving);
  put(body, shell({ prof: [[0.15, L * 0.46], [0.27, L * 0.26], [0.38, L * 0.04]], seg: 18, sz: 0.95, fold: 0.16, folds: 9, jag: 0.08, jags: 9 }), d.blue);
  // 붉은 탈이 얼굴, 뒷머리 양옆에 검은 탈과 흰 탈
  const head = f.head; head.rotation.x = k.n(-sw * 0.16, 0.1, -0.1);
  mask(head, 0, 0.235, 0.07, 0.0); mask(head, 1, 0.15, -0.12, 0.02, -0.17, Math.PI * 0.62); mask(head, 2, 0.15, -0.12, 0.02, 0.17, -Math.PI * 0.62);
  for (const s of [-1, 1] as const) {
    const up = s * sw, a = f.shoulder(s);
    const wr = k.v(V(0.3 - 0.12 * Math.abs(up), L * (0.76 + 0.4 * up), s * (0.36 + 0.1 * up)), s > 0 ? V(-0.32, L * 1.24, 0.42) : V(0.28, L * 0.9, -0.34), s > 0 ? V(0.62, L * 0.78, -0.02) : V(-0.24, L * 0.62, -0.5));
    const el = a.clone().lerp(wr, 0.52).add(k.v(V(-0.08, 0.04 + 0.07 * up, s * 0.13), V(-0.1, 0.05, s * 0.14), V(0, 0.06, s * 0.12)));
    sleeve(body, a, el, wr, 0.058, m.cloth);
    put(body, new THREE.TorusGeometry(0.085, 0.022, 5, 10).rotateY(Math.PI / 2), s > 0 ? d.red : d.blue, wr.x, wr.y, wr.z);
    const dir = k.v(V(0.35 - 0.5 * Math.max(0, up), 0.35 + 0.75 * up, s * 0.75), s > 0 ? V(-0.85, 0.5, 0.2) : V(0.4, -0.2, -0.8), s > 0 ? V(1, 0.08, -0.5) : V(-0.9, -0.15, -0.5)).normalize();
    hansam(body, wr, dir, k.n(0.95, 0.95, s > 0 ? 1.35 : 1), k.n(0.62, 0.4, s > 0 ? 0.12 : 0.45), 0.13, d.pale, w + s * 1.4);
  }
  return f.root;
}

/** 소고잡이 */
function sogo(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(0x3f5aa8), d = dye(), u = cyc(ph), moving = ph >= 0, L = 0.82;
  const f = figure({ ph, base: 0.56 + bob(ph) * 0.06, len: L, maxDrop: 0.36, rs: 0.27, rh: 0.36, hoodR: 0.19, ...m, nStrips: 6, stripLen: 0.42, lean: k.n(0.08, -0.08, 0.32), headTilt: -0.04, mantleLen: 0.3, peak: 0.4, seed: 5, waist: 0.95 });
  const { body } = f; body.position.x += k.on * 0.14 * k.lunge; body.rotation.y = k.n(0, 0.4, -0.35);
  sashes(body, L, 0.27, d, u, moving); mask(f.head, 1, 0.2, 0.09, 0);
  // 이마 띠와 술
  put(f.head, new THREE.TorusGeometry(0.185, 0.035, 5, 14).rotateX(Math.PI / 2), d.red, -0.01, 0.12, 0); put(f.head, new THREE.SphereGeometry(0.075, 8, 6), d.pale, -0.02, 0.26, 0);
  const beat = moving ? Math.sin(u * TAU * 2) : 0;
  const wL = k.v(V(0.4, L * 0.72, -0.28), V(0.36, L * 0.86, -0.2), V(0.5, L * 0.7, -0.24)), wR = k.v(V(0.34, L * (0.62 + 0.1 * beat), 0.32), V(-0.12, L * 1.4, 0.4), V(0.62, L * 0.55, 0.08));
  sleeve(body, f.shoulder(-1), V(0.14, L * 0.62, -0.42), wL, 0.07, m.cloth); hand(body, wL, V(0.6, 0.6, 0.1), 0.12, m.bone, 0.2, 0.9);
  sleeve(body, f.shoulder(1), k.v(V(0.08, L * 0.6, 0.44), V(-0.1, L * 1.0, 0.5), V(0.32, L * 0.74, 0.34)), wR, 0.07, m.cloth); hand(body, wR, V(0.8, 0.2, -0.2), 0.12, m.bone, 0.2, 0.9);
  // 작은북: 앞을 보는 납작한 원통, 가죽 두 장, 붉은 테와 못
  const D = grp(body, wL.x + 0.09, wL.y + 0.16, wL.z + 0.05, 0, k.n(0, 0.2, -0.3), 0);
  rod(body, wL.clone().add(V(0.02, -0.12, 0)), V(D.position.x, D.position.y - 0.05, D.position.z), 0.02, 0.02, d.wood, 5);
  put(D, new THREE.CylinderGeometry(0.27, 0.27, 0.11, 20).rotateZ(Math.PI / 2), d.red); for (const s of [-1, 1]) { put(D, new THREE.CylinderGeometry(0.25, 0.25, 0.012, 20).rotateZ(Math.PI / 2), d.skin, s * 0.062, 0, 0); put(D, new THREE.TorusGeometry(0.265, 0.018, 4, 20).rotateY(Math.PI / 2), d.gold, s * 0.055, 0, 0); }
  put(D, new THREE.CircleGeometry(0.09, 16).rotateY(Math.PI / 2), d.blue, 0.071, 0, 0, false);
  const dir = k.v(V(0.65, 0.75, -0.2), V(-0.5, 0.85, -0.1), V(0.92, -0.3, -0.3)).normalize(), tip = wR.clone().addScaledVector(dir, 0.42); rod(body, wR.clone().addScaledVector(dir, -0.08), tip, 0.017, 0.022, d.wood, 6); put(body, new THREE.SphereGeometry(0.045, 8, 6), d.red, tip.x, tip.y, tip.z);
  return f.root;
}

/** 피리 부는 넋 */
function piper(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), d = dye(), u = cyc(ph), moving = ph >= 0, L = 1.0;
  const f = figure({ ph, base: 0.7 + bob(ph) * 0.07, len: L, maxDrop: 0.48, rs: 0.165, rh: 0.25, hoodR: 0.155, ...m, nStrips: 5, stripLen: 0.6, lean: k.n(-0.02, -0.22, 0.12), headTilt: k.n(0.05, 0.22, 0), peak: 0.5, seed: 31 });
  const { body } = f; sashes(body, L, 0.165, d, u, moving); mask(f.head, 2, 0.19, 0.06, 0);
  // 넓은 갓: 얇은 챙과 높은 모자통
  put(f.head, new THREE.CylinderGeometry(0.34, 0.36, 0.016, 22), voidMat(0x17141a), -0.02, 0.2, 0); put(f.head, new THREE.CylinderGeometry(0.115, 0.135, 0.2, 14), voidMat(0x17141a), -0.03, 0.3, 0); put(f.head, new THREE.TorusGeometry(0.135, 0.014, 4, 16).rotateX(Math.PI / 2), d.red, -0.03, 0.22, 0);
  // 피리: 입에서 비스듬히 아래로, 불 때 수평으로 들린다
  const mouth = V(0.22, L + 0.06, 0), dir = k.v(V(0.72, -0.68, 0), V(0.62, -0.2, 0), V(1, 0.1, 0), V(0.92, 0.2, 0)).normalize(), at = (t: number) => mouth.clone().addScaledVector(dir, t);
  rod(body, at(0), at(0.72), 0.018, 0.034, d.wood, 8); for (const t of [0.06, 0.5, 0.7]) put(body, new THREE.SphereGeometry(0.036, 8, 6), d.gold, at(t).x, at(t).y, 0);
  rod(body, at(0.7), at(0.9), 0.036, 0.15, d.gold, 14, true); put(body, new THREE.SphereGeometry(1, 10, 8).scale(0.085, 0.085, 0.085), glowMat(0xd8c6ff, 1.7), at(0.82).x, at(0.82).y, 0, false).scale.setScalar(k.n(0.55, 0.25, 1.35));
  for (const s of [-1, 1] as const) { const w = at(s > 0 ? 0.3 : 0.48).add(V(0, -0.03, s * 0.035)); sleeve(body, f.shoulder(s), f.shoulder(s).lerp(w, 0.5).add(V(-0.04, -0.13, s * 0.15)), w, 0.046, m.cloth); hand(body, w, V(0.3, 0.75, -s * 0.5), 0.1, m.bone, 0.5, 0.7); }
  return f.root;
}

/** 상모돌이 */
function ribbonDancer(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(0x2c2a34), d = dye(), u = cyc(ph), moving = ph >= 0, L = 0.94, w = u * TAU;
  const f = figure({ ph, base: 0.6 + (moving ? Math.abs(Math.sin(w)) * 0.13 : 0.02), len: L, maxDrop: 0.42, rs: 0.2, rh: 0.3, hoodR: 0.165, ...m, nStrips: 6, stripLen: 0.5, lean: k.n(moving ? 0.2 : 0.05, -0.1, 0.22), headTilt: 0, mantleLen: 0.22, peak: 0.3, seed: 19 });
  const { body } = f; body.rotation.y = k.n(0, -1.1, 1.3); body.rotation.x = moving ? Math.cos(w) * 0.12 : 0; sashes(body, L, 0.2, d, u, moving); mask(f.head, 0, 0.185, 0.06, 0);
  // 벙거지: 둥근 모자와 챙, 꼭대기 꽃술과 대롱
  put(f.head, new THREE.CylinderGeometry(0.24, 0.27, 0.03, 18), voidMat(0x1c171a), -0.02, 0.15, 0); put(f.head, new THREE.SphereGeometry(0.165, 14, 8, 0, TAU, 0, Math.PI / 2), voidMat(0x1c171a), -0.02, 0.16, 0); put(f.head, new THREE.TorusGeometry(0.168, 0.02, 5, 18).rotateX(Math.PI / 2), d.red, -0.02, 0.18, 0);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; put(f.head, new THREE.SphereGeometry(0.045, 7, 5), i % 2 ? d.pale : d.red, -0.02 + Math.cos(a) * 0.05, 0.35, Math.sin(a) * 0.05); }
  // 열두 발 띠: 머리 위에서 나선으로 돈다 (걷기 한 바퀴 = 띠 한 바퀴)
  const R = k.n(0.62, 0.4, 1.3), turn = k.n(-w, -0.6, -5.4), y0 = 0.42, n = 26, cs: THREE.Vector3[] = [], sd: THREE.Vector3[] = [], hw: number[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = turn + t * TAU * 0.92, r = R * Math.min(1, t * 3.2) * (1 - 0.12 * t); cs.push(V(Math.cos(a) * r - 0.02, y0 + 0.13 * Math.sin(t * 9 + w) * t + k.n(0.1, 0.25, -0.5) * t, Math.sin(a) * r)); sd.push(V(Math.cos(a) * 0.25, 0.95, Math.sin(a) * 0.25).normalize()); hw.push(0.03 + 0.045 * Math.min(1, t * 5)); }
  put(f.head, ribbon(cs, hw, sd, 0), d.pale);
  for (const s of [-1, 1] as const) { const c = moving ? Math.sin(w + (s > 0 ? 0 : Math.PI)) : 0, wr = k.v(V(0.16 + 0.1 * c, L * (0.9 + 0.12 * c), s * 0.52), V(0, L * 1.1, s * 0.5), V(0.1, L * 0.78, s * 0.62)); sleeve(body, f.shoulder(s), f.shoulder(s).lerp(wr, 0.5).add(V(-0.05, -0.07, 0)), wr, 0.055, m.cloth); hand(body, wr, V(0.2, 0.4, s), 0.12, m.bone, 0.7, 0.3); hansam(body, wr, V(0.1, 0.1, s), 0.3, 0.34, 0.08, s > 0 ? d.red : d.blue, w + s); }
  return f.root;
}

/** 큰북 수레 */
function drum(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), d = dye(), u = cyc(ph), moving = ph >= 0, g = new THREE.Group(), iron = metalMat(0x4c4440, 0.7, 0.45), roll = moving ? -u * TAU / 4 : 0;
  const B = grp(g, 0, 0.72 + (moving ? Math.sin(u * TAU * 2) * 0.018 : 0), 0, 0, 0, k.n(0, 0.03, -0.05));
  // 수레: 바닥판 셋, 가로대, 앞 끌채 둘
  for (const z of [-0.5, 0, 0.5]) put(B, new THREE.BoxGeometry(2.3, 0.09, 0.44), d.wood, -0.05, 0, z);
  for (const x of [-0.95, 0, 0.9]) put(B, new THREE.BoxGeometry(0.13, 0.13, 1.6), iron, x, -0.1, 0);
  for (const s of [-1, 1]) { rod(B, V(0.9, -0.04, s * 0.6), V(1.75, 0.14, s * 0.42), 0.05, 0.035, d.wood, 7); put(B, new THREE.SphereGeometry(0.06, 8, 6), d.gold, 1.76, 0.145, s * 0.42); }
  // 바퀴 둘: 살 여덟
  for (const s of [-1, 1]) { const W = grp(g, -0.1, 0.62, s * 0.98, 0, 0, roll); put(W, new THREE.TorusGeometry(0.56, 0.06, 6, 28), d.wood); put(W, new THREE.TorusGeometry(0.6, 0.025, 4, 28), iron); put(W, new THREE.CylinderGeometry(0.12, 0.12, 0.2, 10).rotateX(Math.PI / 2), d.gold); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; rod(W, V(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0), V(Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0), 0.03, 0.026, d.wood, 5); } }
  // 틀: 기둥 둘, 휜 들보, 붉고 푸른 천
  const DX = 0.42; for (const s of [-1, 1]) { rod(B, V(DX, 0, s * 0.86), V(DX, 1.95, s * 0.86), 0.075, 0.06, d.red, 8); rod(B, V(DX - 0.6, 0.02, s * 0.82), V(DX, 0.95, s * 0.86), 0.04, 0.04, d.wood, 6); }
  put(B, new THREE.TorusGeometry(1.35, 0.075, 6, 20, 1.75).rotateZ(Math.PI / 2 - 0.875).rotateY(Math.PI / 2), d.wood, DX, 0.86, 0);
  for (const s of [-1, 1]) { put(B, new THREE.SphereGeometry(0.095, 10, 8), d.gold, DX, 1.75, s * 1.05); const fl = moving ? Math.sin(u * TAU + s) * 0.08 : 0; put(B, ribbon([V(DX, 2.05, s * 0.45), V(DX - 0.12, 1.75, s * 0.62), V(DX - 0.24 + fl, 1.35, s * 0.74), V(DX - 0.4 + fl * 2, 1.0, s * 0.8)], [0.12, 0.16, 0.15, 0.05], V(0.2, 0, 1)), s > 0 ? d.red : d.blue); }
  // 큰북: 앞을 본다. 치면 앞으로 튄다
  const D = grp(B, DX + k.n(0, -0.05, 0.12), 1.08, 0);
  put(D, new THREE.LatheGeometry([[0.62, -0.38], [0.71, -0.2], [0.74, 0], [0.71, 0.2], [0.62, 0.38]].map(([x, y]) => new THREE.Vector2(x, y)), 26).rotateZ(-Math.PI / 2), d.red);
  for (const s of [-1, 1]) { put(D, new THREE.CylinderGeometry(0.61, 0.61, 0.03, 26).rotateZ(Math.PI / 2), d.skin, s * 0.385, 0, 0); put(D, new THREE.TorusGeometry(0.625, 0.03, 5, 26).rotateY(Math.PI / 2), d.gold, s * 0.37, 0, 0); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; put(D, new THREE.SphereGeometry(0.032, 6, 4), d.gold, s * 0.3, Math.cos(a) * 0.68, Math.sin(a) * 0.68); } }
  // 북면의 두 물결 무늬 (붉은 쪽·푸른 쪽)와 울릴 때 커지는 빛
  for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.absarc(0, 0, 0.34, Math.PI / 2, -Math.PI / 2, false); sh.absarc(0, -0.17, 0.17, -Math.PI / 2, Math.PI / 2, false); sh.absarc(0, 0.17, 0.17, -Math.PI / 2, Math.PI / 2, true); put(D, new THREE.ShapeGeometry(sh, 14).rotateZ(s > 0 ? 0 : Math.PI).rotateY(Math.PI / 2), s > 0 ? d.red : d.blue, 0.408, 0, 0, false); }
  put(D, new THREE.TorusGeometry(0.5, 0.035, 5, 28).rotateY(Math.PI / 2), glowMat(0xff8f6a, 1.8), 0.44, 0, 0, false).scale.setScalar(k.n(0.88, 0.6, 1.5));
  // 등롱 둘
  for (const s of [-1, 1]) { const a = grp(B, DX + 0.05, 1.66, s * 1.12, 0, 0, moving ? Math.sin(u * TAU) * 0.12 : 0); rod(a, V(0, 0, 0), V(0, -0.12, 0), 0.01, 0.01, iron, 4); put(a, new THREE.SphereGeometry(0.15, 12, 8).scale(1, 1.25, 1), glowMat(s > 0 ? 0xff7a52 : 0x8fa6e6, 1.5), 0, -0.3, 0, false); for (const y of [-0.12, -0.48]) put(a, new THREE.CylinderGeometry(0.075, 0.075, 0.035, 10), d.gold, 0, y, 0); }
  // 고수: 뒤에 떠서 두 북채를 번갈아 든다
  const f = figure({ ph: -1, base: 0.36, len: 0.86, maxDrop: 0.26, rs: 0.2, rh: 0.28, hoodR: 0.17, ...m, nStrips: 5, stripLen: 0.3, lean: k.n(0.05, -0.18, 0.28), headTilt: 0, mantleLen: 0.24, peak: 0.3, seed: 8 });
  f.root.position.set(-0.62, 0, 0); B.add(f.root); sashes(f.body, 0.86, 0.2, d, 0.3, false); mask(f.head, 1, 0.19, 0.07, 0);
  for (const s of [-1, 1] as const) { const wr = k.v(V(0.3, 0.72 + (moving ? s * Math.sin(u * TAU) * 0.1 : 0), s * 0.36), V(-0.1, 1.42, s * 0.42), V(0.42, 0.82, s * 0.28)), dir = k.v(V(0.6, 0.75, -s * 0.2), V(-0.45, 0.85, 0), V(0.95, 0.05, -s * 0.15)).normalize(), tip = wr.clone().addScaledVector(dir, 0.42); sleeve(f.body, f.shoulder(s), f.shoulder(s).lerp(wr, 0.5).add(V(-0.04, -0.06, s * 0.14)), wr, 0.055, m.cloth); hand(f.body, wr, dir, 0.12, m.bone, 0.2, 0.9); rod(f.body, wr, tip, 0.02, 0.026, d.wood, 6); put(f.body, new THREE.SphereGeometry(0.065, 8, 6), d.pale, tip.x, tip.y, tip.z); }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { mu_hero: hero, mu_sogo: sogo, mu_piper: piper, mu_ribbon: ribbonDancer, mu_drum: drum };
