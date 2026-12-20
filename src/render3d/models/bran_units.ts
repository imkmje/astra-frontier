/**
 * 브란(고철) 보조 병력 다시 지음: 폐기장 고철을 덧대고 용접해 만든 장비. 상자 덩어리 대신 덧댄 판·리벳·용접 자국·케이블로.
 * 재질: 녹슨 작업복 갈색 · 짙은 쇠 · 덧댄 밝은 고철판 · 노란 칠 · 빨간 공기통, 빛은 호박색(굽기에서 사령관 색으로).
 *  - brn_rigger 굴착 인부: 땅딸막한 작업복 보병. 안전모와 전조등, 짝짝이 고철 어깨판, 등짐 틀에 빨간 공기통과
 *    어깨 위로 접어 올린 작은 크레인 팔(갈고리), 공기 호스로 이어진 굵은 못총
 *  - brn_tinker 땜장이 드론: 눕힌 고철 통 몸통에 덧댄 판, 위에 둘레 테 두른 회전 날개, 아래로 두 팔(용접 토치 · 스패너 집게)
 *  - brn_scout 정찰 바이크: 깎인 판 차체에 덧댄 앞 덮개, 엎드린 운전수의 쌍안 센서 투구, 뒤 짐받이의 쌍안 감시 장치와 긴 안테나
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다(자세 섞기).
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { TAU, V, X, Z, cut, facePlate, hull, hullX, joint, kitMat, lit, mesh, ngon, prism, rivet, seg, step, strut, tube, type P2 } from '../shapeKit';

function mats() {
  const rust = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86, metalness: 0.42, flatShading: true }));
  const paint = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0.3 }));
  return {
    /** 녹슨 작업복·차체 갈색 */
    suit: rust(0x6a5a44),
    /** 짙은 쇠 */
    dark: rust(0x2f2620),
    /** 덧댄 밝은 고철판 */
    patch: rust(0x8c7356),
    /** 쇠 (리벳·관절·총열) */
    steel: rust(0x55514a),
    yel: paint(0xd9a33a),
    red: paint(0x8a3a2a),
    skin: paint(0xc99a7a),
    /** 용접 자국: 거칠게 녹아 붙은 띠 */
    weld: rust(0x9a8566),
    glow: glowMat(0xffc861, 2.6),
    hot: glowMat(0xffd08a, 3.4),
  };
}
type Mats = ReturnType<typeof mats>;

/** 덧댄 판 한 장: 면이 +x 를 보는 고르지 않은 사각 판 + 네 귀 리벳 (그룹 원점이 판 가운데) */
function patchPlate(M: Mats, w: number, h: number, m: THREE.Material = M.patch, skew = 0.15): THREE.Group {
  const p = new THREE.Group();
  const pts: P2[] = [[-w / 2, -h / 2], [w / 2, -h / 2 + h * skew * 0.4], [w / 2 - w * skew * 0.3, h / 2], [-w / 2 + w * skew * 0.2, h / 2 - h * skew * 0.5]];
  p.add(mesh(facePlate(pts, 0.03, 0.008), m));
  for (const [z, y] of pts) rivet(p, V(0.02, y * 0.78, z * 0.8), 0.016, M.steel);
  return p;
}

/* ─────────────── 굴착 인부 ─────────────── */
function rigger(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const { suit, dark, patch, steel, yel, red, skin, weld, glow, hot } = M;
  const walk = ph >= 0 && ph < 1;
  const STRIDE = 0.5, DUTY = 0.62;
  const bob = walk ? 0.03 * Math.cos(ph * TAU * 2) : 0, sway = walk ? Math.sin(ph * TAU) : 0;
  const hipY = 0.84 + bob;
  // 다리: 두꺼운 작업 바지, 노란 무릎 보호대, 쇠 앞코 작업화
  for (const s of [-1, 1]) {
    const [dx, up] = step(ph, s > 0 ? 0 : 0.5, STRIDE, 0.14, DUTY);
    const hip = V(-0.02, hipY - 0.05, s * 0.14), foot = V(0.03 + dx, up, s * 0.16);
    const ankle = foot.clone().add(V(-0.03, 0.13, 0));
    const knee = joint(hip, ankle, 0.38, 0.36, V(1, 0, 0));
    strut(g, hip, knee, seg(0.095), 0.17, suit, X);
    strut(g, knee, ankle, seg(0.08, 0.9), 0.15, suit, X);
    const kp = mesh(new THREE.OctahedronGeometry(0.075, 0).scale(0.7, 1.1, 1), yel, knee.x + 0.06, knee.y, knee.z); g.add(kp);
    const ft = mesh(prism([[0.21, 0], [0.19, 0.08], [0.05, 0.15], [-0.1, 0.14], [-0.11, 0]], 0.16, 0.02), dark, foot.x, foot.y, foot.z);
    ft.rotation.z = -up * 0.8; g.add(ft);
    const toe = mesh(new THREE.OctahedronGeometry(0.06, 0).scale(1, 0.7, 1.3), steel, foot.x + 0.16, foot.y + 0.06, foot.z); g.add(toe);
  }
  const up = new THREE.Group(); up.position.set(0, hipY, 0); up.rotation.set(sway * 0.04, sway * 0.07, -0.08); g.add(up);
  // 골반 · 연장 허리띠(주머니 둘, 매달린 망치)
  const PEL: P2[] = [[0.13, 0], [0.07, 0.18], [-0.12, 0.17], [-0.15, 0], [-0.12, -0.17], [0.07, -0.18]];
  up.add(mesh(hull([[PEL, -0.1, 0.85], [PEL, 0.08, 1]]), dark));
  up.add(mesh(hull([[PEL, 0.06, 1.12], [PEL, 0.14, 1.12]]), weld));
  for (const s of [-1, 1]) up.add(mesh(hull([[[[0.06, 0], [0.04, 0.06], [-0.06, 0.06], [-0.07, 0]], -0.06, 1], [[[0.05, 0], [0.03, 0.05], [-0.05, 0.05], [-0.06, 0]], 0.1, 1]]), patch, 0.08, 0, s * 0.19));
  up.add(mesh(new THREE.BoxGeometry(0.025, 0.2, 0.025), dark, -0.02, -0.03, 0.22));
  up.add(mesh(new THREE.BoxGeometry(0.1, 0.04, 0.045), steel, -0.02, -0.13, 0.22));                                   // 망치 머리
  // 몸통: 앞으로 굽은 땅딸막한 가슴, 앞판(멜빵 작업복)에 덧댄 고철판과 비스듬한 용접 자국
  const CH: P2[] = [[0.17, 0], [0.13, 0.2], [-0.09, 0.22], [-0.17, 0.12], [-0.17, -0.12], [-0.09, -0.22], [0.13, -0.2]];
  up.add(mesh(hull([[CH, 0.12, 0.9], [CH, 0.36, 1.05], [CH, 0.58, 1.08], [CH, 0.7, 0.8]]), suit));
  const bib = patchPlate(M, 0.24, 0.2); bib.position.set(0.17, 0.42, 0.02); bib.rotation.set(0.12, 0, -0.08); up.add(bib);
  const wl = mesh(new THREE.BoxGeometry(0.025, 0.03, 0.3), weld, 0.175, 0.58, -0.02); wl.rotation.x = -0.4; up.add(wl);
  // 어깨판: 왼쪽은 크고 두꺼운 고철판 두 장, 오른쪽은 작은 노란 판 (짝짝이)
  const padL = mesh(hull([[[[0.15, 0], [0.04, 0.13], [-0.14, 0.1], [-0.15, -0.08], [0.06, -0.1]], 0, 1], [[[0.1, 0], [0.02, 0.08], [-0.1, 0.06], [-0.1, -0.04]], 0.11, 1]]), patch, 0, 0.66, -0.27);
  padL.rotation.x = 0.4; up.add(padL);
  rivet(up, V(0.06, 0.76, -0.31), 0.02, steel); rivet(up, V(-0.06, 0.76, -0.31), 0.02, steel);
  const padR = mesh(hull([[[[0.1, 0], [0.02, 0.09], [-0.1, 0.07], [-0.1, -0.05]], 0, 1], [[[0.06, 0], [0, 0.05], [-0.06, 0.04]], 0.07, 1]]), yel, 0, 0.68, 0.26);
  padR.rotation.x = -0.35; up.add(padR);
  // 목 · 머리 · 안전모(챙 + 전조등) · 보안경
  up.add(mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.08, 6), skin, 0.02, 0.76, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 10, 7).scale(0.13, 0.14, 0.12), skin, 0.03, 0.88, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, Math.PI / 2).scale(0.17, 0.13, 0.16), yel, 0.02, 0.93, 0));
  up.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 12).scale(1.1, 1, 0.95), yel, 0.04, 0.93, 0));
  up.add(mesh(new THREE.BoxGeometry(0.04, 0.035, 0.18), yel, 0.15, 1.02, 0));                                           // 모자 앞 등 받침
  up.add(lit(new THREE.CylinderGeometry(0.035, 0.035, 0.025, 8).rotateZ(Math.PI / 2), hot, 0.175, 1.02, 0));            // 전조등
  up.add(mesh(new THREE.BoxGeometry(0.04, 0.045, 0.2), dark, 0.14, 0.88, 0));                                             // 보안경
  // 등짐 틀: 쇠 막대 틀에 빨간 공기통, 감은 호스
  for (const s of [-1, 1]) tube(up, V(-0.2, 0.12, s * 0.12), V(-0.22, 0.86, s * 0.12), 0.022, 0.022, steel, 5);
  for (const y of [0.25, 0.62]) tube(up, V(-0.21, y, -0.13), V(-0.21, y, 0.13), 0.02, 0.02, steel, 5);
  up.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.48, 10), red, -0.34, 0.44, 0.05));
  up.add(mesh(new THREE.SphereGeometry(0.11, 10, 4, 0, TAU, 0, Math.PI / 2), red, -0.34, 0.68, 0.05));
  up.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 6), steel, -0.34, 0.8, 0.05));                                 // 밸브
  up.add(mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 10), weld, -0.34, 0.3, 0.05));                               // 덧댄 띠
  const coil = mesh(new THREE.TorusGeometry(0.1, 0.025, 4, 10), dark, -0.3, 0.32, -0.15); coil.rotation.y = 0.3; up.add(coil);
  // 크레인 팔: 등짐 틀에서 솟은 기둥, 왼어깨 위로 뻗은 붐, 늘어뜨린 줄 끝 노란 갈고리
  const mast0 = V(-0.24, 0.7, -0.1), mast1 = V(-0.24, 1.06, -0.12), tip = V(0.12, 1.0, -0.4);
  strut(up, mast0, mast1, [[0, 0.04], [1, 0.035], [1, -0.035], [0, -0.04]], 0.07, yel, X, 0.01);
  strut(up, mast1, tip, [[0, 0.05], [0.12, 0.06], [1, 0.03], [1, -0.02], [0, -0.04]], 0.06, yel, V(0, 1, 0), 0.01);
  for (let i = 0; i < 3; i++) { const p = mast1.clone().lerp(tip, 0.2 + i * 0.27); rivet(up, p.add(V(0, 0.05, 0)), 0.014, steel); }
  tube(up, mast0.clone().add(V(0, 0.08, 0)), mast1.clone().lerp(tip, 0.55), 0.015, 0.015, steel, 4);                       // 받침 피스톤
  up.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8).rotateX(Math.PI / 2), dark, mast1.x, mast1.y, mast1.z)); // 도르래
  const hookY = 0.62 + (walk ? 0.03 * Math.sin(ph * TAU) : 0);
  tube(up, tip, V(tip.x, hookY, tip.z), 0.008, 0.008, dark, 3);
  const hook = mesh(new THREE.TorusGeometry(0.04, 0.012, 3, 6, Math.PI * 1.4), yel, tip.x, hookY - 0.035, tip.z); hook.rotation.z = Math.PI * 0.8; up.add(hook);
  // 못총: 굵은 몸통, 아래 노란 탄띠 드럼, 앞 못 구멍
  const gy = 1.26 + bob * 0.6, gz = 0.1;
  const gun = new THREE.Group(); gun.position.set(0.12, gy, gz); g.add(gun);
  gun.add(mesh(prism([[-0.12, -0.04], [0.08, -0.07], [0.46, -0.05], [0.5, 0.02], [0.4, 0.08], [0.02, 0.1], [-0.14, 0.05]], 0.12, 0.02), dark));
  gun.add(mesh(prism([[0.04, 0.08], [0.36, 0.08], [0.3, 0.12], [0.08, 0.12]], 0.09, 0.01), patch));                       // 윗덮개(덧댄 판)
  gun.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 10).rotateX(Math.PI / 2), yel, 0.22, -0.1, 0));               // 탄띠 드럼
  gun.add(mesh(prism([[0.1, -0.05], [0.2, -0.05], [0.17, -0.18], [0.1, -0.18]], 0.06, 0.01), steel));                     // 손잡이
  gun.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.24, 8).rotateZ(-Math.PI / 2), steel, 0.6, 0, 0));               // 총열
  gun.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 8).rotateZ(-Math.PI / 2), weld, 0.52, 0, 0));
  gun.add(lit(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 6).rotateZ(-Math.PI / 2), glow, 0.73, 0, 0));
  // 공기 호스: 공기통 밑 → 허리 옆 → 못총 꽁무니
  up.updateMatrixWorld(true); g.updateMatrixWorld(true);
  const h0 = up.localToWorld(V(-0.34, 0.22, 0.12)), h1 = up.localToWorld(V(-0.1, 0.02, 0.27)), h2 = V(0.0, gy - 0.02, gz + 0.02);
  tube(g, h0, h1, 0.02, 0.02, dark, 5); tube(g, h1, h2, 0.02, 0.02, dark, 5);
  // 팔: 어깨 → 손잡이 · 앞손 (팔뚝에 덧댄 판)
  for (const s of [-1, 1]) {
    const S = up.localToWorld(V(-0.01, 0.64, s * 0.25)), hand = s > 0 ? V(0.27, gy - 0.12, gz) : V(0.5, gy - 0.05, gz - 0.03);
    const el = joint(S, hand, 0.32, 0.33, V(-0.4, -1, s * 0.6));
    strut(g, S, el, seg(0.065), 0.12, suit, Z);
    strut(g, el, hand, seg(0.055, 0.85), 0.11, suit, Z);
    const [b0, b1] = cut(el, hand, 0.06);
    strut(g, b0, b1, [[0, 0.07], [1, 0.06], [1, 0.03], [0, 0.03]], 0.13, patch, V(0, 1, 0), 0.008);                         // 팔뚝 덧판
    g.add(mesh(new THREE.BoxGeometry(0.09, 0.08, 0.08), dark, hand.x, hand.y, hand.z));                                    // 장갑
  }
  return g;
}

/* ─────────────── 땜장이 드론 ─────────────── */
function tinker(ph: number): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const { suit, dark, patch, steel, yel, weld, glow, hot } = M;
  const t = ph >= 0 ? ph : 0, on = ph >= 0;
  const y = 1.18 + (on ? Math.sin(t * TAU) * 0.06 : 0);
  const body = new THREE.Group(); body.position.set(0, y, 0); body.rotation.z = on ? -0.06 + 0.04 * Math.sin(t * TAU) : -0.04; g.add(body);
  // 몸통: 옆으로 눕힌 팔각 고철 통 (앞이 조금 좁다)
  const O = ngon(8, 0.27, 0.25, Math.PI / 8);
  body.add(mesh(hullX([[O, -0.36, 0.8], [O, -0.28, 1], [O, 0.2, 1], [O, 0.32, 0.78]]), suit));
  // 덧댄 판: 양옆 짝짝이, 위 노란 칠 판, 둘레 용접 띠
  const pl = patchPlate(M, 0.3, 0.2); pl.position.set(-0.02, 0.02, 0.27); pl.rotation.y = -Math.PI / 2; body.add(pl);
  const pr = patchPlate(M, 0.22, 0.24, yel); pr.position.set(0.06, -0.02, -0.27); pr.rotation.y = Math.PI / 2; body.add(pr);
  const top = patchPlate(M, 0.34, 0.2, patch); top.position.set(-0.04, 0.255, 0); top.rotation.set(0, 0, Math.PI / 2); body.add(top);
  body.add(mesh(hullX([[O, -0.05, 1.05], [O, 0.0, 1.05]]), weld));
  // 앞 눈: 큰 렌즈 하나 + 짝 안 맞는 작은 보조 렌즈
  body.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 8).rotateZ(-Math.PI / 2), dark, 0.34, 0.04, 0.04));
  body.add(lit(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 10).rotateZ(-Math.PI / 2), glow, 0.4, 0.04, 0.04));
  body.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 6).rotateZ(-Math.PI / 2), steel, 0.32, 0.11, -0.13));
  body.add(lit(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 6).rotateZ(-Math.PI / 2), hot, 0.37, 0.11, -0.13));
  // 뒤: 늘어진 케이블 다발 둘
  for (const s of [-1, 1]) {
    const c = mesh(new THREE.TorusGeometry(0.1, 0.018, 3, 8, Math.PI), dark, -0.38, -0.04, s * 0.09); c.rotation.set(0, Math.PI / 2, Math.PI / 2 + s * 0.3); body.add(c);
  }
  // 회전 날개: 기둥 셋에 받친 둘레 테, 테 안에서 도는 날 둘
  const ry = 0.42;
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 6 + k * TAU / 3;
    tube(body, V(Math.cos(a) * 0.14, 0.2, Math.sin(a) * 0.14), V(Math.cos(a) * 0.4, ry, Math.sin(a) * 0.4), 0.018, 0.014, steel, 4);
  }
  body.add(mesh(new THREE.TorusGeometry(0.44, 0.035, 4, 16).rotateX(Math.PI / 2), yel, 0, ry, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 6), dark, 0, ry - 0.06, 0));
  const rotor = new THREE.Group(); rotor.position.set(0, ry + 0.02, 0); rotor.rotation.y = on ? t * TAU * 2 : 0.4; body.add(rotor);
  for (let k = 0; k < 2; k++) {
    const b = mesh(prism([[0, -0.03], [0.38, -0.05], [0.4, 0.02], [0, 0.04]], 0.015, 0.004).rotateX(Math.PI / 2), dark); b.rotation.y = k * Math.PI; rotor.add(b);
  }
  // 아래 두 팔: 오른쪽(+z) 용접 토치(끝에 불꽃), 왼쪽(-z) 스패너 집게. 고치는 손놀림으로 까딱인다
  const wob = on ? Math.sin(t * TAU * 2) : 0;
  body.updateMatrixWorld(true); g.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const sh = body.localToWorld(V(0.08, -0.22, s * 0.12));
    g.add(mesh(new THREE.OctahedronGeometry(0.06, 0), steel, sh.x, sh.y, sh.z));
    const hand = V(0.5 + (s > 0 ? wob * 0.04 : -wob * 0.03), y - 0.6 + (s > 0 ? wob * 0.03 : 0), s * 0.15);
    const el = joint(sh, hand, 0.3, 0.3, V(-0.3, 1, 0));
    strut(g, sh, el, seg(0.04), 0.07, s > 0 ? dark : steel, Z);
    g.add(mesh(new THREE.OctahedronGeometry(0.04, 0), yel, el.x, el.y, el.z));
    strut(g, el, hand, seg(0.035, 0.8), 0.06, s > 0 ? dark : steel, Z);
    const dir = hand.clone().sub(el).normalize();
    if (s > 0) {
      // 용접 토치: 쇠 대롱 + 뜨거운 끝 + 튀는 불꽃 셋
      tube(g, hand, hand.clone().addScaledVector(dir, 0.12), 0.03, 0.018, weld, 6);
      const fl = hand.clone().addScaledVector(dir, 0.15);
      g.add(lit(new THREE.SphereGeometry(0.045, 6, 4), hot, fl.x, fl.y, fl.z));
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + t * TAU * 3, r = 0.07 + 0.03 * ((k + Math.floor(t * 8)) % 2);
        g.add(lit(new THREE.OctahedronGeometry(0.016, 0), glow, fl.x + Math.cos(a) * r * 0.5, fl.y - 0.02 - k * 0.025, fl.z + Math.sin(a) * r));
      }
    } else {
      // 스패너 집게: 손목 + 입 벌린 C 자 머리
      const w = new THREE.Group(); w.position.copy(hand); w.quaternion.setFromUnitVectors(V(1, 0, 0), dir); g.add(w);
      w.add(mesh(prism([[0, -0.03], [0.1, -0.035], [0.1, 0.035], [0, 0.03]], 0.04, 0.006), steel));
      w.add(mesh(prism([[0.08, -0.04], [0.2, -0.09], [0.24, -0.05], [0.16, -0.02], [0.16, 0.02], [0.24, 0.05], [0.2, 0.09], [0.08, 0.04]], 0.04, 0.008), patch));
    }
  }
  return g;
}

/* ─────────────── 정찰 바이크 ─────────────── */
function scout(): THREE.Group {
  const g = new THREE.Group(); const M = mats(); const { suit, dark, patch, steel, yel, red, weld, glow, hot } = M;
  const FX = 0.95, RX = -0.72, R = 0.34;
  // 바퀴: 굵은 타이어, 노란 바퀴통, 바퀴살 셋
  for (const [x, r] of [[FX, R], [RX, R + 0.02]] as const) {
    g.add(mesh(new THREE.TorusGeometry(r - 0.07, 0.085, 6, 14), dark, x, r, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.17, 6).rotateX(Math.PI / 2), yel, x, r, 0));
    for (let k = 0; k < 3; k++) { const sp = mesh(new THREE.BoxGeometry(0.03, (r - 0.08) * 2, 0.03), steel, x, r, 0); sp.rotation.z = k * Math.PI / 3; g.add(sp); }
  }
  // 차체 뼈대: 옆에서 본 윤곽 판 (앞 조향 머리 → 아래 엔진 칸 → 뒤 꼬리)
  g.add(mesh(prism([[0.78, 0.96], [0.62, 1.0], [-0.2, 0.86], [-0.7, 0.88], [-0.86, 0.8], [-0.6, 0.56], [-0.1, 0.42], [0.45, 0.48], [0.82, 0.86]], 0.14, 0.02), suit));
  // 앞 포크 · 뒤 스윙암
  for (const s of [-1, 1]) {
    tube(g, V(0.76, 0.98, s * 0.07), V(FX, R, s * 0.09), 0.028, 0.028, steel, 6);
    strut(g, V(-0.1, 0.52, s * 0.1), V(RX, R + 0.02, s * 0.1), [[0, 0.06], [1, 0.035], [1, -0.035], [0, -0.06]], 0.04, dark, V(0, 1, 0), 0.008);
  }
  tube(g, V(0.62, 0.62, 0), V(-0.3, 0.98, 0), 0.03, 0.03, steel, 5);                                                       // 뒤 완충 피스톤
  // 엔진: 깎인 덩어리 + 냉각 핀 + 배기관
  const EN: P2[] = [[0.2, 0], [0.12, 0.16], [-0.16, 0.16], [-0.22, 0], [-0.16, -0.16], [0.12, -0.16]];
  g.add(mesh(hull([[EN, 0.4, 0.9], [EN, 0.62, 1], [EN, 0.74, 0.85]]), steel, 0.12, 0, 0));
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(0.03, 0.18, 0.38), dark, 0.0 + i * 0.1, 0.62, 0));
  tube(g, V(0.0, 0.5, 0.17), V(-0.6, 0.62, 0.2), 0.04, 0.035, dark, 6);
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 6).rotateZ(Math.PI / 2 + 0.2), weld, -0.64, 0.63, 0.2));
  // 연료통: 노란 칠이 벗겨진 덩어리 + 덧댄 판
  const TK: P2[] = [[0.24, 0], [0.16, 0.15], [-0.18, 0.14], [-0.24, 0], [-0.18, -0.14], [0.16, -0.15]];
  g.add(mesh(hull([[TK, 0.9, 0.9], [TK, 1.02, 1], [TK, 1.1, 0.7]]), yel, 0.36, 0, 0));
  const tp = patchPlate(M, 0.18, 0.1); tp.position.set(0.32, 1.0, 0.15); tp.rotation.y = -Math.PI / 2 + 0.1; g.add(tp);
  // 앞 덮개: 앞으로 비스듬한 고철판 두 장을 겹쳐 리벳으로 박음 + 전조등 둘
  const fr = new THREE.Group(); fr.position.set(0.86, 1.02, 0); fr.rotation.z = -0.55; g.add(fr);
  fr.add(mesh(facePlate([[-0.2, -0.14], [0.2, -0.14], [0.17, 0.12], [0.05, 0.2], [-0.12, 0.17]], 0.04), patch));
  const fr2 = patchPlate(M, 0.2, 0.14, suit); fr2.position.set(0.03, -0.02, 0.06); fr.add(fr2);
  for (const s of [-1, 1]) { fr.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 8).rotateZ(-Math.PI / 2), dark, 0.03, -0.08, s * 0.09)); fr.add(lit(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 8).rotateZ(-Math.PI / 2), hot, 0.07, -0.08, s * 0.09)); }
  // 핸들
  tube(g, V(0.72, 1.12, -0.24), V(0.72, 1.12, 0.24), 0.018, 0.018, dark, 5);
  tube(g, V(0.76, 0.98, 0), V(0.72, 1.12, 0), 0.025, 0.025, steel, 5);
  // 엎드린 운전수: 작업 외투 상체, 접은 다리, 핸들 잡은 팔, 쌍안 센서 투구
  const torso = mesh(hull([[[[0.16, 0], [0.1, 0.15], [-0.14, 0.16], [-0.18, 0], [-0.14, -0.16], [0.1, -0.15]], 0, 1], [[[0.12, 0], [0.06, 0.12], [-0.1, 0.12], [-0.13, 0]], 0.36, 1]]), suit, 0.0, 1.0, 0);
  torso.rotation.z = -1.0; g.add(torso);
  g.add(mesh(hull([[[[0.1, 0], [0.04, 0.12], [-0.1, 0.11], [-0.12, 0], [-0.1, -0.11], [0.04, -0.12]], 0, 1], [[[0.06, 0], [0, 0.08], [-0.08, 0.08]], 0.08, 1]]), dark, -0.22, 0.92, 0));   // 안장
  for (const s of [-1, 1]) {
    const hip = V(-0.14, 1.0, s * 0.13), foot = V(0.12, 0.6, s * 0.2), knee = joint(hip, foot, 0.32, 0.32, V(1, 0.5, 0));
    strut(g, hip, knee, seg(0.07), 0.13, dark, Z); strut(g, knee, foot, seg(0.06, 0.8), 0.12, dark, Z);
    g.add(mesh(prism([[0.12, 0], [0.1, 0.07], [-0.06, 0.08], [-0.07, 0]], 0.1, 0.015), dark, foot.x, foot.y - 0.04, foot.z));
    const sh = V(0.24, 1.3, s * 0.15), hand = V(0.72, 1.12, s * 0.21), el = joint(sh, hand, 0.27, 0.27, V(0, -1, s * 0.5));
    strut(g, sh, el, seg(0.05), 0.1, suit, Z); strut(g, el, hand, seg(0.045, 0.8), 0.09, suit, Z);
  }
  const hx = 0.4, hy = 1.42;
  g.add(mesh(new THREE.SphereGeometry(1, 10, 7).scale(0.15, 0.13, 0.13), dark, hx, hy, 0));                                // 투구
  const sp = patchPlate(M, 0.14, 0.08, yel); sp.position.set(hx - 0.02, hy + 0.1, 0); sp.rotation.z = Math.PI / 2 - 0.3; g.add(sp);
  for (const s of [-1, 1]) {                                                                                                   // 쌍안 센서
    g.add(mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.14, 8).rotateZ(-Math.PI / 2), steel, hx + 0.16, hy + 0.01, s * 0.055));
    g.add(lit(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8).rotateZ(-Math.PI / 2), glow, hx + 0.24, hy + 0.01, s * 0.055));
  }
  // 뒤 짐받이: 노끈으로 묶은 고철 상자, 빨간 기름통
  g.add(mesh(prism([[-0.5, 0.88], [-0.98, 0.84], [-1.0, 0.9], [-0.5, 0.94]], 0.4, 0.01), steel));
  g.add(mesh(new THREE.BoxGeometry(0.26, 0.18, 0.3), patch, -0.74, 1.02, -0.02));
  g.add(mesh(new THREE.BoxGeometry(0.27, 0.025, 0.32), dark, -0.74, 1.06, -0.02));
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 8).rotateX(Math.PI / 2), red, -0.9, 0.98, 0.18));
  // 쌍안 감시 장치: 짐받이에서 솟은 기둥 위 쌍안 머리
  tube(g, V(-0.84, 0.94, -0.16), V(-0.86, 1.36, -0.16), 0.02, 0.018, steel, 5);
  const eye = new THREE.Group(); eye.position.set(-0.86, 1.4, -0.16); eye.rotation.y = 0.35; g.add(eye);
  eye.add(mesh(prism([[-0.08, -0.05], [0.1, -0.05], [0.12, 0.04], [-0.06, 0.06]], 0.2, 0.012), suit));
  for (const s of [-1, 1]) {
    eye.add(mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.14, 8).rotateZ(-Math.PI / 2), dark, 0.16, 0, s * 0.055));
    eye.add(lit(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8).rotateZ(-Math.PI / 2), glow, 0.235, 0, s * 0.055));
  }
  // 긴 안테나 둘(하나는 깃발): 뒤로 휘어 솟는다
  tube(g, V(-0.95, 0.94, 0.12), V(-1.1, 1.72, 0.12), 0.014, 0.008, dark, 4);
  g.add(lit(new THREE.OctahedronGeometry(0.035, 0), hot, -1.1, 1.74, 0.12));
  tube(g, V(-0.6, 0.94, 0.2), V(-0.68, 1.4, 0.22), 0.012, 0.007, dark, 4);
  g.add(mesh(prism([[0, 0], [-0.16, -0.03], [-0.14, -0.1], [0, -0.1]], 0.012, 0), red, -0.66, 1.38, 0.22));
  // 옆 기관총 + 탄 상자
  tube(g, V(0.1, 0.84, 0.24), V(0.78, 0.84, 0.26), 0.028, 0.024, dark, 6);
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.12, 0.08), steel, 0.12, 0.84, 0.26));
  g.add(mesh(new THREE.BoxGeometry(0.14, 0.12, 0.1), yel, 0.1, 0.72, 0.26));
  g.add(lit(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 6).rotateZ(-Math.PI / 2), glow, 0.79, 0.84, 0.26));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { brn_rigger: rigger, brn_tinker: tinker, brn_scout: () => scout() };
