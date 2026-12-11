/**
 * (4.43) 레녹스의 비행 강화복 '마크 7' (시안 H 확정): 각진 장갑 마디로 된 날렵한 몸, 등의 칼날 지느러미, 둥근 투구.
 * 색: 짙은 건메탈 장갑 + 무광 티타늄 판 + 거의 검은 속 프레임, 빛줄·불꽃은 맑은 청록.
 * 앞은 +X. ph 로 몸이 살짝 오르내리고 불꽃 길이가 흔들린다.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowMat, lit, mesh } from './frontierModels';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const metal = (hex: number, rough = 0.22) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.9 }));
const rb = (x: number, y: number, z: number, r = 0.05) => new RoundedBoxGeometry(x, y, z, 2, r);
const sph = (sx: number, sy: number, sz: number) => new THREE.SphereGeometry(1, 18, 14).scale(sx, sy, sz);
let flameK = 1;

function jet(g: THREE.Object3D, at: THREE.Vector3, dir: THREE.Vector3, r: number, len: number, col: number): void {
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dir.clone().normalize());
  for (const [rr, ll, m] of [[r * 0.5, len * 0.6 * flameK, glowMat(0xf2fffd, 2.2)], [r, len * flameK, glowMat(col, 1.5)]] as const) {
    const c = lit(new THREE.ConeGeometry(rr, ll, 12, 1, true).rotateX(Math.PI), m);
    c.quaternion.copy(q); c.position.copy(at).addScaledVector(dir.clone().normalize(), ll / 2); g.add(c);
  }
}

interface Kit { armor: THREE.Material; plate: THREE.Material; under: THREE.Material; seam: THREE.Material; flame: number }
const _up = V(0, 1, 0);
function seg(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, k: Kit, fwd = 1): void {
  const d = b.clone().sub(a), L = d.length();
  const o = new THREE.Group(); o.position.copy(a); o.quaternion.setFromUnitVectors(_up, d.normalize()); g.add(o);
  o.add(mesh(new THREE.CylinderGeometry(r2, r1, L, 8).scale(1, 1, 0.82), k.under).translateY(L / 2));            // 속 몸통
  o.add(mesh(new THREE.CylinderGeometry(r2 * 1.06, r1 * 1.08, L * 0.78, 6, 1, false, -Math.PI * 0.42, Math.PI * 0.84).scale(1, 1, 0.9), k.armor).translateY(L * 0.5)); // 바깥 장갑(앞쪽 반)
  o.add(mesh(rb(r1 * 0.5, L * 0.5, r1 * 0.9, 0.015), k.plate).translateX(fwd * r1 * 0.92).translateY(L * 0.52));    // 앞 장갑판
  for (const s of [1, -1]) o.add(lit(new THREE.BoxGeometry(0.012, L * 0.62, 0.012), k.seam).translateY(L * 0.5).translateZ(s * r1 * 0.86)); // 옆 빛줄
  o.add(mesh(new THREE.CylinderGeometry(r2 * 0.92, r2 * 0.92, 0.04, 10), k.under).translateY(L));                 // 끝 고리
}

function sleek(k: Kit, opt: { fins?: 'blade' | 'jet' | 'none'; lean?: number; helm?: 'blade' | 'round' }): THREE.Group {
  const body = new THREE.Group();
  const core = glowMat(0xdffffb, 4.6), eye = glowMat(0xeafffd, 4);
  // 다리: 앞다리는 살짝 굽히고 뒷다리는 뒤로 흘린다 (나는 자세)
  const legs: Array<[number, THREE.Vector3, THREE.Vector3]> = [[1, V(0.16, 0.56, 0.15), V(0.02, 0.08, 0.14)], [-1, V(-0.02, 0.52, -0.15), V(-0.28, 0.12, -0.14)]];
  for (const [s, knee, foot] of legs) {
    const hip = V(0, 1.0, 0.13 * s);
    seg(body, hip, knee, 0.1, 0.072, k);
    body.add(mesh(new THREE.ConeGeometry(0.06, 0.16, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.8), k.plate).translateX(knee.x + 0.07).translateY(knee.y).translateZ(knee.z)); // 무릎 뿔판
    seg(body, knee, foot, 0.072, 0.05, k);
    body.add(mesh(new THREE.BoxGeometry(0.03, 0.22, 0.012).translate(0, 0.11, 0), k.plate).translateX(knee.x - 0.06).translateY((knee.y + foot.y) / 2 - 0.08).translateZ(knee.z + s * 0.06)); // 종아리 지느러미
    body.add(mesh(rb(0.2, 0.07, 0.1, 0.02), k.under).translateX(foot.x + 0.04).translateY(foot.y - 0.04).translateZ(foot.z)); // 발
    jet(body, V(foot.x, foot.y - 0.08, foot.z), V(-0.25, -1, 0), 0.055, 0.5, k.flame);
  }
  // 골반 · 잘록한 허리 · 역삼각 가슴
  body.add(mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.14, 8).scale(0.8, 1, 1.1), k.under).translateY(0.98));
  body.add(mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.2, 8).scale(0.8, 1, 1), k.under).translateY(1.12));
  for (let i = 0; i < 3; i++) body.add(mesh(rb(0.05, 0.035, 0.2 - i * 0.02, 0.01), k.plate).translateX(0.11).translateY(1.06 + i * 0.05)); // 복부 판
  body.add(mesh(new THREE.CylinderGeometry(0.3, 0.15, 0.42, 6).scale(0.62, 1, 1.15), k.armor).translateY(1.42));
  for (const s of [1, -1]) {
    body.add(mesh(rb(0.06, 0.26, 0.16, 0.015), k.plate).translateX(0.15).translateY(1.46).translateZ(s * 0.11).rotateX(s * 0.12)); // 가슴판 두 장
    body.add(lit(new THREE.BoxGeometry(0.01, 0.22, 0.01), k.seam).translateX(0.17).translateY(1.36).translateZ(s * 0.2));
  }
  const rx = 0.19;
  body.add(lit(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 20).rotateZ(Math.PI / 2), core).translateX(rx).translateY(1.5));
  body.add(mesh(new THREE.TorusGeometry(0.078, 0.016, 6, 20).rotateY(Math.PI / 2), k.under).translateX(rx).translateY(1.5));
  // 등: 얇은 추진기 두 개 + 지느러미/날개
  for (const s of [1, -1]) {
    body.add(mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.32, 8), k.under).translateX(-0.17).translateY(1.38).translateZ(s * 0.09));
    jet(body, V(-0.17, 1.2, s * 0.09), V(-0.35, -1, 0), 0.04, 0.3, k.flame);
    if (opt.fins === 'blade') {
      const f = mesh(new THREE.BoxGeometry(0.34, 0.03, 0.07), k.plate); f.position.set(-0.28, 1.62, s * 0.16); f.rotation.set(s * 0.5, s * 0.5, 0.55); body.add(f);
      const f2 = mesh(new THREE.BoxGeometry(0.26, 0.025, 0.05), k.armor); f2.position.set(-0.26, 1.5, s * 0.2); f2.rotation.set(s * 0.7, s * 0.6, 0.35); body.add(f2);
    } else if (opt.fins === 'jet') {
      // 날개: 뿌리는 등에, 끝은 바깥·뒤로 (뿌리→끝 두 점 사이에 얇은 판)
      const root = V(-0.2, 1.56, s * 0.1), tip = V(-0.62, 1.68, s * 0.7);
      const mid = root.clone().lerp(tip, 0.5), span = root.distanceTo(tip);
      const w = mesh(new THREE.BoxGeometry(0.2, 0.025, span), k.plate); w.position.copy(mid); w.lookAt(mid.clone().add(tip.clone().sub(root))); body.add(w);
      const sl = lit(new THREE.BoxGeometry(0.012, 0.012, span * 0.8), k.seam); sl.position.copy(mid).add(V(0.09, 0.02, 0)); sl.lookAt(sl.position.clone().add(tip.clone().sub(root))); body.add(sl);
    }
  }
  // 어깨 장갑(각진 판) · 팔: 손바닥을 뒤·아래로 향해 몸을 민다
  for (const s of [1, -1]) {
    const sh = V(0, 1.58, 0.3 * s);
    body.add(mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.12, 6).scale(1.2, 1, 1), k.armor).translateX(0).translateY(1.62).translateZ(0.31 * s).rotateX(-s * 0.35));
    body.add(mesh(rb(0.16, 0.025, 0.1, 0.01), k.plate).translateY(1.69).translateZ(0.33 * s));
    const el = V(-0.08, 1.28, 0.36 * s), hd = V(-0.2, 1.02, 0.38 * s);
    seg(body, sh, el, 0.06, 0.05, k);
    seg(body, el, hd, 0.055, 0.06, k);
    body.add(mesh(rb(0.08, 0.06, 0.08, 0.015), k.under).translateX(hd.x - 0.02).translateY(hd.y - 0.04).translateZ(hd.z));
    jet(body, V(hd.x - 0.03, hd.y - 0.08, hd.z), V(-0.55, -1, 0), 0.035, 0.28, k.flame);
  }
  // 머리: 좁고 날카로운 투구 + 가는 눈빛
  body.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 8), k.under).translateY(1.7));
  if (opt.helm === 'round') body.add(mesh(sph(0.11, 0.13, 0.1), k.armor).translateX(0.01).translateY(1.82));
  else {
    body.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 6).scale(1.15, 1, 0.9), k.armor).translateY(1.83));
    body.add(mesh(new THREE.BoxGeometry(0.16, 0.025, 0.02).rotateZ(0.5), k.plate).translateX(-0.06).translateY(1.92)); // 투구 볏
  }
  body.add(mesh(new THREE.BoxGeometry(0.05, 0.09, 0.15), k.plate).translateX(0.09).translateY(1.78));          // 턱판
  body.add(lit(new THREE.BoxGeometry(0.02, 0.014, 0.13), eye).translateX(0.11).translateY(1.85));               // 눈띠
  body.rotation.z = -(opt.lean ?? 0.3);
  return body;
}

const kitOf = (armor: number, plate: number, under: number, seam: number, flame: number): Kit =>
  ({ armor: metal(armor, 0.2), plate: metal(plate, 0.28), under: metal(under, 0.55), seam: glowMat(seam, 2.2), flame });

export function lnxSuit(ph: number): THREE.Group {
  const f = ph >= 0 ? Math.sin(ph * Math.PI * 2) : 0;
  flameK = ph >= 0 ? 0.85 + Math.abs(Math.sin(ph * Math.PI * 6)) * 0.3 : 1;
  const k = kitOf(0x4a535c, 0xaab3ba, 0x16191d, 0x6ff2e2, 0x5fe6d6);  // 빛줄·불꽃
  const body = sleek(k, { fins: 'blade', lean: 0.36, helm: 'round' });
  body.position.y = 1.1 + f * 0.07;
  const g = new THREE.Group(); g.add(body);
  g.add(lit(new THREE.TorusGeometry(0.5, 0.022, 6, 32).rotateX(Math.PI / 2), glowMat(0x5fe6d6, 1.4)).translateY(0.05));
  g.add(lit(new THREE.TorusGeometry(0.26, 0.015, 6, 24).rotateX(Math.PI / 2), glowMat(0x5fe6d6, 1.1)).translateY(0.05));
  flameK = 1;
  return g;
}
