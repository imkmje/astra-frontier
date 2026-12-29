/**
 * 파수대 공용 재료와 부품 (5.193). 흰 회색으로 깎은 돌 · 짙은 이음매 · 금빛 문양 · 틈에 낀 이끼.
 * 이야기에서 적으로 나오는 검은 파수대(foe_obsidian)와 같은 돌이지만 빛이 다르다: 이쪽은 볕을 받은 흰 돌에 금빛.
 * 병력(models/dor.ts …) · 방어 시설(stoneWorks.ts) · 기지(field/bases.ts)가 함께 쓴다.
 */
import * as THREE from 'three';
import { glowMat } from './frontierModels';
import { hull, kitMat, lit, mesh, prism, type P2 } from './shapeKit';

const std = (hex: number, r: number, m: number, em = 0, ei = 0) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: m, emissive: em, emissiveIntensity: ei, flatShading: true }));
export function stoneMats() {
  return {
    stone: std(0xc4c0b2, 0.86, 0.02), stone2: std(0x9b9789, 0.9, 0.02), stone3: std(0x6d6a60, 0.92, 0.02), gap: std(0x3d3a33, 0.95, 0),
    gold: std(0xd2a24a, 0.4, 0.75, 0x3a2408, 0.5), moss: std(0x5c6a40, 0.98, 0), wood: std(0x7a5a3a, 0.88, 0),
    glow: kitMat(glowMat(0xffc864, 1.8)), core: kitMat(glowMat(0xfff0c4, 2.6)),
  };
}
export type StoneMats = ReturnType<typeof stoneMats>;
type G3 = THREE.Object3D;

/** 모서리를 딴 네모 고리 (앞뒤 반폭 hx · 좌우 반폭 hz) */
export const sq = (hx: number, hz: number, c = Math.min(hx, hz) * 0.3): P2[] => [[hx, hz - c], [hx - c, hz], [c - hx, hz], [-hx, hz - c], [-hx, c - hz], [c - hx, -hz], [hx - c, -hz], [hx, c - hz]];
/** 위아래로 조금 좁아지는 깎은 돌 토막. 밑이 y0 */
export function block(p: G3, m: THREE.Material, x: number, y0: number, z: number, hx: number, hz: number, h: number, top = 0.92, c?: number): THREE.Mesh {
  const o = mesh(hull([[sq(hx, hz, c), 0], [sq(hx, hz, c), h * 0.8], [sq(hx, hz, c), h, top]]), m, x, y0, z); p.add(o); return o;
}
/** 문 문양: 두 기둥과 들보, 가운데 문틈 (금빛). +x 를 보는 면에 붙인다. s 는 반높이 */
export function gateMark(p: G3, m: StoneMats, x: number, y: number, z: number, s: number, bright = 1): void {
  const at = (w: number, h: number, dy: number, dz: number, mat: THREE.Material) => p.add(lit(new THREE.BoxGeometry(s * 0.09, h * s, w * s), mat, x, y + dy * s, z + dz * s));
  at(0.17, 1.5, -0.2, -0.62, m.gold); at(0.17, 1.5, -0.2, 0.62, m.gold); at(1.75, 0.2, 0.68, 0, m.gold); at(1.3, 0.13, 0.96, 0, m.gold);
  at(0.13 * bright, 1.3, -0.24, 0, m.glow);
}
/** 돌 머리: 비석처럼 반듯하고 위가 둥근 토막. 얼굴에는 세로 문틈 하나와 눈썹돌. 밑이 y, 반폭 r */
export function stele(up: G3, m: StoneMats, x: number, y: number, r: number, h: number, crown: 'arch' | 'flat' = 'arch'): void {
  up.add(mesh(hull([[sq(r * 0.72, r * 0.8), 0], [sq(r * 0.86, r), h * 0.2], [sq(r * 0.86, r), h * 0.72], ...(crown === 'arch' ? [[sq(r * 0.72, r * 0.62), h] as [P2[], number]] : [[sq(r * 0.86, r * 0.98), h * 0.9] as [P2[], number], [sq(r * 0.6, r * 0.8), h] as [P2[], number]])]), m.stone, x, y, 0));
  // 얼굴: 움푹한 짙은 면, 두 눈과 문틈
  up.add(mesh(new THREE.BoxGeometry(r * 0.12, h * 0.52, r * 1.24), m.gap, x + r * 0.84, y + h * 0.42, 0));
  up.add(mesh(prism([[0, 0], [r * 0.34, h * 0.03], [r * 0.3, h * 0.15], [0, h * 0.18]], r * 1.6, 0.008), m.stone2, x + r * 0.72, y + h * 0.62, 0));
  for (const s of [-1, 1]) up.add(lit(new THREE.BoxGeometry(r * 0.1, h * 0.1, r * 0.3), m.core, x + r * 0.92, y + h * 0.52, s * r * 0.36));
  up.add(lit(new THREE.BoxGeometry(r * 0.08, h * 0.3, r * 0.1), m.glow, x + r * 0.92, y + h * 0.3, 0));
}
/** 이끼 한 줌 */
export function moss(p: G3, m: StoneMats, x: number, y: number, z: number, r: number): void {
  p.add(mesh(new THREE.IcosahedronGeometry(r, 0).scale(1.2, 0.36, 1), m.moss, x, y, z));
}
