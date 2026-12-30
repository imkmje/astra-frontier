/**
 * 오드라: 굴의 어미. 곧게 선 마르고 엄한 노파. 마른 나무껍질 같은 갈색 살과 호박빛 눈, 이마에서 뒤로 빗어 넘긴 길고 납작한 판들,
 * 긴 목과 드러난 쇄골 둘레로 비늘처럼 얇은 돌껍질을 겹겹이 두른 망토와 발목까지 내려오는 판 치마. 굴을 파는 팔뚝과 갈퀴손만 크다.
 * 치마의 판은 천(cloth.ts)의 움직임을 따라 하나씩 흔들리고, 돌 조각·흙먼지·흙무더기는 따로 달아 움직인다 (earthGear).
 * 굴벌레 모형은 burrowWorm() 으로 내보낸다.
 */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pace, type Feel } from './nerve';
import { ball, chunk, M, spike, sweep } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, PI } from './kit';
import { faceOf } from './face';
import { GRIDA_FACE } from './faceData';
import { paint, type Look } from './paint';
import type { Act, Moves } from './actor';
import type { ClothSpec } from './cloth';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

type P3 = [number, number, number];
type Mat = THREE.Material;
const V = (p: P3) => new THREE.Vector3(...p), fr = (x: number) => x - Math.floor(x), rnd = (i: number) => fr(Math.sin(i * 127.1 + 3.7) * 43758.55);
const AMBER = 0xffa722;
const itemsOf = (f: Forge) => (f as unknown as { items: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material }> }).items;

/* ───────────── 돌판 ───────────── */
/** 쪼갠 돌판 한 장: 위 가운데가 원점이고 -y 로 늘어지며 겉은 +z. 각진 윤곽, 깎인 모서리, 가로로 쌓인 층결 */
function slabGeo(w: number, h: number, seed: number, o: { th?: number; bend?: number; taper?: number; seg?: number } = {}): THREE.BufferGeometry {
  const n = o.seg ?? 13, th = o.th ?? 0.026, bend = o.bend ?? 0.16, taper = o.taper ?? 0.14, pos: number[] = [], col: number[] = [], ix: number[] = [], tone = 0.84 + 0.3 * rnd(seed + 60), Q = [0.46, 0.84, 1];
  const rim = Array.from({ length: n }, (_, i): [number, number] => { const a = (i + 0.55 * (rnd(seed * 3 + i) - 0.5)) / n * PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 / (Math.abs(c) ** 4.5 + Math.abs(s) ** 4.5) ** (1 / 4.5) * (1 - 0.15 * rnd(seed * 7 + i) - (rnd(seed + i * 5) > 0.85 ? 0.12 : 0)); return [c * k * (1 - taper * Math.max(0, -s)), s * k]; });
  const put = (x: number, y: number, z: number, c: number) => { pos.push(x * w / 2, y * h / 2 - h / 2, z + bend * w * (1 - x * x)); col.push(c, c, c); };
  const layer = (y: number) => Math.sin(y * 7.5 + seed * 1.7) + 0.6 * Math.sin(y * 16 + seed);
  put(0.05, 0, 0.004, tone); Q.forEach((q, r) => rim.forEach(([x, y], i) => { const e = r === 2, L = layer(y * q); put(x * q, y * q, (e ? -0.42 * th : 0.0035 * L + 0.006 * (rnd(seed * 11 + i + r * 31) - 0.5)), tone * (e ? 1.28 : 0.92 + 0.1 * L)); }));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(0, 1 + i, 1 + j); for (let r = 0; r < 2; r++) { const a = 1 + r * n; ix.push(a + i, a + n + i, a + j, a + j, a + n + i, a + n + j); } }
  const e0 = pos.length / 3; for (const [x, y] of rim) put(x, y, -0.42 * th, tone * 0.95); for (const [x, y] of rim) put(x * 0.97, y * 0.97, -th, tone * 0.5); for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(e0 + i, e0 + n + i, e0 + j, e0 + j, e0 + n + i, e0 + n + j); }
  const b0 = pos.length / 3; put(0, 0, -th, 0.4); for (const [x, y] of rim) put(x * 0.97, y * 0.97, -th, 0.45); for (let i = 0; i < n; i++) ix.push(b0, b0 + 1 + (i + 1) % n, b0 + 1 + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return toCreasedNormals(g, 0.38);
}
/** 얇은 돌껍질 비늘 한 장: 위 가운데가 원점이고 -y 로 늘어진다. 위는 반듯하고 아래로 둥글게 좁아지며, 몸을 따라 굽고 끝이 살짝 들린다. 닳은 가장자리가 밝다 */
function scaleGeo(w: number, h: number, seed: number, o: { th?: number; bend?: number; curl?: number; point?: number; seg?: number } = {}): THREE.BufferGeometry {
  const n = o.seg ?? 14, th = o.th ?? 0.011, bend = o.bend ?? 0.15, curl = o.curl ?? 0.04, point = o.point ?? 0.58, pos: number[] = [], col: number[] = [], ix: number[] = [], Q = [0.42, 0.78, 0.94, 1], tone = 0.8 + 0.3 * rnd(seed + 60);
  const rim = Array.from({ length: n }, (_, i): [number, number] => { const a = (i + 0.25 * (rnd(seed * 3 + i) - 0.5)) / n * PI * 2, c = Math.cos(a), t = Math.sin(a), k = 1 / (Math.abs(c) ** 3 + Math.abs(t) ** 3) ** (1 / 3) * (0.97 + 0.06 * rnd(seed * 7 + i)); return [c * k * (1 - point * Math.max(0, -t * k) ** 1.6), t * k]; });
  const put = (x: number, y: number, z: number, c: number) => { const v = (1 - y) / 2; pos.push(x * w / 2, -v * h, z + bend * w * (1 - x * x) + curl * h * v * v); col.push(c, c, c); }, grain = (x: number, y: number) => Math.sin(x * 8 + seed * 1.7 + 0.7 * Math.sin(y * 3 + seed)) * 0.6 + Math.sin(x * 15 + seed * 2.3 + y) * 0.4;
  put(0, 0, 0, tone); Q.forEach((q, k) => rim.forEach(([x, y]) => { const g = grain(x * q, y * q), v = (1 - y * q) / 2; put(x * q, y * q, k === 3 ? -0.45 * th : 0.0016 * g * (1 - q * 0.5), tone * (k === 3 ? 1.5 : 0.8 + 0.2 * g + 0.22 * v)); }));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(0, 1 + i, 1 + j); for (let k = 0; k < 3; k++) { const a = 1 + k * n; ix.push(a + i, a + n + i, a + j, a + j, a + n + i, a + n + j); } }
  const b0 = pos.length / 3; for (const [x, y] of rim) put(x, y, -0.45 * th, tone); for (const [x, y] of rim) put(x * 0.95, y * 0.96, -th, tone * 0.45); put(0, 0, -th, 0.35); for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(b0 + i, b0 + n + i, b0 + j, b0 + j, b0 + n + i, b0 + n + j, b0 + 2 * n, b0 + n + j, b0 + n + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return toCreasedNormals(g, 1.05);
}
/** 판을 p 에 건다. out: 겉이 보는 쪽 · tilt: 아래 끝이 들리는 정도 · spin: 판의 기울어짐 · down: 늘어지는 쪽 */
function hang(p: P3, out: P3, tilt = 0, spin = 0, down: P3 = [0, -1, 0]): THREE.Matrix4 {
  const z = V(out).normalize(), y = V(down).negate(); y.addScaledVector(z, -y.dot(z)).normalize(); const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...p).multiply(new THREE.Matrix4().makeRotationZ(spin)).multiply(new THREE.Matrix4().makeRotationX(-tilt));
}
const BARK: Look = { color: 0x4a4440, kind: 'stone', rough: 0.8, freq: 90, bump: 2.2 };
const CLAY: Look = { color: 0x8c8378, kind: 'stone', rough: 0.82, freq: 84, bump: 2.2 };
const OCHRE: Look = { color: 0xc8b89c, kind: 'stone', rough: 0.8, freq: 88, bump: 2.1 };
const VEINED: Look = { color: 0x57504a, kind: 'stone', rough: 0.8, freq: 90, bump: 2.1, crack: { freq: 8, w: 0.026, color: 0xffb03a, glow: 1.7, spread: 0.3, dark: 0.3 } };

/* ───────────── 얼굴 ───────────── */
const FACE = { at: new THREE.Vector3(), k: 1 }, SKIN_ROUGH = 0.6473;
/** 늙은 어미의 얼굴: 다듬은 얼굴 자료를 베껴 광대가 높이 서고 볼이 꺼진, 턱이 갸름하고 눈이 큰 마르고 엄한 여인의 얼굴로 고친다 */
function elderFace(): typeof GRIDA_FACE {
  const b = Uint8Array.from(atob(GRIDA_FACE.pos), (c) => c.charCodeAt(0)), P = new Int16Array(b.buffer), st = GRIDA_FACE.step, g = (x: number, y: number, cx: number, cy: number, u: number, v: number) => Math.exp(-(((x - cx) / u) ** 2) - (((y - cy) / v) ** 2)), ex = GRIDA_FACE.eye[0];
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i] * st, y = P[i + 1] * st, z = P[i + 2] * st; const f = ramp(-0.05, 0, z), nose = g(x, y, 0, -0.03, 0.016, 0.017) * ramp(0.018, 0.034, z), jaw = ramp(-0.024, -0.082, y) * ramp(-0.128, -0.1, y) * ramp(-0.1, -0.03, z), jowl = g(x, y, 0.045, -0.08, 0.017, 0.015) * f, lip = g(x, y, 0.012, -0.0615, 0.018, 0.0085) * f;
    const u = Math.min(1, Math.max(0, ((x - 0.016) * 0.016 - (y + 0.036) * 0.038) / 0.0017)), fold = Math.exp(-((Math.hypot(x - 0.016 - 0.016 * u, y + 0.036 + 0.038 * u) / 0.0046) ** 2)) * ramp(0, 0.012, z);
    x *= 1 - 0.03 * nose - 0.19 * jaw; x += 0.0006 * jowl; y -= 0.0014 * jowl + 0.0013 * g(x, y, 0.024, -0.061, 0.009, 0.008) * f - 0.002 * g(x, y, ex, 0.0065, 0.015, 0.005) * f + 0.0009 * g(x, y, ex, -0.0085, 0.013, 0.004) * f + 0.0018 * nose; y += 0.0028 * ramp(-0.062, -0.09, y) * ramp(-0.112, -0.096, y) * f;
    z += f * (0.001 * g(x, y, 0.024, 0.021, 0.024, 0.008) - 0.0014 * g(x, y, 0.01, 0.02, 0.016, 0.008) + 0.0046 * g(x, y, 0.048, -0.022, 0.014, 0.01) - 0.0058 * g(x, y, 0.046, -0.05, 0.013, 0.016) - 0.002 * fold + 0.0006 * lip + 0.0004 * jowl + 0.0016 * g(x, y, 0.03, -0.016, 0.013, 0.005) - 0.0006 * g(x, y, 0, -0.088, 0.018, 0.01)) + 0.0012 * nose;
    P[i] = Math.round(x / st); P[i + 1] = Math.round(y / st); P[i + 2] = Math.round(z / st);
  }
  let out = ''; for (let i = 0; i < b.length; i += 4096) out += String.fromCharCode(...b.subarray(i, i + 4096)); return { ...GRIDA_FACE, pos: btoa(out) };
}
/** 살의 주름과 마른 땅 같은 얼룩: 처음 자세의 얼굴 자리로 그린다. 이마의 물결, 눈가의 겹, 볼로 퍼지는 세로 주름, 입가의 골 */
function weathered(m: THREE.Material): void {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey(), [ex] = GRIDA_FACE.eye; m.customProgramCacheKey = () => key + 'odra';
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r); s.uniforms.uFaceAt = { value: FACE.at }; s.uniforms.uFaceK = { value: FACE.k };
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 uFaceAt; uniform float uFaceK;
float crease(float p){ return pow(abs(sin(p)),.8); }
float wrinkle(vec3 q){ float a=abs(q.x),n=vn(q*64.)-.5,n2=vn(q*180.+4.)-.5,front=smoothstep(-.05,-.005,q.z),h=0.; vec2 e=vec2(a-${ex},(q.y-.001)*1.25); float er=length(e);
 float brow=smoothstep(.024,.032,q.y)*smoothstep(.1,.065,q.y); h+=(crease(mix(q.y,er*.8,smoothstep(.0,.03,a)*smoothstep(.066,.04,q.y))*330.+n*3.4+a*12.)-.62)*brow*front;
 h+=(crease(er*520.+n*2.6)-.62)*smoothstep(.02,.026,er)*smoothstep(.046,.032,er)*mix(.35,1.,smoothstep(.004,-.01,e.y))*front;
 float fan=atan(a,-(q.y+.018)),side=length(vec2(a-.012,(q.y+.0615)*.8)); h+=(crease(mix(fan*17.,side*380.,smoothstep(-.056,-.07,q.y))+n*3.6)-.62)*smoothstep(-.028,-.044,q.y)*smoothstep(-.11,-.085,q.y)*smoothstep(.006,.014,a)*smoothstep(.08,.05,a)*front;
 h+=(crease(a*520.+n*2.)-.62)*smoothstep(.007,.0,abs(q.y+.051))*smoothstep(.016,.007,a)*front*.6; h+=(crease(atan(q.x,q.z+.085)*16.+n*3.+q.y*12.)-.62)*smoothstep(-.1,-.125,q.y)*.55;
 h*=(.25+.95*smoothstep(.34,.66,vn(q*40.+2.)))*mix(1.,.55,front); return h+n2*.34; }
void main() {`).replace('#include <roughnessmap_fragment>', `{ vec3 q=(vBind-uFaceAt)/uFaceK; float fade=smoothstep(.0024,.0008,length(fwidth(q))); float w=wrinkle(q); gHgt+=w*.6*fade; float b=fbm(q*22.+3.),c=fbm(q*54.+11.);
diffuseColor.rgb*=mix(vec3(.78,.74,.7),vec3(1.24,1.12,.96),smoothstep(.34,.66,b))*mix(.74,1.18,smoothstep(.3,.7,c)); { float n1=vn(q*34.+vec3(vn(q*70.)*.8)),lay=smoothstep(.42,.62,vn(q*13.+5.)); float aa=max(.035,length(fwidth(q))*30.); float ck=(1.-smoothstep(0.,aa,abs(n1-.5)))*lay*fade; diffuseColor.rgb*=1.-.26*ck; gHgt-=ck*.12; } diffuseColor.rgb*=1.+min(0.,w+.05)*.6*fade; { float lp=exp(-pow(length(vec2(q.x*.42,q.y+.0615))/.0095,4.))*step(0.,q.z); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4,.45,.15)))*vec3(1.3,.84,.64),lp*.85); } diffuseColor.rgb*=1.-.75*exp(-pow((q.y+.0615+.05*max(0.,abs(q.x)-.012))/.0012,2.))*smoothstep(.03,.021,abs(q.x))*step(0.,q.z); }
#include <roughnessmap_fragment>`);
  };
}

/* ───────────── 몸 ───────────── */
export function odra(f: Forge, m: Mats): void {
  const skin = m({ color: 0x8a6d56, kind: 'stone', rough: SKIN_ROUGH, freq: 190, bump: 1.1 }), flesh = m({ color: 0x7f6550, kind: 'stone', rough: 0.72, freq: 120, bump: 1.7 }), under = m({ color: 0x241c17, kind: 'hide', rough: 0.92, freq: 70, bump: 2 }), root = m({ color: 0x4a3a2c, kind: 'hide', rough: 0.85, freq: 90, bump: 1.8 });
  const bark = m(BARK), clay = m(CLAY), pale = m(OCHRE), veined = m(VEINED), claw = m({ color: 0x241d19, kind: 'stone', rough: 0.4, freq: 40, bump: 1.2, coat: 0.25 }), tip = m({ color: 0x8d7a5e, kind: 'stone', rough: 0.5, freq: 40, bump: 1.2 });
  const eye = m({ color: 0x8a5a20, kind: 'glow', glow: 0.5 }), iris = m({ color: 0xffb52e, kind: 'glow', glow: 1.9, pulse: 0.12 }), pupil = m({ color: 0x1a0f06, kind: 'steel', metal: 0, rough: 0.5, freq: 20, bump: 0 });
  const robed = (b: string) => /pelvis|thigh|spine_01/.test(b); f.suit(flesh, flesh, 0, (b) => b !== 'Head' && !robed(b)); f.suit(under, under, 0, robed);
  const K = new Kit(f), g = f.fig, n = g.at('neck_01'), H = g.at('Head'); let seed = 1;
  const coat = (i: number): Mat => [bark, clay, bark, veined, clay, bark, veined, pale, bark, clay, veined][Math.abs(i) % 11];
  const scale = (bone: string, p: P3, out: P3, w: number, h: number, mat: Mat, tilt = 0.06, spin = 0, o: Parameters<typeof scaleGeo>[3] = {}, down?: P3) => { seed++; f.part(scaleGeo(w, h, seed, o), mat, bone, hang(p, out, tilt, spin, down)); };
  const R = (th: number, l: number, lift = 0.012): P3 => { const r = K.body.rad(th, l * K.k) + lift; return [Math.sin(th) * r, K.body.a.y + l * K.k, Math.cos(th) * r]; }, O = (th: number, up = 0.08): P3 => [Math.sin(th), up, Math.cos(th)];
  const SIX = Array.from({ length: 6 }, (_, i): [number, number] => [Math.cos(i / 6 * PI * 2), Math.sin(i / 6 * PI * 2)]), cord = (bone: string, pts: P3[], r: number, mat: Mat = root) => f.part(sweep(pts, [[r * 0.4, r * 0.4], [r, r], [r * 0.9, r * 0.9], [r, r], [r * 0.4, r * 0.4]], { seg: pts.length * 4, sec: SIX }), mat, bone);

  // 길고 마른 목
  f.part(sweep([[0, n.y - 0.085, n.z - 0.012], [0, n.y - 0.03, n.z - 0.001], [0, n.y + 0.04, n.z + 0.006], [0, H.y + 0.035, H.z + 0.008]], [[0.1, 0.07], [0.076, 0.071], [0.056, 0.061], [0.055, 0.063]], { seg: 16, up: [0, 0, 1], sec: Array.from({ length: 40 }, (_, i): [number, number] => { const a = i / 40 * PI * 2, q = 1 + 0.03 * Math.sin(a * 6 + 0.6) + 0.02 * Math.sin(a * 11 + 2); return [Math.cos(a) * q, Math.sin(a) * q]; }) }), skin, 'neck_01');
  // 머리: 사람의 머리카락·눈썹은 빼고, 이마 끝에서 뒤로 빗어 넘긴 납작하고 긴 판을 세 겹으로 겹친다. 끝은 뒤통수를 떠나 어깨 쪽으로 처진다
  const E: P3 = [0, H.y + 0.108, H.z + 0.088], EK = 1.13; FACE.at.set(...E); FACE.k = EK; faceOf(f, elderFace(), { skin, hair: bark, lock: bark, white: eye, iris, pupil }, E, EK, [0, 0.03, -0.16]); { const L = itemsOf(f); L.splice(L.length - 85, 85); }
  const C0: P3 = [0, E[1] + 0.02 * EK, E[2] - 0.065 * EK], SR: P3 = [0.079 * EK, 0.094 * EK, 0.1 * EK], skull = (u: number, a: number, lift: number): P3 => [C0[0] + Math.sin(u) * (SR[0] + lift), C0[1] + Math.cos(u) * Math.sin(a) * (SR[1] + lift), C0[2] + Math.cos(u) * Math.cos(a) * (SR[2] + lift)];
  f.part(ball(SR[0] * 0.97, SR[1] * 0.98, SR[2] * 0.94, 18), bark, 'Head', [C0[0], C0[1], C0[2] - 0.016]);
  { const D = PI / 180, LENS: Array<[number, number]> = [[1, 0], [0.72, 0.62], [0.25, 1], [-0.25, 1], [-0.72, 0.62], [-1, 0], [-0.7, -0.5], [0.7, -0.5]];
    ([[8, 1.3, 46, 104, 0.02, 0.2, 0.029], [7, 1.3, 72, 128, 0.012, 0.185, 0.031], [6, 1.1, 106, 158, 0.004, 0.17, 0.032]] as number[][]).forEach(([cnt, span, a0, a1, lift, ext, w], r) => { for (let i = 0; i < cnt; i++) { const u0 = (i / (cnt - 1) * 2 - 1), u = u0 * span, j = i + r * 9, side = Math.abs(u0), A0 = (a0 - (r ? 0 : 9 * side) + 5 * (rnd(j) - 0.5)) * D, A1 = (a1 + 22 * side * (r < 2 ? 1 : 0.2)) * D, L = ext * (0.84 + 0.34 * rnd(j + 5)) * (1 - 0.15 * side);
      const pts: P3[] = [0, 0.18, 0.42, 0.7, 1].map((v, k) => skull(u, A0 + (A1 - A0) * v, lift * (k ? 1 : 0.25) + 0.004 * Math.sin(v * PI))), e = pts[4], d = V(pts[4]).sub(V(pts[3])).normalize(); d.z -= 0.45; d.y += 0.12; d.x += 0.12 * u0; d.normalize(); for (const v of [0.4, 0.75, 1]) pts.push([e[0] + d.x * L * v, e[1] + d.y * L * v - 0.32 * L * v * v, e[2] + d.z * L * v]);
      f.part(sweep(pts, [[w * 0.55, 0.004], [w * 0.95, 0.0085], [w * 1.08, 0.0095], [w * 1.05, 0.0095], [w * 0.98, 0.009], [w * 0.82, 0.008], [w * 0.34, 0.0035]], { seg: 20, sec: LENS, up: [Math.sin(u) * 0.9, 0.9, -0.12], crease: 0.7 }), [bark, veined, bark, clay, bark][j % 5], 'Head'); } }); }

  // 몸통: 얇은 비늘을 줄지어 겹친다. 가슴 위는 깊게 파여 살이 드러난다
  for (let r = 0; r < 9; r++) { const l = 0.115 + r * 0.056, edge = 0.95 * ramp(0.3, 0.6, l), w = 0.082 - 0.001 * r, rr = K.body.rad(1.2, l * K.k), cnt = Math.max(6, Math.round((PI * 2 - 2 * edge) * rr / (w * 0.74))); for (let i = 0; i < cnt; i++) { const th = edge + (i + (r % 2 ? 0.5 : 0.15)) / cnt * (PI * 2 - 2 * edge), q = th > PI ? th - PI * 2 : th, j = i * 3 + r * 5; if (l > 0.43 && Math.abs(q) > 1.05 && Math.abs(q) < 2.0) continue; scale(l > 0.36 ? 'spine_03' : l > 0.24 ? 'spine_02' : 'spine_01', R(q, l + 0.03, 0.006), O(q), w * (0.94 + 0.14 * rnd(j)), 0.112 * (0.92 + 0.18 * rnd(j + 4)), coat(j), 0.05 + 0.03 * rnd(j + 1), (rnd(j + 2) - 0.5) * 0.12 - Math.sign(q) * 0.12 * ramp(0.3, 0.5, l), { bend: 0.1 }); } }
  // 망토의 깃: 두툼한 껍질 띠 세 겹이 목덜미에서 어깨를 넘어 가슴으로 흘러 여며진다. 가장자리에 자갈 같은 혹이 맺혔다
  for (const s of [1, -1]) for (let k = 0; k < 3; k++) { const o = k * 0.17, P = ([[0.03 + o * 0.6, 0.3 - k * 0.01], [0.24 + o, 0.39], [0.46 + o, 0.475], [0.68 + o * 0.8, 0.545], [0.9 + o * 0.55, 0.59 - k * 0.012]] as Array<[number, number]>).map(([a, l]) => R(s * a, l, 0.03 - k * 0.006)); f.part(sweep(P, [[0.014, 0.004], [0.027, 0.0085], [0.031, 0.01], [0.032, 0.01], [0.026, 0.008]], { seg: 22, up: [s * 0.45, 0.35, 0.85], crease: 0.8, sec: [[1, 0.1], [0.8, 0.8], [0.2, 1], [-0.4, 0.85], [-0.9, 0.7], [-1, -0.2], [0, -0.9]] }), [clay, bark, veined][k], 'spine_03');
    if (!k) for (let i = 0; i < 9; i++) { const v = i / 8, a = 0.16 + 0.72 * v + 0.05 * rnd(i), q = R(s * a, 0.335 + 0.24 * v - 0.03 * rnd(i + 3), 0.04), z = 0.006 + 0.006 * rnd(i + 7); f.part(ball(z, z, z * 0.8, 7), i % 2 ? pale : clay, 'spine_03', q); } }
  // 목덜미를 두른 낮은 깃: 비늘이 밖으로 눕는다
  for (let r = 1; r >= 0; r--) for (let i = 0; i < 11 - r; i++) { const th = PI + ((i + r * 0.5) / 10 * 2 - 1) * 2.1, q = Math.sin(th), c = Math.cos(th), back = ramp(0.6, -0.5, c); scale('spine_03', [q * (0.092 + 0.036 * r), n.y + 0.012 + 0.03 * back - 0.022 * r, n.z - 0.004 + c * (0.09 + 0.03 * r)], [q, 0.75, c], 0.07 + 0.01 * r, 0.105, coat(i * 2 + r), 0.02, 0, { bend: 0.16 }, [q, -0.75 + 0.2 * r, c]); }
  // 허리: 가는 뿌리를 꼬아 두른 띠
  for (let i = 0; i < 3; i++) cord('pelvis', Array.from({ length: 25 }, (_, j) => { const u = j / 24 * PI * 2; return R(u, 0.055 + 0.012 * Math.sin(u * 6 + i * 2.1), 0.022 + 0.006 * Math.cos(u * 6 + i * 2.1)); }), 0.0095, i % 2 ? bark : root);

  const k0 = f.mark(), sh = g.at('upperarm_l'), wr = g.at('hand_l');
  const limb = (A: typeof K.fore, th: number, l: number, lift: number): { p: P3; o: P3 } => { const r = A.rad(th, Math.min(A.len, Math.max(0, l))) + lift, q = new THREE.Vector3().addScaledVector(A.x, Math.sin(th)).addScaledVector(A.z, Math.cos(th)); return { p: A.a.clone().addScaledVector(A.y, l).addScaledVector(q, r).toArray() as P3, o: q.toArray() as P3 }; }, along = (A: typeof K.fore): P3 => A.y.toArray() as P3;
  // 어깨의 망토: 목에서 팔로 흘러내리는 비늘. 몸에 붙어 천처럼 덮는다
  for (let r = 3; r >= 0; r--) for (let i = 0; i < 5; i++) { const u = (i + (r % 2) * 0.5 - 1.1) / 4, x = 0.062 + r * 0.036; if (x > sh.x + 0.01) continue; scale('clavicle_l', [x, sh.y + 0.064 - 0.055 * (x / sh.x) ** 2 * 0.4 - 0.05 * (u * 1.9) ** 2 + 0.012, sh.z - 0.012 + u * 0.15], [0.42, 1, u * 2.1], 0.1, 0.15, coat(i * 2 + r * 3), 0.0, u * 0.2, { bend: 0.16, point: 0.72, curl: 0.0 }, [1, -0.5, u * 0.45]); }
  for (let r = 4; r >= 0; r--) for (let i = 0; i < 7; i++) { const th = -PI / 2 + (i / 6 * 2 - 1) * (1.75 - r * 0.05) + (r % 2 ? 0.14 : -0.1), q = limb(K.arm, th, -0.035 + r * 0.046, 0.013 - r * 0.001); scale('upperarm_l', q.p, q.o, 0.092, 0.15, coat(i * 2 + r * 3 + 1), 0.02, (rnd(i + r * 7) - 0.5) * 0.1, { bend: 0.17, point: 0.74, curl: 0.03 }, along(K.arm)); }
  // 팔뚝: 굴을 파는 굵은 토시. 비늘이 손목 쪽으로 굵어지고 바깥이 두껍다
  for (let r = 4; r >= 0; r--) for (let i = 0; i < 7; i++) { const th = -PI / 2 + i / 7 * PI * 2 + (r % 2) * 0.45, outer = Math.max(0, Math.cos(th + PI / 2)), q = limb(K.fore, th, -0.02 + r * 0.047, 0.012 + 0.014 * outer + 0.003 * r); scale('lowerarm_l', q.p, q.o, 0.083 + 0.022 * outer, 0.105 + 0.03 * outer, coat(i * 2 + r * 3), 0.05 + 0.04 * outer, (rnd(i + r * 6) - 0.5) * 0.12, { th: 0.016, bend: 0.18, point: 0.5 }, along(K.fore)); }
  // 손: 손등의 비늘 둘, 마디 굵은 손가락, 손끝의 굵은 갈퀴
  scale('hand_l', [wr.x + 0.03, wr.y + 0.022, wr.z + 0.004], [0.02, 1, 0], 0.084, 0.09, clay, 0.02, 0, { th: 0.016, bend: 0.1 }, [1, 0, 0]); scale('hand_l', [wr.x - 0.03, wr.y + 0.026, wr.z + 0.004], [0.05, 1, 0], 0.09, 0.105, veined, 0.03, 0, { th: 0.016, bend: 0.12 }, [1, 0, 0]);
  for (const [i, nm] of ['index', 'middle', 'ring', 'pinky', 'thumb'].entries()) { const a = g.at(`${nm}_01_l`), b = g.at(`${nm}_02_l`), c = g.at(`${nm}_03_l`), d = c.clone().sub(b), L = d.length(); d.normalize(); const big = nm === 'thumb' ? 1.12 : nm === 'pinky' ? 0.86 : 1; for (const [bn, p, q] of [[`${nm}_01_l`, a, b], [`${nm}_02_l`, b, c]] as Array<[string, THREE.Vector3, THREE.Vector3]>) { const mid = p.clone().lerp(q, 0.45), len = p.distanceTo(q), to = q.clone().sub(p).toArray() as P3; f.part(ball(len * 0.56, 0.0155 * big, 0.0165 * big, 8), flesh, bn, hang(mid.toArray() as P3, [0, 1, 0], 0, 0, to).multiply(new THREE.Matrix4().makeRotationZ(PI / 2))); f.part(scaleGeo(0.03 * big, len * 1.15, i + 3, { th: 0.007, seg: 9 }), i % 2 ? clay : bark, bn, hang([p.x, p.y + 0.0125, p.z], [0, 1, 0], 0.02, 0, to)); }
    const at = (u: number, dn: number): P3 => [c.x + d.x * u, c.y + d.y * u - dn, c.z + d.z * u]; f.part(sweep([at(-0.004, -0.002), at(L * 0.9, -0.006), at(L * 0.9 + 0.035 * big, 0.004), at(L * 0.9 + 0.07 * big, 0.03)], [[0.0165 * big, 0.016 * big], [0.0195 * big, 0.018 * big], [0.013 * big, 0.013 * big], [0.0015, 0.0015]], { seg: 9, sec: SIX }), claw, `${nm}_03_l`); f.part(sweep([at(L * 0.9 + 0.03 * big, -0.006), at(L * 0.9 + 0.052 * big, 0.004), at(L * 0.9 + 0.071 * big, 0.0305)], [[0.004, 0.003], [0.006 * big, 0.005 * big], [0.0012, 0.0012]], { seg: 5, sec: SIX }), tip, `${nm}_03_l`); }
  // 다리: 트인 치마 사이로 보이는 비늘 다리와 굵은 발
  for (let r = 3; r >= 0; r--) for (let i = 0; i < 6; i++) { const th = -1.5 + i * 0.6 + (r % 2) * 0.3, q = limb(K.thigh, th, 0.06 + r * 0.082, 0.008); scale('thigh_l', q.p, q.o, 0.092, 0.125, coat(i + r * 3 + 1), 0.04, 0, { bend: 0.12 }, along(K.thigh)); }
  for (let r = 4; r >= 0; r--) for (let i = 0; i < 6; i++) { const th = i / 6 * PI * 2 + (r % 2) * 0.52, q = limb(K.shin, th, -0.03 + r * 0.075, 0.01 + 0.002 * r + (r ? 0 : 0.012)); scale('calf_l', q.p, q.o, 0.08, 0.115, coat(i * 2 + r), 0.05, 0, { bend: 0.16, seg: 12 }, along(K.shin)); }
  K.boot({ mat: flesh, second: bark, sole: under, k: 1.12, shaft: 0.06 }); { const c = g.at('foot_l'); scale('foot_l', [c.x, 0.115, 0.045], [0, 1, 0.5], 0.09, 0.12, clay, 0.02, 0, { th: 0.014 }, [0, -0.35, 1]); for (let i = -1; i <= 1; i++) { scale('ball_l', [c.x + i * 0.036, 0.068, 0.145], [i * 0.25, 1, 0.35], 0.045, 0.085, i ? bark : veined, 0, 0, { th: 0.012, seg: 10 }, [i * 0.12, -0.35, 1]); f.part(sweep([[c.x + i * 0.038, 0.03, 0.205], [c.x + i * 0.044, 0.03, 0.245], [c.x + i * 0.049, 0.011, 0.283]], [[0.019, 0.017], [0.015, 0.014], [0.002, 0.002]], { seg: 6, sec: SIX }), claw, 'ball_l'); } }
  f.mirror(k0);
}

/* ───────────── 치마의 판과 돌 조각 ───────────── */
const CHIPS = 34;
/** 판이 따르는 천: 0 치마 · 1 등의 망토. 천의 가로 줄 수·세로 줄 수와 판의 줄 수·한 줄의 장 수·크기 */
const SHEETS = [{ cols: 15, rows: 9, n: 9, wide: 17, w: 0.108, h: 0.17 }, { cols: 9, rows: 6, n: 6, wide: 10, w: 0.1, h: 0.155 }];
interface Slot { s: number; i: number; j: number; tilt: number; spin: number; size: number }
const SLOTS: Slot[] = [], LOOKS = [BARK, CLAY, OCHRE, VEINED];
SHEETS.forEach((S, s) => { const W = (S.cols - 1) * 4, H = (S.rows - 1) * 4; for (let r = S.n - 1; r >= 0; r--) { const cnt = S.wide - (r % 2); for (let c = 0; c < cnt; c++) SLOTS.push({ s, i: Math.round(Math.min(W - 1, Math.max(1, (c + (r % 2 ? 0.5 : 0)) / (S.wide - 1) * W))), j: Math.min(H - 1, 1 + Math.round(r * (H - 3) / (S.n - 0.4))), tilt: 0.06 + 0.03 * rnd(r * 9 + c + s * 50), spin: (rnd(r * 5 + c * 3 + s) - 0.5) * 0.09, size: (0.86 + 0.42 * r / S.n) * (0.95 + 0.1 * rnd(r + c * 7)) }); } });
let SKIRT: THREE.BufferGeometry[] | null = null, HEAP: THREE.BufferGeometry | null = null, SOFT: THREE.DataTexture | null = null;
const tagged = (g: THREE.BufferGeometry, bone: number): THREE.BufferGeometry => { const n = g.attributes.position.count, P = g.attributes.position, b = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { b[i * 3] = P.getX(i) + (bone % 9) * 0.31; b[i * 3 + 1] = P.getY(i) - Math.floor(bone / 9) * 0.29; b[i * 3 + 2] = P.getZ(i); I[i * 4] = bone; W[i * 4] = 1; } g.setAttribute('bindPos', new THREE.BufferAttribute(b, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return g; };
const stoneOf = (r: number, s: number): THREE.BufferGeometry => { const c = chunk(r, s), g = c.index ? c.toNonIndexed() : c; for (const a of Object.keys(g.attributes)) if (!['position', 'normal'].includes(a)) g.deleteAttribute(a); g.computeVertexNormals(); const n = g.attributes.position.count, q = 0.7 + 0.5 * rnd(s + 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(q), 3)); return g; };
/** 판과 돌 조각을 재질마다 한 덩어리로. 판 하나가 뼈 하나를 따른다 */
function skirtGeo(): THREE.BufferGeometry[] {
  if (SKIRT) return SKIRT; const by: THREE.BufferGeometry[][] = LOOKS.map(() => []); SLOTS.forEach((o, b) => by[[0, 1, 0, 3, 1, 0, 3, 2, 0, 1, 3][Math.floor(rnd(b + 11) * 11)]].push(tagged(scaleGeo(SHEETS[o.s].w, SHEETS[o.s].h, b + 300, { bend: 0.13, curl: 0.05, point: 0.5, seg: 12 }), b)));
  for (let i = 0; i < CHIPS; i++) by[i % 4].push(tagged(stoneOf(0.026 + 0.045 * rnd(i) ** 2, i + 40), SLOTS.length + i));
  return SKIRT = by.map((l) => { const g = mergeGeometries(l)!; for (const q of l) q.dispose(); return g; });
}
/** 파낸 흙이 둘레에 쌓인 무더기 */
function heapGeo(): THREE.BufferGeometry {
  if (HEAP) return HEAP; const l: THREE.BufferGeometry[] = []; for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2 + rnd(i) * 0.3, r = 0.4 + 0.2 * rnd(i + 3), g = stoneOf(0.075 + 0.085 * rnd(i + 8), i + 90); g.applyMatrix4(M([Math.cos(a) * r, 0.01, Math.sin(a) * r], [rnd(i) * 3, a, rnd(i + 1) * 2])); l.push(g); }
  const c = new THREE.CylinderGeometry(0.3, 0.74, 0.1, 22, 2, true).toNonIndexed(), P = c.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), q = 1 + 0.12 * Math.sin(a * 5) + 0.07 * Math.sin(a * 9 + 1); P.setXYZ(i, P.getX(i) * q, (P.getY(i) + 0.05) * (0.8 + 0.4 * Math.sin(a * 4)), P.getZ(i) * q); } c.deleteAttribute('uv'); c.computeVertexNormals(); c.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.count * 3).fill(0.6), 3)); l.push(c);
  HEAP = mergeGeometries(l)!; HEAP.setAttribute('bindPos', HEAP.attributes.position.clone()); return HEAP;
}
const softTex = (): THREE.DataTexture => { if (SOFT) return SOFT; const N = 64, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, a = ramp(1, 0, Math.hypot(u, v)) ** 1.5, o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = Math.round(255 * a); } SOFT = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); SOFT.magFilter = SOFT.minFilter = THREE.LinearFilter; SOFT.needsUpdate = true; return SOFT; };

type Where = 'hands' | 'ground' | 'left' | 'right';
/** 동작마다 땅이 하는 일. spray: [때, 돌 조각 수, 자리, 세기] · dust: [때, 자리, 세기] · heap: 흙무더기가 솟는 때와 크기 · lift: 치마판이 들리는 정도 · fist: 주먹을 쥔 정도(0 갈퀴) */
interface Soil { spray?: Array<[number, number, Where, number]>; dust?: Array<[number, Where, number]>; heap?: Array<[number, number]>; lift?: (t: number) => number; fist?: (t: number) => number }
const SOIL = new WeakMap<Act, Soil>(), soil = (a: Act, s: Soil): Act => { SOIL.set(a, s); return a; };

function earthGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const box = doll.root.parent!, sheets = box.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh) && !!o.geometry.attributes.bindPos).map((o) => ({ A: o.geometry.attributes.position.array as Float32Array, N: o.geometry.attributes.normal.array as Float32Array })), total = SLOTS.length + CHIPS;
  const bones = Array.from({ length: total }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorld.makeScale(0, 0, 0); return b; }), skel = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  for (const m of doll.mesh.material as THREE.MeshStandardMaterial[]) if (m.roughness === SKIN_ROUGH) weathered(m); doll.live.uRimK.value = 0.05;
  const mats = LOOKS.map((l) => paint(l, doll.live)), meshes = skirtGeo().map((g, i) => { const m = new THREE.SkinnedMesh(g, mats[i]); m.bind(skel, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; box.add(m); return m; });
  const heapMat = paint({ ...BARK, color: 0x46372a }, doll.live), heaps = [0, 1].map(() => { const m = new THREE.Mesh(heapGeo(), heapMat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; box.add(m); return { m, age: 9, k: 1, y: 0 }; }); let nHeap = 0;
  const dust = Array.from({ length: 22 }, (_, i) => { const m = new THREE.SpriteMaterial({ map: softTex(), color: i % 3 ? 0x9a8058 : 0x77603f, transparent: true, depthWrite: false, opacity: 0 }), s = new THREE.Sprite(m); s.visible = false; s.frustumCulled = false; s.renderOrder = 4; box.add(s); return { s, m, p: new THREE.Vector3(), v: new THREE.Vector3(), age: 9, big: 1 }; }); let nDust = 0;
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { for (const m of mats) m.dispose(); heapMat.dispose(); for (const d of dust) { d.m.dispose(); d.s.removeFromParent(); } skel.dispose(); for (const m of meshes) m.removeFromParent(); for (const h of heaps) h.m.removeFromParent(); });
  const curl: Array<{ b: THREE.Bone; q: THREE.Quaternion; a: number }> = []; for (const s of ['l', 'r']) for (const [n, A] of [['index', [66, 40, 18]], ['middle', [68, 40, 18]], ['ring', [68, 40, 18]], ['pinky', [66, 40, 18]], ['thumb', [32, 14, 10]]] as Array<[string, number[]]>) A.forEach((a, i) => { const j = fig.names.indexOf(`${n}_0${i + 1}_${s}`); if (j >= 0) curl.push({ b: doll.bones[j], q: doll.bones[j].quaternion.clone(), a: a * PI / 180 }); });
  const bone = (n: string) => doll.bones[fig.id(n)], hr = bone('hand_r'), hl = bone('hand_l'), fl = bone('foot_l'), ft = bone('foot_r'), hip = bone('pelvis'), feet = [fl, ft].map(() => 0);
  const st = SLOTS.map(() => ({ a: 0, v: 0, y: 0 })), chip = Array.from({ length: CHIPS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), age: 9, life: 1 })); let T = Math.random() * 9, wasAct: Act | null = null, wasAt = 0, fist = 0, nChip = 0, low = 0;
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), O = new THREE.Vector3(), c0 = new THREE.Vector3(), last = new THREE.Vector3(), Q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), B = new THREE.Matrix4(), AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1);
  const place = (w: Where, i: number): THREE.Vector3 => { if (w === 'hands') O.setFromMatrixPosition((i % 2 ? hr : hl).matrixWorld); else if (w === 'left' || w === 'right') O.setFromMatrixPosition((w === 'left' ? fl : ft).matrixWorld); else { const a = i * 2.4 + T, k = doll.root.scale.x; O.set(doll.root.position.x + Math.cos(a) * 0.34 * k, 0, doll.root.position.z + Math.sin(a) * 0.34 * k); } O.y = w === 'hands' ? Math.max(low, O.y) : low; return O; };
  const puff = (w: Where, k: number, n: number) => { for (let i = 0; i < n; i++) { const d = dust[nDust++ % dust.length], a = i / n * PI * 2 + T; d.p.copy(place(w, i)); d.p.y = low + 0.04 * k; d.v.set(Math.cos(a), 0.3 + 0.55 * Math.random(), Math.sin(a)).multiplyScalar(k * doll.root.scale.x * (0.7 + 0.5 * Math.random())); d.big = 0.5 + 0.6 * k; d.age = 0; } };
  const spray = (w: Where, k: number, n: number) => { const s = doll.root.scale.x; for (let i = 0; i < n; i++) { const c = chip[nChip++ % CHIPS], a = Math.random() * PI * 2; c.p.copy(place(w, i)); c.v.set(Math.cos(a) * (0.5 + 0.7 * Math.random()), 1.5 + 1.5 * Math.random(), Math.sin(a) * (0.5 + 0.7 * Math.random())).multiplyScalar(k * s); c.q.setFromAxisAngle(X.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), a); c.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(18); c.age = 0; c.life = 0.75 + 0.5 * Math.random(); } };
  return (act, at, dead, dt) => {
    T += dt; const root = doll.root, k = root.scale.x, S = act ? SOIL.get(act) : undefined, from = act === wasAct && at >= wasAt ? wasAt : -1, hit = (a: number) => at >= a && from < a && at - a < 0.3; wasAct = act; wasAt = at; low = root.position.y - (act?.sway?.(at).up ?? 0) * k;
    if (S?.spray) for (const [a, n, w, q] of S.spray) if (hit(a)) spray(w, q, n); if (S?.dust) for (const [a, w, q] of S.dust) if (hit(a)) puff(w, q, q > 0.9 ? 9 : 5);
    if (S?.heap) for (const [a, q] of S.heap) if (hit(a)) { const h = heaps[nHeap++ % 2]; h.age = 0; h.k = q; h.y = low; h.m.position.set(root.position.x, low, root.position.z); h.m.rotation.y = T; }
    for (const h of heaps) { h.age += dt; const u = ramp(0, 0.16, h.age) * ramp(1.7, 1.1, h.age); h.m.visible = u > 0.01; if (h.m.visible) { h.m.scale.set(k * h.k * (0.75 + 0.25 * u), k * h.k * Math.max(0.01, u), k * h.k * (0.75 + 0.25 * u)); h.m.position.y = h.y - 0.05 * k * (1 - u); } }
    // 걸음마다 발밑에 흙먼지가 인다
    const go = dt > 0 ? Math.hypot(root.position.x - last.x, root.position.z - last.z) / dt / k : 0; last.copy(root.position); [fl, ft].forEach((b, i) => { const y = (b.matrixWorld.elements[13] - low) / k, up = y > 0.17 ? 1 : y < 0.135 ? 0 : feet[i]; if (feet[i] && !up && go > 0.7 && go < 8 && dead < 0) { puff(i ? 'right' : 'left', 0.42, 3); } feet[i] = up; });
    // 치마의 판: 매단 자리가 움직이면 아래 끝이 한 박자 늦게 들린다
    c0.setFromMatrixPosition(hip.matrixWorld); const lift = S?.lift?.(at) ?? 0, slump = dead >= 0 ? ramp(0.5, 1.6, dead) : 0;
    SLOTS.forEach((s, n) => {
      const e = st[n], b = bones[n].matrixWorld, { A, N } = sheets[s.s], W = (SHEETS[s.s].cols - 1) * 4 + 1, H0 = (SHEETS[s.s].rows - 1) * 4, o = (s.j * W + s.i) * 3, dn = (Math.min(H0, s.j + 3) * W + s.i) * 3, up = (Math.max(0, s.j - 1) * W + s.i) * 3; P.fromArray(A, o); Z.fromArray(N, o); O.copy(P).sub(c0); O.y = 0; if (Z.dot(O) < 0) Z.negate();
      Y.set(A[up] - A[dn], A[up + 1] - A[dn + 1], A[up + 2] - A[dn + 2]).normalize(); if (!(Y.lengthSq() > 0.5)) Y.set(0, 1, 0); Z.addScaledVector(Y, -Z.dot(Y)); if (Z.lengthSq() < 1e-8) Z.copy(O); Z.normalize(); X.crossVectors(Y, Z);
      const vy = dt > 0 ? THREE.MathUtils.clamp((P.y - e.y) / (dt * k), -3, 3) : 0; e.y = P.y; const goal = -vy * 0.09 + 0.02 * Math.sin(T * 1.7 + n * 1.7), h = Math.min(0.033, dt); e.v += ((goal - e.a) * 130 - e.v * 10) * h; e.a = THREE.MathUtils.clamp(e.a + e.v * h, -0.1, 0.6);
      Q.setFromRotationMatrix(B.makeBasis(X, Y, Z)).multiply(q1.setFromAxisAngle(AZ, s.spin * (1 + 1.6 * slump))).multiply(q1.setFromAxisAngle(AX, -(s.tilt + e.a + lift * (0.7 + 0.5 * rnd(n + 8)) + 0.2 * slump * rnd(n)))); P.addScaledVector(Z, 0.008 * k); b.compose(P, Q, Z.setScalar(k * s.size));
    });
    chip.forEach((c, i) => { const b = bones[SLOTS.length + i].matrixWorld; c.age += dt; if (c.age > c.life) { b.makeScale(0, 0, 0); return; } c.v.y -= 8.5 * k * dt; c.p.addScaledVector(c.v, dt); const f0 = low + 0.012 * k; if (c.p.y < f0) { c.p.y = f0; c.v.multiplyScalar(0.4); c.v.y *= -0.5; c.w.multiplyScalar(0.5); } const w = c.w.length(); if (w > 0.01) c.q.multiply(q1.setFromAxisAngle(X.copy(c.w).multiplyScalar(1 / w), w * dt)); b.compose(c.p, c.q, Y.setScalar(k * Math.max(1e-4, ramp(c.life, c.life * 0.65, c.age)))); });
    for (const d of dust) { d.age += dt; const u = d.age / 1.0; if (u >= 1) { d.s.visible = false; continue; } d.p.addScaledVector(d.v, dt); d.v.multiplyScalar(Math.exp(-dt * 3.6)); d.s.visible = true; d.s.position.copy(d.p); d.s.scale.setScalar(k * d.big * (0.16 + 0.7 * Math.sqrt(u))); d.m.opacity = 0.42 * Math.min(1, u * 9) * (1 - u) ** 1.5; }
    const fg = dead >= 0 ? 0 : S?.fist?.(at) ?? 0, was = fist; fist += (fg - fist) * (1 - Math.exp(-dt * 16)); if (fist > 0.01 || was > 0.01) for (const c of curl) c.b.quaternion.copy(c.q).multiply(q1.setFromAxisAngle(AX, c.a * fist));
  };
}

/* ───────────── 굴벌레 ───────────── */
/** 굴벌레의 크기 (장면 단위: 영웅 키가 10~12쯤) */
export const WORM_SIZE = { tall: 3.7, long: 6.1, wide: 2.7 };
/** 걸음 한 바퀴(두 팔이 한 번씩 당김)에 나아가는 거리 (크기 배율 1) */
export const WORM_STRIDE = 2.3;
/** 등뼈를 따라 꼬리로 흘러가는 물결의 길이. 물결이 땅에 머물러 있어야 배가 미끄러지지 않는다 */
const WAVE = 4.9;
export interface BurrowWorm { /** 장면에 넣을 물체. 앞은 +z, 땅이 y=0 */ root: THREE.Group; /** 화면마다: t 흐르는 시각(초) · go 기는 정도 0~1 · bite 무는 흐름 0~1 (0.4 에서 문다, 안 물 때 0) · rise 땅에서 솟은 정도 0~1 · fall 쓰러진 정도 0~1 · f 몸의 느낌 */ update(t: number, go?: number, bite?: number, rise?: number, fall?: number, f?: Feel): void; dispose(): void }
const SEGS = 7, WB = SEGS + 7; // 마디 일곱 + 머리 · 윗부리 · 아랫부리 · 왼팔 · 왼손 · 오른팔 · 오른손
const UPARM = Math.hypot(0.62, 0.3), LOARM = Math.hypot(0.24, 0.9), UPY = new THREE.Vector3(0, 1, 0), A0 = new THREE.Vector3(), A1 = new THREE.Vector3(), A2 = new THREE.Vector3(), B0 = new THREE.Vector3(), B1 = new THREE.Vector3(), B2 = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.atan2(0.24, 0.9));
let WORM: { body: THREE.BufferGeometry; glow: THREE.BufferGeometry } | null = null, WORMS = 0;
function wormGeo(): NonNullable<typeof WORM> {
  if (WORM) return WORM; const body: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [], DK = 0x5c554e, CL = 0xa39888, OC = 0xd0be9c, FL = 0x8a6a56, HN = 0x2b221c, BN = 0xc2ae86;
  const put = (l: THREE.BufferGeometry[], g: THREE.BufferGeometry, bone: number, c: number, m?: THREE.Matrix4) => { const q = g.index ? g.toNonIndexed() : g; if (m) q.applyMatrix4(m); if (!q.attributes.normal) q.computeVertexNormals(); for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(a)) q.deleteAttribute(a); const n = q.attributes.position.count, C = new THREE.Color(c), A = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4), old = q.attributes.color; for (let i = 0; i < n; i++) { const w = old ? old.getX(i) : 1; A[i * 3] = C.r * w; A[i * 3 + 1] = C.g * w; A[i * 3 + 2] = C.b * w; I[i * 4] = bone; W[i * 4] = 1; } q.setAttribute('color', new THREE.BufferAttribute(A, 3)); q.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); q.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); l.push(q); };
  const rad = (i: number) => [0.42, 0.6, 0.72, 0.78, 0.76, 0.7, 0.6][i];
  // 마디: 주름진 살통에 등과 옆을 덮은 돌판. 길은 +z 로 놓인다
  for (let i = 0; i < SEGS; i++) { const r = rad(i); put(body, ball(r * 0.88, r * 0.82, 0.56, 10), i, FL); for (let j = -2; j <= 2; j++) { const a = j * 0.62, o: P3 = [Math.sin(a), Math.cos(a), 0]; put(body, slabGeo(r * 0.66, 0.92, i * 7 + j + 40, { th: 0.12, bend: 0.12, taper: 0.2, seg: 9 }), i, [CL, DK, i % 2 ? OC : CL, DK, CL][j + 2], hang([o[0] * r * 0.93, o[1] * r * 0.88, 0.42], o, 0.17, 0, [0, 0, -1])); } if (i > 0 && i < SEGS - 1) put(body, spike([[0, r * 0.95, 0], [0, r * 1.25, -0.12], [0, r * 1.42, -0.38]], 0.15, 0.7, 4), i, i % 2 ? HN : DK); if (i > 1) put(glow, new THREE.TorusGeometry(r * 0.87, 0.035, 5, 16, PI * 0.9), i, 0xffffff, M([0, 0, 0.44], [0, 0, PI * 0.05])); }
  put(body, spike([[0, 0, -0.3], [0, 0.03, -0.8], [0, 0.2, -1.15]], 0.3, 0.8, 5), 0, HN);
  // 머리: 눈 넷이 박힌 돌 투구와 세 갈래 부리
  const h = SEGS; put(body, ball(0.52, 0.48, 0.58, 12), h, FL); for (let j = -1; j <= 1; j++) { const a = j * 0.85; put(body, slabGeo(0.6, 0.98, 70 + j, { th: 0.13, bend: 0.16, taper: 0.3, seg: 10 }), h, j ? CL : DK, hang([Math.sin(a) * 0.5, Math.cos(a) * 0.48, 0.46], [Math.sin(a), Math.cos(a), 0.16], 0.1, 0, [0, 0, -1])); } for (const s of [1, -1]) { for (const [x, y, z, r] of [[0.34, 0.2, 0.44, 0.075], [0.43, 0.04, 0.34, 0.05]]) put(glow, ball(r, r, r, 7), h, 0xffffff, M([s * x, y, z])); put(body, spike([[s * 0.34, 0.36, 0.1], [s * 0.52, 0.58, -0.1], [s * 0.6, 0.66, -0.42]], 0.12, 0.8, 5), h, HN); }
  put(body, sweep([[0, 0.12, 0.2], [0, 0.16, 0.56], [0, 0.04, 0.92], [0, -0.22, 1.08]], [[0.3, 0.17], [0.25, 0.15], [0.14, 0.1], [0.01, 0.01]], { seg: 8, sec: [[1, 0], [0.6, 0.8], [-0.6, 0.8], [-1, 0], [-0.5, -0.6], [0.5, -0.6]] }), h + 1, HN); put(body, sweep([[0, 0.3, 0.46], [0, 0.26, 0.74], [0, 0.1, 0.98]], [[0.05, 0.03], [0.05, 0.035], [0.01, 0.01]], { seg: 5, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), h + 1, BN);
  for (const s of [1, -1]) put(body, sweep([[s * 0.2, -0.1, 0.2], [s * 0.27, -0.16, 0.56], [s * 0.12, -0.16, 0.92]], [[0.14, 0.11], [0.11, 0.09], [0.01, 0.01]], { seg: 6, sec: [[1, 0], [0.3, 0.9], [-0.8, 0.6], [-0.8, -0.6], [0.3, -0.9]] }), h + 2, HN); put(glow, ball(0.2, 0.13, 0.2, 8), h + 2, 0xffffff, M([0, -0.02, 0.34]));
  // 팔: 어깨에서 앞으로 뻗은 굵은 팔과 넓적한 삽 발톱. 마디의 원점이 관절
  for (const s of [1, -1]) { const a = s > 0 ? h + 3 : h + 5; put(body, sweep([[0, 0, 0], [s * 0.3, 0.12, 0.12], [s * 0.62, 0, 0.3]], [[0.26, 0.26], [0.3, 0.28], [0.22, 0.22]], { seg: 6, sec: Array.from({ length: 7 }, (_, i): [number, number] => [Math.cos(i / 7 * PI * 2), Math.sin(i / 7 * PI * 2)]) }), a, FL); put(body, slabGeo(0.52, 0.62, 80 + s, { th: 0.12, bend: 0.2, seg: 9 }), a, CL, hang([s * 0.12, 0.3, 0.02], [s * 0.35, 1, 0], 0.1, 0, [s, -0.2, 0.35])); put(body, ball(0.27, 0.25, 0.27, 9), a + 1, DK); put(body, slabGeo(0.5, 0.56, 84 + s, { th: 0.12, bend: 0.2, seg: 9 }), a + 1, OC, hang([0, 0.24, -0.12], [s * 0.2, 1, 0.1], 0.06, 0, [0, -0.25, 1])); for (let i = -1; i <= 1; i++) put(body, sweep([[i * 0.17, 0, 0.14], [i * 0.23 + s * 0.02, 0.03, 0.5], [i * 0.2, -0.24, 0.9]], [[0.13, 0.1], [0.12, 0.08], [0.015, 0.015]], { seg: 6, sec: [[1, 0], [0.4, 0.9], [-0.4, 0.9], [-1, 0], [0, -0.8]] }), a + 1, i ? HN : BN); }
  return WORM = { body: mergeGeometries(body)!, glow: mergeGeometries(glow)! };
}
/** 굴벌레 한 마리를 짓는다. 모양은 나눠 쓰고 뼈와 재질만 따로 갖는다. scale 1 이면 WORM_SIZE 크기. 다 쓰면 dispose() */
export function burrowWorm(tint = AMBER, scale = 1): BurrowWorm {
  const G = wormGeo(), root = new THREE.Group(), box = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }), lamp = new THREE.MeshBasicMaterial({ color: tint, toneMapped: false }), seed = ++WORMS * 2.3;
  const bones = Array.from({ length: WB }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }), skel = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())); box.scale.setScalar(scale); for (const [g, m] of [[G.body, mat], [G.glow, lamp]] as Array<[THREE.BufferGeometry, THREE.Material]>) { const s = new THREE.SkinnedMesh(g, m); s.bind(skel, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = m === mat; box.add(s); } for (const b of bones) box.add(b); root.add(box);
  const at = Array.from({ length: SEGS + 1 }, () => new THREE.Vector3()), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), m4 = new THREE.Matrix4(), set = (i: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, par?: THREE.Matrix4) => { m4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), one); if (par) bones[i].matrix.multiplyMatrices(par, m4); else bones[i].matrix.copy(m4); }; let off = false;
  const update = (t: number, go = 0, bite = 0, rise = 1, fall = 0, { walk = 0, sore = 0, lean = 0, hand = 1, side = 1, flash = 0 }: Feel = {}): void => {
    mat.emissive.setRGB(0.5 * flash, 0.48 * flash, 0.44 * flash);
    const cock = ramp(0, 0.28, bite) * ramp(0.4, 0.3, bite) + 0.25 * ramp(0.7, 0.84, bite) * ramp(1, 0.86, bite), snap = ramp(0.3, 0.42, bite) * ramp(0.86, 0.54, bite), ph = t * 2 * (1 - 0.6 * go) + walk * PI * 2 * WORM_STRIDE / WAVE + seed, deep = -(1 - rise) * 4.6, rear = (1 - 0.85 * fall) * (1 - 0.52 * go) /* 길 때는 가슴을 낮춰 두 팔이 땅에 닿는다 */ * (1 + 0.16 * cock - 0.3 * snap - 0.24 * sore);
    // 등뼈 길: 꼬리는 땅에 끌고 앞몸은 활처럼 든다. 길 때는 물결이 꼬리로 흘러간다
    for (let i = 0; i <= SEGS; i++) { const u = i / SEGS, up = ramp(0.3, 1, u); at[i].set((0.22 + 0.12 * go) * Math.sin(ph - i * 0.85) * (1 - 0.55 * up) + (0.5 * fall * side + 0.3 * hand * (snap - 0.6 * cock) - 0.42 * side * sore + 0.3 * lean) * up, 0.5 + 0.12 * go * Math.max(0, Math.sin(ph * 1.0 - i * 1.1)) + 2.15 * up * rear + 0.5 * go * ramp(0.8, 1, u) * (1 - fall) + 0.05 * Math.sin(t * 2 + seed) * up + deep, -2.5 + 0.66 * i - 0.55 * up * (1 - fall) - 0.35 * cock * up + 0.95 * snap * up - 0.85 * sore * up); }
    for (let i = 0; i < SEGS; i++) { const a = at[i], b = at[i + 1], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z; set(i, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, -Math.atan2(y, Math.hypot(x, z)), Math.atan2(x, z), 0.5 * fall * side * u01(i) - 0.1 * lean * u01(i)); }
    const T = at[SEGS], H = SEGS, open = 0.12 + 0.06 * Math.sin(t * 2.6 + seed) + 0.75 * cock + 0.45 * sore + 0.1 * go * Math.sin(ph) - 0.12 * snap; set(H, T.x, T.y + 0.1, T.z + 0.2, 0.2 - 0.3 * cock + 0.35 * snap - 0.35 * sore + 0.5 * fall, 0.18 * Math.sin(t * 1.1 + seed) * (1 - snap) + 0.22 * lean - 0.2 * hand * snap, 0.08 * Math.sin(ph) + 0.6 * fall * side + 0.2 * hand * snap); set(H + 1, 0, 0, 0, -open * 0.7, 0, 0, bones[H].matrix); set(H + 2, 0, 0, 0, open * 0.6, 0, 0, bones[H].matrix);
    // 두 팔은 번갈아 앞을 짚고 몸을 끌어당긴다. 당기는 동안은 땅에 붙어 고르게 밀리고, 거두는 팔만 들린다
    for (const s of [1, -1]) { const a = s > 0 ? H + 3 : H + 5, [st, up] = pace(walk + (s > 0 ? 0 : 0.5), 0.6), dig = 1 - rise, sh = SEGS - 2, first = s === hand ? 1.2 : 0.75; set(a, s * 0.5, -0.05, 0.1, 0.55 - go * (1.35 * st + 0.7 * up) - (0.9 * cock - 0.5 * snap) * first - 0.3 * sore - 0.6 * dig, s * (-0.15 - 0.35 * snap + 0.2 * cock), s * (-0.35 + 0.3 * cock - 0.5 * fall), bones[sh].matrix); set(a + 1, s * 0.62, 0, 0.3, 0.55 + go * (0.5 * up - 0.6 * st) + 0.5 * snap - 0.5 * cock, 0, 0, bones[a].matrix); }
    // 디딘 팔: 발톱 끝을 땅의 한 자리에 붙들어 두고 팔꿈치를 푼다. 몸이 나아간 만큼만 뒤로 밀리므로 끌리지 않는다
    const hold = go * (1 - fall) * rise * (1 - Math.max(cock, snap)); if (hold > 0.01) for (const s of [1, -1]) {
      const a = s > 0 ? H + 3 : H + 5, [st, lift] = pace(walk + (s > 0 ? 0 : 0.5), 0.6); A0.set(s * 0.5, -0.05, 0.1).applyMatrix4(bones[SEGS - 2].matrix); A2.set(s * (0.92 + 0.12 * lift), 0.02 + 0.55 * lift, bones[SEGS - 2].matrix.elements[14] + 0.18 + st * 0.6 * WORM_STRIDE);
      B0.subVectors(A2, A0); let d = B0.length(); if (d > UPARM + LOARM - 0.01) { B0.multiplyScalar((UPARM + LOARM - 0.01) / d); d = UPARM + LOARM - 0.01; A2.addVectors(A0, B0); } B0.normalize(); const along = (UPARM * UPARM - LOARM * LOARM + d * d) / (2 * d), out = Math.sqrt(Math.max(0, UPARM * UPARM - along * along)); B1.set(s * 0.9, 0.7, -0.35); B1.addScaledVector(B0, -B1.dot(B0)).normalize(); A1.copy(A0).addScaledVector(B0, along).addScaledVector(B1, out);
      bones[a].matrix.decompose(p, q, B2); qa.setFromUnitVectors(B2.set(s * 0.62, 0, 0.3).normalize(), B1.subVectors(A1, A0).normalize()); q.slerp(qa, hold); bones[a].matrix.compose(A0, q, one); A1.set(s * 0.62, 0, 0.3).applyMatrix4(bones[a].matrix);
      bones[a + 1].matrix.decompose(p, q, B2); B0.subVectors(A2, A1).normalize(); B1.crossVectors(UPY, B0).normalize(); B2.crossVectors(B0, B1); qa.setFromRotationMatrix(m4.makeBasis(B1, B2, B0)).multiply(qb); q.slerp(qa, hold); bones[a + 1].matrix.compose(A1, q, one);
    }
    for (const b of bones) b.matrixWorldNeedsUpdate = true;
  };
  update(0); return { root, update, dispose() { if (off) return; off = true; root.removeFromParent(); skel.dispose(); mat.dispose(); lamp.dispose(); } };
}
const u01 = (i: number) => i / SEGS;

/* ───────────── 동작 ───────────── */
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t), bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
const squat = (a: number): Record<string, P3> => ({ thigh_l: [-a, 0, 0], thigh_r: [-a, 0, 0], calf_l: [2 * a, 0, 0], calf_r: [2 * a, 0, 0], foot_l: [-a, 0, 0], foot_r: [-a, 0, 0] }), drop = (a: number) => -0.86 * (1 - Math.cos(a));
/** 지반 붕락의 시각: 규칙이 0.7초에 땅을 꺼뜨리고 그 자리로 솟게 한다. 들기·내리찍기·가라앉기를 그 안에 몰아 읽고, 솟은 뒤는 제 빠르기로 흐른다 */
const FALL: Array<[number, number]> = [[0, 0], [0.2, 0.52], [0.3, 0.74], [0.54, 1.26], [0.58, 1.3], [0.8, 1.6], [0.98, 1.8]];
const fall = (t: number): number => { for (let i = 1; i < FALL.length; i++) if (t < FALL[i][0]) { const [a, u] = FALL[i - 1], [b, v] = FALL[i]; return u + (v - u) * (t - a) / (b - a); } return t + 0.82; };
/** 땅속으로 다 들어간 깊이 (m) */
const DEEP = -2.35;
const ROBE: ClothSpec = { bone: 'pelvis', look: 0, len: 0.8, rows: SHEETS[0].rows, flare: 1.42, stiff: 0.24, wind: 0.2, pleat: [1, 0], drop: [0, -1, 0], hem: (u) => 0.93 + 0.07 * Math.sin(u * PI), top: Array.from({ length: SHEETS[0].cols }, (_, i): P3 => { const a = PI + (i / (SHEETS[0].cols - 1) * 2 - 1) * (PI - 0.24); return [Math.sin(a) * 0.17, 0.985, Math.cos(a) * 0.142 - 0.004]; }) };
/** 등의 망토: 두 어깨 끝에 걸려 허리 아래까지 늘어진다 */
const MANTLE: ClothSpec = { bone: 'spine_03', look: 0, len: 0.56, rows: SHEETS[1].rows, flare: 1.18, stiff: 0.2, wind: 0.3, pleat: [1, 0], drop: [0, -1, -0.1], hem: (u) => 0.82 + 0.18 * Math.sin(u * PI), top: Array.from({ length: SHEETS[1].cols }, (_, i): P3 => { const a = (i / (SHEETS[1].cols - 1) * 2 - 1); return [a * 0.17, 1.435 - 0.03 * a * a, -0.135 + 0.055 * a * a]; }) };

export const odraMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'walk', stride: 1.95, heft: 1, lean: 0.07, poise: 0.3, gear: earthGear,
  // 걸음: 온몸의 무게를 한 발씩 옮긴다. 디딜 때마다 어깨가 눌리고 긴 팔이 늦게 따라 흔들린다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { up: -0.02 * d, bend: { pelvis: [0, 0, 0.04 * s], spine_01: [0.03 * d, 0, 0], spine_02: [0.05 + 0.05 * d, -0.1 * s, 0.05 * s], spine_03: [0.04 * d, -0.07 * s, 0], Head: [-0.07 - 0.05 * d, 0.12 * s, -0.05 * s], upperarm_l: [-0.12 * s, 0, 0.08], upperarm_r: [0.12 * s, 0, -0.08], lowerarm_l: [-0.22, 0, 0], lowerarm_r: [-0.22, 0, 0] } }; },
  blade: [{ bone: 'hand_r', a: [-0.99, 1.4, 0.0], b: [-0.95, 1.4, -0.09], color: 0xe8a33a }, { bone: 'hand_l', a: [0.99, 1.4, 0.0], b: [0.95, 1.4, -0.09], color: 0xe8a33a }],
  attacks: [
    // 내리긁기: 뒷발에 무게를 싣고 오른 갈퀴를 어깨 뒤로 메었다가, 앞발로 옮겨 실으며 비스듬히 긁어내린다
    soil({ keys: [[0, 'idle', 0], [1.08, 'idle', 0.5]], hit: 0.36, trail: [[0.25, 0.46]], heat: (t) => 1 + 1.1 * bell(0.37, 0.12, t),
      bend: (t) => { const u = hump(0, 0.21, 0.25, 0.37, t), d = hump(0.25, 0.39, 0.56, 1.02, t); return { pelvis: [0, -0.14 * u + 0.16 * d, 0], spine_01: [-0.06 * u + 0.14 * d, 0, 0], spine_02: [-0.1 * u + 0.16 * d, -0.24 * u + 0.24 * d, 0.07 * u - 0.05 * d], spine_03: [-0.1 * u + 0.14 * d, -0.26 * u + 0.28 * d, 0], Head: [0.04 * u - 0.2 * d, 0.4 * u - 0.42 * d, 0], clavicle_r: [0, 0, -0.16 * u], upperarm_r: [-2.35 * u - 0.72 * d, 0.55 * d, -0.5 * u + 0.2 * d], lowerarm_r: [-1.2 * u - 0.3 * d, 0.2 * d, 0], hand_r: [0.5 * u - 0.35 * d, 0, 0], upperarm_l: [-0.35 * u + 0.45 * d, 0, 0.18 * u + 0.2 * d], lowerarm_l: [-0.6 * u - 0.35 * d, 0, 0], thigh_l: [-0.1 * u - 0.3 * d, 0, 0], calf_l: [0.2 * u + 0.45 * d, 0, 0], foot_l: [-0.1 * u - 0.15 * d, 0, 0], thigh_r: [-0.16 * u + 0.1 * d, 0, 0], calf_r: [0.32 * u + 0.1 * d, 0, 0], foot_r: [-0.16 * u - 0.1 * d, 0, 0] }; },
      sway: (t) => { const u = hump(0, 0.21, 0.25, 0.37, t), d = hump(0.25, 0.39, 0.56, 1.02, t); return { fwd: -0.07 * u + 0.16 * d, up: -0.012 * u - 0.05 * d, pitch: -0.03 * u + 0.08 * d }; } }, { dust: [[0.4, 'left', 0.5]], lift: (t) => 0.2 * bell(0.45, 0.12, t) }),
    // 가로 긁기: 왼팔을 바깥으로 크게 벌려 감았다가 허리를 돌리며 옆으로 긁고, 갈퀴가 몸 앞을 지나 멈춘다
    soil({ keys: [[0, 'idle', 0.5], [1.08, 'idle', 1.0]], hit: 0.36, trail: [[0.24, 0.48]], heat: (t) => 1 + 1.1 * bell(0.37, 0.12, t),
      bend: (t) => { const w = hump(0, 0.21, 0.25, 0.37, t), sw = ramp(0.24, 0.42, t), on = hump(0.02, 0.2, 0.58, 1.03, t), h = hump(0.25, 0.39, 0.58, 1.03, t); return { pelvis: [0, 0.16 * w - 0.18 * h, 0], spine_01: [0.06 * h, 0.1 * w - 0.1 * h, 0], spine_02: [0.05 * w + 0.08 * h, 0.24 * w - 0.26 * h, -0.05 * w], spine_03: [0.06 * h, 0.26 * w - 0.3 * h, 0], Head: [-0.08 * h, -0.46 * w + 0.5 * h, 0], upperarm_l: [-0.12 * on, (0.45 - 1.75 * sw) * on, 1.22 * on], lowerarm_l: [0, (-0.35 - 0.35 * sw) * on, 0.06 * on], hand_l: [0, -0.2 * h, 0], upperarm_r: [-0.4 * w + 0.4 * h, 0, -0.15 * w - 0.28 * h], lowerarm_r: [-0.7 * w - 0.4 * h, 0, 0], ...squat(0.1 * w + 0.2 * h) }; },
      sway: (t) => { const w = hump(0, 0.21, 0.25, 0.37, t), h = hump(0.25, 0.39, 0.58, 1.03, t); return { yaw: 0.1 * w - 0.14 * h, fwd: -0.05 * w + 0.13 * h, up: drop(0.1) * w + drop(0.2) * h }; } }, { dust: [[0.4, 'right', 0.5]], lift: (t) => 0.25 * bell(0.45, 0.12, t) }),
  ],
  casts: {
    // 땅울림: 두 주먹을 머리 위로 모아 들고 발끝으로 일어섰다가, 온몸을 접으며 땅에 내리찍는다(0.4초). 눌러 버티는 동안 돌이 튄다
    odr_quake: soil({ whole: true, keys: [[0, 'idle', 0], [1.35, 'idle', 0.7]], heat: (t) => 1 + 2.4 * hump(0.25, 0.42, 0.7, 1.2, t),
      bend: (t) => { const u = hump(0, 0.24, 0.29, 0.41, t), d = hump(0.29, 0.41, 0.8, 1.3, t); return { spine_01: [-0.1 * u + 0.3 * d, 0, 0], spine_02: [-0.16 * u + 0.3 * d, 0, 0], spine_03: [-0.2 * u + 0.24 * d, 0, 0], neck_01: [-0.08 * d, 0, 0], Head: [-0.12 * u - 0.24 * d, 0, 0], clavicle_l: [0, 0, 0.2 * u], clavicle_r: [0, 0, -0.2 * u], upperarm_l: [-2.75 * u - 0.5 * d, -0.2 * u, 0.1 * d], upperarm_r: [-2.75 * u - 0.5 * d, 0.2 * u, -0.1 * d], lowerarm_l: [-0.85 * u - 0.12 * d, 0, 0], lowerarm_r: [-0.85 * u - 0.12 * d, 0, 0], ...squat(0.88 * d), ...(u > d ? { foot_l: [0.2 * u, 0, 0], foot_r: [0.2 * u, 0, 0] } as Record<string, P3> : {}) }; },
      sway: (t) => { const u = hump(0, 0.24, 0.29, 0.39, t), d = hump(0.29, 0.41, 0.8, 1.3, t); return { up: 0.05 * u + drop(0.88) * d + 0.012 * Math.sin(t * 70) * hump(0.4, 0.42, 0.5, 0.66, t), fwd: -0.05 * u + 0.06 * d, pitch: -0.06 * u + 0.1 * d }; } }, { fist: (t) => ramp(0, 0.14, t) * ramp(1.2, 0.85, t), spray: [[0.41, 14, 'hands', 0.85]], dust: [[0.41, 'hands', 1.2]], lift: (t) => 0.6 * bell(0.46, 0.1, t) }),
    // 지하 갱도: 몸을 뒤로 젖혔다가 두 손을 모아 땅으로 뛰어든다. 0.6초에 다 묻히고, 자리를 옮긴 뒤 두 손을 치켜들며 솟구쳐(0.6초에 땅을 뚫는다) 무겁게 내려선다
    mech_odra: soil({ whole: true, keys: [[0, 'idle', 0], [1.45, 'idle', 0.7]], /* 땅속을 드나드는 동안 치마와 망토가 뒤에 남지 않게 */ firm: (t) => 0.75 * hump(0.12, 0.28, 0.95, 1.3, t), heat: (t) => 1 + 2.4 * hump(0.1, 0.4, 0.9, 1.35, t),
      bend: (t) => { const c = hump(0, 0.12, 0.15, 0.27, t), d = ramp(0.14, 0.42, t) * (t < 0.6 ? 1 : 0), e = t < 0.6 ? 0 : ramp(1.42, 0.94, t), l = hump(0.86, 1.0, 1.06, 1.42, t); return { pelvis: [-0.06 * c + 2.45 * d, 0, 0], spine_01: [-0.08 * c + 0.06 * d - 0.05 * e + 0.12 * l, 0, 0], spine_02: [-0.14 * c + 0.06 * d - 0.08 * e + 0.14 * l, 0, 0], spine_03: [-0.18 * c - 0.1 * e + 0.12 * l, 0, 0], Head: [-0.1 * c + 0.2 * d - 0.2 * e - 0.1 * l, 0, 0], upperarm_l: [-2.6 * c - 2.75 * d - 2.65 * e * ramp(1.15, 0.85, t) - 0.25 * l, 0.15 * (c + d), 0.3 * e + 0.5 * l], upperarm_r: [-2.6 * c - 2.75 * d - 2.65 * e * ramp(1.15, 0.85, t) - 0.25 * l, -0.15 * (c + d), -0.3 * e - 0.5 * l], lowerarm_l: [-0.5 * c - 0.15 * e - 0.4 * l, 0, 0], lowerarm_r: [-0.5 * c - 0.15 * e - 0.4 * l, 0, 0],
        thigh_l: [-0.5 * c + 0.12 * d - 0.7 * l, 0, 0], calf_l: [1.0 * c + 0.2 * d + 1.35 * l, 0, 0], foot_l: [-0.5 * c + 0.7 * d - 0.65 * l, 0, 0], thigh_r: [-0.5 * c - 0.2 * d - 0.7 * l, 0, 0], calf_r: [1.0 * c + 0.7 * d + 1.35 * l, 0, 0], foot_r: [-0.5 * c + 0.7 * d - 0.65 * l, 0, 0] }; },
      sway: (t) => ({ up: t < 0.6 ? drop(0.5) * hump(0, 0.12, 0.15, 0.24, t) + 0.2 * hump(0.13, 0.23, 0.25, 0.38, t) + DEEP * ramp(0.2, 0.62, t) ** 1.2 : DEEP * (1 - ramp(0.49, 0.76, t)) + 0.16 * hump(0.76, 0.88, 0.9, 1.0, t) + drop(0.7) * hump(0.9, 1.0, 1.06, 1.42, t), fwd: 0.3 * hump(0.13, 0.3, 0.5, 0.6, t), yaw: 0 }) }, { spray: [[0.3, 10, 'hands', 0.7], [0.4, 8, 'ground', 0.8], [0.52, 6, 'ground', 0.6], [0.58, 16, 'ground', 1.15]], dust: [[0.3, 'ground', 1.0], [0.46, 'ground', 0.6], [0.58, 'ground', 1.35], [0.99, 'ground', 0.7]], heap: [[0.27, 1], [0.56, 1.15]], lift: (t) => 0.35 * hump(0.15, 0.3, 0.6, 0.62, t) + 0.5 * hump(0.86, 0.95, 1.0, 1.3, t) }),
    // 굴 증식: 천천히 한 무릎을 꿇고 오른 손바닥을 땅에 댄다. 땅의 기척을 듣듯 고개를 기울이고 두 번 낮게 두드리면 벌레가 깨어난다. 왼손을 들어 올려 불러낸다
    odr_burrowMore: soil({ whole: true, keys: [[0, 'idle', 0], [1.55, 'idle', 0.8]], heat: (t) => 1 + 1.6 * bell(0.45, 0.1, t) + 2.2 * hump(0.6, 0.8, 1.1, 1.5, t),
      bend: (t) => { const d = hump(0, 0.36, 1.02, 1.5, t), c = hump(0.62, 0.86, 1.02, 1.42, t), p = bell(0.45, 0.05, t) + bell(0.62, 0.05, t); return { spine_01: [0.26 * d, 0, 0.05 * d], spine_02: [0.26 * d - 0.08 * c, -0.14 * d, 0.1 * d], spine_03: [0.22 * d - 0.08 * c, -0.16 * d, 0.05 * d], neck_01: [-0.08 * d, 0, 0], Head: [-0.12 * d - 0.16 * c, 0.2 * d, 0.16 * d * (1 - c)], upperarm_r: [-0.72 * d, 0, -0.04 * d], lowerarm_r: [-0.06 * d - 0.12 * p, 0, 0], hand_r: [-1.05 * d, 0, 0], upperarm_l: [-0.62 * d - 0.62 * c, 0.1 * d, 0.1 * d + 0.42 * c], lowerarm_l: [-0.7 * d + 0.1 * c, 0, -0.3 * d * (1 - c)], hand_l: [-0.5 * c, 0, 0], thigh_l: [-1.42 * d, 0, 0.12 * d], calf_l: [1.5 * d, 0, 0], foot_l: [-0.08 * d, 0, 0], thigh_r: [-0.12 * d, 0, 0], calf_r: [1.55 * d, 0, 0], foot_r: [0.3 * d, 0, 0] }; },
      sway: (t) => ({ up: -0.5 * hump(0, 0.36, 1.02, 1.5, t) - 0.01 * (bell(0.45, 0.05, t) + bell(0.62, 0.05, t)), pitch: 0.04 * hump(0, 0.36, 1.02, 1.5, t) }) }, { fist: () => 0, spray: [[0.45, 4, 'hands', 0.4], [0.64, 10, 'ground', 0.7]], dust: [[0.36, 'right', 0.55], [0.45, 'hands', 0.5], [0.64, 'ground', 0.95]], lift: (t) => 0.2 * hump(0.6, 0.7, 0.9, 1.4, t) }),
    // 지반 붕락: 두 팔을 하늘로 활짝 치켜들었다가(0.2초) 내리찍어 땅을 꺼뜨리고(0.3초) 함께 가라앉는다. 0.7초에 두 팔을 치켜들고 터져 나와 무겁게 내려선다
    ult: soil({ whole: true, keys: [[0, 'idle', 0], [1.95, 'idle', 1.6]], firm: (t) => 0.75 * hump(0.2, 0.3, 1.2, 1.6, t), heat: (t0, t = fall(t0)) => 1.3 + 3 * hump(0.2, 0.7, 1.9, 2.6, t),
      bend: (t0) => { const t = fall(t0);  const u = hump(0, 0.42, 0.56, 0.74, t), d = hump(0.58, 0.74, 1.1, 1.3, t) * (t < 1.3 ? 1 : 0), e = t < 1.3 ? 0 : ramp(2.6, 1.72, t), l = hump(1.62, 1.8, 1.92, 2.6, t), tr = 0.02 * Math.sin(t * 62) * hump(0.1, 0.4, 0.55, 0.62, t); return { spine_01: [-0.1 * u + 0.26 * d - 0.05 * e + 0.12 * l, 0, 0], spine_02: [-0.18 * u + 0.28 * d - 0.1 * e + 0.12 * l, tr, 0], spine_03: [-0.22 * u + 0.22 * d - 0.12 * e + 0.1 * l, 0, tr], Head: [-0.3 * u - 0.12 * d - 0.26 * e + 0.06 * l, 0, 0], clavicle_l: [0, 0, 0.2 * u + 0.16 * e], clavicle_r: [0, 0, -0.2 * u - 0.16 * e], upperarm_l: [-2.55 * u - 0.62 * d - 2.5 * e * ramp(2.2, 1.75, t) - 0.2 * l, 0, 0.5 * u + 0.16 * d + 0.5 * e + 0.45 * l], upperarm_r: [-2.55 * u - 0.62 * d - 2.5 * e * ramp(2.2, 1.75, t) - 0.2 * l, 0, -0.5 * u - 0.16 * d - 0.5 * e - 0.45 * l], lowerarm_l: [-0.35 * u - 0.1 * d - 0.2 * e - 0.35 * l, 0, 0], lowerarm_r: [-0.35 * u - 0.1 * d - 0.2 * e - 0.35 * l, 0, 0], ...squat(0.85 * d + 0.62 * l) }; },
      sway: (t0, t = fall(t0)) => ({ up: t < 1.3 ? 0.04 * hump(0, 0.42, 0.56, 0.7, t) + drop(0.85) * ramp(0.58, 0.74, t) + (DEEP - drop(0.85)) * ramp(0.8, 1.26, t) : DEEP * (1 - ramp(1.28, 1.6, t)) + 0.2 * hump(1.5, 1.62, 1.65, 1.78, t) + drop(0.62) * hump(1.66, 1.8, 1.92, 2.6, t), pitch: -0.05 * hump(0, 0.42, 0.56, 0.7, t) + 0.08 * hump(0.58, 0.74, 0.9, 1.2, t) }) }, { fist: (t0, t = fall(t0)) => hump(0.45, 0.6, 0.9, 1.1, t), spray: [[0.08, 5, 'ground', 0.4], [0.3, 16, 'hands', 1], [0.42, 6, 'ground', 0.7], [0.64, 22, 'ground', 1.5], [0.74, 10, 'ground', 1.1]], dust: [[0.3, 'hands', 1.3], [0.42, 'ground', 0.9], [0.64, 'ground', 1.6], [0.97, 'ground', 0.9]], heap: [[0.33, 1.2], [0.62, 1.45]], lift: (t0, t = fall(t0)) => 0.5 * bell(0.78, 0.1, t) + 0.55 * hump(1.35, 1.6, 1.75, 2.2, t) }),
  },
  // 쓰러짐: 맞고 버티며 비틀거리다 두 무릎이 꺾여 땅을 울린다. 두 손으로 짚고 버티던 팔이 풀리며 앞으로 천천히 주저앉아, 돌무더기처럼 웅크린 채 굳는다
  death: soil({ keys: [[0, 'hit', 0.05], [0.3, 'hit', 0.33], [0.7, 'idle', 0.4], [2.6, 'idle', 0.7]], heat: (t) => 0.04 + 1.3 * ramp(1.5, 0.2, t),
    bend: (t) => { const s = hump(0.02, 0.2, 0.34, 0.66, t), n = ramp(0.3, 0.86, t), b = bell(0.9, 0.09, t), f = ramp(1.05, 1.9, t); return { pelvis: [0.08 * n + 0.5 * f, 0, 0.04 * n + 0.05 * f], spine_01: [-0.06 * s + 0.16 * n + 0.08 * b + 0.2 * f, 0.08 * s, 0], spine_02: [-0.08 * s + 0.22 * n + 0.08 * b + 0.2 * f, 0.12 * s, 0.03 * f], spine_03: [0.2 * n + 0.06 * b + 0.18 * f, 0, 0.05 * f], neck_01: [0.16 * n + 0.12 * f, 0, 0], Head: [-0.1 * s + 0.24 * n + 0.1 * b + 0.16 * f, 0.18 * f, 0.1 * f], upperarm_l: [-0.5 * s - 0.72 * n - 0.75 * f, 0, 0.25 * s + 0.12 * n + 0.18 * f], upperarm_r: [0.2 * s - 0.72 * n - 0.6 * f, 0, -0.3 * s - 0.12 * n - 0.22 * f], lowerarm_l: [-0.7 * s - 0.2 * n - 0.35 * f, 0, 0], lowerarm_r: [-0.4 * s - 0.2 * n - 0.4 * f, 0, 0], hand_l: [-0.5 * n + 0.3 * f, 0, 0], hand_r: [-0.5 * n + 0.3 * f, 0, 0], thigh_l: [-0.25 * n - 1.05 * f, 0, 0.1 * n], calf_l: [1.72 * n + 0.55 * f, 0, 0], foot_l: [0.6 * n, 0, 0], thigh_r: [-0.2 * n - 1.1 * f, 0, -0.1 * n], calf_r: [1.68 * n + 0.6 * f, 0, 0], foot_r: [0.6 * n, 0, 0] }; },
    sway: (t) => ({ up: -0.42 * ramp(0.32, 0.86, t) ** 1.3 - 0.02 * bell(0.9, 0.06, t) - 0.26 * ramp(1.05, 1.9, t), fwd: -0.09 * ramp(0.02, 0.26, t) + 0.06 * ramp(1.05, 1.9, t) }) }, { spray: [[0.86, 7, 'ground', 0.45], [1.85, 6, 'hands', 0.3]], dust: [[0.86, 'ground', 0.95], [1.85, 'ground', 0.8]], lift: (t) => 0.35 * bell(0.92, 0.1, t) }),
  clothLooks: [{ color: 0x2f241b, kind: 'hide', rough: 0.95, freq: 60, bump: 1.8 }],
  cloth: [ROBE, MANTLE],
};
/** 귀환 자세 (home.ts): 두 팔을 벌려 땅을 부르고, 솟은 땅이 둘레를 감싸는 동안 가슴에 팔을 포개고 고개를 숙인다 */
export const odraHome: Act = soil({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 2 * hump(0.4, 1.2, 3, 4.4, t),
  bend: (t) => { const o = hump(0.1, 0.9, 1.5, 2.4, t), c = ramp(1.9, 3.1, t); return { spine_01: [0.08 * c, 0, 0], spine_02: [-0.1 * o + 0.12 * c, 0, 0], spine_03: [-0.12 * o + 0.14 * c, 0, 0], neck_01: [0.08 * c, 0, 0], Head: [-0.12 * o + 0.32 * c, 0, 0], upperarm_l: [-0.5 * o - 0.5 * c, 0, 0.75 * o + 0.1 * c], upperarm_r: [-0.5 * o - 0.45 * c, 0, -0.75 * o - 0.1 * c], lowerarm_l: [-0.55 * o - 1.0 * c, 0, -1.05 * c], lowerarm_r: [-0.55 * o - 1.15 * c, 0, 1.0 * c], hand_l: [-0.5 * o, 0, 0], hand_r: [-0.5 * o, 0, 0], ...squat(0.1 * o + 0.2 * c) }; },
  sway: (t) => ({ up: drop(0.1) * hump(0.1, 0.9, 1.5, 2.4, t) + drop(0.2) * ramp(1.9, 3.1, t) }) }, { dust: [[0.7, 'ground', 0.7], [1.6, 'ground', 0.6], [3.5, 'ground', 0.9], [4.2, 'ground', 0.8]], spray: [[0.7, 6, 'ground', 0.5]] });
