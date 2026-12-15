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

export type KitId = 'phase' | 'stellar' | 'echo' | 'scrap' | 'frost';

export interface OriginKit {
  id: KitId;
  /** glowing: 원래 발광 재질인지 */
  finish: (c: THREE.MeshStandardMaterial, glowing: boolean, accent: number) => void;
  /** root: 기체 전체, top: 포탑 등 위에 얹을 곳(없으면 root) */
  deco: (root: THREE.Object3D, top: THREE.Object3D, accent: number) => void;
  /** (3.28) 몸 윤곽 바꾸기: 궤도를 떼거나 바꾸고, 날개·접시·불도저 날처럼 큰 부품을 단다 (deco 보다 먼저) */
  reshape?: (root: THREE.Object3D, top: THREE.Object3D, kind: string, accent: number) => void;
  /** (3.28) 보병 장식 (작게) */
  soldier?: (root: THREE.Object3D, accent: number) => void;
}

const ORIGIN_TO_KIT: Record<string, KitId> = { 위상: 'phase', 항성: 'stellar', 잔향: 'echo', 고철: 'scrap', 서리: 'frost', 천인: 'stellar' };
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

/** (3.28) 궤도 묶음 (frontierModels.track 이 userData.part='track' 으로 표시) */
function tracksOf(root: THREE.Object3D): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => { if (o.userData.part === 'track') out.push(o); });
  return out;
}
/** 몸집 계산에 들어가는 부품 (decor 표시 없음) */
const body = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
};
const isTracked = (kind: string) => kind === 'tank' || kind === 'artillery';
const mixHex = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);

/* ───────── 기원별 ───────── */

const KITS: Record<KitId, OriginKit> = {
  /* 위상 (4.72 접힌 공간): 빛을 먹는 무광 검은 장갑 + 허리에 두른 빛 고리 + 떠 있는 얇은 검은 판 */
  phase: {
    id: 'phase',
    finish: (c, glowing) => {
      if (glowing) return;
      c.color.lerp(new THREE.Color(0x1a2130), 0.6);
      c.roughness = Math.max(c.roughness, 0.75); c.metalness = Math.min(c.metalness, 0.3);
    },
    reshape: (root, _top, kind, accent) => {
      if (kind === 'walker') {
        // 다리를 떼고 공중에 뜬 기갑: 허리 아래 추진 원뿔 + 땅에 비치는 빛 고리
        const legs: THREE.Object3D[] = [];
        root.traverse((o) => { if (o.userData.part === 'leg') legs.push(o); });
        if (!legs.length) return;
        const hip = legs[0].parent!;
        for (const l of legs) l.parent?.remove(l);
        root.updateMatrixWorld(true);
        const hullM = tag(new THREE.MeshStandardMaterial({ color: 0x24434e, roughness: 0.12, metalness: 0.95 }));
        const glow = glowMat(accent, 3);
        const hy = hip.position.y;
        hip.add(body(new THREE.ConeGeometry(1.3, hy * 0.55, 6).rotateX(Math.PI), hullM, 0, -0.4 - hy * 0.27, 0));
        hip.add(mesh(new THREE.CylinderGeometry(0.5, 0.15, hy * 0.35, 10).rotateX(Math.PI), glow, 0, -0.4 - hy * 0.62, 0, false));
        const r = mesh(new THREE.TorusGeometry(1.6, 0.07, 6, 32), glow, 0, -hy + 0.35, 0, false); r.rotation.x = Math.PI / 2; hip.add(r);
        for (const sgn of [-1, 1]) { const fin = body(new THREE.BoxGeometry(2.2, 0.14, 1.2), hullM, -0.9, -0.2, sgn * 1.9); fin.rotation.y = sgn * 0.5; fin.rotation.x = sgn * 0.3; hip.add(fin); }
        return;
      }
      if (kind === 'apc') {
        // 뒤로 길게 젖힌 날개 지느러미 한 쌍 + 뾰족한 코
        const { b, L, H, W, cz } = measure(root);
        const hullM = tag(new THREE.MeshStandardMaterial({ color: 0x24434e, roughness: 0.12, metalness: 0.95 }));
        for (const sgn of [-1, 1]) {
          const fin = body(new THREE.BoxGeometry(L * 0.45, 0.12, W * 0.45), hullM, b.min.x + L * 0.25, b.min.y + H * 0.55, cz + sgn * W * 0.6);
          fin.rotation.y = sgn * 0.45; fin.rotation.x = sgn * -0.2; root.add(fin);
          root.add(mesh(new THREE.BoxGeometry(L * 0.4, 0.05, 0.08), glowMat(accent, 3), b.min.x + L * 0.25, b.min.y + H * 0.58, cz + sgn * W * 0.82, false));
        }
        const nose = body(new THREE.ConeGeometry(H * 0.3, L * 0.25, 4).rotateZ(-Math.PI / 2), hullM, b.max.x + L * 0.08, b.min.y + H * 0.45, cz); root.add(nose);
        return;
      }
      if (!isTracked(kind)) return;
      // 궤도를 떼고 떠 있는 활주판 두 짝으로: 앞이 뾰족한 썰매 + 아래로 빛나는 추진 줄
      const tr = tracksOf(root);
      if (!tr.length) return;
      const zs = tr.map((t) => { const bb = new THREE.Box3().setFromObject(t); return { z: (bb.min.z + bb.max.z) / 2, x0: bb.min.x, x1: bb.max.x }; });
      for (const t of tr) t.parent?.remove(t);
      const hull = tag(new THREE.MeshStandardMaterial({ color: 0x24434e, roughness: 0.12, metalness: 0.95 }));
      const glow = glowMat(accent, 3);
      for (const { z, x0, x1 } of zs) {
        const len = (x1 - x0) * 0.95, mid = (x0 + x1) / 2;
        const sh = new THREE.Shape([[-len / 2, -0.35], [len / 2 - 1.2, -0.45], [len / 2 + 0.6, 0], [len / 2 - 1.2, 0.45], [-len / 2, 0.35]].map(([x, y]) => new THREE.Vector2(x, y)));
        const g = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2 });
        g.rotateX(Math.PI / 2); g.translate(0, 0.25, 0);
        root.add(body(g, hull, mid, 0.95, z));
        const strip = mesh(new THREE.BoxGeometry(len * 0.8, 0.06, 0.3), glow, mid - 0.2, 0.62, z, false); root.add(strip);
        for (let i = 0; i < 3; i++) root.add(mesh(new THREE.CircleGeometry(0.42, 14).rotateX(Math.PI / 2), glow, x0 + len * (0.2 + i * 0.3), 0.6, z, false));
        // 뒤로 젖힌 지느러미
        const fin = mesh(new THREE.BoxGeometry(1.6, 0.9, 0.08), hull, x0 + 0.4, 1.7, z * 1.08); fin.rotation.z = 0.6; fin.rotation.x = Math.sign(z) * -0.35; root.add(fin);
      }
    },
    soldier: (root, accent) => {
      const { b, H } = measure(root);
      const halo = mesh(new THREE.TorusGeometry(H * 0.16, H * 0.018, 6, 24), glowMat(accent, 3), 0, b.max.y + H * 0.08, 0, false);
      halo.rotation.x = Math.PI / 2; root.add(halo);
    },
    deco: (root, _top, accent) => {
      const { b, L, H, W, cx, cz } = measure(root);
      const glow = glowMat(accent, 2.6);
      const ring = mesh(new THREE.TorusGeometry(1, 0.035, 6, 40), glow, cx, b.min.y + H * 0.45, cz, false);
      ring.rotation.x = Math.PI / 2; ring.scale.set(L * 0.62, W * 0.68, 1); root.add(ring);
      // 떠 있는 얇은 검은 판 셋 (가장자리 솔기만 빛난다)
      const slab = tag(new THREE.MeshStandardMaterial({ color: 0x171c29, roughness: 0.86, metalness: 0.2, flatShading: true }));
      const s = Math.max(0.22, Math.min(L, W) * 0.14);
      const spots: Array<[number, number, number, number]> = [[-0.45, 1.15, 0.55, 1], [0.1, 1.3, -0.6, 0.8], [0.45, 1.05, 0.5, 0.65]];
      for (const [fx, fy, fz, k] of spots) {
        const o = new THREE.Group(); o.position.set(cx + fx * L * 0.5, b.min.y + H * fy, cz + fz * W * 0.5); o.rotation.set(fz * 0.6, fx, fx * 0.5); root.add(o);
        o.add(body(new THREE.CylinderGeometry(s * k, s * k, s * k * 0.2, 6), slab, 0, 0, 0));
        o.add(mesh(new THREE.TorusGeometry(s * k, s * k * 0.07, 3, 6).rotateX(Math.PI / 2), glow, 0, 0, 0, false));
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
    reshape: (root, top, kind, accent) => {
      if (kind === 'turret' || kind === 'drone') return;
      // 양옆으로 크게 펼친 태양 날개: 금테 + 빛나는 전지판 칸 (위에서 볼 때 폭이 확 넓어진다)
      root.updateMatrixWorld(true);
      const { b, L, H, W, cx, cz } = measure(top);
      const whole = measure(root);
      const gold = tag(new THREE.MeshStandardMaterial({ color: 0xd8ae50, roughness: 0.25, metalness: 1 }));
      const cell = tag(new THREE.MeshStandardMaterial({ color: 0x2a3a6a, emissive: accent, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.6 }));
      const span = Math.max(1.4, whole.W * 0.9), depth = Math.max(1, whole.L * 0.38);
      for (const sgn of [-1, 1]) {
        const wing = new THREE.Group(); wing.userData.decor = true;
        const p = new THREE.Vector3(cx - L * 0.1, b.min.y + H * 0.7, cz + sgn * W * 0.45);
        top.worldToLocal(p); wing.position.copy(p); top.add(wing);
        wing.rotation.x = sgn * -0.38;
        wing.add(mesh(new THREE.BoxGeometry(depth, 0.06, span), gold, 0, 0, sgn * span / 2));
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++)
          wing.add(mesh(new THREE.BoxGeometry(depth * 0.42, 0.05, span * 0.28), cell, (j - 0.5) * depth * 0.48, 0.05, sgn * (span * (0.18 + i * 0.31)), false));
        wing.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, span * 0.25, 6).rotateX(Math.PI / 2), gold, 0, -0.05, sgn * span * 0.05));
      }
    },
    soldier: (root, accent) => {
      const { b, H } = measure(root);
      const disc = mesh(new THREE.CircleGeometry(H * 0.2, 16), glowMat(accent, 2.2), -H * 0.08, b.max.y - H * 0.05, 0, false);
      disc.rotation.y = -Math.PI / 2; root.add(disc);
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
    reshape: (root, _top, kind, accent) => {
      if (kind === 'drone') return;
      // 등에 높이 세운 접시 안테나 (옆에서 보면 키가 확 크다)
      const { b, L, H, cx, cz } = measure(root);
      const steel = tag(new THREE.MeshStandardMaterial({ color: 0x5e5a78, roughness: 0.3, metalness: 0.85 }));
      const mast = new THREE.Group(); mast.userData.decor = true; mast.position.set(cx - L * 0.3, b.max.y - H * 0.05, cz + 0.001); root.add(mast);
      const h = Math.max(0.9, Math.min(H * 0.6, 3));
      mast.add(mesh(new THREE.CylinderGeometry(0.1, 0.16, h, 8), steel, 0, h / 2, 0));
      const R = Math.max(0.8, L * 0.24);
      const dish = mesh(new THREE.SphereGeometry(R, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.32), steel, 0, h + R * 0.1, 0);
      dish.rotation.z = -0.9; mast.add(dish);
      dish.add(mesh(new THREE.TorusGeometry(R * 0.85, 0.05, 6, 28).rotateX(Math.PI / 2), glowMat(accent, 2.4), 0, R * 0.47, 0, false));
      dish.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, R * 0.9, 5), steel, 0, R * 0.45, 0));
      dish.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), glowMat(accent, 3.5), 0, R * 0.92, 0, false));
    },
    soldier: (root, accent) => {
      const { b, H } = measure(root);
      root.add(mesh(new THREE.CylinderGeometry(H * 0.012, H * 0.012, H * 0.45, 4), tag(new THREE.MeshStandardMaterial({ color: 0x6a6680, metalness: 0.8, roughness: 0.3 })), -H * 0.1, b.max.y + H * 0.1, H * 0.08));
      root.add(mesh(new THREE.SphereGeometry(H * 0.04, 8, 6), glowMat(accent, 3.2), -H * 0.1, b.max.y + H * 0.33, H * 0.08, false));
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
    reshape: (root, _top, kind) => {
      const rustM = tag(new THREE.MeshStandardMaterial({ color: 0x8a4e24, roughness: 0.95, metalness: 0.3 }));
      const rub = tag(new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.95 }));
      if (isTracked(kind)) {
        // 오른쪽 궤도를 떼고 크기가 제각각인 바퀴 셋으로 (짝짝이)
        const right = tracksOf(root).find((t) => t.userData.side === 1);
        if (right) {
          const bb = new THREE.Box3().setFromObject(right);
          const z = (bb.min.z + bb.max.z) / 2, x0 = bb.min.x, x1 = bb.max.x;
          right.parent?.remove(right);
          const sizes = [0.95, 0.7, 1.05];
          sizes.forEach((r, i) => {
            const x = x0 + (x1 - x0) * (0.15 + i * 0.35);
            root.add(body(new THREE.CylinderGeometry(r, r, 0.7, 12).rotateX(Math.PI / 2), rub, x, r, z));
            root.add(body(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.75, 6).rotateX(Math.PI / 2), rustM, x, r, z + 0.02));
          });
        }
      }
      if (kind === 'drone' || kind === 'air') return;
      // 앞에 넓은 불도저 날 (위에서 보면 앞이 넓적하다)
      const { b, H, W, cz } = measure(root);
      const blade = new THREE.Group(); blade.userData.decor = true; blade.position.set(b.max.x + 0.15, b.min.y + H * 0.22, cz); root.add(blade);
      const bw = W * 1.15;
      const pl = mesh(new THREE.BoxGeometry(0.18, H * 0.38, bw), rustM, 0, 0, 0); pl.rotation.z = -0.3; blade.add(pl);
      for (let i = 0; i < 5; i++) blade.add(mesh(new THREE.ConeGeometry(0.12, 0.5, 4).rotateZ(-Math.PI / 2), rub, 0.3, -H * 0.15, (i / 4 - 0.5) * bw * 0.9));
      for (const sgn of [-1, 1]) blade.add(mesh(new THREE.BoxGeometry(1.0, 0.15, 0.15), rub, -0.5, 0.05, sgn * bw * 0.3));
    },
    soldier: (root, accent) => {
      const { b, H } = measure(root);
      const rust = tag(new THREE.MeshStandardMaterial({ color: 0x8a4e24, roughness: 0.95, metalness: 0.3 }));
      root.add(mesh(new THREE.BoxGeometry(H * 0.18, H * 0.26, H * 0.24), rust, -H * 0.17, b.min.y + H * 0.62, 0));
      root.add(mesh(new THREE.CylinderGeometry(H * 0.025, H * 0.025, H * 0.3, 6), rust, -H * 0.22, b.min.y + H * 0.9, H * 0.07));
      root.add(mesh(new THREE.SphereGeometry(H * 0.03, 6, 4), glowMat(accent, 2.4), -H * 0.22, b.min.y + H * 1.06, H * 0.07, false));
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
  /* 서리 (4.9): 눈빛 흰 장갑 + 어깨·등에 돋은 얼음 결정 무리 + 아래 가장자리에 맺힌 고드름 */
  frost: {
    id: 'frost',
    finish: (c, glowing) => {
      if (glowing) return;
      c.color.lerp(new THREE.Color(0x9fb2c2), 0.4);
      c.roughness = Math.max(0.3, Math.min(c.roughness, 0.5)); c.metalness = Math.min(c.metalness, 0.5);
    },
    soldier: (root) => {
      const { b, H } = measure(root);
      const ice = tag(new THREE.MeshStandardMaterial({ color: 0x9fd4f2, emissive: 0x2a7ab8, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.1, flatShading: true }));
      // 등에 진 얼음 결정 둘
      for (const [z, k] of [[-H * 0.06, 1], [H * 0.07, 0.75]] as const) {
        const o = mesh(new THREE.OctahedronGeometry(H * 0.07 * k, 0).scale(0.6, 1.8, 0.6), ice, -H * 0.15, b.min.y + H * (0.82 + 0.06 * k), z);
        o.rotation.z = 0.35; root.add(o);
      }
    },
    deco: (root, top) => {
      const { b, L, H, W, cx, cz } = measure(root);
      const ice = tag(new THREE.MeshStandardMaterial({ color: 0x9fd4f2, emissive: 0x2a7ab8, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.1, flatShading: true }));
      const s = Math.max(0.2, Math.min(L, W) * 0.12);
      // 어깨(위 모서리) 양쪽에 결정 무리: 큰 것 하나 + 작은 것 둘, 바깥으로 비스듬히
      for (const sgn of [-1, 1]) {
        const bx = cx - L * 0.12, by = b.max.y - H * 0.08, bz = cz + sgn * W * 0.38;
        const cluster: Array<[number, number, number, number, number]> = [[0, 0, 0, 1.3, 0.35], [L * 0.1, -H * 0.04, sgn * W * 0.06, 0.8, 0.7], [-L * 0.09, -H * 0.03, -sgn * W * 0.02, 0.7, 0.1]];
        for (const [dx, dy, dz, k, tilt] of cluster) {
          const o = mesh(new THREE.OctahedronGeometry(s * k, 0).scale(0.55, 1.9, 0.55), ice, bx + dx, by + dy + s * k * 0.8, bz + dz);
          o.rotation.set(sgn * (0.35 + tilt * 0.4), 0, tilt * 0.4); root.add(o);
        }
      }
      // 아래 가장자리 고드름 (앞뒤 좌우)
      const icicle = new THREE.ConeGeometry(Math.max(0.05, s * 0.28), Math.max(0.25, H * 0.16), 5).rotateX(Math.PI);
      for (let i = 0; i < 6; i++) {
        const t = (i + 0.5) / 6;
        for (const sgn of [-1, 1]) root.add(mesh(icicle, ice, b.min.x + L * (0.1 + 0.8 * t), b.min.y + H * 0.38, cz + sgn * W * 0.5, false));
      }
      // 포탑 꼭대기에 작은 결정 하나
      if (top !== root) {
        top.updateMatrixWorld(true);
        const tb = new THREE.Box3().setFromObject(top);
        if (!tb.isEmpty()) {
          const inv = new THREE.Matrix4().copy(top.matrixWorld).invert();
          const p = new THREE.Vector3((tb.min.x + tb.max.x) / 2, tb.max.y, (tb.min.z + tb.max.z) / 2).applyMatrix4(inv);
          top.add(mesh(new THREE.OctahedronGeometry(s * 0.8, 0).scale(0.5, 1.8, 0.5), ice, p.x - s, p.y + s * 0.9, p.z));
        }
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
