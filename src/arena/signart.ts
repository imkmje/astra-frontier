/**
 * 초기 영웅들의 스킬 그림에 쓰는 모양과 재질 (그리는 곳은 signfx.ts). 모두 크기 1 로 지어 무리로 한꺼번에 그린다.
 * 땅에 눕는 것은 y 배율이, 서 있는 것은 z 배율이 짙기다.
 */
import * as THREE from 'three';
import { NOISE } from './tidefx';
import { dye } from './elementsfx';
import { FLAME_TIME } from './flamefx';
import { ball, blade, chunk, soft, spike, sweep, turn } from './hero/bits';
import { dye as paint } from './hero/props';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };
type P3 = [number, number, number];

/** 땅에 눕는 그림: y 배율이 짙기 */
export function floor(add = false): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetUnits: -2500, ...(add ? { blending: THREE.AdditiveBlending } : {}) });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float gK;').replace('#include <begin_vertex>', '#include <begin_vertex>\ngK=1.;\n#ifdef USE_INSTANCING\ngK=length(instanceMatrix[1].xyz);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float gK;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a*=clamp(gK,0.,1.); if(diffuseColor.a<.004) discard;');
  };
  return m;
}
/** 광선: x 로 길게 흐른다. 가운데는 희게 타고 가장자리는 결이 일렁인다. z 배율이 짙기 */
export function ray(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = FLAME_TIME;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 rUv; varying float rK,rL,rS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nrUv=uv; rK=1.; rL=8.; rS=0.;\n#ifdef USE_INSTANCING\nrK=length(instanceMatrix[2].xyz); rL=length(instanceMatrix[0].xyz)/max(.2,length(instanceMatrix[1].xyz)); rS=fract(float(gl_InstanceID)*.618034)*31.;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 rUv; varying float rK,rL,rS; uniform float uTime;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
{ float v=abs(rUv.y*2.-1.),x=rUv.x*rL; float n=tb(vec2(x*.9-uTime*9.+rS,rUv.y*3.2)),g=ns(vec2(x*2.6-uTime*21.,rUv.y*15.+rS)); float w=.80+.2*n; float body=1.-smoothstep(w*.55,w,v),core=1.-smoothstep(.1,.44+.12*n,v);
 float ends=smoothstep(0.,.02,rUv.x)*(1.-smoothstep(.93,1.,rUv.x+.05*n)); diffuseColor.rgb=mix(diffuseColor.rgb*(.55+.75*g),vec3(1.),core*.94); diffuseColor.a*=clamp(body*(.62+.5*g)+core,0.,1.)*ends*clamp(rK,0.,1.); if(diffuseColor.a<.01) discard; }`);
  };
  return m;
}
/** 날아가는 날: uv.x 는 초승달을 따라, uv.y 는 앞날(0)에서 꼬리(1)로. z 배율이 짙기 */
export function edge(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = FLAME_TIME;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 eUv; varying float eK,eS;').replace('#include <begin_vertex>', '#include <begin_vertex>\neUv=uv; eK=1.; eS=0.;\n#ifdef USE_INSTANCING\neK=length(instanceMatrix[1].xyz)/max(.01,length(instanceMatrix[0].xyz)); eS=fract(float(gl_InstanceID)*.618034)*31.;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 eUv; varying float eK,eS; uniform float uTime;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
{ float tip=1.-pow(abs(eUv.x*2.-1.),2.4),n=tb(vec2(eUv.x*7.+eS,eUv.y*1.6-uTime*5.)); float b=eUv.y,torn=smoothstep(b*1.15-.18,b*1.15+.1,n+.16*tip); float hot=1.-smoothstep(.03,.3,b);
 diffuseColor.rgb=mix(mix(diffuseColor.rgb*.42,diffuseColor.rgb*1.15,1.-b),vec3(1.,.97,.9),hot); diffuseColor.a*=clamp(torn*(1.-smoothstep(.55,1.,b))+hot,0.,1.)*smoothstep(0.,.16,tip)*clamp(eK,0.,1.); if(diffuseColor.a<.01) discard; }`);
  };
  return m;
}

const rows = (P: number[], C: number[], tri: P3[], k: number[]) => { for (let i = 0; i < 3; i++) { P.push(...tri[i]); C.push(1, 1, 1, k[i]); } };
const pack = (P: number[], C: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g; };
/** 가장자리가 부드러운 둥근 바닥 (반지름 1) */
export const pool = () => dye(new THREE.RingGeometry(0.01, 1, 40, 5).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.72, 1, Math.hypot(x, z))]);
/** 테 하나: 바깥선이 꼭 반지름 1 에서 끝난다 */
export const band = (w: number, blur: number) => dye(new THREE.RingGeometry(1 - w, 1, 64, 3).rotateX(-PI / 2), (x, _y, z) => { const q = (Math.hypot(x, z) - 1 + w) / w; return [1, 1, 1, S(0, blur, q) * (1 - S(1 - blur * 0.4, 1, q) * 0.7)]; });
/** band 를 잘라 낸 토막 하나: x 가 둘레, z 가 바깥 쪽(±0.5). 나란히 이으면 테가 된다 */
export const slab = (w: number, blur: number) => { const g = new THREE.PlaneGeometry(1, 1, 1, 8).rotateX(-PI / 2), P = g.attributes.position; dye(g, (_x, _y, z) => { const q = z + 0.5; return [1, 1, 1, S(0, blur, q) * (1 - S(1 - blur * 0.4, 1, q) * 0.7)]; }); for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) * (1 - w * (0.5 - P.getZ(i)))); return g; };
/** 적의 테: 안쪽으로 톱니가 난다 */
export const saw = () => { const n = 36, P: number[] = [], C: number[] = [], at = (w: number, r: number): P3 => [Math.cos(w) * r, 0, Math.sin(w) * r]; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; rows(P, C, [at(a, 1), at(b, 1), at(m, 0.89)], [1, 1, 0.25]); rows(P, C, [at(a, 1), at(m, 1), at(a, 0.975)], [1, 1, 1]); rows(P, C, [at(m, 1), at(b, 1), at(b, 0.975)], [1, 1, 1]); } return pack(P, C); };
/** 땅이 갈라진 금 (반지름 1): 굵은 줄기에서 잔금이 갈라져 나온다 */
export const crack = () => {
  const P: number[] = [], C: number[] = [], limb = (x: number, z: number, a: number, len: number, w: number, s: number, deep: number) => { const N = 6; for (let j = 0; j < N; j++) { const b = a + (rnd(s + j * 7) - 0.5) * 1.1, d = len / N, X = x + Math.cos(b) * d, Z = z + Math.sin(b) * d, p = w * (1 - j / N) ** 0.7, q = w * (1 - (j + 1) / N) ** 0.7, nx = -Math.sin(b), nz = Math.cos(b), k = 1 - 0.5 * j / N;
    rows(P, C, [[x + nx * p, 0, z + nz * p], [X + nx * q, 0, Z + nz * q], [x - nx * p, 0, z - nz * p]], [k, k, k]); rows(P, C, [[x - nx * p, 0, z - nz * p], [X + nx * q, 0, Z + nz * q], [X - nx * q, 0, Z - nz * q]], [k, k, k]); if (deep && j % 2) limb(X, Z, b + (j % 4 === 1 ? 0.8 : -0.8), len * 0.36, q * 0.7, s + j * 13 + 40, 0); x = X; z = Z; } };
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rnd(i) * 0.5; limb(Math.cos(a) * 0.05, Math.sin(a) * 0.05, a, 0.66 + 0.28 * rnd(i + 3), 0.034, i * 11, 1); } return pack(P, C);
};
/** 바닥 띠: x 0→1 로 뻗고 폭은 z ±0.5. 옆선이 또렷하고 양 끝은 풀린다 */
export const lane = () => dye(new THREE.PlaneGeometry(1, 1, 16, 16).rotateX(-PI / 2).translate(0.5, 0, 0), (x, _y, z) => [1, 1, 1, S(0, 0.05, x) * (1 - S(0.86, 1, x)) * (0.42 + 0.58 * S(0.4, 0.47, Math.abs(z)))]);
/** 길의 두 가장자리에 대는 톱니 */
export const hem = () => { const p: number[] = [], n = 26; for (const o of [-0.5, 0.5]) for (let i = 0; i < n; i++) { const a = i / n, b = (i + 0.8) / n, q = o * 0.93, w = o * 0.72; p.push(a, 0, o, b, 0, o, a, 0, q, b, 0, o, b, 0, q, a, 0, q, a, 0, q, b, 0, q, (a + b) / 2, 0, w); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return dye(g, () => [1, 1, 1, 1]); };
/** 부채꼴 바닥: +x 를 보고 half(라디안)만큼 벌어진다 */
export const fan = (half: number) => dye(new THREE.RingGeometry(0.03, 1, 30, 8, -half, half * 2).rotateX(-PI / 2), (x, _y, z) => { const r = Math.hypot(x, z), w = Math.abs(Math.atan2(z, x)) / half; return [1, 1, 1, Math.max(0.3 * r, S(0.93, 0.99, w) * 0.9, S(0.95, 0.99, r) * 0.9)]; });
/** 초승달: +x 로 날아가는 칼날. 폭은 z ±1 */
export const moon = () => { const g = new THREE.PlaneGeometry(1, 1, 32, 8), P = g.attributes.position, V = g.attributes.uv; for (let i = 0; i < P.count; i++) { const u = V.getX(i) * 2 - 1, v = 1 - V.getY(i), front = 0.62 * (1 - u * u), deep = 0.95 * (1 - Math.abs(u) ** 1.7) + 0.02; P.setXYZ(i, front - v * deep, 0.1 * v * (1 - u * u), u); V.setY(i, v); } return g; };
export const board = () => new THREE.PlaneGeometry(1, 1);
/** 유리판: 가장자리만 밝다 (폭 1, 밑이 y 0, 키 1). 모서리 하나가 깨졌다 */
export const pane = (fill: number) => { const g = new THREE.PlaneGeometry(1, 1, 10, 14).translate(0, 0.5, 0); dye(g, (x, y) => { const e = Math.max(S(0.4, 0.5, Math.abs(x)), S(0.42, 0.5, Math.abs(y - 0.5))), sheen = Math.max(0, 1 - Math.abs(x * 0.9 - y + 0.4) * 9); return [1, 1, 1, Math.min(1, fill + 0.75 * e + 0.5 * sheen)]; }); const P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getX(i) > 0.2 && P.getY(i) > 0.8) P.setXY(i, P.getX(i) - 0.22 * (P.getY(i) - 0.8) * 5 * (P.getX(i) - 0.2) * 3, P.getY(i) - 0.1 * (P.getX(i) - 0.2)); return g; };

/** 넋의 종: 이 빠진 검은 쇠, 허리에 뼈 띠 (밑이 y 0, 키 1) */
export const bell = () => paint([
  [0x5a5468, turn([[0.0, 0.98], [0.1, 0.97], [0.2, 0.9], [0.26, 0.76], [0.29, 0.5], [0.34, 0.26], [0.44, 0.08], [0.5, 0], [0.44, 0.02], [0.36, 0.14], [0.27, 0.4], [0.22, 0.75], [0, 0.88]], 26)],
  [0xcfc2a0, turn([[0.285, 0.56], [0.315, 0.55], [0.32, 0.49], [0.292, 0.48]], 26)], [0xcfc2a0, turn([[0.4, 0.17], [0.435, 0.15], [0.45, 0.1], [0.42, 0.1]], 26)],
  ...Array.from({ length: 8 }, (_, i): [number, THREE.BufferGeometry] => { const a = i / 8 * TAU; return [0xe4d9ba, spike([[Math.cos(a) * 0.3, 0.52, Math.sin(a) * 0.3], [Math.cos(a) * 0.37, 0.58, Math.sin(a) * 0.37], [Math.cos(a) * 0.38, 0.68, Math.sin(a) * 0.38]], 0.022, 1, 5)]; }),
  [0x3c3648, sweep([[-0.1, 0.95, 0], [-0.08, 1.08, 0], [0, 1.14, 0], [0.08, 1.08, 0], [0.1, 0.95, 0]], [[0.03, 0.03], [0.03, 0.03]], { seg: 12 })], [0x8e6cf0, ball(0.1, 0.13, 0.1, 10).translate(0, 0.1, 0)]]);
/** 사슬 고리 하나 (길이 x 1) */
export const link = () => { const g = new THREE.TorusGeometry(0.34, 0.095, 6, 14); return paint([[0xb6aacb, g.scale(1.5, 0.78, 1)]]); };
/** 어깨 미사일 (+z 가 머리, 길이 1) */
export const missile = () => paint([[0xe8ecee, new THREE.CylinderGeometry(0.11, 0.11, 0.6, 10).rotateX(PI / 2)], [0xff7a3a, new THREE.ConeGeometry(0.11, 0.24, 10).rotateX(PI / 2).translate(0, 0, 0.42)], [0x38434c, new THREE.CylinderGeometry(0.08, 0.12, 0.12, 10).rotateX(-PI / 2).translate(0, 0, -0.35)], ...[0, 1, 2, 3].map((i): [number, THREE.BufferGeometry] => [0x2f9f98, soft(0.02, 0.2, 0.2, 0.005).translate(0, 0.17, -0.28).rotateZ(i * PI / 2)])]);
/** 판결의 칼: 끝이 y 0, 위로 선다 (길이 1) */
export const sword = () => paint([[0xfff4d8, blade([[0, 0.002, 0.002], [0.1, 0.045, 0.014], [0.4, 0.058, 0.018], [0.7, 0.066, 0.02]], 0.24).rotateX(-PI / 2)], [0xffc24a, soft(0.36, 0.035, 0.06, 0.012).translate(0, 0.71, 0)], [0xffc24a, spike([[0.16, 0.71, 0], [0.22, 0.75, 0], [0.25, 0.82, 0]], 0.02, 1, 6)], [0xffc24a, spike([[-0.16, 0.71, 0], [-0.22, 0.75, 0], [-0.25, 0.82, 0]], 0.02, 1, 6)], [0x8a5a28, sweep([[0, 0.72, 0], [0, 0.92, 0]], [[0.02, 0.02], [0.02, 0.02]], { seg: 2 })], [0xffe9a8, ball(0.035).translate(0, 0.95, 0)]]);
/** 뼈 조각 (+z 가 앞, 길이 1) */
export const bone = () => paint([[0xeee2c2, spike([[0, 0, -0.5], [0.03, 0.02, 0], [0, 0, 0.5]], 0.09, 0.7, 6)], [0xd8c8a0, chunk(0.12, 3).translate(0, 0, -0.45)]]);
/** 뼈 작살 (+z 가 촉, 길이 1) */
export const pike = () => paint([[0xf0e6cc, spike([[0, 0, 0.1], [0, 0, 0.32], [0, 0, 0.5]], 0.05, 0.5, 8)], [0xe4d8b8, spike([[0.02, 0, 0.3], [0.08, 0, 0.2], [0.11, 0, 0.08]], 0.02, 0.7, 5)], [0xe4d8b8, spike([[-0.02, 0, 0.3], [-0.08, 0, 0.2], [-0.11, 0, 0.08]], 0.02, 0.7, 5)], [0x7a6448, sweep([[0, 0, -0.5], [0, 0, 0.14]], [[0.018, 0.018], [0.022, 0.022]], { seg: 2 })]]);
/** 송곳니: 밑이 y 0, 끝이 +x 로 휜다 (키 1) */
export const fang = () => paint([[0xf1e2c8, spike([[-0.06, -0.12, 0], [-0.1, 0.3, 0], [0.0, 0.7, 0], [0.22, 1, 0]], 0.13, 0.7, 10)], [0x7c1420, chunk(0.16, 5).scale(1, 0.8, 1).translate(-0.06, -0.05, 0)]]);
/** 펄스 수류탄 */
export const pulse = () => paint([[0x26323c, new THREE.CylinderGeometry(0.3, 0.3, 0.72, 12)], [0x6ff0ff, new THREE.CylinderGeometry(0.325, 0.325, 0.16, 12)], [0x8c99a4, new THREE.CylinderGeometry(0.2, 0.3, 0.14, 12).translate(0, 0.42, 0)], [0x8c99a4, new THREE.CylinderGeometry(0.3, 0.22, 0.12, 12).translate(0, -0.41, 0)]]);
/** 서명한 두루마리: 글줄과 붉은 도장 (폭 1, 키 1.4) */
export const deed = () => { const g = new THREE.PlaneGeometry(1, 1.4, 12, 26); dye(g, (x, y) => { if (Math.hypot(x - 0.2, y + 0.42) < 0.17) return [0.72, 0.08, 0.06, 1]; const row = Math.abs(((y * 7.5) % 1 + 1) % 1 - 0.5) < 0.17 && Math.abs(x) < 0.34 && y > -0.2 && y < 0.55; return row ? [0.3, 0.22, 0.12, 1] : [1, 0.94, 0.78, 1]; }); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 0.12 * Math.sin(P.getY(i) * 3)); g.computeVertexNormals(); return g; };
/** 기의 손바닥: +x 로 내지른다. 손가락이 위로 선다 (폭 z 1, 키 1.35) */
export const palm = () => {
  const l: THREE.BufferGeometry[] = [soft(0.2, 0.62, 0.72, 0.1, 2).translate(0, 0, 0)]; for (let i = 0; i < 4; i++) { const h = [0.44, 0.54, 0.5, 0.36][i]; l.push(soft(0.16, h, 0.15, 0.07, 2).translate(0.02, 0.3 + h / 2, -0.27 + i * 0.18)); } l.push(soft(0.16, 0.42, 0.17, 0.07, 2).rotateX(-0.75).translate(0.05, 0.02, -0.46));
  const g = paint(l.map((q): [number, THREE.BufferGeometry] => [0xffffff, q])), N = g.attributes.normal; const c = new Float32Array(N.count * 4); for (let i = 0; i < N.count; i++) { const rim = 1 - Math.abs(N.getX(i)); c.set([1, 0.55 + 0.45 * rim, 0.55 + 0.45 * rim, 0.34 + 0.6 * rim], i * 4); } g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
};
/** 가시덩굴: 굽이치며 솟아 +x 로 감긴다. 잎과 가시가 붙는다 (키 1) */
export const thorn = () => { const at: Array<[number, number, number]> = [[0, 0, 0], [-0.12, 0.25, 0.05], [-0.04, 0.55, -0.05], [0.16, 0.82, 0.02], [0.36, 0.9, 0], [0.42, 0.76, 0.02]]; return paint([[0x3f6a1c, spike(at, 0.075, 0.8, 11)], ...[[-0.12, 0.28, 0.9], [-0.03, 0.55, -1.1], [0.14, 0.8, 0.5]].map(([x, y, r]): [number, THREE.BufferGeometry] => [0x86c23c, new THREE.SphereGeometry(0.11, 7, 5).scale(0.5, 1.15, 0.16).translate(0, 0.12, 0).rotateZ(r).translate(x, y, 0.04)]), ...[[-0.14, 0.4, 1.9], [0.06, 0.68, -1.6], [-0.08, 0.15, 1.7]].map(([x, y, r]): [number, THREE.BufferGeometry] => [0xd8e0a0, new THREE.ConeGeometry(0.022, 0.12, 5).translate(0, 0.06, 0).rotateZ(r).translate(x, y, 0)])]); };
/** 살주머니: 울룩불룩한 알. 결을 따라 검붉은 핏줄이 돈다 (반지름 약 0.5, 밑이 y −0.5) */
export const egg = () => { const g = new THREE.SphereGeometry(0.5, 18, 14), P = g.attributes.position; const vein: number[] = []; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = 0.5 + 0.5 * Math.sin(x * 13 + y * 5) * Math.sin(z * 12 - y * 7), k = 0.9 + 0.2 * n; P.setXYZ(i, x * k, y * (y > 0 ? 1.12 : 1) * k, z * k); vein.push(n); } g.computeVertexNormals(); const c: number[] = [], A = new THREE.Color(0x7c1238), B = new THREE.Color(0xff8fb6); for (const n of vein) { const q = A.clone().lerp(B, S(0.25, 0.75, n)); c.push(q.r, q.g, q.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
