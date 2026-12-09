/**
 * 기원별 외형 (3.26.0).
 * 같은 공용 기체라도 어느 기원 사령관의 병력인지 모양으로 보이게, 기원마다
 *  - finish: 재질 손질 (매끈함·금속감·은은한 발광)
 *  - deco  : 몸집에 맞춰 붙이는 부품 (떠 있는 고리·후광·덧댄 철판 등)
 * 을 정한다. 강철 기원은 원래 군용 강철 그대로 둔다.
 * 부품은 모델의 바깥 상자(크기)를 재서 그 비율로 붙이므로 작은 차량·큰 거상 모두에 맞는다.
 * 걸음 동작마다 다시 구우므로(보행기) 무작위 없이 늘 같은 자리에 붙인다.
 */
import * as THREE from 'three';
import { commanders } from '../data/registry';

export type KitId = 'phase' | 'stellar' | 'echo' | 'scrap';

export interface OriginKit {
  id: KitId;
  /** glowing: 원래 발광 재질인지 */
  finish: (c: THREE.MeshStandardMaterial, glowing: boolean, accent: number) => void;
  /** root: 기체 전체, top: 포탑 등 위에 얹을 곳(없으면 root) */
  deco: (root: THREE.Object3D, top: THREE.Object3D, accent: number) => void;
}

const ORIGIN_TO_KIT: Record<string, KitId> = { 위상: 'phase', 항성: 'stellar', 잔향: 'echo', 고철: 'scrap' };
const KIT_OF = new Map<string, KitId>(
  commanders.flatMap((c) => (c.origin && ORIGIN_TO_KIT[c.origin] ? [[c.id, ORIGIN_TO_KIT[c.origin]] as const] : [])),
);

/* ───────── 도구 ───────── */

const tag = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const glowMat = (hex: number, k = 3) => tag(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 }));
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, shadow = true) => {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shadow; o.userData.decor = true; return o;
};
/** 모델 바깥 상자 (부품을 붙이기 전) */
function measure(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(root);
  const size = b.getSize(new THREE.Vector3());
  const c = b.getCenter(new THREE.Vector3());
  // 높이·길이 기준이 너무 작으면(드론 등) 최소값
  return { b, L: Math.max(size.x, 0.8), H: Math.max(size.y, 0.6), W: Math.max(size.z, 0.6), cx: c.x, cz: c.z };
}
const mixHex = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);

/* ───────── 기원별 ───────── */

const KITS: Record<KitId, OriginKit> = {
  /* 위상: 거울처럼 매끈한 청록 장갑 + 허리에 두른 빛 고리 + 떠 있는 결정 조각 */
  phase: {
    id: 'phase',
    finish: (c, glowing) => {
      if (glowing) return;
      c.color.lerp(new THREE.Color(0x2c5260), 0.45);
      c.roughness = Math.min(c.roughness, 0.14); c.metalness = Math.max(c.metalness, 0.9);
    },
    deco: (root, _top, accent) => {
      const { b, L, H, W, cx, cz } = measure(root);
      const glow = glowMat(accent, 2.6);
      const ring = mesh(new THREE.TorusGeometry(1, 0.035, 6, 40), glow, cx, b.min.y + H * 0.45, cz, false);
      ring.rotation.x = Math.PI / 2; ring.scale.set(L * 0.62, W * 0.68, 1); root.add(ring);
      const shard = tag(new THREE.MeshStandardMaterial({ color: 0x9ff6ff, emissive: accent, emissiveIntensity: 1.2, roughness: 0.05, metalness: 0.6, flatShading: true }));
      const s = Math.max(0.22, Math.min(L, W) * 0.14);
      const spots: Array<[number, number, number, number]> = [[-0.45, 1.15, 0.55, 1], [0.1, 1.3, -0.6, 0.8], [0.45, 1.05, 0.5, 0.65]];
      for (const [fx, fy, fz, k] of spots) {
        const o = mesh(new THREE.OctahedronGeometry(s * k, 0).scale(0.6, 1.5, 0.6), shard, cx + fx * L * 0.5, b.min.y + H * fy, cz + fz * W * 0.5);
        o.rotation.set(fz * 0.6, fx, fx * 0.5); root.add(o);
      }
    },
  },

  /* 항성: 상아색 장갑과 금빛 테 + 등 뒤 태양 왕관(빛살)과 후광 */
  stellar: {
    id: 'stellar',
    finish: (c, glowing) => {
      if (glowing) return;
      const dark = c.color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.25;
      if (dark) { c.color.copy(mixHex(c.color.getHex(), 0xb8923a, 0.75)); c.metalness = 1; c.roughness = 0.28; }
      else { c.color.lerp(new THREE.Color(0xeee4cc), 0.55); c.metalness = Math.min(0.55, Math.max(c.metalness, 0.4)); c.roughness = 0.32; }
    },
    deco: (root, top, accent) => {
      const { b, L, H, W, cx, cz } = measure(root);
      // 머리 위 태양 구슬 + 사방으로 뻗은 금빛 빛살 (어느 쪽에서 봐도 별 모양)
      const crown = new THREE.Group(); crown.userData.decor = true;
      const R = Math.max(0.35, Math.min(L, W) * 0.22);
      crown.position.set(cx - L * 0.12, b.max.y + R * 0.9, cz);
      const glow = glowMat(accent, 3);
      crown.add(mesh(new THREE.SphereGeometry(R * 0.42, 14, 10), glow, 0, 0, 0, false));
      const gold = tag(new THREE.MeshStandardMaterial({ color: 0xe0b85a, emissive: 0x6a4a10, emissiveIntensity: 0.6, roughness: 0.2, metalness: 1 }));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const ray = mesh(new THREE.ConeGeometry(R * 0.13, R * 1.1, 4), gold, Math.cos(a) * R * 0.85, R * 0.12, Math.sin(a) * R * 0.85);
        // 바깥쪽으로 눕히고 살짝 위로
        ray.rotation.set(0, -a, -Math.PI / 2 + 0.35); crown.add(ray);
      }
      crown.position.applyMatrix4(root.matrixWorld);
      top.worldToLocal(crown.position);
      top.add(crown);
      // 옆구리 금빛 띠
      for (const sgn of [-1, 1]) root.add(mesh(new THREE.BoxGeometry(L * 0.7, Math.max(0.05, H * 0.04), 0.04), glow, cx, b.min.y + H * 0.35, cz + sgn * W * 0.5, false));
    },
  },

  /* 잔향: 어스름 보라 장갑이 은은하게 빛나고, 위에 울림 고리가 겹쳐 뜨며, 뒤에 소리굽쇠 안테나 */
  echo: {
    id: 'echo',
    finish: (c, glowing, accent) => {
      if (glowing) return;
      c.color.lerp(new THREE.Color(0x4a4464), 0.5);
      c.emissive.setHex(accent); c.emissiveIntensity = 0.07;
      c.roughness = Math.max(0.3, Math.min(c.roughness, 0.45));
    },
    deco: (root, _top, accent) => {
      const { b, L, H, W, cx, cz } = measure(root);
      const R = Math.max(0.4, Math.min(L, W) * 0.32);
      for (let k = 0; k < 3; k++) {
        const ring = mesh(new THREE.TorusGeometry(R * (1 - k * 0.22), Math.max(0.03, R * 0.05), 6, 32), glowMat(accent, 2.6 - k * 0.6), cx, b.max.y + H * (0.15 + k * 0.16), cz, false);
        ring.rotation.x = Math.PI / 2; root.add(ring);
      }
      const steel = tag(new THREE.MeshStandardMaterial({ color: 0x6a6680, roughness: 0.35, metalness: 0.8 }));
      const fork = new THREE.Group(); fork.userData.decor = true; fork.position.set(cx - L * 0.42, b.min.y + H * 0.6, cz); root.add(fork);
      const h = H * 0.9;
      for (const s of [-1, 1]) {
        fork.add(mesh(new THREE.BoxGeometry(0.08, h, 0.08), steel, 0, h / 2, s * W * 0.12));
        fork.add(mesh(new THREE.SphereGeometry(Math.max(0.07, W * 0.04), 8, 6), glowMat(accent, 3.2), 0, h, s * W * 0.12, false));
      }
    },
  },

  /* 고철: 녹슨 거친 장갑 + 삐뚤게 덧댄 철판 + 앞쪽 가시 + 주황빛 배기관 */
  scrap: {
    id: 'scrap',
    finish: (c, glowing) => {
      if (glowing) return;
      c.color.lerp(new THREE.Color(0x7a5434), 0.45);
      c.roughness = Math.max(c.roughness, 0.85); c.metalness = Math.min(c.metalness, 0.35);
    },
    deco: (root, _top, accent) => {
      const { b, L, H, W, cx, cz } = measure(root);
      const rust = tag(new THREE.MeshStandardMaterial({ color: 0x9a5a2c, roughness: 0.95, metalness: 0.25 }));
      const weld = glowMat(accent, 1.8);
      const iron = tag(new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: 0.8, metalness: 0.5 }));
      // 덧댄 철판 (좌우 비대칭)
      const p1 = mesh(new THREE.BoxGeometry(L * 0.32, H * 0.3, 0.06), rust, cx + L * 0.08, b.min.y + H * 0.5, cz + W * 0.52); p1.rotation.z = 0.18; root.add(p1);
      p1.add(mesh(new THREE.BoxGeometry(L * 0.32, 0.03, 0.08), weld, 0, H * 0.15, 0, false));
      const p2 = mesh(new THREE.BoxGeometry(L * 0.22, H * 0.24, 0.06), rust, cx - L * 0.2, b.min.y + H * 0.42, cz - W * 0.52); p2.rotation.z = -0.25; root.add(p2);
      const p3 = mesh(new THREE.BoxGeometry(L * 0.25, 0.06, W * 0.3), rust, cx - L * 0.05, b.max.y + 0.02, cz + W * 0.12); p3.rotation.y = 0.4; root.add(p3);
      // 앞쪽 가시
      for (const z of [-0.3, 0, 0.3]) {
        const sp = mesh(new THREE.ConeGeometry(Math.max(0.06, H * 0.06), Math.max(0.3, L * 0.13), 5), iron, b.max.x + L * 0.03, b.min.y + H * 0.3, cz + z * W);
        sp.rotation.z = -Math.PI / 2; root.add(sp);
      }
      // 배기관 + 불빛
      for (const z of [-0.18, 0.18]) {
        root.add(mesh(new THREE.CylinderGeometry(Math.max(0.05, W * 0.05), Math.max(0.05, W * 0.05), H * 0.7, 8), iron, cx - L * 0.42, b.max.y - H * 0.05, cz + z * W));
        root.add(mesh(new THREE.CircleGeometry(Math.max(0.04, W * 0.04), 8).rotateX(-Math.PI / 2), glowMat(accent, 2.4), cx - L * 0.42, b.max.y + H * 0.31, cz + z * W, false));
      }
    },
  },
};

/** 그 사령관의 기원 외형 (강철·공생 등은 없음) */
export const kitFor = (commanderId: string | undefined): OriginKit | undefined => {
  const k = commanderId ? KIT_OF.get(commanderId) : undefined;
  return k ? KITS[k] : undefined;
};
export const ORIGIN_KITS = KITS;
