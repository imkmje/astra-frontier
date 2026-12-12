/**
 * 개발용: 벨로(결투 기사) 시안 (models.html?knight=1). 고른 것만 knightModel 로 옮긴다.
 * 방향: 중세 판갑이 아니라 레녹스 강화복(시안 H)과 같은 각진 마디·건메탈·빛 이음선으로 지은 '동력 장갑 결투병'.
 * 앞은 +X, 위는 +Y. 몸 높이 약 2.1. 서 있는 자세: 대검 끝을 땅에 꽂고 두 손을 칼자루에 얹는다.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowMat, lit, mesh } from '../render3d/frontierModels';
import { kitOf, seg, type Kit } from '../render3d/suitModel';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);
const UP = V(0, 1, 0);
const rb = (x: number, y: number, z: number, r = 0.015) => new RoundedBoxGeometry(x, y, z, 2, r);
/** 옆모습(x 앞뒤, y 높이)을 두께 w 로 민 판 (z 가운데) */
const slab = (pts: Array<[number, number]>, w: number, bev = 0.006) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => V2(x, y))), { depth: w, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 1 }).translate(0, 0, -w / 2);

interface Look { kit: Kit; helm: 'crest' | 'horn' | 'visor'; back: 'vanes' | 'coat'; big?: boolean; core: number }

function along(g: THREE.Object3D, at: THREE.Vector3, dir: THREE.Vector3): THREE.Group {
  const o = new THREE.Group(); o.position.copy(at); o.quaternion.setFromUnitVectors(UP, dir.clone().normalize()); g.add(o); return o;
}

/** 기술 대검: 밝은 칼날 판 + 짙은 칼등 + 가운데 달군 열선, 기계식 가드 */
function sword(o: THREE.Object3D, k: Kit, len: number, w: number): void {
  o.add(mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.36, 6), k.under, 0, 0.18, 0));
  o.add(mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.06, 6), k.armor, 0, 0, 0));
  o.add(mesh(rb(0.11, 0.09, w * 2.8, 0.02), k.armor, 0, 0.4, 0));
  for (const s of [-1, 1]) o.add(lit(new THREE.BoxGeometry(0.112, 0.012, 0.04), k.seam, 0, 0.4, s * w * 0.95));
  const bl = new THREE.Shape([V2(-w * 0.8, 0), V2(w * 0.8, 0), V2(w, len * 0.12), V2(w, len * 0.8), V2(0, len), V2(-w, len * 0.8), V2(-w, len * 0.12)]);
  o.add(mesh(new THREE.ExtrudeGeometry(bl, { depth: 0.022, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 1 }).translate(0, 0.44, -0.011), k.plate));
  o.add(lit(new THREE.BoxGeometry(w * 0.16, len * 0.74, 0.036), k.seam, 0, 0.44 + len * 0.42, 0));
}

function knight(L: Look): THREE.Group {
  const k = L.kit, g = new THREE.Group();
  const core = glowMat(L.core, 4);
  // 다리: 조금 벌려 버티고 선다
  for (const s of [1, -1]) {
    const hip = V(0, 1.0, 0.13 * s), knee = V(0.08, 0.54, 0.16 * s), foot = V(0.0, 0.09, 0.17 * s);
    seg(g, hip, knee, 0.105, 0.08, k);
    g.add(mesh(new THREE.ConeGeometry(0.07, 0.18, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.8), k.plate, knee.x + 0.08, knee.y, knee.z));
    seg(g, knee, foot, 0.08, 0.06, k);
    g.add(mesh(rb(0.26, 0.09, 0.13, 0.02), k.under, foot.x + 0.04, foot.y - 0.04, foot.z));
    g.add(mesh(slab([[0, 0], [0.12, 0], [0.04, 0.07]], 0.11), k.armor, foot.x + 0.1, foot.y - 0.085, foot.z));
    // 엉덩이 옆 장갑
    const hp = mesh(rb(0.2, 0.26, 0.03, 0.01), k.armor, 0.0, 0.92, s * 0.23); hp.rotation.x = s * -0.22; g.add(hp);
  }
  // 골반·허리·가슴 (레녹스 강화복의 역삼각 가슴을 더 두껍게)
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.16, 8).scale(0.8, 1, 1.1), k.under, 0, 0.98, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.22, 8).scale(0.8, 1, 1), k.under, 0, 1.15, 0));
  for (let i = 0; i < 3; i++) g.add(mesh(rb(0.05, 0.04, 0.22 - i * 0.02, 0.01), k.plate, 0.12, 1.08 + i * 0.055, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.34, 0.17, 0.48, 6).scale(0.62, 1, 1.15), k.armor, 0, 1.48, 0));
  for (const s of [1, -1]) {
    const p = mesh(rb(0.07, 0.3, 0.17, 0.015), k.plate, 0.17, 1.52, s * 0.12); p.rotation.x = s * 0.14; p.rotation.z = -0.1; g.add(p);
    g.add(lit(new THREE.BoxGeometry(0.01, 0.26, 0.01), k.seam, 0.19, 1.42, s * 0.23));
  }
  g.add(lit(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 6).rotateZ(Math.PI / 2), core, 0.21, 1.56, 0));
  g.add(mesh(new THREE.TorusGeometry(0.072, 0.016, 6, 6).rotateY(Math.PI / 2), k.under, 0.21, 1.56, 0));
  // 어깨: 큰 육각 덮개 두 겹. big 이면 왼쪽(−z)이 방패처럼 크다
  for (const s of [1, -1]) {
    const big = L.big && s < 0;
    const sc = big ? 1.45 : 1;
    const a = mesh(new THREE.CylinderGeometry(0.12 * sc, 0.17 * sc, 0.16 * sc, 6).scale(1.25, 1, 1), k.armor, 0, 1.68, 0.33 * s); a.rotation.x = -s * 0.38; g.add(a);
    const b = mesh(rb(0.22 * sc, 0.03, 0.14 * sc, 0.01), k.plate, 0, 1.77, 0.35 * s); b.rotation.x = -s * 0.3; g.add(b);
    g.add(lit(new THREE.BoxGeometry(0.16 * sc, 0.012, 0.012), k.seam, 0.04, 1.62, 0.43 * s * (big ? 1.2 : 1)));
  }
  // 팔: 두 손을 칼자루 끝에 겹쳐 얹는다
  for (const s of [1, -1]) {
    const sh = V(0, 1.62, 0.32 * s), el = V(0.16, 1.32, 0.3 * s), hd = V(0.36, 1.2, 0.04 * s);
    seg(g, sh, el, 0.065, 0.055, k);
    seg(g, el, hd, 0.06, 0.065, k);
    g.add(mesh(rb(0.09, 0.08, 0.09, 0.02), k.under, hd.x, hd.y, hd.z));
  }
  sword(along(g, V(0.38, 1.28, 0), V(0.02, -1, 0)), k, 1.3, 0.08);
  // 투구
  g.add(mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.09, 8), k.under, 0, 1.76, 0));
  if (L.helm === 'crest') {
    // 좁은 육각 투구 + 정수리에서 뒤로 넘어가는 칼날 볏 + T 자 눈빛
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.16, 6).scale(1.2, 1, 0.92), k.armor, 0, 1.87, 0));
    g.add(mesh(new THREE.SphereGeometry(1, 6, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.12, 0.08, 0.1), k.armor, 0, 1.95, 0));
    g.add(mesh(slab([[0.08, 0], [0.13, 0.01], [-0.06, 0.09], [-0.24, 0.02]], 0.018), k.plate, 0, 1.98, 0));
    g.add(lit(new THREE.BoxGeometry(0.02, 0.014, 0.15), k.seam, 0.125, 1.92, 0));
    g.add(lit(new THREE.BoxGeometry(0.02, 0.07, 0.014), k.seam, 0.125, 1.87, 0));
    g.add(mesh(rb(0.06, 0.08, 0.16, 0.01), k.plate, 0.1, 1.82, 0));
  } else if (L.helm === 'horn') {
    // 앞으로 뾰족한 쐐기 투구 + 관자놀이에서 뒤로 뻗은 뿔 날개 두 장
    g.add(mesh(slab([[-0.11, 0], [0.08, 0], [0.17, 0.09], [0.06, 0.23], [-0.1, 0.21]], 0.19), k.armor, 0, 1.79, 0));
    g.add(lit(slab([[0.09, 0.1], [0.16, 0.1], [0.11, 0.13]], 0.18, 0.002), k.seam, 0, 1.79, 0));
    for (const s of [1, -1]) {
      const f = mesh(slab([[0, 0], [0.05, 0.03], [-0.27, 0.19], [-0.31, 0.16]], 0.014), k.plate, 0, 1.93, s * 0.1); f.rotation.x = s * -0.3; g.add(f);
    }
  } else {
    // 둥근 육각 투구 + 얼굴 전체 가로 빛띠 + 턱판
    g.add(mesh(new THREE.CylinderGeometry(0.105, 0.11, 0.2, 8).scale(1.05, 1, 0.95), k.armor, 0, 1.88, 0));
    g.add(mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.11, 0.06, 0.1), k.armor, 0, 1.98, 0));
    g.add(lit(new THREE.BoxGeometry(0.02, 0.03, 0.18), k.seam, 0.112, 1.9, 0));
    g.add(mesh(new THREE.BoxGeometry(0.05, 0.08, 0.15), k.plate, 0.1, 1.82, 0));
  }
  // 등
  g.add(mesh(rb(0.16, 0.34, 0.28, 0.03), k.under, -0.18, 1.46, 0));                                   // 등 동력통
  if (L.back === 'vanes') {
    // 열 방출판 두 장: 견갑골에서 바깥·아래·뒤로, 안쪽 가장자리가 달궈져 빛난다
    for (const s of [1, -1]) {
      const root = V(-0.24, 1.62, 0.1 * s), tip = V(-0.52, 1.18, 0.34 * s);
      const mid = root.clone().lerp(tip, 0.5), span = root.distanceTo(tip);
      const w = mesh(new THREE.BoxGeometry(0.07, 0.018, span), k.armor); w.position.copy(mid); w.lookAt(mid.clone().add(tip.clone().sub(root))); g.add(w);
      const sl = lit(new THREE.BoxGeometry(0.014, 0.026, span * 0.85), k.seam); sl.position.copy(mid).add(V(0.03, 0, 0)); sl.lookAt(sl.position.clone().add(tip.clone().sub(root))); g.add(sl);
    }
  } else {
    // 판 코트 자락: 허리 뒤에서 늘어진 딱딱한 판 5장 (천 망토 대신)
    for (let i = 0; i < 5; i++) {
      const z = (i - 2) * 0.09, d = Math.abs(i - 2);
      const p = mesh(rb(0.03, 0.62 - d * 0.1, 0.085, 0.01), i % 2 ? k.plate : k.armor, -0.2 - d * 0.01, 0.78 + d * 0.05, z);
      p.rotation.z = 0.16; p.rotation.x = (i - 2) * 0.08; g.add(p);
    }
    g.add(lit(new THREE.BoxGeometry(0.014, 0.014, 0.42), k.seam, -0.19, 1.06, 0));
  }
  return g;
}

export const KNIGHT_DRAFTS: Array<[string, () => THREE.Object3D]> = [
  // 가: 따뜻한 건메탈 + 상아 판 + 주황 열빛, 볏 투구, 열 방출판
  ['A', () => knight({ kit: kitOf(0x55504b, 0xcfc6b2, 0x34373c, 0xffa040, 0xffa040), helm: 'crest', back: 'vanes', core: 0xffd9a8 })],
  // 나: 흑철 + 청동 판 + 주황빛, 뿔 투구, 판 코트 자락, 왼쪽 방패 어깨
  ['B', () => knight({ kit: kitOf(0x2a2c30, 0x9a7d4c, 0x2c2e33, 0xff9a3a, 0xff9a3a), helm: 'horn', back: 'coat', big: true, core: 0xffd0a0 })],
  // 다: 상아 장갑 + 건메탈 판 + 붉은 열빛, 빛띠 투구, 열 방출판
  ['C', () => knight({ kit: kitOf(0xd6cfbf, 0x5e6268, 0x383a40, 0xff6a3a, 0xff6a3a), helm: 'visor', back: 'vanes', core: 0xffc0a0 })],
];
