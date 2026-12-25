/**
 * 리엔: 잔향 공명 사령관. 눈·코·입이 없는 매끈한 머리와 두 손이 짙은 보랏빛 울림으로 되어 있고, 그 속에서 번개 같은 밝은 결이 흐른다.
 * 몸에는 양털 깃을 댄 낡은 올리브빛 탐사 재킷. 오른쪽 귀 자리에서 보랏빛 소리 고리가 겹겹이 번진다 (rien 의 echoGear).
 * 재킷은 판을 뼈마다 붙이지 않고 한 장으로 지어 등뼈·어깨·허벅지에 고르게 나눠 매단다. 주머니·견장·단추도 재킷의 면에서 떠내 같은 무게로 따라간다.
 * 분신은 double(), 공중에 번지는 소리 물결은 chime().
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Act, Moves } from './actor';
import { sweep, turn } from './bits';
import { Cards, drape, n1, n2, OUT } from './echo';
import { ramp, type Forge, type P2 } from './forge';
import { Kit, PI } from './kit';
import { bell, hump, mix, pelt, squat, type P3 } from './lady';
import type { Prop } from './logan';
import { NOISE } from './paint';
import type { Shape } from './physique';
import { Arms, Feet, once, Pace } from './props';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

const TAU = PI * 2, V = (p: P3 = [0, 0, 0]) => new THREE.Vector3(...p);
/** 울림으로 된 살의 빛깔. 이 빛깔로 재질을 가려낸다 */
const SOUL = 0x2a1470;
export const rienShape: Shape = { clavicle: [0.92, 0.96], neck_01: [1.1, 0.95], pelvis: [1, 0.93], spine_01: [1.04, 0.92], spine_02: [1.04, 0.92], spine_03: [1.01, 0.94], upperarm: [1.0, 0.92], lowerarm: [1.02, 0.92], hand: [1.02, 0.94], thigh: [1.07, 0.94], calf: [1.1, 0.94], Head: [1, 1.0] };

/* ───────────── 울림으로 된 살 ───────────── */
/** 짙은 보랏빛 속에 번개 같은 결이 흐르고 가장자리가 빛난다. b 처음 자리 · N 면이 보는 쪽 · E 눈 쪽 · g 밝게 타는 정도 */
const SPIRIT = /* glsl */`
vec4 spirit(vec3 b,vec3 N,vec3 E,float t,float g){ float fr=1.-abs(dot(N,E)),f1=pow(fr,2.2),f3=pow(fr,5.); vec3 q=vec3(b.x*9.,b.y*7.-t*.12,b.z*9.); float w=fbm(q),w1=fbm(q*2.3+w*3.+vec3(4.,1.,7.)),w2=fbm(vec3(b.x*34.,b.y*24.-t*.3,b.z*34.)+w1*3.2);
 float path=1.-clamp(abs(w1-.5)*9.,0.,1.),fine=pow(clamp(1.-abs(w2*2.-1.),0.,1.),9.),neb=path*path*smoothstep(.38,.6,w+.12*w2); float star=smoothstep(.70,.8,w2)*path;
 vec3 deep=vec3(.020,.004,.115),vio=vec3(.17,.055,.88),pale=vec3(.62,.46,1.); vec3 c=deep*(.5+1.3*w)+vio*(neb*.42+f1*.20)*(.8+g)+mix(vio,pale,.7)*neb*fine*(1.15+g)+pale*star*.5+mix(vio,pale,.45)*f3*(1.2+.6*g)+vio*g*.05;
 return vec4(c,1.); }`;
interface Hum { uGone: { value: number }; uVoice: { value: number } }
/** 재질을 울림으로 된 살로 바꾼다. ear: 소리가 맺힌 귀 자리. 쓰러지면 정수리부터 흩어진다 */
function soul(q: THREE.MeshStandardMaterial, U: Hum, ear: THREE.Vector3): void {
  const old = q.onBeforeCompile, key = q.customProgramCacheKey(), uEar = { value: ear };
  q.onBeforeCompile = (s, r) => { old.call(q, s, r); Object.assign(s.uniforms, U, { uEar }); s.fragmentShader = s.fragmentShader.replace('float gHgt=0.', 'uniform float uGone,uVoice; uniform vec3 uEar; float gTorn=0.;\nfloat gHgt=0.').replace('float rgh=0.;', 'float rgh=0.; if(uGone>0.){ float z=fbm(vBind*vec3(16.,11.,16.)-vec3(0.,uTime*.4,0.)); float left=z+.12-clamp(uGone*1.9-(1.83-vBind.y)*.9,0.,1.2); if(left<0.) discard; gTorn=smoothstep(.1,0.,left); }')
    .replace('#include <opaque_fragment>', `{ vec3 N=normalize(normal),E=normalize(vViewPosition); vec4 o=spirit(vBind,N,E,uTime,.18+.5*uVoice+.25*max(0.,uHeat-1.)); float e=length((vBind-uEar)*vec3(.8,1.,1.)); o.rgb+=vec3(.62,.42,1.)*(exp(-e*e*2600.)*1.1+exp(-e*e*420.)*.22)*(.85+.15*sin(uTime*3.)+uVoice);
 float f=pow(1.-abs(dot(N,E)),3.); o.rgb+=vec3(.7,.55,1.)*gTorn*.9+uRim*f*uRimK+vec3(1.,.95,.86)*uFlash*(.25+f); o.rgb=mix(o.rgb,vec3(.6,.75,.95),uFrost*.5); outgoingLight=o.rgb+vec3(.6,.42,1.)*gVein*step(.01,uMelt)*.8; }\n#include <opaque_fragment>`).replace('void main() {', `${SPIRIT}\nvoid main() {`); };
  q.customProgramCacheKey = () => `${key}soul`; q.needsUpdate = true;
}

/* ───────────── 몸 ───────────── */
/** 표의 줄 사이를 매끈하게 잇는다. 첫 칸이 자리 */
function track(T: number[][], v: number): number[] { let i = 0; while (i < T.length - 2 && v > T[i + 1][0]) i++; const g = (j: number) => T[Math.min(T.length - 1, Math.max(0, j))], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], h = c[0] - b[0], t = (v - b[0]) / h, t2 = t * t, t3 = t2 * t; return b.slice(1).map((_, k) => (2 * t3 - 3 * t2 + 1) * b[k + 1] + (t3 - 2 * t2 + t) * (c[k + 1] - a[k + 1]) / (c[0] - a[0] || 1) * h + (-2 * t3 + 3 * t2) * c[k + 1] + (t3 - t2) * (d[k + 1] - b[k + 1]) / (d[0] - b[0] || 1) * h); }
type Weigh = Array<[string, number]>;
/** 무거운 뼈 넷만 남기고 합을 1 로 맞춘다 */
const four = (l: Weigh): Weigh => { const q = l.filter((x) => x[1] > 0.01).sort((a, b) => b[1] - a[1]).slice(0, 4), s = q.reduce((n, x) => n + x[1], 0); return q.map(([b, w]) => [b, w / s]); };

/** 재킷의 단면: 자리(목에서 밑단까지) · 높이 · 옆 · 앞 · 뒤 반지름 · 가운데의 앞뒤 자리 · 옆이 뒤로 물러난 정도(어깨는 가슴보다 뒤에 있다) */
const COAT = [[0, 1.53, 0.074, 0.066, 0.076, -0.012, 0], [0.05, 1.527, 0.112, 0.094, 0.108, -0.014, 0.012], [0.1, 1.518, 0.15, 0.116, 0.132, -0.016, 0.03], [0.15, 1.496, 0.183, 0.133, 0.147, -0.018, 0.042], [0.21, 1.45, 0.2, 0.147, 0.154, -0.02, 0.045], [0.3, 1.38, 0.199, 0.157, 0.156, -0.02, 0.034], [0.4, 1.3, 0.186, 0.16, 0.15, -0.02, 0.018], [0.53, 1.19, 0.172, 0.157, 0.133, -0.018, 0.006], [0.66, 1.08, 0.168, 0.152, 0.126, -0.018, 0], [0.8, 0.965, 0.189, 0.159, 0.148, -0.018, 0], [0.9, 0.88, 0.205, 0.168, 0.164, -0.016, 0], [1, 0.8, 0.214, 0.175, 0.172, -0.014, 0]];
/** 천의 주름: 겨드랑이에서 비스듬히 당기고, 허리에서 가로로 접히고, 밑단에서 세로로 운다 */
const rumple = (a: number, v: number): number => { const side = Math.abs(Math.sin(a)), s = Math.sin(a) > 0 ? 1 : -1; return 0.0055 * (n2(a * 1.6 + v * 5 * s, v * 13, 3) - 0.5) * ramp(0.12, 0.3, v) * 2 + 0.0042 * Math.sin(v * 52 + Math.cos(a * 2) * 2.2 + 3 * n1(a * 1.3, 5)) * bell(0.68, 0.13, v) * (0.35 + 0.65 * side) + 0.004 * Math.sin(v * 38 - Math.cos(a) * 7) * bell(0.36, 0.08, v) * side ** 3 + 0.005 * Math.sin(a * 7 + 1.4) * ramp(0.75, 1, v); };
function coatAt(a: number, v: number, off = 0): P3 {
  const raw = (a1: number, v1: number): P3 => { const [y, rx, rf, rb, cz, sh] = track(COAT, v1), S = Math.sin(a1), C = Math.cos(a1), k = 1 + rumple(a1, v1) / 0.16, sq = 1 + 0.045 * Math.sin(2 * a1) ** 2; return [S * rx * k * sq, y - 0.006 * ramp(0.85, 1, v1) * Math.cos(a1 * 2), cz + C * (C > 0 ? rf : rb) * k * sq - sh * Math.abs(S) ** 3]; };
  const p = raw(a, v); if (!off) return p; const e = 0.012, d1 = V(raw(a + e, v)).sub(V(raw(a - e, v))), d2 = V(raw(a, Math.min(1, v + e))).sub(V(raw(a, Math.max(0, v - e)))), n = d2.cross(d1).normalize(); return [p[0] + n.x * off, p[1] + n.y * off, p[2] + n.z * off];
}
/** 재킷이 매달린 뼈: 등뼈를 따라 고르게 넘어가고, 어깨 끝은 팔을, 밑단은 허벅지를 따라간다 */
const coatOn = (p: P3): Weigh => {
  const [x, y] = p, X = Math.abs(x), L = x > 0 ? 'l' : 'r', s1 = ramp(0.97, 1.12, y), s2 = ramp(1.1, 1.24, y), s3 = ramp(1.24, 1.39, y), arm = 0.42 * ramp(0.145, 0.205, X) * ramp(1.3, 1.42, y), cl = 0.75 * ramp(0.06, 0.16, X) * ramp(1.37, 1.47, y) * (1 - arm), rest = 1 - arm - cl, leg = 0.86 * ramp(1.02, 0.86, y), l = ramp(-0.085, 0.085, x);
  return four([[`upperarm_${L}`, arm], [`clavicle_${L}`, cl], ['spine_03', rest * s3], ['spine_02', rest * (s2 - s3 * s2)], ['spine_01', rest * (1 - s2) * s1], ['pelvis', rest * (1 - s1) * (1 - leg)], ['thigh_l', rest * (1 - s1) * leg * l], ['thigh_r', rest * (1 - s1) * leg * (1 - l)]]);
};
/** 앞섶: 목에서는 벌어지고 가슴 아래로 겹친다. 왼 자락이 위 */
const parting = (v: number): number => mix(0.6, 0, ramp(0.1, 0.27, v));

export function rien(f: Forge, m: Mats): void {
  const coat = m({ color: 0x625640, kind: 'cloth', rough: 0.94, freq: 210, bump: 1.6 }), seam = m({ color: 0x3d3626, kind: 'cloth', rough: 0.96, freq: 230, bump: 1.4 }), wool = m({ color: 0x7d6a62, kind: 'cloth', rough: 1, freq: 150, bump: 2.4 }), slacks = m({ color: 0x474139, kind: 'cloth', rough: 0.95, freq: 200, bump: 1.4 }), boot = m({ color: 0x3a2d22, kind: 'hide', rough: 0.72, freq: 130, bump: 0.9 }), brass = m({ color: 0x7c6a48, kind: 'steel', metal: 0.7, rough: 0.5, freq: 70, bump: 1 }), flesh = m({ color: SOUL, kind: 'cloth', rough: 0.9, bump: 0 });
  const g = f.fig, K = new Kit(f), H = g.at('Head'), sh = g.at('upperarm_l'), el = g.at('lowerarm_l'), wr = g.at('hand_l');
  f.suit(flesh, flesh, 0, (b) => /hand|thumb|index|middle|ring|pinky/.test(b)); f.suit(slacks, slacks, 0.006, (b, p) => /pelvis|thigh/.test(b) && p.y > 0.76 && p.y < 1.04);
  /** 점마다 무게가 같은 작은 부품 (단추): 재킷의 그 자리를 그대로 따라간다 */
  const pin = (q: THREE.BufferGeometry, mat: THREE.Material, w: Weigh, shade = 0.95) => { const t = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(t.attributes)) if (!['position', 'normal', 'color'].includes(k)) t.deleteAttribute(k); if (!t.attributes.color) t.setAttribute('color', new THREE.BufferAttribute(new Float32Array(t.attributes.position.count * 3).fill(shade), 3)); const l = w.map(([b, k]): [number, number] => [g.id(b), k]); f['add'](t, mat, () => l); };
  /** 재킷의 면에 선 자리 (바깥이 +z, 위가 +y) */
  const stand = (a: number, v: number, off: number): THREE.Matrix4 => { const p = V(coatAt(a, v, off)), z = V(coatAt(a, v, off + 0.02)).sub(p).normalize(), x = V([0, 1, 0]).cross(z).normalize(); return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(p); };
  const button = (a: number, v: number, off: number, r = 0.0105) => { const X = stand(a, v, off); pin(turn([[0, 0.0016], [r * 0.55, 0.0016], [r * 0.72, 0.004], [r, 0.0036], [r * 1.02, 0], [r * 0.9, -0.002]], 14, 0.6).rotateX(PI / 2).applyMatrix4(X), brass, coatOn(coatAt(a, v))); };

  /* ── 머리와 목: 매끈한 달걀꼴이 끊기지 않고 목으로 이어진다 ── */
  const SKULL = [[0, 0.252, 0.002, 0.002, 0.002, 0.004], [0.04, 0.247, 0.032, 0.036, 0.036, 0.004], [0.1, 0.231, 0.058, 0.066, 0.066, 0.004], [0.19, 0.2, 0.0785, 0.088, 0.09, 0.004], [0.3, 0.155, 0.0875, 0.098, 0.1, 0.004], [0.41, 0.109, 0.087, 0.099, 0.096, 0.004], [0.52, 0.064, 0.0825, 0.095, 0.084, 0.004], [0.62, 0.021, 0.0745, 0.085, 0.07, 0.004], [0.71, -0.02, 0.066, 0.065, 0.062, -0.002], [0.81, -0.062, 0.062, 0.054, 0.059, -0.009], [0.88, -0.095, 0.064, 0.056, 0.061, -0.014], [0.94, -0.135, 0.088, 0.078, 0.078, -0.016], [1, -0.21, 0.135, 0.128, 0.11, -0.018]];
  drape(f, flesh, { u: 44, v: 50, at: (u, v) => { const [y, rx, rf, rb, cz] = track(SKULL, v), a = PI + u * TAU, C = Math.cos(a); return [Math.sin(a) * rx, H.y + y, cz + C * (C > 0 ? rf : rb)]; }, keep: () => 1, tone: () => 1, weigh: (p) => { const h = ramp(H.y - 0.045, H.y + 0.025, p[1]), s = ramp(H.y - 0.085, H.y - 0.13, p[1]); return four([['Head', h], ['spine_03', s], ['neck_01', 1 - h - s]]); } });

  /* ── 재킷 몸통 ── */
  const lapped = (u: number, v: number): [number, number] => { const o = parting(v), a0 = mix(-0.13, 0, ramp(0.27, 0.1, v)) + o, a1 = TAU + mix(0.1, 0, ramp(0.27, 0.1, v)) - o, a = mix(a0, a1, u); return [a, 0.0075 * ramp(0.34, 0.16, a) * ramp(0.12, 0.27, v)]; };
  const wear = (a: number, v: number) => 0.86 + 0.16 * (n2(a * 5, v * 22, 9) - 0.5) - 0.2 * ramp(0.4, -0.6, rumple(a, v) / 0.005);
  drape(f, coat, { u: 84, v: 52, at: (u, v) => { const [a, o] = lapped(u, v); return coatAt(a, v, o); }, keep: (u, v) => 1 - v - 0.012 * n1(u * 90, 7) ** 3, weigh: (p) => coatOn(p), tone: (u, v) => wear(lapped(u, v)[0], v), lining: 0.004 }, seam);
  /** 재킷의 면에서 떠낸 덧천: 자리 [a0,a1]×[v0,v1], 두께 h. cut 은 0 보다 큰 데만 남긴다 */
  const patch = (a0: number, a1: number, v0: number, v1: number, h: number, mat = coat, o: { nu?: number; nv?: number; cut?: (u: number, v: number) => number; base?: number; tone?: number; puff?: number } = {}) => drape(f, mat, { u: o.nu ?? 10, v: o.nv ?? 8, at: (u, v) => { const e = Math.min(1, Math.min(u, 1 - u) * (o.nu ?? 10), Math.min(v, 1 - v) * (o.nv ?? 8)); return coatAt(mix(a0, a1, u), mix(v0, v1, v), (o.base ?? 0) + (e < 0.5 ? -0.002 : h + (o.puff ?? 0) * Math.sin(PI * u) * Math.sin(PI * v))); }, keep: o.cut ?? (() => 1), weigh: (p) => coatOn(p), tone: (u, v) => (o.tone ?? 0.92) * wear(mix(a0, a1, u), mix(v0, v1, v)) });
  // 앞단: 왼 자락 끝의 두 겹 천과 단추 다섯
  patch(-0.135, 0.13, 0.272, 0.994, 0.0035, coat, { nu: 6, nv: 40, base: 0.0075, tone: 1.02 }); for (let i = 0; i < 5; i++) button(0.0, 0.315 + i * 0.148, 0.0125, 0.0115);
  // 어깨 덧천의 박음선과 밑단, 허리 주머니 둘
  for (const s of [1, -1]) { patch(s > 0 ? 0.14 : TAU - 1.32, s > 0 ? 1.32 : TAU - 0.12, 0.335, 0.349, 0.0032, seam, { nu: 22, nv: 3 }); }
  patch(1.75, TAU - 1.75, 0.3, 0.314, 0.0032, seam, { nu: 26, nv: 3 }); patch(0.14, TAU - 0.12, 0.955, 0.985, 0.0034, coat, { nu: 70, nv: 4, tone: 0.8 });
  for (const s of [1, -1]) { const A = (x: number, y: number): [number, number] => (s > 0 ? [x, y] : [TAU - y, TAU - x]), [b0, b1] = A(0.5, 1.22); 
    patch(b0, b1, 0.735, 0.915, 0.005, coat, { nu: 14, nv: 12, puff: 0.007, tone: 0.84 }); patch(b0 - 0.02, b1 + 0.02, 0.725, 0.79, 0.011, coat, { nu: 14, nv: 8, tone: 1 }); button((b0 + b1) / 2, 0.773, 0.0125, 0.0085); }
  // 견장
  for (const s of [1, -1]) { const c = s > 0 ? PI / 2 + 0.06 : TAU - PI / 2 - 0.06; drape(f, coat, { u: 8, v: 16, at: (u, v) => { const vv = mix(0.055, 0.2, v), w = 0.021 * (v < 0.12 ? 0.55 + 0.45 * Math.sqrt(v / 0.12) : 1), r = track(COAT, vv)[1], e = Math.min(1, Math.min(u, 1 - u) * 8, (1 - v) * 16, v * 16); return coatAt(c + (u - 0.5) * 2 * w / r, vv, e < 0.5 ? 0.002 : 0.0085); }, keep: () => 1, weigh: (p) => coatOn(p), tone: () => 0.98 }); button(c, 0.078, 0.0095, 0.008); }
  // 찢어진 틈: 속의 울림이 비친다. 둘레의 올이 희게 바랬다
  for (const [a, v, w, h] of [[0.62, 0.585, 0.055, 0.1], [TAU - 0.55, 0.6, 0.045, 0.085], [2.5, 0.52, 0.06, 0.07]]) { const edge = (k: number) => (u: number, q: number) => k - Math.abs(u * 2 - 1) - Math.abs(q * 2 - 1) ** 1.7 - 0.5 * (n1(q * 9, 3) - 0.3); patch(a - w * 1.5, a + w * 1.5, v - h / 2, v + h / 2, 0.0014, wool, { nu: 12, nv: 14, cut: edge(1), tone: 0.72 }); patch(a - w, a + w, v - h / 2.4, v + h / 2.4, 0.0028, flesh, { nu: 10, nv: 14, cut: edge(0.86), tone: 1 }); }

  /* ── 깃: 목을 두르고 섰다가 바깥으로 접혀 어깨와 가슴에 눕는다. 안쪽은 양털 ── */
  const A0 = 0.5, ang = (u: number) => mix(A0, TAU - A0, u), front = (a: number) => ramp(0.35, 1, Math.cos(a)), leaf = (a: number) => 0.105 + 0.135 * ramp(0.1, 0.88, Math.cos(a)) ** 1.6 + 0.012 * ramp(-0.5, -1, Math.cos(a));
  const collar = (u: number, v: number, off = 0): P3 => {
    const a = ang(u), S = Math.sin(a), C = Math.cos(a), F = front(a), ring = (r: number, h: number): P3 => [S * (0.078 + r), 1.512 - 0.034 * F + h * (1 - 0.3 * F), -0.012 + C * ((C > 0 ? 0.074 : 0.082) + r)], L = leaf(a);
    const P: P3[] = [ring(0, -0.018), ring(0.003, 0.02), ring(0.008, 0.05), ring(0.02, 0.06), ring(0.034, 0.05), coatAt(a, L * 0.62, 0.02), coatAt(a, L, 0.0125)], T = [0, 0.16, 0.32, 0.42, 0.52, 0.76, 1], q = track(P.map((p, i) => [T[i], ...p]), v) as P3; if (!off) return q;
    const e = 0.01, d1 = V(collar(Math.min(1, u + e), v)).sub(V(collar(Math.max(0, u - e), v))), d2 = V(collar(u, Math.min(1, v + e))).sub(V(collar(u, Math.max(0, v - e)))), n = d2.cross(d1).normalize(); return [q[0] + n.x * off, q[1] + n.y * off, q[2] + n.z * off]; };
  const collarOn = (p: P3): Weigh => { const w = coatOn([p[0], Math.min(p[1], 1.5), p[2]]), k = 0.55 * ramp(0.1, 0.05, Math.hypot(p[0], p[2] + 0.012) - 0.02) * ramp(1.5, 1.56, p[1]); return four([...w.map(([b, x]): [string, number] => [b, x * (1 - k)]), ['neck_01', k]]); };
  drape(f, coat, { u: 60, v: 18, at: (u, v) => collar(u, mix(0.4, 1, v)), keep: () => 1, weigh: collarOn, tone: (u, v) => 0.95 + 0.12 * (n2(u * 40, v * 9, 4) - 0.5) - 0.16 * bell(0.86, 0.03, v), lining: 0.005 }, wool);
  const curl = (u: number, v: number) => Math.min(1, 0.15 + 30 * Math.min(u, 1 - u)) * (0.0045 + 0.0055 * n2(u * 105, v * 14, 11) + 0.002 * n2(u * 210, v * 30, 5));
  drape(f, wool, { u: 120, v: 16, at: (u, v) => { const q = mix(0, 0.56, v); return collar(u, q, curl(u, v) * (v > 0.97 ? -0.3 : 1)); }, keep: () => 1, weigh: collarOn, tone: (u, v) => 0.55 + 0.6 * n2(u * 105, v * 14, 11) });
  // 가장자리로 비어져 나온 양털
  { const rim = (t: number): [number, number] => (t < 0.14 ? [0, mix(0.45, 1, t / 0.14)] : t > 0.86 ? [1, mix(1, 0.45, (t - 0.86) / 0.14)] : [(t - 0.14) / 0.72, 1]), N = 150, R = 7, P: number[] = [], ix: number[] = [], C: number[] = [], W: Weigh[] = [], c = V(), t = V(), n = V(), b = V();
    for (let i = 0; i <= N; i++) { const q = i / N, at = rim(q); c.set(...collar(...at, 0.001)); t.set(...collar(...rim(Math.min(1, q + 0.006)))).sub(V(collar(...rim(Math.max(0, q - 0.006))))).normalize(); n.set(...collar(...at, 0.02)).sub(V(collar(...at))).normalize(); b.crossVectors(t, n).normalize(); const w = collarOn([c.x, c.y, c.z]); for (let j = 0; j <= R; j++) { const e = j / R * TAU, k = n2(q * 130, (j % R) * 1.7, 21), r = (0.0048 + 0.0042 * k) * Math.min(1, 14 * Math.min(q, 1 - q) + 0.2); P.push(c.x + (n.x * Math.cos(e) + b.x * Math.sin(e)) * r, c.y + (n.y * Math.cos(e) + b.y * Math.sin(e)) * r, c.z + (n.z * Math.cos(e) + b.z * Math.sin(e)) * r); const s = 0.6 + 0.6 * k; C.push(s, s, s); W.push(w); if (i < N && j < R) { const o = i * (R + 1) + j; ix.push(o, o + 1, o + R + 1, o + 1, o + R + 2, o + R + 1); } } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q.setIndex(ix); q.computeVertexNormals(); f['add'](q.toNonIndexed(), wool, (i) => W[ix[i]].map(([x, y]): [number, number] => [g.id(x), y])); }

  /* ── 소매 ── */
  const mk = f.mark(), X0 = sh.x - 0.062, X1 = wr.x - 0.004, SLV = [[0, 0.02, 0.02], [0.03, 0.05, 0.05], [0.07, 0.07, 0.07], [0.13, 0.08, 0.079], [0.25, 0.078, 0.076], [0.4, 0.071, 0.07], [0.52, 0.067, 0.068], [0.65, 0.066, 0.066], [0.82, 0.06, 0.06], [0.94, 0.054, 0.054], [1, 0.054, 0.054]];
  /** 대롱의 이음매: 끝 1라디안에서 처음 값으로 옮겨 가 한 바퀴가 딱 맞물린다 */
  const loop = (g: (a: number, v: number) => number, a0 = 0) => (a: number, v: number): number => { const w = ramp(a0 + TAU - 1.2, a0 + TAU, a); return w > 0 ? mix(g(a, v), g(a - TAU, v), w) : g(a, v); };
  const fold = loop((a, v) => 0.005 * Math.sin(v * 95 + 2.4 * Math.sin(a) + 2 * n1(a, 3)) * bell(0.5, 0.085, v) * (0.55 + 0.45 * Math.sin(a + 0.4)) + 0.0036 * Math.sin(v * 80 + 3 * Math.cos(a)) * bell(0.86, 0.07, v) + 0.006 * (n2(a * 1.4 + v * 4, v * 12, 8) - 0.5) * ramp(0.06, 0.2, v));
  const arm = (u: number, v: number, off = 0): P3 => { const a = u * TAU, x = mix(X0, X1, v), [ry, rz] = track(SLV, v), r = fold(a, v) + off; return [x, mix(sh.y, wr.y, v) + Math.cos(a) * (ry + r) - 0.004 * ramp(0.3, 0.6, v), mix(sh.z, wr.z, v) - Math.sin(a) * (rz + r)]; };
  const armOn = (p: P3): Weigh => { const t = ramp(el.x - 0.06, el.x + 0.06, p[0]), c = 0.45 * ramp(sh.x + 0.06, sh.x - 0.05, p[0]), h = 0.35 * ramp(wr.x - 0.05, wr.x + 0.01, p[0]); return four([['clavicle_l', c], ['upperarm_l', (1 - t) * (1 - c)], ['lowerarm_l', t * (1 - h)], ['hand_l', t * h]]); };
  drape(f, coat, { u: 28, v: 58, at: (u, v) => arm(u, v), keep: (u, v) => 1 - v - 0.01 * n1(u * 40, 6) ** 3, weigh: armOn, tone: (u, v) => 0.86 + 0.14 * (n2(u * 14, v * 20, 2) - 0.5) - 0.18 * ramp(0.3, -0.6, fold(u * TAU, v) / 0.005) });
  const band = (v0: number, v1: number, h: number, mat = coat, tone = 0.95, u0 = 0, u1 = 1, nu = 28, nv = 5) => drape(f, mat, { u: nu, v: nv, at: (u, v) => { const e = Math.min(v, 1 - v) * nv, k = u1 - u0 < 1 ? Math.min(u, 1 - u) * nu : 9; return arm(mix(u0, u1, u), mix(v0, v1, v), Math.min(e, k) < 0.5 ? -0.002 : h); }, keep: () => 1, weigh: armOn, tone: () => tone });
  band(0.875, 0.995, 0.0042); band(0.128, 0.142, 0.0036, seam, 0.9); band(0.89, 0.935, 0.008, coat, 1, 0.1, 0.42, 10, 6); { const p = arm(0.36, 0.912, 0.0095), n = V(arm(0.36, 0.912, 0.03)).sub(V(p)).normalize(); pin(turn([[0, 0.0016], [0.005, 0.0016], [0.0062, 0.0038], [0.0086, 0.003], [0.0088, -0.002]], 12, 0.6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V([0, 1, 0]), n)).translate(...p), brass, [['lowerarm_l', 1]]); }
  // 어깨 솔기와 소매 끝의 풀린 올
  { const q = pelt(74, (i, r) => { const cuff = i >= 40, u = r(), p = arm(u, cuff ? 0.99 : 0.137 + 0.006 * r(), 0.003), o = arm(u, cuff ? 0.99 : 0.137, 0.03); return { p, d: cuff ? [1, (o[1] - p[1]) * 12, (o[2] - p[2]) * 12] : [0.5 + r(), (o[1] - p[1]) * 26, (o[2] - p[2]) * 26], len: 0.007 + 0.011 * r(), r: 0.0009, c: 1.1 }; }, 0.3), A = q.attributes.position; f['add'](q, wool, (i) => armOn([A.getX(i), A.getY(i), A.getZ(i)]).map(([b, w]): [number, number] => [g.id(b), w])); }

  /* ── 바지와 목이 낮은 작업화 ── */
  const hip = g.at('thigh_l'), kn = g.at('calf_l'), LEG = [[0, 0.96, 0.072, 0.082, 0.09, -0.006], [0.12, 0.86, 0.086, 0.099, 0.1, -0.002], [0.3, 0.72, 0.092, 0.1124, 0.1029, 0.0], [0.45, 0.6, 0.0792, 0.0942, 0.0882, 0.0], [0.54, 0.525, 0.0738, 0.0824, 0.0809, 0.0], [0.65, 0.435, 0.0717, 0.0642, 0.1029, -0.004], [0.78, 0.33, 0.0685, 0.0567, 0.105, -0.008], [0.9, 0.215, 0.0642, 0.0578, 0.084, -0.018], [1, 0.115, 0.0674, 0.0706, 0.0798, -0.026]];
  const rise = loop((a, v) => 0.0048 * Math.sin(v * 100 + 2.6 * Math.cos(a) + 2 * n1(a, 4)) * bell(0.54, 0.05, v) * (0.5 - 0.5 * Math.cos(a)) + 0.0055 * Math.sin(v * 92 + 1.8 * Math.sin(a) + 3 * n1(a * 1.2, 9)) * ramp(0.76, 0.96, v) + 0.007 * (n2(a * 1.5, v * 9, 6) - 0.5) + 0.0022 * bell(PI, 0.09, a % TAU < 0 ? a + TAU : a % TAU), PI);
  const pant = (u: number, v: number, off = 0): P3 => { const a = PI + u * TAU, [y, rx, rf, rb, cz] = track(LEG, v), C = Math.cos(a), r = rise(a, v) + off; return [hip.x + Math.sin(a) * (rx + r), y, cz + C * ((C > 0 ? rf : rb) + r)]; };
  const legOn = (p: P3): Weigh => { const t = ramp(kn.y + 0.065, kn.y - 0.055, p[1]), c = 0.6 * ramp(0.86, 0.98, p[1]), h = 0.35 * ramp(0.2, 0.11, p[1]); return four([['pelvis', c], ['thigh_l', (1 - t) * (1 - c)], ['calf_l', t * (1 - h)], ['foot_l', t * h]]); };
  drape(f, slacks, { u: 28, v: 54, at: (u, v) => pant(u, v), keep: (u, v) => 1 - v - 0.008 * n1(u * 44, 2) ** 2, weigh: legOn, tone: (u, v) => 0.86 + 0.16 * (n2(u * 12, v * 16, 5) - 0.5) - 0.18 * ramp(0.2, -0.6, rise(PI + u * TAU, v) / 0.005) });
  drape(f, slacks, { u: 28, v: 4, at: (u, v) => pant(u, mix(0.955, 0.995, v), v < 0.1 || v > 0.9 ? -0.002 : 0.0035), keep: () => 1, weigh: legOn, tone: () => 0.8 });
  K.boot({ mat: boot, second: boot, sole: seam, shaft: 0.075, k: 0.98 }); for (let i = 0; i < 4; i++) f.part(sweep([[hip.x - 0.022, 0.088 - i * 0.0085, 0.028 + i * 0.022], [hip.x, 0.104 - i * 0.0098, 0.03 + i * 0.022], [hip.x + 0.022, 0.088 - i * 0.0085, 0.028 + i * 0.022]], [[0.0026, 0.0022]], { seg: 6, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), wool, 'foot_l', undefined, 0.6);
  f.mirror(mk); 
}

/* ───────────── 소리 고리 · 소리 물결 ───────────── */
const premul = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
/** 짙은 것에서 밝은 것까지 보랏빛 셋 */
const COLORS = 'const vec3 DEEP=vec3(.36,.17,1.),VIO=vec3(.52,.34,1.),PALE=vec3(.80,.68,1.);';
/** 오른쪽 귀에서 번지는 겹겹의 소리 고리. 늘 화면을 보고, 초상처럼 머리 뒤로 반쯤 가려진다 */
function auraMat(U: Hum & { uTime: { value: number }; uMelt: { value: number } }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ ...premul, uniforms: { uT: U.uTime, uMelt: U.uMelt, uGone: U.uGone, uVoice: U.uVoice }, vertexShader: 'varying vec2 q; void main(){ q=position.xy*.36; vec4 e=modelViewMatrix*vec4(0.,0.,0.,1.); float k=length(modelViewMatrix[0].xyz); e.xy+=q*k; e.z-=.24*k; gl_Position=projectionMatrix*e; }',
    fragmentShader: `varying vec2 q; uniform float uT,uMelt,uGone,uVoice; ${COLORS} ${NOISE}
void main(){ float r=length(q),an=atan(q.y,q.x); if(r>.36) discard; float px=max(fwidth(r),.0005),far=smoothstep(.004,.014,px),a=0.,g=0.,R0=.262+.05*uVoice; float d=r+.0012*sin(an*5.+uT*2.)+.004*uVoice*sin(an*24.-uT*30.);
 for(int i=0;i<6;i++){ float f=fract(float(i)/6.+uT*.085*(1.+uVoice)),R=.02+R0*pow(f,.82),w=max(.0012-.0004*f,px*.95),k=smoothstep(0.,.12,f)*smoothstep(1.,.72,f)*(1.15-.45*f)*(mod(float(i),2.)>.5?1.-far:1.)*(1.-far*smoothstep(.5,.1,f)); a+=exp(-pow((d-R)/w,2.))*k*min(1.,.0026/w+.62); g+=exp(-pow((d-R)/.0085,2.))*k*.1; }
 float brk=.55+.6*smoothstep(.3,.6,vn(vec3(cos(an)*2.4,sin(an)*2.4,uT*.35+r*9.))); float core=exp(-r*r*5200.)*1.3+exp(-r*r*700.)*.22; float live=(1.-uMelt)*(1.-uGone)*(1.+.5*uVoice); a*=brk; core*=1.-.8*far; g*=1.-.7*far; vec3 c=mix(DEEP,mix(PALE,VIO,.75*far),clamp(a*.55+core,0.,1.))*(a*.95+core)+VIO*g; float al=clamp((a+core)*.75+g*.5,0.,1.)*live; if(al<.004) discard; gl_FragColor=vec4(c*live,1.); ${OUT} gl_FragColor.a=al; }` });
}
/** 공중에 번지는 소리 물결 한 장: 겹친 고리가 한쪽 눈높이에서 뾰족하게 떨린다. 자리마다 크기·짙기·흐름(0~1)·돎 */
function waveMat(tint: THREE.ColorRepresentation = 0xa27bff): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ ...premul, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(tint) }, uTint: { value: 0 } }, vertexShader: 'attribute vec3 iP; attribute vec4 iK; varying vec2 q; varying vec3 k; void main(){ q=position.xy; k=iK.yzw; vec4 e=modelViewMatrix*vec4(iP,1.); e.xy+=position.xy*iK.x*length(modelViewMatrix[0].xyz); gl_Position=projectionMatrix*e; }',
    fragmentShader: `varying vec2 q; varying vec3 k; uniform float uT,uTint; uniform vec3 uC; ${COLORS} ${NOISE}
void main(){ float r=length(q),an=atan(q.y,q.x); if(r>1.||k.x<.004) discard; float z=exp(-pow(q.y*9.,2.))*(1.-abs(fract(q.y*9.+.5)-.5)*2.)*.1*(.6+.4*sin(uT*30.)); float d=r-z*sign(1.)-.0022*sin(an*9.+uT*6.); float a=0.,pw=max(fwidth(r),.002); for(int i=0;i<4;i++){ float R=.86-.13*float(i),w=max(.006-.0008*float(i),pw*.75); a+=exp(-pow((d-R)/w,2.))*(1.-.22*float(i))+.13*exp(-pow((d-R)/.045,2.)); }
 a*=smoothstep(1.,.93,r)*(.7+.6*fbm(vec3(q*4.,uT*.7+k.y*9.))); vec3 c=mix(DEEP,mix(PALE,VIO,smoothstep(-.3,.6,q.y)),smoothstep(-.35,.35,q.x)); c=mix(c,uC,uTint); a=clamp(a*k.x,0.,1.); gl_FragColor=vec4(c*a*.85,1.); ${OUT} gl_FragColor.a=a*.7; }` });
}

/* ───────────── 분신의 몸 (값싼 복사본) ───────────── */
/** 뼈마디 열: 0 몸통 · 1 머리 · 2·3 왼팔 · 4·5 오른팔 · 6·7 왼다리 · 8·9 오른다리. 마디마다 [밑, 끝] */
const SEG: Array<[P3, P3]> = [[[0, 0.94, 0], [0, 1.46, 0]], [[0, 1.52, 0.01], [0, 1.76, 0.02]], [[0.172, 1.41, 0], [0.215, 1.15, 0.01]], [[0.215, 1.15, 0.01], [0.235, 0.9, 0.05]], [[-0.172, 1.41, 0], [-0.215, 1.15, 0.01]], [[-0.215, 1.15, 0.01], [-0.235, 0.9, 0.05]], [[0.09, 0.91, 0], [0.098, 0.5, 0.01]], [[0.098, 0.5, 0.01], [0.1, 0.09, -0.02]], [[-0.09, 0.91, 0], [-0.098, 0.5, 0.01]], [[-0.098, 0.5, 0.01], [-0.1, 0.09, -0.02]]];
const PARENT = [-1, 0, 0, 2, 0, 4, 0, 6, 0, 8];
const copyGeo = once(() => {
  const pos: number[] = [], nor: number[] = [], bw: number[] = [], O = (n = 16): P2[] => Array.from({ length: n }, (_, i): P2 => [Math.cos(i / n * TAU), Math.sin(i / n * TAU)]);
  const put = (g0: THREE.BufferGeometry, w: (p: P3) => [number, number, number]) => { const h = new THREE.BufferGeometry(); h.setAttribute('position', g0.attributes.position); if (g0.index) h.setIndex(g0.index); const k = mergeVertices(h, 1e-4); k.computeVertexNormals(); const g = k.toNonIndexed(), s = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < s.count; i++) { const p: P3 = [s.getX(i), s.getY(i), s.getZ(i)]; pos.push(...p); nor.push(n.getX(i), n.getY(i), n.getZ(i)); bw.push(...w(p)); } }, one = (b: number) => (): [number, number, number] => [b, b, 0], tube = (p: P3[], s: P2[], seg = 16, up: P3 = [0, 0, 1]) => sweep(p, s, { seg, up, sec: O(), crease: 3 });
  const shell = (T: number[][], N: number, R: number, wob: (a: number, v: number) => number): THREE.BufferGeometry => { const P: number[] = [], ix: number[] = []; for (let r = 0; r <= R; r++) for (let c = 0; c <= N; c++) { const v = r / R, a = c / N * TAU, [y, rx, rf, rb] = track(T, v), C = Math.cos(a), k = 1 + wob(a, v); P.push(Math.sin(a) * rx * k, y - 0.02 * n1(a * 3, 4) * ramp(0.7, 1, v), C * (C > 0 ? rf : rb) * k); if (r < R && c < N) { const o = r * (N + 1) + c; ix.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); return g; };
  // 매끈한 머리와 목, 깃, 재킷
  put(shell([[0, 1.788, 0.003, 0.003, 0.003], [0.1, 1.775, 0.045, 0.05, 0.05], [0.26, 1.72, 0.074, 0.088, 0.088], [0.42, 1.66, 0.079, 0.095, 0.094], [0.6, 1.58, 0.068, 0.085, 0.076], [0.74, 1.525, 0.053, 0.06, 0.058], [0.87, 1.475, 0.052, 0.05, 0.056], [1, 1.43, 0.075, 0.066, 0.07]], 36, 30, () => 0), (p) => [1, 0, ramp(1.53, 1.45, p[1])]);
  put(shell([[0, 1.45, 0.07, 0.062, 0.07], [0.12, 1.5, 0.088, 0.082, 0.092], [0.24, 1.505, 0.104, 0.1, 0.106], [0.42, 1.47, 0.135, 0.125, 0.125], [0.7, 1.425, 0.165, 0.145, 0.14], [0.78, 1.418, 0.166, 0.144, 0.14], [1, 1.43, 0.14, 0.12, 0.12]], 44, 18, (a, v) => (0.03 * n1(a * 14, 3) + 0.1 * bell(0, 0.5, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) - 0.5)) * ramp(0.3, 0.6, v)), one(0));
  put(shell([[0, 1.45, 0.08, 0.07, 0.08], [0.1, 1.43, 0.15, 0.115, 0.125], [0.2, 1.37, 0.182, 0.135, 0.145], [0.36, 1.24, 0.176, 0.146, 0.138], [0.56, 1.08, 0.162, 0.142, 0.122], [0.76, 0.95, 0.172, 0.146, 0.136], [1, 0.8, 0.186, 0.158, 0.154]], 52, 36, (a, v) => 0.02 * Math.sin(a * 7 + 1.4) * ramp(0.7, 1, v) + 0.02 * Math.sin(v * 46 + Math.cos(a) * 3) * bell(0.6, 0.15, v)), (p) => { const l = p[0] > 0 ? 6 : 8; return [0, l, 0.5 * ramp(0.95, 0.8, p[1]) * ramp(0.0, 0.12, Math.abs(p[0]))]; });
  for (const s of [1, -1]) { const a = s > 0 ? 2 : 4, l = s > 0 ? 6 : 8; put(tube([[s * 0.1, 1.42, 0], [s * 0.172, 1.405, 0], [s * 0.198, 1.27, 0.005], [s * 0.215, 1.15, 0.01], [s * 0.226, 1.03, 0.03], [s * 0.233, 0.92, 0.048]], [[0.05, 0.055], [0.066, 0.07], [0.058, 0.062], [0.054, 0.058], [0.05, 0.055], [0.046, 0.052]], 22), (p) => [a, a + 1, ramp(1.19, 1.11, p[1])]); put(tube([[s * 0.233, 0.95, 0.045], [s * 0.236, 0.89, 0.053], [s * 0.238, 0.83, 0.065], [s * 0.238, 0.765, 0.085]], [[0.022, 0.026], [0.02, 0.036], [0.017, 0.038], [0.006, 0.014]], 10), one(a + 1));
    put(tube([[s * 0.085, 0.94, 0], [s * 0.094, 0.74, 0.008], [s * 0.098, 0.5, 0.014], [s * 0.1, 0.34, -0.012], [s * 0.1, 0.1, -0.018]], [[0.085, 0.09], [0.078, 0.086], [0.06, 0.066], [0.058, 0.07], [0.056, 0.062]], 22), (p) => [l, l + 1, ramp(0.56, 0.44, p[1])]); put(tube([[s * 0.1, 0.06, -0.06], [s * 0.102, 0.05, 0.02], [s * 0.104, 0.028, 0.12], [s * 0.104, 0.02, 0.17]], [[0.038, 0.04], [0.045, 0.046], [0.046, 0.03], [0.018, 0.014]], 10, [0, 1, 0]), one(l + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(bw, 3)); return g;
});
const COPY_VS = 'attribute vec3 aB; uniform mat4 uB[10]; varying vec3 b,n,e; void main(){ b=position; mat4 m=uB[int(aB.x+.5)]*(1.-aB.z)+uB[int(aB.y+.5)]*aB.z; vec4 q=modelViewMatrix*vec4((m*vec4(position,1.)).xyz,1.); e=-q.xyz; n=normalMatrix*mat3(m)*normal; gl_Position=projectionMatrix*q; }';
const COPY_CUT = `uniform float uT,uShow,uFade; varying vec3 b,n,e; ${NOISE} float gone(vec3 b){ vec3 k=vec3(b.x*9.,b.y*5.-uT*.35,b.z*9.); return fbm(k)+.12*(vn(k*5.)-.5)+.1-smoothstep(.5,0.,b.y)*.55-(1.-uShow)*1.1-uFade*1.15; }`;
type CopyU = { uB: { value: THREE.Matrix4[] }; uT: { value: number }; uShow: { value: number }; uFade: { value: number }; uC: { value: THREE.Color }; uTint: { value: number }; uHit: { value: number }; uK: { value: number } };
const copyU = (tint: THREE.ColorRepresentation, k: number): CopyU => ({ uB: { value: SEG.map(() => new THREE.Matrix4()) }, uT: { value: 0 }, uShow: { value: 1 }, uFade: { value: 0 }, uC: { value: new THREE.Color(tint) }, uTint: { value: k }, uHit: { value: 0 }, uK: { value: 0 } });
const copyMat = (U: CopyU) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: COPY_VS, fragmentShader: `${COPY_CUT} ${SPIRIT} uniform vec3 uC; uniform float uTint,uHit;
void main(){ float g=gone(b); if(g<0.) discard; vec3 N=normalize(n),E=normalize(e); if(dot(N,E)<0.) N=-N; float ed=smoothstep(.09,0.,g); vec4 o=spirit(b,N,E,uT,.3); float fr=pow(1.-abs(dot(N,E)),2.); o.rgb+=uC*fr*uTint+vec3(.7,.5,1.)*(ed*.5+uHit*.5*fr);
 o.rgb+=vec3(.6,.4,1.)*exp(-dot(b-vec3(-.08,1.66,.015),b-vec3(-.08,1.66,.015))*420.)*.9;
 gl_FragColor=vec4(o.rgb,(.42+.45*fr+.5*clamp(o.b-.35,0.,1.))*(1.-uFade)*mix(1.,.55,smoothstep(.62,-.12,b.y))); ${OUT} }` });
/** 잔상: 가장자리 빛만 남긴 한 겹. 본체보다 조금 뒤에 그려 재킷을 물들이지 않는다 */
const trailMat = (U: CopyU) => new THREE.ShaderMaterial({ ...premul, uniforms: U, vertexShader: COPY_VS.replace('*q; }', '*(q+vec4(normalize(q.xyz)*.5*length(modelViewMatrix[1].xyz),0.)); }'), fragmentShader: `${COPY_CUT} uniform vec3 uC; uniform float uK; void main(){ if(gone(b)<0.) discard; float d=dot(normalize(n),normalize(e)); if(d<0.) discard; float f=1.-d; float a=(pow(f,2.8)*.9+.03+.14*pow(clamp(1.-abs(fbm(vec3(b.x*11.,b.y*7.-uT*.5,b.z*11.))*2.-.98),0.,1.),8.))*uK; gl_FragColor=vec4(uC*a*.95,1.); ${OUT} gl_FragColor.a=a*.7; }` });
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4();
const frame = (a: THREE.Vector3, b: THREE.Vector3, f: THREE.Vector3, len: number, out: THREE.Matrix4) => { _y.copy(b).sub(a); const L = _y.length() || 1; _y.multiplyScalar(1 / L); _x.crossVectors(_y, f).normalize(); _z.crossVectors(_x, _y); return out.makeBasis(_x, _y.multiplyScalar(len > 0 ? L / len : 1), _z).setPosition(a); };
const SEG0 = once(() => SEG.map(([a, b]) => { const A = V(a), B = V(b); return { a: A, b: B, len: A.distanceTo(B), inv: frame(A, B, V([0, 0, 1]), 0, new THREE.Matrix4()).invert() }; }));
/** 분신의 자세: 서기 · 걷기(ph 라디안, 한 바퀴 약 1.5 m) · 치기 0~1 */
function posed(B: THREE.Matrix4[], t: number, ph: number, go: number, strike: number, still: number): void {
  const s1 = hump(0, 0.24, 0.32, 0.45, strike), s2 = hump(0.34, 0.45, 0.62, 1, strike), w = Math.sin(ph), e = new THREE.Euler(), q = new THREE.Quaternion(), one = V([1, 1, 1]), kn = (a: number) => Math.max(0, a), bob = Math.sin(t * 1.5);
  const R: P3[] = [[0.1 * go - 0.1 * s1 + 0.16 * s2, -0.35 * s1 + 0.4 * s2 + 0.09 * w * go, 0.015 * bob], [-0.04 - 0.08 * go, 0.25 * s1 - 0.3 * s2, 0.03 * Math.sin(t * 0.9)], [-0.12 - 0.5 * w * go - 0.1 * s1 - 0.55 * still, 0, 0.12 + 0.3 * still], [-0.3 - 0.35 * go - 0.5 * still, 0, 0], [-0.12 + 0.5 * w * go - 0.75 * s1 - 1.45 * s2 - 0.55 * still, 0, -0.12 - 0.15 * s1 - 0.3 * still], [-0.3 - 0.35 * go - 1.5 * s1 - 0.02 * s2 - 0.5 * still, 0, 0], [-0.62 * w * go * 0.9 - 0.32 * s2, 0, 0.02], [0.05 + 0.75 * kn(Math.cos(ph)) * go + 0.3 * s2, 0, 0], [0.62 * w * go * 0.9 + 0.24 * s2, 0, -0.02], [0.05 + 0.75 * kn(-Math.cos(ph)) * go + 0.06 * s2, 0, 0]];
  for (let i = 0; i < 10; i++) { const a = SEG0()[i].a, L = B[i]; L.compose(a, q.setFromEuler(e.set(...R[i], 'YXZ')), one).multiply(_m.makeTranslation(-a.x, -a.y, -a.z)); if (i === 0) L.premultiply(_n.makeTranslation(0, 0.012 * bob + 0.02 * Math.cos(ph * 2) * go - 0.03 * s2, 0.12 * s2 - 0.04 * s1)); else { L.premultiply(B[PARENT[i]]); } }
}
/**
 * 분신: 리엔의 몸을 값싸게 옮긴 것 (키 1.79 m, 앞 +z, 세모 약 1만, 그리기 2번). 모양은 여럿이 나눠 쓴다.
 * update(t 초, show 0~1 나타남, fade 0~1 흩어짐, walk 걸음의 흐름(라디안, 한 바퀴 2π 에 약 1.5 m), go 0~1 걷는 정도, strike 0~1 손바닥 뻗기 한 번(0.45 에 맞는다), still 0~1 두 팔을 벌려 노래하는 자세)
 */
export function double(tint: THREE.ColorRepresentation = 0xb9a6ff, scale = 1): Prop<[t: number, show: number, fade?: number, walk?: number, go?: number, strike?: number, still?: number]> {
  const root = new THREE.Group(), U = copyU(tint, 0.35), mat = copyMat(U), pre = new THREE.ShaderMaterial({ colorWrite: false, uniforms: U, vertexShader: COPY_VS, fragmentShader: `${COPY_CUT} void main(){ if(gone(b)<0.) discard; gl_FragColor=vec4(0.); }` }), a = new THREE.Mesh(copyGeo(), pre), o = new THREE.Mesh(copyGeo(), mat); root.scale.setScalar(scale); a.renderOrder = 3; o.renderOrder = 4; for (const x of [a, o]) { x.frustumCulled = false; root.add(x); }
  return { root, update(t, show, fade = 0, walk = 0, go = 0, strike = 0, still = 0) { root.visible = show > 0.004 && fade < 0.996; if (!root.visible) return; U.uT.value = t; U.uShow.value = show; U.uFade.value = fade; U.uHit.value = hump(0.36, 0.45, 0.5, 0.8, strike); posed(U.uB.value, t, walk, go, strike, still); }, dispose() { root.removeFromParent(); mat.dispose(); pre.dispose(); } };
}
/** 소리 물결: 공중에 번지는 겹고리와 땅에 퍼지는 고리 (가장 넓을 때 반지름 1.2 m, 뿌리는 땅). update(t 초, burst 0~1 한 번 울림). 그리기 2번 */
export function chime(tint: THREE.ColorRepresentation = 0xa27bff, scale = 1): Prop<[t: number, burst: number]> {
  const root = new THREE.Group(), m = waveMat(tint), g = waveMat(tint), C = new Cards(3, m, 6), G = new Cards(1, g, 4), v = V([0, 0.95, 0]); m.uniforms.uTint.value = 0.25; g.uniforms.uTint.value = 0.55; g.vertexShader = g.vertexShader.replace('e.xy+=position.xy*iK.x*length(modelViewMatrix[0].xyz);', 'e+=modelViewMatrix*vec4(position.x*iK.x,0.,position.y*iK.x,0.);'); root.scale.setScalar(scale); root.add(C.mesh, G.mesh);
  return { root, update(t, burst) { root.visible = burst > 0.002 && burst < 0.998; if (!root.visible) return; m.uniforms.uT.value = g.uniforms.uT.value = t; for (let i = 0; i < 3; i++) { const u = Math.min(1, Math.max(0, (burst - i * 0.14) / 0.72)), e = 1 - (1 - u) ** 2.4; C.put(i, v, 0.15 + 1.05 * e, u <= 0 ? 0 : (1 - i * 0.22) * ramp(0, 0.06, u) * (1 - u) ** 1.2, i * 0.3, 0); } C.push(); const u = 1 - (1 - burst) ** 2.2; G.put(0, V([0, 0.035, 0]), 0.2 + 1.25 * u, 0.9 * (1 - burst) ** 1.3, 0.2, 0); G.push(); }, dispose() { root.removeFromParent(); m.dispose(); g.dispose(); C.dispose(); G.dispose(); } };
}

/* ───────────── 따로 움직이는 것 ───────────── */
interface Look2 { /** 목소리(윤곽의 떨림) · 좌우로 갈라짐 · 두 손의 물결 · 앞으로 나가는 물결 · 온몸에서 번지는 고리 · 발이 뜨는 정도 */ voice: number; split: number; handL: number; handR: number; out: number; halo: number; free: number; /** 어느 손에서 나가나: 1 왼손 · -1 오른손 · 0 가슴 */ from: number }
interface Play2 { hand?: (t: number, A: Arms) => void; look?: (t: number, L: Look2) => void }
const PLAYS = new WeakMap<Act, Play2>(), play = (a: Act, s: Play2): Act => { PLAYS.set(a, s); return a; };
const LAG = [0.09, 0.19, 0.31], SIDE = 2, WAVES = 7;
function echoGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const root = doll.root, live = doll.live, arms = new Arms(doll, fig), feet = new Feet(doll, fig), pace = new Pace(), U: Hum = { uGone: { value: 0 }, uVoice: { value: 0 } }, skin = doll.mesh.material as THREE.MeshStandardMaterial[]; live.uRimK.value = 0.09; live.uRim.value.set(0x8f7cff);
  const hd = fig.at('Head'), ear = V([-0.079, hd.y + 0.118, hd.z + 0.004]); for (const q of skin) if (q.color.getHex() === SOUL) soul(q, U, ear);
  const am = auraMat({ ...U, uTime: live.uTime, uMelt: live.uMelt }), aura = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), am), wm = waveMat(), waves = new Cards(WAVES, wm, 6); aura.frustumCulled = false; aura.renderOrder = 5; root.add(aura, waves.mesh);
  const T0 = Array.from({ length: LAG.length + SIDE }, (_, i) => { const u = copyU([0x8a5cff, 0x7a48ff, 0x6a3cf0, 0xa27bff, 0x8a5cff][i], 0), m = trailMat(u), o = new THREE.Mesh(copyGeo(), m); o.frustumCulled = false; o.renderOrder = 1; o.visible = false; root.add(o); return { u, m, o }; });
  skin[0]?.addEventListener('dispose', () => { for (const q of [am, wm, ...T0.map((x) => x.m)]) q.dispose(); aura.geometry.dispose(); waves.dispose(); });
  const id = (n: string) => doll.bones[fig.id(n)], J = ([['pelvis', 'neck_01'], ['Head', 'Head'], ['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r'], ['thigh_l', 'calf_l'], ['calf_l', 'foot_l'], ['thigh_r', 'calf_r'], ['calf_r', 'foot_r']] as Array<[string, string]>).map(([a, b]) => [id(a), id(b)] as const);
  /** 지나온 자세: 1/30초마다 열 마디의 전체 좌표를 적어 둔다 */
  const HIST = 14, past = Array.from({ length: HIST }, () => ({ t: -9, m: SEG.map(() => new THREE.Matrix4()) })); let at0 = 0, lastRec = -9; const pa = V(), pb = V(), fw = V(), sl = V(), sr = V(), inv = new THREE.Matrix4(), rest = V([ear.x, ear.y - hd.y, ear.z - hd.z]);
  const now = SEG.map(() => new THREE.Matrix4()), P = (o: THREE.Object3D, v: THREE.Vector3) => v.setFromMatrixPosition(o.matrixWorld), measure = (out: THREE.Matrix4[]) => { P(J[2][0], sl); P(J[4][0], sr); P(J[0][0], pa); P(J[0][1], pb); fw.copy(sl).sub(sr).cross(pb.sub(pa)).normalize(); const K = root.scale.x || 1; SEG0().forEach((s, i) => { P(J[i][0], pa); if (i === 1) { pb.set(0, 0.24, 0.0).applyMatrix4(J[1][0].matrixWorld); pa.lerp(pb, 0.0); } else P(J[i][1], pb); if (i === 1) { J[1][0].getWorldQuaternion(q0).multiply(headQ); pb.set(0, 0.24 * K, 0).applyQuaternion(q0).add(pa); } if (i === 0) { pa.y -= 0.0; } frame(pa, pb, fw, s.len, out[i]); const e = out[i].elements; for (const c of [0, 1, 2, 8, 9, 10]) e[c] *= K; out[i].multiply(s.inv); }); }, q0 = new THREE.Quaternion(), headQ = fig.at('Head') && new THREE.Quaternion().setFromRotationMatrix(fig.inv[fig.id('Head')].clone());
  const L: Look2 = { voice: 0, split: 0, handL: 0, handR: 0, out: 0, halo: 0, free: 0, from: 0 }, D: Look2 = { ...L }, KEYS = Object.keys(L) as Array<keyof Look2>, hl = V(), hr = V(), v = V(), hb = id('Head'); let T = Math.random() * 30;
  return (act, at, dead, dt) => {
    T += dt; const F = act && dead < 0 ? PLAYS.get(act) : dead >= 0 ? PLAYS.get(fade) : undefined, t = dead >= 0 ? dead : at, speed = pace.step(root, dt), go = ramp(0.25, 1.2, speed), b = Math.sin(T * 1.25), melt = Math.min(1, live.uMelt.value), k = root.scale.x || 1;
    for (const x of KEYS) D[x] = 0; F?.look?.(t, D); { const r = 1 - Math.exp(-dt * (F ? 40 : 6)); for (const x of KEYS) L[x] += (D[x] - L[x]) * r; L.from = D.from; } U.uGone.value = dead >= 0 ? 0.84 * ramp(0.7, 1.75, dead) : 0; U.uVoice.value = L.voice; doll.mesh.castShadow = melt < 0.45;
    const sw = act?.sway?.(at); feet.ground = root.position.y - (sw?.up ?? 0) * k; feet.step(dt, act && dead < 0 ? (1 - go) * (1 - Math.min(1, L.free)) : 0);
    // 두 손은 몸 곁에서 조금 벌어져 물속처럼 떠 있다. 달리면 뒤로 흐른다
    arms.begin(); const kk = 1; arms.put(1, [0.29, 0.99 + 0.012 * b, 0.12], [0.18, -0.82, 0.45], [-0.62, -0.05, 0.6], kk); arms.put(0, [-0.29, 0.99 - 0.012 * b, 0.12], [-0.18, -0.82, 0.45], [0.62, -0.05, 0.6], kk); arms.put(1, [0.31, 1.05 + 0.03 * Math.sin(T * 5), -0.13], [0.4, -0.75, -0.5], [-0.45, 0.2, 0.85], 0.85 * go); arms.put(0, [-0.31, 1.05 - 0.03 * Math.sin(T * 5), -0.13], [-0.4, -0.75, -0.5], [0.45, 0.2, 0.85], 0.85 * go); F?.hand?.(t, arms); arms.step(dt, F ? 46 : 8); doll.grasp?.(-0.55);
    root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert(); measure(now); if (T - lastRec > 1 / 30) { at0 = (at0 + 1) % HIST; past[at0].t = T; now.forEach((m, i) => past[at0].m[i].copy(m)); lastRec = T; }
    // 잔상: 빠르게 움직일수록 또렷하다. 좌우 어긋남은 스킬 때 크게 벌어진다
    const quick = Math.max(0.8 * ramp(0.5, 2.6, speed), Math.min(1, L.voice * 0.8)), alive = (1 - melt) * (dead >= 0 ? ramp(1.9, 1.0, dead) : 1); T0.forEach((g, i) => { let src = now, a = 0; if (i < LAG.length) { let best = 9; for (const h of past) { const d = Math.abs(T - LAG[i] - h.t); if (d < best) { best = d; src = h.m; } } a = best < 0.08 ? quick * [0.75, 0.5, 0.3][i] : 0; } else a = 0.8 * Math.min(1, L.split * 2.4) * (1 - 0.35 * Math.min(1, L.split)); a *= alive; g.o.visible = a > 0.012; if (!g.o.visible) return; g.u.uK.value = a; g.u.uT.value = T + i * 3; const s = i < LAG.length ? 0 : i === LAG.length ? -1 : 1, off = s * (0.028 + 0.004 * Math.sin(T * 9 + i) + 0.62 * L.split); src.forEach((m, j) => { const o = g.u.uB.value[j]; o.multiplyMatrices(inv, m); o.elements[12] += off; o.elements[14] -= Math.abs(s) * 0.02; }); });
    // 소리 고리: 오른쪽 귀
    v.copy(rest); hb.getWorldQuaternion(q0).multiply(headQ!); v.multiplyScalar(k).applyQuaternion(q0).add(P(hb, pa)).applyMatrix4(inv); aura.position.copy(v); aura.visible = melt < 0.98 && U.uGone.value < 0.8;
    // 소리 물결: 두 손에 맺힌 것 · 앞으로 나가는 것 · 온몸에서 번지는 것
    arms.wrist(0, hr); arms.wrist(1, hl); wm.uniforms.uT.value = T; const vis = 1 - melt; v.copy(hr); v.y -= 0.02; v.z += 0.09; waves.put(0, v, 0.05 + 0.12 * L.handR, 0.5 * L.handR * vis, 0.1, 0); v.copy(hl); v.y -= 0.02; v.z += 0.09; waves.put(1, v, 0.05 + 0.12 * L.handL, 0.5 * L.handL * vis, 0.5, 0); for (let i = 0; i < 2; i++) { const u = Math.min(1, Math.max(0, L.out - i * 0.18) / 0.82), e = 1 - (1 - u) ** 2; if (L.from) v.copy(L.from > 0 ? hl : hr); else v.set(0, 1.28, 0.4); v.z += 0.12 + 0.95 * e; waves.put(2 + i, v, 0.09 + 0.24 * e, u <= 0 ? 0 : (1 - u) ** 1.1 * vis, 0.3 * i, 0); } for (let i = 0; i < 3; i++) { const u = (T * 0.9 + i / 3) % 1; v.set(0, 1.25, 0); waves.put(4 + i, v, 0.3 + 0.75 * u, 0.6 * L.halo * ramp(0, 0.15, u) * (1 - u) ** 1.2 * vis, i * 0.4, 0); } waves.push(); waves.mesh.visible = vis > 0.02 && L.handL + L.handR + L.halo + (L.out > 0 && L.out < 0.998 ? 1 : 0) > 0.01;
  };
}

/* ───────────── 동작 ───────────── */
type Bend = ReturnType<NonNullable<Act['bend']>>;
/** 울림 밀기: 오른손바닥을 가슴에서 앞으로 밀어 0.28초에 소리 물결을 보낸다 */
const HIT = 0.28;
const push: Act = play({ keys: [[0, 'idle', 0.2], [0.82, 'idle', 1.0]], hit: HIT, heat: (t) => 1 + 0.8 * bell(HIT, 0.09, t), sway: (t) => { const a = hump(0, 0.15, 0.19, HIT, t), b = hump(0.17, HIT + 0.02, 0.44, 0.78, t); return { fwd: -0.05 * a + 0.12 * b, yaw: -0.16 * a + 0.16 * b, up: 0.02 * a - 0.03 * b }; }, bend: (t) => { const a = hump(0, 0.15, 0.19, HIT + 0.01, t), b = hump(0.17, HIT + 0.02, 0.46, 0.8, t); return { spine_01: [0.03 * b, 0, 0], spine_02: [-0.03 * a + 0.06 * b, -0.14 * a + 0.16 * b, 0], spine_03: [-0.04 * a + 0.06 * b, -0.18 * a + 0.22 * b, 0.03 * a], Head: [-0.04 * b, 0.3 * a - 0.36 * b, 0.07 * b] } as Bend; } },
  { hand: (t, A) => { const a = hump(0, 0.14, 0.19, 0.26, t), b = hump(0.17, HIT, 0.42, 0.8, t); A.put(0, [-0.14, 1.27, 0.17], [0.1, 0.95, 0.15], [0.1, -0.1, 0.98], a); A.put(0, [-0.09, 1.33, 0.55], [0.1, 0.92, 0.35], [0, -0.3, 0.95], b); A.put(1, [0.32, 1.06, -0.06], [0.3, -0.7, -0.35], [-0.4, 0.1, 0.9], b); }, look: (t, L) => { L.voice = hump(0.1, HIT, 0.34, 0.6, t); L.handR = hump(0, 0.18, 0.26, 0.4, t); L.out = t > HIT ? Math.min(0.999, (t - HIT) / 0.4) : 0; L.from = -1; } });
/** 메아리 떨치기: 왼손을 오른어깨에서 바깥으로 떨쳐 0.30초에 보낸다. 몸이 반 바퀴 뒤따라 돈다 */
const HIT2 = 0.3;
const flick: Act = play({ keys: [[0, 'idle', 1.1], [0.9, 'idle', 1.95]], hit: HIT2, heat: (t) => 1 + 0.8 * bell(HIT2, 0.09, t), sway: (t) => { const a = hump(0, 0.16, 0.2, HIT2, t), b = hump(0.18, HIT2 + 0.02, 0.48, 0.86, t); return { fwd: -0.03 * a + 0.1 * b, yaw: -0.24 * a + 0.26 * b, up: -0.02 * a }; }, bend: (t) => { const a = hump(0, 0.16, 0.2, HIT2 + 0.01, t), b = hump(0.18, HIT2 + 0.02, 0.5, 0.88, t); return { spine_02: [0.04 * a, -0.16 * a + 0.12 * b, 0], spine_03: [0.05 * a, -0.2 * a + 0.14 * b, 0.05 * b], Head: [0, 0.34 * a - 0.32 * b, -0.06 * b] } as Bend; } },
  { hand: (t, A) => { const a = hump(0, 0.15, 0.2, 0.27, t), b = hump(0.18, HIT2 + 0.01, 0.46, 0.88, t); A.put(1, [-0.08, 1.3, 0.24], [-0.75, 0.55, 0.2], [0.1, 0.2, -0.95], a); A.put(1, [0.2, 1.36, 0.53], [0.25, 0.75, 0.6], [0.1, -0.55, 0.82], b); A.put(0, [-0.33, 1.1, 0.0], [-0.45, -0.6, 0.3], [0.3, 0.3, 0.9], b); }, look: (t, L) => { L.voice = hump(0.1, HIT2, 0.36, 0.62, t); L.handL = hump(0, 0.18, 0.28, 0.42, t); L.out = t > HIT2 ? Math.min(0.999, (t - HIT2) / 0.4) : 0; L.from = 1; } });
/** 공명 파열: 두 손을 가슴 앞에서 모아 울림을 가두고 0.40초에 좌우로 터뜨린다 */
export const BURST_AT = 0.4;
const burst: Act = play({ keys: [[0, 'idle', 0], [1.15, 'idle', 1.1]], heat: (t) => 1 + 1.4 * bell(BURST_AT, 0.12, t), sway: (t) => { const a = hump(0, 0.26, 0.33, BURST_AT, t), b = hump(0.34, BURST_AT + 0.02, 0.66, 1.1, t); return { up: -0.05 * a + 0.03 * b, fwd: -0.04 * a + 0.08 * b }; }, bend: (t) => { const a = hump(0, 0.26, 0.33, BURST_AT, t), b = hump(0.34, BURST_AT + 0.02, 0.68, 1.12, t); return { ...squat(0.16 * a, 0.16 * a), spine_01: [0.06 * a, 0, 0], spine_02: [0.1 * a - 0.08 * b, 0, 0], spine_03: [0.1 * a - 0.12 * b, 0, 0], Head: [0.14 * a - 0.08 * b, 0, 0] } as Bend; } },
  { hand: (t, A) => { const a = hump(0, 0.24, 0.35, 0.42, t), b = hump(0.35, BURST_AT + 0.02, 0.66, 1.12, t), j = 0.006 * Math.sin(t * 90) * a; for (const [i, s] of [[1, 1], [0, -1]] as const) { A.put(i, [s * (0.105 + j), 1.24 + j, 0.36], [s * 0.1, 0.8, 0.55], [-s * 0.96, 0.05, 0.1], a); A.put(i, [s * 0.44, 1.34, 0.36], [s * 0.45, 0.7, 0.5], [s * 0.15, -0.45, 0.9], b); } }, look: (t, L) => { L.voice = hump(0.05, 0.36, 0.5, 0.95, t); L.handL = L.handR = 0.8 * hump(0, 0.3, 0.38, 0.6, t); L.out = t > BURST_AT ? Math.min(0.999, (t - BURST_AT) / 0.5) : 0; L.split = 0.12 * bell(BURST_AT + 0.05, 0.1, t); } });
/** 침묵의 막: 오른손 끝을 입가에 대어 소리를 죽이고, 0.50초에 왼손으로 앞을 둥글게 쓸어 막을 편다 */
export const HUSH_AT = 0.5;
const hush: Act = play({ keys: [[0, 'idle', 0], [1.35, 'idle', 1.3]], heat: (t) => 1 + 1.0 * bell(HUSH_AT, 0.14, t), sway: (t) => { const a = hump(0, 0.3, 0.4, 0.55, t), b = hump(0.36, HUSH_AT + 0.04, 0.85, 1.3, t); return { up: 0.01 * a, fwd: 0.03 * a + 0.03 * b, yaw: -0.12 * a + 0.16 * b }; }, bend: (t) => { const a = hump(0, 0.28, 0.85, 1.3, t), c = hump(0, 0.28, 0.36, 0.5, t), b = hump(0.36, HUSH_AT + 0.04, 0.85, 1.32, t); return { spine_02: [0.05 * a, -0.12 * c + 0.12 * b, 0], spine_03: [0.05 * a, -0.14 * c + 0.16 * b, 0], neck_01: [0.05 * a, 0, 0], Head: [0.1 * a, 0.12 * c - 0.16 * b, 0.1 * a] } as Bend; } },
  { hand: (t, A) => { const a = hump(0.02, 0.27, 0.86, 1.3, t), c = hump(0.05, 0.3, 0.36, 0.48, t), b = hump(0.36, HUSH_AT + 0.02, 0.85, 1.3, t); A.put(0, [-0.075, 1.44, 0.24], [0.25, 0.95, -0.12], [0.75, -0.2, -0.6], a); A.put(1, [-0.02, 1.08, 0.36], [-0.8, 0.1, 0.5], [0.1, -0.95, 0.2], c); A.put(1, [0.4, 1.2, 0.42], [0.4, 0.25, 0.85], [0.05, -0.92, 0.35], b); }, look: (t, L) => { L.voice = 0.25 * hump(0.4, HUSH_AT, 0.7, 1.1, t); L.handL = hump(0.3, HUSH_AT, 0.75, 1.1, t); L.out = t > HUSH_AT ? Math.min(0.999, (t - HUSH_AT) / 0.6) : 0; L.from = 1; } });
/** 메아리 분신: 몸을 웅크려 두 팔을 가슴에 겹쳤다가 0.42초에 벌리며, 좌우로 어긋난 몸이 떨어져 나간다 */
export const SPLIT_AT = 0.42;
const split: Act = play({ keys: [[0, 'idle', 0], [1.15, 'idle', 1.1]], heat: (t) => 1 + 1.6 * bell(SPLIT_AT, 0.13, t), sway: (t) => { const a = hump(0, 0.28, 0.35, SPLIT_AT, t), b = hump(0.36, SPLIT_AT + 0.02, 0.7, 1.1, t); return { up: -0.06 * a + 0.06 * b }; }, bend: (t) => { const a = hump(0, 0.28, 0.35, SPLIT_AT, t), b = hump(0.36, SPLIT_AT + 0.02, 0.72, 1.12, t), j = 0.03 * Math.sin(t * 70) * hump(0.2, 0.34, 0.42, 0.5, t); return { ...squat(0.2 * a, 0.2 * a), spine_01: [0.08 * a, 0, 0], spine_02: [0.12 * a - 0.09 * b, j, 0], spine_03: [0.12 * a - 0.14 * b, -j, 0], neck_01: [0.06 * a - 0.06 * b, 0, 0], Head: [0.2 * a - 0.18 * b, j, 0] } as Bend; } },
  { hand: (t, A) => { const a = hump(0, 0.26, 0.36, 0.44, t), b = hump(0.36, SPLIT_AT + 0.02, 0.7, 1.1, t); A.put(1, [-0.05, 1.25, 0.23], [-0.8, 0.55, 0.1], [-0.05, -0.1, -1], a); A.put(0, [0.05, 1.18, 0.27], [0.8, 0.5, 0.1], [0.05, -0.1, -1], a); for (const [i, s] of [[1, 1], [0, -1]] as const) A.put(i, [s * 0.54, 1.3, 0.1], [s * 0.85, 0.25, 0.35], [s * 0.1, -0.75, 0.6], b); }, look: (t, L) => { L.voice = hump(0.1, SPLIT_AT, 0.6, 1.0, t); L.split = t < SPLIT_AT ? 0.05 * ramp(0.15, 0.4, t) : ramp(SPLIT_AT, SPLIT_AT + 0.28, t) * ramp(1.05, 0.72, t); L.halo = 0.6 * hump(0.36, 0.5, 0.7, 1.0, t); } });
/** 천의 메아리: 발끝이 땅에서 뜨며 두 팔을 들어 올리고, 0.62초에 온몸으로 울린다. 메아리가 좌우로 갈라졌다 돌아오기를 되풀이한다 */
export const CHOIR_AT = 0.62;
const choir: Act = play({ whole: true, keys: [[0, 'idle', 0], [2.3, 'idle', 2.2]], heat: (t) => 1 + 1.6 * hump(0.3, CHOIR_AT, 1.5, 2.2, t), sway: (t) => { const a = hump(0, 0.4, 0.5, CHOIR_AT, t), b = hump(0.46, 0.78, 1.55, 2.2, t); return { up: -0.07 * a + 0.2 * b, fwd: -0.03 * a, yaw: 0.06 * Math.sin(t * 5) * b }; }, bend: (t) => { const a = hump(0, 0.4, 0.5, CHOIR_AT, t), b = hump(0.5, 0.74, 1.55, 2.24, t); return { ...squat(0.22 * a, 0.22 * a), foot_l: [-0.22 * a + 0.7 * b, 0, 0], foot_r: [-0.22 * a + 0.8 * b, 0, 0], thigh_r: [-0.22 * a + 0.1 * b, 0, 0], calf_r: [0.44 * a + 0.3 * b, 0, 0], spine_01: [0.08 * a - 0.05 * b, 0, 0], spine_02: [0.12 * a - 0.1 * b, 0, 0], spine_03: [0.12 * a - 0.16 * b, 0, 0], neck_01: [0.08 * a - 0.12 * b, 0, 0], Head: [0.2 * a - 0.26 * b, 0, 0.03 * Math.sin(t * 6) * b] } as Bend; } },
  { hand: (t, A) => { const a = hump(0, 0.36, 0.48, 0.62, t), b = hump(0.48, 0.72, 1.55, 2.2, t), w = 0.02 * Math.sin(t * 9) * b; for (const [i, s] of [[1, 1], [0, -1]] as const) { A.put(i, [s * 0.12, 1.05, 0.33], [-s * 0.35, -0.35, 0.8], [0, 0.85, 0.5], a); A.put(i, [s * 0.47, 1.62 + w * s, 0.12], [s * 0.55, 0.8, 0.15], [-s * 0.1, 0.0, 0.98], b); } }, look: (t, L) => { const b = hump(0.5, CHOIR_AT + 0.05, 1.6, 2.15, t); L.free = b; L.voice = b; L.halo = b; L.split = b * (0.25 + 0.55 * Math.abs(Math.sin((t - CHOIR_AT) * 4.2))); L.handL = L.handR = 0.9 * b; } });
/** 쓰러짐: 윤곽이 좌우로 크게 어긋나 떨리다 무릎이 꺾이고(0.80초), 머리와 손의 울림이 흩어져 빈 재킷만 무릎 꿇은 채 남는다 */
const fade: Act = { keys: [[0, 'hit', 0.05], [0.24, 'hit', 0.24], [0.8, 'kneel', 0.6], [2.4, 'kneel', 0.7]], heat: (t) => 1.6 - 0.9 * ramp(0.3, 1.4, t), sway: (t) => ({ up: -0.02 * ramp(0.6, 1.4, t), yaw: 0.02 * Math.sin(t * 40) * ramp(0.9, 0.1, t) }), bend: (t) => { const a = hump(0, 0.16, 0.3, 0.6, t), b = ramp(0.6, 1.5, t); return { spine_02: [-0.12 * a + 0.16 * b, 0, 0], spine_03: [-0.16 * a + 0.18 * b, 0, 0.05 * b], neck_01: [-0.08 * a + 0.16 * b, 0, 0], Head: [-0.24 * a + 0.34 * b, 0.1 * b, 0.08 * b] } as Bend; } };
play(fade, { hand: (t, A) => { const a = hump(0, 0.16, 0.34, 0.7, t), b = ramp(0.5, 1.0, t); for (const [i, s] of [[1, 1], [0, -1]] as const) { A.put(i, [s * 0.17, 1.42, 0.2], [-s * 0.25, 0.95, -0.1], [-s * 0.8, 0, -0.5], a); A.put(i, [s * 0.25, 0.58, 0.32], [s * 0.1, -0.6, 0.75], [0, 0.75, 0.6], b); } }, look: (t, L) => { L.voice = 1.2 * ramp(0.02, 0.12, t) * ramp(1.0, 0.4, t); L.split = 0.34 * ramp(0.05, 0.9, t) * ramp(1.9, 1.3, t) * (0.75 + 0.25 * Math.sin(t * 23)); L.halo = 0.8 * hump(0.5, 0.7, 1.1, 1.8, t); } });
export const rienMoves: Moves = {
  // 가볍게 떠서 달린다. 앞선 발자국에 잔상이 겹친다
  idle: 'idle', calm: 'idle', run: 'jog', stride: 2.5, lean: 0.03, poise: 0.75, rise: 0.015, gear: echoGear,
  gait: (ph) => { const s = Math.sin(ph * TAU); return { bend: { spine_02: [0.02, 0.04 * s, 0], spine_03: [0.02, 0.05 * s, 0], Head: [-0.06, -0.08 * s, 0] } }; },
  attacks: [push, flick], casts: { rie_burst: burst, rie_hush: hush, mech_rien: split, ult: choir }, death: fade,
};
/** 귀환 자세 (home.ts): 두 손을 가슴에 모으고 고개를 숙인다. 부르는 소리가 고리로 번지고, 몸이 메아리로 갈라져 흩어진다 */
export const rienHome: Act = play({ keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true, heat: (t) => 1 + 1.2 * ramp(1.2, 4.2, t), sway: (t) => ({ up: 0.16 * ramp(1.4, 4.2, t) }), bend: (t) => { const a = ramp(0.2, 1.3, t), b = ramp(3.4, 4.3, t); return { spine_03: [0.07 * a - 0.14 * b, 0, 0], neck_01: [0.1 * a - 0.16 * b, 0, 0], Head: [0.2 * a - 0.36 * b, 0, 0] } as Bend; } },
  { hand: (t, A) => { const a = ramp(0.2, 1.1, t), b = ramp(3.4, 4.2, t); A.put(1, [0.06, 1.25, 0.23], [-0.8, 0.58, 0.05], [0, -0.1, -1], a); A.put(0, [-0.05, 1.19, 0.26], [0.84, 0.5, 0.05], [0, -0.1, -1], a); for (const [i, s] of [[1, 1], [0, -1]] as const) A.put(i, [s * 0.42, 1.36, 0.22], [s * 0.55, 0.6, 0.5], [0, 0.4, 0.9], b); }, look: (t, L) => { L.voice = 0.3 + 0.7 * ramp(3.2, 4.2, t); L.free = ramp(1.2, 2, t); L.split = 0.5 * ramp(3.8, 4.7, t); L.halo = 0.0; } });
