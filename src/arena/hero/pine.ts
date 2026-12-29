/**
 * 언 침엽수. 궁극기와 나무 쓰러뜨리기(rovefx.ts)와 귀환(home.ts)이 같은 모양을 쓴다.
 */
import * as THREE from 'three';

const PI = Math.PI, TAU = PI * 2, S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k, rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
type V3 = [number, number, number];
/** 언 나무 (키 1, 밑동이 원점, +y 가 위): 휜 줄기, 층층이 늘어진 톱니 잎가지, 등마루에 앉은 눈. fat 은 줄기의 굵기 */
export function pine(seed: number, layers: number, fat: number, spread: number, low: number): THREE.BufferGeometry {
  const P: number[] = [], C: number[] = [], I: number[] = [], at = (p: V3, c: V3) => { P.push(...p); C.push(...c); return P.length / 3 - 1; }, bend = (y: number): [number, number] => [0.012 * Math.sin(y * 5 + seed) * y, 0.012 * Math.cos(y * 4 + seed * 2) * y - 0.004];
  // 꼭대기: 줄기는 새순처럼 뾰족하게 끝나고, 가지는 위로 갈수록 촘촘하고 짧아지며 하늘로 선다
  const N = 12, K = 18; for (let j = 0; j <= K; j++) { const y = j / K, r = fat * (1 - y) ** 0.8 + 0.0002 + (j < 2 ? fat * 0.5 * (1 - j / 2) : 0), [bx, bz] = bend(y); for (let i = 0; i < N; i++) { const w = i / N * TAU, ridge = 1 + 0.16 * Math.sin(w * 5 + j * 0.7 + seed) + 0.08 * (rnd(i * 7 + j * 3) - 0.5), snow = S(0.2, 0.9, Math.cos(w - 0.9)) * 0.3 * rnd(i + j * 5), b = 0.75 + 0.5 * rnd(i * 3 + j), q: V3 = [mix(0.15 * b, 0.8, snow), mix(0.11 * b, 0.88, snow), mix(0.085 * b, 0.93, snow)]; at([bx + Math.cos(w) * r * ridge, y, bz + Math.sin(w) * r * ridge], q); } } for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; I.push(a, a + N, b, b, a + N, b + N); }
  // 밑동의 잘린 면: 나이테
  const R = 5, base = P.length / 3; for (let k = 0; k <= R; k++) for (let i = 0; i < 24; i++) { const w = i / 24 * TAU, r = fat * 1.42 * k / R, c = k === R ? 0.32 : k % 2 ? 0.95 : 0.62, [bx, bz] = bend(0); at([bx + Math.cos(w) * r, -0.001 - 0.002 * (k === R ? 0 : 1), bz + Math.sin(w) * r], [0.78 * c, 0.52 * c, 0.28 * c]); } for (let k = 0; k < R; k++) for (let i = 0; i < 24; i++) { const a = base + k * 24 + i, b = base + k * 24 + (i + 1) % 24; I.push(a, b, a + 24, b, b + 24, a + 24); }
  for (let l = 0; l < layers; l++) { const v = l / (layers - 1), top = S(0.55, 1, v), y = mix(low, 0.968, v ** 0.78), n = Math.round(mix(9, 4, v)), len = spread * (1 - v) ** 0.78 + 0.021;
    for (let q = 0; q < n; q++) { const id = seed * 31 + l * 17 + q, a = (q + 0.55 * rnd(id) + l * 0.37) / n * TAU, L = len * (0.72 + 0.5 * rnd(id + 3)), ca = Math.cos(a), sa = Math.sin(a), M = 8, fall = (0.42 + 0.3 * rnd(id + 5)) * (1 - 0.7 * top), [bx, bz] = bend(y), y0 = y + (rnd(id + 8) - 0.5) * 0.03, first = P.length / 3;
      for (let i = 0; i <= M; i++) { const u = i / M, o = u * L, h = y0 + L * ((0.14 + 0.62 * top * top) * u - fall * u * u + 0.1 * u ** 4), w = L * 0.3 * Math.sin(PI * (0.1 + 0.9 * u) ** 0.8) * (i % 2 ? 1.25 : 0.72) + 0.001, dark = mix(0.35, 1, u), frost = S(0.55, 1, u) * 0.5, g: V3 = [mix(0.018, 0.4, frost) * dark, mix(0.085, 0.62, frost) * dark, mix(0.07, 0.72, frost) * dark], z = S(0.3, 0.75, rnd(id + 11)) * S(0.05, 0.4, u) * 0.85, sn: V3 = [mix(g[0] * 1.5, 0.62, z), mix(g[1] * 1.5, 0.76, z), mix(g[2] * 1.5, 0.84, z)];
        at([bx + ca * o - sa * w, h - w * 0.55, bz + sa * o + ca * w], g); at([bx + ca * o, h + L * 0.045, bz + sa * o], sn); at([bx + ca * o + sa * w, h - w * 0.55, bz + sa * o - ca * w], g); }
      for (let i = 0; i < M; i++) for (const s of [0, 1]) { const p = first + i * 3 + s; I.push(p, p + 1, p + 3, p + 1, p + 4, p + 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** 언 바늘잎의 살: 어두운 전장에서도 윤곽이 서도록 스치는 빛이 푸르게 돈다 */
export function needles(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.15,.18)+vec3(.02,.07,.11)*rim; }'); }; m.customProgramCacheKey = () => 'rove-pine'; return m;
}
