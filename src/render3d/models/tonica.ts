/**
 * 토니카 부대 (잔향: 무너진 변경 공연장의 남은 연주자들). 앞이 +x, 위가 +y.
 * 오연·리엔 망령과 한 집안(두건 쓴 해진 수의)이되, 빛은 잿빛 청록(울림)과 바랜 금(악기의 놋쇠).
 * - 합창 망령: 가는 두건 망령이 두 손으로 펼친 작은 악보를 가슴 앞에 들고 노래한다. 입에서 청록 빛.
 * - 현의 기사: 어깨 넓은 망령이 왼손에 긴 활을 칼처럼 들고, 등에 부서진 첼로 몸통을 멨다.
 * - 팀파니 거상: 큰 망령이 앞에 놋쇠 큰북 둘을 두고 양손에 북채를 쥐었다. 북면이 은은히 빛난다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { boneMat, bellGeo, bob, clothMat, cyc, figure, glowMat, grp, hand, metalMat, put, rod, sleeve, TAU, V, veilMat, voidMat } from '../spectreKit';

const TN = { cloth: 0x6c7a80, mantle: 0x46535a, teal: 0x7fe0d0, pale: 0xe6fff8, brass: 0xb59a5a, wood: 0x4a3626 };
const mats = () => ({
  cloth: clothMat(TN.cloth, 0x7f9aa0, 0.3),
  mantle: clothMat(TN.mantle, 0x58707a, 0.26),
  core: veilMat(0x9ff0e0, 0.55, 1.7),
  dark: voidMat(0x050708),
  eye: glowMat(TN.teal, 1.9),
  bone: boneMat(),
});

/** 합창 망령 */
function choir(ph: number): THREE.Group {
  const m = mats(), u = cyc(ph), moving = ph >= 0;
  const L = 1.0;
  const f = figure({ ph, base: 0.78 + bob(ph) * 0.07, len: L, maxDrop: 0.5, rs: 0.18, rh: 0.25, hoodR: 0.17, ...m, mouth: glowMat(TN.pale, 2.4), nStrips: 5, stripLen: 0.58, lean: -0.02, headTilt: 0.22, peak: 1.2, seed: 11 });
  const { body } = f;
  // 가슴 앞 악보: 펼친 두 쪽 + 청록 줄 넷
  const sway = moving ? Math.sin(u * TAU) * 0.03 : 0;
  const book = grp(body, 0.3, L - 0.25 + sway, 0, 0, 0, -0.35);
  const paper = clothMat(0xd8d2c0, 0xa8b8b0, 0.25);
  for (const s of [-1, 1]) put(book, new THREE.BoxGeometry(0.01, 0.2, 0.15), paper, 0, 0, s * 0.075).rotation.y = s * 0.25;
  for (let i = 0; i < 4; i++) put(book, new THREE.BoxGeometry(0.012, 0.012, 0.26), glowMat(TN.teal, 1.6), 0.01, 0.06 - i * 0.04, 0, false);
  for (const s of [-1, 1] as const) {
    const sh = f.shoulder(s), wr = V(0.28, L - 0.3 + sway, s * 0.15);
    sleeve(body, sh, V(0.14, L - 0.38, s * 0.24), wr, 0.05, m.cloth);
    hand(body, wr, V(0.2, 0.4, -s), 0.11, m.bone, 0.4, 0.5);
  }
  // 두건 위로 떠오르는 작은 울림 고리
  const R = grp(body, 0.1, L + 0.55, 0, 0, u * TAU, 0);
  put(R, new THREE.TorusGeometry(0.12, 0.01, 3, 16).rotateX(Math.PI / 2), glowMat(TN.teal, 2.0), 0, 0, 0, false);
  return f.root;
}

/** 현의 기사 */
function string(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), u = cyc(ph), moving = ph >= 0;
  const L = 1.2;
  const cloth = clothMat(0x5e6c72, 0x6f8890, 0.28), mantle = clothMat(0x3c474e, 0x50646c, 0.24);
  const wood = metalMat(TN.wood, 0.2, 0.7), brass = metalMat(TN.brass, 0.85, 0.35);
  const f = figure({ ph, base: 0.66 + bob(ph) * 0.06, len: L, maxDrop: 0.42, rs: 0.26, rh: 0.32, hoodR: 0.19, cloth, mantle, core: m.core, dark: m.dark, eye: glowMat(TN.teal, 2.1), nStrips: 6, stripLen: 0.5, lean: k.n(0.12, 0, 0.3), headTilt: -0.08, mantleLen: 0.42, peak: 0.95, seed: 13 });
  const { body } = f; body.position.x += k.on * 0.16 * k.lunge; body.rotation.y = k.n(0, -0.6, 0.6);
  // 등에 멘 부서진 첼로 몸통 (두 겹 타원 + 줄 넷)
  const C = grp(body, -0.3, L - 0.35, 0, 0, 0, 0.18);
  put(C, new THREE.SphereGeometry(1, 12, 8).scale(0.06, 0.34, 0.2), wood, 0, 0.05, 0);
  put(C, new THREE.SphereGeometry(1, 12, 8).scale(0.06, 0.24, 0.16), wood, 0, 0.42, 0);
  rod(C, V(0.02, 0.6, 0), V(0.02, 1.05, 0), 0.025, 0.02, wood, 5);
  for (let i = 0; i < 4; i++) put(C, new THREE.BoxGeometry(0.008, 1.0, 0.006), glowMat(TN.pale, 1.5), 0.07, 0.35, -0.045 + i * 0.03, false);
  // 오른손(+z): 긴 활을 칼처럼 앞으로. 걸을 때 살짝 흔든다
  const sw = moving ? Math.sin(u * TAU) * 0.15 : 0;
  const sR = f.shoulder(1), wR = k.v(V(0.36, L - 0.45, 0.32), V(-0.14, L + 0.16, 0.44), V(0.5, L - 0.5, 0.0), V(0.46, L + 0.02, 0.3));   // 활을 어깨 뒤로 들었다 비스듬히 벤다
  sleeve(body, sR, k.v(V(0.16, L - 0.35, 0.38), V(-0.06, L - 0.1, 0.46), V(0.28, L - 0.28, 0.26)), wR, 0.065, cloth);
  hand(body, wR, V(1, 0.2, 0), 0.14, m.bone, 0.3, 0.8);
  const B = grp(body, wR.x, wR.y, wR.z, 0, k.n(0, 0, 0.5), k.n(-0.55 + sw, 2.1, -0.75, 0.5));
  rod(B, V(0, 0, 0), V(0.95, 0, 0), 0.016, 0.012, wood, 5);
  put(B, new THREE.BoxGeometry(0.9, 0.006, 0.012), glowMat(TN.teal, 2.2), 0.47, -0.05, 0, false);
  put(B, new THREE.BoxGeometry(0.06, 0.07, 0.03), brass, 0.02, -0.03, 0);
  // 왼손(-z): 앞으로 반쯤 들어 균형
  const sL = f.shoulder(-1), wL = V(0.26, L - 0.55, -0.34);
  sleeve(body, sL, V(0.12, L - 0.4, -0.38), wL, 0.06, cloth);
  hand(body, wL, V(0.6, -0.3, -0.2), 0.13, m.bone, 0.6, 0.4);
  return f.root;
}

/** 팀파니 거상 */
function timpani(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), u = cyc(ph), moving = ph >= 0;
  const L = 1.55;
  const cloth = clothMat(0x58656b, 0x68808a, 0.26), mantle = clothMat(0x36414a, 0x4a5c66, 0.22);
  const brass = metalMat(TN.brass, 0.85, 0.32), wood = metalMat(TN.wood, 0.2, 0.7);
  const f = figure({ ph, base: 0.82 + bob(ph) * 0.05, len: L, maxDrop: 0.7, backLong: 0.5, rs: 0.36, rh: 0.46, hoodR: 0.24, cloth, mantle, core: m.core, dark: m.dark, eye: glowMat(TN.teal, 2.2), nStrips: 7, stripLen: 0.68, lean: 0.06, headTilt: -0.05, mantleLen: 0.4, peak: 1.0, seed: 17 });
  const { body, root } = f;
  // 앞에 놓인 놋쇠 큰북 둘 (바깥 좌표에 고정: 몸이 흔들려도 북은 땅에 선다)
  const face = glowMat(TN.pale, 1.3);
  for (const s of [-1, 1]) {
    const D = grp(root, 0.72, 0, s * 0.42, 0, 0, 0);
    put(D, bellGeo(0.36, 0.55, 16).rotateX(Math.PI), brass, 0, 0.62, 0);
    put(D, new THREE.CylinderGeometry(0.36, 0.36, 0.02, 20), face, 0, 0.64, 0, false);
    put(D, new THREE.TorusGeometry(0.36, 0.022, 4, 24).rotateX(Math.PI / 2), brass, 0, 0.64, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      rod(D, V(Math.cos(a) * 0.22, 0.1, Math.sin(a) * 0.22), V(Math.cos(a) * 0.3, 0.0, Math.sin(a) * 0.3), 0.015, 0.015, brass, 4);
    }
  }
  // 두 손에 북채: 걸을 때는 내리고, 서 있을 때는 들었다
  const lift = moving ? 0.05 + Math.max(0, Math.sin(u * TAU)) * 0.1 : 0.2;
  for (const s of [-1, 1] as const) {
    const sh = f.shoulder(s), wr = k.v(V(0.5, L - 0.55 + lift, s * 0.42), V(0.34, L + 0.22, s * 0.5), V(0.56, L - 0.5, s * 0.42)), tip = wr.clone().add(k.v(V(0.33, -0.29 - lift, 0), V(0.12, 0.42, 0), V(0.3, -0.36, 0), V(0.4, 0.1, 0)));   // 두 북채를 높이 들었다 함께 내려친다
    sleeve(body, sh, k.v(V(0.24, L - 0.4, s * 0.5), V(0.12, L - 0.02, s * 0.62), V(0.26, L - 0.4, s * 0.5)), wr, 0.08, cloth);
    hand(body, wr, V(1, -0.3, 0), 0.17, m.bone, 0.3, 0.8);
    rod(body, wr, tip, 0.018, 0.016, wood, 5);
    put(body, new THREE.SphereGeometry(0.06, 8, 6), glowMat(TN.teal, 2.0), tip.x, tip.y, tip.z, false);
  }
  // 등 뒤 높이 솟은 금빛 박자 고리 둘
  const H = grp(body, -0.12, L + 0.7, 0, 0, u * TAU, 0);
  put(H, new THREE.TorusGeometry(0.26, 0.014, 3, 24).rotateX(Math.PI / 2), glowMat(TN.teal, 1.8), 0, 0, 0, false);
  put(H, new THREE.TorusGeometry(0.18, 0.01, 3, 20).rotateX(Math.PI / 2 + 0.4), glowMat(TN.brass, 1.6), 0, 0.04, 0, false);
  return root;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { tn_choir: choir, tn_string: string, tn_timpani: timpani };
