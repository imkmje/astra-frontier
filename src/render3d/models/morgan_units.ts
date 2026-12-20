/**
 * 모르간(야전 공병, 강철) 병력 다시 지음: 황토 도장 · 짙은 쇠 · 노랑검정 경고 띠 · 하늘빛 표시등.
 *  - mrg_engineer 전투 공병: 안전모(앞에 작업등)·용접 가리개, 등에 가스통 짐틀과 어깨 위로 넘어온 작업 팔(끝에 용접 불꽃), 손에 수리용 용접총
 *  - mrg_sentry 보초 보행기: 걸어 다니는 자동 포탑. 새 다리 둘 위에 둥근 포탑 머리, 쌍열 기관총·옆구리 탄통·감시 렌즈
 *  - mrg_bastion 정비 보행기: 짧고 굵은 네 다리의 요새형 기체. 앞에 경사 방벽판, 등에 나눠 줄 예비 장갑판 묶음, 판을 집어 든 기중기 팔, 위에 장갑 신호 안테나
 *  - mrg_flameTank 화염 전차: 낮은 쐐기 차체, 뒤 갑판에 경고 띠 두른 연료통 둘, 연료관이 이어진 낮은 포탑, 나팔꼴 화염 분사구와 불씨
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다(자세 섞기).
 */
import * as THREE from 'three';
import { type P2, TAU, V, AX, AY, AZ, cut, facePlate, hotMat, hull, joint, lampMat, lit, mesh, prism, ring, rod, seg, solidMat, step, strut, taper } from '../formKit';

function mats() {
  return {
    /** 황토 도장 (모르간 도색) */ ochre: solidMat(0xb39a45, 0.55, 0.45),
    /** 어두운 황토 판 */ ochreDk: solidMat(0x7f6c32, 0.6, 0.45),
    /** 짙은 쇠 */ dark: solidMat(0x3e3a30, 0.55, 0.65),
    /** 총·관절 쇠 */ gun: solidMat(0x26282b, 0.4, 0.8),
    /** 고무·궤도 */ rubber: solidMat(0x1b1c1e, 0.9, 0.1),
    /** 경고 노랑 */ hazard: solidMat(0xe0b23c, 0.5, 0.3),
    /** 작업복 천 */ cloth: solidMat(0x5b5444, 0.92, 0.02),
    /** 하늘빛 표시등 (사령관 강조색으로 바뀐다) */ lamp: lampMat(0x9fe8ff, 2.6),
    /** 용접 불꽃 */ weld: hotMat(0xbfeaff, 3.4),
    /** 불길 */ fire: hotMat(0xffae5c, 3.2),
  };
}
type Mats = ReturnType<typeof mats>;

/** 경고 띠: a→b 를 따라 노랑·검정 칸을 번갈아 (n 칸) */
function hazardBand(g: THREE.Object3D, M: Mats, a: THREE.Vector3, b: THREE.Vector3, n: number, h: number, t: number, up = AY): void {
  for (let i = 0; i < n; i++) {
    const p0 = a.clone().lerp(b, i / n), p1 = a.clone().lerp(b, (i + 1) / n);
    strut(g, p0, p1, [[0, h / 2], [1, h / 2], [1, -h / 2], [0, -h / 2]], t, i % 2 ? M.rubber : M.hazard, up, 0.004);
  }
}
/** 경고 고리: 원통에 두르는 노랑·검정 띠 (축 x) */
function hazardRing(g: THREE.Object3D, M: Mats, x: number, y: number, z: number, r: number, w: number): void {
  g.add(mesh(new THREE.CylinderGeometry(r, r, w, 12, 1, true).rotateZ(Math.PI / 2), M.hazard, x, y, z));
  for (const dx of [-w * 0.3, w * 0.3]) g.add(mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, w * 0.18, 12, 1, true).rotateZ(Math.PI / 2), M.rubber, x + dx, y, z));
}

/* ─────────────── 전투 공병 ─────────────── */
function engineer(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const { ochre, ochreDk, dark, gun, rubber, hazard, cloth, lamp, weld } = M;
  const walk = ph >= 0 && ph < 1;
  const STRIDE = 0.76, DUTY = 0.6;
  const bob = walk ? 0.035 * Math.cos(ph * TAU * 2) : 0, sway = walk ? Math.sin(ph * TAU) : 0;
  const hipY = 0.95 + bob;
  // 다리: 작업복 바지, 황토 무릎 보호대, 굵은 작업화
  for (const s of [-1, 1]) {
    const [dx, lift] = step(ph, s > 0 ? 0 : 0.5, STRIDE, 0.15, DUTY);
    const hip = V(-0.02, hipY - 0.05, s * 0.13), foot = V(0.03 + dx, lift, s * 0.15);
    const ankle = foot.clone().add(V(-0.05, 0.12, 0));
    const knee = joint(hip, ankle, 0.45, 0.43, V(1, 0, 0));
    strut(g, hip, knee, taper(0.085, 0.065), 0.15, cloth, AX);
    strut(g, knee, ankle, taper(0.065, 0.055), 0.12, cloth, AX);
    g.add(mesh(new THREE.OctahedronGeometry(1, 0).scale(0.07, 0.09, 0.075), ochre, knee.x + 0.05, knee.y, knee.z));     // 무릎 보호대
    const ft = mesh(prism([[0.21, 0], [0.2, 0.07], [0.08, 0.1], [-0.08, 0.13], [-0.11, 0]], 0.14, 0.025), dark, foot.x, foot.y + 0.01, foot.z);
    ft.rotation.z = -lift * 0.8; g.add(ft);
    g.add(mesh(new THREE.BoxGeometry(0.3, 0.035, 0.15), rubber, foot.x + 0.04, foot.y + 0.018, foot.z));                  // 두꺼운 밑창
  }
  const up = new THREE.Group(); up.position.set(0, hipY, 0); up.rotation.set(sway * 0.04, sway * 0.07, -0.08); g.add(up);
  // 골반 · 연장 허리띠 (주머니 셋, 망치 고리)
  const PEL: P2[] = [[0.13, 0], [0.07, 0.18], [-0.12, 0.17], [-0.15, 0], [-0.12, -0.17], [0.07, -0.18]];
  up.add(mesh(hull([[PEL, -0.12, 0.85], [PEL, 0.08, 1]]), cloth));
  up.add(mesh(hull([[PEL, 0.02, 1.08], [PEL, 0.1, 1.08]]), dark));
  for (const [x, z] of [[0.1, 0.15], [0.12, -0.1], [-0.05, 0.19]] as const) up.add(mesh(new THREE.BoxGeometry(0.09, 0.1, 0.06), ochreDk, x, 0.02, z));
  up.add(mesh(new THREE.BoxGeometry(0.04, 0.2, 0.03), gun, -0.02, -0.05, -0.2));                                         // 렌치
  // 몸통: 작업복 위에 황토 조끼 장갑, 가슴 경고 띠
  const CH: P2[] = [[0.16, 0], [0.12, 0.19], [-0.08, 0.21], [-0.17, 0.11], [-0.17, -0.11], [-0.08, -0.21], [0.12, -0.19]];
  up.add(mesh(hull([[CH, 0.1, 0.78], [CH, 0.36, 0.9], [CH, 0.56, 1.02], [CH, 0.7, 0.85]]), cloth));
  up.add(mesh(hull([[CH, 0.3, 0.97], [CH, 0.52, 1.1], [CH, 0.66, 0.96]]).translate(0.01, 0, 0), ochre));
  hazardBand(up, M, V(0.2, 0.44, -0.16), V(0.2, 0.44, 0.16), 5, 0.05, 0.02, AX);
  // 어깨 보호대
  for (const s of [-1, 1]) {
    const pd = mesh(hull([[[[0.11, 0], [0.02, 0.1], [-0.11, 0.08], [-0.11, -0.06], [0.04, -0.08]], 0, 1], [[[0.07, 0], [0, 0.06], [-0.07, 0.04], [-0.07, -0.03]], 0.08, 1]]), ochre, 0, 0.68, s * 0.26);
    pd.rotation.x = -s * 0.35; up.add(pd);
  }
  // 목 · 머리: 얼굴 · 안전모(챙·앞 작업등) · 내린 용접 가리개
  up.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 8), cloth, 0.01, 0.78, 0));
  const H = new THREE.Group(); H.position.set(0.02, 0.91, 0); up.add(H);
  H.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.11, 0.12, 0.1), cloth, 0, 0, 0));
  H.add(mesh(new THREE.SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI / 2).scale(0.145, 0.12, 0.135), hazard, -0.005, 0.03, 0));
  H.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 12).scale(1.08, 1, 0.92), hazard, 0.01, 0.03, 0));
  H.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 0.2), hazard, -0.005, 0.15, 0).rotateX(0));                           // 모자 등줄
  H.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.06), dark, 0.13, 0.08, 0));                                            // 작업등 몸
  H.add(lit(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 8).rotateZ(Math.PI / 2), lamp, 0.16, 0.08, 0));
  H.add(mesh(prism([[0, 0.03], [0.05, 0.01], [0.05, -0.1], [0, -0.12]], 0.2, 0.01), gun, 0.09, 0, 0));                 // 용접 가리개
  H.add(lit(new THREE.BoxGeometry(0.012, 0.025, 0.12), lamp, 0.145, -0.03, 0));
  // 등 짐틀: 사각 틀 + 세운 가스통 둘(경고 고리) + 작업 팔 받침
  const P = new THREE.Group(); P.position.set(-0.24, 0.42, 0); up.add(P);
  P.add(mesh(prism([[0.05, -0.22], [0.05, 0.3], [-0.06, 0.32], [-0.1, 0.24], [-0.1, -0.22]], 0.34, 0.02), dark));
  for (const z of [-0.09, 0.09]) {
    P.add(mesh(new THREE.CapsuleGeometry(0.065, 0.32, 3, 8), ochreDk, -0.14, 0.05, z));
    P.add(mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 8, 1, true), hazard, -0.14, 0.12, z));
    P.add(mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.06, 6), gun, -0.14, 0.28, z));
  }
  P.add(lit(new THREE.BoxGeometry(0.02, 0.1, 0.03), lamp, -0.11, 0.0, 0));
  // 작업 팔: 짐틀 위에서 오른 어깨 너머 앞으로 넘어와 아래로 숙인 두 마디 팔, 끝에 용접 집게와 불꽃
  up.updateMatrixWorld(true);
  const base = up.localToWorld(V(-0.3, 0.76, 0.12));
  const tipW = V(0.42, 1.55 + bob * 0.4 + (walk ? 0.03 * Math.sin(ph * TAU) : 0), 0.32);
  const elb = joint(base, tipW, 0.42, 0.42, V(-0.2, 1, 0.3));
  g.add(mesh(new THREE.OctahedronGeometry(0.06, 0), gun, base.x, base.y, base.z));
  strut(g, base, elb, taper(0.045, 0.035), 0.07, ochre, AZ);
  rod(g, base.clone().add(V(0, -0.04, 0)), elb.clone().add(V(0, -0.04, 0)), 0.014, 0.014, gun, 5);                       // 유압관
  g.add(mesh(new THREE.OctahedronGeometry(0.045, 0), gun, elb.x, elb.y, elb.z));
  strut(g, elb, tipW, taper(0.035, 0.028), 0.06, ochre, AZ);
  for (const s of [-1, 1]) rod(g, tipW, tipW.clone().add(V(0.07, -0.05, s * 0.035)), 0.012, 0.008, gun, 4);           // 집게
  g.add(lit(new THREE.OctahedronGeometry(0.04, 0), weld, tipW.x + 0.06, tipW.y - 0.06, tipW.z));
  // 수리용 용접총: 두 손으로 허리춤에 든다 (짧은 총몸, 굵은 노즐, 하늘빛 불꽃)
  const gy = 1.18 + bob * 0.6, gz = 0.1;
  const G = new THREE.Group(); G.position.set(0.12, gy, gz); g.add(G);
  G.add(mesh(prism([[-0.12, -0.02], [0.18, -0.05], [0.42, -0.03], [0.42, 0.05], [0.12, 0.08], [-0.12, 0.05]], 0.08, 0.015), ochre));
  G.add(mesh(prism([[0.12, -0.04], [0.21, -0.04], [0.18, -0.16], [0.12, -0.16]], 0.05, 0.01), gun));                       // 손잡이
  G.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8).rotateX(Math.PI / 2), M.hazard, 0.05, -0.08, 0));             // 연료 통
  G.add(mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.22, 8).rotateZ(-Math.PI / 2), gun, 0.52, 0.01, 0));                 // 노즐
  ring(G, V(0.6, 0.01, 0), AX, 0.04, lamp, 0.012, 10);
  G.add(lit(new THREE.ConeGeometry(0.03, 0.08, 6).rotateZ(-Math.PI / 2), weld, 0.67, 0.01, 0));
  rod(g, G.localToWorld(V(-0.1, 0.0, 0)), up.localToWorld(V(-0.25, 0.3, 0.12)), 0.012, 0.012, rubber, 4);               // 짐틀로 이어진 관
  // 팔
  const sh = (s: number) => up.localToWorld(V(-0.01, 0.64, s * 0.24));
  for (const s of [-1, 1]) {
    const S = sh(s), hand = s > 0 ? V(0.3, gy - 0.09, gz) : V(0.5, gy - 0.02, gz - 0.03);
    const el = joint(S, hand, 0.31, 0.33, V(-0.4, -1, s * 0.6));
    strut(g, S, el, taper(0.06, 0.05), 0.11, cloth, AZ);
    const [b0, b1] = cut(el, hand, 0.02);
    strut(g, b0, b1, taper(0.055, 0.045), 0.1, cloth, AZ);
    g.add(mesh(new THREE.BoxGeometry(0.09, 0.08, 0.08), dark, hand.x, hand.y, hand.z));                                    // 작업 장갑
  }
  return g;
}

/* ─────────────── 보초 보행기 ─────────────── */
function sentry(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const { ochre, ochreDk, dark, gun, rubber, lamp } = M;
  const walk = ph >= 0 && ph < 1;
  const STRIDE = 0.8, DUTY = 0.6;
  const y = 1.62 + (walk ? 0.05 * Math.cos(ph * TAU * 2) : 0);
  const body = new THREE.Group(); body.position.set(0, y, 0); body.rotation.x = walk ? 0.03 * Math.sin(ph * TAU) : 0; g.add(body);
  // 골반 받침: 다리가 붙는 짙은 쇠 덩어리, 가운데 회전 고리
  const HX: P2[] = [[0.3, 0], [0.16, 0.36], [-0.24, 0.36], [-0.34, 0], [-0.24, -0.36], [0.16, -0.36]];
  body.add(mesh(hull([[HX, -0.34, 0.7], [HX, -0.1, 1]]), dark));
  body.add(mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.08, 12), gun, -0.02, -0.04, 0));
  // 포탑 머리: 앞이 깎인 둥근 통 (황토), 위 덮개, 앞 방패판에 경고 띠
  const TH: P2[] = [[0.46, 0], [0.38, 0.3], [0.02, 0.44], [-0.42, 0.36], [-0.5, 0], [-0.42, -0.36], [0.02, -0.44], [0.38, -0.3]];
  body.add(mesh(hull([[TH, 0.0, 0.88], [TH, 0.2, 1], [TH, 0.48, 0.92], [TH, 0.6, 0.66]]), ochre));
  body.add(mesh(hull([[TH, 0.56, 0.7], [TH, 0.66, 0.5]]), ochreDk));
  const mant = mesh(facePlate([[-0.3, 0.2], [0.3, 0.2], [0.34, -0.06], [0.22, -0.2], [-0.22, -0.2], [-0.34, -0.06]], 0.1, 0.025), ochreDk, 0.47, 0.28, 0);
  mant.rotation.z = -0.25; body.add(mant);
  hazardBand(body, M, V(0.52, 0.42, -0.26), V(0.52, 0.42, 0.26), 6, 0.06, 0.03, V(1, 0.3, 0));
  // 쌍열 기관총: 방패판 양옆에서 앞으로, 총구 덮개
  for (const s of [-1, 1]) {
    body.add(mesh(new THREE.BoxGeometry(0.34, 0.14, 0.12), gun, 0.6, 0.2, s * 0.17));
    body.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.85, 8).rotateZ(-Math.PI / 2), gun, 1.15, 0.2, s * 0.17));
    body.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 8).rotateZ(-Math.PI / 2), dark, 1.52, 0.2, s * 0.17));     // 소염기
    body.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 8).rotateZ(-Math.PI / 2), ochreDk, 0.9, 0.2, s * 0.17));  // 총열 덮개
  }
  // 옆구리 탄통과 탄띠
  body.add(mesh(prism([[-0.2, -0.14], [0.2, -0.14], [0.22, 0.14], [-0.18, 0.16]], 0.2, 0.025), dark, -0.05, 0.22, 0.52));
  body.add(mesh(new THREE.BoxGeometry(0.3, 0.04, 0.12), ochreDk, -0.05, 0.4, 0.52));
  rod(body, V(0.12, 0.2, 0.46), V(0.5, 0.18, 0.26), 0.03, 0.03, rubber, 4);
  // 감시 렌즈: 위 덮개 앞의 둥근 눈, 둘레 고리, 뒤 안테나
  body.add(mesh(new THREE.SphereGeometry(0.13, 10, 8), dark, 0.3, 0.62, -0.12));
  body.add(lit(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 10).rotateZ(-Math.PI / 2), lamp, 0.42, 0.62, -0.12));
  ring(body, V(0.43, 0.62, -0.12), AX, 0.1, lamp, 0.012, 10);
  rod(body, V(-0.35, 0.6, 0.2), V(-0.48, 1.15, 0.24), 0.018, 0.01, gun, 4);
  body.add(lit(new THREE.SphereGeometry(0.03, 6, 4), lamp, -0.48, 1.16, 0.24));
  body.add(lit(new THREE.BoxGeometry(0.03, 0.05, 0.5), lamp, -0.5, 0.25, 0));                                               // 뒤 꼬리등
  // 두 다리: 새 다리(무릎이 뒤로), 넓적다리 장갑판 + 유압 기둥, 세 갈래 발
  for (const s of [-1, 1]) {
    const [dx, lift] = step(ph, s > 0 ? 0 : 0.5, STRIDE, 0.28, DUTY);
    const hip = V(-0.05, y - 0.26, s * 0.44), foot = V(0.06 + dx, lift, s * 0.52);
    const ankle = foot.clone().add(V(-0.16, 0.38, 0));
    const knee = joint(hip, ankle, 0.66, 0.6, V(1, -0.1, 0));   // 앞으로 뻗은 넓적다리 → 무릎이 앞, 정강이가 뒤로 (새 다리)
    g.add(mesh(new THREE.OctahedronGeometry(0.15, 0), gun, hip.x, hip.y, hip.z));
    strut(g, hip, knee, seg(0.13), 0.2, ochre, V(0, 1, 0));
    rod(g, hip.clone().add(V(-0.05, -0.12, s * 0.13)), knee.clone().add(V(-0.06, 0, s * 0.12)), 0.03, 0.03, gun, 6);        // 유압 기둥
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 10).rotateX(Math.PI / 2), dark, knee.x, knee.y, knee.z));
    strut(g, knee, ankle, seg(0.08), 0.14, dark, V(-1, 0, 0));
    g.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), gun, ankle.x, ankle.y, ankle.z));
    rod(g, ankle, foot.clone().add(V(0, 0.08, 0)), 0.045, 0.04, gun, 6);
    for (const a of [-0.55, 0, 0.55]) {
      const toe = mesh(prism([[0.3, 0], [0.08, 0.1], [-0.04, 0.08], [-0.04, 0]], 0.08, 0.015), ochreDk, foot.x, foot.y + 0.01, foot.z);
      toe.rotation.set(0, a, -lift * 0.6); g.add(toe);
    }
    g.add(mesh(prism([[0.0, 0], [-0.2, 0.06], [-0.24, 0]], 0.08, 0.015), ochreDk, foot.x, foot.y + 0.01, foot.z));         // 뒤 며느리발톱
  }
  return g;
}

/* ─────────────── 정비 보행기 (요새형) ─────────────── */
function bastion(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const { ochre, ochreDk, dark, gun, rubber, lamp } = M;
  const walk = ph >= 0 && ph < 1;
  const STRIDE = 0.55, DUTY = 0.72;
  const y = 1.0 + (walk ? 0.03 * Math.cos(ph * TAU * 2) : 0);
  const body = new THREE.Group(); body.position.set(0, y, 0); g.add(body);
  // 몸통: 넓고 낮은 장갑 상자 (앞이 경사진 방벽, 위가 평평한 짐칸)
  const BOX: P2[] = [[0.9, 0.62], [0.9, -0.62], [-0.95, -0.66], [-0.95, 0.66]];
  body.add(mesh(hull([[BOX, -0.25, 0.9], [BOX, 0.0, 1], [BOX, 0.42, 0.96]]), dark));
  body.add(mesh(hull([[[[0.7, 0.6], [0.7, -0.6], [-0.9, -0.64], [-0.9, 0.64]], 0.4, 1], [[[0.6, 0.56], [0.6, -0.56], [-0.86, -0.6], [-0.86, 0.6]], 0.5, 1]]), ochreDk));
  // 앞 방벽판: 위로 솟아 기체 앞을 가리는 경사판 (가운데 관측 틈), 아래 가장자리 경고 띠
  const wall = mesh(facePlate([[-0.78, 0.42], [-0.4, 0.56], [0.4, 0.56], [0.78, 0.42], [0.86, -0.2], [0.6, -0.42], [-0.6, -0.42], [-0.86, -0.2]], 0.14, 0.035), ochre, 1.0, 0.26, 0);
  wall.rotation.z = 0.32; body.add(wall);
  body.add(lit(new THREE.BoxGeometry(0.04, 0.05, 0.5), lamp, 1.08, 0.5, 0).rotateZ(0.32));
  hazardBand(body, M, V(1.18, -0.05, -0.7), V(1.18, -0.05, 0.7), 8, 0.09, 0.03, V(1, 0.3, 0));
  // 옆 장갑판: 양옆에 매단 덧댄 판 (요새 벽)
  for (const s of [-1, 1]) {
    const sp = mesh(prism([[-0.85, 0.34], [0.75, 0.34], [0.86, 0.05], [0.7, -0.36], [-0.78, -0.36], [-0.9, -0.05]], 0.1, 0.03), ochre, 0, 0.08, s * 0.72);
    body.add(sp);
    for (const x of [-0.5, 0, 0.5]) body.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 6).rotateX(Math.PI / 2), gun, x, 0.24, s * 0.78));   // 볼트
  }
  // 등 짐칸: 나눠 줄 예비 장갑판 묶음 (세워 꽂은 판 넷), 묶는 띠
  for (let i = 0; i < 4; i++) {
    const pl = mesh(facePlate([[-0.42, 0.34], [0.42, 0.34], [0.48, -0.0], [0.36, -0.3], [-0.36, -0.3], [-0.48, 0.0]], 0.07, 0.02), i % 2 ? ochre : ochreDk, -0.62 + i * 0.16, 0.82, 0);
    pl.rotation.z = 0.12; body.add(pl);
  }
  body.add(mesh(new THREE.BoxGeometry(0.62, 0.05, 0.05), rubber, -0.4, 0.98, 0.3));
  body.add(mesh(new THREE.BoxGeometry(0.62, 0.05, 0.05), rubber, -0.4, 0.98, -0.3));
  // 장갑 신호 안테나: 짐칸 앞 기둥 위 고리 셋 (주변 아군에 장갑 막을 나눠 주는 장치)
  rod(body, V(0.1, 0.5, -0.38), V(0.1, 1.45, -0.38), 0.035, 0.025, gun, 6);
  for (const [h, r] of [[1.05, 0.2], [1.22, 0.15], [1.38, 0.1]] as const) ring(body, V(0.1, h, -0.38), AY, r, lamp, 0.018, 12);
  body.add(lit(new THREE.SphereGeometry(0.05, 8, 6), lamp, 0.1, 1.48, -0.38));
  // 기중기 팔: 오른쪽 앞에서 들어 올린 두 마디 팔, 끝 집게에 장갑판 한 장
  const cb = V(-0.05, 0.55, 0.46);
  body.add(mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 8), gun, cb.x, cb.y, cb.z));
  const cElb = V(0.2, 1.4, 0.56), cTip = V(0.62, 1.25 + (walk ? 0.04 * Math.sin(ph * TAU) : 0), 1.0);
  strut(body, cb, cElb, taper(0.08, 0.06), 0.12, ochre, AX);
  hazardBand(body, M, cb.clone().lerp(cElb, 0.35).add(V(0.07, 0, 0)), cb.clone().lerp(cElb, 0.65).add(V(0.07, 0, 0)), 3, 0.1, 0.13, AX);
  body.add(mesh(new THREE.OctahedronGeometry(0.08, 0), gun, cElb.x, cElb.y, cElb.z));
  strut(body, cElb, cTip, taper(0.06, 0.045), 0.1, ochre, AY);
  rod(body, cTip, cTip.clone().add(V(0, -0.2, 0)), 0.02, 0.02, gun, 4);
  const held = mesh(facePlate([[-0.24, 0.2], [0.24, 0.2], [0.28, -0.02], [0.2, -0.18], [-0.2, -0.18], [-0.28, -0.02]], 0.05, 0.015), ochre, cTip.x + 0.02, cTip.y - 0.42, cTip.z);
  held.rotation.set(0, 1.25, 0.1); body.add(held);
  // 작은 기관포 하나 (왼쪽 앞)
  body.add(mesh(new THREE.BoxGeometry(0.26, 0.16, 0.18), gun, 0.62, 0.56, -0.38));
  body.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.55, 8).rotateZ(-Math.PI / 2), gun, 0.98, 0.58, -0.38));
  // 네 다리: 짧고 굵은 다리, 무릎이 바깥으로, 넓은 발판. 엇갈린 두 쌍씩 걷는다
  for (const [hx, ix] of [[0.62, 0], [-0.66, 1]] as const) for (const s of [-1, 1]) {
    const off = (ix + (s > 0 ? 0 : 1)) % 2 ? 0.5 : 0;
    const [dx, lift] = step(ph, off, STRIDE, 0.2, DUTY);
    const hip = V(hx, y - 0.1, s * 0.62), foot = V(hx * 1.12 + dx, lift, s * 1.02);
    const knee = joint(hip, foot.clone().add(V(0, 0.16, 0)), 0.62, 0.66, V(0, 0.6, s));
    g.add(mesh(new THREE.SphereGeometry(0.17, 10, 8), gun, hip.x, hip.y, hip.z));
    strut(g, hip, knee, seg(0.15), 0.24, ochre, V(0, 1, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 10).rotateX(Math.PI / 2).rotateY(s * 0.3), dark, knee.x, knee.y, knee.z));
    const ank = foot.clone().add(V(0, 0.16, 0));
    strut(g, knee, ank, taper(0.12, 0.09), 0.18, dark, V(1, 0, 0));
    rod(g, knee.clone().add(V(0.1, 0, 0)), ank.clone().add(V(0.08, 0, 0)), 0.03, 0.03, gun, 6);
    const pad = mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.12, 8), dark, foot.x, foot.y + 0.06, foot.z);
    pad.rotation.z = -lift * 0.4; g.add(pad);
    g.add(mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.03, 8), rubber, foot.x, foot.y + 0.015, foot.z));
  }
  return g;
}

/* ─────────────── 화염 전차 ─────────────── */
function flameTank(): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const { ochre, ochreDk, dark, gun, rubber, lamp, fire } = M;
  // 궤도: 양옆의 둥근 끝 궤도 띠, 보기 바퀴, 위를 덮은 옆 덮개(경고 띠)
  const TR: P2[] = [[1.95, 0.18], [1.75, 0.52], [-1.75, 0.52], [-1.95, 0.25], [-1.8, 0.04], [1.7, 0.04]];
  for (const s of [-1, 1]) {
    g.add(mesh(prism(TR, 0.42, 0.04), rubber, 0, 0, s * 0.98));
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10).rotateX(Math.PI / 2), dark, -1.3 + i * 0.65, 0.24, s * 1.2));
    g.add(mesh(prism([[2.05, 0.46], [1.85, 0.68], [-1.9, 0.68], [-2.0, 0.48], [-1.9, 0.44], [1.95, 0.44]], 0.5, 0.03), ochre, 0, 0.0, s * 0.98));
    hazardBand(g, M, V(1.4, 0.58, s * 1.25), V(-1.4, 0.58, s * 1.25), 10, 0.08, 0.02, AY);
  }
  // 차체: 낮은 쐐기 (앞 경사판이 길다)
  const HB: P2[] = [[1.9, 0.72], [1.9, -0.72], [-1.85, -0.76], [-1.85, 0.76]];
  g.add(mesh(hull([[HB, 0.4, 0.92], [HB, 0.78, 1], [[[1.0, 0.72], [1.0, -0.72], [-1.85, -0.76], [-1.85, 0.76]], 1.02, 0.96]]), ochre));
  g.add(mesh(prism([[1.95, 0.5], [1.2, 0.95], [1.05, 0.95], [1.05, 0.48]], 1.3, 0.04), ochreDk));                            // 앞 경사 덧판
  for (const s of [-1, 1]) g.add(lit(new THREE.BoxGeometry(0.08, 0.06, 0.14), lamp, 1.72, 0.74, s * 0.48));              // 앞 전조등
  // 뒤 갑판 연료통 둘: 눕힌 둥근 통, 경고 고리, 앞쪽 압력계 빛
  for (const s of [-1, 1]) {
    const z = s * 0.4;
    g.add(mesh(new THREE.CapsuleGeometry(0.3, 1.0, 4, 12).rotateZ(Math.PI / 2), dark, -1.08, 1.32, z));
    hazardRing(g, M, -0.85, 1.32, z, 0.305, 0.22);
    hazardRing(g, M, -1.35, 1.32, z, 0.305, 0.22);
    for (const x of [-1.4, -0.7]) g.add(mesh(new THREE.BoxGeometry(0.06, 0.1, 0.66), gun, x, 1.04, z * 0.5));           // 받침 띠
    g.add(lit(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10).rotateZ(Math.PI / 2), fire, -0.46, 1.42, z));
    // 연료관: 통 앞에서 포탑 뒤로
    rod(g, V(-0.48, 1.3, z), V(-0.15, 1.25, z * 0.5), 0.04, 0.04, rubber, 6);
  }
  // 포탑: 낮고 둥근 깎인 덩어리
  const TT: P2[] = [[0.6, 0], [0.42, 0.5], [-0.3, 0.56], [-0.62, 0.32], [-0.62, -0.32], [-0.3, -0.56], [0.42, -0.5]];
  const T = new THREE.Group(); T.position.set(0.25, 1.02, 0); g.add(T);
  T.add(mesh(hull([[TT, 0, 0.92], [TT, 0.2, 1], [TT, 0.44, 0.78]]), ochre));
  T.add(mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.12, 8), ochreDk, -0.2, 0.5, 0.22));                                  // 해치
  T.add(lit(new THREE.BoxGeometry(0.03, 0.05, 0.12), lamp, 0.47, 0.34, -0.26));                                            // 조준 렌즈
  // 화염 분사구: 굵고 짧은 대롱 + 냉각 고리 + 나팔꼴 끝, 끝 아래 불씨
  T.add(mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.5, 10).rotateZ(-Math.PI / 2), dark, 0.78, 0.22, 0));
  for (const x of [0.7, 0.86]) T.add(mesh(new THREE.TorusGeometry(0.2, 0.04, 4, 12).rotateY(Math.PI / 2), gun, x, 0.22, 0));
  T.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.55, 10).rotateZ(-Math.PI / 2), gun, 1.28, 0.22, 0));
  T.add(mesh(new THREE.CylinderGeometry(0.2, 0.11, 0.2, 12, 1, true).rotateZ(-Math.PI / 2), dark, 1.64, 0.22, 0));         // 나팔꼴 끝
  T.add(lit(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12).rotateZ(-Math.PI / 2), fire, 1.68, 0.22, 0));
  T.add(lit(new THREE.ConeGeometry(0.05, 0.14, 6).rotateZ(-Math.PI / 2), fire, 1.72, 0.08, 0));                           // 불씨 (점화 불꽃)
  rod(T, V(1.05, 0.1, 0), V(1.62, 0.08, 0), 0.02, 0.02, gun, 4);                                                           // 점화관
  // 뒤 배기구
  for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.3, 8), gun, -1.78, 1.0, s * 0.55));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { mrg_engineer: engineer, mrg_sentry: sentry, mrg_bastion: bastion, mrg_flameTank: flameTank };
