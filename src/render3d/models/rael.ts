/**
 * 라엘 부대 (천인: 성소의 별지도를 지키던 이들, 5.102). 앞이 +x, 위가 +y.
 * 천인 집안의 흰 도자기 · 금 테 · 떠 있는 몸은 그대로. 라엘 부대만의 표지는 「밤하늘」: 짙은 남빛 판과 유리 머리에 별 점이 박혀 있다.
 *  - rl_acolyte 별판 수련사: 별자리를 새긴 남빛 큰 원판을 가슴 앞에 비스듬히 받쳐 든다 (위에서 둥근 밤하늘이 보인다). 키가 낮고 넓다.
 *  - rl_lantern 별등 사수: 길고 가는 몸, 어깨 너머로 휘어 앞으로 뻗은 긴 장대 끝에 별등이 달렸다. 쏠 때 장대를 앞으로 젖힌다.
 *  - rl_orrery 천구의: 보병의 1.7배. 다리 없이 뜬 기계. 겹겹의 큰 고리 셋 가운데 별 하나, 둘레를 도는 작은 구슬 셋.
 * 고리와 구슬은 한 바퀴에 정수 번 돌아 끊기지 않는다. 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { CELESTIAL_KIT as K } from './exmachina';

const { put, sub, flatten, glow, std, loopOf, TAU, V } = K;
const L2 = (pts: Array<[number, number]>) => pts.map(([x, y]) => new THREE.Vector2(x, y));

function mats() {
  return {
    ...K.mats(),
    cer: std({ color: 0xfbf8f2, roughness: 0.24, metalness: 0.02, emissive: 0xfff4e6, emissiveIntensity: 0.2 }),
    cowl: std({ color: 0xfbf8f2, roughness: 0.3, metalness: 0.02, emissive: 0xfff4e6, emissiveIntensity: 0.15, side: THREE.DoubleSide }),
    night: std({ color: 0x24356e, roughness: 0.22, metalness: 0.25, emissive: 0x1a2c78, emissiveIntensity: 0.7 }),
    star: glow(0xdfe6ff, 2.4),
    starSoft: glow(0xa9bcff, 1.3),
    lamp: glow(0xffdf96, 2.4),
    lampSoft: glow(0xffcf78, 1.1),
  };
}
type Mats = ReturnType<typeof mats>;

function limb(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material, seg = 9): void {
  const d = b.clone().sub(a);
  const o = put(p, new THREE.CylinderGeometry(r2, r1, d.length(), seg), m, 0, 0, 0);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
}

/** 밤하늘 유리 머리: 남빛 구슬 + 안에 박힌 별 점 + 아래를 받치는 도자기 깃과 금 테 */
function nightHead(p: THREE.Object3D, m: Mats, y: number, r: number): void {
  put(p, new THREE.CylinderGeometry(r * 0.95, r * 0.6, r * 0.7, 12, 1, true), m.cer, 0, y - r * 0.75, 0);
  put(p, new THREE.TorusGeometry(r * 0.96, r * 0.1, 4, 18).rotateX(Math.PI / 2), m.gold, 0, y - r * 0.42, 0);
  put(p, new THREE.SphereGeometry(r, 16, 12), m.night, 0, y, 0);
  const pts: Array<[number, number, number]> = [[0.95, 0.35, 0.2], [0.8, 0.1, -0.6], [0.5, 0.85, 0.1], [0.2, 0.75, -0.6], [0.1, 0.8, 0.6], [-0.5, 0.8, 0.2], [0.7, 0.45, 0.65]];
  // 뒤통수와 옆을 감싼 도자기 두건: 앞이 트여 얼굴 자리에 밤하늘만 보인다. 트인 가장자리에 금 테
  const c = r * 1.2; put(p, new THREE.SphereGeometry(c, 14, 8, Math.PI + 0.95, TAU - 1.9, 0, 2.15), m.cowl, -r * 0.08, y, 0);
  for (const s of [-1, 1]) put(p, new THREE.TorusGeometry(c, r * 0.075, 4, 12, 2.15).rotateZ(Math.PI / 2 - 2.15).rotateY(s * 0.95), m.gold, -r * 0.08, y, 0);
  // 머리 뒤의 금 초승달과 별 셋 · 이마의 큰 별
  put(p, new THREE.TorusGeometry(r * 2, r * 0.09, 4, 26, 3.9).rotateZ(-0.38).rotateY(Math.PI / 2), m.gold, -r * 0.95, y + r * 0.25, 0);
  for (const q of [-0.38, Math.PI / 2, Math.PI + 0.38]) put(p, new THREE.OctahedronGeometry(r * (q === Math.PI / 2 ? 0.42 : 0.3), 0).scale(0.6, 1.4, 1), m.star, -r * 0.95, y + r * 0.25 + Math.sin(q) * r * 2, Math.cos(q) * r * 2);
  put(p, new THREE.OctahedronGeometry(r * 0.3, 0).scale(0.6, 1.5, 0.8), m.star, r * 0.95, y + r * 0.45, 0);
  pts.forEach(([x, yy, z], i) => { const n = V(x, yy, z).normalize().multiplyScalar(r); put(p, new THREE.OctahedronGeometry(r * (i % 3 ? 0.09 : 0.16), 0), m.star, n.x, y + n.y, n.z); });
}

/* ═════════════ 별판 수련사 ═════════════ */

function acolyte(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), a = loopOf(ph) * TAU, walk = ph >= 0 && ph < 1;
  const root = new THREE.Group();
  const B = sub(root, k.on * 0.16 * k.lunge, 0.16 + Math.sin(a) * 0.03, 0, 0, k.n(0, -0.25, 0.2), k.n(-0.04, 0.1, -0.26));
  // 아래로 퍼지는 짧은 옷자락 · 남빛 앞자락 · 금 테
  put(B, new THREE.LatheGeometry(L2([[0.27, 0], [0.25, 0.1], [0.19, 0.36], [0.17, 0.5]]), 14), m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.27, 0.02, 4, 18).rotateX(Math.PI / 2), m.gold, 0, 0.01, 0);
  put(B, new THREE.SphereGeometry(0.12, 10, 8), m.starSoft, 0, 0.03, 0);
  put(B, new THREE.TorusGeometry(0.175, 0.026, 4, 18).rotateX(Math.PI / 2), m.gold, 0, 0.5, 0);
  put(B, new THREE.SphereGeometry(1, 14, 10).scale(0.19, 0.23, 0.25), m.cer, 0, 0.7, 0);
  // 어깨에 두른 남빛 짧은 망토 (뒤로 처진다) + 금 단
  put(B, new THREE.LatheGeometry(L2([[0.33, 0.62], [0.27, 0.78], [0.13, 0.92], [0.09, 0.94]]), 16, 0.55, TAU - 1.1).rotateY(Math.PI / 2), m.night, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.33, 0.014, 3, 22, TAU - 1.1).rotateX(Math.PI / 2).rotateY(-0.55), m.gold, 0, 0.62, 0);
  nightHead(B, m, 1.08, 0.12);
  // 어깨 덮개(금 테) · 등에 멘 별지도 두루마리 셋 · 허리에 늘인 남빛 띠
  for (const s of [-1, 1]) {
    put(B, new THREE.SphereGeometry(0.13, 10, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.75, 1), m.cer, 0, 0.86, s * 0.26, s * 0.35);
    put(B, new THREE.TorusGeometry(0.13, 0.014, 3, 14).rotateX(Math.PI / 2), m.gold, 0, 0.86, s * 0.26, s * 0.35);
    put(B, new THREE.BoxGeometry(0.02, 0.4, 0.09), m.night, 0.215, 0.26, s * 0.1, 0, 0, 0.17);
  }
  for (const [z, y, q] of [[-0.09, 0.84, 0.28], [0.02, 0.9, 0], [0.12, 0.82, -0.3]] as const) { put(B, new THREE.CylinderGeometry(0.036, 0.036, 0.46, 8), m.cer, -0.3, y, z, q); put(B, new THREE.CylinderGeometry(0.044, 0.044, 0.05, 8), m.gold, -0.3, y + 0.2 * Math.cos(q), z + 0.2 * Math.sin(q), q); }
  // 별판: 두 팔로 가슴 앞에 받쳐 든 큰 원판. 위를 조금 보게 젖혀 위에서도 밤하늘이 보인다. 칠 때 앞으로 내지른다
  const reach = k.n(0, -0.08, 0.2), sway = walk ? Math.sin(a) * 0.04 : 0;
  const P = sub(B, 0.36 + reach, 0.6 + k.n(0, 0.08, 0.04), 0, sway, 0, k.n(0.55, 0.8, 0.12));
  const R = 0.42;
  put(P, new THREE.CylinderGeometry(R, R, 0.06, 28).rotateZ(Math.PI / 2), m.cer, -0.02, 0, 0);
  put(P, new THREE.CylinderGeometry(R * 0.9, R * 0.9, 0.03, 28).rotateZ(Math.PI / 2), m.night, 0.025, 0, 0);
  put(P, new THREE.TorusGeometry(R, 0.03, 5, 30).rotateY(Math.PI / 2), m.gold, 0.01, 0, 0);
  put(P, new THREE.TorusGeometry(R * 0.52, 0.008, 3, 24).rotateY(Math.PI / 2), m.gold, 0.044, 0, 0);
  // 판 위의 별자리: 별 다섯과 이은 금 선
  const con: Array<[number, number]> = [[0.24, -0.16], [0.08, -0.02], [0.18, 0.2], [-0.1, 0.1], [-0.25, -0.1]];
  con.forEach(([y, z], i) => {
    put(P, new THREE.OctahedronGeometry(i === 0 ? 0.05 : 0.034, 0), m.star, 0.05, y, z);
    if (i) { const [y0, z0] = con[i - 1]; limb(P, V(0.046, y0, z0), V(0.046, y, z), 0.007, 0.007, m.starSoft, 4); }
  });
  for (const s of [-1, 1]) {
    limb(B, V(0.0, 0.84, s * 0.24), V(0.27 + reach, 0.58, s * 0.3), 0.07, 0.05, m.cer);
    put(B, new THREE.SphereGeometry(0.05, 8, 6), m.gold, 0.29 + reach, 0.57, s * 0.3);
  }
  return flatten(root);
}

/* ═════════════ 별등 사수 ═════════════ */

function lantern(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), a = loopOf(ph) * TAU, walk = ph >= 0 && ph < 1;
  const root = new THREE.Group();
  const B = sub(sub(root, 0, 0, 0, 0, 0, 0, 0.92), 0, 0.42 + Math.sin(a) * 0.05, 0, 0, k.n(0, -0.15, 0.15), k.n(-0.03, 0.12, -0.12));
  // 길고 가는 옷자락, 옆을 튼 자리로 남빛 안감이 보인다
  put(B, new THREE.LatheGeometry(L2([[0.2, 0], [0.17, 0.2], [0.12, 0.6], [0.11, 0.8]]), 12), m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.2, 0.016, 3, 16).rotateX(Math.PI / 2), m.gold, 0, 0.01, 0);
  put(B, new THREE.SphereGeometry(0.1, 8, 6), m.lampSoft, 0, 0.05, 0);
  put(B, new THREE.BoxGeometry(0.02, 0.6, 0.11), m.night, 0.15, 0.42, 0, 0, 0, 0.11);
  put(B, new THREE.TorusGeometry(0.115, 0.02, 3, 14).rotateX(Math.PI / 2), m.gold, 0, 0.8, 0);
  put(B, new THREE.SphereGeometry(1, 12, 8).scale(0.14, 0.2, 0.18), m.cer, 0, 0.98, 0);
  // 넓은 챙처럼 펼친 어깨 깃 (위에서 보면 흰 고리)
  put(B, new THREE.LatheGeometry(L2([[0.24, 1.06], [0.18, 1.14], [0.08, 1.2]]), 14), m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.24, 0.012, 3, 20).rotateX(Math.PI / 2), m.gold, 0, 1.06, 0);
  nightHead(B, m, 1.36, 0.11);
  // 겹친 겉자락 두 폭(뒤가 길다) · 등의 남빛 망토 · 허리에 단 작은 별등잔 둘
  put(B, new THREE.LatheGeometry(L2([[0.225, 0.16], [0.19, 0.36], [0.135, 0.78]]), 12, 0.7, TAU - 1.4).rotateY(Math.PI / 2), m.cowl, 0, 0, 0);
  for (const s of [-1, 1]) put(B, new THREE.BoxGeometry(0.018, 0.62, 0.02), m.gold, 0.14, 0.47, s * 0.1, 0, 0, 0.13);
  put(B, new THREE.LatheGeometry(L2([[0.3, 0.3], [0.25, 0.6], [0.16, 1.1]]), 10, Math.PI - 0.8, 1.6).rotateY(Math.PI / 2), m.night, 0.02, 0, 0);
  for (const s of [-1, 1]) { put(B, new THREE.CylinderGeometry(0.03, 0.036, 0.09, 6), m.gold, 0.02, 0.7, s * 0.17); put(B, new THREE.SphereGeometry(0.026, 6, 5), m.lamp, 0.02, 0.64, s * 0.17); }
  // 장대: 오른손(z+)으로 쥐고 어깨 너머로 솟아 앞으로 휜다. 끝에 별등
  const G = sub(B, 0.12, 0.86, 0.24, 0, 0, k.n(-0.12 + (walk ? Math.sin(a) * 0.04 : 0), 0.5, -0.75));
  const curve = new THREE.CatmullRomCurve3([V(-0.06, -0.72, 0), V(0, 0, 0), V(0.02, 0.66, 0), V(0.14, 0.98, 0), V(0.42, 1.1, 0), V(0.64, 1.0, 0)]);
  put(G, new THREE.TubeGeometry(curve, 22, 0.022, 6), m.cer, 0, 0, 0);
  for (const y of [-0.3, 0.32]) put(G, new THREE.CylinderGeometry(0.032, 0.032, 0.07, 8), m.gold, y > 0 ? 0.01 : -0.03, y, 0);
  put(G, new THREE.ConeGeometry(0.03, 0.14, 6).rotateX(Math.PI), m.gold, -0.06, -0.78, 0);
  {
    const L = sub(G, 0.64, 0.8, 0, 0, 0, k.n(0.1 + (walk ? Math.sin(a) * 0.12 : 0), -0.4, 0.7));
    limb(L, V(0, 0.2, 0), V(0, 0.12, 0), 0.008, 0.008, m.gold, 4);
    put(L, new THREE.ConeGeometry(0.15, 0.1, 6), m.gold, 0, 0.09, 0);
    put(L, new THREE.OctahedronGeometry(0.1, 0).scale(1, 1.25, 1), m.lamp, 0, -0.08, 0);
    for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; put(L, new THREE.CylinderGeometry(0.009, 0.009, 0.25, 4), m.gold, Math.cos(t) * 0.13, -0.08, Math.sin(t) * 0.13); }
    put(L, new THREE.CylinderGeometry(0.14, 0.1, 0.04, 6), m.gold, 0, -0.22, 0);
  }
  limb(B, V(0, 1.08, 0.15), V(0.12, 0.88, 0.24), 0.055, 0.045, m.cer);
  put(B, new THREE.SphereGeometry(0.045, 8, 6), m.gold, 0.12, 0.86, 0.24);
  // 왼손: 별 조각 하나를 손바닥 위에 띄운다
  const hz = -0.3, hy = 0.86 + k.n(0, 0.1, 0.16);
  limb(B, V(0, 1.08, -0.15), V(0.2, hy, hz), 0.055, 0.04, m.cer);
  put(B, new THREE.SphereGeometry(0.04, 8, 6), m.gold, 0.21, hy, hz);
  put(B, new THREE.OctahedronGeometry(0.045, 0), m.lamp, 0.22, hy + 0.12 + Math.sin(a * 2) * 0.015, hz);
  return flatten(root);
}

/* ═════════════ 천구의 ═════════════ */

function orrery(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), u = loopOf(ph), a = u * TAU;
  const root = new THREE.Group();
  const B = sub(root, k.on * -0.1 * k.lunge, 0.34 + Math.sin(a) * 0.06, 0, 0, 0, k.n(0, 0.08, 0.05));
  // 아래 받침: 끝이 뾰족한 남빛 그릇 + 도자기 테두리 + 금 테. 별 점이 박혔다
  put(B, new THREE.LatheGeometry(L2([[0.02, 0], [0.14, 0.1], [0.36, 0.3], [0.52, 0.5], [0.58, 0.62]]), 18), m.night, 0, 0, 0);
  put(B, new THREE.LatheGeometry(L2([[0.58, 0.6], [0.68, 0.64], [0.68, 0.76], [0.56, 0.8], [0.3, 0.74]]), 22), m.cer, 0, 0, 0);
  put(B, new THREE.TorusGeometry(0.685, 0.03, 4, 28).rotateX(Math.PI / 2), m.gold, 0, 0.7, 0);
  put(B, new THREE.ConeGeometry(0.08, 0.26, 8).rotateX(Math.PI), m.starSoft, 0, -0.12, 0);
  for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU; put(B, new THREE.BoxGeometry(0.1, 0.02, i % 3 ? 0.02 : 0.05), i % 3 ? m.gold : m.star, Math.cos(t) * 0.62, 0.79, Math.sin(t) * 0.62, 0, -t, 0); }
  // 고리를 받치는 휜 도자기 뿔 셋
  for (let i = 0; i < 3; i++) {
    const t = (i / 3) * TAU + Math.PI, c = Math.cos(t), s = Math.sin(t);
    put(B, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(c * 0.56, 0.74, s * 0.56), V(c * 0.86, 1.0, s * 0.86), V(c * 0.96, 1.4, s * 0.96), V(c * 0.84, 1.74, s * 0.84)]), 12, 0.055, 7), m.cer, 0, 0, 0);
    put(B, new THREE.OctahedronGeometry(0.075, 0).scale(1, 1.5, 1), m.gold, c * 0.83, 1.8, s * 0.83);
  }
  // 겹고리 셋: 기울기가 다르고 서로 다른 쪽으로 돈다 (한 바퀴에 정수 번)
  const C = sub(B, 0, 1.42, 0);
  const ring = (R: number, w: number, tilt: number, turn: number, mt: THREE.Material, beads: number) => {
    const G = sub(sub(C, 0, 0, 0, tilt, 0, tilt * 0.5), 0, 0, 0, 0, turn, 0);
    put(G, new THREE.TorusGeometry(R, w, 5, 40).rotateX(Math.PI / 2), mt, 0, 0, 0);
    for (let i = 0; i < beads; i++) { const t = (i / beads) * TAU; put(G, new THREE.OctahedronGeometry(w * (i ? 1.7 : 2.8), 0), m.star, Math.cos(t) * R, 0, Math.sin(t) * R); }
  };
  ring(0.82, 0.04, 0.24, a, m.gold, 8);
  ring(0.64, 0.034, 1.15, -a, m.cer, 6);
  ring(0.47, 0.028, -0.8, a, m.gold, 4);
  // 가운데 별: 쏠 때 앞으로 조금 나온다
  const st = sub(C, k.n(0, -0.08, 0.16), 0, 0, 0, a, 0);
  put(st, new THREE.IcosahedronGeometry(0.2, 1), m.lamp, 0, 0, 0);
  for (let i = 0; i < 4; i++) { const t = (i / 4) * TAU; put(st, new THREE.ConeGeometry(0.05, 0.22, 4).rotateZ(-Math.PI / 2).rotateY(-t), m.lampSoft, Math.cos(t) * 0.26, 0, Math.sin(t) * 0.26); }
  // 둘레를 도는 작은 구슬 셋: 남빛 · 도자기 · 별빛
  [[1.12, 0.12, m.night, 0], [1.04, 0.09, m.cer, 2.2], [1.18, 0.07, m.starSoft, 4.1]].forEach(([R, r, mt, off]) => {
    const t = -a + (off as number), x = Math.cos(t) * (R as number), z = Math.sin(t) * (R as number), y = Math.sin(t + 1) * 0.16;
    put(C, new THREE.SphereGeometry(r as number, 12, 9), mt as THREE.Material, x, y, z);
    put(C, new THREE.TorusGeometry((r as number) * 1.45, 0.012, 3, 16).rotateX(Math.PI / 2 + 0.4), m.gold, x, y, z);
  });
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { rl_acolyte: acolyte, rl_lantern: lantern, rl_orrery: orrery };
