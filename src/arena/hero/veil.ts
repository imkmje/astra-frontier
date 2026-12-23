/**
 * 베일: 위상 도약 사령관. 얼굴 자리에 은빛 타원 거울이 떠 있고, 그 안에서 나선 은하가 돈다. 접은 별밤 천으로 지은 각진 망토는 허리 아래로 갈수록 좁아져
 * 발 없이 땅 위에 떠 있다. 거울 · 유리 세모 · 망토와 자락은 몸에 굽지 않고 따로 움직인다 (riftGear). 관문은 phaseGate().
 * 접힌 면은 미로와 같은 종이접기 그물로 짓되, 빛깔은 먹빛 바탕에 엷은 은빛 선과 보라 · 청록 별이다 (dusk).
 */
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, soft, sweep } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, PI } from './kit';
import { bell, hump, mix, rnd, type P3 } from './lady';
import type { Prop } from './logan';
import { FOLD_LINES, foldEdges, foldGrid, foldPaper, voidGeo, voidPaper, type FoldTri } from './miro';
import { paint, type Look } from './paint';
import type { Shape } from './physique';
import { Arms, liveOf, once, pack, Pace, type Bit } from './props';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

const TAU = PI * 2, V = (p: P3 = [0, 0, 0]) => new THREE.Vector3(...p);
export const veilShape: Shape = { neck_01: [1.05, 0.95], clavicle: [1.04, 0.96], spine_01: [1.04, 0.92], spine_02: [1.04, 0.94], upperarm: [1.06, 0.94], lowerarm: [1.1, 0.92], hand: [1.12, 0.98] };

/* ───────────── 별밤 천 ───────────── */
/** 거칠기로 접힌 천의 재질을 알아본다 (gear 가 무늬를 얹는다) */
const FOLD = 0.587, NIGHT: Look = { color: 0x0b0e18, kind: 'steel', metal: 0, rough: FOLD, freq: 34, bump: 0.2 }, SILVER: Look = { color: 0x8d949a, kind: 'steel', metal: 0.75, rough: 0.34, freq: 90, bump: 1.6 }, HUSH: Look = { color: 0x0a0c12, kind: 'hide', rough: 0.72, freq: 160, bump: 0.7 };
/** paint 재질 위에 엷은 은빛 접힌 선, 흩뿌린 별, 먼지 같은 은하 띠를 얹는다 */
function dusk(m: THREE.MeshStandardMaterial): void {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${key}veil`; m.flatShading = true;
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '').replace('(1.-vColor.r)*.25', '0.').replace('void main() {', `${FOLD_LINES}
float dot3(vec3 p,float f,float den,float sz,float px){ vec3 g=p*f,c=floor(g),r=hh3(c); return step(den,hh(c+9.))*smoothstep(sz*(.4+.6*r.y),0.,length(fract(g)-.25-.5*r))*smoothstep(1.1,.3,px*f); }
void main() {`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular*=vec3(.10,.13,.17); reflectedLight.indirectSpecular*=vec3(.13,.17,.22);').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 P=vBind; float px=length(fwidth(P)),nv=clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.); float dust=smoothstep(.42,.75,fbm(P*4.6+3.)),hue=vn(P*3.1+8.); vec3 tea=vec3(.22,.82,.86),vio=vec3(.52,.36,.98);
 vec3 e=mix(tea,vio,smoothstep(.45,.75,hue))*(dot3(P,190.,.45,.4,px)*.5*(.25+dust)+dot3(P+1.7,95.,.62,.28,px)*.8*(.2+dust)); e+=mix(vec3(.75,.95,1.),vec3(.8,.72,1.),hue)*(dot3(P+3.1,48.,.8,.14,px)*1.3+dot3(P+7.7,19.,.76,.075,px)*2.4*(.7+.3*sin(uTime*2.+P.x*50.)));
 e+=mix(vec3(.01,.10,.13),vec3(.07,.03,.17),smoothstep(.4,.7,hue))*dust*.32; vec2 cr=creases(vColor.rgb,.0007,px*.55,.010); e*=1.-.6*cr.x; e+=vec3(.44,.68,.74)*(cr.x*.62+cr.y*.035); e+=vec3(.10,.24,.32)*pow(1.-nv,3.)*.28; totalEmissiveRadiance+=e*(.3+.7*uHeat); }`);
  };
}
/** 몸 틀에 넘길 접힌 면 */
const put = (f: Forge, T: FoldTri[], mat: THREE.Material, weigh: (x: number, y: number, z: number) => Array<[number, number]>) => { const q = foldPaper(T), P = q.attributes.position; f['add'](q, mat, (i) => weigh(P.getX(i), P.getY(i), P.getZ(i))); };

/* ───────────── 몸 ───────────── */
export function veil(f: Forge, m: Mats): void {
  const cloth = m(NIGHT), glove = m(HUSH), silver = m(SILVER), K = new Kit(f), g = f.fig, n = g.at('neck_01'), H = g.at('Head'), y0 = K.body.a.y, k = K.k, id = (b: string) => g.id(b), one = (b: string) => () => [[id(b), 1]] as Array<[number, number]>;
  f.suit(glove, glove, 0, (b) => !/Head|neck|clavicle|spine_03|upperarm|thigh|calf|foot|ball/.test(b));
  const B = (th: number, l: number, lift: number): P3 => { const r = K.body.rad(th, l * k) + lift; return [Math.sin(th) * r, y0 + l * k, Math.cos(th) * r]; }, trunk = (_x: number, y: number) => K.body.weigh(y - y0);
  // 속옷: 몸통을 감싼 접힌 천. 앞에서 엇갈려 여민다
  put(f, foldGrid([0, 1, 2, 3, 4, 5].map((r) => Array.from({ length: 16 }, (_, c) => { const th = c / 16 * TAU + r * 0.12; return B(th, mix(-0.02, 0.56, r / 5) + (r > 0 && r < 5 ? (c % 2 ? 0.014 : -0.014) : 0), 0.012 + 0.014 * ((c + r) % 2)); })), { loop: true, col: (c) => (c % 4 === 1 ? 0.6 : 0.15), diag: 0.15, row: () => 0.1 }), cloth, trunk);
  for (const s of [1, -1]) { const up = s > 0 ? 0.034 : 0.026, L = [[0.5, 0.585], [0.3, 0.47], [0.02, 0.34], [-0.28, 0.2], [-0.45, 0.04]] as const; put(f, foldGrid(L.map(([a, l], i) => [B(s * a, l, up), B(s * (a + 0.34), l - 0.03, up + 0.02), B(s * (a + 0.8), l - 0.045 - 0.012 * i, up + 0.002)]), { col: (c) => (c === 0 ? 1.1 : c === 1 ? 0.7 : 0.2), diag: 0.2, row: () => 0 }), cloth, trunk); }
  // 허리: 세 겹으로 접은 띠와 은빛 고리
  put(f, foldGrid([0, 1, 2, 3].map((r) => Array.from({ length: 14 }, (_, c) => B((c + r * 0.5) / 14 * TAU, 0.03 + r * 0.035, (r === 0 || r === 3 ? 0.024 : 0.036) + 0.006 * (c % 2)))), { loop: true, col: () => 0.3, diag: 0, row: (r) => (r === 0 || r === 3 ? 1 : 0) }), cloth, trunk);

  // 어깨 망토: 세 겹의 각진 천이 어깨 끝에서 뾰족하게 꺾인다. 바깥은 위팔을 조금 따라간다
  const cl = [id('clavicle_l'), id('clavicle_r')], ua = [id('upperarm_l'), id('upperarm_r')], s3 = id('spine_03'), over = (x: number): Array<[number, number]> => { const i = x > 0 ? 0 : 1, a = Math.abs(x), q = 0.5 * ramp(0.06, 0.2, a), u = 0.42 * ramp(0.16, 0.34, a); return [[s3, 1 - q - u], [cl[i], q], [ua[i], u]]; };
  // 한 겹: [각도, 반지름, 높이] 마디를 목둘레에서 바깥으로 넓혀 간다. 각도 0 앞, + 왼쪽
  const cape = (rows: Array<(a: number, odd: number) => [number, number]>, open: number, C: number, line: number) => { put(f, foldGrid(rows.map((row) => Array.from({ length: C }, (_, c): P3 => { const u = c / (C - 1), a = open + u * (TAU - open * 2), [R, y] = row(a, c % 2), s = Math.sin(a), co = Math.cos(a); return [s * R, y, -0.012 + co * R * mix(0.72, 0.62, Math.abs(s))]; })), { col: (c) => (c === 0 || c === C - 1 ? 1.1 : c % 2 ? 0.75 : 0.25), diag: 0.2, row: (r) => (r === rows.length - 1 ? 1.15 : r === 0 ? 0.5 : 0.12) }), cloth, over); void line; };
  const side = (a: number) => Math.abs(Math.sin(a)) ** 1.6, back = (a: number) => Math.max(0, -Math.cos(a));
  cape([(_a, o) => [0.085 + 0.006 * o, 1.545], (a, o) => [mix(0.17, 0.215, side(a)) + 0.012 * o, 1.5 + 0.03 * side(a)], (a, o) => [mix(0.27, 0.35, side(a)) + 0.02 * o, mix(1.37, 1.425, side(a)) + 0.012 * o], (a, o) => [mix(0.33, 0.395, side(a)) + 0.03 * o, mix(1.16, 1.19, side(a)) - 0.08 * o - 0.09 * back(a)]], 0.62, 19, 1);
  cape([(_a, o) => [0.082 + 0.006 * o, 1.565], (a, o) => [mix(0.15, 0.2, side(a)) + 0.014 * o, 1.53 + 0.025 * side(a)], (a, o) => [mix(0.25, 0.355, side(a)) + 0.045 * o * side(a), mix(1.42, 1.485, side(a)) - (o ? 0.06 : -0.012) - 0.04 * back(a)]], 0.7, 15, 1);
  // 가슴을 비스듬히 덮는 큰 접힌 자락: 왼어깨에서 오른 옆구리로
  put(f, foldGrid(([[[0.07, 1.575, 0.05], [0.17, 1.55, 0.05], [0.29, 1.485, 0.02]], [[0.045, 1.515, 0.135], [0.13, 1.47, 0.178], [0.235, 1.385, 0.15]], [[-0.02, 1.41, 0.188], [0.05, 1.36, 0.215], [0.13, 1.245, 0.19]], [[-0.1, 1.29, 0.178], [-0.05, 1.235, 0.2], [0.0, 1.1, 0.178]]] as P3[][]), { col: (c) => (c === 0 ? 1.15 : c === 1 ? 0.7 : 1), diag: 0.35, row: (r) => (r === 3 ? 1 : 0.15) }), cloth, over);
  put(f, foldGrid(([[[-0.07, 1.575, 0.05], [-0.16, 1.55, 0.05], [-0.27, 1.485, 0.02]], [[-0.05, 1.51, 0.132], [-0.12, 1.47, 0.165], [-0.22, 1.39, 0.14]], [[-0.03, 1.43, 0.17], [-0.08, 1.37, 0.192], [-0.16, 1.27, 0.168]]] as P3[][]), { col: (c) => (c === 0 ? 1.15 : c === 1 ? 0.7 : 1), diag: 0.35, row: (r) => (r === 2 ? 1 : 0.15) }), cloth, over);
  // 높고 뾰족한 깃: 뒤와 옆이 솟고 앞은 갈라져 두 뿔처럼 선다. 속깃 하나를 더 겹친다
  for (const [q, up, C] of [[0, 1, 13], [1, 0.72, 11]] as const) put(f, foldGrid([0, 1, 2].map((r) => Array.from({ length: C }, (_, c): P3 => { const u = c / (C - 1), a = 0.34 + q * 0.12 + u * (TAU - 0.68 - q * 0.24), o = c % 2, h = (0.05 + 0.055 * r) * up + (r === 2 ? (o ? 0.035 : 0) * up + 0.02 * Math.exp(-(((Math.abs(a > PI ? a - TAU : a) - 0.55) / 0.3) ** 2)) : 0), R = 0.083 - q * 0.014 + r * (0.019 - q * 0.005) + 0.006 * o; return [Math.sin(a) * R, n.y - 0.035 + (r ? h : 0), n.z + 0.004 + Math.cos(a) * R * 1.08]; })), { col: (c) => (c === 0 || c === C - 1 ? 1.1 : c % 2 ? 0.8 : 0.25), diag: 0.15, row: (r) => (r === 2 ? 1.1 : 0) }), cloth, one('spine_03'));
  // 목: 비틀어 접으며 가늘어지는 기둥. 그 위에 거울이 떠 있다
  put(f, foldGrid([[n.y - 0.02, 0.05, 0.002], [n.y + 0.035, 0.038, 0.007], [H.y - 0.015, 0.024, 0.012], [H.y + 0.035, 0.006, 0.014]].map(([y, r, z], i) => Array.from({ length: 7 }, (_, c): P3 => { const a = c / 7 * TAU + i * 0.45; return [Math.sin(a) * r, y, n.z + z + Math.cos(a) * r]; })), { loop: true, col: () => 0.8, diag: 0, row: () => 0 }), cloth, one('neck_01'));

  // 소매: 팔꿈치에서 벌어져 손목 아래로 길고 뾰족하게 늘어진다
  const mk = f.mark(), A = K.arm, F = K.fore, at = (X: typeof A, th: number, l: number, r: number): P3 => X.a.clone().addScaledVector(X.y, l).addScaledVector(X.x, Math.sin(th) * r).addScaledVector(X.z, Math.cos(th) * r).toArray() as P3;
  put(f, foldGrid([[0.06, 0.072], [0.16, 0.074], [A.len + 0.02, 0.068]].map(([l, r], i) => Array.from({ length: 8 }, (_, c) => at(A, c / 8 * TAU + i * 0.2, l + (c % 2 ? 0.014 : 0), r + (c % 2 ? 0.01 : 0)))), { loop: true, col: (c) => (c % 2 ? 0.7 : 0.2), diag: 0.15, row: (r) => (r === 2 ? 0.7 : 0) }), cloth, one('upperarm_l'));
  put(f, foldGrid(([[-0.01, 0.06, 0, 0], [0.1, 0.066, 0.012, 0.01], [F.len - 0.06, 0.07, 0.05, 0.016], [F.len + 0.012, 0.068, 0.1, 0.03]] as const).map(([l, r, drop, tip]) => Array.from({ length: 10 }, (_, c) => { const th = c / 10 * TAU, dn = Math.max(0, Math.sin(th)) ** 1.5; return at(F, th, l - 0.05 * dn * (drop > 0.09 ? 1 : 0) + (c % 2 ? tip : 0), r + drop * dn + (c % 2 ? 0.012 : 0)); })), { loop: true, col: (c) => (c % 2 ? 0.85 : 0.25), diag: 0.15, row: (r) => (r === 3 ? 1.15 : 0) }), cloth, one('lowerarm_l'));
  // 장갑: 손등의 가는 은빛 선과 마디
  { const h = g.at('hand_l'), rod = (a: P3, b: P3, r: number) => f.part(sweep([a, b], [[r, r * 0.6]], { seg: 2, up: [0, 1, 0] }), silver, 'hand_l'); for (let i = 0; i < 4; i++) rod([h.x + 0.012, h.y + 0.017, h.z + 0.004 + (i - 1.5) * 0.004], [h.x + 0.098, h.y + 0.0135, h.z - 0.028 + i * 0.023], 0.0011); f.part(soft(0.012, 0.004, 0.018, 0.0015), silver, 'hand_l', [h.x + 0.014, h.y + 0.0175, h.z + 0.004]); }
  // 손가락 하나하나를 이음매 없이 감싼 얇은 장갑. 마디에서 두 뼈를 섞어 부드럽게 굽는다
  for (const [name, r0] of [['index', 0.0108], ['middle', 0.0112], ['ring', 0.0106], ['pinky', 0.0094], ['thumb', 0.0124]] as const) {
    const J = [1, 2, 3].map((i) => g.at(`${name}_0${i}_l`)), b = [1, 2, 3].map((i) => id(`${name}_0${i}_l`)), d = J[2].clone().sub(J[1]), palm = id('hand_l'), root = J[0].clone().addScaledVector(J[1].clone().sub(J[0]), -0.32), tip = J[2].clone().addScaledVector(d, name === 'thumb' ? 0.95 : 1.05), path = [root, J[0], J[1], J[2], J[2].clone().addScaledVector(d, 0.7), tip], len = path.reduce((L, p, i) => [...L, i ? L[i - 1] + p.distanceTo(path[i - 1]) : 0], [] as number[]);
    const raw = sweep(path.map((p) => p.toArray() as P3), [1, 1.05, 0.98, 0.9, 0.72, 0.12].map((m) => [r0 * m, r0 * m] as [number, number]), { seg: 18, up: [0, 1, 0] }), q = raw.index ? raw.toNonIndexed() : raw, P = q.attributes.position, w = V(); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.count * 3).fill(0.85), 3));
    f['add'](q, glove, (i) => { w.fromBufferAttribute(P, i); let best = 1e9, at = 0; for (let k = 0; k < 5; k++) { const A = path[k], e = path[k + 1].clone().sub(A), t = THREE.MathUtils.clamp(w.clone().sub(A).dot(e) / e.lengthSq(), 0, 1), D = A.clone().addScaledVector(e, t).distanceTo(w); if (D < best) { best = D; at = len[k] + t * (len[k + 1] - len[k]); } } const h = 0.008, x = [1, 2, 3].map((j) => ramp(len[j] - h, len[j] + h, at)); return [[palm, 1 - x[0]], [b[0], x[0] * (1 - x[1])], [b[1], x[1] * (1 - x[2])], [b[2], x[2]]] as Array<[number, number]>; });
  }
  f.mirror(mk);
  // 여밈의 은빛 조임쇠: 작은 타원 거울
  f.part(new THREE.TorusGeometry(0.019, 0.0032, 6, 24).scale(0.75, 1, 1), silver, 'spine_03', M([0.0, 1.4, 0.214], [-0.3, 0, 0.35])); f.part(ball(0.011, 0.016, 0.004, 10), glove, 'spine_03', M([0.0, 1.4, 0.213], [-0.3, 0, 0.35]));
}

/* ───────────── 거울 · 은하 ───────────── */
/** 거울의 반지름 (가로, 세로) */
const RX = 0.128, RY = 0.178;
const ovalOf = (rx: number, ry: number, z: number, n = 64): P3[] => Array.from({ length: n + 1 }, (_, i): P3 => { const a = i / n * TAU; return [Math.sin(a) * rx, Math.cos(a) * ry, z]; });
/** 타원 틀: 바깥 테와 안 테, 그 사이의 새김 눈금. RX·RY 를 1 로 하지 않고 m 로 짓는다 */
const rimOf = (rx: number, ry: number, k: number): Array<Bit<'silver' | 'dark'>> => {
  const o: Array<Bit<'silver' | 'dark'>> = [], tube = (a: number, z: number, r: number, h: number, key: 'silver' | 'dark') => o.push([key, sweep(ovalOf(rx + a, ry + a, z), [[r, h]], { seg: 96, up: [0, 0, 1], sec: [[1, 0], [0.6, 0.8], [-0.6, 0.8], [-1, 0], [-0.6, -0.8], [0.6, -0.8]] })]);
  tube(0.013 * k, 0.0, 0.0115 * k, 0.012 * k, 'dark'); tube(0.001 * k, 0.009 * k, 0.0042 * k, 0.0045 * k, 'silver'); tube(0.0245 * k, 0.004 * k, 0.0046 * k, 0.0075 * k, 'silver'); tube(0.013 * k, 0.0125 * k, 0.0016 * k, 0.0016 * k, 'silver'); tube(0.013 * k, -0.013 * k, 0.012 * k, 0.003 * k, 'silver');
  const N = 56; for (let i = 0; i < N; i++) { const a = i / N * TAU, big = i % 7 === 0, w = (big ? 0.0032 : 0.0013) * k, h = (big ? 0.016 : 0.011) * k, x = Math.sin(a) * (rx + 0.013 * k), y = Math.cos(a) * (ry + 0.013 * k), t = Math.atan2(Math.sin(a) / rx, Math.cos(a) / ry); o.push(['silver', new THREE.BoxGeometry(w, h, 0.003 * k), M([x, y, 0.0115 * k], [0, 0, -t])]); } return o;
};
const headRim = once(() => pack(rimOf(RX, RY, 1))), disc = once(() => new THREE.CircleGeometry(1, 48));
const GALAXY = /* glsl */`
float h1(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return n2(p)*.5+n2(p*2.1+3.)*.27+n2(p*4.3+9.)*.15+n2(p*8.7)*.08; }
float star(vec2 p,float f,float d,float s){ vec2 g=p*f,c=floor(g); vec2 r=vec2(h1(c),h1(c+7.)); return step(d,h1(c+19.))*smoothstep(s,0.,length(fract(g)-.2-.6*r)); }
vec3 galaxy(vec2 q,float t,float hot){ vec2 c=q-vec2(-.10,.06); c=mat2(.95,.42,-.72,1.25)*c; float r=length(c),a=atan(c.y,c.x),w=a*2.-6.6*log(r+.05)-t*.35; float cl=fb(vec2(a*1.4+3.*r-t*.05,r*7.)+fb(q*4.)*1.4); float arm=pow(.5+.5*cos(w+cl*1.5),2.2),arm2=pow(.5+.5*cos(w*1.+2.2+cl*2.4),5.);
 vec3 deep=mix(vec3(.012,.012,.05),vec3(.035,.02,.10),fb(q*2.3+t*.02)); vec3 col=deep+vec3(.10,.09,.52)*arm*exp(-r*1.8)*.46+vec3(.42,.16,.80)*arm2*exp(-r*2.1)*.26+vec3(.10,.68,.86)*arm*arm*(.25+cl)*exp(-r*2.7)*1.5+vec3(.02,.30,.36)*smoothstep(-.1,-.9,q.y)*cl*.55; col*=.55+.9*cl; col+=vec3(.45,.9,1.)*exp(-r*r*150.)*1.1+vec3(1.)*exp(-r*r*700.)*2.2+vec3(.12,.34,.8)*exp(-r*r*12.)*.4;
 float tw=.7+.3*sin(t*2.+q.x*40.); col+=vec3(.8,.92,1.)*(star(q,13.,.72,.10)*tw+star(q+4.,24.,.66,.12)*.8+star(q+8.,46.,.6,.2)*.45*(.3+arm)); return col*(1.+hot*.9); }`;
/** 은하가 도는 거울 속. uK 켜진 정도 · uHot 달아오름 · uMelt 스러짐. 보는 쪽에 따라 속이 깊게 비친다 */
function galaxyMat(melt: { value: number }, o: { edge?: number; fold?: boolean } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: !!o.fold, uniforms: { uT: { value: 0 }, uK: { value: 1 }, uHot: { value: 0 }, uMelt: melt, uTint: { value: new THREE.Color(0x9a80ff) } }, vertexShader: 'varying vec2 q; varying vec3 v; void main(){ q=position.xy; vec4 e=modelViewMatrix*vec4(position,1.); vec3 n=normalize(modelViewMatrix[2].xyz),x=normalize(modelViewMatrix[0].xyz),y=normalize(modelViewMatrix[1].xyz),d=normalize(e.xyz); v=vec3(dot(d,x),dot(d,y),dot(d,n)); gl_Position=projectionMatrix*e; }',
    fragmentShader: `varying vec2 q; varying vec3 v; uniform float uT,uK,uHot,uMelt; uniform vec3 uTint; ${GALAXY}
void main(){ float r=length(q); if(uMelt>0.&&fb(q*5.)<uMelt*1.1-.1) discard; float dz=max(.25,abs(v.z)); vec2 p=q+v.xy/dz*.16; ${o.fold ? 'p=p*(1.+.5*(1.-uK)); float sw=(1.-uK)*2.5*r; p=mat2(cos(sw),sin(sw),-sin(sw),cos(sw))*p;' : ''}
 vec3 c=galaxy(p,uT,uHot)*smoothstep(0.,.6,uK); float in_=smoothstep(1.,.80,r); c*=mix(.32,1.,in_); c+=uTint*smoothstep(.86,1.,r)*${(o.edge ?? 0.25).toFixed(2)}*(1.+uHot); float gl=pow(1.-abs(v.z),3.); c+=vec3(.35,.5,.7)*gl*.35+vec3(.7,.85,1.)*smoothstep(.10,0.,abs(dot(q,vec2(.62,.78))+.42+v.x*.5))*.05;
 gl_FragColor=vec4(c,${o.fold ? 'smoothstep(1.,.985,r)' : '1.'});
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
}

/* ───────────── 따로 움직이는 것 ───────────── */
interface Look2 { /** 망토를 오므림 · 벌림 · 감아 돎(라디안) */ shut: number; flare: number; wind: number; /** 유리 세모가 퍼짐 · 앞으로 모임 · 빠르기 */ spread: number; aim: number; whirl: number; /** 은하의 밝기 */ hot: number }
interface Play { hand?: (t: number, A: Arms) => void; look?: (t: number, L: Look2) => void }
const PLAYS = new WeakMap<Act, Play>(), play = (a: Act, s: Play): Act => { PLAYS.set(a, s); return a; };
const SHARDS = 14;
const shardGeo = once(() => { const h = 0.12, A: P3 = [0, 1, 0], B: P3 = [-0.82, -0.62, 0], C: P3 = [0.74, -0.72, 0], z = (p: P3, d: number): P3 => [p[0], p[1], d], T: FoldTri[] = [{ p: [z(A, h), z(B, h), z(C, h)], e: [1.2, 1.2, 1.2] }, { p: [z(A, -h), z(C, -h), z(B, -h)], e: [1.2, 1.2, 1.2] }]; for (const [a, b] of [[A, B], [B, C], [C, A]]) T.push({ p: [z(a, h), z(a, -h), z(b, h)], e: [0, 0, 0] }, { p: [z(b, h), z(a, -h), z(b, -h)], e: [0, 0, 0] }); return voidGeo(T); });
/** 뒤에 옅게 걸린 궤도 고리 */
const orbits = once(() => { const pos: number[] = [], col: number[] = []; for (const [r, w, a0, a1, k] of [[0.3, 0.0016, 0.5, 3.4, 0.8], [0.385, 0.002, 2.2, 6.1, 1], [0.47, 0.0014, -1.1, 1.5, 0.6], [0.335, 0.001, 3.9, 6.6, 0.5]]) for (let i = 0; i < 48; i++) { const q = [i, i + 1].map((j) => { const u = j / 48, a = mix(a0, a1, u), b = Math.sin(PI * u) * k; return [Math.sin(a), Math.cos(a), b]; }), P = (e: number, s: number) => { pos.push(q[e][0] * (r + s * w), q[e][1] * (r + s * w) * 1.12, 0); col.push(q[e][2], q[e][2], q[e][2]); }; P(0, -1); P(1, -1); P(0, 1); P(0, 1); P(1, -1); P(1, 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; });

/** 접힌 천 한 장: 줄 R × 칸 C 의 점을 화면마다 옮겨 적는다 */
function sheet(R: number, C: number, loop: boolean, rest: (r: number, c: number) => P3, mat: THREE.Material, lines: Parameters<typeof foldGrid>[1]): { mesh: THREE.Mesh; pts: P3[][]; push: () => void } {
  const pts: P3[][] = Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => rest(r, c))), T = foldGrid(pts, { ...lines, loop }), N = T.length * 9, g = new THREE.BufferGeometry(), F = new Float32Array(N), bind = new Float32Array(N), edge = new Float32Array(N); T.forEach((t, i) => { t.p.forEach((p, v) => bind.set(p, i * 9 + v * 3)); edge.set(foldEdges(t), i * 9); });
  const pos = new THREE.BufferAttribute(F, 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N).fill(0.577), 3)); g.setAttribute('color', new THREE.BufferAttribute(edge, 3)); g.setAttribute('bindPos', new THREE.BufferAttribute(bind, 3)); const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return { mesh, pts, push: () => { let o = 0; for (const t of T) for (const p of t.p) { F[o++] = p[0]; F[o++] = p[1]; F[o++] = p[2]; } pos.needsUpdate = true; } };
}
const CR = 6, CC = 19, SR = 7, SC = 14, OPEN = 0.9;
function riftGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const root = doll.root, live = doll.live, arms = new Arms(doll, fig), pace = new Pace(); live.uRimK.value = 0.11; for (const m of doll.mesh.material as THREE.MeshStandardMaterial[]) if (Math.abs(m.roughness - FOLD) < 1e-4) dusk(m);
  const night = paint(NIGHT, live); dusk(night); const silver = paint(SILVER, live), dark = paint({ color: 0x1b2030, kind: 'steel', metal: 0.6, rough: 0.4, freq: 60, bump: 1 }, live);
  // 거울: 머리뼈에 달린 틀 · 은하 · 뒤판
  const hb = fig.id('Head'), H = fig.at('Head'), hold = new THREE.Group(), head = new THREE.Group(); hold.matrixAutoUpdate = false; hold.matrix.copy(fig.inv[hb]); doll.bones[hb].add(hold); hold.add(head); const HC = V([0, H.y + 0.185, H.z + 0.03]); head.position.copy(HC);
  for (const [k, g] of headRim()) { const o = new THREE.Mesh(g, k === 'silver' ? silver : dark); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; head.add(o); } const gm = galaxyMat(live.uMelt), face = new THREE.Mesh(disc(), gm); face.scale.set(RX + 0.006, RY + 0.006, 1); face.position.z = 0.002; head.add(face);
  { const N = 14, g = foldPaper([1, 0.62, 0.02].map((r, i) => Array.from({ length: N }, (_, c): P3 => { const a = (c + i * 0.5) / N * TAU; return [Math.sin(a) * (RX + 0.012) * r, Math.cos(a) * (RY + 0.012) * r, [-0.008, -0.034, -0.05][i]]; })).flatMap((row, i, G) => (i < G.length - 1 ? foldGrid([row, G[i + 1]], { loop: true, col: () => 0.8, diag: 0.5, row: () => 0.6 }) : []))); g.setAttribute('bindPos', g.attributes.position.clone()); const o = new THREE.Mesh(g, night); o.castShadow = true; o.frustumCulled = false; head.add(o); }
  const om = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8fdcf0), vertexColors: true, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), orb = new THREE.Mesh(orbits(), om); orb.position.z = -0.07; orb.frustumCulled = false; orb.renderOrder = 3; head.add(orb);
  const glass = voidPaper({ alpha: 0.32, w: 0.05, stars: 2.4 }), shards = new THREE.InstancedMesh(shardGeo(), glass, SHARDS); shards.frustumCulled = false; shards.renderOrder = 4; root.add(shards); for (let i = 0; i < SHARDS; i++) shards.setColorAt(i, new THREE.Color(0, 0, 0));
  // 망토와 아랫자락
  const cloakAt = (r: number, c: number): P3 => { const u = r / (CR - 1), a = OPEN + c / (CC - 1) * (TAU - OPEN * 2); return [Math.sin(a) * mix(0.27, 0.47, u ** 0.8), mix(1.4, 0.3, u), Math.cos(a) * mix(0.15, 0.38, u ** 0.8) - 0.012]; }, skirtAt = (r: number, c: number): P3 => { const u = r / (SR - 1), a = c / SC * TAU, R = [0.135, 0.166, 0.176, 0.17, 0.148, 0.112, 0.06][r]; return [Math.sin(a) * R, mix(0.99, 0.07, u) + (r === SR - 1 ? (c % 2 ? 0.16 + 0.16 * rnd(c) : 0.16 * rnd(c + 4)) : 0), Math.cos(a) * R]; };
  const cloak = sheet(CR, CC, false, cloakAt, night, { col: (c) => (c === 0 || c === CC - 1 ? 1.15 : c % 2 ? 0.85 : 0.2), diag: 0.18, row: (r) => (r === CR - 1 ? 1.15 : r === 0 ? 0.3 : 0.1) }), skirt = sheet(SR, SC, true, skirtAt, night, { col: (c) => (c % 2 ? 0.75 : 0.2), diag: 0.2, row: (r) => (r === 0 ? 0 : 0.12) }); root.add(cloak.mesh, skirt.mesh);
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { for (const q of [night, silver, dark, gm, om, glass]) q.dispose(); cloak.mesh.geometry.dispose(); skirt.mesh.geometry.dispose(); shards.dispose(); });
  const s3 = fig.id('spine_03'), pv = fig.id('pelvis'), inv = new THREE.Matrix4(), Mc = new THREE.Matrix4(), Mp = new THREE.Matrix4(), Mh = new THREE.Matrix4(), X = new THREE.Matrix4(), v = V(), w = V(), now = V(), was = V(), vel = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color(), size = V();
  /** 줄마다 늦게 따라오는 끌림 (x, z, 돎) 과 그 빠르기 */
  const lag = Array.from({ length: SR }, () => ({ x: 0, z: 0, a: 0, vx: 0, vz: 0, va: 0 })), L: Look2 = { shut: 0, flare: 0, wind: 0, spread: 0, aim: 0, whirl: 0, hot: 0 }, D: Look2 = { ...L }, KEYS = Object.keys(L) as Array<keyof Look2>, sp = Array.from({ length: SHARDS }, (_, i) => ({ p: V(), a: i / SHARDS * TAU, first: true })); let T = Math.random() * 20, yaw0 = 0, first = true, spin = 0;
  return (act, at, dead, dt) => {
    T += dt; const F = act && dead < 0 ? PLAYS.get(act) : undefined, go = ramp(0.3, 1.6, pace.step(root, dt)), h = Math.min(dt, 0.04), down = ramp(0.25, 1.15, dead), b = Math.sin(T * 1.1), melt = Math.min(1, live.uMelt.value);
    /* 팔: 왼손은 손바닥을 위로 해 가슴 앞에, 오른손은 허리께에 가볍게 늘어뜨린다. 나아갈 때는 뒤로 흘린다 */
    const low = dead >= 0 ? -(fall.sway!(dead).up ?? 0) : -0.2, lay = ramp(0.45, 1.05, dead);
    arms.begin(); if (dead >= 0) { arms.put(1, [0.4, low + 0.045 + 0.35 * (1 - lay), 0.88], [0.25, -0.05, 1], [0.1, -1, 0], lay); arms.put(0, [-0.46, low + 0.045 + 0.3 * (1 - lay), 0.66], [-0.65, -0.05, 0.75], [0, -1, 0], lay); } else { arms.put(1, [0.2, 1.16 + 0.008 * b, 0.27], [-0.42, 0.12, 0.9], [-0.2, 0.96, -0.15], 1); arms.put(0, [-0.26, 1.0 - 0.006 * b, 0.17], [0.12, -0.8, 0.55], [0.75, 0.05, -0.6], 1); arms.put(1, [0.35, 1.05, 0.12], [0.35, -0.9, 0.1], [-0.6, 0, 0.8], go * 0.85); arms.put(0, [-0.35, 1.05, 0.12], [-0.35, -0.9, 0.1], [0.6, 0, 0.8], go * 0.85); F?.hand?.(at, arms); } arms.step(dt, F || dead >= 0 ? 50 : 8);
    for (const k of KEYS) D[k] = 0; F?.look?.(at, D); { const r = 1 - Math.exp(-dt * (F ? 40 : 7)); for (const k of KEYS) L[k] += (D[k] - L[k]) * r; }
    root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert(); Mc.multiplyMatrices(inv, doll.bones[s3].matrixWorld).multiply(fig.inv[s3]); Mp.multiplyMatrices(inv, doll.bones[pv].matrixWorld).multiply(fig.inv[pv]);
    /* 끌림: 몸이 간 만큼 아랫단이 뒤에 남고, 돌면 늦게 감긴다 */
    now.copy(root.position); const K = root.scale.x || 1; w.set(0, 0, 1).applyQuaternion(root.quaternion); const yaw = Math.atan2(w.x, w.z); let dy = yaw - yaw0; dy -= Math.round(dy / TAU) * TAU; yaw0 = yaw; if (dt > 0 && !first) { v.copy(now).sub(was).multiplyScalar(1 / (dt * K)); if (v.length() > 9) v.set(0, 0, 0); v.applyQuaternion(q.setFromAxisAngle(w.set(0, 1, 0), -yaw)); vel.lerp(v, 1 - Math.exp(-dt * 9)); } was.copy(now); if (first) dy = 0; first = false;
    lag.forEach((l, i) => { const u = i / (SR - 1), st = mix(90, 26, u), dm = mix(13, 6.5, u), gx = -vel.x * 0.12 * u, gz = -vel.z * 0.13 * u; l.vx += ((gx - l.x) * st - l.vx * dm) * h; l.vz += ((gz - l.z) * st - l.vz * dm) * h; l.x += l.vx * h; l.z += l.vz * h; l.a -= dy * u; l.va += (-l.a * st - l.va * dm) * h; l.a = THREE.MathUtils.clamp(l.a + l.va * h, -1.4, 1.4); });
    const floor = low + 0.012;
    const row = (S: typeof cloak, R: number, C: number, rest: (r: number, c: number) => P3, Mx: THREE.Matrix4, top: P3, mode: 0 | 1) => {
      const tp = w.set(...top).applyMatrix4(Mx).clone(); for (let r = 0; r < R; r++) { const u = r / (R - 1), l = lag[Math.round(u * (SR - 1))], stiff = mix(mix(1, 0.12, u ** 0.7), mode ? 0.12 : 0.85, down), twist = l.a + L.wind * u * (mode ? 1.3 : 0.9) + 0.04 * u * Math.sin(T * 0.9 + u * 2);
        for (let c = 0; c < C; c++) { const p = rest(r, c), odd = c % 2, tip = r === R - 1; let x = p[0], y = p[1], z = p[2]; const wave = u * (0.014 * Math.sin(T * 1.7 + c * 1.3 - u * 3) + 0.01 * Math.sin(T * 2.6 + c * 2.1));
          if (!mode) { const k = (1 + (odd ? 0.075 : -0.03) * (0.3 + u)) * (1 + 0.16 * L.flare * u - 0.4 * L.shut * (0.25 + 0.75 * u)) + wave * 2; x *= k; z *= k * (1 + 0.1 * L.flare * u); if (L.shut > 0.01) { const a0 = Math.atan2(x, z), side = Math.sign(a0) || 1, close = L.shut * 0.42 * Math.exp(-((Math.abs(a0) - OPEN) / 0.6)), R0 = Math.hypot(x, z); x = Math.sin(a0 - side * close) * R0; z = Math.cos(a0 - side * close) * R0; } if (tip) y += (odd ? -0.12 : 0.07) * (0.7 + 0.6 * rnd(c)) - 0.05 * Math.sin(c / (C - 1) * PI) + (c < 3 || c > C - 4 ? 0.06 : 0); y += 0.12 * L.flare * u * u; }
          else { const k = (1 + (odd ? 0.1 + 0.16 * u : -0.05 - 0.12 * u)) * (1 + 0.25 * L.flare * Math.sin(u * PI)) + wave * 2; x *= k; z *= k; if (r > 0 && !tip) y += odd ? 0.02 : -0.02; }
          const ca = Math.cos(twist), sa = Math.sin(twist), X1 = x * ca + z * sa, Z1 = z * ca - x * sa; v.set(X1, y, Z1).applyMatrix4(Mx); const px = tp.x + X1 - top[0], py = tp.y + y - top[1], pz = tp.z + Z1 - top[2]; const o = S.pts[r][c]; o[0] = mix(px, v.x, stiff) + l.x; o[1] = mix(py, v.y, stiff) + 0.35 * Math.hypot(l.x, l.z) * u; o[2] = mix(pz, v.z, stiff) + l.z;
          // 쓰러지면 받쳐 줄 몸이 사라진 천이 땅으로 내려앉아 겹겹이 퍼진다
          if (down > 0) { const out = Math.max(0, floor + 0.02 - o[1]), wide = 1 + (mode ? 0.9 : 0.35) * u * down; o[2] -= out * (mode ? 0.62 : 0.5) * down; o[0] = tp.x + (o[0] - tp.x) * wide + 0.05 * u * Math.sin(c * 2.3) * down; const h1 = floor + (mode ? 0.02 + 0.05 * Math.abs(Math.sin(c * 1.9 + r)) : mix(0.3, 0.05 + 0.07 * odd, Math.min(1, u * 1.35))); if (o[1] > h1) o[1] = mix(o[1], h1, down * (mode ? 1 : ramp(0.15, 0.6, u))); } o[1] = Math.max(o[1], floor + (odd ? 0.035 : 0.006) * (0.5 + rnd(c * 3 + r)) * (0.4 + 0.6 * down)); } } S.push(); };
    row(cloak, CR, CC, cloakAt, Mc, [0, 1.4, 0], 0); row(skirt, SR, SC, skirtAt, Mp, [0, 0.99, 0], 1);
    /* 거울과 유리 세모 */
    const off = ramp(0.5, 1.6, dead); gm.uniforms.uT.value = T; gm.uniforms.uHot.value = L.hot + 0.12 * Math.sin(T * 1.4) + 0.35 * Math.max(0, live.uHeat.value - 1); gm.uniforms.uK.value = 1 - 0.93 * off; head.position.y = HC.y + 0.006 * Math.sin(T * 1.6) * (1 - down); head.rotation.set(0.0, 0, 0.03 * Math.sin(T * 0.8)); orb.rotation.z = T * 0.12; om.opacity = 0.2 * (1 - off) * (1 - melt) * (1 + L.hot); orb.scale.setScalar(1 + 0.5 * L.spread);
    Mh.multiplyMatrices(inv, hold.matrixWorld); spin += dt * (0.32 + 2.2 * L.whirl); glass.uniforms.uTime.value = T; glass.uniforms.uK.value = (1 - melt) * (1 - 0.4 * off); glass.uniforms.uHot.value = 0.12 + 0.5 * L.hot;
    sp.forEach((s, i) => { const a = s.a + spin * (i % 2 ? 1 : 0.8), R = 1.42 + 0.5 * rnd(i + 3) + 0.9 * L.spread, k = 0.013 + 0.017 * rnd(i + 11) ** 1.5; v.set(Math.sin(a) * RX * R * 1.08, Math.cos(a) * RY * R, -0.03 + 0.05 * Math.sin(a * 2 + i) + 0.03 * Math.sin(T + i)).add(HC).applyMatrix4(Mh); if (L.aim > 0.01) { const g = i / SHARDS * TAU + T * 3; w.set(Math.sin(g) * 0.13, 1.32 + Math.cos(g) * 0.13, 0.68 + 0.05 * (i % 3)); v.lerp(w, L.aim); }
      if (dead > 0.35) { const f2 = dead - 0.35 - 0.03 * (i % 5), g = i * 2.4; if (f2 > 0) { w.set(Math.sin(g) * (0.3 + 0.45 * rnd(i)), low + 0.012 + 0.01 * rnd(i), 0.95 + Math.cos(g) * (0.25 + 0.4 * rnd(i + 5))); const y1 = Math.max(w.y, s.p.y - (0.5 + 9 * f2) * dt); s.p.x += (w.x - s.p.x) * Math.min(1, dt * 3); s.p.z += (w.z - s.p.z) * Math.min(1, dt * 3); s.p.y = y1; } } else if (s.first) { s.p.copy(v); s.first = false; } else s.p.lerp(v, 1 - Math.exp(-dt * (F ? 14 : 5 + i % 4)));
      const lie = dead > 0.35 ? ramp(0.08, 0.0, s.p.y - low - 0.012) : 0; q.setFromEuler(e.set(T * (0.4 + 0.3 * rnd(i)) + i, T * 0.5 + i * 2, i)); if (lie > 0) q.slerp(q2.setFromEuler(e.set(-PI / 2, 0, i)), lie); X.compose(s.p, q, size.setScalar(k * (1 + 0.35 * L.aim))); shards.setMatrixAt(i, X); shards.setColorAt(i, col.setRGB(0.1 + 0.6 * L.aim, 0, 0)); }); shards.instanceMatrix.needsUpdate = true; if (shards.instanceColor) shards.instanceColor.needsUpdate = true; shards.visible = melt < 0.98;
  };
}

/* ───────────── 동작 ───────────── */
type Bend = ReturnType<NonNullable<Act['bend']>>;
const CUT = 0.28, PUSH = 0.3;
/** 가르기: 왼어깨 위로 거둔 오른손이 비스듬히 허공을 긋고, 그 끝에서 세모 하나가 날아간다 */
const slash: Act = play({ keys: [[0, 'idle', 0.2], [0.95, 'idle', 1.1]], hit: CUT, heat: (t) => 1 + 0.8 * bell(CUT, 0.09, t), sway: (t) => { const a = hump(0, 0.17, 0.2, 0.29, t), b = hump(0.18, 0.31, 0.46, 0.9, t); return { fwd: -0.05 * a + 0.1 * b, yaw: 0.12 * a - 0.14 * b, pitch: 0.05 * b, up: 0.02 * a }; },
  bend: (t) => { const a = hump(0, 0.17, 0.2, 0.3, t), b = hump(0.18, 0.31, 0.48, 0.92, t); return { spine_02: [0, 0.14 * a - 0.14 * b, 0.03 * a], spine_03: [0.03 * b, 0.2 * a - 0.22 * b, 0.04 * a], Head: [0.05 * a, -0.3 * a + 0.34 * b, -0.06 * a] } as Bend; } },
  { hand: (t, A) => { const a = hump(0, 0.17, 0.2, 0.28, t), b = hump(0.19, CUT + 0.02, 0.44, 0.92, t); A.put(0, [0.13, 1.56, 0.26], [0.55, 0.75, -0.15], [-0.1, -0.2, -0.95], a); A.put(0, [-0.3, 1.2, 0.5], [-0.35, -0.12, 0.93], [0.25, -0.95, 0], b); }, look: (t, L) => { L.hot = 0.5 * bell(CUT, 0.1, t); L.wind = 0.35 * hump(0, 0.17, 0.2, 0.3, t) - 0.35 * hump(0.2, 0.34, 0.45, 0.9, t); L.spread = 0.3 * bell(CUT, 0.1, t); } });
/** 밀어 보내기: 세모들이 왼손바닥 앞에 고리로 모였다가 한꺼번에 튀어 나간다 */
const thrust: Act = play({ keys: [[0, 'idle', 1.2], [1.0, 'idle', 2.1]], hit: PUSH, heat: (t) => 1 + 1 * bell(PUSH, 0.1, t), sway: (t) => { const a = hump(0, 0.18, 0.22, 0.31, t), b = hump(0.2, 0.32, 0.48, 0.95, t); return { fwd: -0.06 * a + 0.13 * b, yaw: 0.1 * a - 0.12 * b, pitch: -0.03 * a + 0.07 * b }; },
  bend: (t) => { const a = hump(0, 0.18, 0.22, 0.32, t), b = hump(0.2, 0.32, 0.5, 0.96, t); return { spine_02: [-0.04 * a + 0.05 * b, 0.12 * a - 0.14 * b, 0], spine_03: [-0.04 * a + 0.05 * b, 0.16 * a - 0.2 * b, 0], Head: [-0.05 * b, -0.24 * a + 0.3 * b, 0] } as Bend; } },
  { hand: (t, A) => { const a = hump(0, 0.18, 0.22, 0.3, t), b = hump(0.21, PUSH + 0.01, 0.5, 0.96, t); A.put(1, [0.24, 1.3, 0.16], [-0.15, 0.95, 0.25], [-0.2, -0.2, 0.95], a); A.put(1, [0.1, 1.36, 0.56], [-0.05, 0.95, 0.28], [0, -0.28, 0.95], b); A.put(0, [-0.35, 1.06, 0.12], [-0.2, -0.85, 0.3], [0.7, 0, -0.7], b); }, look: (t, L) => { L.aim = hump(0.02, 0.2, 0.27, 0.36, t); L.whirl = L.aim; L.hot = 0.5 * bell(PUSH, 0.1, t); } });
/** 공간 접기: 두 팔을 벌려 공간의 양끝을 잡고 0.60초에 두 손바닥을 맞붙여 접는다 */
export const FOLD_AT = 0.6;
const press: Act = play({ keys: [[0, 'idle', 0], [1.15, 'idle', 1.1]], heat: (t) => 1 + 1.6 * bell(FOLD_AT, 0.14, t), sway: (t) => { const a = hump(0, 0.28, 0.42, 0.58, t), b = hump(0.46, FOLD_AT, 0.76, 1.12, t); return { up: 0.05 * a - 0.03 * b, fwd: -0.04 * a + 0.06 * b, pitch: -0.05 * a + 0.07 * b }; },
  bend: (t) => { const a = hump(0, 0.28, 0.42, 0.58, t), b = hump(0.46, FOLD_AT, 0.78, 1.12, t); return { spine_02: [-0.08 * a + 0.07 * b, 0, 0], spine_03: [-0.1 * a + 0.08 * b, 0, 0], clavicle_l: [0, 0.08 * a, 0.05 * a], clavicle_r: [0, -0.08 * a, -0.05 * a], Head: [0.06 * a + 0.04 * b, 0, 0] } as Bend; } },
  { hand: (t, A) => { const a = hump(0, 0.26, 0.42, 0.56, t), b = hump(0.45, FOLD_AT, 0.78, 1.1, t); A.put(1, [0.58, 1.44, 0.3], [0.45, 0.35, 0.82], [-0.85, 0, 0.5], a); A.put(0, [-0.58, 1.44, 0.3], [-0.45, 0.35, 0.82], [0.85, 0, 0.5], a); A.put(1, [0.022, 1.28, 0.42], [0.02, 0.45, 0.9], [-1, 0, 0], b); A.put(0, [-0.022, 1.28, 0.42], [-0.02, 0.45, 0.9], [1, 0, 0], b); },
    look: (t, L) => { const a = hump(0, 0.28, 0.42, 0.56, t), b = hump(0.48, FOLD_AT, 0.74, 1.05, t); L.flare = 0.9 * a - 0.2 * b; L.shut = 0.4 * b; L.spread = a - 0.35 * b; L.hot = 0.4 * a + 1.1 * bell(FOLD_AT, 0.12, t); L.whirl = a; } });
/** 균열 절단: 손날을 머리 위로 세웠다가 0.36초에 앞으로 곧게 내리긋는다 */
export const RIFT_AT = 0.36;
const cleave: Act = play({ keys: [[0, 'idle', 0], [1.05, 'idle', 1]], heat: (t) => 1 + 1.4 * hump(0.28, RIFT_AT, 0.45, 0.9, t), sway: (t) => { const a = hump(0, 0.23, 0.27, 0.36, t), b = hump(0.26, 0.38, 0.56, 1.0, t); return { up: 0.06 * a - 0.05 * b, fwd: -0.06 * a + 0.16 * b, pitch: -0.06 * a + 0.12 * b }; },
  bend: (t) => { const a = hump(0, 0.23, 0.27, 0.37, t), b = hump(0.26, 0.38, 0.58, 1.02, t); return { spine_01: [-0.05 * a + 0.08 * b, 0, 0], spine_02: [-0.1 * a + 0.12 * b, -0.1 * a + 0.1 * b, 0], spine_03: [-0.12 * a + 0.12 * b, -0.16 * a + 0.18 * b, 0.05 * a], clavicle_r: [0, 0, -0.2 * a], Head: [0.12 * a - 0.2 * b, 0.2 * a - 0.22 * b, 0] } as Bend; } },
  { hand: (t, A) => { const a = hump(0, 0.23, 0.27, 0.34, t), b = hump(0.27, RIFT_AT + 0.01, 0.56, 1.0, t); A.put(0, [-0.16, 1.94, 0.02], [0.05, 0.98, -0.2], [1, 0, 0.1], a); A.put(0, [-0.06, 1.0, 0.56], [0, -0.35, 0.94], [1, 0, 0], b); A.put(1, [0.3, 1.24, 0.2], [0.15, 0.3, 0.95], [-0.6, -0.8, 0], a); A.put(1, [0.42, 1.12, 0.1], [0.45, -0.7, 0.1], [-0.7, 0, 0.7], b); }, look: (t, L) => { L.hot = 0.9 * bell(RIFT_AT + 0.02, 0.12, t); L.flare = 0.6 * hump(0.27, 0.42, 0.55, 0.95, t); L.spread = 0.5 * hump(0.05, 0.25, 0.3, 0.45, t); } });
/** 위상 관문: 두 팔로 망토를 휘감으며 한 점으로 오므라든다 (0.10초에 건너뜀). 건너간 자리에서 망토를 펼쳐 선다 */
export const GATE_AT = 0.1;
const slip: Act = play({ whole: true, keys: [[0, 'idle', 0], [0.8, 'idle', 0.7]], heat: (t) => 1 + 2.4 * bell(0.12, 0.12, t), sway: (t) => { const a = hump(0, 0.1, 0.16, 0.36, t), b = hump(0.18, 0.36, 0.44, 0.78, t); return { up: 0.05 * a, yaw: -0.5 * a, pitch: 0.1 * a - 0.04 * b, fwd: 0.05 * a }; },
  bend: (t) => { const a = hump(0, 0.1, 0.16, 0.36, t), b = hump(0.18, 0.36, 0.44, 0.78, t); return { spine_02: [0.12 * a - 0.06 * b, 0, 0], spine_03: [0.14 * a - 0.08 * b, 0, 0], Head: [0.1 * a, 0.3 * a, 0] } as Bend; } },
  { hand: (t, A) => { const a = hump(0, 0.1, 0.16, 0.32, t), b = hump(0.18, 0.36, 0.46, 0.78, t); A.put(1, [-0.05, 1.34, 0.27], [-0.92, 0.25, 0.2], [-0.1, -0.1, -1], a); A.put(0, [0.05, 1.26, 0.3], [0.92, 0.25, 0.2], [0.1, -0.1, -1], a); A.put(1, [0.52, 1.18, 0.2], [0.75, -0.1, 0.6], [0, -0.75, 0.6], b); A.put(0, [-0.52, 1.18, 0.2], [-0.75, -0.1, 0.6], [0, -0.75, 0.6], b); }, look: (t, L) => { const a = hump(0, 0.09, 0.16, 0.34, t), b = hump(0.2, 0.36, 0.46, 0.78, t); L.shut = 1.25 * a; L.wind = 1.5 * a - 0.4 * b; L.flare = b; L.spread = -0.3 * a + 0.6 * b; L.hot = 1.4 * a; L.whirl = 2 * a; } });
/** 큰 접기: 높이 떠올라 두 팔로 하늘을 들어 올렸다가 0.80초에 온몸으로 내리눌러 접는다 */
export const BIG_AT = 0.8;
const collapse: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.9, 'idle', 1.8]], heat: (t) => 1 + 1.4 * ramp(0, 0.6, t) * ramp(1.8, 1.1, t) + 1.6 * bell(BIG_AT, 0.12, t), sway: (t) => { const a = hump(0, 0.52, 0.64, BIG_AT, t), b = hump(0.68, BIG_AT + 0.02, 1.2, 1.8, t); return { up: 0.3 * a - 0.04 * b, pitch: -0.07 * a + 0.13 * b, fwd: 0.08 * b }; },
  bend: (t) => { const a = hump(0, 0.5, 0.64, BIG_AT, t), b = hump(0.66, BIG_AT + 0.02, 1.2, 1.8, t); return { spine_01: [-0.06 * a + 0.08 * b, 0, 0], spine_02: [-0.12 * a + 0.12 * b, 0, 0], spine_03: [-0.14 * a + 0.12 * b, 0, 0], clavicle_l: [0, 0, 0.22 * a], clavicle_r: [0, 0, -0.22 * a], Head: [-0.12 * a + 0.02 * b, 0, 0] } as Bend; } },
  { hand: (t, A) => { const o = hump(0, 0.24, 0.3, 0.52, t), a = hump(0.26, 0.54, 0.64, BIG_AT - 0.02, t), b = hump(0.64, BIG_AT, 1.22, 1.78, t); for (const [i, s] of [[1, 1], [0, -1]] as const) { A.put(i, [s * 0.56, 1.12, 0.22], [s * 0.7, -0.1, 0.7], [0, 0.95, 0.2], o); A.put(i, [s * 0.36, 1.92, 0.12], [s * 0.25, 0.8, 0.5], [0, 0.55, -0.85], a); A.put(i, [s * 0.17, 0.98, 0.46], [-s * 0.15, 0.1, 1], [0, -1, 0.1], b); } },
    look: (t, L) => { const a = hump(0, 0.5, 0.66, BIG_AT, t), b = hump(0.68, BIG_AT, 1.1, 1.75, t); L.flare = 1.6 * a + 0.5 * b; L.spread = 2 * a - 0.2 * b; L.whirl = 1.4 * a; L.hot = 0.7 * a + 1.4 * bell(BIG_AT, 0.14, t) + 0.4 * b; L.wind = 0.5 * a - 0.3 * b; } });
/** 쓰러짐: 거울의 빛이 깜빡이고, 받쳐 주던 힘이 빠지며 망토가 제자리에 주저앉는다. 윗몸은 앞으로 엎어지고 두 손이 땅에 놓인다. 은하가 꺼지고 세모가 쏟아진다 */
const fall: Act = { keys: [[0, 'idle', 0], [2.4, 'idle', 0.6]], heat: (t) => 1.1 + 0.7 * Math.max(0, Math.sin(t * 34)) * hump(0, 0.1, 0.4, 0.6, t) - 0.85 * ramp(0.6, 1.8, t), sway: (t) => { const a = hump(0, 0.16, 0.24, 0.5, t), k = ramp(0.3, 0.95, t); return { fwd: -0.1 * a, up: 0.03 * a - 0.82 * k + 0.03 * bell(1.0, 0.07, t) }; },
  bend: (t) => { const a = hump(0, 0.16, 0.24, 0.5, t), k = ramp(0.35, 1.05, t), s = ramp(0.85, 1.5, t); return { pelvis: [0.55 * k + 0.4 * s, 0, 0], spine_01: [-0.12 * a + 0.16 * k + 0.06 * s, 0, 0], spine_02: [-0.12 * a + 0.16 * k + 0.05 * s, 0.05 * s, 0], spine_03: [-0.1 * a + 0.12 * k + 0.02 * s, 0.05 * s, 0.05 * s], neck_01: [-0.1 * k - 0.1 * s, 0, 0], Head: [-0.2 * a - 0.12 * k - 0.45 * s, 0.25 * s, 0.2 * s] } as Bend; } };

export const veilMoves: Moves = {
  // 걷지 않는다: 몸을 조금 앞으로 기울인 채 미끄러지고, 자락이 뒤에 남는다
  idle: 'idle', calm: 'idle', run: 'idle', stride: 3.4, lean: 0.1, poise: 0.95, hover: 0.085, gear: riftGear,
  attacks: [slash, thrust], casts: { vel_fold: press, vel_rift: cleave, mech_veil: slip, ult: collapse }, death: fall,
};
/** 귀환 자세 (home.ts): 두 손을 벌려 관문을 열고, 망토를 여미며 그 속으로 스며든다 */
export const veilHome: Act = play({ keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true, heat: (t) => 1 + 1.6 * ramp(0.6, 2.4, t), sway: (t) => ({ up: 0.06 * ramp(0.4, 1.4, t) }),
  bend: (t) => { const a = hump(0.1, 0.9, 3.0, 3.8, t), b = ramp(3.4, 4.2, t); return { spine_03: [-0.08 * a + 0.1 * b, 0, 0], Head: [-0.1 * a + 0.14 * b, 0, 0] } as Bend; } },
  { hand: (t, A) => { const a = hump(0.1, 0.9, 3.0, 3.8, t), b = ramp(3.3, 4.1, t); for (const [i, s] of [[1, 1], [0, -1]] as const) { A.put(i, [s * 0.5, 1.2 + 0.02 * Math.sin(t * 1.6), 0.18], [s * 0.7, 0.15, 0.65], [0, 0.98, 0.1], a); A.put(i, [-s * 0.07, 1.27 - 0.05 * i, 0.25 + 0.03 * i], [-s * 0.93, 0.32, -0.12], [0, -0.1, -1], b); } }, look: (t, L) => { const a = hump(0.1, 0.9, 3.0, 3.8, t), b = ramp(3.3, 4.3, t); L.flare = 0.6 * a; L.spread = 0.8 * a - 0.3 * b; L.whirl = 0.4 * a + 1.6 * b; L.shut = 1.1 * b; L.wind = 1.4 * b; L.hot = 0.5 * a + 0.8 * b; } });

/* ───────────── 위상 관문 ───────────── */
const GX = 0.62, GY = 1.02, gateRim = once(() => pack(rimOf(GX, GY, 3.4))), gateGlow = once(() => { const pos: number[] = [], col: number[] = [], N = 72; for (let i = 0; i < N; i++) { const P = (j: number, r: number, c: number) => { const a = j / N * TAU; pos.push(Math.sin(a) * (GX + r), Math.cos(a) * (GY + r), 0); col.push(c, c, c); }; for (const [r0, r1, c0, c1] of [[0.06, 0.13, 0.9, 0.25], [0.13, 0.32, 0.25, 0]]) { P(i, r0, c0); P(i + 1, r0, c0); P(i, r1, c1); P(i, r1, c1); P(i + 1, r0, c0); P(i + 1, r1, c1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; });
const gatePool = once(() => { const g = new THREE.PlaneGeometry(2, 2, 12, 12).rotateX(-PI / 2), P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) c.fill(Math.max(0, 1 - Math.hypot(P.getX(i), P.getZ(i))) ** 1.7, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; });
const G_SHARDS = 16;
/**
 * 위상 관문: 땅 위에 곧게 선 타원 거울 (높이 약 2.3 m, 앞 +z). 속에서 은하가 깊게 돈다.
 * update(t 초, open 0~1 세로 틈 하나가 벌어져 타원으로 열림 (되감으면 닫힌다), hot 0~1 누가 드나들 때의 번쩍임)
 */
export function phaseGate(tint: THREE.ColorRepresentation = 0x9a80ff, scale = 1): Prop<[t: number, open: number, hot?: number]> {
  const root = new THREE.Group(); root.scale.setScalar(scale); const C = new THREE.Color(tint), live = liveOf(C), silver = paint({ ...SILVER, freq: 30 }, live), dark = paint({ color: 0x1b2030, kind: 'steel', metal: 0.6, rough: 0.4, freq: 30, bump: 1 }, live), gm = galaxyMat({ value: 0 }, { edge: 0.9, fold: true }); gm.uniforms.uTint.value.copy(C);
  const lit = (o: number) => new THREE.MeshBasicMaterial({ color: C.clone().multiplyScalar(1.3), vertexColors: true, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), hm = lit(0.6), pm = lit(0.5), up = new THREE.Group(); root.add(up); up.position.y = GY + 0.16; const frame = new THREE.Group(); up.add(frame);
  for (const [k, g] of gateRim()) { const o = new THREE.Mesh(g, k === 'silver' ? silver : dark); o.castShadow = true; frame.add(o); } const pane = new THREE.Mesh(disc(), gm), halo = new THREE.Mesh(gateGlow(), hm), pool = new THREE.Mesh(gatePool(), pm); pane.scale.set(GX, GY, 1); halo.position.z = -0.01; halo.renderOrder = 4; frame.add(pane, halo); pool.position.y = 0.014; pool.renderOrder = 3; root.add(pool);
  const glass = voidPaper({ alpha: 0.34, w: 0.05, stars: 2.4 }), shards = new THREE.InstancedMesh(shardGeo(), glass, G_SHARDS), X = new THREE.Matrix4(), p = V(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = V(); shards.frustumCulled = false; shards.renderOrder = 5; up.add(shards);
  return { root, update(t, open, hot = 0) { const o = Math.min(1, Math.max(0, open)), tall = ramp(0, 0.45, o), wide = ramp(0.25, 1, o), over = 1 + 0.06 * Math.sin(PI * ramp(0.6, 1, o)); root.visible = o > 0.001; frame.scale.set(Math.max(0.012, wide * over), Math.max(0.01, tall), mix(0.3, 1, wide)); frame.rotation.z = 0.012 * Math.sin(t * 0.9); up.position.y = GY + 0.16 + 0.03 * Math.sin(t * 1.3); live.uTime.value = t; live.uFlash.value = 0.35 * hot; gm.uniforms.uT.value = t * 1.2; gm.uniforms.uK.value = mix(0.35, 1, wide); gm.uniforms.uHot.value = 0.15 + 1.2 * hot + 0.9 * (1 - wide); hm.opacity = (0.5 + 0.08 * Math.sin(t * 2.2) + 0.7 * hot) * tall; pm.opacity = (0.42 + 0.5 * hot) * wide; pool.scale.set(1.15 * mix(0.3, 1, wide), 1, 0.7 * mix(0.3, 1, wide));
    glass.uniforms.uTime.value = t; glass.uniforms.uK.value = tall; glass.uniforms.uHot.value = 0.15 + 0.6 * hot; for (let i = 0; i < G_SHARDS; i++) { const a = i / G_SHARDS * TAU + t * (0.16 + 0.05 * (i % 3)), r = 0.2 + 0.2 * rnd(i) + 0.12 * hot; p.set(Math.sin(a) * (GX + r) * mix(0.15, 1, wide), Math.cos(a) * (GY + r * 0.7) * tall, 0.1 * Math.sin(a * 2 + i)); if (p.y < -GY - 0.1) p.y = -GY - 0.1; q.setFromEuler(e.set(t * 0.4 + i, t * 0.6 + i * 2, i)); X.compose(p, q, s.setScalar((0.025 + 0.04 * rnd(i + 7)) * tall)); shards.setMatrixAt(i, X); } shards.instanceMatrix.needsUpdate = true; },
    dispose() { root.removeFromParent(); for (const x of [silver, dark, gm, hm, pm, glass]) x.dispose(); shards.dispose(); } };
}
