/**
 * 아우레아 부대 (천인: 성소의 천칭을 따라 내려온 종들). 앞이 +x, 위가 +y.
 * 엑스마키나 부대와 한 집안: 유약 바른 흰 도자기 · 가는 금 테두리. 빛은 금빛 대신 푸른 흰빛을 더 쓴다.
 * - 저울추 수호기: 떠 있는 거꾸로 선 큰 저울추. 금 띠 세 줄, 꼭대기 고리, 앞쪽에 푸른 흰빛 세로 틈, 옆에 짧은 칼날판 팔.
 * - 빛의 서기: 긴 도자기 옷자락 아래가 비어 떠 있는 서기. 높은 두건과 거울 가면, 머리 위 금 고리, 넓은 소매,
 *   앞에 떠 있는 펼친 빛 장부를 왼손으로 받치고 오른손 긴 깃펜으로 적는다.
 * - 날개 창기병: 칼날판 날개 네 장을 펼친 비행 창기병. 몸 앞으로 긴 금빛 창, 창끝은 푸른 흰빛.
 * 모두 떠 있어 다리가 없다. ph(0~1)의 sin/cos 로만 오르내리고, 서 있을 때는 보기 좋은 한 순간.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { CELESTIAL_KIT as K } from './exmachina';

const { put, sub, flatten, gear, swordPlate, glow, std, loopOf, TAU, V } = K;
/** 천칭의 푸른 흰빛 */
const pale = () => glow(0xdff1ff, 2.6);

/* ═════════════ 저울추 수호기 ═════════════ */

function weight(ph0: number): THREE.Group {
  const k = strikeOf(ph0), ph = k.ph;
  const m = K.mats(), lb = pale(), u = loopOf(ph), a = u * TAU;
  const root = new THREE.Group();
  const W = sub(root, k.n(0, -0.12, 0.3), 0.95 + Math.sin(a) * 0.05 + k.n(0, 0.35, 0.02), 0, 0, 0, Math.sin(a) * 0.03 + k.n(0, 0.4, -0.85));   // 들렸다가 제 무게로 앞을 내리누른다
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
  put(root, new THREE.RingGeometry(0.24, 0.34, 20).rotateX(-Math.PI / 2), glow(0x9cc4ee, 0.9), 0, 0.12, 0);   // 5.171 꽉 찬 흰 원판은 하얗게 타서 몸보다 먼저 눈에 띄었다 → 옅은 고리
  const G = sub(root, 0, 0.2, 0, -Math.PI / 2, 0, 0);
  gear(G, 0.42, 0.02, 12, u * (TAU / 12), m.gold, m.gold);
  return flatten(root);
}

/* ═════════════ 빛의 서기 ═════════════ */

function scribe(ph: number): THREE.Group {
  const m = K.mats(), lb = pale(), u = loopOf(ph), a = u * TAU;
  const root = new THREE.Group();
  const B = sub(root, 0, 0.5 + Math.sin(a) * 0.06, 0, 0, 0, -0.05);
  const L2 = (pts: Array<[number, number]>) => pts.map(([x, y]) => new THREE.Vector2(x, y));
  // 아래가 빈 긴 도자기 옷자락: 허리가 잘록하고 아랫단이 퍼진다 + 아랫단·허리 금 테
  put(B, new THREE.LatheGeometry(L2([[0.33, 0], [0.3, 0.12], [0.22, 0.5], [0.15, 0.78], [0.17, 0.95], [0.13, 1.06]]), 12), m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.33, 0.022, 3, 16).rotateX(Math.PI / 2), m.gold, 0, 0.01, 0);
  put(B, new THREE.TorusGeometry(0.155, 0.02, 3, 12).rotateX(Math.PI / 2), m.gold, 0, 0.78, 0);
  // 앞으로 늘어진 금테 두른 띠 (영대) 와 옷자락 안의 빛
  put(B, new THREE.BoxGeometry(0.03, 0.66, 0.12), m.cer2, 0.2, 0.42, 0, 0, 0, 0.17);
  put(B, new THREE.BoxGeometry(0.035, 0.62, 0.035), m.gold, 0.21, 0.43, 0, 0, 0, 0.17);
  put(B, new THREE.SphereGeometry(0.16, 8, 6), lb, 0, 0.12, 0);
  // 어깨 덮개: 짧게 퍼진 망토 (어깨가 넓어 보이게)
  put(B, new THREE.LatheGeometry(L2([[0.27, 0.86], [0.22, 0.98], [0.12, 1.1], [0.06, 1.13]]), 10), m.cer2, 0, 0, 0);
  // 높은 두건: 뒤로 뾰족, 앞에 거울 가면. 머리 위 금빛 고리
  put(B, new THREE.LatheGeometry(L2([[0.13, 0], [0.14, 0.12], [0.1, 0.28], [0.02, 0.4]]), 9), m.cer, -0.03, 1.12, 0, 0, 0, 0.35);
  put(B, new THREE.SphereGeometry(1, 10, 7).scale(0.1, 0.13, 0.1), m.mirror, 0.06, 1.23, 0);
  put(B, new THREE.BoxGeometry(0.02, 0.025, 0.11), lb, 0.155, 1.25, 0);
  put(B, new THREE.TorusGeometry(0.17, 0.012, 3, 18).rotateX(Math.PI / 2), m.light, -0.02, 1.62, 0);
  // 넓은 소매 둘: 어깨에서 손으로 벌어지는 깔때기
  const sleeve = (S: THREE.Vector3, H: THREE.Vector3) => {
    const d = H.clone().sub(S), o = put(B, new THREE.CylinderGeometry(0.09, 0.04, d.length(), 8, 1, true), m.cer2, 0, 0, 0);
    o.position.copy(S).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    put(B, new THREE.TorusGeometry(0.09, 0.012, 3, 10), m.gold, H.x, H.y, H.z).quaternion.copy(o.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
  };
  // 왼손(z-): 앞에 떠 있는 펼친 장부를 받친다. 장부는 살짝 오르내리며 빛나는 두 쪽이 V 자로 벌어진다
  const bk = sub(B, 0.27, 0.86 + Math.sin(a + 1) * 0.03, -0.08, 0, 0, -0.35);
  for (const s of [-1, 1]) {
    const pg = sub(bk, 0, 0, s * 0.01, s * 0.28, 0, 0);
    put(pg, new THREE.BoxGeometry(0.22, 0.018, 0.17), m.gold, 0, -0.012, s * 0.085);
    put(pg, new THREE.BoxGeometry(0.2, 0.012, 0.15), lb, 0, 0.004, s * 0.08);
  }
  put(bk, new THREE.CylinderGeometry(0.014, 0.014, 0.22, 5).rotateZ(Math.PI / 2), m.gold, 0, -0.01, 0);
  sleeve(V(0.02, 0.98, -0.2), V(0.26, 0.74, -0.2));
  put(B, new THREE.SphereGeometry(0.04, 6, 4), m.cer, 0.29, 0.74, -0.16);
  // 오른손(z+): 긴 깃펜을 쥐고 장부에 적는다 (한 주기에 두 번 긋는다)
  const wr = Math.sin(a * 2) * 0.05;
  const hand = V(0.28, 1.0 + wr, 0.16);
  sleeve(V(0.02, 0.98, 0.2), hand.clone().add(V(-0.03, -0.03, 0)));
  put(B, new THREE.SphereGeometry(0.04, 6, 4), m.cer, hand.x, hand.y, hand.z);
  const Q = sub(B, hand.x, hand.y, hand.z, 0.3, 0, -0.2 + wr * 2);
  put(Q, new THREE.ExtrudeGeometry(new THREE.Shape(L2([[0, -0.05], [0.03, 0.08], [0.02, 0.38], [0, 0.46], [-0.02, 0.3], [-0.03, 0.06]])), { depth: 0.008, bevelEnabled: false }), m.gold, 0, 0, 0);
  put(Q, new THREE.SphereGeometry(0.025, 6, 4), lb, 0, -0.07, 0);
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
