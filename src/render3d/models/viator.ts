/**
 * 비아토르 부대 (천인: 성소를 떠나 길 위에 사는 순례자들, 5.108). 앞이 +x, 위가 +y.
 * 천인 집안의 흰 도자기 · 금 테는 그대로. 이 부대만의 표지는 「걷는 발」과 「넓은 갓 · 드리운 면사포 · 황토빛 망토」다. 다른 천인은 떠다니지만 이들은 땅을 딛는다.
 *  - wa_companion 길동무: 넓은 갓, 등에 짊어진 봇짐, 키보다 긴 지팡이를 창처럼 휘두른다.
 *  - wa_bellman   방울지기: 높고 뾰족한 갓. 고리 여섯이 달린 둥근 방울 지팡이를 높이 들고 흔들어 빛을 날린다.
 *  - wa_shrine    걷는 사당: 보병의 1.8배. 휜 다리 넷이 지붕 얹은 작은 사당을 지고 걷는다. 처마 네 귀에 등, 안에는 큰 등불 하나.
 * 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { CELESTIAL_KIT as K } from './exmachina';

const { put, sub, flatten, glow, std, loopOf, rod, TAU, V } = K;
const L2 = (pts: Array<[number, number]>) => pts.map(([x, y]) => new THREE.Vector2(x, y));
type G3 = THREE.Object3D;

function mats() {
  return {
    ...K.mats(),
    cer: std({ color: 0xfbf8f2, roughness: 0.24, metalness: 0.02, emissive: 0xfff4e6, emissiveIntensity: 0.16 }),
    clay: std({ color: 0xa5583a, roughness: 0.85, metalness: 0, emissive: 0x3a1408, emissiveIntensity: 0.35, side: THREE.DoubleSide }),
    clayD: std({ color: 0x74392a, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }),
    straw: std({ color: 0xe6d3a4, roughness: 0.8, metalness: 0.02, emissive: 0x5a4418, emissiveIntensity: 0.2, side: THREE.DoubleSide }),
    veil: std({ color: 0xf4efe4, roughness: 0.9, metalness: 0, emissive: 0xfff0d8, emissiveIntensity: 0.28, side: THREE.DoubleSide }),
    wood: std({ color: 0x6b4a30, roughness: 0.8, metalness: 0.02 }),
    lamp: glow(0xffd88a, 2.2),
    lampSoft: glow(0xffc870, 1.1),
  };
}
type Mats = ReturnType<typeof mats>;

/** 딛는 비율 */
const DUTY = 0.6;
/** 한 걸음의 발 자리: 딛는 동안 뒤로 밀리고, 뗀 동안 앞으로 넘어온다 */
function foot(u: number, stride: number, lift: number): { x: number; y: number } {
  const p = ((u % 1) + 1) % 1;
  if (p < DUTY) return { x: stride * (0.5 - p / DUTY), y: 0 };
  const q = (p - DUTY) / (1 - DUTY);
  return { x: stride * (-0.5 + q * q * (3 - 2 * q)), y: Math.sin(q * Math.PI) * lift };
}
/** 두 마디 다리: 엉덩이에서 발까지, 무릎이 dir 쪽으로 굽는다 */
function leg(p: G3, hip: THREE.Vector3, at: THREE.Vector3, L: number, dir: THREE.Vector3, r: number, a: THREE.Material, b: THREE.Material, j: THREE.Material): void {
  const mid = hip.clone().add(at).multiplyScalar(0.5), d = hip.distanceTo(at), h = Math.sqrt(Math.max(0.0004, L * L - (d * d) / 4));
  const knee = mid.addScaledVector(dir, h);
  rod(p, hip, knee, r, r * 0.82, a, j, 8); rod(p, knee, at, r * 0.86, r * 0.6, b, j, 8);
}

/** 갓과 면사포: 넓은 챙 + 뾰족한 가운데 + 금 테 + 앞으로 드리운 천 */
function hat(p: G3, m: Mats, y: number, R: number, H: number, sway: number): void {
  put(p, new THREE.SphereGeometry(0.105, 12, 9), m.cer, 0.01, y - 0.04, 0);
  put(p, new THREE.LatheGeometry(L2([[R, 0], [R * 0.72, H * 0.16], [R * 0.36, H * 0.46], [R * 0.14, H * 0.86], [0.004, H]]), 20), m.straw, 0, y, 0);
  put(p, new THREE.TorusGeometry(R, 0.016, 4, 26).rotateX(Math.PI / 2), m.gold, 0, y, 0);
  put(p, new THREE.TorusGeometry(R * 0.37, 0.018, 4, 18).rotateX(Math.PI / 2), m.clay, 0, y + H * 0.45, 0);
  put(p, new THREE.OctahedronGeometry(0.036, 0), m.lamp, 0, y + H + 0.02, 0);
  // 면사포: 챙 안쪽에서 앞 반 바퀴를 두르고 걸음에 흔들린다
  put(p, new THREE.CylinderGeometry(R * 0.55, R * 0.62, 0.24, 14, 1, true, -0.35, Math.PI + 0.7), m.veil, 0.02 + sway * 0.02, y - 0.115, 0, 0, 0, sway * 0.12);
}
/** 황토빛 망토: 뒤로 넓게 퍼진다 */
function cloak(p: G3, m: Mats, y0: number, y1: number, r0: number, r1: number, sway: number): void {
  put(p, new THREE.LatheGeometry(L2([[r0 * 1.02, y0], [r0 * 0.9, y0 + (y1 - y0) * 0.35], [r1 * 1.15, y0 + (y1 - y0) * 0.75], [r1, y1]]), 14, 0.75, TAU - 1.5).rotateY(Math.PI / 2), m.clay, 0, 0, 0, 0, 0, sway * 0.05);
  put(p, new THREE.TorusGeometry(r0 * 1.02, 0.014, 3, 20, TAU - 1.5).rotateX(Math.PI / 2).rotateY(-0.75), m.gold, 0, y0, 0, 0, 0, sway * 0.05);
}

/* ═════════════ 길동무 ═════════════ */

function companion(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), u = loopOf(ph), a = u * TAU, walk = ph >= 0 && ph < 1, W = walk ? 1 : 0;
  const root = new THREE.Group(), bob = W * Math.abs(Math.sin(a)) * 0.035 + (1 - W) * Math.sin(a) * 0.008;
  const hipY = 0.5 + bob;
  for (const s of [-1, 1]) {
    const f = walk ? foot(u + (s > 0 ? 0.5 : 0), 0.46, 0.13) : { x: s * -0.09 + k.on * s * -0.1, y: 0 };
    leg(root, V(k.on * 0.05 * k.lunge, hipY, s * 0.1), V(f.x, 0.09 + f.y, s * 0.12), 0.235, V(1, 0.1, 0).normalize(), 0.062, m.cer, m.cer2, m.gold);
    put(root, new THREE.BoxGeometry(0.2, 0.07, 0.11), m.wood, f.x + 0.04, 0.04 + f.y, s * 0.12);
    put(root, new THREE.TorusGeometry(0.052, 0.014, 4, 10).rotateX(Math.PI / 2), m.clayD, f.x, 0.14 + f.y, s * 0.12);
  }
  const B = sub(root, k.on * 0.12 * k.lunge, bob, 0, 0, k.n(0, -0.4, 0.35), k.n(-0.08 * W, 0.08, -0.26));
  put(B, new THREE.LatheGeometry(L2([[0.2, 0.4], [0.18, 0.52], [0.13, 0.7]]), 12), m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.15, 0.024, 4, 16).rotateX(Math.PI / 2), m.clayD, 0, 0.64, 0);
  put(B, new THREE.SphereGeometry(1, 12, 9).scale(0.16, 0.2, 0.2), m.cer, 0, 0.8, 0);
  put(B, new THREE.OctahedronGeometry(0.045, 0), m.lamp, 0.155, 0.83, 0);
  cloak(B, m, 0.5, 0.96, 0.3, 0.13, walk ? Math.sin(a * 2) : 0);
  // 등짐: 둥글게 만 담요와 봇짐
  put(B, new THREE.SphereGeometry(1, 10, 8).scale(0.14, 0.17, 0.19), m.straw, -0.29, 0.78, 0);
  put(B, new THREE.CylinderGeometry(0.075, 0.075, 0.44, 10).rotateX(Math.PI / 2), m.clayD, -0.29, 0.98, 0);
  for (const s of [-1, 1]) put(B, new THREE.TorusGeometry(0.078, 0.013, 3, 12), m.gold, -0.29, 0.98, s * 0.13);
  hat(B, m, 1.12, 0.4, 0.26, walk ? Math.sin(a * 2) : 0);
  // 지팡이: 걸을 때는 짚고, 칠 때는 두 손으로 뒤에서 앞으로 내리친다
  const sw = walk ? Math.sin(a) * 0.16 : 0;
  const P = sub(B, k.n(0.3, 0.1, 0.42), k.n(0.78, 0.98, 0.72), k.n(0.27, 0.22, 0.05), 0, 0, k.n(-0.06 + sw, 0.95, -1.35));
  put(P, new THREE.CylinderGeometry(0.024, 0.03, 1.5, 8), m.wood, 0, 0.1, 0);
  put(P, new THREE.TorusGeometry(0.1, 0.022, 5, 16), m.gold, 0, 0.95, 0);
  put(P, new THREE.SphereGeometry(0.05, 8, 6), m.lamp, 0, 0.95, 0);
  for (const y of [-0.62, 0.34, 0.8]) put(P, new THREE.CylinderGeometry(0.037, 0.037, 0.05, 8), m.gold, 0, y, 0);
  const H = V(k.n(0.3, 0.1, 0.42), k.n(0.78, 0.98, 0.72), k.n(0.27, 0.22, 0.05));
  rod(B, V(0, 0.9, 0.18), H, 0.055, 0.042, m.cer, m.gold, 8);
  rod(B, V(0, 0.9, -0.18), V(k.n(0.16 - sw, 0.16, 0.34), k.n(0.62, 0.9, 0.68), k.n(-0.26, 0.02, -0.06)), 0.055, 0.042, m.cer, m.gold, 8);
  return flatten(root);
}

/* ═════════════ 방울지기 ═════════════ */

function bellman(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), u = loopOf(ph), a = u * TAU, walk = ph >= 0 && ph < 1, W = walk ? 1 : 0;
  const root = new THREE.Group(), bob = W * Math.abs(Math.sin(a)) * 0.03 + (1 - W) * Math.sin(a) * 0.008;
  const hipY = 0.6 + bob;
  for (const s of [-1, 1]) {
    const f = walk ? foot(u + (s > 0 ? 0.5 : 0), 0.44, 0.12) : { x: s * 0.08, y: 0 };
    leg(root, V(0, hipY, s * 0.075), V(f.x, 0.08 + f.y, s * 0.09), 0.28, V(1, 0.1, 0).normalize(), 0.048, m.cer, m.cer2, m.gold);
    put(root, new THREE.BoxGeometry(0.18, 0.06, 0.09), m.wood, f.x + 0.035, 0.035 + f.y, s * 0.09);
  }
  const B = sub(root, 0, bob, 0, 0, k.n(0, -0.15, 0.12), k.n(-0.05 * W, 0.12, -0.12));
  // 긴 옷자락: 앞이 트여 다리가 보인다
  put(B, new THREE.LatheGeometry(L2([[0.19, 0.3], [0.17, 0.5], [0.11, 0.8]]), 12, 0.55, TAU - 1.1).rotateY(Math.PI / 2), m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.12, 0.022, 4, 14).rotateX(Math.PI / 2), m.clayD, 0, 0.78, 0);
  put(B, new THREE.SphereGeometry(1, 12, 8).scale(0.13, 0.2, 0.16), m.cer, 0, 0.96, 0);
  cloak(B, m, 0.82, 1.14, 0.25, 0.1, walk ? Math.sin(a * 2) : 0);
  // 가슴에 가로지른 끈과 작은 등
  put(B, new THREE.TorusGeometry(0.17, 0.014, 3, 18), m.clayD, 0, 0.95, 0, 0.5, Math.PI / 2, 0);
  put(B, new THREE.OctahedronGeometry(0.05, 0).scale(1, 1.4, 1), m.lamp, 0.14, 0.76, -0.12);
  hat(B, m, 1.28, 0.26, 0.42, walk ? Math.sin(a * 2) : 0);
  // 방울 지팡이: 높이 들고, 쏠 때 뒤로 젖혔다 앞으로 흔든다
  const hx = k.n(0.2, 0.04, 0.32), hy = k.n(1.0, 1.12, 1.02), P = sub(B, hx, hy, 0.2, 0, 0, k.n(-0.1 + (walk ? Math.sin(a) * 0.05 : 0), 0.5, -0.7));
  put(P, new THREE.CylinderGeometry(0.02, 0.026, 1.6, 8), m.wood, 0, 0, 0);
  put(P, new THREE.ConeGeometry(0.03, 0.12, 6).rotateX(Math.PI), m.gold, 0, -0.84, 0);
  put(P, new THREE.TorusGeometry(0.21, 0.026, 6, 24), m.gold, 0, 1.0, 0);
  put(P, new THREE.OctahedronGeometry(0.09, 0).scale(1, 1.3, 1), m.lamp, 0, 1.0, 0);
  put(P, new THREE.ConeGeometry(0.035, 0.14, 6), m.gold, 0, 1.29, 0);
  for (let i = 0; i < 6; i++) { // 고리에 매달린 작은 방울 여섯: 흔들릴 때마다 벌어진다
    const t = -Math.PI / 2 + (i - 2.5) * 0.46, sw = Math.sin(a * 2 + i) * 0.12 * W + k.on * Math.sin(i * 2) * 0.3;
    const D = sub(P, Math.cos(t) * 0.215, 1.0 + Math.sin(t) * 0.215, 0, sw, 0, k.n(0.1, -0.5, 0.7));
    put(D, new THREE.TorusGeometry(0.03, 0.007, 3, 10), m.gold, 0, -0.03, 0);
    put(D, new THREE.CylinderGeometry(0.018, 0.045, 0.075, 8), m.gold, 0, -0.095, 0);
  }
  rod(B, V(0, 1.06, 0.14), V(hx, hy, 0.2), 0.05, 0.036, m.cer, m.gold, 8);
  rod(B, V(0, 1.06, -0.14), V(k.n(0.16, 0.2, 0.3), k.n(0.9, 1.05, 1.1), -0.2), 0.05, 0.036, m.cer, m.gold, 8);
  return flatten(root);
}

/* ═════════════ 걷는 사당 ═════════════ */

function shrine(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), u = loopOf(ph), a = u * TAU, walk = ph >= 0 && ph < 1, W = walk ? 1 : 0;
  const root = new THREE.Group(), bob = W * Math.sin(a * 2) * 0.03 + (1 - W) * Math.sin(a) * 0.012;
  const deck = 0.86 + bob, back = k.on * -0.08 * k.lunge;
  // 다리 넷: 대각선끼리 함께 딛는다. 무릎이 바깥 위로 솟은 휜 다리
  [[1, 1, 0], [-1, -1, 0], [1, -1, 0.5], [-1, 1, 0.5]].forEach(([fx, fz, off]) => {
    const f = walk ? foot(u + off, 0.5, 0.18) : { x: 0, y: 0 }, at = V(fx * 0.62 + f.x, 0.1 + f.y, fz * 0.56);
    leg(root, V(fx * 0.36 + back, deck - 0.06, fz * 0.3), at, 0.52, V(fx * 0.55, 0.62, fz * 0.56).normalize(), 0.085, m.cer, m.cer, m.gold);
    put(root, new THREE.CylinderGeometry(0.09, 0.14, 0.09, 8), m.wood, at.x, 0.045 + f.y, at.z);
    put(root, new THREE.TorusGeometry(0.085, 0.018, 4, 12).rotateX(Math.PI / 2), m.clayD, at.x, 0.13 + f.y, at.z);
  });
  const B = sub(root, back, bob, 0, W * Math.sin(a) * 0.025, 0, k.n(0, 0.07, -0.04));
  // 마루: 두 단
  put(B, new THREE.BoxGeometry(1.16, 0.1, 1.0), m.cer, 0, 0.84, 0);
  put(B, new THREE.BoxGeometry(1.22, 0.035, 1.06), m.gold, 0, 0.9, 0);
  put(B, new THREE.BoxGeometry(0.92, 0.07, 0.8), m.cer2, 0, 0.94, 0);
  put(B, new THREE.CylinderGeometry(0.3, 0.12, 0.2, 8), m.clayD, 0, 0.7, 0);
  // 기둥 넷과 난간
  for (const x of [-1, 1]) for (const z of [-1, 1]) { put(B, new THREE.CylinderGeometry(0.045, 0.052, 0.66, 8), m.clay, x * 0.38, 1.3, z * 0.32); put(B, new THREE.CylinderGeometry(0.066, 0.05, 0.05, 8), m.gold, x * 0.38, 1.62, z * 0.32); }
  for (const z of [-1, 1]) put(B, new THREE.BoxGeometry(0.72, 0.035, 0.03), m.gold, 0, 1.12, z * 0.33);
  put(B, new THREE.BoxGeometry(0.03, 0.035, 0.62), m.gold, -0.39, 1.12, 0);
  // 안의 큰 등불: 쏠 때 앞으로 나온다
  const g = sub(B, k.n(0, -0.1, 0.24), 1.28, 0, 0, a * 0, 0);
  put(g, new THREE.IcosahedronGeometry(0.17, 1), m.lamp, 0, 0, 0);
  put(g, new THREE.TorusGeometry(0.235, 0.018, 4, 22).rotateY(Math.PI / 2), m.gold, 0, 0, 0);
  // 지붕: 네 귀가 들린 두 겹 기와지붕 (사각 원뿔 + 처마 귀)
  const roof = (y: number, R: number, H: number, mt: THREE.Material) => {
    put(B, new THREE.LatheGeometry(L2([[R, 0], [R * 0.66, H * 0.2], [R * 0.34, H * 0.55], [R * 0.12, H]]), 4).rotateY(Math.PI / 4), mt, 0, y, 0);
    for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + (i / 4) * TAU, c = Math.cos(t), s = Math.sin(t); rod(B, V(c * R * 0.14, y + H * 0.98, s * R * 0.14), V(c * R * 0.68, y + H * 0.21, s * R * 0.68), 0.022, 0.024, m.gold, m.gold, 6); rod(B, V(c * R * 0.68, y + H * 0.21, s * R * 0.68), V(c * R * 1.06, y + 0.07, s * R * 1.06), 0.024, 0.014, m.gold, m.gold, 6); }
  };
  roof(1.64, 0.9, 0.36, m.clay); put(B, new THREE.BoxGeometry(0.26, 0.12, 0.26), m.cer, 0, 2.02, 0); roof(2.06, 0.46, 0.3, m.clay);
  put(B, new THREE.CylinderGeometry(0.03, 0.05, 0.16, 8), m.gold, 0, 2.42, 0); put(B, new THREE.OctahedronGeometry(0.075, 0).scale(1, 1.4, 1), m.lamp, 0, 2.58, 0);
  // 처마 귀마다 매단 등: 걸음에 흔들린다
  for (let i = 0; i < 4; i++) {
    const t = Math.PI / 4 + (i / 4) * TAU, D = sub(B, Math.cos(t) * 0.94, 1.7, Math.sin(t) * 0.94, W * Math.sin(a * 2 + i) * 0.16, 0, W * Math.cos(a + i) * 0.14 + k.n(0, -0.2, 0.3));
    put(D, new THREE.CylinderGeometry(0.007, 0.007, 0.16, 4), m.gold, 0, -0.08, 0); put(D, new THREE.CylinderGeometry(0.03, 0.075, 0.05, 6), m.gold, 0, -0.17, 0);
    put(D, new THREE.CylinderGeometry(0.058, 0.05, 0.13, 6), m.lampSoft, 0, -0.26, 0); put(D, new THREE.CylinderGeometry(0.06, 0.03, 0.03, 6), m.gold, 0, -0.335, 0);
  }
  // 뒤에 걸린 긴 천 두 폭 (순례 깃)
  for (const z of [-1, 1]) put(B, new THREE.PlaneGeometry(0.2, 0.62, 1, 4).rotateY(Math.PI / 2), m.veil, -0.47, 1.28, z * 0.2, 0, 0, -0.12 + W * Math.sin(a * 2) * 0.05);
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { wa_companion: companion, wa_bellman: bellman, wa_shrine: shrine };
