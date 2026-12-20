/**
 * 카논 부대 (천인: 법정의 세 번째 자리, 율법 서기관의 종들). 앞이 +x, 위가 +y.
 * 엑스마키나·아우레아 부대와 한 집안: 유약 바른 흰 도자기 · 금 테두리. 빛은 짙은 금빛(판결의 빛).
 * - 봉인 서기: 떠 있는 짧은 서기. 두건과 거울 가면, 옆구리에 말린 두루마리, 오른손에 금 인장 도장.
 * - 인장 수호자: 떠 있는 큰 원통 인장. 밑면에 빛나는 인장 무늬, 옆에 넓은 판 방패 둘, 위에 금 손잡이.
 * - 낭독 사제: 키 큰 사제가 두 손으로 펼친 긴 두루마리를 앞에 들고 읽는다. 머리 위 이중 금 고리.
 * 모두 떠 있어 다리가 없다. ph(0~1)의 sin/cos 로만 오르내린다.
 */
import * as THREE from 'three';
import { CELESTIAL_KIT as K } from './exmachina';

const { put, sub, flatten, gear, swordPlate, glow, loopOf, TAU, V } = K;
/** 판결의 금빛 */
const verdictLight = () => glow(0xf2d27a, 2.4);
const L2 = (pts: Array<[number, number]>) => pts.map(([x, y]) => new THREE.Vector2(x, y));

/** 말린 두루마리: 가운데 원통 + 양끝 금 손잡이 (길이 축 = z) */
function scroll(p: THREE.Object3D, len: number, r: number, m: ReturnType<typeof K.mats>, x = 0, y = 0, z = 0, ry = 0): THREE.Group {
  const g = sub(p, x, y, z, 0, ry, 0);
  put(g, new THREE.CylinderGeometry(r, r, len, 10).rotateX(Math.PI / 2), m.cer2, 0, 0, 0);
  for (const s of [-1, 1]) {
    put(g, new THREE.CylinderGeometry(r * 0.45, r * 0.45, r * 1.2, 6).rotateX(Math.PI / 2), m.gold, 0, 0, s * (len / 2 + r * 0.5));
    put(g, new THREE.SphereGeometry(r * 0.6, 6, 4), m.gold, 0, 0, s * (len / 2 + r * 1.2));
  }
  put(g, new THREE.TorusGeometry(r * 1.02, r * 0.18, 3, 12), m.gold, 0, 0, 0);
  return g;
}

/* ═════════════ 봉인 서기 ═════════════ */

function scribe(ph: number): THREE.Group {
  const m = K.mats(), lb = verdictLight(), u = loopOf(ph), a = u * TAU;
  const atk = ph >= 3 && ph < 5 ? 1 : 0;
  const root = new THREE.Group();
  const B = sub(root, 0, 0.45 + Math.sin(a) * 0.06, 0, 0, 0, -0.04);
  // 아래가 빈 짧은 옷자락 + 금 테 둘
  put(B, new THREE.LatheGeometry(L2([[0.3, 0], [0.27, 0.14], [0.2, 0.5], [0.15, 0.74], [0.17, 0.9], [0.12, 1.0]]), 12), m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.3, 0.022, 3, 16).rotateX(Math.PI / 2), m.gold, 0, 0.01, 0);
  put(B, new THREE.TorusGeometry(0.155, 0.02, 3, 12).rotateX(Math.PI / 2), m.gold, 0, 0.74, 0);
  put(B, new THREE.SphereGeometry(0.14, 8, 6), lb, 0, 0.1, 0);
  // 앞자락 금 띠
  put(B, new THREE.BoxGeometry(0.03, 0.55, 0.1), m.gold, 0.19, 0.4, 0, 0, 0, 0.15);
  // 어깨 망토와 두건, 거울 가면, 이마의 금 표식
  put(B, new THREE.LatheGeometry(L2([[0.25, 0.82], [0.2, 0.94], [0.1, 1.04], [0.05, 1.07]]), 10), m.cer2, 0, 0, 0);
  put(B, new THREE.LatheGeometry(L2([[0.12, 0], [0.13, 0.11], [0.09, 0.24], [0.02, 0.32]]), 9), m.cer, -0.02, 1.05, 0, 0, 0, 0.3);
  put(B, new THREE.SphereGeometry(1, 10, 7).scale(0.09, 0.12, 0.09), m.mirror, 0.06, 1.15, 0);
  put(B, new THREE.BoxGeometry(0.02, 0.06, 0.02), lb, 0.145, 1.2, 0);
  // 왼쪽 옆구리(z-)에 끼운 말린 두루마리 둘
  scroll(B, 0.36, 0.045, m, 0.02, 0.7, -0.22, 0.35);
  scroll(B, 0.3, 0.04, m, -0.06, 0.62, -0.24, -0.2);
  // 오른손(z+): 금 인장 도장. 쏠 때 앞으로 내리찍는다
  const hand = V(0.26 + atk * 0.08, 0.86 - atk * 0.1 + Math.sin(a * 2) * 0.02, 0.18);
  const S = V(0.02, 0.94, 0.19), d = hand.clone().sub(S);
  const sl = put(B, new THREE.CylinderGeometry(0.08, 0.04, d.length(), 8, 1, true), m.cer2, 0, 0, 0);
  sl.position.copy(S).addScaledVector(d, 0.5); sl.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  const St = sub(B, hand.x + 0.04, hand.y, hand.z, 0, 0, -0.5 - atk * 0.6);
  put(St, new THREE.CylinderGeometry(0.02, 0.025, 0.16, 6), m.gold, 0, 0.06, 0);
  put(St, new THREE.SphereGeometry(0.035, 6, 4), m.gold, 0, 0.15, 0);
  put(St, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10), m.gold, 0, -0.04, 0);
  put(St, new THREE.CircleGeometry(0.055, 10).rotateX(Math.PI / 2), lb, 0, -0.066, 0);
  // 등 뒤 작은 칼날 깃
  for (const s of [-1, 1]) swordPlate(sub(B, -0.12, 0.88, s * 0.1, s * 0.55, 0, 0.45), 0.3, 0.06, m);
  return flatten(root);
}

/* ═════════════ 인장 수호자 ═════════════ */

function warden(ph: number): THREE.Group {
  const m = K.mats(), lb = verdictLight(), u = loopOf(ph), a = u * TAU;
  const atk = ph >= 3 && ph < 5 ? 1 : 0;
  const root = new THREE.Group();
  const W = sub(root, 0, 0.75 + Math.sin(a) * 0.05 + atk * 0.12, 0, 0, 0, Math.sin(a) * 0.02);
  // 큰 원통 인장 몸: 아래로 조금 퍼진 도자기 원통 + 금 띠
  put(W, new THREE.LatheGeometry(L2([[0.02, 1.0], [0.42, 0.98], [0.46, 0.9], [0.48, 0.1], [0.56, 0.02], [0.56, -0.1], [0.02, -0.12]]), 20), m.cer, 0, 0, 0);
  for (const [y, r] of [[0.9, 0.465], [0.5, 0.49], [0.04, 0.57]] as const) put(W, new THREE.TorusGeometry(r, 0.028, 4, 24).rotateX(Math.PI / 2), m.gold, 0, y, 0);
  // 밑면의 빛나는 인장 무늬 (원 + 십자 + 작은 원)
  put(W, new THREE.RingGeometry(0.3, 0.42, 24).rotateX(Math.PI / 2), lb, 0, -0.125, 0);
  put(W, new THREE.BoxGeometry(0.6, 0.01, 0.05), lb, 0, -0.125, 0);
  put(W, new THREE.BoxGeometry(0.05, 0.01, 0.6), lb, 0, -0.125, 0);
  // 앞면: 세로 빛 틈과 눈
  put(W, new THREE.BoxGeometry(0.04, 0.5, 0.08), lb, 0.48, 0.5, 0);
  put(W, new THREE.SphereGeometry(0.07, 10, 8), lb, 0.46, 0.8, 0);
  // 위의 금 손잡이 (도장 손잡이)
  put(W, new THREE.CylinderGeometry(0.12, 0.2, 0.22, 12), m.gold, 0, 1.1, 0);
  put(W, new THREE.SphereGeometry(0.15, 12, 8), m.gold, 0, 1.28, 0);
  put(W, new THREE.TorusGeometry(0.1, 0.02, 4, 12).rotateX(Math.PI / 2), lb, 0, 1.28, 0);
  // 양옆 넓은 판 방패: 칼날판 둘을 겹쳐 세운다
  for (const s of [-1, 1]) {
    const g = sub(W, 0.1, 0.25, s * 0.64, 0, s * 0.15, 0);
    put(g, new THREE.BoxGeometry(0.5, 0.8, 0.05), m.cer2, 0, 0.2, 0);
    put(g, new THREE.BoxGeometry(0.54, 0.05, 0.06), m.gold, 0, 0.6, 0);
    put(g, new THREE.BoxGeometry(0.54, 0.05, 0.06), m.gold, 0, -0.2, 0);
    put(g, new THREE.BoxGeometry(0.08, 0.3, 0.06), lb, 0, 0.2, s * 0.01);
    swordPlate(sub(g, 0.25, 0.2, 0, 0, 0, -Math.PI / 2), 0.35, 0.1, m);
  }
  // 아래 천천히 도는 톱니
  gear(sub(root, 0, 0.3, 0, -Math.PI / 2, 0, 0), 0.4, 0.02, 12, u * (TAU / 12), m.gold, m.gold);
  return flatten(root);
}

/* ═════════════ 낭독 사제 ═════════════ */

function reader(ph: number): THREE.Group {
  const m = K.mats(), lb = verdictLight(), u = loopOf(ph), a = u * TAU;
  const root = new THREE.Group();
  const B = sub(root, 0, 0.5 + Math.sin(a) * 0.05, 0, 0, 0, -0.03);
  // 긴 옷자락 (아래 빔) + 금 테
  put(B, new THREE.LatheGeometry(L2([[0.34, 0], [0.31, 0.15], [0.23, 0.6], [0.16, 0.9], [0.18, 1.06], [0.13, 1.18]]), 12), m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.34, 0.022, 3, 16).rotateX(Math.PI / 2), m.gold, 0, 0.01, 0);
  put(B, new THREE.TorusGeometry(0.165, 0.02, 3, 12).rotateX(Math.PI / 2), m.gold, 0, 0.9, 0);
  put(B, new THREE.SphereGeometry(0.16, 8, 6), lb, 0, 0.12, 0);
  // 앞으로 늘어진 영대 둘
  for (const s of [-1, 1]) put(B, new THREE.BoxGeometry(0.03, 0.75, 0.06), m.gold, 0.2, 0.5, s * 0.07, 0, 0, 0.16);
  // 높은 어깨 망토, 높은 관, 거울 가면
  put(B, new THREE.LatheGeometry(L2([[0.29, 0.96], [0.24, 1.1], [0.13, 1.22], [0.06, 1.25]]), 10), m.cer2, 0, 0, 0);
  put(B, new THREE.LatheGeometry(L2([[0.13, 0], [0.15, 0.14], [0.12, 0.34], [0.03, 0.5]]), 9), m.cer, -0.02, 1.24, 0, 0, 0, 0.12);
  put(B, new THREE.SphereGeometry(1, 10, 7).scale(0.1, 0.13, 0.1), m.mirror, 0.07, 1.35, 0);
  put(B, new THREE.BoxGeometry(0.02, 0.025, 0.11), lb, 0.165, 1.37, 0);
  // 머리 위 이중 금 고리 (천천히 돈다)
  const H = sub(B, -0.02, 1.86, 0, 0, u * TAU, 0);
  put(H, new THREE.TorusGeometry(0.2, 0.012, 3, 20).rotateX(Math.PI / 2), m.light, 0, 0, 0);
  put(H, new THREE.TorusGeometry(0.13, 0.01, 3, 16).rotateX(Math.PI / 2 + 0.4), lb, 0, 0.03, 0);
  // 두 손으로 앞에 펼친 긴 두루마리: 위·아래 축 + 그 사이 빛나는 종이
  const sy = 0.95 + Math.sin(a + 1) * 0.03;
  const R = sub(B, 0.32, sy, 0, 0, 0, -0.25);
  scroll(R, 0.42, 0.035, m, 0, 0.2, 0, 0);
  scroll(R, 0.42, 0.035, m, 0, -0.2, 0, 0);
  put(R, new THREE.BoxGeometry(0.01, 0.38, 0.4), m.cer, 0, 0, 0);
  for (let i = 0; i < 4; i++) put(R, new THREE.BoxGeometry(0.012, 0.018, 0.3 - (i % 2) * 0.08), lb, 0.008, 0.12 - i * 0.08, 0);
  // 소매와 손: 두루마리 위·아래 축 끝을 잡는다
  for (const s of [-1, 1]) {
    const S = V(0.02, 1.1, s * 0.22), Hd = V(0.3, sy + 0.05, s * 0.24), d = Hd.clone().sub(S);
    const o = put(B, new THREE.CylinderGeometry(0.09, 0.045, d.length(), 8, 1, true), m.cer2, 0, 0, 0);
    o.position.copy(S).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    put(B, new THREE.SphereGeometry(0.04, 6, 4), m.cer, Hd.x, Hd.y, Hd.z);
  }
  // 등 뒤 칼날 깃 넷 (부채꼴)
  for (const [s, k] of [[-1, 0], [1, 0], [-1, 1], [1, 1]] as const) swordPlate(sub(B, -0.15, 1.05, s * 0.1, s * (0.5 + k * 0.35), 0, 0.35 + k * 0.25), 0.45 - k * 0.1, 0.08, m);
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  cn_scribe: scribe,
  cn_warden: warden,
  cn_reader: reader,
};
