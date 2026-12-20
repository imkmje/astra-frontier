/**
 * 개발용: 사람 쪽 보행기 새 생김새 시안 4개 (models.html?mech=1).
 * 같은 색(밝은 장갑판 + 어두운 뼈대 + 하늘빛 발광)으로 칠해 모양만 비교한다. 앞이 +x, 위가 +y.
 */
import * as THREE from 'three';

type P2 = [number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const std = (c: number, r: number, m: number) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const ARMOR = std(0xcfd4da, 0.42, 0.35), ARMOR2 = std(0x8c96a3, 0.5, 0.45), FRAME = std(0x2b3038, 0.55, 0.6), JOINT = std(0x1a1d22, 0.4, 0.8);
const GLOW = new THREE.MeshStandardMaterial({ color: 0x7ff0ff, emissive: 0x5fe8ff, emissiveIntensity: 3 });

function put(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o;
}
/** 옆에서 본 윤곽(x 앞, y 위)을 두께 w 로 뽑아낸 모서리 깎인 판 (가운데 정렬) */
function prism(pts: P2[], w: number, bevel = 0.05): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, w - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  geo.translate(0, 0, -(w - bevel * 2) / 2); geo.computeVertexNormals(); return geo;
}
/** 위에서 본 윤곽(x 앞, z 옆)을 높이 h 로 세운 판 */
function slab(pts: P2[], h: number, bevel = 0.05): THREE.BufferGeometry {
  return prism(pts.map(([x, z]) => [x, -z] as P2), h, bevel).rotateX(-Math.PI / 2);
}
/** 두 점을 잇는 원기둥 */
function rod(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, m: THREE.Material, seg = 8): THREE.Mesh {
  const d = b.clone().sub(a), o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), seg), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); o.castShadow = true; g.add(o); return o;
}
/** 두 점 사이에 놓인 장갑판 (옆 윤곽을 a→b 방향으로 눕혀 붙인다) */
function plateAlong(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, pts: P2[], w: number, m: THREE.Material): THREE.Mesh {
  const d = b.clone().sub(a), len = d.length();
  const o = new THREE.Mesh(prism(pts.map(([u, v]) => [u * len, v] as P2), w), m);
  o.position.copy(a); o.rotation.z = Math.atan2(d.y, d.x); o.castShadow = true;
  const h = new THREE.Group(); h.add(o); g.add(h); return o;
}
const joint = (g: THREE.Object3D, p: THREE.Vector3, r: number, z = 0.5) => put(g, new THREE.CylinderGeometry(r, r, z, 14).rotateX(Math.PI / 2), JOINT, p.x, p.y, p.z);
const ring = (g: THREE.Object3D, p: THREE.Vector3, r: number) => put(g, new THREE.TorusGeometry(r, 0.035, 6, 20), GLOW, p.x, p.y, p.z);

/** A 「사냥매」: 앞으로 숙인 낮은 쐐기 몸통 + 역관절(새 다리) 긴 다리 + 피스톤 + 세 발가락. 날렵하게 달리는 짐승 같은 실루엣 */
function draftA(): THREE.Group {
  const g = new THREE.Group(), y = 3.1;
  const body = new THREE.Group(); body.position.set(0, y, 0); body.rotation.z = -0.12; g.add(body);
  put(body, prism([[1.9, 0.05], [0.7, 0.5], [-0.8, 0.55], [-1.6, 0.2], [-1.3, -0.35], [0.6, -0.45]], 1.25, 0.08), FRAME);
  put(body, prism([[1.7, 0.18], [0.5, 0.62], [-0.9, 0.66], [-1.4, 0.4], [-0.6, 0.35], [0.6, 0.3]], 0.8, 0.06), ARMOR);   // 등 장갑
  for (const s of [-1, 1]) {
    put(body, prism([[1.2, 0.2], [0.3, 0.45], [-1.1, 0.4], [-1.35, 0.0], [-0.5, -0.38], [0.8, -0.3]], 0.12, 0.03), ARMOR, 0, 0, s * 0.68, s * 0.12);   // 옆 장갑
    put(body, new THREE.BoxGeometry(1.6, 0.04, 0.04), GLOW, -0.1, 0.02, s * 0.76);                                                     // 옆 발광 줄
  }
  put(body, prism([[2.4, -0.05], [1.85, 0.2], [1.6, 0.05], [1.75, -0.22]], 0.5, 0.04), ARMOR2);                                         // 머리
  put(body, new THREE.BoxGeometry(0.08, 0.06, 0.42), GLOW, 2.1, 0.06, 0);                                                              // 눈 틈
  for (const s of [-1, 1]) rod(body, V(1.0, -0.42, s * 0.3), V(2.6, -0.5, s * 0.3), 0.07, 0.06, FRAME, 8);                            // 아래 쌍열 포신
  put(body, new THREE.BoxGeometry(0.9, 0.22, 0.6), FRAME, 1.1, -0.46, 0);
  // 등의 드론 둥지 둘
  for (const s of [-1, 1]) { put(body, prism([[0.35, 0], [0, 0.22], [-0.45, 0.18], [-0.35, 0]], 0.32, 0.04), ARMOR2, -0.9, 0.66, s * 0.3); put(body, new THREE.SphereGeometry(0.07, 8, 6), GLOW, -0.62, 0.78, s * 0.3); }
  for (const s of [-1, 1]) {
    const hip = V(-0.25, y - 0.3, s * 0.78), knee = V(0.6, y - 1.35, s * 0.86), ankle = V(-0.45, 0.75, s * 0.9), foot = V(0.05, 0.12, s * 0.9);
    joint(g, hip, 0.3, 0.42);
    plateAlong(g, hip, knee, [[-0.15, 0.42], [0.7, 0.3], [1.05, 0.05], [0.9, -0.22], [0.1, -0.4]], 0.5, ARMOR);                                              // 넓적다리 장갑
    joint(g, knee, 0.2, 0.36); ring(g, knee.clone().setZ(s * 1.12), 0.14);
    rod(g, knee, ankle, 0.13, 0.09, FRAME, 8); rod(g, knee.clone().add(V(-0.12, 0.1, s * -0.18)), ankle.clone().add(V(0.05, 0.2, s * -0.18)), 0.045, 0.045, ARMOR2, 6);   // 정강이 + 피스톤
    joint(g, ankle, 0.12, 0.3);
    rod(g, ankle, foot, 0.09, 0.07, FRAME, 6);
    for (const a of [-0.45, 0, 0.45]) put(g, prism([[0.62, 0], [0.1, 0.12], [-0.05, 0], [0.1, -0.02]], 0.12, 0.02), ARMOR2, foot.x, 0.06, foot.z, 0, -a, 0);
    put(g, prism([[0, 0], [-0.45, 0.04], [-0.1, 0.1]], 0.1, 0.02), ARMOR2, foot.x, 0.06, foot.z);                                      // 뒤 발톱
  }
  return g;
}

/** B 「창기사」: 곧게 선 사람형 틀. 위가 넓고 허리가 잘록한 가슴, 높이 솟은 어깨판, 한 팔은 긴 광선창·한 팔은 방패 */
function draftB(): THREE.Group {
  const g = new THREE.Group(), hy = 2.8;
  // 다리: 무릎이 앞으로 살짝, 정강이에 장갑, 화살촉 발
  for (const s of [-1, 1]) {
    const hip = V(0, hy, s * 0.5), knee = V(0.35, 1.5, s * 0.55), ankle = V(-0.05, 0.38, s * 0.55);
    joint(g, hip, 0.22, 0.4); rod(g, hip, knee, 0.17, 0.13, FRAME, 8);
    plateAlong(g, hip.clone().setZ(s * 0.78), knee.clone().setZ(s * 0.78), [[0.1, 0.2], [0.9, 0.12], [0.95, -0.1], [0.1, -0.16]], 0.08, ARMOR2);
    joint(g, knee, 0.17, 0.4);
    plateAlong(g, knee, ankle, [[-0.1, 0.26], [0.35, 0.3], [1, 0.14], [1, -0.08], [0, -0.06]], 0.34, ARMOR);
    put(g, prism([[0.7, 0], [0.15, 0.22], [-0.35, 0.2], [-0.4, 0]], 0.42, 0.04), ARMOR2, ankle.x, 0.02, ankle.z);
  }
  put(g, prism([[0.35, -0.2], [0.4, 0.2], [-0.35, 0.25], [-0.4, -0.15]], 1.0, 0.05), FRAME, 0, hy, 0);                                 // 골반
  put(g, new THREE.CylinderGeometry(0.28, 0.32, 0.5, 10), JOINT, 0, hy + 0.4, 0);                                                     // 허리
  // 가슴: 앞에서 보면 역사다리꼴 (위 넓고 아래 좁다)
  const chest = new THREE.Group(); chest.position.set(0, hy + 1.2, 0); g.add(chest);
  put(chest, prism([[0.55, -0.55], [0.7, 0.2], [0.4, 0.62], [-0.5, 0.6], [-0.55, -0.5]], 0.9, 0.06), FRAME);
  for (const s of [-1, 1]) put(chest, slab([[0.75, 0], [0.62, 0.95], [-0.35, 0.85], [-0.5, 0], [0.1, -0.1]].map(([x, z]) => [x, z * s] as P2), 0.9, 0.05), ARMOR, 0, -0.25, 0);
  put(chest, new THREE.BoxGeometry(0.05, 0.05, 0.9), GLOW, 0.74, 0.05, 0);
  // 머리: 낮게 박힌 납작한 투구 + 눈 틈
  put(chest, prism([[0.5, 0], [0.42, 0.22], [-0.2, 0.3], [-0.35, 0]], 0.46, 0.05), ARMOR2, 0.05, 0.62, 0);
  put(chest, new THREE.BoxGeometry(0.06, 0.05, 0.36), GLOW, 0.52, 0.72, 0);
  // 어깨판: 위로 솟고 바깥으로 기운다
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(-0.05, 0.4, s * 0.98); sh.rotation.x = s * 0.3; sh.scale.setScalar(0.75); chest.add(sh);
    put(sh, prism([[0.6, -0.2], [0.45, 0.35], [-0.1, 0.55], [-0.6, 0.25], [-0.5, -0.25]], 0.22, 0.04), ARMOR);
    put(sh, new THREE.BoxGeometry(0.8, 0.035, 0.035), GLOW, 0, 0.1, s * 0.13);
  }
  // 오른팔: 긴 광선창
  const ra = V(0, hy + 1.45, 1.15), re = V(0.35, hy + 0.75, 1.25);
  rod(g, ra, re, 0.15, 0.13, FRAME, 8); joint(g, re, 0.14, 0.32);
  rod(g, re, re.clone().add(V(2.4, -0.05, 0)), 0.12, 0.06, ARMOR2, 8);
  put(g, new THREE.BoxGeometry(1.5, 0.05, 0.05), GLOW, re.x + 1.3, re.y + 0.13, re.z);
  // 왼팔: 방패
  const la = V(0, hy + 1.45, -1.15), le = V(0.35, hy + 0.75, -1.3);
  rod(g, la, le, 0.15, 0.13, FRAME, 8);
  put(g, prism([[0.5, -0.9], [0.65, 0.4], [0.1, 0.8], [-0.35, 0.3], [-0.2, -0.7]], 0.14, 0.04), ARMOR, le.x + 0.25, le.y, le.z - 0.22, 0.1);
  return g;
}

/** C 「거미 포대」: 낮고 넓적한 다이아몬드 몸통, 무릎이 몸보다 높이 솟은 네 다리, 등에 긴 포탑. 두 다리 로봇과 실루엣이 완전히 다르다 */
function draftC(): THREE.Group {
  const g = new THREE.Group(), y = 1.9;
  put(g, slab([[1.5, 0], [0.4, 0.95], [-1.3, 0.8], [-1.6, 0], [-1.3, -0.8], [0.4, -0.95]], 0.55, 0.08), FRAME, 0, y - 0.3, 0);
  put(g, slab([[1.2, 0], [0.3, 0.7], [-1.0, 0.6], [-1.25, 0], [-1.0, -0.6], [0.3, -0.7]], 0.25, 0.06), ARMOR, 0, y + 0.18, 0);
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(1.4, 0.04, 0.04), GLOW, -0.1, y + 0.05, s * 0.88, 0, s * 0.12);
  // 포탑
  put(g, new THREE.CylinderGeometry(0.55, 0.65, 0.3, 8), JOINT, -0.2, y + 0.55, 0);
  put(g, prism([[0.7, 0], [0.4, 0.38], [-0.7, 0.34], [-0.8, 0]], 0.75, 0.06), ARMOR2, -0.2, y + 0.65, 0);
  rod(g, V(0.4, y + 0.88, 0), V(2.9, y + 0.98, 0), 0.11, 0.08, FRAME, 10);
  put(g, new THREE.CylinderGeometry(0.15, 0.15, 0.4, 10).rotateZ(Math.PI / 2), FRAME, 2.8, y + 0.98, 0);
  put(g, new THREE.BoxGeometry(0.06, 0.05, 0.4), GLOW, 0.45, y + 0.95, 0);
  // 네 다리: 몸 → 솟은 무릎 → 땅에 박힌 뾰족 발
  for (const [ax, az] of [[0.9, 1], [-0.9, 1], [0.9, -1], [-0.9, -1]] as P2[]) {
    const hip = V(ax * 0.85, y - 0.15, az * 0.7), knee = V(ax * 1.55, y + 1.0, az * 1.7), foot = V(ax * 2.0, 0.05, az * 2.6);
    joint(g, hip, 0.2, 0.3);
    rod(g, hip, knee, 0.14, 0.11, FRAME, 8);
    put(g, new THREE.SphereGeometry(0.16, 12, 8), JOINT, knee.x, knee.y, knee.z); ring(g, knee, 0.15).lookAt(hip);
    rod(g, knee, foot, 0.1, 0.03, ARMOR2, 6);
  }
  return g;
}

/** D 「뜬 마디」: 마디마디가 이어지지 않고 빛 고리로 떠 있는 보행기. 몸통 뒤에 기울어진 고리 (볼코바의 헤일로 문과 같은 말씨) */
function draftD(): THREE.Group {
  const g = new THREE.Group(), y = 3.0;
  const body = new THREE.Group(); body.position.set(0, y, 0); g.add(body);
  put(body, new THREE.OctahedronGeometry(1, 0).scale(1.25, 0.55, 0.75), FRAME);
  put(body, new THREE.OctahedronGeometry(1, 0).scale(0.95, 0.35, 0.55), ARMOR, 0.1, 0.32, 0);
  put(body, new THREE.OctahedronGeometry(0.35, 0).scale(1.3, 0.6, 0.8), ARMOR2, 1.25, 0.05, 0);
  put(body, new THREE.SphereGeometry(0.12, 12, 8), GLOW, 1.62, 0.05, 0);
  const halo = put(body, new THREE.TorusGeometry(0.95, 0.06, 6, 40), GLOW, -0.95, 0.55, 0, 0, Math.PI / 2, 0.6);
  halo.rotation.set(0.0, Math.PI / 2, 0); halo.rotateX(-0.55);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; put(body, new THREE.OctahedronGeometry(0.12, 0), ARMOR2, -0.95 - Math.sin(0.55) * Math.sin(a) * 0.95, 0.55 + Math.cos(0.55) * Math.sin(a) * 0.95, Math.cos(a) * 0.95); }
  for (const s of [-1, 1]) {
    const hip = V(-0.1, y - 0.45, s * 0.85), knee = V(0.55, y - 1.45, s * 0.95), ankle = V(-0.35, 0.8, s * 1.0), foot = V(0.1, 0.1, s * 1.0);
    const seg = (a: THREE.Vector3, b: THREE.Vector3, w: number, m: THREE.Material) => {
      const d = b.clone().sub(a), gap = 0.16 / d.length();
      const p0 = a.clone().lerp(b, gap), p1 = a.clone().lerp(b, 1 - gap);
      plateAlong(g, p0, p1, [[0, w], [0.15, w * 1.2], [0.85, w * 0.8], [1, 0], [0.85, -w * 0.8], [0.15, -w * 1.1], [0, -w * 0.6]], w * 1.8, m);
    };
    put(g, new THREE.OctahedronGeometry(0.2, 0), ARMOR2, hip.x, hip.y, hip.z); ring(g, hip, 0.22).rotation.y = Math.PI / 2;
    seg(hip, knee, 0.2, ARMOR); put(g, new THREE.SphereGeometry(0.1, 10, 8), GLOW, knee.x, knee.y, knee.z); ring(g, knee, 0.17).rotation.y = Math.PI / 2;
    seg(knee, ankle, 0.12, FRAME); put(g, new THREE.SphereGeometry(0.08, 10, 8), GLOW, ankle.x, ankle.y, ankle.z); ring(g, ankle, 0.13).rotation.y = Math.PI / 2;
    seg(ankle, foot, 0.07, ARMOR2);
    put(g, prism([[0.6, 0], [0.05, 0.14], [-0.3, 0.06], [-0.25, 0]], 0.32, 0.03), ARMOR, foot.x, 0.03, foot.z);
  }
  return g;
}

export const MECH_DRAFTS: Array<[string, () => THREE.Group]> = [['A', draftA], ['B', draftB], ['C', draftC], ['D', draftD]];
