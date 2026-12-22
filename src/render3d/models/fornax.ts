/**
 * 포르낙스 부대 (항성: 태양족 대장장이가 벼린 별쇠 병사). 앞이 +x, 위가 +y.
 * 항성 집안(헬리아·아스테르·녹스)처럼 검게 그을린 쇠에 금빛 테, 얼굴 자리에는 해 원반, 틈마다 쇳물 빛이 샌다.
 * 다리 대신 허리 아래 깎인 화로 몸이 떠 있고, 아래로 불꽃 꼬리가 흘러 바닥(선택 원)에 닿는다.
 * 카메라가 높이서 내려다보므로 셋은 위에서 본 윤곽으로 갈린다.
 * - 견습 단조병: 키 작고 다부진 몸, 가죽 앞치마. 몸보다 큰 망치를 두 손으로 머리 위에 들어 올렸다 (위에서 보면 몸 위에 가로놓인 큰 망치 머리).
 * - 불씨 사수: 길고 가는 몸, 몸보다 큰 쇠 활(활대 끝마다 불씨)을 비스듬히 들고, 등에 빛나는 화살통 (위에서 보면 길게 휜 활과 빛나는 화살 다발).
 * - 모루 수호자: 낮고 넓은 몸이 몸보다 큰 모루를 방패로 앞세웠다. 모루 윗면에 달군 쇠막대가 놓여 빛난다 (위에서 보면 넓은 'T' 모루와 빛 막대).
 * 벼림 단계(stage 1~3, 그림 전용): 1 어깨 금빛 띠 · 2 몸 틈 쇳물 빛 + 머리 위 불티 · 3 무기 불꽃 (붉게 달군 몸빛은 units3d 가 굽는다).
 * 벼림 부품은 decor 로 묶어 몸집 기준(위에서 본 폭)을 바꾸지 않는다. 자세가 바뀌어도 부품·꼭짓점 수는 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { AX, AY, AZ, TAU, V, aim, cut, hotMat, hull, joint, kitMat, lit, mesh, ring, rod, seam, seg, strut, type P2 } from '../formKit';

const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  kitMat(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));

function mats() {
  return {
    iron: std(0x2a2420, 0.5, 0.85, { flatShading: true }),
    plate: std(0x4a3d33, 0.38, 0.85, { flatShading: true }),
    gold: std(0xd8a948, 0.25, 1, { emissive: 0x5a3608, emissiveIntensity: 0.5 }),
    band: std(0xffd068, 0.2, 1, { emissive: 0xffb43a, emissiveIntensity: 0.55 }),
    leather: std(0x5a3620, 0.85, 0.05, { flatShading: true }),
    wood: std(0x5a3a22, 0.7, 0.1),
    molten: hotMat(0xff7a26, 2.6),
    core: hotMat(0xffd070, 3.2),
    sun: hotMat(0xfff0c8, 3.4),
    spark: hotMat(0xffc040, 3.6),
  };
}
type FM = ReturnType<typeof mats>;

/** 위에서 본 n 각 윤곽 (x 앞, z 옆) */
const ngon = (rx: number, rz: number, n = 8, rot = Math.PI / 8): P2[] => Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * TAU; return [Math.cos(a) * rx, Math.sin(a) * rz] as P2; });
const rivet = (g: THREE.Object3D, M: FM, x: number, y: number, z: number, r = 0.018) => g.add(mesh(new THREE.SphereGeometry(r, 5, 4), M.gold, x, y, z));

/** 허리 아래 깎인 화로 몸(위 반지름 r, y0~y1) + 금빛 테 + 쇳물 숨구멍 + 바닥에 닿는 불꽃 꼬리 */
function hoverBase(g: THREE.Object3D, M: FM, rx: number, rz: number, y0: number, y1: number): void {
  const ym = y0 + (y1 - y0) * 0.55;
  g.add(mesh(hull([[ngon(rx * 0.32, rz * 0.32), y0], [ngon(rx * 0.9, rz * 0.92), ym], [ngon(rx, rz), y1 - 0.03], [ngon(rx * 0.92, rz * 0.94), y1]]), M.iron));
  ring(g, V(0, ym + 0.01, 0), AY, (rx + rz) * 0.47, M.gold, 0.024, 16);
  // 숨구멍 여섯: 화로 몸 둘레의 쇳물 틈
  for (let k = 0; k < 6; k++) {
    const a = (k + 0.5) / 6 * TAU, x = Math.cos(a) * rx * 0.66, z = Math.sin(a) * rz * 0.66;
    const o = lit(new THREE.BoxGeometry(0.02, (y1 - y0) * 0.28, 0.05), M.molten, x, y0 + (y1 - y0) * 0.33, z); o.rotation.y = -a; g.add(o);
  }
  // 불꽃 꼬리: 바닥 바로 위(0.02)까지 내려와 선택 원에 닿는다
  const L = y0 - 0.02;
  g.add(lit(new THREE.ConeGeometry(rx * 0.36, L + 0.06, 8).rotateX(Math.PI), M.molten, 0, 0.02 + (L + 0.06) / 2, 0));
  g.add(lit(new THREE.ConeGeometry(rx * 0.2, L * 0.8, 6).rotateX(Math.PI), M.core, 0, 0.04 + L * 0.4 + 0.03, 0));
  g.add(lit(new THREE.CylinderGeometry(rx * 0.42, rx * 0.42, 0.015, 12), M.molten, 0, 0.012, 0));
}

/** 해 원반 머리: 그을린 쇠 투구(뒤) + 앞을 보는 빛나는 해 원반 + 금테 + 위로 펼친 빛살 */
function sunHead(g: THREE.Object3D, M: FM, x: number, y: number, r: number, rays = 5): void {
  g.add(mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.45, r * 0.6, 8), M.iron, x - r * 0.1, y - r * 0.95, 0));
  g.add(mesh(hull([[ngon(r * 0.7, r * 0.8, 8), y - r * 0.75], [ngon(r * 0.85, r * 0.95, 8), y], [ngon(r * 0.6, r * 0.7, 8), y + r * 0.8]]), M.iron, x - r * 0.25, 0, 0));
  g.add(lit(new THREE.CylinderGeometry(r * 0.82, r * 0.82, r * 0.12, 16).rotateZ(Math.PI / 2), M.sun, x + r * 0.42, y, 0));
  ring(g, V(x + r * 0.46, y, 0), AX, r * 0.86, M.gold, r * 0.1, 16);
  // 원반 가운데 작은 금 볼록 (얼굴 없는 해)
  g.add(mesh(new THREE.SphereGeometry(r * 0.2, 8, 6).scale(0.5, 1, 1), M.gold, x + r * 0.5, y, 0));
  for (let k = 0; k < rays; k++) {
    const a = (k / (rays - 1) - 0.5) * 2.2;   // -1.1 ~ 1.1 (옆으로 펼친 부채)
    const n = V(-0.35, Math.cos(a), Math.sin(a)).normalize();
    const len = r * (k % 2 ? 0.75 : 1.05);
    g.add(aim(mesh(new THREE.ConeGeometry(r * 0.13, len, 4), M.gold), V(x - r * 0.1, y, 0).addScaledVector(n, r * 0.85 + len / 2), n));
  }
}

/** 어깨판: 깎인 둥근 판 + 금빛 아래테 + 리벳 셋. 바깥쪽(s)으로 살짝 기울었다 */
function pauldron(g: THREE.Object3D, M: FM, x: number, y: number, z: number, s: number, r: number): void {
  const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.x = -s * 0.35; g.add(p);
  p.add(mesh(hull([[ngon(r * 1.05, r, 8), -r * 0.25], [ngon(r, r * 0.95, 8), r * 0.15], [ngon(r * 0.6, r * 0.55, 8), r * 0.5]]), M.plate));
  ring(p, V(0, -r * 0.2, 0), AY, r * 1.02, M.gold, r * 0.1, 14);
  for (let i = -1; i <= 1; i++) rivet(p, M, i * r * 0.45, r * 0.38, s * r * 0.3, r * 0.08);
}

/** 두 마디 팔 (어깨 S → 손 H, 관절은 pole 쪽) + 금빛 팔꿈치 + 쇠 장갑 */
function arm(g: THREE.Object3D, M: FM, S: THREE.Vector3, H: THREE.Vector3, L1: number, L2: number, pole: THREE.Vector3, w: number): THREE.Vector3 {
  const el = joint(S, H, L1, L2, pole);
  const [a0, a1] = cut(S, el, 0.01);
  strut(g, a0, a1, seg(w), w * 1.7, M.iron, AZ);
  const [b0, b1] = cut(el, H, 0.01);
  strut(g, b0, b1, seg(w * 1.15, 0.9), w * 1.9, M.plate, AZ);
  g.add(mesh(new THREE.OctahedronGeometry(w * 0.95, 0), M.gold, el.x, el.y, el.z));
  g.add(mesh(new THREE.BoxGeometry(w * 2.1, w * 1.9, w * 2.1), M.iron, H.x, H.y, H.z));
  return el;
}

/** 벼림 단계 부품을 담을 묶음 (몸집 계산에서 빠진다) */
function forgeGroup(g: THREE.Object3D): THREE.Group { const d = new THREE.Group(); d.userData.decor = true; g.add(d); return d; }

/** 벼림 단계 공용 부품: 1 어깨 금빛 띠 · 2 몸 쇳물 줄 + 불티 · 3 무기 불꽃 */
interface ForgeAnchors {
  shoulders: Array<[THREE.Vector3, number]>;        // 어깨 자리 · 반지름
  seams: Array<[THREE.Vector3, THREE.Vector3]>;     // 몸 틈 (쇳물 줄)
  head: THREE.Vector3;                              // 머리 꼭대기
  flames: Array<[THREE.Vector3, number]>;           // 무기 불꽃 자리 · 크기
}
function forgeParts(g: THREE.Object3D, M: FM, stage: number, a: ForgeAnchors): void {
  if (stage <= 0) return;
  const d = forgeGroup(g);
  for (const [p, r] of a.shoulders) {
    // 어깨를 감는 두툼한 금빛 띠 둘 (위에서도 보이게 바깥으로 비스듬히)
    ring(d, p.clone().add(V(0, r * 0.15, 0)), V(0, 1, p.z > 0 ? 0.5 : -0.5), r * 1.12, M.band, r * 0.16, 14);
    ring(d, p.clone().add(V(0, -r * 0.2, 0)), V(0, 1, p.z > 0 ? 0.5 : -0.5), r * 1.2, M.band, r * 0.12, 14);
  }
  if (stage >= 2) {
    for (const [p, q] of a.seams) seam(d, p, q, 0.045, M.molten);
    // 머리 위 불티: 크기가 다른 빛 알갱이 아홉 (위로 갈수록 작고 흩어진다)
    for (let i = 0; i < 9; i++) {
      const ang = i * 2.4, h = 0.08 + ((i * 5) % 9) * 0.05, rr = 0.05 + h * 0.35;
      d.add(lit(new THREE.OctahedronGeometry(0.05 - h * 0.06, 0), i % 2 ? M.spark : M.core, a.head.x + Math.cos(ang) * rr, a.head.y + h, a.head.z + Math.sin(ang) * rr));
    }
  }
  if (stage >= 3) {
    for (const [p, s] of a.flames) {
      d.add(lit(new THREE.ConeGeometry(s * 0.5, s * 1.6, 7), M.molten, p.x, p.y + s * 0.7, p.z));
      d.add(lit(new THREE.ConeGeometry(s * 0.28, s * 1.1, 6), M.core, p.x, p.y + s * 0.5, p.z));
    }
  }
}

/* ─────────────── 견습 단조병 ─────────────── */
function apprentice(ph: number, stage = 0): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const k = strikeOf(ph); ph = k.ph;
  const bob = ph >= 0 ? Math.sin(ph * TAU) * 0.03 : 0;
  const up = new THREE.Group(); up.position.set(k.n(0, -0.06, 0.14), bob, 0); up.rotation.z = k.n(0, 0.12, -0.2); g.add(up);
  hoverBase(up, M, 0.25, 0.27, 0.24, 0.5);
  // 다부진 통 가슴: 아래 좁고 위가 넓은 깎인 몸통 + 앞 가슴판 + 배 금띠
  const CH: P2[] = [[0.17, 0], [0.13, 0.2], [0, 0.27], [-0.13, 0.22], [-0.17, 0], [-0.13, -0.22], [0, -0.27], [0.13, -0.2]];
  up.add(mesh(hull([[CH, 0.48, 0.82], [CH, 0.66, 1.0], [CH, 0.86, 1.08], [CH, 0.98, 0.8]]), M.iron));
  up.add(mesh(hull([[[[0.02, 0.16], [0.14, 0.12], [0.16, 0], [0.14, -0.12], [0.02, -0.16]], 0.7, 1], [[[0.02, 0.2], [0.16, 0.15], [0.19, 0], [0.16, -0.15], [0.02, -0.2]], 0.86, 1], [[[0.02, 0.14], [0.13, 0.1], [0.15, 0], [0.13, -0.1], [0.02, -0.14]], 0.96, 1]]), M.plate));
  up.add(mesh(hull([[CH, 0.6, 0.86], [CH, 0.65, 0.88]]), M.gold));
  for (let i = -2; i <= 2; i++) rivet(up, M, 0.165, 0.625, i * 0.06, 0.014);
  // 가슴 가운데 불씨 틈 (쇳물이 비친다)
  up.add(lit(new THREE.BoxGeometry(0.02, 0.12, 0.05), M.core, 0.19, 0.84, 0));
  // 가죽 앞치마: 가슴 아래에서 화로 몸 아래까지 앞을 덮고, 아래가 벌어진다. 허리끈 + 금 고리
  up.add(mesh(hull([[[[0.17, 0.15], [0.2, 0], [0.17, -0.15]], 0.78, 1], [[[0.24, 0.2], [0.27, 0], [0.24, -0.2]], 0.3, 1], [[[0.2, 0.2], [0.22, 0], [0.2, -0.2]], 0.26, 1]]), M.leather));
  up.add(mesh(new THREE.BoxGeometry(0.05, 0.035, 0.5), M.leather, 0.1, 0.6, 0));
  up.add(mesh(new THREE.TorusGeometry(0.03, 0.008, 3, 8).rotateY(Math.PI / 2), M.gold, 0.21, 0.6, 0));
  // 등: 작은 굴뚝 (풀무 연기 구멍) 둘
  for (const z of [-0.08, 0.08]) {
    up.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.2, 6), M.iron, -0.16, 0.98, z));
    up.add(lit(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 6), M.molten, -0.16, 1.085, z));
  }
  // 어깨판 (몸에 비해 크다)
  const sh = 0.29, shY = 0.95;
  for (const s of [-1, 1]) pauldron(up, M, -0.01, shY, s * sh, s, 0.13);
  sunHead(up, M, 0.03, 1.13, 0.12, 5);
  // 망치: 두 손으로 자루를 쥐고 머리 위로 들어 올렸다 (몸보다 긴 자루 · 몸 폭보다 넓은 머리). 걸으면 조금 흔든다
  const sw = ph >= 0 ? Math.sin(ph * TAU) * 0.08 : 0;
  const ham = new THREE.Group(); ham.position.copy(k.v(V(0.02, 1.12, 0), V(-0.08, 1.16, 0), V(0.34, 0.82, 0), V(0.22, 1.18, 0))); ham.rotation.z = k.n(0.2 + sw, 0.85, -1.85, -0.35); up.add(ham);
  ham.add(mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.82, 6), M.wood, 0, 0.12, 0));
  for (const y of [-0.12, 0.0]) ham.add(mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.05, 6), M.leather, 0, y, 0));
  ham.add(mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.06, 6), M.gold, 0, -0.29, 0));
  // 망치 머리: 옆(z)으로 긴 깎인 쇳덩이, 양 끝 금테 · 때리는 면은 달궈져 빛난다
  const hy = 0.58;
  const HP: P2[] = [[0.11, 0.06], [0.06, 0.11], [-0.06, 0.11], [-0.11, 0.06], [-0.11, -0.06], [-0.06, -0.11], [0.06, -0.11], [0.11, -0.06]];
  const head = mesh(hull([[HP, -0.3, 0.9], [HP, -0.25, 1], [HP, 0.25, 1], [HP, 0.3, 0.9]]).rotateX(Math.PI / 2), M.plate, 0, hy, 0); ham.add(head);
  for (const z of [-0.2, 0.2]) ham.add(mesh(new THREE.BoxGeometry(0.235, 0.235, 0.03), M.gold, 0, hy, z));
  for (const z of [-1, 1]) ham.add(lit(new THREE.CylinderGeometry(0.085, 0.085, 0.015, 8).rotateX(Math.PI / 2), M.molten, 0, hy, z * 0.307));
  ham.add(mesh(new THREE.BoxGeometry(0.16, 0.05, 0.16), M.iron, 0, hy - 0.12, 0));
  for (const z of [-0.12, 0, 0.12]) rivet(ham, M, 0.112, hy, z, 0.014);
  // 두 손: 자루 아래쪽을 앞뒤로 나눠 쥔다
  up.updateMatrixWorld(true);
  const grip = (t: number) => up.worldToLocal(ham.localToWorld(V(0, t, 0)));
  arm(up, M, V(0.0, shY - 0.02, sh), grip(-0.18).add(V(0, 0, 0.04)), 0.22, 0.22, V(0.3, -0.6, 1), 0.04);
  arm(up, M, V(0.0, shY - 0.02, -sh), grip(0.02).add(V(0, 0, -0.04)), 0.22, 0.22, V(0.3, -0.6, -1), 0.04);
  forgeParts(up, M, stage, {
    shoulders: [[V(-0.01, shY, sh), 0.13], [V(-0.01, shY, -sh), 0.13]],
    seams: [[V(0.165, 0.52, 0.12), V(0.185, 0.88, 0.16)], [V(0.165, 0.52, -0.12), V(0.185, 0.88, -0.16)], [V(-0.15, 0.55, 0), V(-0.15, 0.92, 0)]],
    head: V(0.02, 1.27, 0),
    flames: [[up.worldToLocal(ham.localToWorld(V(0, hy + 0.1, 0.2))), 0.09], [up.worldToLocal(ham.localToWorld(V(0, hy + 0.1, -0.2))), 0.09]],
  });
  return g;
}

/* ─────────────── 불씨 사수 ─────────────── */
function ember(ph: number, stage = 0): THREE.Group {
  const g = new THREE.Group(); const M = mats();
  const bob = ph >= 0 ? Math.sin(ph * TAU) * 0.03 : 0;
  const up = new THREE.Group(); up.position.y = bob; up.rotation.z = -0.04; g.add(up);
  hoverBase(up, M, 0.17, 0.18, 0.3, 0.62);
  // 길고 가는 몸: 허리에서 가슴까지 길게 + 겹친 판 셋 (아래에서 위로 겹쳐 올라간다)
  const CH: P2[] = [[0.12, 0], [0.08, 0.15], [-0.06, 0.16], [-0.12, 0.08], [-0.12, -0.08], [-0.06, -0.16], [0.08, -0.15]];
  up.add(mesh(hull([[CH, 0.6, 0.7], [CH, 0.85, 0.85], [CH, 1.12, 1.05], [CH, 1.26, 0.75]]), M.iron));
  for (let i = 0; i < 3; i++) {
    const y = 0.7 + i * 0.15, k = 0.8 + i * 0.1;
    up.add(mesh(hull([[CH.map(([x, z]) => [x + 0.01, z] as P2), y, k * 0.98], [CH.map(([x, z]) => [x + 0.01, z] as P2), y + 0.1, k * 1.04]]), i === 2 ? M.plate : M.iron));
    up.add(mesh(new THREE.BoxGeometry(0.02, 0.018, 0.2 * k), M.gold, 0.125 * k, y + 0.1, 0));
  }
  up.add(lit(new THREE.BoxGeometry(0.02, 0.1, 0.035), M.core, 0.14, 1.12, 0));
  // 가는 어깨판 + 긴 목 + 높은 해 원반 (빛살이 길다)
  const shY = 1.2, sh = 0.19;
  for (const s of [-1, 1]) pauldron(up, M, -0.01, shY, s * sh, s, 0.085);
  sunHead(up, M, 0.02, 1.4, 0.1, 7);
  // 등의 화살통: 길게 기운 가죽 통 + 금테 둘 + 위로 삐져나온 빛나는 불씨 화살 다섯
  const Q = new THREE.Group(); Q.position.set(-0.16, 1.02, 0.04); Q.rotation.set(-0.35, 0, 0.3); up.add(Q);
  Q.add(mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.56, 8), M.leather));
  for (const y of [-0.2, 0.22]) ring(Q, V(0, y, 0), AY, 0.068, M.gold, 0.012, 10);
  Q.add(lit(new THREE.BoxGeometry(0.012, 0.36, 0.03), M.molten, -0.062, 0, 0));
  for (let i = 0; i < 5; i++) {
    const zx = ((i % 3) - 1) * 0.028, zz = (i < 3 ? -1 : 1) * 0.02;
    Q.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 4), M.wood, zx, 0.34, zz));
    Q.add(lit(new THREE.OctahedronGeometry(0.022, 0).scale(1, 1.8, 1), M.core, zx, 0.46, zz));
  }
  // 쇠 활: 몸보다 큰 활대가 앞에서 비스듬히 누워 (위에서도 휜 활이 보인다), 활대 끝마다 불씨, 빛 시위에 불씨 화살
  const by = 1.0, bx = 0.42;
  const bow = new THREE.Group(); bow.position.set(bx, by, -0.04); bow.rotation.x = 0.62; up.add(bow);
  const N = 10, arc: THREE.Vector3[] = [];
  for (let i = 0; i <= N; i++) { const a = -1.05 + (2.1 * i) / N; arc.push(V(Math.cos(a) * 0.3 - 0.3, Math.sin(a) * 0.86, 0)); }
  for (let i = 0; i < N; i++) {
    const t = Math.abs(i - N / 2 + 0.5) / (N / 2), w = 0.034 - t * 0.012;
    strut(bow, arc[i], arc[i + 1], [[0, w], [1, w], [1, -w], [0, -w]], 0.05, i === 4 || i === 5 ? M.leather : M.plate, AX, 0.008);
    // 활대 바깥 금테 (앞쪽 가장자리)
    if (i !== 4 && i !== 5) strut(bow, arc[i].clone().add(V(w + 0.004, 0, 0)), arc[i + 1].clone().add(V(w + 0.004, 0, 0)), [[0, 0.008], [1, 0.008], [1, -0.008], [0, -0.008]], 0.03, M.gold, AX, 0.003);
  }
  for (const i of [2, 8]) bow.add(mesh(new THREE.BoxGeometry(0.05, 0.02, 0.05), M.gold, arc[i].x, arc[i].y, 0));
  // 활대 끝: 금 고리 + 불씨
  for (const p of [arc[0], arc[N]]) {
    bow.add(mesh(new THREE.OctahedronGeometry(0.035, 0), M.gold, p.x, p.y, 0));
    bow.add(lit(new THREE.SphereGeometry(0.04, 8, 6), M.core, p.x - 0.02, p.y + Math.sign(p.y) * 0.05, 0));
  }
  const nock = V(-0.42, 0, 0);
  rod(bow, arc[0], nock, 0.009, 0.009, M.core, 4, true);
  rod(bow, arc[N], nock, 0.009, 0.009, M.core, 4, true);
  bow.add(lit(new THREE.CylinderGeometry(0.014, 0.014, 0.6, 5).rotateZ(-Math.PI / 2), M.molten, nock.x + 0.3, 0, 0));
  bow.add(lit(new THREE.OctahedronGeometry(0.045, 0).scale(1.8, 1, 1), M.core, nock.x + 0.64, 0, 0));
  // 팔: 왼손(-z)은 활대 가운데, 오른손(+z)은 시위를 당긴다
  up.updateMatrixWorld(true);
  const W = (p: THREE.Vector3) => up.worldToLocal(bow.localToWorld(p.clone()));
  arm(up, M, V(0, shY - 0.03, -sh), W(arc[N / 2]).add(V(-0.02, 0, 0)), 0.22, 0.24, V(-0.5, -1, -0.6), 0.03);
  arm(up, M, V(0, shY - 0.03, sh), W(nock).add(V(0.02, 0, 0)), 0.22, 0.24, V(-0.3, -1, 0.8), 0.03);
  forgeParts(up, M, stage, {
    shoulders: [[V(-0.01, shY, sh), 0.085], [V(-0.01, shY, -sh), 0.085]],
    seams: [[V(0.11, 0.66, 0.1), V(0.13, 1.18, 0.12)], [V(0.11, 0.66, -0.1), V(0.13, 1.18, -0.12)]],
    head: V(0.02, 1.55, 0),
    flames: [[W(arc[0]), 0.08], [W(arc[N]), 0.08], [W(V(nock.x + 0.64, 0, 0)), 0.06]],
  });
  return g;
}

/* ─────────────── 모루 수호자 ─────────────── */
function anvil(ph: number, stage = 0): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const k = strikeOf(ph); ph = k.ph;
  const bob = ph >= 0 ? Math.sin(ph * TAU) * 0.025 : 0;
  const up = new THREE.Group(); up.position.set(k.n(0, -0.14, 0.24), bob, 0); up.rotation.z = k.n(0, 0.1, -0.12); g.add(up);
  hoverBase(up, M, 0.36, 0.44, 0.2, 0.44);
  // 낮고 넓은 몸: 옆으로 넓은 깎인 몸통, 앞에 두꺼운 가슴판, 리벳 줄
  const CH: P2[] = [[0.2, 0], [0.16, 0.36], [0.02, 0.46], [-0.16, 0.38], [-0.22, 0], [-0.16, -0.38], [0.02, -0.46], [0.16, -0.36]];
  up.add(mesh(hull([[CH, 0.42, 0.82], [CH, 0.6, 1.0], [CH, 0.8, 1.02], [CH, 0.9, 0.78]]), M.iron));
  up.add(mesh(hull([[CH.map(([x, z]) => [x + 0.02, z * 0.7] as P2), 0.58, 0.95], [CH.map(([x, z]) => [x + 0.03, z * 0.7] as P2), 0.82, 1]]), M.plate));
  for (let i = -3; i <= 3; i++) rivet(up, M, 0.215, 0.62, i * 0.08, 0.016);
  up.add(mesh(hull([[CH, 0.5, 0.86], [CH, 0.54, 0.88]]), M.gold));
  // 큰 어깨판 · 목 없이 어깨 사이에 묻힌 해 원반 머리
  const shY = 0.86, sh = 0.42;
  for (const s of [-1, 1]) pauldron(up, M, -0.03, shY, s * sh, s, 0.17);
  sunHead(up, M, 0.02, 0.98, 0.13, 5);
  // 등: 굵은 굴뚝 셋 (풀무)
  for (let i = -1; i <= 1; i++) {
    up.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.24, 6), M.iron, -0.22, 0.88 + (i === 0 ? 0.04 : 0), i * 0.14));
    up.add(lit(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 6), M.molten, -0.22, 1.0 + (i === 0 ? 0.04 : 0), i * 0.14));
  }
  // 모루 방패: 몸보다 넓은 모루를 앞세웠다. 윗면(위에서 보이는 면)은 넓고 평평, 한쪽(+z)으로 뿔이 뻗는다
  const sx = 0.46, sy = 0.16;   // 모루 바닥 앞 자리 · 바닥 높이 (낮게)
  const A = new THREE.Group(); A.position.set(sx + k.n(0, -0.06, 0.2), sy + k.n(0, 0.1, 0.02), 0); A.rotation.z = k.n(-0.06, 0.16, -0.16); up.add(A);
  // 받침 (아래 넓은 발) → 허리 → 윗판
  A.add(mesh(hull([[ngon(0.15, 0.34, 4, Math.PI / 4), 0], [ngon(0.13, 0.3, 4, Math.PI / 4), 0.1], [ngon(0.08, 0.2, 4, Math.PI / 4), 0.2]]), M.iron));
  A.add(mesh(hull([[ngon(0.08, 0.2, 4, Math.PI / 4), 0.2], [ngon(0.07, 0.16, 4, Math.PI / 4), 0.36], [ngon(0.11, 0.3, 4, Math.PI / 4), 0.46]]), M.plate));
  const TOP: P2[] = [[0.13, 0.42], [0.13, -0.46], [0.1, -0.5], [-0.1, -0.5], [-0.13, -0.46], [-0.13, 0.42]];
  A.add(mesh(hull([[TOP, 0.46, 0.92], [TOP, 0.52, 1], [TOP, 0.64, 1]]), M.iron));
  // 뿔: +z 로 뾰족하게
  A.add(mesh(hull([[[[0.12, 0.42], [-0.12, 0.42]], 0.5, 1], [[[0.12, 0.42], [-0.12, 0.42]], 0.64, 1], [[[0.0, 0.78]], 0.6, 1], [[[0.03, 0.62], [-0.03, 0.62]], 0.55, 1]]), M.iron));
  // 윗면 금테 + 구멍 둘 + 그 위에 놓인 달군 쇠막대 (위에서 보면 빛나는 막대)
  for (const x of [-0.13, 0.13]) A.add(mesh(new THREE.BoxGeometry(0.025, 0.025, 0.9), M.gold, x, 0.645, -0.04));
  for (const z of [-0.32, -0.2]) A.add(mesh(new THREE.BoxGeometry(0.05, 0.01, 0.05), M.iron, 0, 0.65, z));
  A.add(lit(new THREE.BoxGeometry(0.07, 0.045, 0.5), M.molten, 0.0, 0.67, 0.04));
  A.add(lit(new THREE.BoxGeometry(0.04, 0.05, 0.32), M.core, 0.0, 0.675, 0.04));
  // 앞면: 해 원반 문장 + 빛살 여덟 + 리벳
  A.add(lit(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 16).rotateZ(Math.PI / 2), M.sun, 0.135, 0.3, 0));
  ring(A, V(0.14, 0.3, 0), AX, 0.12, M.gold, 0.018, 16);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    A.add(mesh(new THREE.BoxGeometry(0.02, 0.06, 0.022).rotateX(a), M.gold, 0.13, 0.3 + Math.cos(a) * 0.17, Math.sin(a) * 0.17));
  }
  for (const z of [-0.4, -0.2, 0.2, 0.36]) rivet(A, M, 0.135, 0.58, z, 0.016);
  // 받침 옆 쇳물 줄
  for (const z of [-1, 1]) A.add(lit(new THREE.BoxGeometry(0.02, 0.16, 0.02), M.molten, 0.12, 0.1, z * 0.24));
  // 두 팔로 모루 옆을 받친다
  up.updateMatrixWorld(true);
  const W = (p: THREE.Vector3) => up.worldToLocal(A.localToWorld(p.clone()));
  arm(up, M, V(-0.02, shY - 0.04, sh), W(V(-0.06, 0.5, 0.36)), 0.26, 0.28, V(-0.4, -1, 0.6), 0.055);
  arm(up, M, V(-0.02, shY - 0.04, -sh), W(V(-0.06, 0.5, -0.42)), 0.26, 0.28, V(-0.4, -1, -0.6), 0.055);
  // 등에 멘 큰 망치 (자루 대각선 · 머리는 어깨 너머)
  rod(up, V(-0.26, 0.48, -0.28), V(-0.3, 1.12, 0.22), 0.025, 0.022, M.wood, 6);
  const hh = mesh(new THREE.BoxGeometry(0.15, 0.13, 0.28), M.plate, -0.3, 1.14, 0.24); hh.rotation.x = 0.7; up.add(hh);
  forgeParts(up, M, stage, {
    shoulders: [[V(-0.03, shY, sh), 0.17], [V(-0.03, shY, -sh), 0.17]],
    seams: [[V(0.2, 0.46, 0.2), V(0.2, 0.84, 0.3)], [V(0.2, 0.46, -0.2), V(0.2, 0.84, -0.3)], [V(0.22, 0.46, 0), V(0.22, 0.86, 0)]],
    head: V(0.0, 1.12, 0),
    flames: [[W(V(0, 0.7, -0.2)), 0.1], [W(V(0, 0.7, 0.2)), 0.1], [W(V(0.0, 0.62, 0.74)), 0.07]],
  });
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  fx_apprentice: (ph) => apprentice(ph),
  fx_ember: (ph) => ember(ph),
  fx_anvil: (ph) => anvil(ph),
};
/** 벼림 단계(1~3) 모양: units3d 가 벼린 병력에 쓴다 */
export const FORGED: Record<string, (ph: number, stage: number) => THREE.Group> = { fx_apprentice: apprentice, fx_ember: ember, fx_anvil: anvil };
