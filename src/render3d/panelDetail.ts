/**
 * 4.35 장갑 무늬: 단색 도형처럼 보이던 기체 표면에 판 이음선·때·긁힘을 입힌다.
 * 그림 한 장을 모든 기체가 나눠 쓰고(그리기 횟수 그대로), 그 그림을 요철로도 써서 이음선이 패여 보이게 한다.
 * 좌표는 면이 향한 방향으로 투영(위·앞·옆)해서, 원래 UV 가 없는 도형 부품에도 고르게 깔린다.
 */
import * as THREE from 'three';

let tex: THREE.CanvasTexture | null | undefined;

/** 무작위지만 늘 같은 결과 */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function panelTexture(): THREE.CanvasTexture | null {
  if (tex !== undefined) return tex;
  if (typeof document === 'undefined') return (tex = null);
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d');
  if (!g) return (tex = null);
  const r = rng(7);
  g.fillStyle = 'rgb(222,222,222)'; g.fillRect(0, 0, N, N);
  // 판마다 밝기가 조금씩 다르다 (같은 색 덩어리처럼 안 보이게)
  const cells: Array<[number, number, number, number]> = [];
  const split = (x: number, y: number, w: number, h: number, d: number) => {
    if (d > 3 || (d > 1 && r() < 0.3)) { cells.push([x, y, w, h]); return; }
    if (w >= h) { const k = Math.round(w * (0.35 + r() * 0.3)); split(x, y, k, h, d + 1); split(x + k, y, w - k, h, d + 1); }
    else { const k = Math.round(h * (0.35 + r() * 0.3)); split(x, y, w, k, d + 1); split(x, y + k, w, h - k, d + 1); }
  };
  split(0, 0, N, N, 0);
  for (const [x, y, w, h] of cells) {
    const v = 192 + Math.floor(r() * 44);
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, w, h);
    // 판 가장자리 그늘
    const grd = g.createLinearGradient(x, y, x, y + h);
    grd.addColorStop(0, 'rgba(255,255,255,0.10)'); grd.addColorStop(0.85, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,0.12)');
    g.fillStyle = grd; g.fillRect(x, y, w, h);
  }
  // 긁힘
  g.lineWidth = 1;
  for (let i = 0; i < 140; i++) {
    const x = r() * N, y = r() * N, a = r() * Math.PI, l = 4 + r() * 18;
    g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  // 이음선 (어두운 홈 + 아래쪽 밝은 턱)
  for (const [x, y, w, h] of cells) {
    g.strokeStyle = 'rgba(40,40,40,0.85)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    // 큰 판에는 볼트 줄
    if (w > 90 && h > 60 && r() < 0.6) {
      g.fillStyle = 'rgba(50,50,50,0.7)';
      for (let bx = x + 10; bx < x + w - 8; bx += 16) { g.fillRect(bx, y + 6, 3, 3); g.fillRect(bx, y + h - 9, 3, 3); }
    }
  }
  // 흘러내린 때
  for (let i = 0; i < 30; i++) {
    const x = r() * N, y = r() * N, w = 6 + r() * 20, h = 30 + r() * 80;
    const grd = g.createLinearGradient(x, y, x, y + h);
    grd.addColorStop(0, 'rgba(30,25,20,0.16)'); grd.addColorStop(1, 'rgba(30,25,20,0)');
    g.fillStyle = grd; g.fillRect(x, y, w, h);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (tex = t);
}

/** 무늬를 입힐 재질인가: 칠한 금속(빛·투명·결정·갑각·전용 질감 제외) */
export function wantsPanels(m: THREE.Material): m is THREE.MeshStandardMaterial {
  const s = m as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial || (s.map && !s.map.userData.grime) || s.transparent || s.flatShading) return false;
  if (s.userData.kit || s.userData.chitin || s.userData.noPanels) return false;
  if (s.emissiveIntensity > 1 && s.emissive.getHex() !== 0) return false;
  return s.roughness < 0.9;
}

const done = new WeakSet<THREE.Material>();
/** 재질에 무늬를 끼운다 (한 재질에 한 번) */
export function applyPanels(m: THREE.MeshStandardMaterial): void {
  const t = panelTexture();
  if (!t || done.has(m)) return;
  done.add(m);
  m.map = t; m.bumpMap = t; m.bumpScale = 1.2;
  m.needsUpdate = true;
}

/** 면이 향한 축으로 UV 를 다시 깐다(삼각형마다 한 축 → 곡면에서 번지지 않게). cell = 그림 한 장이 덮는 길이(모델 좌표) */
export function projectUV(geo: THREE.BufferGeometry, cell: number): void {
  const p = geo.attributes.position as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2), k = 1 / Math.max(1e-3, cell);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let f = 0; f + 2 < p.count; f += 3) {
    a.fromBufferAttribute(p, f); b.fromBufferAttribute(p, f + 1); c.fromBufferAttribute(p, f + 2);
    n.subVectors(c, b).cross(a.clone().sub(b));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    const axis = ay >= ax && ay >= az ? 1 : ax >= az ? 0 : 2;
    for (let j = 0; j < 3; j++) {
      const i = f + j, x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const u = axis === 1 ? x : axis === 0 ? z : x, v = axis === 1 ? z : y;
      uv[i * 2] = u * k; uv[i * 2 + 1] = v * k;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
