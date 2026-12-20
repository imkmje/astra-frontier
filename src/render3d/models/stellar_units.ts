/**
 * 항성 기원 병력 다시 지음: 헬리아(태양 집광) · 아스테르(궤도 함선의 별 관측·호위) · 녹스(가려진 해).
 * 같은 사령관 병력끼리는 재질·빛 색·장식을 함께 쓰고, 역할은 위에서 본 실루엣으로 갈린다.
 *  - 헬리아: 상아 도자기 장갑 · 닦은 금 · 거울판과 렌즈로 햇빛을 모은다 (금빛 백색광)
 *     hel_ray 광선 소총병: 가벼운 상아 갑옷 사람, 등 뒤 부채꼴 집광 거울, 접시 거울을 단 집광 소총
 *     hel_skiff 태양 범선: 가늘고 긴 선체 + 양옆 날개 부낭(세동선), 휘어진 거울 돛 한 장, 뱃머리 렌즈포
 *  - 아스테르: 낡은 함선의 짙은 남회색 선체 · 바랜 크림 도장 · 놋쇠 · 산호빛 등 · 별 지도(별점과 별자리 줄)
 *     ast_warden 갑판 방패병: 앞을 반달로 감싼 함선 격벽 방패(별자리를 새긴), 가운데 둥근 해치, 방패 틈의 쌍포
 *     ast_spotter 탄착 관측기: 떠 있는 망원경 몸통 + 혼천의 고리 둘 + 양옆 덕트 날개 + 별 표시 꼬리 날개
 *     ast_mortar 함상 박격포: 팔각 부양 갑판 위 눈금 회전대, 굵고 짧은 박격포, 뒤 포탄 걸이, 옆 거리 측정 망원경
 *  - 녹스: 흑요석과 주황 테두리 빛
 *     nox_corona 코로나 포: 떠 있는 초승달 받침 둘이 받쳐 든 검은 해(개기 일식), 테두리에서 일렁이는 코로나 불길, 다이아몬드 반지 빛점
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수가 같다(자세 섞기).
 */
import * as THREE from 'three';
import { AX, AZ, TAU, V, aim, cut, facePlate, hotMat, hull, joint, kitMat, lit, mesh, prism, ring, rod, seam, seg, step, strut, type P2 } from '../formKit';
import { hullX, slab } from '../shapeKit';

const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  kitMat(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));

/* ═════════════════════ 공용: 사람 다리 ═════════════════════ */
interface Legs {
  hipY: number; hipZ: number; footZ: number; L1: number; L2: number; w: number;
  stride: number; duty: number; lift: number;
  thigh: THREE.Material; shin: THREE.Material; boot: THREE.Material; knee: THREE.Material;
  boot3: [number, number, number];
}
function legs(g: THREE.Object3D, ph: number, s: Legs): void {
  const [bl, bw, bh] = s.boot3;
  for (const k of [-1, 1]) {
    const [dx, up] = step(ph, k > 0 ? 0 : 0.5, s.stride, s.lift, s.duty);
    const hip = V(-0.02, s.hipY, k * s.hipZ), foot = V(0.03 + dx, up, k * s.footZ);
    const ankle = foot.clone().add(V(-0.03, bh * 0.95, 0));
    const knee = joint(hip, ankle, s.L1, s.L2, AX);
    const [t0, t1] = cut(hip, knee, 0.02);
    strut(g, t0, t1, seg(s.w), s.w * 1.8, s.thigh, AX);
    const [s0, s1] = cut(knee, ankle, 0.02);
    strut(g, s0, s1, seg(s.w * 0.82, 0.8), s.w * 1.5, s.shin, AX);
    g.add(mesh(new THREE.OctahedronGeometry(s.w * 0.95, 0).scale(1.1, 1, 0.9), s.knee, knee.x + s.w * 0.45, knee.y, knee.z));
    const ft = mesh(prism([[bl * 0.62, 0], [bl * 0.5, bh * 0.55], [bl * 0.12, bh], [-bl * 0.38, bh * 0.95], [-bl * 0.38, 0]], bw, 0.02), s.boot, foot.x, foot.y, foot.z);
    ft.rotation.z = -up * 0.8; g.add(ft);
  }
}
/** 팔 두 마디 + 손 */
function arm(g: THREE.Object3D, S: THREE.Vector3, H: THREE.Vector3, L1: number, L2: number, pole: THREE.Vector3, w: number, upper: THREE.Material, lower: THREE.Material, hand: THREE.Material): void {
  const el = joint(S, H, L1, L2, pole);
  const [a0, a1] = cut(S, el, 0.015);
  strut(g, a0, a1, seg(w), w * 1.7, upper, AZ);
  const [b0, b1] = cut(el, H, 0.015);
  strut(g, b0, b1, seg(w * 0.9, 0.85), w * 1.6, lower, AZ);
  g.add(mesh(new THREE.OctahedronGeometry(0.06, 0).scale(1.2, 0.9, 0.9), hand, H.x, H.y, H.z));
}
/** 위에서 본 호(arc) 띠 윤곽: 가운데 (cx,0), 반지름 r0~r1, 각도 ±a (앞 +x 기준) */
function arcBand(cx: number, r0: number, r1: number, a: number, n = 10): P2[] {
  const out: P2[] = [], inn: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = -a + (2 * a * i) / n; out.push([cx + Math.cos(t) * r1, Math.sin(t) * r1]); inn.push([cx + Math.cos(t) * r0, Math.sin(t) * r0]); }
  return [...out, ...inn.reverse()];
}
/** 옆 윤곽(반지름 r, 높이 y)을 돌린 몸을 x 축으로 눕힌다 (y → +x) */
const latheX = (prof: P2[], seg = 12) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg).rotateZ(-Math.PI / 2);

/* ═════════════════════ 헬리아: 태양 집광 ═════════════════════ */
function helMats() {
  return {
    ivory: std(0xf1e8d0, 0.34, 0.3),
    ivory2: std(0xd9ccab, 0.45, 0.35, { flatShading: true }),
    gold: std(0xdcae52, 0.22, 1, { emissive: 0x5a3a08, emissiveIntensity: 0.4 }),
    dark: std(0x4e4434, 0.5, 0.75),
    mirror: std(0xffe2a0, 0.25, 0.9, { emissive: 0x8a6420, emissiveIntensity: 0.55, side: THREE.DoubleSide }),
    sail: std(0xffe9b0, 0.12, 0.85, { emissive: 0xffb840, emissiveIntensity: 0.45, side: THREE.DoubleSide }),
    lens: std(0xfff6d8, 0.05, 0.2, { emissive: 0xffe28a, emissiveIntensity: 1.5 }),
    sun: hotMat(0xffd36a, 2.4),
    white: hotMat(0xfff4dc, 3),
  };
}

/** 광선 소총병: 가벼운 상아 갑옷, 등 뒤 부채꼴 집광 거울, 접시 거울을 단 집광 소총 */
function ray(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = helMats();
  const walk = ph >= 0 && ph < 1;
  const bob = walk ? 0.03 * Math.cos(ph * TAU * 2) : 0, sway = walk ? Math.sin(ph * TAU) : 0;
  const hipY = 0.96 + bob;
  legs(g, ph, { hipY: hipY - 0.04, hipZ: 0.11, footZ: 0.13, L1: 0.46, L2: 0.45, w: 0.06, stride: 0.76, duty: 0.6, lift: 0.15,
    thigh: M.ivory, shin: M.ivory, boot: M.gold, knee: M.gold, boot3: [0.28, 0.11, 0.1] });
  const up = new THREE.Group(); up.position.set(0, hipY, 0); up.rotation.set(sway * 0.04, sway * 0.07, -0.05); g.add(up);
  // 골반·허리: 짙은 속옷 위 금빛 허리띠
  const PEL: P2[] = [[0.11, 0], [0.05, 0.15], [-0.11, 0.14], [-0.13, 0], [-0.11, -0.14], [0.05, -0.15]];
  up.add(mesh(hull([[PEL, -0.08, 0.8], [PEL, 0.08, 1]]), M.dark));
  up.add(mesh(hull([[PEL, 0.1, 0.95], [PEL, 0.16, 1]]), M.gold));
  up.add(mesh(hull([[PEL, 0.16, 0.8], [PEL, 0.32, 0.85]]), M.dark));
  // 가슴: 앞으로 비스듬한 상아 흉갑, 가운데 작은 태양 문장
  const CH: P2[] = [[0.16, 0], [0.11, 0.16], [-0.07, 0.19], [-0.15, 0.09], [-0.15, -0.09], [-0.07, -0.19], [0.11, -0.16]];
  up.add(mesh(hull([[CH, 0.3, 0.78], [CH, 0.48, 1.04], [CH, 0.64, 0.92], [CH, 0.72, 0.6]]), M.ivory));
  up.add(lit(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10).rotateZ(Math.PI / 2), M.sun, 0.17, 0.5, 0));
  up.add(mesh(new THREE.TorusGeometry(0.07, 0.012, 3, 10).rotateY(Math.PI / 2), M.gold, 0.172, 0.5, 0));
  // 어깨판: 금테 두른 상아 조개꼴
  for (const s of [-1, 1]) {
    const pd = mesh(hull([[[[0.11, 0], [0.02, 0.09], [-0.11, 0.07], [-0.11, -0.06], [0.04, -0.08]], 0, 1], [[[0.07, 0], [0, 0.05], [-0.07, 0.04], [-0.07, -0.03]], 0.08, 1]]), M.ivory2, 0, 0.69, s * 0.25);
    pd.rotation.x = -s * 0.4; up.add(pd);
  }
  // 머리: 매끈한 상아 투구 + 금빛 햇빛 가리개(빛나는 눈 띠) + 앞뒤로 긴 볏
  up.add(mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.1, 8), M.dark, 0.01, 0.78, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 12, 9).scale(0.15, 0.15, 0.125), M.ivory, 0.0, 0.92, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 10, 5, Math.PI - 0.95, 1.9, 1.15, 0.6).scale(0.158, 0.158, 0.132), M.lens, 0.005, 0.92, 0));
  up.add(mesh(prism([[0.12, 0.0], [0.02, 0.07], [-0.18, 0.04], [-0.2, -0.04], [-0.1, -0.02]], 0.03, 0.01), M.gold, 0, 1.03, 0));
  // 등 뒤 집광 거울: 금빛 축 둘레로 부채처럼 펼친 거울 꽃잎 다섯, 가운데 태양 구슬
  const fan = new THREE.Group(); fan.position.set(-0.2, 0.62, 0); fan.rotation.z = 0.55; up.add(fan);
  const PET: P2[] = [[0, -0.025], [0.06, -0.045], [0.34, -0.03], [0.38, 0], [0.34, 0.03], [0.06, 0.045], [0, 0.025]];
  for (let k = 0; k < 5; k++) {
    const a = -1.15 + k * 0.575;                     // 아래 왼쪽 ~ 아래 오른쪽까지 위로 반원
    const p = new THREE.Group(); p.rotation.x = a; fan.add(p);
    p.add(mesh(facePlate(PET.map(([u, v]) => [v, u] as P2), 0.02, 0.006), M.mirror, -0.02, 0.06, 0));
    p.add(mesh(new THREE.BoxGeometry(0.012, 0.36, 0.012), M.gold, -0.035, 0.24, 0));
  }
  fan.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10).rotateZ(Math.PI / 2), M.gold, 0, 0, 0));
  fan.add(lit(new THREE.SphereGeometry(0.05, 8, 6), M.sun, -0.035, 0, 0));
  // 집광 소총: 상아 몸통 · 금빛 윗덮개 · 뒤의 접시 거울(앞을 본다) · 렌즈 고리 셋 · 빛나는 끝 렌즈
  const gy = 1.28 + bob * 0.6, gz = 0.08;
  const gun = new THREE.Group(); gun.position.set(0.1, gy, gz); g.add(gun);
  gun.add(mesh(prism([[-0.1, -0.02], [0.18, -0.06], [0.6, -0.04], [0.64, 0.03], [0.36, 0.07], [0.04, 0.07], [-0.1, 0.04]], 0.075, 0.015), M.ivory));
  gun.add(mesh(prism([[0.04, 0.06], [0.48, 0.06], [0.42, 0.1], [0.1, 0.1]], 0.05, 0.01), M.gold));
  gun.add(mesh(prism([[-0.08, 0.04], [-0.08, -0.02], [-0.36, -0.08], [-0.4, 0.0], [-0.26, 0.05]], 0.055, 0.012), M.ivory2));
  gun.add(mesh(prism([[0.14, -0.04], [0.24, -0.04], [0.2, -0.15], [0.13, -0.15]], 0.045, 0.01), M.dark));
  gun.add(mesh(latheX([[0.02, 0], [0.07, 0.02], [0.13, 0.07], [0.15, 0.1], [0.14, 0.1], [0.06, 0.04]], 12), M.mirror, 0.54, 0.02, 0));   // 접시 거울
  gun.add(mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.5, 8).rotateZ(-Math.PI / 2), M.dark, 0.86, 0.02, 0));
  for (const x of [0.74, 0.92, 1.08]) ring(gun, V(x, 0.02, 0), AX, x > 1 ? 0.042 : 0.05, M.gold, 0.012, 10);
  gun.add(lit(new THREE.SphereGeometry(0.04, 8, 6).scale(0.6, 1, 1), M.white, 1.13, 0.02, 0));
  // 팔
  up.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const S = up.localToWorld(V(-0.01, 0.64, s * 0.24));
    const hand = s > 0 ? V(0.3, gy - 0.07, gz) : V(0.52, gy - 0.03, gz - 0.02);
    arm(g, S, hand, 0.33, 0.35, V(-0.4, -1, s * 0.6), 0.05, M.ivory, M.ivory2, M.dark);
  }
  return g;
}

/** 태양 범선: 가늘고 긴 상아 선체 + 양옆 날개 부낭, 휘어진 거울 돛, 뱃머리 렌즈포 */
function skiff(_ph: number): THREE.Group {
  const g = new THREE.Group(); const M = helMats();
  const y = 0.8;
  // 선체: 뱃머리가 뾰족한 용골꼴 (앞에서 본 윤곽을 x 축 따라 늘인다)
  const KP: P2[] = [[0, -0.5], [0.42, -0.25], [0.7, 0.1], [0.62, 0.3], [-0.62, 0.3], [-0.7, 0.1], [-0.42, -0.25]];
  g.add(mesh(hullX([[KP, 4.1, 0.06, 0.15], [KP, 3.0, 0.5], [KP, 0.6, 1], [KP, -2.3, 0.95], [KP, -3.5, 0.72, 0.03]]), M.ivory, 0, y, 0));
  // 갑판: 금빛 뱃전 줄 · 짙은 갑판 판 · 뒤쪽 렌즈 조종석
  for (const s of [-1, 1]) strut(g, V(3.6, y + 0.27, s * 0.08), V(0.6, y + 0.32, s * 0.66), [[0, 0.04], [1, 0.04], [1, -0.04], [0, -0.04]], 0.05, M.gold, AZ.clone().multiplyScalar(s));
  for (const s of [-1, 1]) strut(g, V(0.6, y + 0.32, s * 0.66), V(-3.4, y + 0.28, s * 0.5), [[0, 0.04], [1, 0.04], [1, -0.04], [0, -0.04]], 0.05, M.gold, AZ.clone().multiplyScalar(s));
  g.add(mesh(slab([[2.6, 0], [0.8, 0.5], [-3.0, 0.4], [-3.0, -0.4], [0.8, -0.5]], 0.06), M.dark, 0, y + 0.28, 0));
  g.add(mesh(hullX([[[[0.32, 0], [0.22, 0.2], [0, 0.26], [-0.22, 0.2], [-0.32, 0]], -1.6, 1], [[[0.36, 0], [0.24, 0.24], [0, 0.32], [-0.24, 0.24], [-0.36, 0]], -2.4, 1], [[[0.28, 0], [0, 0.18], [-0.28, 0]], -2.9, 1]]), M.lens, 0, y + 0.32, 0));
  // 날개 부낭 둘: 가는 금빛 부낭을 위로 휜 팔 둘이 잇는다. 아래에 빛 띠
  const FP: P2[] = [[0, -0.16], [0.16, 0], [0.12, 0.1], [-0.12, 0.1], [-0.16, 0]];
  for (const s of [-1, 1]) {
    const fz = s * 2.05;
    g.add(mesh(hullX([[FP, 2.3, 0.1], [FP, 1.4, 1], [FP, -1.6, 0.9], [FP, -2.5, 0.2]]), M.gold, 0, y - 0.05, fz));
    g.add(lit(new THREE.BoxGeometry(3.2, 0.03, 0.12), M.sun, -0.1, y - 0.2, fz));
    for (const ax of [1.0, -1.3]) {
      const a = V(ax, y + 0.2, s * 0.6), m = V(ax - 0.15, y + 0.62, s * 1.3), b = V(ax - 0.25, y + 0.05, fz);
      strut(g, a, m, [[0, 0.06], [1, 0.05], [1, -0.05], [0, -0.06]], 0.09, M.ivory2, V(0, 1, 0));
      strut(g, m, b, [[0, 0.05], [1, 0.04], [1, -0.04], [0, -0.05]], 0.08, M.ivory2, V(0, 1, 0));
    }
  }
  g.add(lit(new THREE.BoxGeometry(5.2, 0.04, 0.4), M.sun, 0.2, y - 0.46, 0));
  // 돛대 · 휘어진 거울 돛 (뒤로 젖힌 큰 세모, 뒷전이 부풀어 휜다) · 금빛 돛살 · 앞 작은 돛
  const mast0 = V(0.5, y + 0.3, 0), mastT = V(-0.1, y + 4.25, 0);
  rod(g, mast0, mastT, 0.06, 0.04, M.gold, 6);
  const sailPts: P2[] = [[0.45, 0.35], [0.3, 1.4], [0.12, 2.6], [-0.05, 3.8], [-0.7, 3.1], [-1.5, 2.2], [-2.2, 1.3], [-2.75, 0.45]];
  const sl = mesh(prism(sailPts, 0.04, 0.012), M.sail, 0, y, 0.05); sl.rotation.y = 0.12; g.add(sl);
  for (const [a, b] of [[[0.38, 1.0], [-1.95, 1.0]], [[0.22, 2.0], [-1.25, 2.0]], [[0.06, 3.0], [-0.55, 3.0]]] as Array<[P2, P2]>) {
    const o = mesh(new THREE.BoxGeometry(a[0] - b[0], 0.035, 0.07), M.gold, (a[0] + b[0]) / 2, y + a[1], 0.05); o.rotation.y = 0.12; g.add(o);
  }
  strut(g, V(-2.7, y + 0.4, 0.3), V(0.45, y + 0.36, 0), [[0, 0.03], [1, 0.03], [1, -0.03], [0, -0.03]], 0.05, M.gold, V(0, 1, 0));   // 아래 활대
  const jib = mesh(prism([[0.55, 0.45], [3.2, 0.42], [0.2, 3.3]], 0.03, 0.01), M.sail, 0, y, -0.05); jib.rotation.y = -0.1; g.add(jib);
  // 돛대 꼭대기 태양 구슬과 금빛 고리
  g.add(lit(new THREE.SphereGeometry(0.17, 10, 8), M.sun, mastT.x, mastT.y + 0.12, 0));
  ring(g, V(mastT.x, mastT.y + 0.12, 0), AX, 0.28, M.gold, 0.025, 14);
  // 뱃머리 렌즈포: 짧은 받침 위 집광 통, 렌즈 고리, 빛나는 끝
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.22, 8), M.gold, 2.4, y + 0.42, 0));
  g.add(mesh(latheX([[0.1, 0], [0.2, 0.15], [0.17, 0.7], [0.1, 1.4], [0.12, 1.6], [0.05, 1.62]], 10), M.ivory, 2.3, y + 0.62, 0));
  for (const x of [3.0, 3.45]) ring(g, V(x, y + 0.62, 0), AX, 0.2, M.gold, 0.03, 12);
  g.add(lit(new THREE.SphereGeometry(0.1, 8, 6).scale(0.6, 1, 1), M.white, 3.93, y + 0.62, 0));
  return g;
}

/* ═════════════════════ 아스테르: 궤도 함선의 별 관측·호위 ═════════════════════ */
function astMats() {
  return {
    hull: std(0x3e4a5e, 0.55, 0.6, { flatShading: true }),
    deck: std(0xd8cab0, 0.62, 0.25),
    brass: std(0xbc8a4c, 0.3, 1, { emissive: 0x3a2008, emissiveIntensity: 0.3 }),
    iron: std(0x2a303a, 0.5, 0.8),
    coral: hotMat(0xff7b54, 2.4),
    star: hotMat(0xfff0d8, 2.8),
    chart: hotMat(0xffb08a, 1.3),
    lens: std(0xd8ecff, 0.05, 0.3, { emissive: 0x9fc8ff, emissiveIntensity: 1.3 }),
  };
}
type AM = ReturnType<typeof astMats>;
/** 별자리: 점(별)과 그 사이를 잇는 가는 빛줄. pts 는 실제 자리 */
function constellation(g: THREE.Object3D, M: AM, pts: THREE.Vector3[], r: number): void {
  pts.forEach((p, i) => {
    g.add(lit(new THREE.OctahedronGeometry(r * (i % 3 === 0 ? 1.4 : 1), 0), M.star, p.x, p.y, p.z));
    if (i > 0) seam(g, pts[i - 1], p, r * 0.3, M.chart);
  });
}

/** 갑판 방패병: 앞을 반달로 감싼 함선 격벽 방패 + 뒤의 낮은 부양 몸통 */
function warden(_ph: number): THREE.Group {
  const g = new THREE.Group(); const M = astMats();
  const s = new THREE.Group(); s.scale.setScalar(1.5); g.add(s);
  const y0 = 0.55;
  // 방패: 짙은 선체 판 + 앞에 덧댄 크림 도장 판 + 위아래 놋쇠 테. 위에서 보면 앞을 감싼 반달
  const C = -0.9, A = 1.0;
  s.add(mesh(slab(arcBand(C, 2.72, 3.1, A, 12), 2.9), M.hull, 0, y0, 0));
  s.add(mesh(slab(arcBand(C, 3.08, 3.18, A * 0.94, 12), 2.5), M.deck, 0, y0 + 0.2, 0));
  for (const h of [y0 - 0.02, y0 + 2.8]) s.add(mesh(slab(arcBand(C, 2.68, 3.22, A + 0.02, 12), 0.14), M.brass, 0, h, 0));
  // 방패 가운데 위로 솟은 함수(艦首) 볏
  s.add(mesh(facePlate([[0.5, 0], [0.32, 0.55], [0, 0.75], [-0.32, 0.55], [-0.5, 0]], 0.3), M.hull, C + 2.9, y0 + 2.9, 0));
  s.add(lit(new THREE.OctahedronGeometry(0.1, 0), M.coral, C + 3.07, y0 + 3.25, 0));
  // 둥근 해치: 놋쇠 고리 + 산호빛 창, 볼트 여섯
  const hx = C + 3.2, hy = y0 + 1.45;
  ring(s, V(hx, hy, 0), AX, 0.5, M.brass, 0.08, 14);
  s.add(lit(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 14).rotateZ(Math.PI / 2), M.coral, hx - 0.02, hy, 0));
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; s.add(mesh(new THREE.OctahedronGeometry(0.06, 0), M.brass, hx + 0.03, hy + Math.cos(a) * 0.64, Math.sin(a) * 0.64)); }
  // 방패 겉면의 별자리 (양쪽 날개 판에 하나씩)
  const onShield = (t: number, h: number) => V(C + Math.cos(t) * 3.2, y0 + h, Math.sin(t) * 3.2);
  constellation(s, M, [onShield(0.35, 2.2), onShield(0.5, 1.8), onShield(0.62, 2.3), onShield(0.78, 1.6), onShield(0.84, 0.8)], 0.06);
  constellation(s, M, [onShield(-0.4, 0.7), onShield(-0.55, 1.3), onShield(-0.7, 1.1), onShield(-0.62, 2.0), onShield(-0.85, 2.4)], 0.06);
  // 방패 틈으로 내민 쌍포
  for (const z of [-0.95, 0.95]) {
    const a = Math.atan2(z, 3.0);
    s.add(mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.2, 8).rotateZ(-Math.PI / 2), M.iron, C + Math.cos(a) * 3.0 + 0.2, y0 + 0.75, z));
    s.add(mesh(new THREE.TorusGeometry(0.2, 0.05, 4, 10).rotateY(Math.PI / 2), M.brass, C + Math.cos(a) * 3.1, y0 + 0.75, z));
    s.add(lit(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8).rotateZ(Math.PI / 2), M.coral, C + Math.cos(a) * 3.0 + 0.81, y0 + 0.75, z));
  }
  // 몸통: 방패 뒤의 낮은 팔각 부양 몸 (짙은 선체 아래 · 크림 갑판 위 · 놋쇠 난간)
  const O8 = Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) / 8 * TAU; return [Math.cos(a) * 1.25, Math.sin(a) * 1.25] as P2; });
  s.add(mesh(hull([[O8, y0 + 0.05, 0.7], [O8, y0 + 0.6, 1], [O8, y0 + 0.95, 0.95]]), M.hull, C - 0.2, 0, 0));
  s.add(mesh(hull([[O8, y0 + 0.95, 0.9], [O8, y0 + 1.15, 0.78]]), M.deck, C - 0.2, 0, 0));
  for (let i = 0; i < 8; i++) {
    const [x0, z0] = O8[i], [x1, z1] = O8[(i + 1) % 8];
    seam(s, V(C - 0.2 + x0 * 0.92, y0 + 1.2, z0 * 0.92), V(C - 0.2 + x1 * 0.92, y0 + 1.2, z1 * 0.92), 0.04, M.brass);
  }
  // 등의 항해등 돛대 (별 관측 표지)
  rod(s, V(C - 0.9, y0 + 1.1, 0), V(C - 1.0, y0 + 2.6, 0), 0.05, 0.035, M.brass, 6);
  s.add(lit(new THREE.OctahedronGeometry(0.13, 0), M.star, C - 1.0, y0 + 2.72, 0));
  ring(s, V(C - 1.0, y0 + 2.72, 0), V(0, 1, 0), 0.22, M.brass, 0.02, 12);
  // 부양: 몸 아래 빛 고리 · 방패 아래 빛 띠
  s.add(lit(new THREE.TorusGeometry(0.85, 0.06, 4, 18).rotateX(Math.PI / 2), M.coral, C - 0.2, y0 - 0.12, 0));
  s.add(mesh(new THREE.ConeGeometry(0.7, 0.45, 8).rotateX(Math.PI), M.iron, C - 0.2, y0 - 0.15, 0));
  s.add(lit(slab(arcBand(C, 2.8, 3.0, A * 0.9, 10), 0.05), M.coral, 0, y0 - 0.12, 0));
  return g;
}

/** 탄착 관측기: 떠 있는 망원경 몸통 + 혼천의 고리 둘 + 양옆 덕트 날개 + 별 표시 꼬리 날개 */
function spotter(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = astMats();
  const s = new THREE.Group(); s.scale.setScalar(1.75); g.add(s);
  const y = 0.62;
  const spin = ph >= 0 && ph < 1 ? ph * TAU / 3 : 0;
  // 망원경 몸통: 뒤가 둥근 짙은 통, 앞으로 갈수록 넓어지는 놋쇠 경통
  s.add(mesh(latheX([[0.0, -0.42], [0.12, -0.4], [0.17, -0.3], [0.18, 0.05], [0.2, 0.15], [0.24, 0.42], [0.24, 0.5], [0.2, 0.5]], 12), M.hull, 0, y, 0));
  for (const x of [-0.12, 0.16, 0.44]) ring(s, V(x, y, 0), AX, x > 0.3 ? 0.245 : 0.2, M.brass, 0.025, 12);
  s.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14).rotateZ(Math.PI / 2), M.lens, 0.49, y, 0));
  s.add(lit(new THREE.SphereGeometry(0.06, 8, 6), M.star, 0.5, y, 0));
  // 혼천의 고리 둘: 몸통을 엇갈려 감싸고 천천히 돈다 (한 주기에 1/3 바퀴)
  const arm1 = new THREE.Group(); arm1.position.set(-0.02, y, 0); arm1.rotation.set(spin, 0, 0.5); s.add(arm1);
  arm1.add(mesh(new THREE.TorusGeometry(0.36, 0.018, 3, 20), M.brass));
  const arm2 = new THREE.Group(); arm2.position.set(-0.02, y, 0); arm2.rotation.set(Math.PI / 2, -spin, 0); s.add(arm2);
  arm2.add(mesh(new THREE.TorusGeometry(0.4, 0.016, 3, 20), M.brass));
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; arm2.add(lit(new THREE.OctahedronGeometry(0.025, 0), M.star, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0)); }
  // 양옆 덕트 날개: 놋쇠 고리 속 산호빛 날개 원판, 몸통과 잇는 팔
  for (const z of [-0.58, 0.58]) {
    rod(s, V(-0.08, y, z * 0.3), V(-0.1, y + 0.02, z * 0.82), 0.03, 0.03, M.iron, 5);
    s.add(mesh(new THREE.TorusGeometry(0.17, 0.04, 4, 14).rotateX(Math.PI / 2), M.deck, -0.1, y + 0.04, z));
    s.add(lit(new THREE.CylinderGeometry(0.13, 0.13, 0.015, 10), M.coral, -0.1, y + 0.03, z));
  }
  // 꼬리 날개: 크림 판 위에 별 셋을 새긴 지도
  s.add(mesh(prism([[-0.12, 0], [-0.42, 0], [-0.5, 0.3], [-0.3, 0.26]], 0.025, 0.008), M.deck, 0, y + 0.14, 0));
  constellation(s, M, [V(-0.24, y + 0.2, 0.016), V(-0.36, y + 0.28, 0.016), V(-0.44, y + 0.36, 0.016)], 0.018);
  // 아래로 늘어진 안테나 끝의 별
  rod(s, V(-0.05, y - 0.18, 0), V(-0.12, y - 0.5, 0), 0.012, 0.01, M.brass, 4);
  s.add(lit(new THREE.OctahedronGeometry(0.04, 0), M.coral, -0.12, y - 0.53, 0));
  return g;
}

/** 함상 박격포: 팔각 부양 갑판, 눈금 회전대, 굵고 짧은 박격포, 뒤 포탄 걸이, 옆 거리 측정 망원경 */
function mortar(_ph: number): THREE.Group {
  const g = new THREE.Group(); const M = astMats();
  const s = new THREE.Group(); s.scale.setScalar(3.5); g.add(s);
  const y0 = 0.32;
  // 부양 갑판: 뱃머리가 뾰족한 함선 갑판 조각 (아래 짙은 선체, 위 크림 갑판, 놋쇠 난간)
  const O8: P2[] = [[2.2, 0], [1.6, 0.55], [0.9, 0.75], [-1.2, 0.75], [-1.5, 0.45], [-1.5, -0.45], [-1.2, -0.75], [0.9, -0.75], [1.6, -0.55]];
  s.add(mesh(hull([[O8, y0 - 0.1, 0.82], [O8, y0 + 0.14, 1]]), M.hull, 0, 0, 0));
  s.add(mesh(slab(O8.map(([x, z]) => [x * 0.96, z * 0.94] as P2), 0.05), M.deck, 0, y0 + 0.14, 0));
  for (let i = 1; i < 8; i++) {                                   // 뱃머리 쪽은 트여 있다
    const [x0, z0] = O8[i], [x1, z1] = O8[i + 1];
    seam(s, V(x0 * 0.95, y0 + 0.3, z0 * 0.95), V(x1 * 0.95, y0 + 0.3, z1 * 0.95), 0.025, M.brass);
  }
  // 갑판 앞의 별 지도 무늬
  constellation(s, M, [V(1.9, y0 + 0.2, 0.05), V(1.55, y0 + 0.2, 0.3), V(1.3, y0 + 0.2, 0.1), V(1.4, y0 + 0.2, -0.2), V(1.0, y0 + 0.2, -0.4)], 0.025);
  // 눈금 회전대
  const tx = -0.25, ty = y0 + 0.19;
  s.add(mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.1, 16), M.brass, tx, ty + 0.05, 0));
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; s.add(lit(new THREE.BoxGeometry(0.06, 0.02, 0.02), M.chart, tx + Math.cos(a) * 0.52, ty + 0.1, Math.sin(a) * 0.52).rotateY(-a)); }
  // 받침판 둘 (포를 옆에서 붙든다)
  for (const z of [-0.3, 0.3]) s.add(mesh(prism([[-0.35, 0], [0.3, 0], [0.12, 0.55], [-0.18, 0.62]], 0.08, 0.02), M.deck, tx, ty + 0.1, z));
  // 박격포: 45도로 든 굵고 짧은 포신, 놋쇠 띠 셋, 나팔꼴 포구 안 산호빛
  const piv = V(tx, ty + 0.55, 0), dir = V(Math.cos(0.8), Math.sin(0.8), 0);
  const breech = piv.clone().addScaledVector(dir, -0.38), muzzle = piv.clone().addScaledVector(dir, 1.0);
  rod(s, breech, muzzle, 0.24, 0.21, M.iron, 12);
  s.add(aim(mesh(new THREE.SphereGeometry(0.25, 10, 6, 0, TAU, Math.PI / 2, Math.PI / 2), M.iron), breech, dir));
  for (const t of [0.05, 0.4, 0.75]) s.add(aim(mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 12), M.brass), piv.clone().addScaledVector(dir, t), dir));
  s.add(aim(mesh(new THREE.CylinderGeometry(0.29, 0.22, 0.18, 12, 1, true), M.brass), muzzle.clone().addScaledVector(dir, 0.06), dir));
  s.add(aim(lit(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 10), M.coral), muzzle.clone().addScaledVector(dir, -0.02), dir));
  s.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.72, 8).rotateX(Math.PI / 2), M.brass, piv.x, piv.y, 0));   // 굴대
  // 반동 원통 둘 (포신 아래)
  for (const z of [-0.12, 0.12]) rod(s, V(tx - 0.12, ty + 0.2, z), piv.clone().addScaledVector(dir, 0.45).add(V(0.12, -0.18, z)), 0.05, 0.04, M.brass, 6);
  // 뒤의 포탄 걸이: 놋쇠 틀 안에 선 포탄 넷 (머리에 산호빛)
  s.add(mesh(slab([[-0.95, 0.42], [-0.95, -0.42], [-1.3, -0.42], [-1.3, 0.42]], 0.06), M.brass, 0, y0 + 0.19, 0));
  for (const z of [-0.3, -0.1, 0.1, 0.3]) {
    s.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.32, 8), M.deck, -1.12, y0 + 0.41, z));
    s.add(lit(new THREE.ConeGeometry(0.08, 0.14, 8), M.coral, -1.12, y0 + 0.64, z));
  }
  seam(s, V(-0.97, y0 + 0.52, -0.42), V(-0.97, y0 + 0.52, 0.42), 0.03, M.brass);
  // 옆의 거리 측정 망원경 (관측 렌즈)
  rod(s, V(0.25, y0 + 0.19, 0.5), V(0.25, y0 + 0.62, 0.5), 0.03, 0.03, M.iron, 5);
  s.add(mesh(latheX([[0.05, -0.2], [0.06, 0.1], [0.075, 0.22], [0.06, 0.22]], 8), M.brass, 0.25, y0 + 0.68, 0.5));
  s.add(lit(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 8).rotateZ(Math.PI / 2), M.lens, 0.48, y0 + 0.68, 0.5));
  // 부양: 네 귀퉁이 분사구 + 아래 빛
  for (const [x, z] of [[1.2, 0.42], [1.2, -0.42], [-1.1, 0.5], [-1.1, -0.5]] as P2[]) {
    s.add(mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.16, 8), M.iron, x, y0 - 0.12, z));
    s.add(lit(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 8), M.coral, x, y0 - 0.21, z));
  }
  return g;
}

/* ═════════════════════ 녹스: 가려진 해 ═════════════════════ */
/** 코로나 포: 떠 있는 초승달 받침 둘이 받쳐 든 검은 해, 테두리 코로나 불길과 다이아몬드 반지 빛점 */
function noxCorona(ph: number): THREE.Group {
  const g = new THREE.Group();
  const obs = std(0x15111b, 0.22, 0.7, { flatShading: true });
  const obs2 = std(0x2a2232, 0.35, 0.6, { flatShading: true });
  const ink = std(0x050407, 0.6, 0.2);
  const rim = hotMat(0xff9a2e, 1.7), pale = hotMat(0xffe0a8, 2.4);
  const t = ph >= 0 && ph < 1 ? ph : 0;
  const y = 0.42;
  // 받침: 낮은 흑요석 쐐기 몸통 + 양옆에서 위로 휜 초승달 뿔 둘
  const BODY: P2[] = [[0.42, 0], [0.2, 0.32], [-0.4, 0.3], [-0.52, 0], [-0.4, -0.3], [0.2, -0.32]];
  g.add(mesh(hull([[BODY, y, 0.7], [BODY, y + 0.22, 1], [BODY, y + 0.36, 0.75]]), obs, 0, 0, 0));
  for (const s of [-1, 1]) {
    const horn: P2[] = [[0.0, 0.0], [0.28, 0.05], [0.42, 0.4], [0.36, 0.9], [0.2, 1.3], [0.12, 1.25], [0.2, 0.85], [0.18, 0.42], [0.0, 0.2]];
    const h = mesh(prism(horn.map(([zz, yy]) => [zz, yy] as P2), 0.16, 0.03).rotateY(Math.PI / 2), obs2, -0.05, y + 0.12, s * 0.22);
    h.scale.z = -s; g.add(h);
    g.add(lit(new THREE.OctahedronGeometry(0.05, 0), rim, -0.05, y + 1.42, s * 0.4));
  }
  // 검은 해: 앞-위를 보게 젖힌 칠흑 원판, 뒤에 한 겹 더 큰 주황 테, 테두리 둘레 코로나 불길 (길이가 제각각, 걸음마다 일렁인다)
  const sun = new THREE.Group(); sun.position.set(-0.08, y + 1.15, 0); sun.rotation.z = 0.55; g.add(sun);
  sun.add(mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 24).rotateZ(Math.PI / 2), ink, 0, 0, 0));
  sun.add(lit(new THREE.TorusGeometry(0.66, 0.035, 4, 32).rotateY(Math.PI / 2), pale, -0.02, 0, 0));
  sun.add(lit(new THREE.TorusGeometry(0.72, 0.02, 3, 32).rotateY(Math.PI / 2), rim, -0.05, 0, 0));
  const N = 14;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * TAU + 0.1, len = 0.18 + 0.16 * Math.abs(Math.sin(k * 2.3)) + 0.06 * Math.sin(t * TAU + k * 1.7);
    const f = lit(new THREE.ConeGeometry(0.045, len, 3), k % 3 ? rim : pale);
    f.position.set(-0.06, Math.cos(a) * (0.7 + len / 2), Math.sin(a) * (0.7 + len / 2)); f.rotation.x = -a; sun.add(f);
  }
  // 다이아몬드 반지: 테두리 한 점에 맺힌 흰 빛
  sun.add(lit(new THREE.OctahedronGeometry(0.09, 0), pale, 0.02, 0.5, 0.44));
  // 받침 앞 렌즈 · 떠다니는 흑요석 조각 셋 · 부양 빛 고리
  g.add(lit(new THREE.OctahedronGeometry(0.08, 0).scale(0.6, 1, 1), rim, 0.42, y + 0.22, 0));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + t * TAU / 3 + 0.5;
    g.add(mesh(new THREE.OctahedronGeometry(0.1, 0).scale(0.7, 1.4, 0.7), obs, Math.cos(a) * 0.72, y + 0.25 + 0.06 * Math.sin(t * TAU + k * 2), Math.sin(a) * 0.72));
  }
  g.add(lit(new THREE.TorusGeometry(0.42, 0.04, 4, 18).rotateX(Math.PI / 2), rim, 0, y - 0.06, 0));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  hel_ray: ray, hel_skiff: skiff, ast_warden: warden, ast_spotter: spotter, ast_mortar: mortar, nox_corona: noxCorona,
};
