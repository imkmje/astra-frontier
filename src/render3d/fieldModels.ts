/**
 * 5.6 모르간 야전 축조: 공병이 짓는 비계(짓는 중)와 다 지은 야전 포대.
 * 모델 크기는 대략 지름 2~2.6 (다른 시설과 같은 단위), 앞이 +x.
 */
import * as THREE from 'three';
import { glowMat, lit, mesh } from './frontierModels';

type Build = (ph: number) => THREE.Group;
const keep = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const metal = (hex: number) => keep(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.55 }));
const cloth = (hex: number) => keep(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, metalness: 0, flatShading: true }));
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (r: number, h: number, n = 8) => new THREE.CylinderGeometry(r, r, h, n);

/** 모래주머니 둘레 (반원 고리) */
function sandbags(g: THREE.Group, r: number, rows: number, from: number, to: number): void {
  const bag = cloth(0x8a7a58), bag2 = cloth(0x76684a);
  for (let row = 0; row < rows; row++) {
    const n = Math.round(((to - from) * r) / 0.42);
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * (i + (row % 2) * 0.5)) / Math.max(1, n);
      if (a > to) continue;
      const o = mesh(new THREE.CapsuleGeometry(0.11, 0.26, 3, 6).rotateZ(Math.PI / 2), (i + row) % 3 ? bag : bag2, Math.cos(a) * r, 0.12 + row * 0.2, Math.sin(a) * r);
      o.rotation.y = -a + Math.PI / 2;
      o.scale.set(1, 0.8, 1.15);
      g.add(o);
    }
  }
}

/** 짓는 중인 비계: 바닥판 · 네 기둥 · 엇갈린 버팀대 · 자재 상자 · 경광등 */
const mrgFrame: Build = () => {
  const g = new THREE.Group();
  const steel = metal(0x6c7a72), yel = metal(0xd6b23a), dark = metal(0x2e3533);
  g.add(mesh(cyl(1.15, 0.12, 14), dark, 0, 0.06, 0));
  for (let i = 0; i < 6; i++) {               // 바닥판 위 노랑·검정 띠 (공사 중)
    const a = (i / 6) * Math.PI * 2;
    g.add(mesh(box(0.38, 0.02, 0.12), i % 2 ? yel : dark, Math.cos(a) * 1.0, 0.13, Math.sin(a) * 1.0).rotateY(-a));
  }
  const H = 1.35;
  const posts: Array<[number, number]> = [[0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
  for (const [x, z] of posts) g.add(mesh(box(0.08, H, 0.08), steel, x, H / 2 + 0.1, z));
  for (const y of [0.55, 1.35]) {               // 가로대
    g.add(mesh(box(1.48, 0.06, 0.06), steel, 0, y, 0.7)); g.add(mesh(box(1.48, 0.06, 0.06), steel, 0, y, -0.7));
    g.add(mesh(box(0.06, 0.06, 1.48), steel, 0.7, y, 0)); g.add(mesh(box(0.06, 0.06, 1.48), steel, -0.7, y, 0));
  }
  for (const s of [-1, 1]) {                    // 엇갈린 버팀대
    const d = mesh(box(0.05, 1.05, 0.05), yel, 0, 0.95, s * 0.7); d.rotation.x = 0; d.rotation.z = 0.95 * s; g.add(d);
    const e = mesh(box(0.05, 1.05, 0.05), yel, s * 0.7, 0.95, 0); e.rotation.x = 0.95 * s; g.add(e);
  }
  g.add(mesh(cyl(0.42, 0.5, 10), dark, 0, 0.38, 0));          // 반쯤 올린 포대 받침
  g.add(mesh(box(0.42, 0.3, 0.3), yel, 0.95, 0.25, -0.75));     // 자재 상자
  g.add(mesh(box(0.3, 0.22, 0.3), steel, 1.05, 0.2, -0.35));
  g.add(lit(new THREE.SphereGeometry(0.07, 8, 6), glowMat(0xffb43a, 3), 0.7, H + 0.16, 0.7));
  return g;
};

/** 다 지은 야전 포대: 모래주머니 둘레 · 회전 받침 · 쌍열 포신 · 방패판 */
const mrgBattery: Build = () => {
  const g = new THREE.Group();
  const olive = metal(0x5f7a5a), dark = metal(0x2c3430), steel = metal(0x8a948e);
  sandbags(g, 1.15, 2, Math.PI * 0.45, Math.PI * 1.55);       // 뒤쪽 반원 (앞은 사격 방향이라 열려 있다)
  g.add(mesh(cyl(0.95, 0.22, 16), dark, 0, 0.11, 0));
  g.add(mesh(cyl(0.6, 0.35, 14), olive, 0, 0.38, 0));
  g.add(mesh(box(1.0, 0.42, 0.9), olive, -0.05, 0.75, 0));
  g.add(mesh(box(0.12, 0.7, 1.2), olive, 0.48, 0.85, 0).rotateZ(-0.18));   // 방패판
  for (const z of [-0.2, 0.2]) {
    g.add(mesh(cyl(0.09, 1.5, 10).rotateZ(Math.PI / 2), dark, 1.15, 0.86, z));
    g.add(mesh(cyl(0.13, 0.22, 10).rotateZ(Math.PI / 2), steel, 1.85, 0.86, z));   // 포구 제퇴기
  }
  g.add(mesh(box(0.5, 0.26, 0.5), dark, -0.55, 0.95, 0));       // 탄약통
  g.add(lit(new THREE.BoxGeometry(0.1, 0.06, 0.3), glowMat(0x9cff9c, 2.6), 0.05, 1.0, 0.46));
  return g;
};

/** 모르간 「자주 포대」 교리: 야전 포대의 쌍열 포를 궤도 차대에 얹었다 */
const mrgMobileBattery: Build = () => {
  const g = new THREE.Group();
  const olive = metal(0x5f7a5a), dark = metal(0x2c3430), steel = metal(0x8a948e), tread = metal(0x24282a);
  for (const z of [-0.62, 0.62]) {                              // 궤도 두 줄 · 바퀴
    g.add(mesh(box(2.0, 0.42, 0.34), tread, 0, 0.24, z));
    for (const x of [-0.7, -0.23, 0.23, 0.7]) g.add(mesh(cyl(0.16, 0.38, 10).rotateX(Math.PI / 2), steel, x, 0.24, z));
  }
  g.add(mesh(box(1.8, 0.3, 1.0), dark, 0, 0.55, 0));             // 차대
  g.add(mesh(box(0.5, 0.22, 0.9), olive, -0.7, 0.78, 0));         // 엔진 칸
  g.add(mesh(cyl(0.55, 0.26, 14), olive, 0.1, 0.83, 0));          // 회전 받침
  g.add(mesh(box(0.9, 0.38, 0.8), olive, 0.05, 1.12, 0));
  g.add(mesh(box(0.1, 0.62, 1.05), olive, 0.5, 1.15, 0).rotateZ(-0.18));   // 방패판
  for (const z of [-0.18, 0.18]) {
    g.add(mesh(cyl(0.08, 1.35, 10).rotateZ(Math.PI / 2), dark, 1.15, 1.16, z));
    g.add(mesh(cyl(0.12, 0.2, 10).rotateZ(Math.PI / 2), steel, 1.8, 1.16, z));
  }
  g.add(mesh(box(0.42, 0.24, 0.42), dark, -0.45, 1.32, 0));       // 탄약통
  g.add(lit(new THREE.BoxGeometry(0.1, 0.06, 0.28), glowMat(0x9cff9c, 2.6), 0.05, 1.3, 0.42));
  return g;
};

/** 모르간 「야전 수리소」 교리: 바닥판 · 정비 기중기 · 공구 상자 · 초록 정비등 */
const mrgDepot: Build = () => {
  const g = new THREE.Group();
  const olive = metal(0x5f7a5a), dark = metal(0x2c3430), steel = metal(0x8a948e), yel = metal(0xd6b23a);
  sandbags(g, 1.2, 1, Math.PI * 0.2, Math.PI * 1.8);
  g.add(mesh(cyl(1.0, 0.2, 16), dark, 0, 0.1, 0));
  g.add(mesh(box(1.1, 0.5, 0.8), olive, -0.2, 0.45, 0));          // 정비 칸
  g.add(mesh(box(0.5, 0.3, 0.5), yel, 0.55, 0.35, -0.45));         // 공구 상자
  g.add(mesh(box(0.4, 0.25, 0.4), steel, 0.6, 0.32, 0.42));
  g.add(mesh(cyl(0.09, 1.5, 8), steel, -0.45, 1.2, 0));            // 기중기 기둥 · 팔 · 갈고리
  const arm = mesh(box(1.3, 0.08, 0.08), yel, 0.15, 1.92, 0); arm.rotation.z = -0.12; g.add(arm);
  g.add(mesh(cyl(0.02, 0.5, 4), dark, 0.75, 1.6, 0));
  g.add(mesh(box(0.14, 0.1, 0.14), dark, 0.75, 1.32, 0));
  // 초록 정비등 (십자)
  const glow = glowMat(0x7dffb0, 3);
  g.add(lit(box(0.42, 0.1, 0.12), glow, -0.2, 0.75, 0));
  g.add(lit(box(0.12, 0.1, 0.42), glow, -0.2, 0.75, 0));
  g.add(lit(new THREE.SphereGeometry(0.08, 8, 6), glowMat(0x7dffb0, 4), -0.45, 1.98, 0));
  return g;
};

export const FIELD_MODELS: Record<string, Build> = { mrg_frame: mrgFrame, mrg_battery: mrgBattery, mrg_mobileBattery: mrgMobileBattery, mrg_depot: mrgDepot };
