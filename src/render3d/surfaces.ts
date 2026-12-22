/**
 * 5.73 병력 표면: 단색이던 병력에 재료마다 다른 결을 입힌다.
 *  plate  금속: 판 이음선, 결 방향 긁힘, 모서리 닳음
 *  steel  매끈한 금속(칼날·황금): 이음선 없이 결 방향 광택만
 *  cloth  천: 굵은 주름
 *  hide   외계 살갗: 물결치는 얼룩 띠 (구멍·돌기 없이)
 *  gem    결정: 비스듬한 층과 밝은 금
 * 재료마다 그림 한 장을 모든 병력이 나눠 쓰므로 그리기 횟수는 그대로다.
 * 병력은 화면에서 작다 → 잔무늬보다 큰 결로 그린다.
 */
import * as THREE from 'three';
import { panelTexture, projectUV, wantsPanels, applyPanels } from './panelDetail';

/** slab: 콘크리트 바닥판 (5.80 기지) */
export type Surface = 'plate' | 'steel' | 'cloth' | 'hide' | 'gem' | 'slab';
const N = 256;
/** 그림 한 장이 덮는 길이 = 병력 크기 × 이 값 */
const SPAN: Record<Surface, number> = { plate: 0.6, steel: 0.5, cloth: 0.36, hide: 0.55, gem: 0.5, slab: 0.34 };
const BUMP: Record<Surface, number> = { plate: 2, steel: 0.6, cloth: 2.4, hide: 2.2, gem: 0.8, slab: 2.2 };
/** 그림의 평균 밝기만큼 되돌려, 무늬를 입혀도 병력이 어두워지지 않게 한다 */
const GAIN: Record<Surface, number> = { plate: 1.24, steel: 1.2, cloth: 1.36, hide: 1.8, gem: 1.2, slab: 1.35 };

/** 이 재질에 맞는 결. 스스로 빛나거나 비치거나 이미 그림이 있으면 없음 */
export function surfaceOf(m: THREE.Material): Surface | null {
  const s = m as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial || s.map || s.transparent || s.userData.noPanels) return null;
  if (s.userData.surface) return s.userData.surface as Surface;
  const glow = s.emissive.getHex() !== 0 ? s.emissiveIntensity * Math.max(s.emissive.r, s.emissive.g, s.emissive.b) : 0;
  if (glow > 0.7) return null;
  if (s.userData.chitin) return 'hide';
  if (s.side === THREE.DoubleSide) return 'cloth'; // 돛·깃발·망토처럼 얇은 것
  if (s.metalness >= 0.3) return s.roughness < 0.34 ? 'steel' : 'plate';
  if (s.roughness <= 0.3 && glow > 0) return 'gem';
  return s.roughness >= 0.65 ? 'cloth' : 'steel'; // 칠한 장갑·도자기는 매끈하게
}

/** 이어 붙여도 끊기지 않는 물결 소음 (0~1) */
function wave(x: number, y: number, seed: number): number {
  const T = Math.PI * 2; let v = 0;
  for (let i = 1; i <= 4; i++) {
    const a = Math.sin(seed * 12.9 + i * 78.2) * 43758.5, f = a - Math.floor(a);
    const p = 1 + ((i * 2 + seed) % 3), q = 1 + ((i + seed * 2) % 3);
    v += Math.sin((x * p + (i % 2 ? 1 : -1) * y * q) * T + f * 9 + Math.sin(y * T * (i % 3 + 1) + f * 5) * 0.9) / i;
  }
  return 0.5 + v / 4.2;
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i: number) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };

/** 크기가 제각각인 장갑판 (벽돌처럼 줄 맞지 않게) */
const CELLS: Array<[number, number, number, number]> = [];
(function split(x: number, y: number, w: number, h: number, d: number, s: number) {
  if (d > 3 || (d > 1 && hash(s + 40) < 0.35)) { CELLS.push([x, y, w, h]); return; }
  const k = 0.34 + hash(s) * 0.32;
  if (w > h * (0.8 + hash(s + 9) * 0.5)) { const q = Math.round(w * k); split(x, y, q, h, d + 1, s * 2 + 1); split(x + q, y, w - q, h, d + 1, s * 2 + 2); }
  else { const q = Math.round(h * k); split(x, y, w, q, d + 1, s * 2 + 1); split(x, y + q, w, h - q, d + 1, s * 2 + 2); }
})(0, 0, N, N, 0, 1);

const PAINT: Record<Surface, (u: number, v: number, x: number, y: number) => number> = {
  plate: (u, v, x) => {
    const X = u * N, Y = v * N, i = CELLS.findIndex((c) => X >= c[0] && X < c[0] + c[2] && Y >= c[1] && Y < c[1] + c[3]), c = CELLS[i];
    const e = Math.min(X - c[0], c[0] + c[2] - X, Y - c[1], c[1] + c[3] - Y);
    if (e < 2.4) return 0.34;                                  // 이음선
    return 0.66 + hash(i + 5) * 0.27 + (hash(x + i * 31) - 0.5) * 0.05 + (e < 6 ? 0.09 : 0); // 판마다 다른 밝기, 결, 닳은 모서리
  },
  steel: (u, v, x) => 0.8 + (hash(x * 1.7) - 0.5) * 0.14 + (wave(u, v, 3) - 0.5) * 0.42,
  cloth: (u, v) => {
    const fold = wave(u, v * 0.0 + Math.sin(v * Math.PI * 2) * 0.06, 2);
    return 0.44 + smooth(0.2, 0.8, fold) * 0.52;
  },
  hide: (u, v) => {
    // 큰 얼룩이 부드럽게 번지고, 그 사이로 가는 결이 흐른다
    const a = wave(u, v, 1), b = wave(v, u, 5), c = wave(u, v, 9);
    const patch = smooth(0.4, 0.6, a);
    return 0.24 + 0.52 * patch + 0.2 * smooth(0.42, 0.58, b) + 0.04 * Math.sin((c * 2 + v * 3) * Math.PI * 2);
  },
  slab: (u, v, x, y) => {
    // 큰 판 네 장 × 네 장, 판마다 밝기가 다르고 이음매에 때가 낀다. 군데군데 기름 얼룩과 바퀴 자국
    const q = 64, i = Math.floor(x / q) + Math.floor(y / q) * 4, e = Math.min(x % q, q - 1 - (x % q), y % q, q - 1 - (y % q));
    const stain = smooth(0.62, 0.8, wave(u, v, 4)) * 0.2, tyre = smooth(0.05, 0.02, Math.abs(((v * 4 + Math.sin(u * Math.PI * 2) * 0.12) % 1) - 0.5) - 0.02) * 0.07;
    return (e < 1.5 ? 0.36 : 0.68 + hash(i + 3) * 0.2 - (e < 6 ? 0.07 : 0)) - stain - tyre + (hash(x * 7.3 + y * 131) - 0.5) * 0.09;
  },
  gem: (u, v) => {
    const d = (u + v * 2) % 1, k = Math.floor(d * 7), f = d * 7 - k;
    const vein = Math.abs(wave(u, v, 7) - 0.5);
    return 0.62 + hash(k + 21) * 0.26 + 0.1 * f + 0.2 * smooth(0.03, 0.0, vein);
  },
};

const cache = new Map<Surface, THREE.DataTexture>();
export function surfaceTexture(k: Surface): THREE.DataTexture {
  let t = cache.get(k);
  if (t) return t;
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = Math.round(255 * Math.min(1, Math.max(0, PAINT[k](x / N, y / N, x, y)))), o = (y * N + x) * 4;
    d[o] = d[o + 1] = d[o + 2] = c; d[o + 3] = 255;
  }
  t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  cache.set(k, t);
  return t;
}

/**
 * 5.80 고정 건물(기지)에 결을 입힌다: 부품을 모두 root 기준 좌표로 펼친 뒤 병력과 같은 결을 깐다.
 * 부품 수와 재질 수는 그대로라 합쳐 그린 뒤의 그리기 횟수도 그대로다.
 */
export function dressKit(root: THREE.Object3D, size: number): void {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), by = new Map<THREE.Material, THREE.BufferGeometry[]>(), list: THREE.Mesh[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !Array.isArray((o as THREE.Mesh).material)) list.push(o as THREE.Mesh); });
  for (const m of list) {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(inv.clone().multiply(m.matrixWorld)); m.geometry.dispose(); m.geometry = g;
    m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1);
    const mat = m.material as THREE.Material, l = by.get(mat); if (l) l.push(g); else by.set(mat, [g]);
  }
  for (const m of list) root.add(m);
  for (const [mat, geos] of by) dressSurface(mat, geos, size);
}

/** 재질에 맞는 결을 끼우고 도형들에 무늬 좌표를 깐다. size = 병력의 가장 긴 길이 */
export function dressSurface(m: THREE.Material, geos: THREE.BufferGeometry[], size: number): void {
  if (wantsPanels(m) && panelTexture()) { applyPanels(m); for (const g of geos) projectUV(g, size / 4); return; } // 4.35 부터 쓰던 기체 장갑
  // 색을 바꾸느라 복사한 재질도 표시가 따라오므로 두 번 입히지 않는다
  let k = (m.userData.dressed as Surface | undefined) ?? null;
  if (!k) {
    k = surfaceOf(m);
    if (!k) return;
    const s = m as THREE.MeshStandardMaterial;
    s.map = s.bumpMap = surfaceTexture(k); s.bumpScale = BUMP[k];
    s.color.multiplyScalar(GAIN[k]); s.needsUpdate = true;
    m.userData.dressed = k;
  }
  for (const g of geos) projectUV(g, size * SPAN[k]);
}
