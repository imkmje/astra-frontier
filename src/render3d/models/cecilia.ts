/**
 * 세실리아 부대 (천인: 성소 법정의 문지기들). 앞이 +x, 위가 +y.
 * 엑스마키나·아우레아·카논 부대와 한 집안: 유약 바른 흰 도자기 · 금 테두리 · 떠 있는 몸. 세실리아 부대의 빛은 푸른 흰빛,
 * 그리고 어디에나 은빛 거울 면이 있다 (투구 면 · 방패 · 날개 · 렌즈).
 * 위에서 내려다봐도 셋이 갈리도록 실루엣을 크게 다르게 잡았다.
 *  - cc_shield 거울 방패병: 낮고 넓다. 몸을 다 가리는 커다란 둥근 볼록 거울 방패를 앞에 비스듬히 젖혀 들어(위에서도 둥근 판이 보인다),
 *    넓은 어깨받이, 짧은 칼. 키는 셋 가운데 가장 낮다.
 *  - cc_archer 반사 궁수: 길고 가늘다. 높은 투구 볏, 몸보다 큰 흰 활을 옆으로 비스듬히 기울여 든다(위에서 긴 활 등이 가로로 보인다),
 *    등에 작은 마름모 거울 날개 둘.
 *  - cc_statue 빛 기둥 성상: 보병의 1.7배 넘는 떠 있는 성상. 아래로 가늘어지는 기둥 몸, 넓은 어깨, 가슴에 큰 거울 렌즈,
 *    머리 위에 누운 큰 빛 고리(위에서 가장 먼저 보인다), 등 뒤 부채꼴 칼날 깃.
 *  - cc_mirror 거울판: 금테 두른 키 큰 은빛 거울판(뾰족한 아치 꼭대기)이 받침 위에 선다. 바닥에 금빛 원 테.
 *    금 간 무늬와 반사 빛줄기는 연출(ultfx/ceciliaUlt.ts)이 그 위에 그린다.
 * 걸음·흔들림은 ph(0~1)의 sin/cos 만 써서 끊김 없이 돈다. 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { CELESTIAL_KIT as K } from './exmachina';

const { put, sub, flatten, swordPlate, glow, std, loopOf, TAU, V } = K;
const L2 = (pts: Array<[number, number]>) => pts.map(([x, y]) => new THREE.Vector2(x, y));

/** 세실리아 집안 재질: 도자기·금은 천인 공통, 거울 면은 밝은 은빛(살짝 푸른 빛을 머금는다), 빛은 푸른 흰빛 */
function mats() {
  const m = K.mats();
  return {
    ...m,
    // 흰 도자기를 조금 더 희게: 전장 조명과 바닥 쪽 그늘에서도 회색으로 가라앉지 않도록 아주 약한 자체 빛을 준다
    cer: std({ color: 0xfbf8f2, roughness: 0.24, metalness: 0.02, emissive: 0xfff4e6, emissiveIntensity: 0.2 }),
    silver: std({ color: 0xf6faff, roughness: 0.14, metalness: 0.12, emissive: 0xa8ccee, emissiveIntensity: 0.55 }),
    silver2: std({ color: 0xdce8f6, roughness: 0.16, metalness: 0.2, emissive: 0x7fa6cc, emissiveIntensity: 0.4 }),
    blue: glow(0xcfe6ff, 2.6),
    blueSoft: glow(0x9fcaff, 1.6),
    /** 머리 위 빛 고리: 여럿이 겹쳐도 하얗게 번지지 않도록 낮게 */
    halo: glow(0xbfdcff, 0.9),
  };
}
type Mats = ReturnType<typeof mats>;

/** 두 점을 잇는 소매(속 빈 원뿔대) */
function sleeve(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material): void {
  const d = b.clone().sub(a);
  const o = put(p, new THREE.CylinderGeometry(r2, r1, d.length(), 9, 1, true), m, 0, 0, 0);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
}

/** 얼굴 없는 거울 투구: 도자기 투구 + 앞을 덮는 은빛 거울 면 + 가는 금 테 + 눈높이 푸른 빛 줄 */
function mirrorHelm(p: THREE.Object3D, m: Mats, x: number, y: number, r: number, tall = 1): void {
  put(p, new THREE.SphereGeometry(1, 14, 10).scale(r, r * 1.12 * tall, r * 0.94), m.cer, x, y, 0);
  put(p, new THREE.SphereGeometry(1, 12, 9, -1.0, 2.0, 0.15, Math.PI * 0.72).scale(r * 1.02, r * 1.14 * tall, r * 0.96), m.silver, x + 0.004, y - r * 0.05, 0);
  put(p, new THREE.TorusGeometry(r * 0.98, r * 0.07, 3, 18, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI / 2), m.gold, x + r * 0.05, y + r * 0.1, 0);
  put(p, new THREE.BoxGeometry(r * 0.12, r * 0.1, r * 1.1), m.blue, x + r * 0.95, y + r * 0.05, 0);
}

/* ═════════════ 거울 방패병 ═════════════ */

function shield(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), u = loopOf(ph), a = u * TAU;
  const walk = ph >= 0 && ph < 1;
  const root = new THREE.Group();
  // 사람 체형 기사. 땅 위에 살짝 떠서(천인 집안) 짧은 갑주 치마 아래로 푸른 빛이 샌다
  const B = sub(root, k.on * 0.14 * k.lunge, 0.16 + Math.sin(a) * 0.03, 0, 0, k.n(0, -0.5, 0.5), k.n(-0.04, 0.06, -0.24));
  // 갑주 치마: 허리에서 아래로 조금 퍼지는 판 (종처럼 넓지 않게) + 아래 금 테 + 앞 금 띠
  put(B, new THREE.LatheGeometry(L2([[0.25, 0], [0.24, 0.08], [0.2, 0.34], [0.17, 0.48], [0.18, 0.54]]), 14), m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.25, 0.018, 4, 18).rotateX(Math.PI / 2), m.gold, 0, 0.01, 0);
  put(B, new THREE.BoxGeometry(0.03, 0.4, 0.05), m.gold, 0.21, 0.24, 0, 0, 0, 0.16);
  put(B, new THREE.SphereGeometry(0.12, 10, 8), m.blueSoft, 0, 0.04, 0);
  // 허리띠 (금)
  put(B, new THREE.TorusGeometry(0.18, 0.025, 4, 18).rotateX(Math.PI / 2), m.gold, 0, 0.53, 0);
  // 가슴판: 흰 도자기, 가운데 세로 금 선과 푸른 빛 점
  put(B, new THREE.SphereGeometry(1, 14, 10).scale(0.19, 0.24, 0.25), m.cer, 0, 0.72, 0);
  put(B, new THREE.BoxGeometry(0.02, 0.3, 0.03), m.gold, 0.185, 0.72, 0, 0, 0, 0.12);
  put(B, new THREE.SphereGeometry(0.03, 8, 6), m.blue, 0.19, 0.8, 0);
  // 어깨판 둘: 도자기 반구 + 얇은 금 테 (위에서 보면 머리 양옆의 흰 둥근 판)
  for (const s of [-1, 1]) {
    const P = sub(B, -0.01, 0.88, s * 0.25, s * 0.42, 0, 0);
    put(P, new THREE.SphereGeometry(1, 12, 8, 0, TAU, 0, Math.PI / 2).scale(0.15, 0.1, 0.14), m.cer, 0, 0, 0);
    put(P, new THREE.TorusGeometry(0.145, 0.012, 3, 18).rotateX(Math.PI / 2).scale(1.03, 1, 0.97), m.gold, 0, 0.004, 0);
  }
  // 목깃 · 얼굴 없는 거울 투구 · 투구 위 얇은 금 볏 · 뒤통수 작은 빛 고리
  put(B, new THREE.CylinderGeometry(0.08, 0.11, 0.07, 12), m.cer, 0, 0.94, 0);
  mirrorHelm(B, m, 0.0, 1.06, 0.105);
  put(B, new THREE.BoxGeometry(0.22, 0.03, 0.025), m.gold, -0.03, 1.18, 0, 0, 0, -0.2);
  put(sub(B, -0.12, 1.09, 0, 0, 0, Math.PI / 2 - 0.2), new THREE.TorusGeometry(0.13, 0.009, 3, 20), m.blue, 0, 0, 0);
  // 둥근 거울 방패: 왼팔(z-)로 몸 앞쪽 옆에 거의 곧게 세워 든다 (위를 덮지 않는다). 앞을 보며 바깥으로 조금 돌렸다
  {
    const sway = walk ? Math.sin(a) * 0.04 : 0;
    const Sh = sub(B, 0.2, 0.55, -0.33, 0, 0.45, -0.1 - sway);   // +x 축이 방패 앞
    const R = 0.36;
    put(Sh, new THREE.CylinderGeometry(R, R, 0.05, 28).rotateZ(Math.PI / 2), m.cer, -0.025, 0, 0);
    put(Sh, new THREE.SphereGeometry(R * 1.6, 28, 6, 0, TAU, 0, 0.39).rotateZ(-Math.PI / 2), m.silver, -R * 1.6 + 0.065, 0, 0);
    put(Sh, new THREE.TorusGeometry(R, 0.03, 5, 28).rotateY(Math.PI / 2), m.gold, 0.0, 0, 0);
    put(Sh, new THREE.TorusGeometry(R * 0.6, 0.012, 3, 24).rotateY(Math.PI / 2), m.gold, 0.05, 0, 0);
    put(Sh, new THREE.SphereGeometry(0.045, 10, 8), m.gold, 0.075, 0, 0);
    put(Sh, new THREE.SphereGeometry(0.022, 8, 6), m.blue, 0.115, 0, 0);
    put(Sh, new THREE.BoxGeometry(0.01, 0.32, 0.035), m.blue, 0.06, 0.05, 0.08, 0.6, 0, 0);
    for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU; put(Sh, new THREE.SphereGeometry(0.018, 6, 4), m.gold, 0.015, Math.cos(t) * R, Math.sin(t) * R); }
  }
  // 방패를 쥔 왼팔
  sleeve(B, V(0.0, 0.84, -0.27), V(0.14, 0.6, -0.3), 0.065, 0.05, m.cer);
  put(B, new THREE.TorusGeometry(0.055, 0.012, 3, 12).rotateZ(Math.PI / 2), m.gold, 0.1, 0.66, -0.29);
  // 오른팔(z+): 짧은 칼. 걸을 때 앞뒤로 흔든다
  const sw = walk ? Math.sin(a) * 0.1 : 0;
  const hand = k.v(V(0.22 + sw, 0.56, 0.3), V(-0.1, 0.98, 0.42), V(0.44, 0.5, 0.06), V(0.4, 0.92, 0.32));   // 어깨 뒤로 들었다 비스듬히 벤다
  sleeve(B, V(0.0, 0.84, 0.27), hand, 0.065, 0.05, m.cer);
  put(B, new THREE.SphereGeometry(0.05, 8, 6), m.gold, hand.x, hand.y, hand.z);
  const Sw = sub(B, hand.x, hand.y, hand.z, k.n(0, 0.3, -0.5), 0, k.n(-1.0 - sw, 0.7, -1.95));
  swordPlate(Sw, 0.42, 0.07, m);
  return flatten(root);
}

/* ═════════════ 반사 궁수 ═════════════ */

function archer(ph: number): THREE.Group {
  const m = mats(), u = loopOf(ph), a = u * TAU;
  const walk = ph >= 0 && ph < 1;
  const root = new THREE.Group();
  const B = sub(sub(root, 0, 0, 0, 0, 0, 0, 0.9), 0, 0.5 + Math.sin(a) * 0.06, 0, 0, 0, -0.03);
  // 길고 가는 옷자락 (아래 빔) + 금 테 + 아래 빛
  put(B, new THREE.LatheGeometry(L2([[0.22, 0], [0.2, 0.18], [0.14, 0.62], [0.11, 0.98], [0.13, 1.1], [0.09, 1.2]]), 12), m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.22, 0.018, 3, 16).rotateX(Math.PI / 2), m.gold, 0, 0.01, 0);
  put(B, new THREE.TorusGeometry(0.125, 0.016, 3, 12).rotateX(Math.PI / 2), m.gold, 0, 0.98, 0);
  put(B, new THREE.SphereGeometry(0.11, 8, 6), m.blueSoft, 0, 0.08, 0);
  // 늘어진 앞 영대 (한 줄)
  put(B, new THREE.BoxGeometry(0.025, 0.7, 0.05), m.gold, 0.13, 0.55, 0, 0, 0, 0.1);
  // 가는 가슴판 · 좁은 어깨 망토
  put(B, new THREE.SphereGeometry(1, 12, 8).scale(0.15, 0.2, 0.18), m.cer, 0.01, 1.2, 0);
  put(B, new THREE.LatheGeometry(L2([[0.2, 1.12], [0.17, 1.24], [0.08, 1.33], [0.04, 1.35]]), 10), m.cer, 0, 0, 0);
  // 높은 거울 투구 + 뒤로 솟은 긴 칼날 볏 (위에서 보면 머리 뒤로 길게 뻗는다)
  mirrorHelm(B, m, 0.0, 1.47, 0.11, 1.25);
  { const C = sub(B, -0.04, 1.58, 0, 0, 0, 0.9); swordPlate(C, 0.5, 0.07, m); }
  // 등의 작은 마름모 거울 날개 둘: 위·옆으로 펴진다 (위에서 보면 등 뒤 마름모 둘)
  for (const s of [-1, 1]) {
    const flap = walk ? Math.sin(a + (s > 0 ? 0 : Math.PI)) * 0.06 : 0;
    const W = sub(B, -0.12, 1.2, s * 0.08);
    W.quaternion.setFromAxisAngle(V(0, 1, 0), s * 0.35).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), s * (1.0 + flap)));
    const sh = new THREE.Shape(L2([[0, 0], [0.12, 0.22], [0, 0.5], [-0.1, 0.22]]));
    put(W, new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }).translate(0, 0, -0.01), m.silver, 0, 0, 0);
    put(W, new THREE.BoxGeometry(0.02, 0.42, 0.03), m.gold, 0.01, 0.24, 0, 0, 0, -0.06);
    put(W, new THREE.SphereGeometry(0.025, 6, 4), m.blue, 0, 0.5, 0);
  }
  // 몸보다 큰 흰 활: 왼손(z-)으로 앞에 들되, 옆으로 비스듬히 눕혀 위에서도 긴 활 등이 보이게
  const draw = walk ? 0.02 + Math.sin(a * 2) * 0.01 : 0.06;
  const G = sub(B, 0.34, 1.0, -0.06, 0.95, 0, 0);   // x 축으로 기울인다 (활 등이 옆으로 눕는다)
  {
    const R = 1.05, arc = 1.5;
    // 활 등: 반지름 R 의 호 (가운데가 +x), 끝으로 갈수록 가늘게 보이도록 두 겹
    const bow = new THREE.TorusGeometry(R, 0.035, 5, 28, arc).rotateZ(-arc / 2).translate(-R + 0.06, 0, 0);
    put(G, bow, m.cer, 0, 0, 0);
    put(G, new THREE.TorusGeometry(R + 0.03, 0.014, 3, 28, arc * 0.92).rotateZ(-arc * 0.46).translate(-R + 0.06, 0, 0), m.gold, 0, 0, 0);
    // 손잡이 · 끝 장식(금 + 푸른 빛)
    put(G, new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8), m.gold, 0.06, 0, 0);
    const tip = (k: number) => V(-R + 0.06 + Math.cos(k * arc / 2) * R, Math.sin(k * arc / 2) * R, 0);
    for (const k of [-1, 1]) {
      const p = tip(k);
      put(G, new THREE.OctahedronGeometry(0.05, 0).scale(1, 1.8, 1), m.gold, p.x, p.y, p.z);
      put(G, new THREE.SphereGeometry(0.025, 6, 4), m.blue, p.x, p.y + k * 0.07, p.z);
    }
    // 시위(푸른 빛 실): 두 끝에서 당긴 점까지
    const t1 = tip(1), t2 = tip(-1), n = V(t1.x - 0.28 - draw, 0, 0);
    for (const t of [t1, t2]) {
      const d = n.clone().sub(t);
      const o = put(G, new THREE.CylinderGeometry(0.006, 0.006, d.length(), 4), m.blueSoft, 0, 0, 0);
      o.position.copy(t).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
    }
    // 걸친 빛 화살
    put(G, new THREE.CylinderGeometry(0.01, 0.01, 0.75, 4).rotateZ(Math.PI / 2), m.cer2, n.x + 0.37, 0, 0);
    put(G, new THREE.ConeGeometry(0.03, 0.1, 6).rotateZ(-Math.PI / 2), m.blue, n.x + 0.78, 0, 0);
  }
  // 왼팔(활을 쥔 손) · 오른팔(시위를 당긴 손)
  sleeve(B, V(0.02, 1.25, -0.16), V(0.34, 1.0, -0.1), 0.06, 0.045, m.cer);
  sleeve(B, V(0.02, 1.25, 0.16), V(0.08, 1.12, 0.12), 0.06, 0.045, m.cer);
  put(B, new THREE.SphereGeometry(0.045, 8, 6), m.gold, 0.34, 1.0, -0.08);
  return flatten(root);
}

/* ═════════════ 빛 기둥 성상 ═════════════ */

function statue(ph: number): THREE.Group {
  const m = mats(), u = loopOf(ph), a = u * TAU;
  const root = new THREE.Group();
  // 키를 조금 눌러 둔다: 화면 키가 보병(방패병·궁수)의 1.7배 남짓이 되도록 (몸집은 위에서 본 폭으로 정해진다)
  const R0 = sub(root); R0.scale.set(1, 0.88, 1);
  const B = sub(R0, 0, 0.32 + Math.sin(a) * 0.07, 0, 0, 0, -0.02);
  // 아래로 가늘어지는 기둥 몸 (끝이 뾰족하게 떠 있다) + 금 테 넷
  put(B, new THREE.LatheGeometry(L2([[0.02, 0], [0.16, 0.18], [0.3, 0.6], [0.4, 1.1], [0.46, 1.5], [0.5, 1.78], [0.42, 1.92]]), 16), m.cer, 0, 0, 0);
  for (const [y, r] of [[0.6, 0.305], [1.1, 0.405], [1.5, 0.465], [1.78, 0.505]] as const) put(B, new THREE.TorusGeometry(r, 0.026, 4, 22).rotateX(Math.PI / 2), m.gold, 0, y, 0);
  // 기둥 둘레의 세로 빛 줄 (앞·옆·뒤)
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * TAU;
    put(B, new THREE.BoxGeometry(0.03, 0.7, 0.03), m.blue, Math.cos(t) * 0.38, 1.18, Math.sin(t) * 0.38, Math.sin(t) * 0.12, 0, -Math.cos(t) * 0.12);
  }
  // 기둥 아래를 천천히 도는 금 고리 조각 셋 (120도 대칭)
  for (let i = 0; i < 3; i++) {
    const t = u * (TAU / 3) + (i / 3) * TAU;
    put(B, new THREE.TorusGeometry(0.42, 0.03, 4, 10, 1.2).rotateX(Math.PI / 2).rotateY(t), m.gold, 0, 0.42, 0);
  }
  put(B, new THREE.ConeGeometry(0.1, 0.3, 8).rotateX(Math.PI), m.blue, 0, -0.12, 0);
  // 넓은 가슴 · 아주 넓은 어깨받이
  put(B, new THREE.SphereGeometry(1, 16, 12).scale(0.46, 0.5, 0.62), m.cer, 0, 2.12, 0);
  for (const s of [-1, 1]) {
    const P = sub(B, -0.04, 2.42, s * 0.66, s * 0.42, 0, 0);
    put(P, new THREE.SphereGeometry(1, 14, 9, 0, TAU, 0, Math.PI / 2).scale(0.36, 0.2, 0.32), m.cer, 0, 0, 0);
    put(P, new THREE.TorusGeometry(0.34, 0.028, 4, 20).rotateX(Math.PI / 2).scale(1.05, 1, 0.94), m.gold, 0, 0.005, 0);
    put(P, new THREE.SphereGeometry(0.06, 8, 6), m.blue, 0, 0.19, 0);
  }
  // 가슴의 큰 거울 렌즈: 금 테 두 겹 + 은빛 볼록 렌즈 + 가운데 푸른 흰빛 (쏘는 곳)
  {
    const Ln = sub(B, 0.44, 2.14, 0, 0, 0, 0.05);
    put(Ln, new THREE.CylinderGeometry(0.34, 0.36, 0.08, 28).rotateZ(Math.PI / 2), m.gold, 0, 0, 0);
    put(Ln, new THREE.SphereGeometry(0.62, 28, 6, 0, TAU, 0, 0.5).rotateZ(-Math.PI / 2), m.silver, -0.5, 0, 0);
    put(Ln, new THREE.TorusGeometry(0.3, 0.02, 3, 26).rotateY(Math.PI / 2), m.gold, 0.1, 0, 0);
    put(Ln, new THREE.SphereGeometry(0.11, 12, 10), m.blue, 0.1, 0, 0);
    put(Ln, new THREE.CircleGeometry(0.2, 20).rotateY(Math.PI / 2), m.blueSoft, 0.125, 0, 0);
    for (let i = 0; i < 4; i++) put(Ln, new THREE.BoxGeometry(0.02, 0.18, 0.04), m.blue, 0.13, 0, 0, (i / 4) * Math.PI, 0, 0);
  }
  // 목깃 · 얼굴 없는 거울 머리 · 높은 관
  put(B, new THREE.CylinderGeometry(0.2, 0.28, 0.14, 14), m.cer, 0, 2.6, 0);
  mirrorHelm(B, m, 0.0, 2.84, 0.2, 1.15);
  // 가는 금 관: 고리 하나에 짧은 뿔 다섯 (뒤로 살짝 젖힌다)
  { const Cr = sub(B, -0.03, 3.06, 0, 0, 0, 0.18);
    put(Cr, new THREE.TorusGeometry(0.17, 0.022, 4, 20).rotateX(Math.PI / 2), m.gold, 0, 0, 0);
    for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU; put(Cr, new THREE.ConeGeometry(0.03, 0.16 + (i === 0 ? 0.08 : 0), 5), m.gold, Math.cos(t) * 0.17, 0.08 + (i === 0 ? 0.04 : 0), Math.sin(t) * 0.17); } }
  // 머리 위의 누운 큰 빛 고리 + 금 톱니 고리 (위에서 보면 가장 먼저 보인다)
  {
    const H = sub(B, -0.04, 3.48, 0, Math.PI / 2, 0, 0);
    put(H, new THREE.TorusGeometry(0.62, 0.035, 6, 40), m.halo, 0, 0, 0);
    put(H, new THREE.TorusGeometry(0.72, 0.012, 3, 40), m.halo, 0, 0, 0);
    K.gear(H, 0.52, 0.018, 16, u * (TAU / 16) * 2, m.gold, m.gold);
  }
  // 두 팔: 옆으로 벌려 손바닥을 아래로 (긴 소매 + 금 팔찌 + 빛 손)
  for (const s of [-1, 1]) {
    const sh = V(0.0, 2.36, s * 0.66), hand = V(0.32, 1.66 + Math.sin(a + s) * 0.04, s * 1.02);
    sleeve(B, sh, hand, 0.16, 0.1, m.cer);
    put(B, new THREE.TorusGeometry(0.1, 0.025, 4, 14).rotateX(Math.PI / 2), m.gold, hand.x * 0.85, hand.y + 0.1, hand.z * 0.96);
    put(B, new THREE.SphereGeometry(0.09, 10, 8), m.blue, hand.x, hand.y - 0.04, hand.z);
  }
  // 등 뒤 거울 깃 여섯: 어깨 뒤에서 위·옆으로 부채처럼 펼친다 (위에서 보면 몸보다 훨씬 넓은 날개 — 보병과 한눈에 갈린다).
  // 깃 하나 = 은빛 거울 마름모 판 + 가운데 금 깃대 + 끝의 푸른 빛
  const feather = (g: THREE.Object3D, L: number, w: number) => {
    const sh = new THREE.Shape(L2([[0, 0], [w * 0.5, L * 0.3], [w * 0.2, L], [-w * 0.2, L * 0.92], [-w * 0.45, L * 0.3]]));
    put(g, new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 1 }).translate(0, 0, -0.015), m.silver2, 0, 0, 0);
    put(g, new THREE.BoxGeometry(0.035, L * 0.94, 0.05), m.gold, 0, L * 0.47, 0);
    put(g, new THREE.OctahedronGeometry(0.05, 0).scale(1, 1.6, 1), m.blueSoft, w * 0.2, L, 0);
  };
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const g = sub(B, -0.38, 2.36 - i * 0.12, s * 0.32);
    const flap = Math.sin(a + i * 0.6) * 0.04;
    g.quaternion.setFromAxisAngle(V(0, 1, 0), -s * 0.22).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), s * (0.5 + i * 0.45 + flap)));
    feather(g, [1.5, 1.38, 1.3][i], 0.34);
  }
  return flatten(root);
}

/* ═════════════ 거울판 ═════════════ */

function plate(ph: number): THREE.Group {
  const m = mats(), u = loopOf(ph), a = u * TAU;
  const root = new THREE.Group();
  // 바닥의 금빛 원 테 (위에서 본 자리 표시) + 짧은 빛 눈금 여덟
  put(root, new THREE.TorusGeometry(1.25, 0.03, 3, 48).rotateX(Math.PI / 2), m.gold, 0, 0.02, 0);
  for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU; put(root, new THREE.BoxGeometry(0.16, 0.01, 0.03), m.blueSoft, Math.cos(t) * 1.16, 0.02, Math.sin(t) * 1.16, 0, -t, 0); }
  // 받침: 낮고 둥근 도자기 단 두 층 + 금 테. 가운데는 비운 고리 모양이다.
  // 사령관 문장은 모형 가운데를 위에서 내려다보며 처음 닿는 윗면에 붙는다 → 가운데를 비우고 땅 밑에 작은 받침을 두어
  // 거울판에서는 문장이 땅속에 묻혀 보이지 않게 한다 (거울판 면을 가리거나 번쩍이지 않도록)
  put(root, new THREE.LatheGeometry(L2([[0.16, 0], [0.7, 0], [0.7, 0.07], [0.56, 0.09], [0.56, 0.16], [0.16, 0.16], [0.16, 0]]), 24), m.cer, 0, 0, 0);
  put(root, new THREE.TorusGeometry(0.7, 0.022, 3, 28).rotateX(Math.PI / 2), m.gold, 0, 0.08, 0);
  put(root, new THREE.TorusGeometry(0.16, 0.02, 3, 16).rotateX(Math.PI / 2), m.gold, 0, 0.16, 0);
  put(root, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 6), m.cer, 0, -0.3, 0);
  // 거울판: 뾰족한 아치 꼭대기의 키 큰 판. 뒤로 조금 젖혀 섰다. 숨쉬듯 아주 조금 흔들린다
  const P = sub(root, -0.3, 0.16, 0, 0, 0, 0.06 + Math.sin(a) * 0.005);
  const W = 0.62, H = 1.5;
  const arch = (w: number, h: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h * 0.78);
    s.quadraticCurveTo(w / 2, h * 0.92, 0, h); s.quadraticCurveTo(-w / 2, h * 0.92, -w / 2, h * 0.78); s.lineTo(-w / 2, 0);
    return s;
  };
  // 뒷판(도자기) → 앞판(은빛 거울) → 금테(속이 빈 테)
  put(P, new THREE.ExtrudeGeometry(arch(W + 0.04, H + 0.03), { depth: 0.05, bevelEnabled: false, curveSegments: 8 }).translate(0, -0.015, -0.025).rotateY(Math.PI / 2), m.cer, -0.03, 0, 0);
  put(P, new THREE.ExtrudeGeometry(arch(W - 0.06, H - 0.07), { depth: 0.012, bevelEnabled: false, curveSegments: 8 }).translate(0, 0.035, -0.006).rotateY(Math.PI / 2), m.silver, 0.006, 0, 0);
  {
    const fr = arch(W + 0.06, H + 0.05);
    const hole = arch(W - 0.06, H - 0.07);
    fr.holes.push(new THREE.Path(hole.getPoints(16).map((p) => new THREE.Vector2(p.x, p.y + 0.035))));
    put(P, new THREE.ExtrudeGeometry(fr, { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 8 }).translate(0, -0.02, -0.025).rotateY(Math.PI / 2), m.gold, 0.012, 0, 0);
  }
  // 뒷면도 거울 (어느 쪽에서 봐도 거울판으로 읽히게)
  put(P, new THREE.ExtrudeGeometry(arch(W - 0.06, H - 0.07), { depth: 0.012, bevelEnabled: false, curveSegments: 8 }).translate(0, 0.035, -0.006).rotateY(Math.PI / 2), m.silver, -0.066, 0, 0);
  // 거울 면의 비스듬한 반짝임 줄 둘 · 꼭대기 푸른 빛 보석 · 양옆 작은 칼날 장식
  put(P, new THREE.BoxGeometry(0.008, 0.6, 0.05), m.blueSoft, 0.026, 0.62, 0.06, 0.55, 0, 0);
  put(P, new THREE.BoxGeometry(0.008, 0.32, 0.03), m.blue, 0.026, 0.48, 0.17, 0.55, 0, 0);
  put(P, new THREE.OctahedronGeometry(0.06, 0).scale(0.6, 1.4, 1), m.blue, 0.03, H + 0.06, 0);
  for (const s of [-1, 1]) swordPlate(sub(P, -0.02, 0.15, s * (W / 2 + 0.02), s * 0.25, 0, 0), 0.32, 0.06, m);
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  cc_shield: shield,
  cc_archer: archer,
  cc_statue: statue,
  cc_mirror: plate,
};
