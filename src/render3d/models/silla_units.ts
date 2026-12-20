/**
 * 실라(공생 · 신경 직조자) 병력 다시 지음: 검은 윤기 갑각 거미. 마디마다 진주빛 신경이 비치고, 실샘에서 빛나는 실이 늘어진다.
 * 예전에는 공 두 개에 곧은 막대 다리가 아래로 꽂혀 있었다 → 무릎이 몸보다 높이 솟고 정강이가 바깥으로 뻗는 진짜 거미 다리,
 * 깎인 머리가슴(눈 무리·엄니·더듬이다리), 등에 신경 무늬(가운데 줄·갈래·마디 구슬)가 비치는 배로 다시 짓는다.
 *  - sl_spinner 실뜨기 거미: 작고 낮으며 다리가 유난히 길다. 뾰족한 작은 배, 뒤로 실 한 올을 늘어뜨린다 (싸고 빠른 앞줄)
 *  - sl_webber 거미줄 사수: 배가 크게 부풀어 뒤가 들리고, 배 끝 실샘이 전갈 꼬리처럼 등 위로 휘어 앞을 겨눈다. 끝에 실 뭉치, 배 속 실주머니가 비친다
 *  - sl_weaver 거대 직조충: 집채만 한 거미. 등에 솟은 두 뿔 사이로 금빛 신경 실을 하프처럼 걸었고, 앞다리 한 쌍을 낫처럼 쳐들었다. 다리마다 실이 늘어진다
 * 걸음: 네 다리씩 엇갈려 딛는다(왼1·오2·왼3·오4 / 나머지). 한 주기에 몸이 나아가는 거리 = 보폭 ÷ 딛는 비율 (KNIGHT_STRIDE 와 같게).
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다(자세 섞기).
 */
import * as THREE from 'three';
import { type P2, TAU, V, AY, blob, hull, joint, kitMat, lit, mesh, seam, seg, step, strut, taper } from '../formKit';
import { chitin, glowMat } from '../frontierModels';

/** 걸음 값: 보폭(모델 단위, 크기 배율 곱하기 전) · 딛는 비율 */
const GAIT = {
  sl_spinner: { k: 0.78, stride: 0.42, duty: 0.6 },
  sl_webber: { k: 0.9, stride: 0.34, duty: 0.62 },
  sl_cocoon: { k: 1.05, stride: 0.38, duty: 0.62 },
  sl_weaver: { k: 2.0, stride: 0.3, duty: 0.64 },
} as const;
/** 한 주기에 몸이 나아가는 거리 (knightModel KNIGHT_STRIDE 에 넣는 값) */
export const SILLA_STRIDE = Object.fromEntries(Object.entries(GAIT).map(([id, g]) => [id, +(g.k * g.stride / g.duty).toFixed(2)])) as Record<keyof typeof GAIT, number>;

function mats() {
  return {
    /** 검은 갑각 (굽는 단계에서 배는 어둡고 등은 밝게, 마디 줄무늬) */ shell: chitin(0x16151a),
    /** 등판·엄니: 윤기 도는 짙은 갑각 */ plate: kitMat(new THREE.MeshStandardMaterial({ color: 0x2c2933, roughness: 0.26, metalness: 0.4, flatShading: true })),
    /** 마디 관절 */ joint: kitMat(new THREE.MeshStandardMaterial({ color: 0x0b0a0d, roughness: 0.45, metalness: 0.3 })),
    /** 진주빛 신경 (사령관 강조색) */ nerve: glowMat(0xf2ecdc, 2.2),
    /** 신경 마디 구슬 */ node: glowMat(0xf2ecdc, 3.2),
    /** 금빛 신경 (직조충) */ gold: glowMat(0xffe2a0, 3),
    /** 늘어진 실 */ silk: kitMat(new THREE.MeshStandardMaterial({ color: 0xf2ecdc, emissive: 0xe8dcc0, emissiveIntensity: 1.1, roughness: 0.5, transparent: true, opacity: 0.75 })),
    /** 등에 진 실 고치: 두껍게 감긴 비단 (빛을 조금 머금는다) */ cocoon: kitMat(new THREE.MeshStandardMaterial({ color: 0xddd5c2, emissive: 0x5a5444, emissiveIntensity: 0.45, roughness: 0.92, metalness: 0, flatShading: true })),
    /** 배 속 실주머니: 비쳐 보이는 진주빛 */ sac: kitMat(new THREE.MeshStandardMaterial({ color: 0xece2c8, emissive: 0xd9c89a, emissiveIntensity: 0.7, roughness: 0.25, transparent: true, opacity: 0.6, flatShading: true })),
  };
}
type Mats = ReturnType<typeof mats>;

interface SpiderOpt {
  /** 크기 배율 */ k: number;
  /** 엉덩이 높이 (배율 곱하기 전) */ y: number;
  stride: number; duty: number; lift: number;
  /** 발을 벌리는 정도 */ spread: number;
  /** 넓적다리·정강이 길이 (배율 곱하기 전) */ L1: number; L2: number;
  /** 다리 굵기 */ legW: number;
  /** 배: 길이·높이·폭 반지름, 붙는 자리, 기울기(음수 = 뒤가 들린다) */ abd: { len: number; h: number; w: number; x: number; y: number; tilt: number };
  /** 앞다리 한 쌍을 쳐든다 (직조충) */ raise?: boolean;
  /** 머리가슴 폭 배율 */ head?: number;
}
interface Spider {
  /** 몸 틀 (배율 k 가 걸려 있다: 이 안의 좌표는 배율 곱하기 전) */ B: THREE.Group;
  /** 배 틀 (B 안, 기울어져 있다) */ A: THREE.Group;
  /** 배 겉면 점 (배 틀 좌표): 앞뒤 u(-1 꼬리 ~ 1 허리), 둘레 각 a(0 = 등 꼭대기) */ surf: (u: number, a: number, out?: number) => THREE.Vector3;
  /** 배 틀 좌표 → 세계 좌표 */ world: (p: THREE.Vector3) => THREE.Vector3;
  /** 무릎 자리 (세계, 다리 8개) */ knees: THREE.Vector3[];
}

/** 몸통 머리가슴 윤곽 (위에서 본 모양) */
const CE: P2[] = [[0.44, 0], [0.33, 0.2], [0.04, 0.27], [-0.24, 0.19], [-0.3, 0], [-0.24, -0.19], [0.04, -0.27], [0.33, -0.2]];
/** 다리 엉덩이 x · 발 x · 발 z (앞→뒤) */
const HIP_X = [0.3, 0.13, -0.05, -0.2], FOOT_X = [1.12, 0.48, -0.28, -0.98], FOOT_Z = [0.78, 1.06, 1.04, 0.8];

function spider(g: THREE.Group, ph: number, o: SpiderOpt, M: Mats): Spider {
  const k = o.k, walk = ph >= 0 && ph < 1, hw = o.head ?? 1;
  const y = (o.y + (walk ? Math.cos(ph * TAU * 2) * 0.02 : 0)) * k;
  const B = new THREE.Group(); B.position.set(0, y, 0); B.scale.setScalar(k); g.add(B);
  // ── 머리가슴: 깎인 등딱지 + 가운데 홈 + 눈 무리
  const ce = CE.map(([x, z]) => [x, z * hw] as P2);
  B.add(mesh(hull([[ce, -0.11, 0.78], [ce, 0.03, 1], [ce.map(([x, z]) => [x - 0.05, z] as P2), 0.15, 0.6]]), M.shell));
  B.add(mesh(hull([[[[0.24, 0.07], [-0.2, 0.09], [-0.24, 0], [-0.2, -0.09], [0.24, -0.07], [0.3, 0]], 0.13, 1], [[[0.18, 0.04], [-0.16, 0.05], [-0.16, -0.05], [0.18, -0.04]], 0.19, 1]]), M.plate));
  seam(B, V(0.22, 0.2, 0), V(-0.16, 0.2, 0), 0.016, M.nerve);                                          // 등딱지 가운데 신경 줄
  for (const s of [-1, 1]) {
    B.add(lit(new THREE.SphereGeometry(0.048, 8, 6), M.node, 0.42, 0.07, s * 0.065));                   // 큰 앞눈 둘
    B.add(lit(new THREE.OctahedronGeometry(0.026, 0), M.node, 0.37, 0.14, s * 0.05));                    // 작은 눈 넷
    B.add(lit(new THREE.OctahedronGeometry(0.022, 0), M.node, 0.31, 0.15, s * 0.12));
    // 엄니: 굵은 뿌리에서 아래 안쪽으로 휜 송곳
    strut(B, V(0.4, -0.03, s * 0.07), V(0.52, -0.12, s * 0.06), taper(0.05, 0.035), 0.07, M.plate, AY, 0.01);
    strut(B, V(0.52, -0.12, s * 0.06), V(0.5, -0.22, s * 0.02), taper(0.03, 0.006), 0.04, M.joint, V(1, 0, 0), 0.005);
    // 더듬이다리 (짧은 두 마디)
    strut(B, V(0.36, -0.05, s * 0.16), V(0.56, 0.0, s * 0.22), seg(0.03), 0.045, M.shell, AY, 0.008);
    strut(B, V(0.56, 0.0, s * 0.22), V(0.66, -0.12, s * 0.2), taper(0.026, 0.012), 0.04, M.plate, AY, 0.006);
  }
  // ── 허리 + 배
  B.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.16, 8).rotateZ(Math.PI / 2), M.joint, -0.34, 0.02, 0));
  const ab = o.abd;
  const A = new THREE.Group(); A.position.set(ab.x, ab.y, 0); A.rotation.z = ab.tilt; B.add(A);
  A.add(mesh(new THREE.SphereGeometry(1, 16, 10).scale(ab.len, ab.h, ab.w), M.shell));
  const surf = (u: number, a: number, out = 1.0) => {
    const r = Math.sqrt(Math.max(0, 1 - u * u)) * out;
    return V(u * ab.len, Math.cos(a) * ab.h * r, Math.sin(a) * ab.w * r);
  };
  // 등판: 배 위를 덮은 윤기 도는 방패 판 (앞이 넓고 꼬리로 좁아진다)
  const top: THREE.Vector3[] = [];
  for (const u of [0.7, 0.35, 0, -0.35, -0.7]) for (const a of [-0.55, 0, 0.55]) top.push(surf(u, a * (1 - Math.abs(u) * 0.4), 1.03));
  for (const u of [0.7, 0.35, 0, -0.35, -0.7]) top.push(surf(u, 0, 0.9));
  const sh = new THREE.Group(); A.add(sh);
  sh.add(mesh(blob(top.map((p) => p.toArray() as [number, number, number])), M.plate));
  // 신경 무늬: 등 가운데 줄 + 갈래 셋 + 마디 구슬
  const mid = [0.78, 0.4, 0, -0.4, -0.78].map((u) => surf(u, 0, 1.1));
  for (let i = 0; i + 1 < mid.length; i++) seam(A, mid[i], mid[i + 1], 0.022, M.nerve);
  for (const u of [0.4, 0, -0.4]) {
    A.add(lit(new THREE.OctahedronGeometry(0.04, 0), M.node, ...surf(u, 0, 1.12).toArray() as [number, number, number]));
    for (const s of [-1, 1]) seam(A, surf(u, 0, 1.08), surf(u - 0.22, s * 1.05, 1.04), 0.016, M.nerve);
  }
  // 실샘: 꼬리 끝 세 돌기
  for (const [dy, dz] of [[0.04, 0], [-0.03, 0.05], [-0.03, -0.05]]) A.add(mesh(new THREE.ConeGeometry(0.035, 0.12, 5).rotateZ(Math.PI / 2), M.plate, -ab.len - 0.03, dy, dz));
  B.updateMatrixWorld(true);
  const world = (p: THREE.Vector3) => { g.updateMatrixWorld(true); return A.localToWorld(p.clone()).sub(g.getWorldPosition(V(0, 0, 0))); };
  // ── 다리 여덟: 엉덩이 → 짧은 밑마디 → 높이 솟는 넓적다리 → 바깥으로 뻗어 땅을 짚는 정강이
  const knees: THREE.Vector3[] = [];
  const L1 = o.L1 * k, L2 = o.L2 * k, w = o.legW * k;
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const off = ((i + (s > 0 ? 1 : 0)) % 2) * 0.5;
    const hip = V(HIP_X[i] * k, y - 0.02 * k, s * 0.2 * k * hw), out = V(HIP_X[i] * 0.4, 0, s).normalize();
    const cox = hip.clone().addScaledVector(out, 0.12 * k).add(V(0, 0.05 * k, 0));
    let foot: THREE.Vector3;
    if (o.raise && i === 0) {
      // 쳐든 앞다리: 걸음과 상관없이 높이 들어 앞을 겨눈다 (조금씩 까딱인다)
      const bob = walk ? Math.sin(ph * TAU) * 0.04 : 0;
      foot = V((0.95 + bob) * k, y + (0.05 + bob) * k, s * 0.42 * k);
    } else {
      const [dx, up] = step(ph, off, o.stride * k, o.lift * k, o.duty);
      foot = V(FOOT_X[i] * o.spread * k + dx, up, s * FOOT_Z[i] * o.spread * k);
    }
    const knee = joint(cox, foot, L1, L2, V(0, 1, 0).addScaledVector(out, 0.35));
    knees.push(knee);
    strut(g, hip, cox, seg(w * 0.85), w, M.joint, AY, 0.01 * k);
    strut(g, cox, knee, seg(w, 0.8), w * 0.9, M.shell, out, 0.012 * k);                               // 넓적다리 (납작한 판, 위가 두껍다)
    seam(g, cox.clone().lerp(knee, 0.2).addScaledVector(AY, w * 0.9), cox.clone().lerp(knee, 0.85).addScaledVector(AY, w * 0.75), 0.012 * k, M.nerve);
    g.add(lit(new THREE.OctahedronGeometry(w * 0.85, 0), M.node, knee.x, knee.y, knee.z));            // 무릎 신경 구슬
    const ank = knee.clone().lerp(foot, 0.72).addScaledVector(out, 0.04 * k);
    strut(g, knee, ank, taper(w * 0.8, w * 0.5), w * 0.75, M.plate, out, 0.01 * k);                    // 정강이
    strut(g, ank, foot, taper(w * 0.5, w * 0.08), w * 0.55, M.shell, out, 0.006 * k);                  // 발끝 (뾰족)
  }
  return { B, A, surf, world, knees };
}

/** 꼬리에서 땅 쪽으로 늘어진 실 한 올 (땅에는 닿지 않는다: 디딘 발만 땅에 닿아야 걸음 길이를 잰다) */
function dragline(g: THREE.Group, S: Spider, M: Mats, len: number, r: number): void {
  const tip = S.world(S.surf(-1, 0, 1).add(V(-0.1, 0, 0)));
  seam(g, tip, V(tip.x - len, 0.12, 0), r, M.silk);
}

/* ─────────────── 실뜨기 거미 ─────────────── */
function spinner(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), G = GAIT.sl_spinner;
  const S = spider(g, ph, {
    k: G.k, y: 0.6, stride: G.stride, duty: G.duty, lift: 0.16, spread: 1.08, L1: 0.98, L2: 0.96, legW: 0.06,
    abd: { len: 0.46, h: 0.3, w: 0.3, x: -0.74, y: 0.1, tilt: 0.12 },
  }, M);
  dragline(g, S, M, 0.1, 0.012);
  return g;
}

/* ─────────────── 거미줄 사수 ─────────────── */
function webber(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), G = GAIT.sl_webber;
  const S = spider(g, ph, {
    k: G.k, y: 0.6, stride: G.stride, duty: G.duty, lift: 0.14, spread: 0.95, L1: 0.7, L2: 0.82, legW: 0.065,
    abd: { len: 0.72, h: 0.56, w: 0.56, x: -0.98, y: 0.3, tilt: -0.42 },
  }, M);
  // 배 속 실주머니: 옆구리로 비쳐 보이는 진주빛 주머니 둘
  for (const s of [-1, 1]) for (const [u, a] of [[0.35, 1.25], [0, 1.4], [-0.35, 1.25]]) {
    const p = S.surf(u, s * a, 0.98);
    S.A.add(lit(new THREE.SphereGeometry(1, 8, 6).scale(0.12, 0.08, 0.06), M.sac, p.x, p.y, p.z));
  }
  // 실샘 꼬리: 배 끝에서 등 위로 휘어 올라 앞을 겨눈다 (전갈 꼬리처럼 세 마디)
  const p0 = S.surf(-0.96, 0, 0.9), p1 = V(-0.86, 0.72, 0), p2 = V(-0.36, 0.98, 0), p3 = V(0.12, 0.95, 0);
  const segs: Array<[THREE.Vector3, THREE.Vector3, number, number]> = [[p0, p1, 0.13, 0.1], [p1, p2, 0.1, 0.08], [p2, p3, 0.08, 0.07]];
  for (const [a, b, r0, r1] of segs) {
    strut(S.A, a, b, taper(r0, r1), r0 * 1.6, M.plate, V(0, 0, 1).cross(b.clone().sub(a)).normalize(), 0.012);
    S.A.add(lit(new THREE.OctahedronGeometry(r1 * 0.55, 0), M.node, b.x, b.y + r1 * 0.9, b.z));
  }
  seam(S.A, p0.clone().lerp(p1, 0.2).add(V(0.06, 0, 0)), p2.clone().add(V(0, 0.08, 0)), 0.016, M.nerve);
  // 꼬리 끝 노즐: 테두리 고리 + 맺힌 실 뭉치
  S.A.add(mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.12, 8).rotateZ(-Math.PI / 2 - 0.1), M.joint, p3.x + 0.04, p3.y, 0));
  S.A.add(lit(new THREE.TorusGeometry(0.085, 0.02, 4, 10).rotateY(Math.PI / 2), M.node, p3.x + 0.1, p3.y, 0));
  S.A.add(lit(new THREE.IcosahedronGeometry(0.14, 0), M.sac, p3.x + 0.22, p3.y + 0.02, 0));
  S.A.add(lit(new THREE.OctahedronGeometry(0.07, 0), M.node, p3.x + 0.22, p3.y + 0.02, 0));
  dragline(g, S, M, 0.08, 0.012);
  return g;
}

/* ─────────────── 고치 수호충 ─────────────── */
/** 둥글고 낮은 거미가 등에 커다란 실 고치를 짊어졌다. 고치는 감긴 실 띠로 묶여 배에 매달렸고, 실 사이 틈으로 속의 진주빛이 샌다.
 *  앞다리 한 쌍은 갈고리처럼 앞으로 내밀어 적을 붙잡는다 */
function cocoonBug(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), G = GAIT.sl_cocoon;
  const S = spider(g, ph, {
    k: G.k, y: 0.62, stride: G.stride, duty: G.duty, lift: 0.12, spread: 1.0, L1: 0.72, L2: 0.82, legW: 0.08, raise: true, head: 1.15,
    abd: { len: 0.6, h: 0.48, w: 0.58, x: -0.84, y: 0.18, tilt: -0.08 },
  }, M);
  // 고치: 울퉁불퉁한 비단 덩어리 (배 위로 높이 솟고 뒤로 늘어진다)
  const C = new THREE.Group(); C.position.set(-0.1, 0.68, 0); C.rotation.z = -0.22; S.A.add(C);
  const pts: Array<[number, number, number]> = [];
  for (let i = 0; i < 28; i++) {
    const t = (i + 0.5) / 28, a = i * 2.399, yy = 1 - 2 * t, r = Math.sqrt(1 - yy * yy) * (1 + 0.08 * Math.sin(i * 3.1));
    pts.push([yy * 0.7, Math.sin(a) * r * 0.52, Math.cos(a) * r * 0.54]);
  }
  C.add(mesh(blob(pts), M.cocoon));
  // 감긴 실 띠: 고치를 가로로 비스듬히 두른 고리 넷
  [[-0.38, 0.62, 0.3], [-0.12, 0.92, -0.2], [0.14, 0.94, 0.25], [0.38, 0.66, -0.3]].forEach(([x, k2, tw]) => {
    const o = mesh(new THREE.TorusGeometry(1, 0.06, 4, 14).scale(0.55 * k2, 0.53 * k2, 1), M.cocoon, x, 0, 0); o.rotation.set(tw, Math.PI / 2, 0); C.add(o);
  });
  // 실 사이 틈으로 새는 속빛
  for (const [x, a] of [[-0.25, 0.9], [0.02, -0.7], [0.26, 0.3]]) {
    const o = lit(new THREE.BoxGeometry(0.18, 0.03, 0.03), M.node, x, Math.cos(a) * 0.52, Math.sin(a) * 0.53); o.rotation.x = a; C.add(o);
  }
  // 고치를 배에 묶은 실: 양옆으로 넷
  for (const s of [-1, 1]) for (const u of [0.4, -0.45]) seam(S.A, S.surf(u, s * 1.2, 1.0), V(-0.1 + u * 0.5, 0.62, s * 0.44), 0.016, M.silk);
  dragline(g, S, M, 0.06, 0.014);
  return g;
}

/* ─────────────── 거대 직조충 ─────────────── */
function weaver(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(), G = GAIT.sl_weaver;
  const S = spider(g, ph, {
    k: G.k, y: 0.82, stride: G.stride, duty: G.duty, lift: 0.12, spread: 1.0, L1: 0.86, L2: 1.0, legW: 0.07, raise: true, head: 1.12,
    abd: { len: 0.78, h: 0.58, w: 0.64, x: -0.95, y: 0.22, tilt: -0.14 },
  }, M);
  // 금빛 눈 왕관 (머리가슴 위 큰 눈 둘 위로)
  for (const s of [-1, 1]) S.B.add(lit(new THREE.OctahedronGeometry(0.035, 0), M.gold, 0.25, 0.2, s * 0.08));
  // 등의 베틀: 배 앞쪽에서 솟아 뒤로 휜 두 뿔(세 마디), 두 뿔 사이에 가로로 걸린 금빛 신경 실 넷, 뿔 마디마다 금빛 구슬
  const horn = (s: number) => [S.surf(0.3, s * 0.5, 0.97), V(0.12, 0.95, s * 0.44), V(-0.12, 1.22, s * 0.4), V(-0.5, 1.34, s * 0.3)];
  const H = [horn(1), horn(-1)];
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? 1 : -1, P = H[i];
    strut(S.A, P[0], P[1], taper(0.075, 0.055), 0.09, M.plate, V(0, 0, s), 0.01);
    strut(S.A, P[1], P[2], taper(0.055, 0.035), 0.07, M.plate, V(0, 0, s), 0.008);
    strut(S.A, P[2], P[3], taper(0.035, 0.006), 0.05, M.plate, V(0, 0, s), 0.006);
    for (const q of [P[1], P[2]]) S.A.add(lit(new THREE.OctahedronGeometry(0.045, 0), M.gold, q.x, q.y, q.z));
  }
  const at = (P: THREE.Vector3[], t: number) => { const f = t * 3, j = Math.min(2, Math.floor(f)); return P[j].clone().lerp(P[j + 1], f - j); };
  for (const t of [0.42, 0.58, 0.74, 0.88]) seam(S.A, at(H[0], t), at(H[1], t), 0.014, M.gold);
  // 하프 줄을 등의 신경 줄로 내려 잇는 세로 실 둘
  for (const s of [-1, 1]) seam(S.A, at(H[s > 0 ? 0 : 1], 0.5).lerp(at(H[s > 0 ? 1 : 0], 0.5), 0.3), S.surf(-0.1, s * 0.25, 1.08), 0.012, M.gold);
  // 다리마다 늘어진 실: 무릎에서 땅 가까이까지
  S.knees.forEach((kn, i) => { if (i >= 2 && i % 2 === 0) seam(g, kn, V(kn.x * 1.08, 0.3, kn.z * 1.12), 0.018, M.silk); });
  dragline(g, S, M, 0.15, 0.02);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { sl_spinner: spinner, sl_webber: webber, sl_cocoon: cocoonBug, sl_weaver: weaver };
