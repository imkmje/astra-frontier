/**
 * 4.63 아귀(7장) 전용 모양. 허기 무리(보랏빛 유령 틀)와 구별되게, 검붉은 살·누런 뼈·안쪽에서 타는 주황빛으로 짓는다.
 * - 아귀의 손: 땅의 갈라진 틈에서 솟은 거대한 손. 손바닥이 앞을 향하고 긴 손가락 다섯이 안으로 굽는다.
 * - 아귀의 목소리: 떠 있는 살덩이 고리 안에 세로로 찢어진 입, 아래로 흘러내리는 가는 끈들.
 * - 문 너머의 아귀: 등 뒤에 하늘문 고리 조각을 짊어진 거대한 몸통. 몸통 앞면 전체가 세로로 갈라진 입(이빨 두 줄),
 *   땅을 짚은 긴 팔 둘과 손가락, 반쯤 문에 걸린 듯 뒤쪽은 고리 안으로 사라진다.
 * 앞이 +x, 위가 +y. 크기는 굽는 단계에서 병종 크기에 맞춘다.
 */
import * as THREE from 'three';
import { strikeOf } from './strike';
import { bumpy, chitin, gait, glowMat, limb, lit, mesh } from './frontierModels';

type Build = (ph: number) => THREE.Group;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sphere = (sx: number, sy: number, sz: number, w = 24, h = 16) => new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz);
/** 적 공통 색 보정을 받지 않고 제 색을 지키는 재질 */
const keep = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const flesh = (hex: number) => chitin(hex);
const bone = () => keep(new THREE.MeshStandardMaterial({ color: 0xd8c9a3, roughness: 0.6, metalness: 0.02 }));
const ember = (k = 2.8) => keep(glowMat(0xff6a3a, k));
const stone = () => keep(new THREE.MeshStandardMaterial({ color: 0x3a3530, roughness: 0.9, metalness: 0.05, flatShading: true }));

/** 갈라진 땅: 납작한 돌 조각들이 둥글게 들린 고리 + 가운데 주황빛 틈 */
function rift(g: THREE.Group, r: number, seed = 0): void {
  const st = stone();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + seed;
    const rr = r * (0.85 + ((i * 37) % 10) / 40);
    const p = new THREE.BoxGeometry(r * 0.45, r * 0.12, r * 0.3).rotateZ(0.35).rotateY(-a);
    g.add(mesh(p, st, Math.cos(a) * rr, r * 0.05, Math.sin(a) * rr));
  }
  g.add(lit(new THREE.CircleGeometry(r * 0.8, 18).rotateX(-Math.PI / 2), keep(new THREE.MeshStandardMaterial({ color: 0x2a0a06, emissive: 0xff4a1a, emissiveIntensity: 0.9, roughness: 0.8 })), 0, 0.02, 0));
}

/** 손가락 하나: 마디 셋, 안쪽으로 굽고 끝에 뼈 발톱 */
function finger(g: THREE.Group, base: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, curl: number, skin: THREE.Material, claw: THREE.Material, bend = new THREE.Vector3(1, 0, 0)): void {
  let p = base.clone(), d = dir.clone().normalize();
  // 앞(+x)으로 굽는다
  for (let i = 0; i < 3; i++) {
    const seg = len * (i === 0 ? 0.42 : i === 1 ? 0.33 : 0.25);
    const q = p.clone().add(d.clone().multiplyScalar(seg));
    limb(g, p, q, r * (1 - i * 0.2), r * (0.85 - i * 0.2), skin, 6);
    p = q; d = d.clone().lerp(bend, curl).normalize();
  }
  g.add(mesh(new THREE.ConeGeometry(r * 0.55, len * 0.22, 6).translate(0, len * 0.11, 0), claw, p.x, p.y, p.z));
  const c = g.children[g.children.length - 1];
  c.quaternion.setFromUnitVectors(V(0, 1, 0), d);
}

/** 아귀의 손: 틈에서 솟은 팔뚝 + 앞을 향한 손바닥 + 굽은 손가락 다섯 */
function agwiGrasp(ph0: number): THREE.Group {
  const k = strikeOf(ph0), ph = k.ph;
  const g = new THREE.Group();
  const skin = flesh(0x5a1f22), dark = flesh(0x2a0e10), claw = bone();
  const sw = ph >= 0 ? Math.sin(ph * Math.PI * 2) : 0;
  const lean = sw * 0.12, curl = k.n(0.28 + (ph >= 0 ? Math.abs(sw) * 0.12 : 0), 0.05, 0.75);
  rift(g, 1.1);
  // 팔뚝: 땅에서 비스듬히 솟아 앞으로 기운다
  const elbow = V(-0.2, 0, 0), wrist = k.v(V(0.35 + lean, 1.9, 0), V(-0.35, 2.05, 0), V(1.0, 1.55, 0));
  limb(g, elbow, wrist, 0.55, 0.3, dark, 8);
  for (const s of [-1, 1]) limb(g, V(-0.1, 0.3, s * 0.3), V(wrist.x - 0.05, wrist.y - 0.2, s * 0.2), 0.09, 0.06, skin, 5); // 힘줄
  for (let i = 0; i < 4; i++) g.add(mesh(sphere(0.12, 0.08, 0.12, 8, 6), ember(2), -0.05 + i * (wrist.x + 0.13) * 0.25, 0.5 + i * (wrist.y - 0.5) * 0.25, (i % 2 ? 1 : -1) * 0.34)); // 갈라진 살 틈의 불빛
  // 손바닥: 넓적한 덩어리 (앞을 본다)
  const palm = k.v(V(0.6 + lean, 2.45, 0), V(-0.35, 2.62, 0), V(1.5, 1.55, 0));   // 활짝 폈다가 앞으로 덮쳐 움켜쥔다
  const tip = k.n(0, 0.25, -1.25), dir = (x: number, y: number, z: number) => V(x, y, z).applyAxisAngle(V(0, 0, 1), tip), at = (x: number, y: number, z: number) => dir(x, y, z).add(palm);
  g.add(mesh(bumpy(sphere(0.24, 0.6, 0.62, 18, 12), 0.04, 4, 3), skin, palm.x, palm.y, palm.z));
  g.add(lit(sphere(0.12, 0.2, 0.26, 10, 8), ember(2.4), palm.x + 0.38, palm.y - 0.05, 0)); // 손바닥 가운데 갈라진 눈
  // 손가락 넷 + 엄지
  [-0.42, -0.14, 0.14, 0.42].forEach((z, i) => {
    finger(g, at(0.05, 0.5, z), dir(0.1, 1, z * 0.45), 1.35 + (i === 1 || i === 2 ? 0.25 : 0), 0.16, curl, skin, claw, dir(1, 0, 0));
  });
  finger(g, at(0.08, -0.15, 0.55), dir(0.35, 0.8, 0.7), 0.95, 0.16, curl * 0.8, skin, claw, dir(1, 0, 0));
  return g;
}

/** 아귀의 목소리: 떠 있는 살 고리 + 세로 입 + 흘러내리는 끈 */
function agwiVoice(ph: number): THREE.Group {
  const g = new THREE.Group();
  const skin = flesh(0x4a1a1e), claw = bone();
  const t = ph >= 0 ? ph * Math.PI * 2 : 0;
  const y = 1.7 + Math.sin(t) * 0.12;
  g.add(mesh(new THREE.TorusGeometry(0.62, 0.2, 10, 22).rotateY(Math.PI / 2), skin, 0, y, 0));       // 앞을 보는 고리
  g.add(mesh(bumpy(sphere(0.42, 0.5, 0.42, 16, 12), 0.06, 4, 2), skin, -0.18, y, 0));                 // 고리 뒤 살덩이
  g.add(lit(sphere(0.1, 0.42, 0.18, 10, 10), ember(3.2), 0.12, y, 0));                                 // 세로로 찢어진 입 (빛)
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {                                                // 입 둘레 이빨
    const a = (i / 4 - 0.5) * 1.6;
    g.add(mesh(new THREE.ConeGeometry(0.04, 0.16, 4).rotateZ(Math.PI / 2 * s * -1 + 0.0).rotateX(Math.PI / 2), claw, 0.14, y + Math.sin(a) * 0.34, s * 0.12));
  }
  // 아래로 흘러내리는 끈 여섯: 끝이 흔들린다
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const top = V(-0.15 + Math.cos(a) * 0.25, y - 0.4, Math.sin(a) * 0.3);
    const mid = top.clone().add(V(Math.sin(t + i) * 0.12, -0.55, Math.cos(t + i) * 0.1));
    const end = mid.clone().add(V(Math.sin(t * 1.3 + i) * 0.18, -0.5, 0));
    limb(g, top, mid, 0.05, 0.035, skin, 5); limb(g, mid, end, 0.035, 0.012, skin, 5);
  }
  return g;
}

/** 문 너머의 아귀: 고리 조각을 등에 진 거대한 입 + 땅을 짚은 두 팔 */
function agwiBoss(ph: number): THREE.Group {
  const g = new THREE.Group();
  const skin = flesh(0x4e1a1d), dark = flesh(0x260c0e), claw = bone(), teeth = bone();
  const ringMat = keep(new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 0.7, metalness: 0.35, flatShading: true }));
  const sw = ph >= 0 ? Math.sin(ph * Math.PI * 2) : 0;
  const breathe = 1 + sw * 0.03, gape = 0.32 + (ph >= 0 ? Math.abs(sw) * 0.12 : 0);
  const Y = 3.0;

  // 등 뒤: 하늘문 고리의 부서진 조각 (반원) + 고리 안쪽의 어둠과 불빛 — 몸 뒤쪽이 그 안으로 사라진다
  g.add(mesh(new THREE.TorusGeometry(4.4, 0.5, 10, 44, Math.PI).rotateY(Math.PI / 2), ringMat, -2.6, 0, 0));
  for (let i = 0; i < 7; i++) {
    const a = 0.12 + (i / 6) * Math.PI * 0.92;
    g.add(lit(new THREE.BoxGeometry(0.25, 0.4, 0.6).rotateX(-a + Math.PI / 2), ember(2.4), -2.45, Math.sin(a) * 4.4, Math.cos(a) * 4.4));     // 고리 문양 빛
  }
  g.add(lit(new THREE.CircleGeometry(4.0, 32, 0, Math.PI).rotateY(Math.PI / 2), keep(new THREE.MeshBasicMaterial({ color: 0x120608, side: THREE.DoubleSide })), -2.7, 0, 0));

  // 몸통: 앞으로 쏟아져 나오는 큰 살덩이
  g.add(mesh(bumpy(sphere(2.2 * breathe, 2.0 * breathe, 2.0, 28, 20), 0.12, 3, 11), skin, -0.4, Y, 0));
  g.add(mesh(bumpy(sphere(1.4, 1.2, 1.6, 20, 14), 0.1, 3, 4), dark, -1.6, Y - 0.6, 0));                // 고리 쪽으로 이어지는 뒷몸
  // 앞면 전체가 세로로 갈라진 입: 입술 둘, 안쪽 불빛, 이빨 두 줄
  const mx = 1.55;
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.TorusGeometry(1.6, 0.28, 10, 24, Math.PI).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 1, 0.6), dark, mx, Y, s * gape * 1.1));
    for (let i = 0; i < 9; i++) {
      const yy = Y - 1.35 + (i / 8) * 2.7, w = Math.sqrt(Math.max(0.05, 1 - ((yy - Y) / 1.5) ** 2));
      g.add(mesh(new THREE.ConeGeometry(0.11, 0.42 * w + 0.12, 5).rotateX(s * Math.PI / 2), teeth, mx + 0.05, yy, s * (gape * 0.95)));
    }
  }
  g.add(lit(sphere(0.25, 1.45, gape * 0.9, 14, 16), ember(3.4), mx - 0.15, Y, 0));
  g.add(lit(sphere(1.5, 0.12, gape * 0.8, 16, 8), ember(3), 0.4, Y + 1.95, 0));                         // 정수리까지 이어진 갈라짐
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.add(mesh(new THREE.ConeGeometry(0.1, 0.45, 5).rotateX(s * Math.PI / 2), teeth, -0.6 + i * 0.4, Y + 1.95 - Math.abs(i - 2.5) * 0.06, s * gape * 0.75));                     // 목구멍 불빛
  // 몸통 위에 박힌 작은 눈들 (불빛)
  for (const [x, y, z] of [[0.6, 1.5, 0.9], [0.9, 1.1, -1.1], [0.2, 1.8, -0.5], [-0.2, 1.6, 1.3], [1.1, 0.4, 1.4]] as const) {
    g.add(lit(sphere(0.12, 0.1, 0.12, 8, 6), ember(2.6), x, Y + y, z));
  }
  // 두 팔: 어깨 → 높은 팔꿈치 → 땅을 짚은 손
  for (const s of [-1, 1]) {
    const k = ph >= 0 ? sw * s : 0;
    const sh = V(0.3, Y + 0.9, s * 1.8);
    const el = V(1.2 + k * 0.2, Y + 1.8, s * 3.0);
    const wr = V(2.7 + k * 0.35, 0.55, s * 3.1);
    g.add(mesh(sphere(0.6, 0.6, 0.6, 14, 10), skin, sh.x, sh.y, sh.z));
    limb(g, sh, el, 0.48, 0.38, dark, 8);
    g.add(mesh(sphere(0.4, 0.4, 0.4, 10, 8), skin, el.x, el.y, el.z));
    limb(g, el, wr, 0.38, 0.28, dark, 8);
    g.add(mesh(sphere(0.55, 0.28, 0.6, 14, 10), skin, wr.x + 0.25, wr.y - 0.1, wr.z));               // 손등
    for (let f = 0; f < 4; f++) {                                                                      // 땅을 움켜쥔 손가락
      const fz = wr.z + (f - 1.5) * 0.32;
      const a = V(wr.x + 0.55, wr.y - 0.05, fz), b = V(wr.x + 1.25, wr.y + 0.15, fz + (f - 1.5) * 0.12), c = V(wr.x + 1.6, 0.05, fz + (f - 1.5) * 0.18);
      limb(g, a, b, 0.13, 0.11, skin, 6); limb(g, b, c, 0.11, 0.06, skin, 6);
      g.add(mesh(new THREE.ConeGeometry(0.07, 0.3, 5).rotateZ(Math.PI), claw, c.x, c.y + 0.1, c.z));
    }
    for (let i = 0; i < 3; i++) g.add(lit(sphere(0.1, 0.07, 0.1, 8, 6), ember(2.2), sh.x + (el.x - sh.x) * (0.3 + i * 0.25), sh.y + (el.y - sh.y) * (0.3 + i * 0.25) + 0.35, sh.z + (el.z - sh.z) * (0.3 + i * 0.25)));
  }
  // 바닥: 문 앞에 갈라진 땅
  rift(g, 2.4, 0.3);
  void gait;
  return g;
}

export const AGWI_MODELS: Record<string, Build> = {
  en_grasp: agwiGrasp,
  en_voice: agwiVoice,
  en_agwi: agwiBoss,
};
