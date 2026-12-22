/**
 * 실라(공생 · 신경 직조자) 병력 다시 지음 (5.63: 다리 여덟 달린 거미 → 실로 엮은 네발짐승).
 * 한 무리로 보이는 것: 잿보랏빛 몸 · 상아빛 뿔과 발굽 · 몸을 따라 흐르는 진주빛 신경 실.
 *  - sl_spinner 실뜨기: 다리가 길고 가벼운 영양. 가는 뿔 한 쌍, 꼬리 자리에서 긴 실 세 올을 흩날리며 달린다.
 *  - sl_webber 거미줄 사수: 등에 휜 뼈 활대를 세우고 실 뭉치를 걸어 두었다가 투석기처럼 튕겨 보낸다.
 *  - sl_cocoon 고치 수호: 땅딸막한 산양. 온몸을 두꺼운 실 고치로 감쌌고, 말린 뿔로 들이받는다.
 *  - sl_weaver 거대 직조: 거대한 큰사슴. 넓은 두 뿔 사이에 금빛 실을 하프처럼 걸었고, 앞몸을 세웠다가 내리찍는다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { V, TAU, hullX, kitMat, lit, mesh, ngon, tube } from '../shapeKit';
import { beast, eyes, hideMat, horn, skull, thread, type Beast } from '../beastKit';

const mats = () => ({
  hide: hideMat(0x57516a), hide2: hideMat(0x353142), claw: hideMat(0xd9cfb8, 0.5), bone: hideMat(0xe4dac2, 0.5), silk: hideMat(0xcfc6b2, 0.9),
  nerve: kitMat(glowMat(0xe8e0ff, 1.0)), gold: kitMat(glowMat(0xffcf70, 1.3)),
});
type M = ReturnType<typeof mats>;
/** 몸 옆을 따라 목에서 엉덩이까지 흐르는 신경 실 두 줄 */
function nerves(B: Beast, m: M, rows: Array<[number, number, number]>, r: number): void {
  for (const s of [-1, 1]) {
    thread(B.b, rows.map(([x, y, z]) => V(x, y, s * z)), r, m.nerve);
    for (const [x, y, z] of rows.slice(1, -1)) B.b.add(lit(new THREE.OctahedronGeometry(r * 2.4, 0), m.nerve, x, y, s * z));
  }
}

function spinner(ph: number): THREE.Group {
  const m = mats(), B = beast(ph, { y: 0.92, fore: 0.34, hind: -0.38, hipZ: 0.12, footZ: 0.13, thigh: 0.085, shin: 0.034, paw: 0.075, stride: 0.86, duty: 0.5, lift: 0.24,
    torso: [[-0.5, 0.09, 0.1, 0.03], [-0.34, 0.14, 0.15, 0.01], [-0.02, 0.11, 0.11, 0.03], [0.26, 0.15, 0.18, 0], [0.44, 0.1, 0.12, 0.05]],
    head: [0.66, 0.36], neck: [0.11, 0.07], tail: 0.14, tailR: 0.03, tailUp: 0.06, lunge: 0.34 }, m);
  skull(B, 0.095, 0.26, m, 0.45, 0.02);
  eyes(B.h, 0.08, 0.035, 0.085, 0.02, m.nerve);
  for (const s of [-1, 1]) horn(B.h, [V(-0.02, 0.07, s * 0.05), V(-0.12, 0.26, s * 0.1), V(-0.08, 0.46, s * 0.14), V(-0.18, 0.64, s * 0.15)], 0.028, m.bone, 5);
  nerves(B, m, [[0.42, 0.14, 0.05], [0.24, 0.08, 0.145], [0, 0.07, 0.11], [-0.3, 0.09, 0.135], [-0.48, 0.09, 0.05]], 0.011);
  for (let i = 0; i < 3; i++) {   // 흩날리는 실 세 올
    const z = (i - 1) * 0.07, w = (j: number) => Math.sin(B.a + j * 1.2 + i) * 0.05 * (B.walk ? 1 : 0.4);
    thread(B.b, [V(-0.48, 0.08, z * 0.3), V(-0.72, 0.13, z + w(1)), V(-0.96, 0.06, z * 1.6 + w(2)), V(-1.18, 0.08 - i * 0.03, z * 2 + w(3))], 0.012, m.nerve);
  }
  return B.g;
}

function webber(ph: number): THREE.Group {
  const m = mats(), B = beast(ph, { y: 0.8, fore: 0.38, hind: -0.42, hipZ: 0.2, footZ: 0.22, thigh: 0.13, shin: 0.06, paw: 0.12, stride: 0.66, duty: 0.6, lift: 0.14,
    torso: [[-0.6, 0.14, 0.14, 0], [-0.38, 0.24, 0.23, 0], [0.08, 0.26, 0.27, 0.03], [0.42, 0.17, 0.19, 0.06]],
    head: [0.7, 0.26], neck: [0.16, 0.11], tail: 0.24, tailR: 0.05, tailUp: 0.05, lunge: 0.06, rear: 0.9 }, m);
  const { b, h, k } = B; skull(B, 0.13, 0.32, m, 0.35, 0.04);
  eyes(h, 0.1, 0.05, 0.115, 0.026, m.nerve);
  for (const s of [-1, 1]) horn(h, [V(-0.04, 0.09, s * 0.07), V(-0.18, 0.16, s * 0.17), V(-0.24, 0.05, s * 0.23)], 0.04, m.bone);
  nerves(B, m, [[0.42, 0.18, 0.09], [0.1, 0.16, 0.25], [-0.36, 0.13, 0.235], [-0.58, 0.1, 0.07]], 0.014);
  // 활대: 안장 위 두 기둥에 걸린 휜 뼈. 뒤로 당겼다가 앞으로 튕긴다
  b.add(mesh(hullX([[ngon(7, 0.2, 0.07), -0.3, 1, 0.22], [ngon(7, 0.22, 0.09), 0.1, 1, 0.27]]), m.silk));
  const T = new THREE.Group(); T.position.set(-0.12, 0.3, 0); T.rotation.z = k.n(0.35, 0.95, -0.75); b.add(T);
  for (const s of [-1, 1]) { horn(T, [V(0, 0, s * 0.17), V(-0.05, 0.32, s * 0.2), V(0.02, 0.6, s * 0.17), V(0.16, 0.78, s * 0.08)], 0.05, m.bone); b.add(mesh(new THREE.OctahedronGeometry(0.08, 0), m.bone, -0.12, 0.3, s * 0.18)); }
  const A = k.v(V(-0.1, 0.52, 0), V(-0.34, 0.46, 0), V(0.3, 0.62, 0));
  for (const s of [-1, 1]) thread(T, [V(0.0, 0.58, s * 0.17), A], 0.014, m.nerve);
  const ball = new THREE.Group(); ball.position.copy(A); ball.scale.setScalar(1 - 0.95 * k.n(0, 0, 1, 0)); T.add(ball);
  ball.add(mesh(new THREE.IcosahedronGeometry(0.15, 1), m.silk));
  for (let i = 0; i < 3; i++) ball.add(lit(new THREE.TorusGeometry(0.152, 0.014, 4, 12).rotateX(i * 1.05).rotateY(i * 0.7), m.nerve));
  return B.g;
}

function cocoon(ph: number): THREE.Group {
  const m = mats(), B = beast(ph, { y: 0.8, fore: 0.42, hind: -0.5, hipZ: 0.3, footZ: 0.32, thigh: 0.17, shin: 0.09, paw: 0.16, stride: 0.58, duty: 0.64, lift: 0.12,
    torso: [[-0.76, 0.2, 0.2, 0], [-0.4, 0.34, 0.32, 0.02], [0.2, 0.36, 0.36, 0.04], [0.52, 0.24, 0.26, 0.05]],
    head: [0.8, 0.12], neck: [0.24, 0.17], tail: 0.16, tailR: 0.06, tailUp: 0.02, lunge: 0.42, rear: 1.3 }, m);
  const { b, h } = B; skull(B, 0.18, 0.34, m, 0.2, 0.02, 0.6);
  h.add(mesh(hullX([[ngon(6, 0.17, 0.07), -0.1, 1, 0.15], [ngon(6, 0.13, 0.06), 0.18, 1, 0.13]]), m.bone));
  eyes(h, 0.16, 0.05, 0.155, 0.03, m.nerve);
  for (const s of [-1, 1]) horn(h, [V(0.0, 0.16, s * 0.12), V(-0.16, 0.28, s * 0.28), V(-0.28, 0.12, s * 0.4), V(-0.16, -0.08, s * 0.44), V(0.06, -0.08, s * 0.42), V(0.18, 0.04, s * 0.4)], 0.09, m.bone, 7);
  // 고치: 등에서 옆구리까지 덮은 각진 비단 꾸러미. 실은 마디처럼 나란하지 않고 엇갈려 감긴다
  b.add(mesh(hullX([[ngon(8, 0.3, 0.26, 0.2), -0.6, 1, 0.12], [ngon(8, 0.47, 0.42, 0.2), -0.36, 1, 0.14], [ngon(8, 0.48, 0.44, 0.2), 0.14, 1, 0.16], [ngon(8, 0.32, 0.3, 0.2), 0.42, 1, 0.16]]), m.silk));
  for (const [x, ry, rz, r] of [[-0.12, 0.62, 0.3, 0.5], [-0.12, -0.62, 0.3, 0.5], [-0.12, 0.62, -0.35, 0.5], [-0.12, -0.62, -0.35, 0.5]] as const) {
    const o = mesh(new THREE.TorusGeometry(r, 0.045, 5, 16).rotateY(Math.PI / 2).scale(1, 0.94, 1), m.bone, x, 0.15, 0); o.rotation.set(0, ry, rz); b.add(o);
  }
  for (const s of [-1, 1]) thread(b, [V(0.4, 0.4, s * 0.12), V(0.16, 0.46, s * 0.33), V(-0.14, 0.62, s * 0.05), V(-0.4, 0.45, s * 0.33), V(-0.58, 0.32, s * 0.12)], 0.02, m.nerve);
  return B.g;
}

function weaver(ph: number): THREE.Group {
  const m = mats(), B = beast(ph, { y: 1.9, fore: 0.72, hind: -0.86, hipZ: 0.36, footZ: 0.38, thigh: 0.27, shin: 0.12, paw: 0.24, stride: 1.3, duty: 0.62, lift: 0.3,
    torso: [[-1.15, 0.24, 0.26, 0.04], [-0.8, 0.42, 0.42, 0], [0.05, 0.4, 0.42, 0.08], [0.66, 0.42, 0.52, 0.12], [1.0, 0.26, 0.32, 0.26]],
    head: [1.5, 0.92], neck: [0.32, 0.2], tail: 0.3, tailR: 0.08, tailUp: 0.04, lunge: 0.4, rear: 1.9 }, m);
  const { b, h } = B; skull(B, 0.24, 0.62, m, 0.3, 0.02, 0.6);
  eyes(h, 0.2, 0.09, 0.215, 0.045, m.gold);
  nerves(B, m, [[0.98, 0.5, 0.2], [0.6, 0.36, 0.42], [0.05, 0.28, 0.39], [-0.75, 0.24, 0.41], [-1.12, 0.18, 0.12]], 0.024);
  // 목갈기: 길게 늘어진 실 다발
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = 0.75 + i * 0.12, y = 0.42 + i * 0.09, d = 0.62 - i * 0.05; thread(b, [V(x, y, s * 0.22), V(x + 0.03, y - d * 0.55, s * (0.3 + Math.sin(B.a + i) * 0.02)), V(x - 0.02, y - d, s * 0.24)], 0.018, m.silk, false); }
  // 두 큰 뿔: 바깥·위로 크게 벌어지고 가지가 셋씩. 사이에 금빛 실 일곱 줄
  const P = (s: number) => [V(-0.05, 0.18, s * 0.14), V(-0.22, 0.5, s * 0.55), V(-0.2, 0.95, s * 0.88), V(-0.1, 1.45, s * 0.92), V(0.0, 1.85, s * 0.7)];
  for (const s of [-1, 1]) {
    const p = P(s); horn(h, p, 0.1, m.bone, 7);
    for (const [i, d] of [[1, V(0.34, 0.2, s * 0.12)], [2, V(0.3, 0.26, s * 0.3)], [3, V(0.26, 0.16, s * 0.34)]] as const) tube(h, p[i], p[i].clone().add(d), 0.055, 0.01, m.bone);
  }
  const at = (s: number, t: number) => { const p = P(s), u = t * 4, i = Math.min(3, Math.floor(u)); return p[i].clone().lerp(p[i + 1], u - i); };
  for (let i = 0; i < 7; i++) { const t = 0.3 + i * 0.1; tube(h, at(-1, t), at(1, t), 0.014, 0.014, m.gold, 4, true); }
  for (let i = 0; i < 2; i++) h.add(lit(new THREE.TorusGeometry(0.2 + i * 0.16, 0.014, 4, 18, TAU).rotateY(Math.PI / 2), m.gold, -0.14, 1.12, 0));
  return B.g;
}

/** 걸음: 한 주기에 몸이 나아가는 거리 = 보폭 ÷ 딛는 비율 (knightModel KNIGHT_STRIDE 에 넣는 값) */
export const SILLA_STRIDE = { sl_spinner: 1.72, sl_webber: 1.1, sl_cocoon: 0.906, sl_weaver: 2.1 } as const;
export const MODELS: Record<string, (ph: number) => THREE.Group> = { sl_spinner: spinner, sl_webber: webber, sl_cocoon: cocoon, sl_weaver: weaver };
