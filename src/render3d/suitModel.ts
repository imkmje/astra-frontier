/**
 * (4.43) 레녹스의 비행 강화복 '마크 7' (시안 H 확정): 각진 장갑 마디로 된 날렵한 몸, 등의 칼날 지느러미, 둥근 투구.
 * 색: 짙은 건메탈 장갑 + 무광 티타늄 판 + 거의 검은 속 프레임, 빛줄·불꽃은 맑은 청록.
 * 앞은 +X. ph 로 몸이 살짝 오르내리고 불꽃 길이가 흔들린다.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { gait, glowMat, lit, mesh } from './frontierModels';
import { ATTACK_POSE, ATTACK_STEPS, IDLE_POSE, idlePhase } from './frontierModels';
import { bodyMotion } from './bodyMotion';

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

export interface Kit { armor: THREE.Material; plate: THREE.Material; under: THREE.Material; seam: THREE.Material; flame: number }
const _up = V(0, 1, 0);
export function seg(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, k: Kit, fwd = 1): void {
  const d = b.clone().sub(a), L = d.length();
  const o = new THREE.Group(); o.position.copy(a); o.quaternion.setFromUnitVectors(_up, d.normalize()); g.add(o);
  o.add(mesh(new THREE.CylinderGeometry(r2, r1, L, 8).scale(1, 1, 0.82), k.under).translateY(L / 2));            // 속 몸통
  o.add(mesh(new THREE.CylinderGeometry(r2 * 1.06, r1 * 1.08, L * 0.78, 6, 1, false, -Math.PI * 0.42, Math.PI * 0.84).scale(1, 1, 0.9), k.armor).translateY(L * 0.5)); // 바깥 장갑(앞쪽 반)
  o.add(mesh(rb(r1 * 0.5, L * 0.5, r1 * 0.9, 0.015), k.plate).translateX(fwd * r1 * 0.92).translateY(L * 0.52));    // 앞 장갑판
  for (const s of [1, -1]) o.add(lit(new THREE.BoxGeometry(0.012, L * 0.62, 0.012), k.seam).translateY(L * 0.5).translateZ(s * r1 * 0.86)); // 옆 빛줄
  o.add(mesh(new THREE.CylinderGeometry(r2 * 0.92, r2 * 0.92, 0.04, 10), k.under).translateY(L));                 // 끝 고리
}

function sleek(k: Kit, opt: { fins?: 'blade' | 'jet' | 'none'; lean?: number; helm?: 'blade' | 'round'; aim?: number }): THREE.Group {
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
    // 4.66 쏘는 자세(aim 0·⅓·⅔): 오른팔을 앞으로 곧게 뻗어 손바닥 포를 쏘고, 반동에 팔이 들렸다가 돌아온다
    const aiming = opt.aim !== undefined && s === 1;
    const kick = aiming ? (opt.aim! < 0.2 ? 0.12 : opt.aim! < 0.5 ? 0.06 : 0) : 0;
    // 4.67: aim ≥ 0.65 는 팔을 들어 올리며 충전, 0.5~0.65 는 쏘고 나서 팔을 내리는 중
    const charge = aiming && opt.aim! >= 0.65, lower = aiming && opt.aim! >= 0.5 && !charge;
    const el = aiming ? (charge ? V(0.2, 1.45, 0.34) : lower ? V(0.16, 1.4, 0.34) : V(0.26, 1.6 + kick, 0.3)) : V(-0.08, 1.28, 0.36 * s);
    const hd = aiming ? (charge ? V(0.44, 1.5, 0.28) : lower ? V(0.36, 1.26, 0.32) : V(0.55 - kick, 1.66 + kick * 1.6, 0.24)) : V(-0.2, 1.02, 0.38 * s);
    seg(body, sh, el, 0.06, 0.05, k);
    seg(body, el, hd, 0.055, 0.06, k);
    body.add(mesh(rb(0.08, 0.06, 0.08, 0.015), k.under).translateX(hd.x - 0.02).translateY(hd.y - 0.04).translateZ(hd.z));
    if (aiming) {
      const n0 = body.children.length;
      // 손바닥 포구 빛 + 쏜 순간의 섬광 고리
      body.add(lit(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14).rotateZ(Math.PI / 2), glowMat(0xeafffd, 5), hd.x + 0.05, hd.y, hd.z));
      if (charge) body.add(lit(new THREE.SphereGeometry(0.075, 12, 10), glowMat(0x9ff8ee, 3), hd.x + 0.09, hd.y, hd.z));   // 모이는 빛
      if (opt.aim! < 0.5) {
        const r = opt.aim! < 0.2 ? 0.16 : 0.1;
        body.add(lit(new THREE.TorusGeometry(r, 0.018, 6, 20).rotateY(Math.PI / 2), glowMat(0x9ff8ee, 3.5), hd.x + 0.16, hd.y, hd.z));
        body.add(lit(new THREE.ConeGeometry(r * 0.7, 0.3, 10).rotateZ(-Math.PI / 2), glowMat(0xdffffb, 4), hd.x + 0.24, hd.y, hd.z));
      }
      // 이어 그리기(아레나): 번쩍임은 빼고 불꽃은 늘 달아 모든 자세의 구조를 같게
      for (const o of body.children.slice(n0)) o.userData.trail = true;
      if (bodyMotion.set) jet(body, V(hd.x - 0.03, hd.y - 0.08, hd.z), V(-0.55, -1, 0), 0.035, 0.1, k.flame);
    } else jet(body, V(hd.x - 0.03, hd.y - 0.08, hd.z), V(-0.55, -1, 0), 0.035, 0.28, k.flame);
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

export const kitOf = (armor: number, plate: number, under: number, seam: number, flame: number): Kit =>
  ({ armor: metal(armor, 0.2), plate: metal(plate, 0.28), under: metal(under, 0.55), seam: glowMat(seam, 2.2), flame });

export function lnxSuit(ph: number): THREE.Group {
  // 4.67: 공격 여섯 단계 → 팔을 들어 겨눔(충전) · 쏨(큰 섬광) · 쏨 · 반동 · 팔 내림 · 제자리
  const atk = ph >= ATTACK_POSE && ph < IDLE_POSE ? ph - ATTACK_POSE : -1;
  const step = atk >= 0 ? Math.round(atk * ATTACK_STEPS) : -1;
  const aim = step < 0 || step >= 5 ? undefined : ([0.7, 0.05, 0.1, 0.3, 0.6] as const)[step];
  const it = idlePhase(ph);
  if (atk >= 0) ph = 0.25;
  const walking = ph >= 0 && ph < ATTACK_POSE;
  const f = walking ? Math.sin(ph * Math.PI * 2) : it >= 0 ? Math.sin(it) : 0;
  flameK = walking ? 0.85 + Math.abs(Math.sin(ph * Math.PI * 6)) * 0.3 : it >= 0 ? 0.9 + Math.abs(Math.sin(it * 3)) * 0.2 : 1;
  const k = kitOf(0x4a535c, 0xaab3ba, 0x16191d, 0x6ff2e2, 0x5fe6d6);  // 빛줄·불꽃
  // 날 때는 앞으로 숙이고, 떠서 기다릴 땐 조금 세우고, 쏠 땐 곧게 서서 겨눈다 (쏜 반동에 살짝 젖힌다)
  const lean = aim !== undefined ? (aim < 0.2 ? 0.04 : 0.12) : walking ? 0.36 : 0.2 + f * 0.02;
  const body = sleek(k, { fins: 'blade', lean, helm: 'round', aim });
  body.position.y = 1.1 + f * (walking ? 0.07 : 0.05);
  if (aim !== undefined && aim < 0.2) body.position.x = -0.06;   // 반동으로 뒤로 밀린다
  const g = new THREE.Group(); g.add(body);
  g.add(lit(new THREE.TorusGeometry(0.5, 0.022, 6, 32).rotateX(Math.PI / 2), glowMat(0x5fe6d6, 1.4)).translateY(0.05));
  g.add(lit(new THREE.TorusGeometry(0.26, 0.015, 6, 24).rotateX(Math.PI / 2), glowMat(0x5fe6d6, 1.1)).translateY(0.05));
  flameK = 1;
  return g;
}

/* ───────── 레녹스 병력 (4.43.1): 강화복과 같은 색·같은 각진 마디로 한 가족처럼 ───────── */
const LNX = () => kitOf(0x4a535c, 0xaab3ba, 0x16191d, 0x6ff2e2, 0x5fe6d6);

/** 외골격 보병: 강화복의 보급형. 걸어 다니고, 등에 작은 보조 추진기, 오른 손목에 레이저 발사구, 얼굴 전체를 덮는 빛띠 투구 */
export function lnxExo(ph: number): THREE.Group {
  const k = LNX(), g = new THREE.Group();
  const eye = glowMat(0xeafffd, 3.4);
  for (const s of [1, -1]) {
    const [dx, up] = gait(ph, 0, s, 0.16, 0.08);
    const hip = V(0, 0.86, 0.12 * s), knee = V(0.08 + dx * 0.5, 0.46 + up, 0.12 * s), foot = V(dx, 0.06 + up, 0.12 * s);
    seg(g, hip, knee, 0.085, 0.065, k);
    seg(g, knee, foot, 0.065, 0.05, k);
    g.add(mesh(rb(0.2, 0.08, 0.1, 0.02), k.under).translateX(foot.x + 0.04).translateY(foot.y - 0.02).translateZ(foot.z));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.16, 8).scale(0.8, 1, 1.1), k.under).translateY(0.9));
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.36, 6).scale(0.62, 1, 1.1), k.armor).translateY(1.17));
  g.add(mesh(rb(0.05, 0.2, 0.2, 0.012), k.plate).translateX(0.12).translateY(1.2));                         // 가슴판
  g.add(lit(new THREE.BoxGeometry(0.01, 0.16, 0.01), k.seam).translateX(0.15).translateY(1.18));          // 가슴 빛줄
  g.add(mesh(rb(0.16, 0.3, 0.24, 0.03), k.under).translateX(-0.16).translateY(1.2));                         // 등짐
  for (const s of [1, -1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.18, 8), k.plate).translateX(-0.24).translateY(1.12).translateZ(s * 0.07));
    jet(g, V(-0.24, 1.02, s * 0.07), V(-0.3, -1, 0), 0.025, 0.16, k.flame);
    // 어깨판 · 팔 (오른팔은 앞으로 겨눔)
    g.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.09, 6).scale(1.2, 1, 1), k.armor).translateY(1.33).translateZ(0.22 * s).rotateX(-s * 0.3));
    const sh = V(0, 1.3, 0.22 * s);
    const el = s > 0 ? V(0.06, 1.06, 0.26) : V(0.16, 1.14, -0.2), hd = s > 0 ? V(0.04, 0.84, 0.27) : V(0.42, 1.16, -0.12);
    seg(g, sh, el, 0.05, 0.042, k);
    seg(g, el, hd, 0.045, 0.05, k);
    if (s < 0) {
      g.add(mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), k.under).translateX(hd.x + 0.04).translateY(hd.y + 0.04).translateZ(hd.z)); // 손목 발사구
      g.add(lit(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 10).rotateZ(Math.PI / 2), k.seam).translateX(hd.x + 0.13).translateY(hd.y + 0.04).translateZ(hd.z));
    }
  }
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.06, 8), k.under).translateY(1.4));
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.2, 8).scale(1.05, 1, 0.95), k.armor).translateY(1.52));     // 투구
  g.add(mesh(sph(0.11, 0.05, 0.1), k.armor).translateY(1.62));
  g.add(lit(new THREE.BoxGeometry(0.02, 0.03, 0.17), eye).translateX(0.105).translateY(1.53));               // 얼굴 빛띠
  return g;
}

/** 정비 드론: 물방울 몸통 둘레에 덮개 달린 작은 프로펠러 셋, 앞에 청록 눈, 아래로 수리 팔과 용접 빛 */
export function lnxDrone(ph: number): THREE.Group {
  const k = LNX(), g = new THREE.Group();
  const y = 1.25 + (ph >= 0 ? Math.sin(ph * Math.PI * 2) * 0.06 : 0);
  const spin = ph >= 0 ? ph * Math.PI * 10 : 0;
  g.add(mesh(sph(0.3, 0.2, 0.24), k.armor).translateY(y));
  g.add(mesh(new THREE.ConeGeometry(0.16, 0.3, 8).rotateZ(Math.PI / 2).scale(1, 0.75, 1), k.plate).translateX(-0.36).translateY(y));   // 꼬리
  g.add(mesh(sph(0.16, 0.08, 0.14), k.plate).translateY(y + 0.15));                                           // 등 덮개
  g.add(lit(sph(0.07, 0.06, 0.07), glowMat(0xdffffb, 3.6)).translateX(0.27).translateY(y + 0.02));             // 눈
  g.add(mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 16).rotateY(Math.PI / 2), k.under).translateX(0.28).translateY(y + 0.02));
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + i * (Math.PI * 2 / 3), x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42;
    g.add(mesh(new THREE.BoxGeometry(0.26, 0.03, 0.04).rotateY(-a), k.under).translateX(x * 0.55).translateY(y).translateZ(z * 0.55)); // 팔대
    g.add(mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 20).rotateX(Math.PI / 2), k.armor).translateX(x).translateY(y + 0.02).translateZ(z)); // 덮개
    const blade = mesh(new THREE.BoxGeometry(0.26, 0.008, 0.035), k.plate); blade.position.set(x, y + 0.03, z); blade.rotation.y = spin + i; g.add(blade);
    g.add(lit(new THREE.CircleGeometry(0.13, 16).rotateX(Math.PI / 2), glowMat(0x5fe6d6, 0.8)).translateX(x).translateY(y - 0.01).translateZ(z)); // 아래로 비치는 바람 빛
  }
  seg(g, V(0.05, y - 0.15, 0), V(0.2, y - 0.42, 0), 0.03, 0.025, k);
  seg(g, V(0.2, y - 0.42, 0), V(0.34, y - 0.52, 0), 0.025, 0.02, k);
  g.add(lit(sph(0.045, 0.045, 0.045), glowMat(0xdffffb, 4)).translateX(0.36).translateY(y - 0.54));         // 용접 빛
  return g;
}

/** 미사일 포대: 낮고 각진 쐐기 차체에 바퀴 넷, 뒤쪽에 비스듬히 선 미사일 상자(구멍 3×2에 청록 탄두), 옆 레이더 지느러미 */
export function lnxLancer(): THREE.Group {
  const k = LNX(), g = new THREE.Group();
  const tip = glowMat(0x9ffff2, 3);
  g.add(mesh(rb(1.8, 0.26, 0.9, 0.05), k.armor).translateY(0.42));                                         // 차체
  const nose = mesh(rb(0.5, 0.16, 0.84, 0.04), k.armor); nose.position.set(0.98, 0.4, 0); nose.rotation.z = -0.35; g.add(nose); // 앞 경사판
  g.add(mesh(rb(0.5, 0.05, 0.6, 0.02), k.plate).translateX(0.55).translateY(0.57));                       // 앞 덮개
  g.add(lit(new THREE.BoxGeometry(0.02, 0.03, 0.5), k.seam).translateX(1.18).translateY(0.42));            // 전조 빛띠
  for (const s of [1, -1]) {
    g.add(mesh(rb(1.6, 0.14, 0.1, 0.03), k.under).translateY(0.3).translateZ(s * 0.47));                  // 옆 치마판
    g.add(lit(new THREE.BoxGeometry(1.2, 0.012, 0.012), k.seam).translateY(0.38).translateZ(s * 0.53));
    for (const x of [0.6, 0, -0.6]) {
      g.add(mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.14, 16).rotateX(Math.PI / 2), k.under).translateX(x).translateY(0.19).translateZ(s * 0.44));
      g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 6).rotateX(Math.PI / 2), k.plate).translateX(x).translateY(0.19).translateZ(s * 0.44));
    }
  }
  // 미사일 상자: 뒤쪽 받침 위에서 앞으로 비스듬히 든다
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.16, 8), k.under).translateX(-0.35).translateY(0.62));
  const pod = new THREE.Group(); pod.position.set(-0.35, 0.86, 0); pod.rotation.z = 0.32; g.add(pod);
  pod.add(mesh(new RoundedBoxGeometry(0.8, 0.36, 0.7, 6, 0.06), k.armor));
  pod.add(mesh(new RoundedBoxGeometry(0.6, 0.04, 0.5, 4, 0.015), k.plate).translateX(-0.05).translateY(0.19));
  for (const sz of [1, -1]) pod.add(lit(new THREE.BoxGeometry(0.6, 0.012, 0.012), k.seam).translateY(0.12).translateZ(sz * 0.36));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const z = (c - 1) * 0.21, y = (r - 0.5) * 0.16;
    pod.add(mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 12).rotateZ(Math.PI / 2), k.under).translateX(0.41).translateY(y).translateZ(z));
    pod.add(lit(new THREE.ConeGeometry(0.04, 0.08, 10).rotateZ(-Math.PI / 2), tip).translateX(0.44).translateY(y).translateZ(z));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 6), k.under).translateX(-0.8).translateY(0.75).translateZ(-0.32));
  g.add(lit(sph(0.03, 0.03, 0.03), glowMat(0x6ff2e2, 3)).translateX(-0.8).translateY(0.98).translateZ(-0.32)); // 안테나 불빛
  return g;
}
