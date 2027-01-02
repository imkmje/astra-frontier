/**
 * 물결족 공용 재료와 부품 (7.0). 맑은 진주빛 물 · 금 간 흰 도자기와 남빛 테두리 · 갈색 질그릇 · 밧줄.
 * 물은 끈적이지 않고 맑게: 밝은 겉물 안에 더 밝은 속빛이 하나 있고, 표면에 노을빛 반짝임이 조금 있다.
 * 병력(models/pluvia.ts) · 방어 시설(waterWorks.ts) · 기지(field/bases.ts)가 함께 쓴다.
 */
import * as THREE from 'three';
import { glowMat } from './frontierModels';
import { kitMat, lit, mesh, tube, V } from './shapeKit';

const std = (c: number, r: number, k = 0, side = false) => kitMat(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k, ...(side ? { side: THREE.DoubleSide } : {}) }));
export function waterMats() {
  return {
    glaze: std(0xece6d8, 0.22, 0.02, true), glaze2: std(0xcfc7b6, 0.35, 0.02, true), cobalt: std(0x2f5fa8, 0.25, 0.1), clay: std(0x80583c, 0.62, 0.02, true), clay2: std(0x5b3d2a, 0.75, 0, true),
    rope: std(0xb8986a, 0.95), crack: std(0x8f7a4e, 0.4, 0.6), gold: kitMat(glowMat(0xffcf8a, 1.7)), core: kitMat(glowMat(0xd4fff2, 1.25)), foam: std(0xf2fbf8, 0.5),
    water: kitMat(new THREE.MeshStandardMaterial({ color: 0x8fcfc6, roughness: 0.06, metalness: 0.15, emissive: 0x2c6a6c, emissiveIntensity: 0.45, transparent: true, opacity: 0.8 })),
    sheet: kitMat(new THREE.MeshStandardMaterial({ color: 0xb4e2da, roughness: 0.05, metalness: 0.15, emissive: 0x3a7c7c, emissiveIntensity: 0.4, transparent: true, opacity: 0.6, side: THREE.DoubleSide })),
  };
}
export type WaterMats = ReturnType<typeof waterMats>;
type G3 = THREE.Object3D;
type Pt = [number, number];
/** 물레로 빚은 그릇: (반지름, 높이) 를 아래에서 위로 */
export const lathe = (pts: Pt[], n = 16): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), n);
export const hoop = (r: number, t: number, n = 20, k = 6) => new THREE.TorusGeometry(r, t, k, n).rotateX(Math.PI / 2);
/** 물방울: 위가 뾰족한 둥근 몸 */
export const drop = (r: number, h: number, n = 14): THREE.BufferGeometry => lathe([[0, 0], [r * 0.62, h * 0.06], [r * 0.95, h * 0.22], [r, h * 0.38], [r * 0.84, h * 0.58], [r * 0.5, h * 0.78], [r * 0.18, h * 0.93], [0, h]], n);

/** 도자기 잔: 밑 y0, 입 반지름 r, 높이 h. 안쪽 벽까지 있고 남빛 테 두 줄과 금 간 자리(금빛 땜)가 있다 */
export function cup(p: G3, m: WaterMats, x: number, y: number, z: number, r: number, h: number, mat: 'glaze' | 'clay' = 'glaze', full = true): THREE.Group {
  const g = new THREE.Group(), c = mat === 'glaze' ? m.glaze : m.clay, b = mat === 'glaze' ? m.cobalt : m.clay2; g.position.set(x, y, z); p.add(g);
  g.add(mesh(lathe([[r * 0.42, 0], [r * 0.5, h * 0.06], [r * 0.46, h * 0.12], [r * 0.78, h * 0.36], [r * 0.95, h * 0.68], [r, h], [r * 0.9, h], [r * 0.84, h * 0.68], [r * 0.4, h * 0.2]]), c));
  g.add(mesh(hoop(r * 0.965, r * 0.045), b, 0, h * 0.97, 0), mesh(hoop(r * 0.9, r * 0.03), b, 0, h * 0.56, 0));
  for (let i = 0; i < 3; i++) { const a = 0.5 + i * 2.1, q = (d: number, yy: number, rr: number) => V(Math.cos(a + d) * r * rr, h * yy, Math.sin(a + d) * r * rr); tube(g, q(0, 0.94, 1.0), q(0.16, 0.66, 0.97), r * 0.018, r * 0.018, m.crack, 4); tube(g, q(0.16, 0.66, 0.97), q(-0.05, 0.42, 0.87), r * 0.018, r * 0.01, m.crack, 4); }
  if (full) g.add(mesh(new THREE.SphereGeometry(r * 0.9, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.28, 1), m.water, 0, h * 0.9, 0));
  return g;
}
/** 목이 있는 항아리: 밑 y, 배 반지름 r, 높이 h. 밧줄을 둘렀다 */
export function jar(p: G3, m: WaterMats, x: number, y: number, z: number, r: number, h: number, mat: 'glaze' | 'clay' = 'clay', full = true): THREE.Group {
  const g = new THREE.Group(), c = mat === 'glaze' ? m.glaze : m.clay, b = mat === 'glaze' ? m.cobalt : m.clay2; g.position.set(x, y, z); p.add(g);
  g.add(mesh(lathe([[r * 0.5, 0], [r * 0.56, h * 0.04], [r * 0.86, h * 0.24], [r, h * 0.48], [r * 0.9, h * 0.7], [r * 0.56, h * 0.85], [r * 0.52, h * 0.92], [r * 0.68, h], [r * 0.56, h], [r * 0.42, h * 0.9]]), c));
  g.add(mesh(hoop(r * 0.62, r * 0.06), b, 0, h * 0.985, 0), mesh(hoop(r * 1.0, r * 0.045), b, 0, h * 0.48, 0), mesh(hoop(r * 0.78, r * 0.06), m.rope, 0, h * 0.77, 0));
  for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(r * 0.2, r * 0.05, 5, 10), c, 0, h * 0.78, s * r * 0.84)); if (full) g.add(mesh(new THREE.SphereGeometry(r * 0.52, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1), m.water, 0, h * 0.96, 0));
  return g;
}
/** 물로 된 팔다리: 굵기가 고른 물줄기와 마디의 둥근 물 */
export function stream(p: G3, m: WaterMats, a: THREE.Vector3, k: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number): void {
  const mid = (r1 + r2) / 2; tube(p, a, k, r1, mid, m.water, 9); tube(p, k, b, mid, r2, m.water, 9); for (const [v, r] of [[a, r1], [k, mid], [b, r2]] as const) p.add(mesh(new THREE.SphereGeometry(r * 1.03, 9, 7), m.water, v.x, v.y, v.z));
}
export const bead = (p: G3, m: WaterMats, v: THREE.Vector3, r: number, c: 'water' | 'core' | 'gold' | 'foam' = 'water') => p.add(c === 'core' || c === 'gold' ? lit(new THREE.SphereGeometry(r, 8, 6), m[c], v.x, v.y, v.z) : mesh(new THREE.SphereGeometry(r, 9, 7), m[c], v.x, v.y, v.z));
/** 깨진 도자기 조각 (앞뒤로 얇은 판). 가장자리에 남빛 줄 */
export function shard(m: WaterMats, w: number, h: number, t = 0.03): THREE.Group {
  const g = new THREE.Group(), sh = new THREE.Shape([[-0.5, 0.42], [0.1, 0.5], [0.5, 0.3], [0.38, -0.12], [0.12, -0.5], [-0.3, -0.24]].map(([a, b]) => new THREE.Vector2(a * w, b * h)));
  g.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelSize: t * 0.4, bevelThickness: t * 0.3, bevelSegments: 1 }).translate(0, 0, -t / 2).rotateY(Math.PI / 2), m.glaze)); tube(g, V(t * 0.7, h * 0.36, w * 0.42), V(t * 0.7, h * 0.25, -w * 0.4), t * 0.5, t * 0.5, m.cobalt, 4); return g;
}
/** 기지 담장처럼 여러 개를 늘어놓는 그릇. 멀리서만 보이므로 윤곽 · 테 하나 · 수면만 있다 (한 개에 삼각형 100개 안팎). n 은 둥근 정도 */
export function farVessel(p: G3, m: WaterMats, x: number, y: number, z: number, r: number, h: number, kind: 'cup' | 'jar', mat: 'glaze' | 'clay' = 'glaze', full = true, n = 7): THREE.Group {
  const g = new THREE.Group(), c = mat === 'glaze' ? m.glaze : m.clay, b = mat === 'glaze' ? m.cobalt : m.clay2, jarLike = kind === 'jar'; g.position.set(x, y, z); p.add(g);
  g.add(mesh(lathe(jarLike ? [[r * 0.5, 0], [r * 0.9, h * 0.26], [r, h * 0.5], [r * 0.54, h * 0.87], [r * 0.68, h]] : [[r * 0.46, 0], [r * 0.48, h * 0.12], [r * 0.9, h * 0.52], [r, h]], n), c));
  g.add(mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.05, h * 0.09, n, 1, true).rotateY(Math.PI / n), b, 0, h * (jarLike ? 0.48 : 0.95), 0));
  if (full) g.add(mesh(new THREE.CircleGeometry(r * (jarLike ? 0.6 : 0.93), n).rotateX(-Math.PI / 2), m.water, 0, h * 0.94, 0));
  return g;
}
