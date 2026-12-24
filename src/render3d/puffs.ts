/**
 * 5.78 연기·불꽃 조각 그림과 셰이더.
 * 그림 한 장(8칸)을 연기와 빛이 함께 쓴다: 0~3 뭉게구름 덩어리, 4~6 불꽃 혀, 7 부드러운 빛.
 * 칸마다 빨강·초록 = 표면이 향한 쪽, 파랑 = 잔무늬, 투명도 = 짙기. 향한 쪽을 알면 햇빛 받는 면과 그늘진 면이 갈린다.
 * 조각 하나가 또렷해진 만큼 겹치는 장수를 줄여, 모양은 좋아지고 칠하는 넓이는 늘지 않는다.
 */
import * as THREE from 'three';
import { fbm } from '../mockup/terrain';

export const CELL = { puff: 0, puffs: 4, tongue: 4, tongues: 3, soft: 7 } as const;
const C = 128, COLS = 4, ROWS = 2;
const clamp = (v: number): number => Math.min(1, Math.max(0, v));
/** 칸을 늘 같은 모양으로 만들기 위한 난수 */
const seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };

/** 뭉게구름: 크고 작은 공을 겹친 높이 */
function billow(k: number): Float32Array {
  const r = seeded(91 + k * 577), h = new Float32Array(C * C), balls: Array<[number, number, number]> = [[0.5, 0.5, 0.25]];
  for (let i = 0; i < 13; i++) { const a = r() * 6.283, d = 0.1 + r() * 0.17; balls.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.09 + r() * 0.1]); }
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const n = fbm(x * 0.07 + k * 31, y * 0.07 + k * 17, 4) - 0.5, u = x / C + n * 0.09, v = y / C + n * 0.09;
    let m = 0;
    for (const [bx, by, br] of balls) { const q = 1 - ((u - bx) ** 2 + (v - by) ** 2) / (br * br); if (q > 0) m = Math.max(m, Math.sqrt(q) * (0.55 + br * 1.8)); }
    h[y * C + x] = clamp(m * (0.86 + n * 0.5));
  }
  return h;
}

/** 불꽃 혀: 아래가 넓고 위로 갈수록 뾰족하게 갈라진다 (그림 위쪽 = 불꽃 끝) */
function tongue(k: number): Float32Array {
  const h = new Float32Array(C * C);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const v = 1 - y / C, n = fbm(x * 0.045 + k * 53, y * 0.03 + k * 29, 4) - 0.5;   // v: 0 밑동, 1 끝
    const u = (x / C - 0.5) + n * 0.42 * v, w = 0.3 * Math.pow(clamp(v * 5), 0.6) * Math.pow(clamp(1.04 - v), 0.75);
    h[y * C + x] = clamp((1 - Math.abs(u) / Math.max(w, 1e-3)) * 1.5) * clamp(v * 9) * clamp((0.97 - v) * 6) * clamp(0.75 + n * 1.2);
  }
  return h;
}

let atlas: THREE.DataTexture | null = null;
export function puffAtlas(): THREE.DataTexture {
  if (atlas) return atlas;
  const W = C * COLS, H = C * ROWS, d = new Uint8Array(W * H * 4);
  for (let k = 0; k < 8; k++) {
    const h = k < 4 ? billow(k) : k < 7 ? tongue(k - 4) : null, ox = (k % COLS) * C, oy = Math.floor(k / COLS) * C;
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const o = ((oy + y) * W + ox + x) * 4, dx = x / C - 0.5, dy = y / C - 0.5, rim = clamp((0.5 - Math.hypot(dx, dy)) * 12);
      let nx = 0, ny = 0, a: number, g = fbm(x * 0.13 + k * 11, y * 0.13, 3);
      if (h) {
        const at = (px: number, py: number): number => h[Math.min(C - 1, Math.max(0, py)) * C + Math.min(C - 1, Math.max(0, px))];
        nx = clamp((at(x - 2, y) - at(x + 2, y)) * 2.2 * 0.5 + 0.5) * 2 - 1; ny = clamp((at(x, y - 2) - at(x, y + 2)) * 2.2 * 0.5 + 0.5) * 2 - 1;
        a = h[y * C + x] * rim;
      } else { // 5.77 까지 쓰던 부드러운 빛 얼룩 그대로
        g = fbm(x * 0.06 + 40, y * 0.06, 5);
        a = clamp(Math.max(0, 1 - Math.hypot(dx, dy) * 2) ** 1.3 * (0.35 + g * 1.1) * 1.4 - 0.1);
      }
      d[o] = (nx * 0.5 + 0.5) * 255; d[o + 1] = (ny * 0.5 + 0.5) * 255; d[o + 2] = clamp(g) * 255; d[o + 3] = a * 255;
    }
  }
  atlas = new THREE.DataTexture(d, W, H);
  atlas.magFilter = atlas.minFilter = THREE.LinearFilter; atlas.needsUpdate = true;
  return atlas;
}

/** 5.94 눈덩이 그림: 뭉게구름 한 칸에 위쪽 볕과 아래쪽 푸른 그늘을 미리 칠한 것. 볕 방향이 정해져 있으니 돌려도 조금만 돌릴 것 */
export function snowTex(k = 0, lo = [0.2, 0.34, 0.58], hi = [0.92, 0.96, 1]): THREE.DataTexture {
  const A = puffAtlas().image, src = A.data as Uint8Array, d = new Uint8Array(C * C * 4);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const i = (y * A.width + x + k * C) * 4, o = (y * C + x) * 4;
    const nx = src[i] / 127.5 - 1, ny = src[i + 1] / 127.5 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const l = clamp(0.02 + ny * 0.75 - nx * 0.42 + nz * 0.5 + (src[i + 2] / 255 - 0.5) * 0.5 + (y / C - 0.5) * 0.5);
    for (let q = 0; q < 3; q++) d[o + q] = (lo[q] + (hi[q] - lo[q]) * l) * 255;
    const a = clamp((src[i + 3] / 255 - 0.05) * 2); d[o + 3] = a * a * (3 - 2 * a) * 255;
  }
  const t = new THREE.DataTexture(d, C, C);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export interface PuffUniforms { tex: { value: THREE.Texture }; viewH: { value: number }; fogColor: { value: THREE.Color }; fogDensity: { value: number }; sunDir: { value: THREE.Vector3 } }

/** pext = (칸, 닳은 정도 0~1, 뜨거움 0~1). 연기는 닳을수록 가장자리부터 뜯겨 사라지고, 뜨거우면 속에서 불빛이 비친다 */
export function puffMaterial(additive: boolean, viewH: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { tex: { value: puffAtlas() }, viewH, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) } },
    vertexShader: /* glsl */ `
      attribute vec4 pcolor; attribute float psize; attribute float prot; attribute vec3 pext;
      varying vec4 vC; varying vec2 vR; varying float vFog; varying vec3 vE; varying vec3 vL;
      uniform float viewH; uniform float fogDensity; uniform vec3 sunDir;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        gl_Position = projectionMatrix * mv;
        ${additive ? `// 5.91 큰 번쩍임은 납작한 판이라 아래쪽이 땅에 묻혀 반듯하게 잘렸다: 깊이만 카메라 쪽으로 당겨 땅 위에 놓는다
        float lift = min(max(psize - 2.0, 0.0) * 0.8, -mv.z * 0.6);
        vec4 nz = projectionMatrix * vec4(mv.xy, mv.z + lift, 1.0);
        gl_Position.z = nz.z / nz.w * gl_Position.w;` : ''}
        gl_PointSize = psize * viewH * projectionMatrix[1][1] / -mv.z * 0.5;
        vC = pcolor; vR = vec2(cos(prot), sin(prot)); vE = pext;
        vL = normalize((viewMatrix * vec4(sunDir, 0.0)).xyz);
        float d = -mv.z; vFog = 1.0 - exp(-fogDensity*fogDensity*d*d);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tex; uniform vec3 fogColor;
      varying vec4 vC; varying vec2 vR; varying float vFog; varying vec3 vE; varying vec3 vL;
      void main(){
        vec2 q = gl_PointCoord - 0.5, p = vec2(vR.x * q.x + vR.y * q.y, vR.x * q.y - vR.y * q.x);
        if (abs(p.x) > 0.49 || abs(p.y) > 0.49) discard;
        float cell = floor(vE.x + 0.5);
        vec4 t = texture2D(tex, (p + 0.5 + vec2(mod(cell, 4.0), floor(cell / 4.0))) / vec2(4.0, 2.0));
        ${additive ? /* glsl */ `
        if (vE.z < 0.01) { gl_FragColor = vec4(vC.rgb * t.a * vC.a * (1.0 - vFog), 1.0); return; }
        // 불: 짙은 속은 희고 노랗게, 가장자리로 갈수록 제 색으로 식는다. 닳을수록 가장자리부터 꺼진다
        float h = clamp((t.a - vE.y * 0.8) / (1.0 - vE.y * 0.8), 0.0, 1.0) * (0.75 + 0.5 * t.b);
        vec3 c = vC.rgb * (0.25 + h) * smoothstep(0.0, 0.22, h) + mix(vC.rgb, vec3(1.0, 0.92, 0.7), 0.6) * h * h * h * 1.5 * vE.z;
        gl_FragColor = vec4(c * vC.a * (1.0 - vFog), 1.0);` : /* glsl */ `
        float a = smoothstep(vE.y * 0.62, vE.y * 0.62 + 0.5, t.a) * vC.a;
        if (a < 0.004) discard;
        vec2 n = t.rg * 2.0 - 1.0; n = vec2(vR.x * n.x - vR.y * n.y, vR.y * n.x + vR.x * n.y);
        // 화면 좌표는 아래로 자라므로 세로를 뒤집어 햇빛과 견준다
        float l = dot(vec3(n.x, -n.y, sqrt(max(0.0, 1.0 - dot(n, n)))), vL);
        // 어두운 연기도 볕 드는 쪽은 희끗하게 떠야 덩어리가 갈려 보인다
        vec3 c = vC.rgb * (0.4 + 0.75 * l + 0.24 * t.b) + vec3(0.1, 0.095, 0.085) * smoothstep(0.35, 1.0, l);
        c += vec3(1.0, 0.36, 0.1) * vE.z * vE.z * (0.35 + 1.3 * t.a * t.b);
        gl_FragColor = vec4(mix(c, fogColor, vFog), a);`}
      }`,
    transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}
