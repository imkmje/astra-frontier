/**
 * 아우레아 부대 (천인: 성소의 천칭을 따라 내려온 종들). 앞이 +x, 위가 +y.
 * 엑스마키나 부대와 한 집안: 유약 바른 흰 도자기 · 가는 금 테두리. 빛은 금빛 대신 푸른 흰빛을 더 쓴다.
 * - 저울추 수호기: 떠 있는 거꾸로 선 큰 저울추. 금 띠 세 줄, 꼭대기 고리, 앞쪽에 푸른 흰빛 세로 틈, 옆에 짧은 칼날판 팔.
 * - 빛의 서기: 긴 도자기 옷자락 아래가 비어 떠 있는 서기. 눈을 가린 거울 가면, 머리 위 가는 금 고리, 빛나는 깃펜.
 * - 날개 창기병: 칼날판 날개 네 장을 펼친 비행 창기병. 몸 앞으로 긴 금빛 창, 창끝은 푸른 흰빛.
 * 모두 떠 있어 다리가 없다. ph(0~1)의 sin/cos 로만 오르내리고, 서 있을 때는 보기 좋은 한 순간.
 */
import * as THREE from 'three';
import { CELESTIAL_KIT as K } from './exmachina';

const { put, sub, flatten, gear, swordPlate, glow, std, loopOf, TAU } = K;
/** 천칭의 푸른 흰빛 */
const pale = () => glow(0xdff1ff, 2.6);

/* ═════════════ 저울추 수호기 ═════════════ */

function weight(ph: number): THREE.Group {
  const m = K.mats(), lb = pale(), u = loopOf(ph), a = u * TAU;
  const root = new THREE.Group();
  const W = sub(root, 0, 0.95 + Math.sin(a) * 0.05, 0, 0, 0, Math.sin(a) * 0.03);
  // 거꾸로 선 저울추 몸: 위가 좁고 아래가 넓은 도자기 덩이 + 밑판
  const body = new THREE.LatheGeometry([
    new THREE.Vector2(0.02, 1.05), new THREE.Vector2(0.24, 1.0), new THREE.Vector2(0.34, 0.75), new THREE.Vector2(0.5, 0.35),
    new THREE.Vector2(0.62, 0.0), new THREE.Vector2(0.6, -0.18), new THREE.Vector2(0.02, -0.22),
  ], 18);
  put(W, body, m.cer, 0, 0, 0);
  // 금 띠 세 줄
  for (const [y, r] of [[0.8, 0.3], [0.38, 0.5], [-0.02, 0.63]] as const) put(W, new THREE.TorusGeometry(r, 0.025, 4, 22).rotateX(Math.PI / 2), m.gold, 0, y, 0);
  // 꼭대기 고리 (저울에 거는 고리)
  put(W, new THREE.TorusGeometry(0.15, 0.035, 6, 16), m.gold, 0, 1.18, 0);
  // 앞쪽 세로 빛 틈과 눈 하나
  put(W, new THREE.BoxGeometry(0.05, 0.62, 0.06), lb, 0.5, 0.25, 0, 0, 0, -0.32);
  put(W, new THREE.SphereGeometry(0.07, 10, 8), lb, 0.3, 0.78, 0);
  // 옆구리 짧은 칼날판 팔 (막아서는 방패 대신)
  for (const s of [-1, 1]) {
    const g = sub(W, 0.05, 0.4, s * 0.58, s * 0.5, 0, -0.15);
    swordPlate(g, 0.55, 0.16, m);
  }
  // 밑의 떠 있는 빛 원판 + 천천히 도는 톱니
  put(root, new THREE.CircleGeometry(0.34, 14).rotateX(-Math.PI / 2), lb, 0, 0.12, 0);
  const G = sub(root, 0, 0.2, 0, -Math.PI / 2, 0, 0);
  gear(G, 0.42, 0.02, 12, u * (TAU / 12), m.gold, m.gold);
  return flatten(root);
}

/* ═════════════ 빛의 서기 ═════════════ */

function scribe(ph: number): THREE.Group {
  const m = K.mats(), lb = pale(), u = loopOf(ph), a = u * TAU;
  const atk = ph >= 3 && ph < 5;
  const root = new THREE.Group();
  const B = sub(root, 0, 0.55 + Math.sin(a) * 0.06, 0);
  // 아래가 빈 긴 도자기 옷자락 (종 모양) + 옷깃 금 테
  const robe = new THREE.LatheGeometry([
    new THREE.Vector2(0.36, 0), new THREE.Vector2(0.3, 0.3), new THREE.Vector2(0.22, 0.75), new THREE.Vector2(0.17, 1.05), new THREE.Vector2(0.12, 1.12),
  ], 14);
  put(B, robe, m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.36, 0.02, 4, 18).rotateX(Math.PI / 2), m.gold, 0, 0.01, 0);
  put(B, new THREE.TorusGeometry(0.15, 0.018, 4, 14).rotateX(Math.PI / 2), m.gold, 0, 1.08, 0);
  // 옷자락 안의 푸른 흰빛
  put(B, new THREE.SphereGeometry(0.16, 10, 8), lb, 0, 0.12, 0);
  // 머리: 매끈한 도자기 + 눈을 가린 거울 띠, 머리 위 가는 금 고리
  put(B, new THREE.SphereGeometry(1, 14, 10).scale(0.13, 0.16, 0.13), m.cer, 0.01, 1.3, 0);
  put(B, new THREE.CylinderGeometry(0.135, 0.135, 0.05, 14, 1, true, -Math.PI * 0.45, Math.PI * 0.9), m.mirror, 0.01, 1.32, 0);
  put(B, new THREE.TorusGeometry(0.17, 0.01, 4, 20).rotateX(Math.PI / 2), m.light, 0, 1.55, 0);
  // 두 팔: 한 손은 펼친 장부(빛나는 판), 다른 손은 깃펜. 쏠 때 깃펜을 앞으로 긋는다
  const reach = atk ? 0.12 : 0;
  const L = sub(B, 0.18, 0.85, 0.2, 0.3, 0, -0.5);
  put(L, new THREE.CylinderGeometry(0.035, 0.03, 0.3, 8), m.cer2, 0, -0.12, 0);
  put(L, new THREE.BoxGeometry(0.2, 0.02, 0.16), m.gold, 0.05, -0.28, 0, 0, 0, 0.9);
  put(L, new THREE.BoxGeometry(0.17, 0.025, 0.13), lb, 0.05, -0.27, 0, 0, 0, 0.9);
  const R = sub(B, 0.18 + reach, 0.9, -0.2, -0.3, 0, -0.9 - reach * 2);
  put(R, new THREE.CylinderGeometry(0.035, 0.03, 0.3, 8), m.cer2, 0, -0.12, 0);
  put(R, new THREE.ConeGeometry(0.025, 0.36, 6), m.gold, 0, -0.38, 0, Math.PI, 0, 0);
  put(R, new THREE.SphereGeometry(0.035, 8, 6), lb, 0, -0.56, 0);
  // 등 뒤의 작은 칼날 깃 둘
  for (const s of [-1, 1]) {
    const g = sub(B, -0.14, 0.95, s * 0.12, s * 0.6, 0, 0.4);
    swordPlate(g, 0.38, 0.07, m);
  }
  return flatten(root);
}

/* ═════════════ 날개 창기병 ═════════════ */

function lancer(ph: number): THREE.Group {
  const m = K.mats(), lb = pale(), u = loopOf(ph), a = u * TAU;
  const atk = ph >= 3 && ph < 5 ? 0.25 : 0;
  const root = new THREE.Group();
  const F = sub(root, 0, 1.7 + Math.sin(a) * 0.08, 0, 0, 0, -0.12 - atk * 0.4);
  // 몸통: 앞으로 길게 누운 도자기 몸 + 금 띠, 가면 머리
  put(F, new THREE.SphereGeometry(1, 14, 10).scale(0.42, 0.2, 0.22), m.cer, 0, 0, 0);
  put(F, new THREE.TorusGeometry(0.21, 0.02, 4, 16).rotateY(Math.PI / 2).scale(1, 0.95, 1.05), m.gold, 0.12, 0, 0);
  put(F, new THREE.SphereGeometry(1, 12, 8).scale(0.13, 0.14, 0.12), m.mirror, 0.42, 0.12, 0);
  put(F, new THREE.BoxGeometry(0.02, 0.14, 0.03), lb, 0.54, 0.12, 0);
  // 꼬리: 뒤로 뻗은 칼날판 셋
  for (const s of [-1, 0, 1]) {
    const g = sub(F, -0.38, 0, s * 0.06, s * 0.35, 0, Math.PI / 2 + 0.15);
    swordPlate(g, 0.4, 0.08, m);
  }
  // 날개: 양쪽에 칼날판 두 장씩 펼친다 (날갯짓)
  const flap = Math.sin(a * 2) * 0.18;
  for (const s of [-1, 1]) {
    for (const [i, len] of [[0, 1.0], [1, 0.75]] as const) {
      const g = sub(F, -0.05 - i * 0.12, 0.06, s * 0.18, s * (1.25 + flap - i * 0.35), 0, -0.25 - i * 0.25);
      swordPlate(g, len, 0.16, m);
    }
  }
  // 긴 창: 금빛 자루 + 푸른 흰빛 창끝 (찌를 때 앞으로)
  const P = sub(F, 0.2 + atk, -0.12, 0.12, 0, 0, -Math.PI / 2);
  put(P, new THREE.CylinderGeometry(0.025, 0.025, 1.5, 8), m.gold, 0, 0.45, 0);
  put(P, new THREE.ConeGeometry(0.06, 0.32, 6), lb, 0, 1.35, 0);
  put(P, new THREE.TorusGeometry(0.06, 0.015, 4, 10).rotateX(Math.PI / 2), m.gold, 0, 1.18, 0);
  // 아래로 비추는 빛
  put(F, new THREE.ConeGeometry(0.07, 0.16, 8), m.soft, -0.1, -0.24, 0, Math.PI, 0, 0);
  void std;
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  au_weight: weight,
  au_scribe: scribe,
  au_lancer: lancer,
};
