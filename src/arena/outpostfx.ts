/**
 * 로건·모르간·베일의 그림: 떨어지는 포탄과 폭발, 방벽과 성벽, 자동 포탑과 지뢰와 요새, 접히는 공간과 균열과 관문.
 * 규칙은 outpost.ts. 불꽃·연기·흙먼지·돌 조각·유리 세모는 종류마다 한 벌(Crowd)로 모아 그린다.
 * 땅에 놓인 것은 처음 볼 때 한 번만 짓고(Show), 장면마다 값만 바꾼다. 첫 전장의 땅이 주황빛이라 흙먼지는 회백색, 그을음은 검은색으로 칠한다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ProjectileState, Side, UnitState, Vec2 } from '../engine/types';
import { Crowd, LEAN, blob, dye, soot, stain, streak, tongue } from './elementsfx';
import { beam, hoop, light, pond, type FinaleStage } from './finale';
import { FLAME_TIME, flame } from './flamefx';
import { inView } from './groundfx';
import { aegisDome, citadelRing } from './hero/logan';
import { voidGeo, voidPaper, type FoldTri } from './hero/miro';
import { dimShadow, lighter } from './coarse';
import { Blink, BLINK } from './hero/blink';
import { landMine, sentryTurret } from './hero/morgan';
import { SentryPack } from './sentrypack';
import { phaseGate } from './hero/veil';
import { BIGFOLD, CITADEL, FIRM, FOLDS, FORT, GATE, MINE, RAIN, RIFT, RING, SENTRY, coverOf, firm, gateOpen, type Post } from './outpost';
import { bodyOf, dist, heroOf, seen, type ArenaState, type HeroSt } from './rules';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
/** 1 m 를 판의 길이로 (키 1.83 m 영웅에 맞춘다) */
const M = 5.75;
const STEEL = 0x7fb8ff, LEAF = 0x7ee08a, VOID = 0x9a80ff, CYAN = 0x8ff4ff, FOE = 0xff7a5e;
const DUST = 0xb9aea0, SOOT = 0x17110e, ASH = 0x4a423c;

/** 돌 조각 */
export const rubble = () => { const g = new THREE.DodecahedronGeometry(1, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = 0.75 + 0.4 * rnd(Math.round(P.getX(i) * 31 + P.getY(i) * 57 + P.getZ(i) * 91)); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k * 0.8, P.getZ(i) * k); } g.computeVertexNormals(); return g; };
/** 포탄: 앞 +z, 길이 1 */
const round = () => { const g = new THREE.LatheGeometry([[0, -0.5], [0.13, -0.5], [0.15, -0.46], [0.15, -0.38], [0.135, -0.36], [0.15, -0.34], [0.155, 0.1], [0.13, 0.26], [0.08, 0.4], [0, 0.5]].map(([r, y]) => new THREE.Vector2(r, y)), 18).rotateX(PI / 2); return dye(g, (_x, _y, z) => (z < -0.34 ? [0.95, 0.66, 0.26, 1] : z > 0.24 ? [1, 0.42, 0.16, 1] : [0.34, 0.38, 0.46, 1])); };
/** 유리 세모 한 장 (두께 있음) */
const shard = () => { const h = 0.12, A = [0, 1], B = [-0.82, -0.62], C = [0.74, -0.72], z = (p: number[], d: number): [number, number, number] => [p[0], p[1], d], T: FoldTri[] = [{ p: [z(A, h), z(B, h), z(C, h)], e: [1.2, 1.2, 1.2] }, { p: [z(A, -h), z(C, -h), z(B, -h)], e: [1.2, 1.2, 1.2] }]; for (const [a, b] of [[A, B], [B, C], [C, A]]) T.push({ p: [z(a, h), z(a, -h), z(b, h)], e: [0, 0, 0] }, { p: [z(b, h), z(a, -h), z(b, -h)], e: [0, 0, 0] }); return voidGeo(T); };
/** 조준 표시: 끊어진 겹고리와 안쪽을 가리키는 쐐기 넷 (반지름 1) */
export function reticle(): THREE.BufferGeometry {
  const l: THREE.BufferGeometry[] = []; for (let i = 0; i < 4; i++) { l.push(new THREE.RingGeometry(0.93, 1, 20, 1, i * PI / 2 + 0.2, PI / 2 - 0.4), new THREE.RingGeometry(0.5, 0.53, 12, 1, i * PI / 2 + 0.95, 0.45)); const w = i * PI / 2, g = new THREE.BufferGeometry(), at = (r: number, s: number) => [Math.cos(w) * r - Math.sin(w) * s, Math.sin(w) * r + Math.cos(w) * s, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute([...at(0.62, 0), ...at(1.08, -0.11), ...at(0.95, 0), ...at(0.62, 0), ...at(0.95, 0), ...at(1.08, 0.11)], 3)); l.push(g); }
  for (let i = 0; i < 24; i++) l.push(new THREE.RingGeometry(0.84, i % 6 ? 0.88 : 0.91, 1, 1, i * TAU / 24 - 0.012, 0.024));
  const flat = l.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); n.deleteAttribute('normal'); return n; }), g = mergeGeometries(flat)!.rotateX(-PI / 2); for (const x of flat) x.dispose(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g;
}
/** 끊어진 고리: 철벽 진형의 넓이 (반지름 1). 방패처럼 넓은 조각과 짧은 눈금이 번갈아 놓인다 */
const plates = () => { const l: THREE.BufferGeometry[] = []; for (let i = 0; i < 12; i++) l.push(new THREE.RingGeometry(0.975, 1, 10, 1, i * TAU / 12 + 0.07, TAU / 12 - 0.14), new THREE.RingGeometry(0.945, 1, 1, 1, i * TAU / 12 - 0.012, 0.024)); const g = mergeGeometries(l)!.rotateX(-PI / 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
/** 성벽 안쪽에서 오르는 빛의 장막 (반지름 1, 키 1) */
const curtain = () => { const g = new THREE.CylinderGeometry(1, 1, 1, 64, 6, true).translate(0, 0.5, 0), P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) c.fill((1 - P.getY(i)) ** 1.8, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
/** 요새의 낮은 방벽 한 칸: 너비 2, 앞 +z. 콘크리트 몸에 강철 모자와 버팀쇠, 앞의 빛줄 */
function barrier(): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const side = new THREE.Shape(); ([[-0.52, 0], [0.52, 0], [0.5, 0.22], [0.24, 0.52], [0.17, 1.15], [-0.17, 1.15], [-0.24, 0.52], [-0.5, 0.22]] as const).forEach(([x, y], i) => (i ? side.lineTo(x, y) : side.moveTo(x, y)));
  const tint = (g: THREE.BufferGeometry, r: number, gg: number, b: number) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return dye(n, (_x, y) => { const k = 0.8 + 0.2 * Math.min(1, y); return [r * k, gg * k, b * k, 1]; }); }, box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), l: THREE.BufferGeometry[] = [];
  l.push(tint(new THREE.ExtrudeGeometry(side, { depth: 1.86, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).translate(0, 0, -0.93).rotateY(PI / 2), 0.5, 0.53, 0.5), tint(box(1.96, 0.14, 0.44, 0, 1.2, 0), 0.2, 0.27, 0.22));
  for (const x of [-0.78, 0, 0.78]) l.push(tint(box(0.13, 0.95, 0.09, x, 0.78, 0.27, -0.12), 0.2, 0.27, 0.22), tint(box(0.13, 0.95, 0.09, x, 0.78, -0.27, 0.12), 0.2, 0.27, 0.22)); for (let i = 0; i < 6; i++) l.push(tint(box(0.13, 0.12, 0.03, -0.7 + i * 0.28, 0.13, 0.535), i % 2 ? 0.95 : 0.1, i % 2 ? 0.72 : 0.1, i % 2 ? 0.16 : 0.1));
  const lamp = [-0.39, 0.39].map((x) => box(0.5, 0.07, 0.05, x, 0.93, 0.21)); return [mergeGeometries(l)!, mergeGeometries(lamp)!];
}
/** 지뢰 모형을 한 덩이로 합친다 (여럿을 한 번에 그리려고) */
function mineBits(): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const p = landMine(0xffffff, 1); p.update(0, 1, 0); p.root.updateMatrixWorld(true); const body: THREE.BufferGeometry[] = []; let eye: THREE.BufferGeometry | null = null;
  p.root.traverse((o) => { const q = o as THREE.Mesh; if (!q.isMesh) return; const m = q.material as THREE.Material; if (m instanceof THREE.MeshStandardMaterial) { const g = q.geometry.clone().applyMatrix4(q.matrixWorld); body.push(g.index ? g.toNonIndexed() : g); } else if (!m.transparent) eye = q.geometry.clone().applyMatrix4(q.matrixWorld); });
  const all = mergeGeometries(body)!, g = lighter(all, 0.0014); if (g !== all) all.dispose(); for (const x of body) x.dispose(); p.dispose(); return [g, eye!];
}

const NOISE = /* glsl */`
float hs(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
float dots(vec2 p,float d){ vec2 c=floor(p); vec2 r=vec2(hs(c),hs(c+7.3)); return step(d,hs(c+19.1))*smoothstep(.2,.02,length(fract(p)-.2-.6*r)); }
vec3 deep(vec2 p,float t){ float a=ns(p*1.3+t*.12),b=ns(p*2.7-t*.17+5.); vec3 c=mix(vec3(.006,.004,.03),vec3(.10,.03,.26),a*b*1.6)+vec3(.02,.16,.3)*pow(b,3.)*1.3; float tw=.65+.35*sin(t*3.+p.x*9.); return c+vec3(.75,.92,1.)*(dots(p*2.4,.74)*1.5*tw+dots(p*5.2+3.,.7)*.8); }`;
const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
/** 접힌 공간의 주름 수 */
const PLEATS = 11;
/** 종이접기처럼 주름진 원반 (반지름 1). 재질이 주름을 세우고 가운데로 빨아들인다 */
function pleated(): THREE.BufferGeometry {
  const pos: number[] = [], N = PLEATS * 2, K = 12; const P = (i: number, k: number) => { const w = i / N * TAU, r = k / K; pos.push(w, r, i % 2 ? 1 : -1); };
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { P(i, k); P(i, k + 1); P(i + 1, k + 1); P(i, k); P(i + 1, k + 1); P(i + 1, k); }
  for (let i = 0; i < pos.length; i += 3) if (pos[i] > TAU - 1e-4 || Math.abs(pos[i] - TAU) < 1e-4) pos[i + 2] = -1; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
/** 접히는 공간. uK 접힌 정도 0~1 · uA 짙기 · uH 번쩍임 · uDeep 가운데가 꺼지는 깊이 */
function foldMat(edge: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uA: { value: 0 }, uH: { value: 0 }, uDeep: { value: 1 }, uEdge: { value: new THREE.Color(edge) } },
    vertexShader: `uniform float uT,uK,uDeep; varying vec2 vP; varying float vR,vZ; varying vec3 vW;
void main(){ float w=position.x,r=position.y,z=position.z; float pull=uK*.42*r*(1.-r)*2.; float a=w+uK*1.5*pow(1.-r,1.6)+uT*.22; float rr=max(0.,r-pull*.55); float up=z*uK*(.06+.13*r*(1.-r)*4.)-uK*uDeep*.12*pow(1.-r,2.)+uK*.1*r*r; vR=r; vZ=z; vP=vec2(cos(w),sin(w))*r; vec4 q=modelViewMatrix*vec4(cos(a)*rr,up+.12*uK,sin(a)*rr,1.); vW=q.xyz; gl_Position=projectionMatrix*q; }`,
    fragmentShader: `varying vec2 vP; varying float vR,vZ; varying vec3 vW; uniform float uT,uK,uA,uH; uniform vec3 uEdge; ${NOISE}
void main(){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); float lit=.5+.5*dot(n,normalize(vec3(-.4,.85,.35))); float px=fwidth(vZ); float cr=smoothstep(1.-max(.10,px*1.6),1.,abs(vZ)); float hi=step(0.,vZ);
 float ring=pow(.5+.5*sin(vR*24.+uT*7.*(.4+uK)),14.)*(1.-vR)*.55; float core=smoothstep(.34,.12,vR);
 vec3 c=deep(vP*3.+vec2(uT*.1),uT)*(.10+.34*lit)+vec3(.05,.14,.26)*lit*lit*.3*(1.-core); c=mix(c,vec3(.002,0.,.008),core*(.55+.45*uK));
 float crease=cr*(hi*.95+.35)*smoothstep(.06,.3,vR); c+=vec3(.62,.97,1.)*crease*(.85+1.1*uH); c+=vec3(.5,.9,1.)*ring*.6; c+=vec3(.75,.97,1.)*smoothstep(.035,.0,abs(vR-.33+.05*uK))*(.8+uH);
 float rim=smoothstep(.80,1.,vR); c+=uEdge*(rim*.95+smoothstep(.55,1.,vR)*.14)*(1.+.6*uH); c+=vec3(.3,.6,1.)*uH*.07;
 float a=(.93-.25*smoothstep(.7,1.,vR)+crease*.3)*smoothstep(1.,.95,vR); gl_FragColor=vec4(c,clamp(a,0.,1.)*uA);${TAIL}` });
}
/** 균열: 길이 방향 u 0~1, 폭 방향 v −1~1 의 판. 톱니처럼 뜯긴 가장자리 안에 별이 비친다 */
function riftMat(edge: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uGo: { value: 0 }, uW: { value: 0 }, uH: { value: 0 }, uLen: { value: 1 }, uEdge: { value: new THREE.Color(edge) } },
    vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float uT,uGo,uW,uH,uLen; uniform vec3 uEdge; ${NOISE}
float saw(float x,float s){ float i=floor(x),f=fract(x),a=hs(vec2(i,s)),b=hs(vec2(i+1.,s)),p=.25+.5*hs(vec2(i,s+3.)),m=hs(vec2(i,s+8.)); return f<p?mix(a,m,f/p):mix(m,b,(f-p)/(1.-p)); }
void main(){ float x=q.x*uLen,v=(q.y-.5)*2.; float tip=smoothstep(0.,.05,q.x)*smoothstep(uGo,uGo-.16,q.x)*smoothstep(1.,.86,q.x); float bend=(saw(x*.55,4.)-.5)*.34;
 float up=(.30+.42*saw(x*1.25,1.))*tip*uW,dn=(.30+.42*saw(x*1.25+9.,2.))*tip*uW; float y=v-bend*tip; float d=y>0.?up-y:dn+y; float px=fwidth(v);
 float in_=smoothstep(-px,px,d); vec2 p=vec2(x*.9,v*1.6); vec3 c=deep(p*1.1+vec2(uT*.25,0.),uT)*.5; float pul=pow(.5+.5*sin(x*1.4-uT*9.),6.); c+=vec3(.16,.05,.4)*(1.-smoothstep(0.,.4,d))*.45;
 float line=smoothstep(.055+px,.0,abs(d)); float glow=exp(-max(0.,-d)*7.)*(1.-in_)*tip; c=c*in_+vec3(.42,.9,1.)*line*(1.15+.7*pul+1.1*uH)+uEdge*glow*(1.2+1.6*uH)+vec3(.3,.6,1.)*uH*in_*.1;
 float a=max(in_,max(line,glow*.75))*step(q.x,uGo)*smoothstep(0.,.15,uW); if(a<.01) discard; gl_FragColor=vec4(c,a);${TAIL}` });
}
/** 어두운 구슬: 속은 비었고 둘레만 빛난다 */
function pearlMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, uniforms: { uT: { value: 0 }, uH: { value: 0 }, uA: { value: 1 } }, vertexShader: 'varying vec3 n,v,o; void main(){ o=position; n=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.); v=normalize(-q.xyz); gl_Position=projectionMatrix*q; }',
    fragmentShader: `varying vec3 n,v,o; uniform float uT,uH,uA; ${NOISE}
void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); vec3 c=deep(o.xy*1.6+o.z,uT)*.25*(1.-f)+vec3(.4,.25,1.)*pow(f,3.)*.8+vec3(.75,.98,1.)*pow(f,7.)*(2.4+3.*uH)+vec3(.3,.6,1.)*uH*.06; gl_FragColor=vec4(c,uA);${TAIL}` });
}

/** 자동 포탑: 갈색 땅에 묻히지 않게 조금 키우고 살짝 밝힌다 */
const turret = (c: number) => { const p = sentryTurret(c, M * 1.25), was = new Set<THREE.Material>(); p.root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m instanceof THREE.MeshStandardMaterial && !was.has(m)) { was.add(m); m.color.setRGB(1.7, 1.8, 1.7); } }); return p; };
export interface Decal { root: THREE.Group; /** 층 하나의 짙기 · 크기 · 돌린 각 */ on: (i: number, op: number, scale?: number, turn?: number) => void; move: (p: Vec2) => void; dispose(): void }
interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
/** 자동 포탑의 총구 높이와 몸 가운데에서 떨어진 거리 (장면 단위) */
const MUZZLE = { high: 0.655 * M * 1.25, far: 0.62 * M * 1.25 };
interface Gun { p: ReturnType<typeof sentryTurret>; pad: THREE.Group; mats: THREE.Material[]; yaw: number; at: number; dead: number; pos: Vec2; seen: boolean; hot: number; /** 피해를 입고 움찔한 때 · 번쩍임 */ sore: number; shine: number; blink: Blink }

/** 땅에 까는 그림 한 벌 (hatchfx 도 함께 쓴다) */
export function layDecal(home: THREE.Object3D, st: FinaleStage, p: Vec2, r: number, up: number, layers: Array<[THREE.BufferGeometry, THREE.Material]>): Decal {
  const root = new THREE.Group(), R = r * st.unit, H = st; let cx = p.x * H.unit, cz = p.y * H.unit; root.position.set(cx, 0, cz); home.add(root);
  const own = layers.map(([g, m], i) => { m.polygonOffset = true; m.polygonOffsetUnits = -2500; const q = g.clone(), P = q.attributes.position as THREE.BufferAttribute; P.setUsage(THREE.DynamicDrawUsage); const o = new THREE.Mesh(q, m); o.renderOrder = 3 + i; o.frustumCulled = false; root.add(o); return { o, P, base: Float32Array.from(P.array), s: NaN, w: 0 }; });
  const lay = (i: number, s: number, w: number) => { const L = own[i], A = L.P.array as Float32Array, B = L.base, c = Math.cos(w) * R * s, n = Math.sin(w) * R * s, y = up + i * 0.03; for (let k = 0; k < A.length; k += 3) { const x = B[k] * c - B[k + 2] * n, z = B[k] * n + B[k + 2] * c; A[k] = x; A[k + 1] = (H.heightAt(cx + x, cz + z) || 0) + y; A[k + 2] = z; } L.P.needsUpdate = true; L.s = s; L.w = w; };
  return { root, move: (q) => { const x = q.x * H.unit, z = q.y * H.unit; if (Math.abs(x - cx) + Math.abs(z - cz) < 0.05) return; cx = x; cz = z; root.position.set(x, 0, z); for (const L of own) L.s = NaN; }, on: (i, op, scale = 1, turn = 0) => { const L = own[i]; (L.o.material as THREE.Material).opacity = op; L.o.visible = op > 0.004 && scale > 0.004; if (L.o.visible && !(Math.abs(L.s - scale) < 0.003 && Math.abs(L.w - turn) < 0.01)) lay(i, scale, turn); }, dispose() { root.removeFromParent(); for (const L of own) L.o.geometry.dispose(); for (const [, m] of layers) m.dispose(); } };
}

export class OutpostFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<OutpostFx['build']> | null = null;
  private shows = new Map<number, Show>(); private guns = new Map<number, Gun>(); private gates = new Map<number, { p: ReturnType<typeof phaseGate>; open: number; ring: Decal; at: number }>(); private feet = new Map<number, { d: Decal; k: number }>();
  private crowds: Crowd[] = []; private pack = new SentryPack(this.root); private a!: ArenaState; private last = 0;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'outpost'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    const metal = (r: number, mt: number) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: mt }), [mine, eye] = mineBits(), [wall, lamp] = barrier(), glow = () => new THREE.MeshBasicMaterial({ fog: false }), glass = voidPaper({ alpha: 0.72, w: 0.055, stars: 2.4 });
    this.st.world.add(this.root);
    const G = {
      pond: k(pond(1)), hoop: k(hoop(0.14)), rim: k(hoop(0.04)), pole: k(beam(1, 1, 5)), aim: k(reticle()), plates: k(plates()), curtain: k(curtain()), scorch: k(stain(9, 0.2, 0.3)), pad: k(stain(4, 0.8, 0.08)), pleat: k(pleated()), strip: k(new THREE.PlaneGeometry(1, 1, 24, 1).rotateX(-PI / 2).translate(0.5, 0, 0)), ball: k(new THREE.SphereGeometry(1, 28, 20)), glass,
      smoke: many(soot(), flat(), 320, 8), dust: many(soot(), flat(), 260, 6), fire: many(tongue(), flame('lick'), 160, 10), blob: many(blob(), flame('ball'), 200, 9), spark: many(streak(), flat(), 340, 11), rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.95 }), 200, 0), shell: many(round(), metal(0.4, 0.6), 24, 0),
      mine: many(mine, metal(0.55, 0.4), 48, 0), eye: many(eye, glow(), 48, 0), wall: many(wall, metal(0.8, 0.15), 40, 0), lamp: many(lamp, glow(), 40, 0), shard: many(shard(), glass, 260, 12),
    };
    for (const c of [G.rock, G.shell, G.mine, G.wall]) { c.mesh.castShadow = true; c.mesh.receiveShadow = true; } dimShadow(G.mine.mesh, 0.012); return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(p: Vec2): number { return this.st.heightAt(p.x * this.st.unit, p.y * this.st.unit); }
  /** 넓게 깔리는 그림: 땅의 기울기에 맞춰 눕히고, 땅이 솟은 만큼 띄운다 (d 는 반지름) */
  private spread(o: THREE.Object3D, p: Vec2, up: number, d: number): void {
    const U = this.st.unit, x = p.x * U, z = p.y * U, H = (a: number, b: number) => this.st.heightAt(x + a, z + b) || 0, k = d * 0.8, y = H(0, 0), w = H(-k, 0), e = H(k, 0), n = H(0, -k), s = H(0, k), tx = C01((e - w) / (2 * k) / 0.6 + 0.5) * 1.2 - 0.6, tz = C01((s - n) / (2 * k) / 0.6 + 0.5) * 1.2 - 0.6;
    o.rotation.set(Math.atan(tz), 0, -Math.atan(tx)); o.position.set(x, up + Math.max(y, Math.min(y + 1.6, Math.max(w + tx * k, e - tx * k, n + tz * k, s - tz * k))), z);
  }
  private paint(c: number): THREE.MeshBasicMaterial { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }); }
  /** 땅에 까는 그림 한 벌: 층마다 모양과 재질. 점마다 땅의 높낮이를 따라 눕혀, 넓은 고리도 턱과 비탈에 묻히지 않는다 */
  private decal(p: Vec2, r: number, up: number, layers: Array<[THREE.BufferGeometry, THREE.Material]>): Decal { return layDecal(this.root, this.st, p, r, up, layers); }

  /** 터짐: 흰 섬광 → 불덩이 → 솟는 검은 연기, 낮게 퍼지는 흙먼지와 튀는 돌, 불똥 */
  private boom(x: number, y: number, z: number, R: number, t: number, seed: number, big = 1): void {
    if (t < 0 || t > 1.55) return; const G = this.G, N = Math.round(10 * big), out = 1 - (1 - C01(t / 0.55)) ** 2.6;
    if (t < 0.5) { const f = 1 - t / 0.5; for (let i = 0; i < N; i++) { const w = i * 2.4 + seed, q = Math.sqrt((i + 0.5) / N), d = R * 0.62 * q * (0.3 + 0.7 * out), s = R * (0.5 - 0.16 * q) * (0.45 + 0.75 * S(0, 0.12, t)) * f ** 0.7; G.blob.put(x + Math.cos(w) * d, y + R * 0.16 + R * 0.55 * out * (1.05 - q) + s * 0.2, z + Math.sin(w) * d * 0.8, s, s, 1, LEAN, 0, i * 1.7 + seed, t < 0.12 ? 0xffffff : 0xffd9b0); } }
    if (t < 0.42) for (let i = 0; i < N; i++) { const w = i * TAU / N + seed, s = R * (0.5 + 0.35 * rnd(i + seed)) * Math.sin(PI * C01(t / 0.42) ** 0.6); G.fire.put(x + Math.cos(w) * R * 0.5 * out, y, z + Math.sin(w) * R * 0.5 * out, s * 0.62, s * 1.5, 1, LEAN, 0, -Math.cos(w) * 0.95); }
    for (let i = 0, n = Math.round(12 * big); i < n; i++) { const w = i * 2.4 + seed * 3, b = 0.05 + 0.18 * rnd(i + 4), v = C01((t - b) / (1.5 - b)); if (v <= 0) continue; const d = R * (0.2 + 0.42 * rnd(i + 8)) * (0.6 + 0.5 * v), s = R * (0.24 + 0.36 * v ** 0.6) * (1 - S(0.62, 1, v)); G.smoke.put(x + Math.cos(w) * d, y + R * (0.22 + (0.55 + 0.6 * rnd(i)) * (1 - (1 - v) ** 2)), z + Math.sin(w) * d * 0.7 - 0.2, s, s, 1, LEAN, 0, i, i % 3 ? SOOT : ASH); }
    for (let i = 0, n = Math.round(18 * big); i < n; i++) { const w = i * TAU / n + rnd(i), v = 1 - (1 - C01(t / 1.1)) ** 3, d = R * (0.45 + 0.85 * v), s = R * (0.16 + 0.17 * v) * (1 - S(0.5, 1.3, t)); G.dust.put(x + Math.cos(w) * d, y + s * 0.5 + R * 0.06 * v, z + Math.sin(w) * d, s, s * 0.72, 1, LEAN, 0, i, i % 2 ? DUST : 0x8b8178); }
    for (let i = 0, n = Math.round(13 * big); i < n; i++) { const w = i * 2.4 + seed, sp = R * (1.1 + 1.3 * rnd(i + seed)), up = R * (2 + 1.6 * rnd(i + 3)), h = up * t - R * 3.6 * t * t, s = R * (0.035 + 0.05 * rnd(i + 5)) * (1 - S(1.1, 1.5, t)); G.rock.put(x + Math.cos(w) * sp * Math.min(t, 0.9), y + Math.max(s * 0.5, h), z + Math.sin(w) * sp * Math.min(t, 0.9), s, s, s, h > 0 ? t * 9 + i : i, i, t * 6, i % 3 ? 0x5a4f49 : 0x9c8f84); }
    if (t < 0.45) for (let i = 0, n = Math.round(16 * big); i < n; i++) { const w = i * 2.4 + 1, v = t / 0.45, d = R * (0.4 + 1.4 * v * (0.6 + 0.4 * rnd(i))), e = 0.5 + 0.9 * rnd(i + 6); G.spark.put(x + Math.cos(w) * d, y + 1 + R * 0.9 * v * e, z + Math.sin(w) * d, R * 0.24 * (1 - v), 0.35, 1, 0, -w, 0.7 * e, 0xffe6a0); }
  }
  /** 떨어진 자리: 그을음과 식어 가는 불빛, 퍼지는 고리 */
  private pit(p: Vec2, r: number) { const G = this.G, d = this.decal(p, r, 0.16, [[G.scorch, this.paint(0x0d0806)], [G.pond, light(0xffa040, 0, 2.6)], [G.hoop, light(0xffe3b0, 0, 2.6)]]); return { draw: (t: number, end = 1.55) => { if (t < 0) { d.on(0, 0); d.on(1, 0); d.on(2, 0); return; } d.on(0, 0.9 * S(0, 0.08, t) * (1 - S(end - 0.6, end, t)), 1.05); d.on(1, Math.exp(-t * 4.5), 0.9 + 0.5 * C01(t / 0.2)); const e = C01(t / 0.42); d.on(2, (1 - e) ** 1.3, 0.3 + 1.35 * (1 - (1 - e) ** 2.4)); }, dispose: d.dispose }; }

  update(a: ArenaState, real: number): void {
    this.a = a; const now = a.b.time, dt = Math.min(0.1, Math.max(0, real - this.last)); this.last = real; FLAME_TIME.value = real % 600; for (const s of this.shows.values()) s.live = false; for (const c of this.crowds) c.begin();
    if (this.kit) { const u = this.kit.glass.uniforms; u.uTime.value = real; u.uHot.value = 0.12; }
    for (const p of a.posts) { if (!inView(a, p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.sentries(a, now, real, dt); for (const h of a.heroes) this.hero(a, h, now, real, dt); for (const p of a.b.projectiles) if (this.takes(p)) this.glassShot(p, real);
    this.pack.draw(); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  /** 베일의 평타는 유리 세모로, 자동 포탑의 탄은 총구에서 나가는 줄기로 대신 그린다 (view 가 원래 탄을 감춘다) */
  takes(p: ProjectileState): boolean { return !p.impacted && (this.guns.has(p.ownerUid) || this.a?.b.units.some((u) => u.uid === p.ownerUid && (u.defId === 'vel_hero' || u.defId === 'mrg_sentry')) === true); }
  /** 포탑의 탄: 총구 높이에서 나와 맞는 자리(가슴 높이)로 곧게 간다. 원래 탄은 포탑의 발치에서 나갔다 */
  private slug(p: ProjectileState): void {
    const U = this.st.unit, w = Math.atan2(p.target.y - p.from.y, p.target.x - p.from.x), ran = Math.hypot(p.pos.x - p.from.x, p.pos.y - p.from.y), all = Math.max(1, ran + Math.hypot(p.target.x - p.pos.x, p.target.y - p.pos.y)), y0 = this.y(p.from) + MUZZLE.high, y1 = this.y(p.target) + 5, at = (q: number) => y0 + (y1 - y0) * C01(q), far = Math.min(MUZZLE.far * 0.8, all * U * 0.5), head = far + 1.2 + (all * U - far - 1.2) * ran / all, tail = Math.max(far, head - 7), l = head - tail, c = p.side === 'player' ? 0xc8ff9a : 0xffa080;
    if (l < 0.2) return; const A = tail / (all * U), B = head / (all * U), mid = (head + tail) / 2, x = p.from.x * U + Math.cos(w) * mid, z = p.from.y * U + Math.sin(w) * mid, tilt = Math.atan2(at(B) - at(A), l); E1.set(LEAN, -w, tilt, 'YZX'); Q1.setFromEuler(E1); E2.setFromQuaternion(Q1, 'XYZ'); this.G.spark.put(x, (at(A) + at(B)) / 2, z, l, 0.95, 1, E2.x, E2.y, E2.z, c); this.G.spark.put(x + Math.cos(w) * l * 0.2, (at(A) + at(B)) / 2, z + Math.sin(w) * l * 0.2, l * 0.6, 0.45, 1, E2.x, E2.y, E2.z, 0xffffff);
  }
  private glassShot(p: ProjectileState, real: number): void {
    if (this.guns.has(p.ownerUid)) { this.slug(p); return; }
    const G = this.G, U = this.st.unit, w = Math.atan2(p.target.y - p.pos.y, p.target.x - p.pos.x), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos) + 6, foe = p.side === 'enemy';
    G.shard.put(x, y, z, 1.5, 2.3, 1.5, PI / 2 + LEAN * 0.4, 0, -w - PI / 2 + 0.2 * Math.sin(real * 20), 0x9a0000); for (let i = 1; i < 5; i++) G.shard.put(x - Math.cos(w) * i * 1.9, y + 0.5 * Math.sin(real * 14 + i * 2), z - Math.sin(w) * i * 1.9, 0.95 - i * 0.17, 1.2 - i * 0.2, 1, i + real * 9, i, real * 7, 0x600000);
    G.spark.put(x - Math.cos(w) * 3.4, y, z - Math.sin(w) * 3.4, 7, 0.9, 1, LEAN, -w, 0, foe ? 0xffb0c0 : 0xa8f4ff);
  }

  private make(p: Post): Show {
    switch (p.kind) { case 'rain': return this.rain(p); case 'shell': return this.citadel(p); case 'dome': return this.dome(p); case 'ring': return this.ring(p); case 'mines': return this.mines(p); case 'drop': return this.drop(p); case 'over': return this.over(p); case 'fort': return this.fort(p); case 'fold': return this.fold(p); case 'rift': return this.rift(p); case 'big': return this.big(p); }
  }
  /** 편의 빛깔: 우리 것은 영웅의 빛깔, 적의 것은 붉은빛 */
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }

  /* ───────────── 로건 ───────────── */
  /** 포탄 하나가 어깨에서 솟아 땅으로 꽂힌다 (v 0~1) */
  private lob(p: Post, tx: number, tz: number, ty: number, v: number, size: number, high: number): void {
    const G = this.G, U = this.st.unit, fx = p.from.x * U, fz = p.from.y * U, fy = this.y(p.from) + 9, at = (q: number, o: THREE.Vector3) => o.set(fx + (tx - fx) * q, fy + (ty - fy) * q + high * 4 * q * (1 - q), fz + (tz - fz) * q), A = at(v, V1), B = at(Math.min(1, v + 0.03), V2), dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, Math.hypot(dx, dz));
    E1.set(pitch, yaw, 0, 'YXZ'); Q1.setFromEuler(E1); E2.setFromQuaternion(Q1, 'XYZ'); G.shell.put(A.x, A.y, A.z, size, size, size, E2.x, E2.y, E2.z);
    for (let i = 0; i < 9; i++) { const q = v - i * 0.028; if (q < 0) break; at(q, V2); const s = size * (0.24 + 0.055 * i); if (i < 3) G.blob.put(V2.x, V2.y, V2.z, s * 1.1, s * 1.1, 1, LEAN, 0, i); G.smoke.put(V2.x, V2.y, V2.z - 0.2, s, s, 1, LEAN, 0, i, i < 4 ? 0x6a625c : 0x9d958c); }
  }
  private rain(p: Post): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, 0x9ab6ff), mark = this.decal(p.pos, p.r, 0.22, [[G.aim, light(c, 0, 2.6)], [G.pond, light(c, 0, 1.4)]]), spots = RAIN.shots.map((_, i) => ({ x: p.pos.x + Math.cos(p.dir + i * 2.1) * p.r * 0.3 * (i ? 1 : 0.2), y: p.pos.y + Math.sin(p.dir + i * 2.1) * p.r * 0.3 * (i ? 1 : 0.2) })), pits = spots.map((q) => this.pit(q, p.r * 0.72));
    return { live: true, draw: (now, real) => {
      const t = now - p.born, k = (p.gone ? 0 : 1) * S(0, 0.12, t) * (1 - S(1.35, 1.5, t)); mark.on(0, 0.95 * k, 1.04 - 0.05 * Math.sin(real * 9), real * 0.4); mark.on(1, 0.3 * k);
      RAIN.shots.forEach((s, i) => { const q = spots[i], x = q.x * U, z = q.y * U, y = this.y(q), e = t - s, land = e - RAIN.fall; if (p.gone && p.born + s + RAIN.fall > p.gone) { pits[i].draw(-1); return; }
        if (e >= 0 && land < 0) { if (e < 0.16) { const m = 1 - e / 0.16, X = p.from.x * U + Math.cos(p.dir) * 3, Z = p.from.y * U + Math.sin(p.dir) * 3, Y = this.y(p.from) + 10.5; G.blob.put(X, Y, Z, 3.4 * m, 3.4 * m, 1, LEAN, 0, i); for (let j = 0; j < 5; j++) G.smoke.put(X + (rnd(j) - 0.5) * 5 * (1 - m), Y + 1.5 * (1 - m), Z, 1.2 + 2.4 * (1 - m), 1.2 + 2.4 * (1 - m), 1, LEAN, 0, j, 0xa59d94); } this.lob(p, x, z, y, e / RAIN.fall, 5.2, 11); }
        pits[i].draw(land); this.boom(x, y, z, p.r * U * 0.78, land, p.id + i * 7, 0.8); });
    }, dispose: () => { mark.dispose(); for (const q of pits) q.dispose(); } };
  }
  private citadel(p: Post): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, 0x9ab6ff), R = p.r * U, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos), mark = this.decal(p.pos, p.r, 0.24, [[G.aim, light(c, 0, 3)], [G.rim, light(c, 0, 3)], [G.pond, light(c, 0, 1.6)]]), pit = this.pit(p.pos, p.r), wave = this.decal(p.pos, p.r, 0.34, [[G.hoop, light(0xfff0d0, 0, 2.6)]]), pole = new THREE.Mesh(G.pole, light(c, 0, 2.4)); pole.position.set(x, y, z); pole.renderOrder = 6; pole.frustumCulled = false; this.root.add(pole);
    return { live: true, draw: (now, real) => {
      const t = now - p.born, w = C01(t / CITADEL.late), land = now - p.at, off = p.gone && p.gone < p.at, k = off ? 0 : S(0, 0.1, t) * (land < 0 ? 1 : 1 - S(0, 0.2, land)), beat = 0.75 + 0.25 * Math.sin(real * (10 + 26 * w));
      mark.on(0, k * beat, 1, real * 0.8); mark.on(1, k, 1.6 - 1.55 * w); mark.on(2, 0.45 * k * (0.4 + w)); pole.visible = k > 0.01 && land < 0; pole.scale.set(0.5 + 0.9 * w, 60, 0.5 + 0.9 * w); (pole.material as THREE.Material).opacity = 0.6 * k * beat;
      if (off) { pit.draw(-1); wave.on(0, 0); return; } const v = (t - (CITADEL.late - 0.42)) / 0.42;
      if (v > 0 && v < 1) { const h = 78 * (1 - v), X = x - h * 0.28, Z = z - h * 0.1, Y = y + h; E1.set(PI / 2, 0, 0); G.shell.put(X, Y, Z, 15, 15, 15, PI / 2 - 0.1, 0.28, real * 5); for (let i = 0; i < 16; i++) { const q = i * 2.1, s = 3.6 - i * 0.08 + 0.7 * rnd(i); if (i < 9) G.blob.put(X - q * 0.28, Y + 4 + q, Z - q * 0.1, s, s, 1, LEAN, 0, i + real * 9); G.smoke.put(X - q * 0.28 + rnd(i) - 0.5, Y + 6 + q * 1.4, Z - q * 0.1 - 0.3, s * 1.1, s * 1.1, 1, LEAN, 0, i, i % 2 ? SOOT : 0x6d655f); } }
      pit.draw(land); if (land >= 0) { const e = C01((land - 0.08) / 0.6); wave.on(0, (1 - e) ** 1.4 * (land > 0.08 ? 1 : 0), 0.4 + 1.7 * (1 - (1 - e) ** 2.2)); } else wave.on(0, 0); this.boom(x, y, z, R, land, p.id, 1.7);
      if (land >= 0 && land < 0.7) { const g = 1 - land / 0.7, H = 24 * (1 - (1 - C01(land / 0.3)) ** 2); for (let i = 0; i < 9; i++) { const q = i / 9, s = R * (0.34 - 0.13 * q) * g; G.blob.put(x + (rnd(i) - 0.5) * 3, y + H * q, z, s, s * 1.15, 1, LEAN, 0, i, 0xffe4c0); } }
    }, dispose: () => { mark.dispose(); pit.dispose(); wave.dispose(); pole.removeFromParent(); (pole.material as THREE.Material).dispose(); } };
  }
  /** 막 막아 낸 탄의 번쩍임 */
  private hitOf(p: Post, now: number): { k: number; from: number } { const h = p.hits[p.hits.length - 1]; if (!h) return NO_HIT; HIT.k = C01(1 - (now - h.at) / 0.5); HIT.from = PI / 2 - h.dir; return HIT; }
  private strikes(p: Post, now: number, high: number): void { const G = this.G, U = this.st.unit; for (const h of p.hits) { const e = (now - h.at) / 0.4; if (e < 0 || e > 1) continue; const cx = Math.cos(h.dir), cy = Math.sin(h.dir), X = (p.pos.x + cx * p.r) * U, Z = (p.pos.y + cy * p.r) * U, Y = this.y(p.pos) + high; for (let i = 0; i < 9; i++) { const w = i * TAU / 9 + h.at, d = 1 + 5 * e; G.spark.put(X + cx * d * 0.5 - cy * Math.cos(w) * d, Y + Math.sin(w) * d, Z + cy * d * 0.5 + cx * Math.cos(w) * d, 2.8 * (1 - e), 0.5, 1, LEAN, 0, w, 0xe6f2ff); } } }
  private dome(p: Post): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, STEEL), D = aegisDome(c, M, p.r * U / M), foot = this.decal(p.pos, p.r, 0.2, [[G.rim, light(c, 0, 2.6)], [G.pond, light(c, 0, 1)], [G.hoop, light(0xffffff, 0, 2)]]); D.root.position.set(p.pos.x * U, this.y(p.pos), p.pos.y * U); this.root.add(D.root);
    return { live: true, draw: (now, real) => { const t = now - p.at, end = p.gone || p.until, k = S(0, 0.5, t) * (1 - S(end - 0.05, end + 0.45, now)), h = this.hitOf(p, now); D.update(real, k, h.k, h.from); foot.on(0, 0.9 * k); foot.on(1, 0.22 * k); const e = C01(t / 0.5); foot.on(2, t < 0 ? 0 : (1 - e) ** 1.4, 0.2 + e); this.strikes(p, now, 4.5); if (t >= 0) this.quake(p, t, 0.55, 12); }, dispose: () => { D.dispose(); foot.dispose(); } };
  }
  /** 무거운 것이 땅에 박힐 때의 흙먼지와 돌 */
  private quake(p: Post, t: number, k: number, n: number): void { if (t > 0.8) return; const G = this.G, U = this.st.unit, R = p.r * U, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos), v = t / 0.8; for (let i = 0; i < n * 2; i++) { const w = i * TAU / (n * 2), d = R * (0.2 + 0.85 * (1 - (1 - v) ** 3)), s = R * 0.17 * k * (0.7 + 0.6 * rnd(i)) * (1 - v * v); G.dust.put(x + Math.cos(w) * d, y + s * 0.6, z + Math.sin(w) * d, s, s * 0.8, 1, LEAN, 0, i, i % 2 ? DUST : 0x8b8178); } for (let i = 0; i < n; i++) { const w = i * 2.4, sp = R * (0.5 + 0.7 * rnd(i)), h = 14 * k * t * (1 + rnd(i + 3)) - 26 * t * t, s = 0.5 + 0.7 * rnd(i + 1); G.rock.put(x + Math.cos(w) * (R * 0.3 + sp * t), y + Math.max(0.2, h), z + Math.sin(w) * (R * 0.3 + sp * t), s * (1 - v), s * (1 - v), s * (1 - v), t * 8 + i, i, 0, i % 2 ? 0x5a4f49 : 0x9c8f84); } }
  private ring(p: Post): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, STEEL), R = p.r * U, W = citadelRing(c, M, R / M); W.root.position.set(p.pos.x * U, this.y(p.pos), p.pos.y * U); this.root.add(W.root);
    let first = true; W.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.castShadow) { if (!first) o.castShadow = false; first = false; } }); // 그림자는 벽의 몸만 드리운다
    const foot = this.decal(p.pos, p.r, 0.2, [[G.pond, light(c, 0, 1.3)], [G.plates, light(c, 0, 2.4)], [G.hoop, light(0xffffff, 0, 2.4)]]), veil = new THREE.Mesh(G.curtain, light(c, 0, 1.8)); veil.position.copy(W.root.position); veil.renderOrder = 6; veil.frustumCulled = false; this.root.add(veil);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, end = p.gone || p.until, k = S(0, 0.55, t) * (1 - S(end - 0.05, end + 0.6, now)), h = this.hitOf(p, now); W.update(real, C01(t / 0.55) * (1 - S(end - 0.05, end + 0.6, now)), Math.max(h.k * 0.8, 0.9 * (1 - S(0.45, 0.9, t)) * S(0.3, 0.45, t)));
      foot.on(0, 0.4 * k); foot.on(1, 0.75 * k, 0.72, real * 0.12); const e = C01(t / 0.55); foot.on(2, t < 0 ? 0 : (1 - e) ** 1.3, 0.15 + 1.3 * e); const f = S(0.1, 0.3, t) * (1 - S(0.6, 1.5, t)); veil.scale.set(R * 0.97, 9 + 13 * f, R * 0.97); (veil.material as THREE.Material).opacity = (0.26 + 0.3 * f + 0.3 * h.k) * k; veil.visible = k > 0.01; this.strikes(p, now, 5); if (t >= 0) this.quake(p, t, 1, 22);
      if (t < 0 && !p.gone) for (let i = 0; i < 16; i++) { const w = i * TAU / 16, v = C01((now - p.born) / RING.late); G.spark.put(p.pos.x * U + Math.cos(w) * R * v, this.y(p.pos) + 0.6, p.pos.y * U + Math.sin(w) * R * v, 5 * v, 0.7, 1, -PI / 2, 0, -w, p.side === 'player' ? 0xbcd6ff : 0xffb6a4); }
    }, dispose: () => { W.dispose(); foot.dispose(); veil.removeFromParent(); (veil.material as THREE.Material).dispose(); } };
  }

  /* ───────────── 모르간 ───────────── */
  /** 지뢰들: 날아와 땅에 박히고, 깜빡이다가 밟히면 터진다. 적의 것은 내 영웅이 가까이 가야 보인다 */
  private field(p: Post, now: number, real: number, land: number, fly: number, pits: Map<number, ReturnType<OutpostFx['pit']>>, sky: boolean): void {
    const G = this.G, U = this.st.unit, me = bodyOf(this.a, this.a.heroes[0]), end = p.gone || p.until, out = 1 - S(end - 0.1, end + 0.35, now), mine = p.side === 'player', K = M * 1.55;
    for (let i = 0; i < p.mines.length; i++) {
      const m = p.mines[i], x = m.x * U, z = m.y * U, y = this.y(m); if (m.blown) { const t = now - m.blown; if (t < 1.6) { let q = pits.get(i); if (!q) pits.set(i, q = this.pit(m, 46)); q.draw(t); this.boom(x, y, z, 4.4, t, p.id + i, 0.75); } else if (pits.has(i)) { pits.get(i)!.dispose(); pits.delete(i); } continue; }
      const near = mine ? 1 : me && me.hp > 0 ? C01((MINE.near - dist(me.pos, m)) / 40) : 0, v = C01((now - land + fly - i * 0.02) / fly); if (v <= 0 || near <= 0 || out <= 0.01) continue; const e = now - land - i * 0.02, hop = e > 0 && e < 0.42 ? 1.3 * Math.abs(Math.sin(PI * (e / 0.26) ** 0.8)) * (1 - e / 0.42) ** 1.6 : 0; let alarm = 0; for (const u of this.a.b.units) if (u.hp > 0 && u.side !== p.side && dist(u.pos, m) < 60) { alarm = 1; break; }
      const X = sky ? x : p.from.x * U + (x - p.from.x * U) * v, Z = sky ? z : p.from.y * U + (z - p.from.y * U) * v, Y = sky ? y + 34 * (1 - v) ** 1.4 : y + 5 * (1 - v) + 14 * v * (1 - v), s = K * (0.7 + 0.3 * v) * near * (0.55 + 0.45 * out), beat = v < 1 ? 1 : 0.35 + 0.65 * Math.max(0, Math.sin(real * (alarm ? 26 : 3) + i * 1.3)) ** 4;
      const sq = 1 - 0.28 * (e > 0 ? Math.exp(-e * 16) : 0), tip = (e > 0 && e < 0.42 ? 0.3 * Math.sin(e * 24 + i) * (1 - e / 0.42) : 0), py = Y + hop - (1 - out) * 1.7, rx = (1 - v) * 5 + tip, rz = (1 - v) * 4 + tip * 0.6; G.mine.put(X, py, Z, s, s * sq, s, rx, i, rz); C1.set(mine ? LEAF : 0xff4a30).multiplyScalar(0.5 + 2 * beat); G.eye.put(X, py, Z, s, s * sq, s, rx, i, rz, C1.getHex());
      if (v >= 1) G.smoke.put(x, y + 1.5 + hop, z + 0.3, 0.95 * beat * near * out, 0.95 * beat * near * out, 1, LEAN, 0, 0, mine ? 0xb4ffc0 : 0xffa88c); if (e > 0 && e < 0.5) for (let j = 0; j < 5; j++) { const w = j * 1.26, d = 1 + 3 * e / 0.5; G.dust.put(x + Math.cos(w) * d, y + 0.6, z + Math.sin(w) * d, 1.3 * (1 - e * 2), 1 * (1 - e * 2), 1, LEAN, 0, j, DUST); }
    }
  }
  private mines(p: Post): Show {
    const G = this.G, mine = p.side === 'player', foot = this.decal(p.pos, p.r, 0.18, [[G.rim, light(LEAF, 0, 2)]]), pits = new Map<number, ReturnType<OutpostFx['pit']>>();
    return { live: true, draw: (now, real) => { const end = p.gone || p.until; foot.on(0, mine ? 0.5 * S(p.born + 0.2, p.at, now) * (1 - S(end - 0.1, end + 0.3, now)) : 0); this.field(p, now, real, p.at, MINE.fly, pits, false); }, dispose: () => { foot.dispose(); for (const q of pits.values()) q.dispose(); } };
  }
  private drop(p: Post): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, LEAF), T = this.pack.take(turret(c)), mark = this.decal(p.pos, 34, 0.2, [[G.aim, light(c, 0, 2.4)]]); this.root.add(T.root);
    return { live: true, draw: (now, real) => {
      const v = (now - p.born - SENTRY.late) / SENTRY.fly, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos), on = v > 0 && v < 1 && !p.gone; T.root.visible = on; mark.on(0, p.gone || v >= 1.1 ? 0 : 0.9 * S(0, 0.2, now - p.born) * (1 - S(1, 1.1, v)), 1.25 - 0.25 * C01(v), real); if (on) { T.update(real, 0.04); T.root.visible = true; T.root.position.set(p.from.x * U + (x - p.from.x * U) * v, y + 10 * (1 - v) + 40 * v * (1 - v), p.from.y * U + (z - p.from.y * U) * v); T.root.rotation.set(v * TAU, 0, v * 2); }
      const t = now - p.at; if (t >= 0 && t < 0.7 && !p.gone) for (let i = 0; i < 12; i++) { const w = i * TAU / 12, e = t / 0.7, d = 1.5 + 6 * (1 - (1 - e) ** 3), s = 2 * (1 - e * e); G.dust.put(x + Math.cos(w) * d, y + s * 0.6, z + Math.sin(w) * d, s, s * 0.8, 1, LEAN, 0, i, i % 2 ? DUST : 0x8b8178); }
    }, dispose: () => { T.dispose(); mark.dispose(); } };
  }
  private sentries(a: ArenaState, now: number, real: number, dt: number): void {
    const U = this.st.unit; for (const u of a.b.units) {
      const s = u.hp > 0 ? a.info.get(u.uid)?.sentry : undefined; if (!s) continue; let g = this.guns.get(u.uid);
      if (!g) { const c = this.hue(u.side, LEAF), p = this.pack.take(turret(c)), G = this.G, pad = new THREE.Group(), mats = [this.paint(0x14161a), light(c, 0, 2.6)]; [G.pad, G.hoop].forEach((q, i) => { mats[i].polygonOffset = true; mats[i].polygonOffsetUnits = -2500; const o = new THREE.Mesh(q, mats[i]); o.renderOrder = 3 + i; o.scale.setScalar(i ? 4.6 : 4.9); o.position.y = i * 0.03; pad.add(o); }); this.spread(pad, u.pos, 0.14, 4); p.root.position.set(u.pos.x * U, this.y(u.pos), u.pos.y * U); this.root.add(pad, p.root); g = { p, pad, mats, yaw: PI / 2 - u.facing, at: s.at, dead: 0, pos: { ...u.pos }, seen: false, hot: 0, sore: -9, shine: 0, blink: new Blink() }; this.guns.set(u.uid, g); }
      g.dead = 0; g.seen = seen(a, 'player', u); const idle = u.targetUid === null && now - g.at > 1.2 ? 0.55 * Math.sin((now - g.at) * 0.8 + u.uid) + 0.18 * Math.sin((now - g.at) * 2.1) : 0, /* 적이 없으면 고개를 천천히 돌려 살핀다 */ want = PI / 2 - u.facing + idle, d = Math.atan2(Math.sin(want - g.yaw), Math.cos(want - g.yaw)); g.yaw += d * Math.min(1, dt * 14); const hot = now < a.heroes[s.owner].post.overUntil ? 1 : 0; g.hot += (hot - g.hot) * Math.min(1, dt * 6);
      if (u.hitFlash > g.shine + 0.04 && real - g.sore > 0.3) g.sore = real; g.shine = u.hitFlash; const w = C01((real - g.sore) / 0.34), rock = Math.sin(w * PI * 3) * (1 - w) ** 2 + 0.3 * u.recoil ** 2, R = g.p.root; R.userData.flash = g.blink.step(u.hitFlash / 0.12 * BLINK.plain, real); R.rotation.set(-0.16 * rock * Math.cos(g.yaw), 0, 0.16 * rock * Math.sin(g.yaw)); // 제 앞을 보고 뒤로 덜컥
      g.p.root.visible = g.pad.visible = g.seen; if (!g.seen) continue; const t = now - g.at, k = S(0, 0.7, t); g.p.update(real, 0.04 + 0.96 * C01(t / 0.7), g.yaw, u.recoil, 0, g.hot); g.mats[0].opacity = 0.5 * k; g.mats[1].opacity = (0.75 + 0.25 * Math.sin(real * (g.hot > 0.5 ? 16 : 3))) * k;
      if (g.hot > 0.1) for (let i = 0; i < 6; i++) { const v = fr(real * 1.7 + i / 6), w = i * 2.4 + real * 3; this.G.spark.put(u.pos.x * U + Math.cos(w) * 2.6, this.y(u.pos) + 1 + 7 * v, u.pos.y * U + Math.sin(w) * 2.6, 2.6 * (1 - v) * g.hot, 0.45, 1, 0, 0, PI / 2, i % 2 ? 0xffc060 : 0x9cffae); }
    }
    for (const [id, g] of this.guns) {
      if (a.b.units.some((u) => u.uid === id && u.hp > 0)) continue; if (!g.dead) g.dead = now; const e = now - g.dead; if (e > 1.2 || e < 0 || !g.seen) { g.p.dispose(); g.pad.removeFromParent(); for (const m of g.mats) m.dispose(); this.guns.delete(id); continue; }
      g.p.update(real, 1, g.yaw, 0, C01(e / 1.15)); for (const m of g.mats) m.opacity *= 0.9; this.boom(g.pos.x * U, this.y(g.pos) + 1, g.pos.y * U, 4.6, e, id, 0.7);
    }
  }
  private over(p: Post): Show {
    const G = this.G, c = this.hue(p.side, LEAF), d = this.decal(p.pos, p.r, 0.25, [[G.hoop, light(c, 0, 2.6)], [G.rim, light(0xffd070, 0, 2.6)], [G.pond, light(c, 0, 1.2)]]);
    return { live: true, draw: (now) => { const u = bodyOf(this.a, this.a.heroes[p.hero]), t = now - p.at; if (u) d.move(u.pos); const e = C01(t / 0.65), f = C01((t - 0.12) / 0.65); d.on(0, t < 0 || p.gone ? 0 : (1 - e) ** 1.2, 0.08 + 0.95 * (1 - (1 - e) ** 2.2)); d.on(1, t < 0.12 || p.gone ? 0 : (1 - f) ** 1.2, 0.08 + 0.95 * (1 - (1 - f) ** 2.2)); d.on(2, t < 0 || p.gone ? 0 : 0.5 * Math.exp(-t * 4), 1); }, dispose: () => d.dispose() };
  }
  private fort(p: Post): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, LEAF), R = p.r * U, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos), foot = this.decal(p.pos, p.r, 0.2, [[G.pad, this.paint(0x1a1d1c)], [G.aim, light(c, 0, 2.6)], [G.plates, light(c, 0, 2.4)], [G.hoop, light(0xffffff, 0, 2.2)], [G.pond, light(c, 0, 1.1)]]), pits = new Map<number, ReturnType<OutpostFx['pit']>>(), guns = Array.from({ length: FORT.n }, () => { const q = this.pack.take(turret(c)); this.root.add(q.root); return q; }), W = Math.max(10, Math.round(TAU * R * FORT.wall / 7.2)), wide = TAU * R * FORT.wall / W / 2.15, posts = [0, 1, 2, 3].map((i) => { const o = new THREE.Mesh(G.pole, light(c, 0, 2)); o.renderOrder = 6; o.frustumCulled = false; const w = i * PI / 2 + PI / 4, q = { x: p.pos.x + Math.cos(w) * p.r * FORT.wall, y: p.pos.y + Math.sin(w) * p.r * FORT.wall }; o.position.set(q.x * U, this.y(q), q.y * U); this.root.add(o); return o; }), lamp = new THREE.Color(c).multiplyScalar(2.2).getHex();
    return { live: true, draw: (now, real) => {
      const t = now - p.at, b = now - p.born, end = p.gone || p.until, out = 1 - S(end - 0.05, end + 0.55, now), k = S(0, 0.2, t) * out;
      // 신호탄: 총구에서 떠올라 떨어질 자리를 밝힌다
      const f = C01((b - 0.5) / 0.3); if (b > 0.5 && t < 1.2 && !p.gone) { const X = p.from.x * U + (x - p.from.x * U) * f, Z = p.from.y * U + (z - p.from.y * U) * f, Y = y + 12 + 16 * Math.sin(f * PI * 0.6), s = 1 - S(0.5, 1.2, t); G.spark.put(X, Y, Z, 11 * s, 1.1, 1, LEAN, 0, 0, 0xd8ffe0); G.spark.put(X, Y, Z, 11 * s, 1.1, 1, LEAN, 0, PI / 2, 0xd8ffe0); for (let i = 0; i < 7; i++) G.smoke.put(X, Y - i * 1.6, Z, 0.9 + 0.2 * i, 0.9 + 0.2 * i, 1, LEAN, 0, i, 0x9ad8a6); }
      foot.on(0, 0.42 * k, 1.02); foot.on(1, t < 0 ? 0.95 * S(0.5, 0.65, b) : 0.95 * (1 - S(0, 0.3, t)), 1.1 - 0.1 * C01(b / FORT.late), real); foot.on(2, 0.7 * k, 1.06, -real * 0.1); const e = C01(t / 0.55); foot.on(3, t < 0 ? 0 : (1 - e) ** 1.3, 0.2 + 1.35 * e); foot.on(4, 0.35 * k);
      for (let i = 0; i < W; i++) { const w = i * TAU / W, q = C01((t + 0.22 - 0.1 * rnd(i)) / 0.2), gx = p.pos.x + Math.cos(w) * p.r * FORT.wall, gy = p.pos.y + Math.sin(w) * p.r * FORT.wall; if (q <= 0 || out <= 0.01) continue; HERE.x = gx; HERE.y = gy; const Y = this.y(HERE) + 30 * (1 - q) ** 1.5 - 4.6 * (1 - out), ry = PI / 2 - w; G.wall.put(gx * U, Y, gy * U, wide, 3.5, 3.5, 0, ry, 0); G.lamp.put(gx * U, Y, gy * U, wide, 3.5, 3.5, 0, ry, 0, lamp); }
      guns.forEach((q, i) => { const w = p.dir + i * TAU / FORT.n, v = C01((t + 0.26) / 0.24), on = v > 0 && t < 0 && !p.gone; q.root.visible = on; if (!on) return; q.update(real, 0.04); q.root.visible = true; HERE.x = p.pos.x + Math.cos(w) * FORT.stand; HERE.y = p.pos.y + Math.sin(w) * FORT.stand; q.root.position.set(HERE.x * U, this.y(HERE) + 38 * (1 - v) ** 1.4, HERE.y * U); });
      const f2 = S(0, 0.15, t) * (1 - S(0.8, 1.8, t)); posts.forEach((o) => { o.visible = k > 0.01; o.scale.set(0.6 + 0.4 * f2, 9 + 22 * f2, 0.6 + 0.4 * f2); (o.material as THREE.Material).opacity = (0.3 + 0.25 * f2) * k; });
      this.field(p, now, real, p.at, 0.24, pits, true); if (t >= 0) this.quake(p, t, 1, 20);
    }, dispose: () => { foot.dispose(); for (const q of pits.values()) q.dispose(); for (const q of guns) q.dispose(); for (const o of posts) { o.removeFromParent(); (o.material as THREE.Material).dispose(); } } };
  }

  /* ───────────── 베일 ───────────── */
  /** 유리 세모 여럿이 원을 돌며 모이거나 흩어진다. d 는 거리(반지름의 몫) */
  private glassRing(x: number, y: number, z: number, R: number, n: number, d: number, high: number, size: number, turn: number, hot: number, seed: number): void { const G = this.G, c = Math.round(C01(hot) * 255) << 16; if (size <= 0.02) return; for (let i = 0; i < n; i++) { const w = i * 2.4 + turn * (0.7 + 0.6 * rnd(i)), q = d * (0.75 + 0.4 * rnd(i + seed)), s = size * (0.6 + 0.8 * rnd(i + 2)); G.shard.put(x + Math.cos(w) * R * q, y + 1 + high * rnd(i + 5), z + Math.sin(w) * R * q, s, s * 1.3, s, turn * 1.7 + i, w, turn + i * 2, c); } }
  private fold(p: Post): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos), m = foldMat(p.side === 'player' ? 0x8a5cff : 0xff4a70), mark = this.decal(p.pos, p.r, 0.18, [[G.pond, this.paint(0x0a0418)], [G.rim, light(this.hue(p.side, VOID), 0, 3)], [G.hoop, light(CYAN, 0, 3)]]), disc = new THREE.Mesh(G.pleat, m); m.polygonOffset = true; m.polygonOffsetUnits = -2500; disc.renderOrder = 7; disc.frustumCulled = false; const hold = new THREE.Group(); hold.add(disc); this.spread(hold, p.pos, 0.35, R); this.root.add(hold); disc.scale.setScalar(R);
    return { live: true, draw: (now, real) => {
      const w = C01((now - p.born) / FOLDS.late), t = now - p.at, off = p.gone && p.gone < p.at, u = m.uniforms; if (off) { hold.visible = false; for (let i = 0; i < 3; i++) mark.on(i, 0); return; }
      const open = t < 0 ? 0 : 1 - (1 - C01(t / 0.16)) ** 3, out = 1 - S(0.28, 0.62, t); u.uT.value = real; u.uK.value = t < 0 ? S(0.05, 0.9, w) * 1.15 : 1.15 * (1 - open); u.uA.value = S(0, 0.25, w) * out; u.uH.value = t < 0 ? 0.8 * S(0.8, 1, w) : 1.6 * Math.exp(-t * 7); disc.scale.setScalar(R * (t < 0 ? 1.04 - 0.4 * S(0.35, 1, w) ** 2 : 0.64 + 0.5 * open)); hold.visible = out > 0.01;
      mark.on(0, 0.8 * S(0, 0.3, w) * out, 1.05); mark.on(1, t < 0 ? 0.95 : 0.95 * (1 - S(0, 0.4, t))); const e = C01(t / 0.42); mark.on(2, t < 0 ? 0.55 * w : (1 - e) ** 1.2, t < 0 ? 1.3 - 1.1 * fr(w * 2) : 0.3 + 1.25 * (1 - (1 - e) ** 2.4));
      if (t < 0) this.glassRing(x, y, z, R, 20, 1.35 - 1.05 * S(0.1, 1, w), 5, 1.15 * S(0, 0.3, w), real * 3 + w * 5, 0.25 + 0.6 * w, p.id); else if (t < 0.7) { const v = 1 - (1 - t / 0.7) ** 2.4; this.glassRing(x, y, z, R, 26, 0.25 + 1.15 * v, 4 + 9 * v, 1.5 * (1 - t / 0.7), p.id + t * 5, 1 - t, p.id); if (t < 0.3) for (let i = 0; i < 14; i++) { const a = i * TAU / 14, d = R * (0.3 + 1.1 * t / 0.3); G.spark.put(x + Math.cos(a) * d, y + 1.5, z + Math.sin(a) * d, 5 * (1 - t / 0.3), 0.7, 1, -PI / 2, 0, -a, 0xe6fdff); } }
    }, dispose: () => { hold.removeFromParent(); m.dispose(); mark.dispose(); } };
  }
  private rift(p: Post): Show {
    const G = this.G, U = this.st.unit, half = this.a.heroes[p.hero].def.skills[1].size / 2, L = p.r * U, W = half * 2 * U * 2.1, m = riftMat(p.side === 'player' ? 0x7a4cff : 0xff3f68), g = G.strip.clone(), cx = Math.cos(p.dir), cy = Math.sin(p.dir), P = g.attributes.position, x0 = p.pos.x * U, z0 = p.pos.y * U; m.uniforms.uLen.value = p.r / half / 1.6; m.polygonOffset = true; m.polygonOffsetUnits = -2500;
    // 땅의 높낮이를 따라 눕힌다
    for (let i = 0; i < P.count; i++) { const a = P.getX(i) * L, b = P.getZ(i) * W, X = x0 + cx * a - cy * b, Z = z0 + cy * a + cx * b; P.setXYZ(i, X, (this.st.heightAt(x0 + cx * a, z0 + cy * a) || 0) + 0.45, Z); } P.needsUpdate = true; const o = new THREE.Mesh(g, m); o.renderOrder = 7; o.frustumCulled = false; this.root.add(o);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, end = p.gone || p.until, out = 1 - S(end - 0.12, end + 0.3, now), k = S(0, 0.1, t) * out, tick = fr(Math.max(0, t) / RIFT.every) * RIFT.every, u = m.uniforms; u.uT.value = real; u.uGo.value = C01(t / 0.13) * 1.16; u.uW.value = k * (1 + 0.35 * Math.exp(-Math.max(0, t) * 6) + 0.12 * Math.exp(-tick * 8)); u.uH.value = t < 0 ? 0 : 0.9 * Math.exp(-tick * 7) * out; o.visible = k > 0.01; if (k <= 0.01) return;
      const N = 26; for (let i = 0; i < N; i++) { const q = (i + 0.5) / N; if (q > t / 0.13) break; const s = (i % 2 ? 1 : -1), a = L * q, side = s * half * U * (0.75 + 0.5 * rnd(i)) , lift = 0.8 + 2.6 * rnd(i + 3) + 0.5 * Math.sin(real * 2 + i) + 3 * Math.exp(-tick * 6) * rnd(i + 9), z = (0.55 + 0.9 * rnd(i + 6)) * k; G.shard.put(x0 + cx * a - cy * side, this.st.heightAt(x0 + cx * a, z0 + cy * a) + lift, z0 + cy * a + cx * side, z, z * 1.7, z, 0.5 * s + 0.2 * Math.sin(real + i), -p.dir + i, 0.3 * s, 0x500000); }
      if (tick < 0.24) for (let i = 0; i < 12; i++) { const a = L * (i + 0.5) / 12, v = tick / 0.24, s = i % 2 ? 1 : -1; G.spark.put(x0 + cx * a - cy * s * v * 4, this.st.heightAt(x0 + cx * a, z0 + cy * a) + 1 + 4 * v, z0 + cy * a + cx * s * v * 4, 3.6 * (1 - v) * out, 0.5, 1, LEAN, 0, PI / 2 + s * 0.6, 0xc8f8ff); }
    }, dispose: () => { o.removeFromParent(); g.dispose(); m.dispose(); } };
  }
  private big(p: Post): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos), mine = p.side === 'player', m = foldMat(mine ? 0x7a48ff : 0xff3a64), pm = pearlMat(), hold = new THREE.Group(), disc = new THREE.Mesh(G.pleat, m), ball = new THREE.Mesh(G.ball, pm), mark = this.decal(p.pos, p.r, 0.18, [[G.pond, this.paint(0x080312)], [G.rim, light(mine ? CYAN : FOE, 0, 3)], [G.hoop, light(CYAN, 0, 3)], [G.hoop, light(mine ? VOID : FOE, 0, 2.6)]]), wall = new THREE.Mesh(G.curtain, light(mine ? 0x7048ff : 0xff4060, 0, 2)); m.polygonOffset = true; m.polygonOffsetUnits = -2500; disc.renderOrder = 7; ball.renderOrder = 13; wall.renderOrder = 8; for (const o of [disc, ball, wall]) o.frustumCulled = false; hold.add(disc); this.spread(hold, p.pos, 0.4, R); this.root.add(hold, ball, wall); ball.position.set(x, y + 8, z); wall.position.set(x, y, z);
    return { live: true, draw: (now, real) => {
      const b = C01((now - p.born) / BIGFOLD.late), t = now - p.at, end = p.gone || p.until, out = 1 - S(end - 0.1, end + 0.55, now), k = S(0, 0.18, t) * out, pulse = fr(real * 0.55), u = m.uniforms; let hit = 0; for (const at of p.met.values()) hit = Math.max(hit, 1 - (now - at) / 0.45); hit = Math.max(0, hit);
      const pre = t < 0 && !p.gone ? S(0.1, 1, b) : 0; u.uT.value = real; u.uK.value = t < 0 ? pre * 0.7 : 0.72 + 0.16 * Math.sin(real * 1.6) + 0.3 * hit; u.uDeep.value = 1.6; u.uA.value = t < 0 ? pre : out; u.uH.value = 0.7 * hit + (t < 0 ? 0 : 1.3 * Math.exp(-t * 4)); disc.scale.setScalar(R * (t < 0 ? 0.12 + 0.3 * pre : (0.42 + 0.58 * (1 - (1 - C01(t / 0.28)) ** 3)) * (0.3 + 0.7 * out))); hold.visible = u.uA.value > 0.01;
      const s = (t < 0 ? 5.5 * pre : 4.4 * out * (1 + 0.05 * Math.sin(real * 3) + 0.25 * hit)); ball.visible = s > 0.05; ball.scale.setScalar(Math.max(0.01, s)); ball.position.y = y + (t < 0 ? 17 - 9 * S(0.6, 1, b) : 8 + 0.6 * Math.sin(real * 1.8)); pm.uniforms.uT.value = real; pm.uniforms.uH.value = hit + pre * 0.4 + (t < 0 ? 0 : Math.exp(-t * 3));
      mark.on(0, 0.9 * (t < 0 ? pre * 0.6 : out), 1.04); mark.on(1, t < 0 ? 0.95 * pre : out); const e = C01(t / 0.6); mark.on(2, t < 0 ? 0 : (1 - e) ** 1.2, 0.2 + 1.35 * (1 - (1 - e) ** 2.4)); mark.on(3, 0.7 * k * Math.sin(pulse * PI), 1.02 - 0.75 * pulse); wall.visible = k > 0.01; wall.scale.set(R, 5 + 9 * Math.exp(-Math.max(0, t) * 3) + 4 * hit, R); (wall.material as THREE.Material).opacity = 0.5 * k;
      // 둘레에 선 큰 유리 꽃잎: 안쪽으로 기울어 숨 쉬듯 접혔다 펴진다
      const N = 18, lean = 0.55 + 0.18 * Math.sin(real * 1.6) + 0.4 * hit, up = t < 0 ? 0 : S(0.02, 0.35, t) * out; if (up > 0.01) for (let i = 0; i < N; i++) { const w = i * TAU / N + real * 0.12, h = (i % 2 ? 4.6 : 6.6) * up, d = R * 0.97 - Math.sin(lean) * h * 0.7; G.shard.put(x + Math.cos(w) * d, y + Math.cos(lean) * h * 0.7, z + Math.sin(w) * d, h * 0.62, h, h * 0.5, -lean * Math.sin(w), -w + PI / 2, lean * Math.cos(w), i % 2 ? 0x300000 : 0x600000); }
      if (pre > 0) this.glassRing(x, y, z, R, 34, 1.15 - 0.95 * S(0.2, 1, b), 14, 1.6 * pre, real * 2.4 + b * 5, 0.3 + 0.6 * b, p.id); else if (t >= 0) this.glassRing(x, y, z, R, 22, 0.86 - 0.7 * fr(real * 0.3), 7, 1.1 * k * Math.sin(PI * fr(real * 0.3)), real * 0.9, 0.35, p.id); if (t >= 0 && t < 0.6) this.glassRing(x, y, z, R, 34, 0.2 + 1.2 * (1 - (1 - t / 0.6) ** 2), 16, 2.1 * (1 - t / 0.6), t * 6, 1 - t, p.id + 3);
      for (let i = 0; i < 20; i++) { const v = fr(real * 0.8 + rnd(i)), w = i * 2.4 + v * 2.6, d = R * (1 - v) * 0.95; G.spark.put(x + Math.cos(w) * d, y + 1.2 + 6 * v * v, z + Math.sin(w) * d, 4 * Math.sin(PI * v) * k, 0.5, 1, -PI / 2 + 0.3, 0, -w - 0.6, i % 3 ? 0xbdf6ff : 0xb79bff); }
    }, dispose: () => { hold.removeFromParent(); ball.removeFromParent(); wall.removeFromParent(); m.dispose(); pm.dispose(); (wall.material as THREE.Material).dispose(); mark.dispose(); } };
  }

  /* ───────────── 영웅에게 딸린 것 ───────────── */
  private hero(a: ArenaState, h: HeroSt, now: number, real: number, dt: number): void {
    const U = this.st.unit, u = bodyOf(a, h), shown = !!u && u.hp > 0 && seen(a, 'player', u);
    // 철벽 진형: 발밑에 방패 조각이 맞물린 고리
    if (h.def.key === 'logan') {
      const n = shown ? firm(a, h) : 0, on = shown && n > 0; let f = this.feet.get(h.id);
      if (on && !f) this.feet.set(h.id, f = { d: this.decal(u.pos, FIRM.r, 0.2, [[this.G.plates, light(this.hue(h.side, STEEL), 0, 2.4)], [this.G.pond, light(this.hue(h.side, STEEL), 0, 1)]]), k: 0 });
      if (f) { f.k += (n / FIRM.max - f.k) * Math.min(1, dt * 7); f.d.root.visible = f.k > 0.01 && shown; if (u && f.d.root.visible) { f.d.move(u.pos); const z = on ? 1 : 1 + 0.2 * (1 - f.k); f.d.on(0, 0.62 * f.k, z); f.d.on(1, 0.1 * f.k, z); } }
    }
    if (shown && h.boosts.some((x) => x.id === 'overclock' && x.until > now)) for (let i = 0; i < 9; i++) { const v = fr(real * 1.5 + i / 9), w = i * 2.4 + real * 2, r = 2.6; this.G.spark.put(u.pos.x * U + Math.cos(w) * r, this.y(u.pos) + 0.8 + 9 * v, u.pos.y * U + Math.sin(w) * r, 2.8 * Math.sin(PI * v), 0.5, 1, 0, 0, PI / 2, i % 3 ? 0x9cffae : 0xffd070); }
    if (h.def.key !== 'veil') return;
    const S0 = h.post, g = gateOpen(a, h) ? S0.gate : null; let o = this.gates.get(h.id);
    if (g && (!o || o.at !== g.at) && inView(a, { side: h.side, pos: g, r: 30 })) { this.shut(h.id); const c = this.hue(h.side, VOID), p = phaseGate(h.side === 'player' ? VOID : 0xff5a86, M), d = this.decal(g, 46, 0.2, [[this.G.pond, this.paint(0x0a0418)], [this.G.rim, light(c, 0, 3)], [this.G.hoop, light(CYAN, 0, 2.6)]]); p.root.position.set(g.x * U, this.y(g), g.y * U); this.root.add(p.root); this.gates.set(h.id, o = { p, open: 0, ring: d, at: g.at }); }
    if (o) { const live = g && o.at === g.at; o.open = live ? Math.min(1, o.open + dt / 0.28) : o.open - dt / 0.3; if (o.open <= 0) this.shut(h.id); else { const left = live ? C01((g.until - now) / GATE.sec) : 0, hot = live ? Math.exp(-(now - g.at) * 3.5) : 1; o.p.update(real, o.open, hot); o.ring.on(0, 0.75 * o.open); o.ring.on(1, 0.95 * o.open); o.ring.on(2, 0.8 * o.open, 0.2 + 0.8 * left); } }
    if (!shown) return; const j = S0.hop, e = j ? now - j.at : 9;
    if (j && e < 0.5) { const k = 1 - e / 0.5; for (const q of [j.from, j.to]) this.glassRing(q.x * U, this.y(q) + 1, q.y * U, 3.4, 13, 0.5 + 2 * (1 - k * k), 10, 1.7 * k, e * 8, k, h.id); const n = 16; for (let i = 0; i < n; i++) { const v = (i + 0.5) / n, X = (j.from.x + (j.to.x - j.from.x) * v) * U, Z = (j.from.y + (j.to.y - j.from.y) * v) * U, w = Math.atan2(j.to.y - j.from.y, j.to.x - j.from.x); this.G.shard.put(X, this.y(j.from) + 4 + 4 * rnd(i), Z + (rnd(i + 4) - 0.5) * 3, 1.3 * k, 2 * k, 1, i + e * 5, -w, i * 2, 0x700000); this.G.spark.put(X, this.y(j.from) + 5 + 3 * (rnd(i + 7) - 0.5), Z, 7 * k, 0.9 * k, 1, LEAN, -w, 0, i % 2 ? 0xb8f8ff : 0xa58cff); } }
    const d = now - S0.slipped; if (d < 0.45) { const k = 1 - d / 0.45; this.glassRing(u.pos.x * U, this.y(u.pos) + 1, u.pos.y * U, 3.2, 12, 0.8 + 0.8 * (1 - k), 9, 1.4 * k, d * 9 + h.id, 0.8 * k, 5); for (let i = 0; i < 6; i++) this.G.spark.put(u.pos.x * U + (i - 2.5) * 0.9, this.y(u.pos) + 2 + i * 1.5, u.pos.y * U + 0.8, 7 * k, 0.6, 1, LEAN, 0, 0.35, 0xc8fbff); }
  }
  private shut(id: number): void { const o = this.gates.get(id); if (!o) return; o.p.dispose(); o.ring.dispose(); this.gates.delete(id); }

  dispose(): void {
    for (const s of this.shows.values()) s.dispose(); for (const g of this.guns.values()) { g.p.dispose(); for (const m of g.mats) m.dispose(); } for (const id of [...this.gates.keys()]) this.shut(id); for (const f of this.feet.values()) f.d.dispose();
    for (const o of this.own) o.dispose(); this.pack.dispose(); if (this.kit) this.kit.glass.dispose(); this.own = []; this.crowds = []; this.shows.clear(); this.guns.clear(); this.feet.clear(); this.kit = null; this.root.removeFromParent(); this.root.clear();
  }
}
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), E1 = new THREE.Euler(), E2 = new THREE.Euler(), Q1 = new THREE.Quaternion(), C1 = new THREE.Color(), HERE = { x: 0, y: 0 }, HIT = { k: 0, from: 0 }, NO_HIT = { k: 0, from: 0 };

/** 이름표에 띄울 상태 글 (없으면 빈 글) */
export function outpostWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u); if (!h) return ''; const c = a.posts.length ? coverOf(a, h.side, u.pos) : null;
  return c ? '방벽 안' : h.boosts.some((x) => x.id === 'overclock' && x.until > a.b.time) ? '과부하' : firm(a, h) ? `철벽 진형 ${firm(a, h)}` : h.me && h.def.key === 'veil' && a.b.time >= h.post.slipAt ? '위상 회피' : '';
}
