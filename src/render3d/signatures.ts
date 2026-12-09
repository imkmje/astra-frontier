/**
 * 새 기원 사령관의 대표 기체 (3.11.0).
 * 공용 기체 모델(보행기갑·부양 장갑차·전차) 위에 사령관만의 부품을 덧붙여 멀리서도 누구 병력인지 보이게 한다.
 * 재질 색은 공용 PAL 값을 써서 사령관 도색(차체·발광색)이 그대로 입혀진다.
 */
import * as THREE from 'three';
import * as M from '../mockup/models';

const glow = (k = 3.4) => new THREE.MeshStandardMaterial({ color: M.PAL.holo, emissive: M.PAL.holo, emissiveIntensity: k, roughness: 0.4 });
const mats = () => ({
  body: M.paint(M.PAL.hull, { rough: 0.45, metal: 0.4 }),
  dark: M.paint(M.PAL.hullDark, { rough: 0.55, metal: 0.35 }),
  steel: M.paint(M.PAL.steel, { rough: 0.35, metal: 0.85 }),
  rust: M.paint(0x8a5a36, { rough: 0.85, metal: 0.3 }),
  light: glow(),
});
const solid = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o;
};
const lit = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (r: number, l: number, seg = 10) => new THREE.CylinderGeometry(r, r, l, seg);

type Sig = (v: M.Vehicle) => void;

/** 대표 기체가 있는 병종 → 덧붙이는 부품 */
export const SIGNATURES: Record<string, Sig> = {
  /* 베일 · 위상 수호기: 어깨 위로 비스듬히 선 위상 고리 둘 + 등 지느러미 */
  vel_warden: (v) => {
    const m = mats(), t = v.turret ?? v.root;
    for (const s of [-1, 1]) {
      const ring = lit(new THREE.TorusGeometry(2.1, 0.2, 8, 32), m.light, -0.4, 3.9, s * 1.7);
      ring.rotation.set(s * 0.5, 0, 0); t.add(ring);
      t.add(solid(box(0.3, 1.4, 0.3), m.steel, -0.4, 2.5, s * 1.4));
    }
    t.add(solid(new THREE.ConeGeometry(0.7, 3.2, 4).rotateZ(Math.PI / 2.6), m.dark, -2.1, 2.9, 0));
    t.add(lit(box(1.6, 0.06, 0.06), m.light, -1.6, 2.75, 0));
  },
  /* 베일 · 도약 활주기: 위상 지느러미 두 장 + 뒤쪽 빛 고리 */
  vel_skimmer: (v) => {
    const m = mats();
    for (const s of [-1, 1]) {
      const fin = solid(new THREE.ConeGeometry(0.5, 3.6, 3), m.dark, -2.6, 3.3, s * 1.1);
      fin.rotation.set(s * 0.5, 0, Math.PI / 2.2); v.root.add(fin);
    }
    const ring = lit(new THREE.TorusGeometry(1.3, 0.12, 6, 24), m.light, -4.4, 1.6, 0);
    ring.rotation.y = Math.PI / 2; v.root.add(ring);
  },
  /* 그리트 · 고철 거인: 짝 안 맞는 녹슨 덧판 + 크레인 팔 + 굵은 배기관 */
  grt_hulk: (v) => {
    const m = mats(), t = v.turret ?? v.root;
    t.add(solid(box(2.2, 0.35, 1.9), m.rust, 0.2, 2.4, 0.7).rotateZ(0.12));
    t.add(solid(box(1.7, 0.4, 1.5), m.rust, -1.0, 2.5, -0.8).rotateY(0.4));
    t.add(solid(box(0.9, 1.2, 0.2), m.rust, 0.4, 1.0, 1.55).rotateX(0.1));
    for (const z of [-0.6, 0.6]) t.add(solid(cyl(0.32, 2.6), m.steel, -2.4, 3.0, z));
    t.add(lit(new THREE.CircleGeometry(0.18, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xffb347, emissiveIntensity: 2.2 }), -2.4, 4.32, 0.6));
    const arm = new THREE.Group(); arm.position.set(-1.2, 2.4, 0); arm.rotation.z = 0.5; t.add(arm);
    arm.add(solid(box(0.4, 3.6, 0.4), m.rust, 0, 1.8, 0));
    arm.add(lit(box(0.06, 3.2, 0.06), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xffb347, emissiveIntensity: 2 }), 0.22, 1.8, 0));
    const fore = new THREE.Group(); fore.position.set(0, 3.6, 0); fore.rotation.z = -2.0; arm.add(fore);
    fore.add(solid(box(0.32, 2.4, 0.32), m.rust, 0, 1.2, 0));
    fore.add(solid(cyl(0.03, 1.0, 4), m.steel, 0, 2.0 - 0.5, 0.25));
    fore.add(solid(new THREE.TorusGeometry(0.22, 0.06, 6, 10, Math.PI * 1.3), m.steel, 0, 0.9, 0.25));
  },
  /* 그리트 · 잡동사니 차량: 굵은 철골 보호대 + 범퍼 */
  grt_buggy: (v) => {
    const m = mats();
    for (const s of [-1, 1]) {
      v.root.add(solid(box(0.24, 2.0, 0.24), m.steel, 0.6, 3.0, s * 1.2));
      v.root.add(solid(box(0.24, 2.0, 0.24), m.steel, -1.6, 3.0, s * 1.2));
      v.root.add(solid(box(2.5, 0.24, 0.24), m.steel, -0.5, 4.0, s * 1.2));
      v.root.add(lit(new THREE.SphereGeometry(0.16, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xffb347, emissiveIntensity: 3 }), 0.6, 4.1, s * 1.2));
    }
    v.root.add(solid(box(0.24, 0.24, 2.6), m.steel, 0.6, 4.0, 0));
    v.root.add(solid(box(0.35, 0.7, 3.2), m.rust, 4.3, 0.9, 0));
  },
  /* 헬리아 · 일식 거상: 등에 진 커다란 반사 원반(후광) + 금빛 테 */
  hel_eclipse: (v) => {
    const m = mats(), t = v.turret ?? v.root;
    const halo = new THREE.Group(); halo.position.set(-2.0, 4.0, 0); halo.rotation.z = 0.35; t.add(halo);
    const dish = solid(new THREE.CylinderGeometry(2.8, 2.8, 0.14, 32), new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.1, metalness: 0.95 }));
    dish.rotation.z = Math.PI / 2; halo.add(dish);
    const rim = lit(new THREE.TorusGeometry(2.85, 0.16, 6, 36), m.light); rim.rotation.y = Math.PI / 2; halo.add(rim);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      halo.add(lit(box(0.08, 1.3, 0.08), m.light, -0.1, Math.cos(a) * 1.6, Math.sin(a) * 1.6).rotateX(-a));
    }
    t.add(solid(box(0.35, 1.4, 0.35), m.steel, -1.6, 2.6, 0));
  },
  /* 헬리아 · 태양 범선: 펼친 태양 돛 두 장 */
  hel_skiff: (v) => {
    const m = mats();
    for (const s of [-1, 1]) {
      const sail = solid(box(3.4, 0.08, 2.1), new THREE.MeshStandardMaterial({ color: 0xd9c98a, roughness: 0.15, metalness: 0.9 }), -1.0, 2.7, s * 2.1);
      sail.rotation.x = s * 0.45; v.root.add(sail);
      v.root.add(lit(box(3.4, 0.12, 0.12), m.light, -1.0, 3.2, s * 3.0));
    }
  },
  /* 리엔 · 진혼 거상: 머리 위 조율 첨탑 다섯 + 떠 있는 울림 고리 */
  rie_requiem: (v) => {
    const m = mats(), t = v.turret ?? v.root;
    for (let k = 0; k < 5; k++) {
      const z = (k - 2) * 0.55, h = 1.8 + (2 - Math.abs(k - 2)) * 0.8;
      t.add(solid(box(0.2, h, 0.2), m.steel, -0.8, 2.3 + h / 2, z));
      t.add(lit(new THREE.SphereGeometry(0.18, 8, 6), m.light, -0.8, 2.3 + h, z));
    }
    const ring = lit(new THREE.TorusGeometry(1.9, 0.13, 6, 36), m.light, -0.8, 5.4, 0);
    ring.rotation.x = Math.PI / 2; t.add(ring);
  },
  /* 리엔 · 공명 전차: 포탑 위 소리굽쇠 안테나 */
  rie_resonator: (v) => {
    const m = mats(), t = v.turret ?? v.root;
    const fork = new THREE.Group(); fork.position.set(-0.9, 1.0, 0); t.add(fork);
    fork.add(solid(box(0.15, 1.0, 0.15), m.steel, 0, 0.5, 0));
    for (const s of [-1, 1]) {
      fork.add(solid(box(0.2, 2.4, 0.2), m.steel, 0, 2.2, s * 0.45));
      fork.add(lit(box(0.08, 1.9, 0.08), m.light, 0.14, 2.3, s * 0.45));
    }
    fork.add(solid(box(0.2, 0.2, 1.1), m.steel, 0, 1.0, 0));
  },
};

/**
 * 보병 장비 (3.15): 보병은 모든 사령관이 같은 사람 모델을 쓰므로, 사령관마다 등·머리에 장비 하나를 달아 구분한다.
 * 좌표는 사람 모델 기준(앞 +x, 키 약 2.0).
 */
export const SOLDIER_SIGS: Record<string, (g: THREE.Group) => void> = {
  ironclad: (g) => { const m = mats(); g.add(solid(box(0.7, 0.22, 0.75), m.dark, 0, 1.72, 0.0)); g.add(solid(cyl(0.02, 0.8, 4), m.steel, -0.5, 2.2, 0.2)); },
  valkyrie07: (g) => {
    const m = mats();
    for (const s of [-1, 1]) { const f = solid(box(0.5, 0.08, 0.32), m.body, -0.62, 1.7, s * 0.3); f.rotation.set(s * 0.5, 0, 0.6); g.add(f); }
    g.add(lit(new THREE.CylinderGeometry(0.1, 0.05, 0.25, 8), glow(4), -0.6, 1.0, 0));
  },
  logan: (g) => { const m = mats(); g.add(solid(box(0.08, 1.0, 0.7), m.body, 0.25, 1.15, -0.62)); g.add(lit(box(0.1, 0.06, 0.5), m.light, 0.3, 1.45, -0.62)); },
  morgan: (g) => { const m = mats(); g.add(solid(box(0.36, 0.1, 0.36), new THREE.MeshStandardMaterial({ color: 0xe0b23c, roughness: 0.5 }), 0.02, 2.02, 0)); g.add(solid(box(0.3, 0.3, 0.55), m.steel, -0.7, 1.1, 0)); },
  seraph: (g) => {
    const m = mats();
    for (const s of [-1, 1]) { const w = solid(box(0.12, 0.06, 0.9), m.body, -0.55, 1.75, s * 0.55); w.rotation.set(s * -0.6, 0, 0); g.add(w); g.add(lit(box(0.04, 0.04, 0.8), m.light, -0.5, 1.8, s * 0.55).rotateX(s * -0.6)); }
  },
  veil: (g) => { const r = lit(new THREE.TorusGeometry(0.3, 0.05, 6, 20), glow(), 0.02, 2.25, 0); r.rotation.x = Math.PI / 2; g.add(r); },
  grit: (g) => {
    const m = mats();
    g.add(solid(box(0.3, 0.24, 0.36), m.rust, 0.18, 2.05, 0).rotateZ(0.6));
    g.add(solid(cyl(0.07, 0.9), m.rust, -0.7, 1.6, 0.15));
    g.add(lit(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xffb347, emissiveIntensity: 3 }), -0.7, 2.08, 0.15));
  },
  helia: (g) => {
    const d = solid(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24), new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.1, metalness: 0.95 }), -0.32, 1.95, 0);
    d.rotation.z = Math.PI / 2; g.add(d);
    const r = lit(new THREE.TorusGeometry(0.44, 0.04, 6, 24), glow(), -0.33, 1.95, 0); r.rotation.y = Math.PI / 2; g.add(r);
  },
  rien: (g) => {
    const m = mats();
    g.add(solid(box(0.06, 1.0, 0.6), m.dark, -0.5, 1.15, 0).rotateZ(-0.15));
    g.add(lit(new THREE.SphereGeometry(0.1, 8, 6), glow(), -0.1, 2.3, 0.35));
  },
};
