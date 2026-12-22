/**
 * 서리족 보병 공용 몸 (케일의 창잡이·투창병·방패 전사가 쓰고, 보레아 소총병·스카디 추적자도 옷 색만 바꿔 쓸 수 있다).
 * 생김새: 누빈 방한 외투 위에 얼음 결정 가슴판, 어깨에 돋은 결정 무리, 두툼한 털 깃·털 망토, 털 감은 장화.
 * 빛(룬 줄·눈)은 0x9fe8ff → 게임에서는 사령관 강조색(케일 하늘빛, AI 아군 초록)으로 바뀐다.
 * 앞이 +x, 위가 +y, 엉덩이 높이 약 1, 머리끝 약 1.8 (보병 공용 크기). ph: 0~1 걷기, 음수 = 서기.
 * 걸음은 보폭 0.76 · 딛는 비율 0.6 → 한 주기 1.27 (보병 공용 값과 같다).
 * 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다(자세 섞기).
 */
import * as THREE from 'three';
import { type P2, TAU, V, AX, AZ, cut, facePlate, hull, joint, kitMat, lampMat, lit, mesh, prism, step, strut, taper, blob } from './formKit';

export interface FrostLook {
  /** 외투 색 */ coat: number;
  /** 망토 천 색 */ cloak: number;
  /** 털 색 */ fur: number;
  /** 가죽·장화 색 */ leather: number;
  /** 쇠붙이 색 */ steel: number;
}
export const FROST_HALVAR: FrostLook = { coat: 0x5d6f86, cloak: 0x2f3d52, fur: 0xe2e5e8, leather: 0x343c4a, steel: 0xb9c6d4 };
/** 보레아(눈빛 흰 방한복)·스카디(잿빛 사냥꾼)에 쓸 때의 색 */
export const FROST_BOREA: FrostLook = { coat: 0xc8d4de, cloak: 0x5a6b7c, fur: 0xeef1f3, leather: 0x3e4c5a, steel: 0x8ea4b6 };
export const FROST_SKADI: FrostLook = { coat: 0x7e8e9c, cloak: 0x3a4552, fur: 0xb8c0c6, leather: 0x343e4a, steel: 0x9aa8b4 };

export function frostMats(look: FrostLook = FROST_HALVAR) {
  return {
    coat: kitMat(new THREE.MeshStandardMaterial({ color: look.coat, roughness: 0.85, metalness: 0.05, flatShading: true })),
    cloak: kitMat(new THREE.MeshStandardMaterial({ color: look.cloak, roughness: 0.9, metalness: 0, side: THREE.DoubleSide })),
    fur: kitMat(new THREE.MeshStandardMaterial({ color: look.fur, roughness: 0.97, metalness: 0, flatShading: true })),
    leather: kitMat(new THREE.MeshStandardMaterial({ color: look.leather, roughness: 0.7, metalness: 0.15 })),
    steel: kitMat(new THREE.MeshStandardMaterial({ color: look.steel, roughness: 0.32, metalness: 0.7 })),
    /** 얼음 결정: 깎인 면이 보이게, 속에서 옅게 빛난다 */
    ice: kitMat(new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x2f8fd0, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.15, flatShading: true })),
    glow: lampMat(0x9fe8ff, 2.4),
    face: kitMat(new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.6, metalness: 0.2 })),
  };
}
export type FrostMats = ReturnType<typeof frostMats>;

export interface FrostOpts {
  /** 공격할 때: 발 앞뒤로 벌리기(오른발 앞) · 몸통 비틀기(+ 오른어깨가 앞으로) */ split?: number; twist?: number;
  /** 어깨·몸통 너비 배율 (방패 전사 1.15) */ build?: number;
  /** 머리: 털 두건 · 결정 볏 투구 · 얼음 뿔 두건 */ head?: 'hood' | 'helm' | 'horns';
  /** 망토 길이 (0 = 어깨 망토만, 1 = 무릎까지) */ cloak?: number;
  /** 몸을 앞으로 숙이는 정도 (라디안) */ lean?: number;
  /** 어깨 결정 크기 배율 */ crystals?: number;
}
export interface FrostBody {
  M: FrostMats;
  /** 몸통 틀 (엉덩이 자리, 숙임·흔들림이 들어 있다) */ up: THREE.Group;
  /** 엉덩이 높이 (걸음 들썩임 포함) */ hipY: number;
  /** 걸음 들썩임 */ bob: number;
  /** 어깨 자리 (세계 좌표, s=+1 오른쪽) */ shoulder: (s: number) => THREE.Vector3;
  /** 팔 하나: 어깨 → 손 (팔꿈치는 pole 쪽으로 굽는다) */ arm: (s: number, hand: THREE.Vector3, pole?: THREE.Vector3) => void;
}

/** 결정 하나: 길쭉한 팔면체, 축 n 쪽으로 */
export function shard(g: THREE.Object3D, M: FrostMats, p: THREE.Vector3, n: THREE.Vector3, len: number, r: number): void {
  const o = mesh(new THREE.OctahedronGeometry(1, 0).scale(r, len / 2, r), M.ice);
  o.position.copy(p).addScaledVector(n.clone().normalize(), len * 0.4); o.quaternion.setFromUnitVectors(V(0, 1, 0), n.clone().normalize()); g.add(o);
}

/** 서리족 보병 몸을 g 에 짓는다. 무기·팔은 돌려준 arm 으로 붙인다 */
export function frostBody(g: THREE.Group, ph: number, o: FrostOpts = {}, look: FrostLook = FROST_HALVAR): FrostBody {
  const M = frostMats(look); const { coat, cloak, fur, leather, steel, ice, glow, face } = M;
  const B = o.build ?? 1, head = o.head ?? 'hood', cl = o.cloak ?? 0.7, cr = o.crystals ?? 1;
  const walk = ph >= 0 && ph < 1;
  const STRIDE = 0.76, DUTY = 0.6;
  const bob = walk ? 0.035 * Math.cos(ph * TAU * 2) : 0, sway = walk ? Math.sin(ph * TAU) : 0;
  const hipY = 0.96 + bob;
  // ── 다리: 가죽 바지 넓적다리 · 털 감은 장화 · 정강이 얼음 덧판
  for (const s of [-1, 1]) {
    const [dx, lift] = step(ph, s > 0 ? 0 : 0.5, STRIDE, 0.15, DUTY);
    const hip = V(-0.02, hipY - 0.05, s * 0.13 * B), foot = V(0.03 + dx + s * (o.split ?? 0), lift, s * 0.15 * B);
    const ankle = foot.clone().add(V(-0.05, 0.13, 0));
    const knee = joint(hip, ankle, 0.45, 0.43, V(1, 0, 0));
    strut(g, hip, knee, taper(0.085 * B, 0.065), 0.15 * B, leather, AX);
    strut(g, knee, ankle, [[0, 0.06], [0.1, 0.075], [0.55, 0.085], [1, 0.1], [1, -0.1], [0.55, -0.085], [0.1, -0.07], [0, -0.05]], 0.16 * B, fur, AX);   // 털 감은 장화목
    // 정강이 앞 얼음 덧판 (무릎 위로 뾰족)
    const [i0, i1] = cut(ankle, knee, 0.08);
    strut(g, i0, i1.clone().addScaledVector(knee.clone().sub(ankle).normalize(), 0.08), [[0, 0], [0.15, 0.035], [0.85, 0.03], [1, 0]], 0.09, ice, V(1, 0.2, 0)).position.add(V(0.075, 0, 0));
    // 장화 발: 앞이 둥근 가죽 신, 위에 털 테
    const ft = mesh(prism([[0.2, 0], [0.18, 0.06], [0.06, 0.11], [-0.1, 0.1], [-0.12, 0]], 0.14 * B, 0.025), leather, foot.x, foot.y + 0.01, foot.z);
    ft.rotation.z = -lift * 0.8; g.add(ft);
  }
  // ── 몸통 틀
  const up = new THREE.Group(); up.position.set(0, hipY, 0); up.rotation.set(sway * 0.04, sway * 0.07 + (o.twist ?? 0), -(o.lean ?? 0.05)); g.add(up);
  // 골반: 가죽 허리 + 쇠 버클 띠 + 앞뒤로 늘어진 털 허리 자락
  const PEL: P2[] = [[0.13, 0], [0.07, 0.18], [-0.12, 0.17], [-0.15, 0], [-0.12, -0.17], [0.07, -0.18]];
  up.add(mesh(hull([[PEL, -0.12, 0.85 * B], [PEL, 0.08, 1 * B]]), leather));
  up.add(mesh(hull([[PEL, 0.04, 1.06 * B], [PEL, 0.11, 1.06 * B]]), steel));
  for (const [x, w] of [[0.12, 1], [-0.13, -1]] as const) {
    const fl = mesh(facePlate([[-0.13, 0], [0.13, 0], [0.11, -0.34], [0.04, -0.3], [0, -0.38], [-0.05, -0.3], [-0.11, -0.34]], 0.05, 0.015), fur, x, 0.02, 0);
    fl.rotation.z = w * (0.12 + (walk ? 0.06 * Math.cos(ph * TAU * 2) : 0)); up.add(fl);
  }
  // 몸통: 누빈 외투 (가슴이 넓고 허리가 좁다)
  const CH: P2[] = [[0.16, 0], [0.12, 0.19], [-0.08, 0.21], [-0.17, 0.11], [-0.17, -0.11], [-0.08, -0.21], [0.12, -0.19]];
  up.add(mesh(hull([[CH, 0.1, 0.78 * B], [CH, 0.36, 0.92 * B], [CH, 0.56, 1.06 * B], [CH, 0.7, 0.88 * B]]), coat));
  // 얼음 결정 가슴판: 가운데가 솟은 깎인 방패꼴, 가운데 세로 룬 빛
  up.add(mesh(blob([[0.2, 0.62, 0], [0.17, 0.66, 0.15 * B], [0.17, 0.66, -0.15 * B], [0.15, 0.38, 0.13 * B], [0.15, 0.38, -0.13 * B], [0.22, 0.5, 0], [0.14, 0.28, 0], [0.1, 0.6, 0.17 * B], [0.1, 0.6, -0.17 * B], [0.08, 0.32, 0.12], [0.08, 0.32, -0.12]]), ice));
  up.add(lit(new THREE.BoxGeometry(0.02, 0.22, 0.025), glow, 0.225, 0.48, 0));
  up.add(lit(new THREE.BoxGeometry(0.02, 0.022, 0.12), glow, 0.215, 0.56, 0));
  // 털 깃: 어깨를 두른 두툼한 털 고리 (위에서 봐도 하얗게 읽힌다)
  up.add(mesh(new THREE.TorusGeometry(0.17 * B, 0.085, 5, 10).rotateX(Math.PI / 2).scale(0.95, 1, 1.2), fur, -0.02, 0.75, 0));
  // 어깨: 쇠 받침 위에 바깥·위로 돋은 결정 무리 (큰 것 하나, 작은 것 둘)
  for (const s of [-1, 1]) {
    const base = V(-0.01, 0.73, s * 0.25 * B);
    up.add(mesh(hull([[[[0.11, 0], [0.03, 0.1], [-0.11, 0.08], [-0.12, -0.07], [0.05, -0.09]], 0, 1.05 * B], [[[0.07, 0], [0, 0.06], [-0.08, 0.04], [-0.08, -0.03]], 0.08, B]]), steel, base.x, base.y - 0.04, base.z));
    shard(up, M, base.clone().add(V(-0.02, 0.03, s * 0.02)), V(-0.15, 1, s * 0.55), 0.3 * cr, 0.05 * cr);
    shard(up, M, base.clone().add(V(0.06, 0.02, s * 0.05)), V(0.25, 0.8, s * 0.8), 0.18 * cr, 0.035 * cr);
    shard(up, M, base.clone().add(V(-0.09, 0.02, s * 0.03)), V(-0.6, 0.9, s * 0.5), 0.16 * cr, 0.032 * cr);
  }
  // 망토: 털 깃 뒤에서 늘어진 천 (아래 끝이 들쭉날쭉), 걸을 때 뒤로 날린다
  const cH = 0.3 + 0.55 * cl, cW = 0.24 * B;
  const cape = new THREE.Group(); cape.position.set(-0.17, 0.74, 0); cape.rotation.z = -0.1 - (walk ? 0.07 + 0.04 * Math.sin(ph * TAU * 2) : 0); up.add(cape);
  const hem: P2[] = [];
  for (let i = 0; i <= 6; i++) { const z = cW * 1.25 * (1 - (2 * i) / 6); hem.push([z, -cH + (i % 2 ? 0.07 : 0)]); }
  cape.add(mesh(facePlate([[-cW, 0], [cW, 0], ...hem], 0.04, 0.012).rotateY(Math.PI), cloak, -0.03, 0, 0));
  // ── 목 · 머리
  up.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 8), leather, 0.01, 0.8, 0));
  const H = new THREE.Group(); H.position.set(0.02, 0.93, 0); up.add(H);
  H.add(mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.12, 0.13, 0.11), face, 0.01, 0, 0));
  // 얼음 가면: 이마에서 코까지 덮는 깎인 결정, 가로 눈 빛
  H.add(mesh(blob([[0.13, 0.05, 0], [0.11, 0.07, 0.08], [0.11, 0.07, -0.08], [0.12, -0.03, 0.05], [0.12, -0.03, -0.05], [0.14, -0.06, 0], [0.04, 0.08, 0.1], [0.04, 0.08, -0.1], [0.05, -0.04, 0.09], [0.05, -0.04, -0.09]]), ice));
  H.add(lit(new THREE.BoxGeometry(0.02, 0.02, 0.14), glow, 0.14, 0.02, 0));
  if (head === 'helm') {
    // 결정 볏 투구: 둥근 쇠 투구, 뺨 가리개, 가운데 줄지어 솟은 얼음 볏
    H.add(mesh(new THREE.SphereGeometry(1, 12, 8, 0, TAU, 0, Math.PI * 0.58).scale(0.145, 0.15, 0.135), steel, 0, 0.0, 0));
    for (const s of [-1, 1]) H.add(mesh(prism([[0.1, 0.02], [0.13, -0.1], [0.02, -0.13], [-0.08, -0.05], [-0.06, 0.04]], 0.03, 0.01), steel, 0, 0, s * 0.125));
    for (let i = 0; i < 3; i++) shard(H, M, V(0.06 - i * 0.07, 0.12 - i * 0.01, 0), V(0.3 - i * 0.35, 1, 0), 0.24 - i * 0.04, 0.035);
    H.add(mesh(new THREE.TorusGeometry(0.14, 0.03, 4, 12).rotateX(Math.PI / 2).scale(1, 1, 0.95), fur, -0.01, -0.03, 0));
  } else {
    // 털 두건: 얼굴 쪽이 트인 두건 껍데기 + 얼굴 둘레 털 테
    H.add(mesh(new THREE.SphereGeometry(1, 12, 8, -2.2, 4.4, 0, Math.PI * 0.75).rotateY(Math.PI).scale(0.16, 0.17, 0.15), coat, -0.015, 0.01, 0));
    H.add(mesh(new THREE.TorusGeometry(0.13, 0.04, 4, 10).rotateY(Math.PI / 2).scale(1, 1.1, 1), fur, 0.07, 0.01, 0));
    if (head === 'horns') {
      // 얼음 뿔: 두건 위로 뒤로 휘어 솟은 결정 둘 (투창 사냥꾼 표시)
      for (const s of [-1, 1]) {
        shard(H, M, V(0.0, 0.11, s * 0.08), V(-0.5, 1, s * 0.35), 0.26, 0.035);
        shard(H, M, V(-0.12, 0.25, s * 0.13), V(-1, 0.5, s * 0.25), 0.18, 0.026);
      }
    } else {
      H.add(mesh(new THREE.ConeGeometry(0.06, 0.16, 5).rotateZ(Math.PI / 2 + 0.9), coat, -0.13, 0.1, 0));   // 두건 끝
    }
  }
  up.updateMatrixWorld(true); g.updateMatrixWorld(true);
  const shoulder = (s: number) => up.localToWorld(V(-0.01, 0.68, s * 0.24 * B));
  const arm = (s: number, hand: THREE.Vector3, pole = V(-0.4, -1, s * 0.6)) => {
    const S = shoulder(s);
    const el = joint(S, hand, 0.31, 0.33, pole);
    strut(g, S, el, taper(0.06 * B, 0.05), 0.11 * B, coat, AZ);
    const [b0, b1] = cut(el, hand, 0.02);
    strut(g, b0, b1, [[0, 0.05], [0.12, 0.065], [0.75, 0.06], [1, 0.045], [1, -0.045], [0.75, -0.06], [0.12, -0.065], [0, -0.05]], 0.12 * B, fur, AZ);   // 털 토시
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), leather, hand.x, hand.y, hand.z));                      // 장갑 손
  };
  return { M, up, hipY, bob, shoulder, arm };
}
