/**
 * 마르타·볼코바·아르케의 그림: 후려치는 쇠문과 내려앉는 격벽, 붉은 비상등, 떼 지어 나는 드론과 푸른 탄줄기, 산성 비와 젖은 점막, 둥지와 새끼와 모체.
 * 규칙은 hatch.ts. 불똥·먼지·드론·방울은 종류마다 한 벌(Crowd)로 모아 그리고, 땅에 놓인 것은 처음 볼 때 한 번만 짓는다(Show).
 * 첫 전장은 주황빛, 둘째 전장은 짙은 풀빛이라 점막은 검붉은 살에 밝은 맥으로, 산성은 노란빛에 검은 테로 칠한다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ProjectileState, Side, UnitState } from '../engine/types';
import type { MotionSet } from '../render3d/bodyMotion';
import { Crowd, LEAN, blob, dye, soot, stain, streak } from './elementsfx';
import { hoop, light, pond, shade, type FinaleStage } from './finale';
import { FLAME_TIME, flame } from './flamefx';
import { inView } from './groundfx';
import { ACID, GATHER, MOTHER, NEST, OVERLOAD, SCAN, WALL, active, behind, creeping, dronesAway, pupsOf, scanned, tauntOf, taunted, upheld, wallOf, type Hatch } from './hatch';
import { BROOD_STRIDE, CREEP, MATRON_STRIDE, brood, matron, nest } from './hero/arche';
import { bulkhead } from './hero/marta';
import { Blink, BLINK } from './hero/blink';
import { Nerve } from './hero/nerve';
import { drone, swarmBody } from './hero/volkova';
import { cocoonOf } from './links';
import { layDecal, reticle, rubble, type Decal } from './outpostfx';
import { bodyOf, d2, guarded, heroOf, preyOf, seen, unitOf, type ArenaState } from './rules';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
/** 1 m 를 판의 길이로 (키 1.83 m 영웅에 맞춘다) */
const M = 5.75;
const AMBER = 0xffa23c, CYAN = 0x5fe3ff, DEEP = 0x12b4f4, NIGHT = 0x04283e, LIME = 0xc8f05a, FOE = 0xff7a5e, DUST = 0xb9aea0, SOOT = 0x17110e;

/* ───────────── 모양 ───────────── */

/** 물방울: 앞 -y 가 둥글고 위로 뾰족하다 (길이 약 2) */
const tear = () => { const g = new THREE.LatheGeometry([[0, -0.62], [0.32, -0.5], [0.46, -0.2], [0.4, 0.14], [0.22, 0.56], [0.08, 1.02], [0, 1.4]].map(([r, y]) => new THREE.Vector2(r, y)), 14); return dye(g, () => [1, 1, 1, 1]); };
/** 방패판: 둥글게 휜 강철판에 테와 대갈못 (반지름 1 의 둘레 한 조각, 높이 1). [몸, 빛나는 테] */
function armor(): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const W = 0.52, flat = (g: THREE.BufferGeometry, r: number, gg: number, b: number) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return dye(n, () => [r * 1.35, gg * 1.35, b * 1.35, 1]); }, arc = (r: number, w: number, y: number, h: number) => new THREE.CylinderGeometry(r, r, h, 12, 1, true, -w, w * 2).translate(0, y, 0), l = [flat(arc(1, W, 0.5, 0.94), 0.5, 0.5, 0.52), flat(arc(1.02, W, 0.14, 0.13), 0.24, 0.24, 0.27), flat(arc(1.02, W, 0.86, 0.13), 0.24, 0.24, 0.27)];
  for (const y of [0.14, 0.86]) for (let i = 0; i < 6; i++) { const w = -W + 0.09 + i * (W * 2 - 0.18) / 5; l.push(flat(new THREE.SphereGeometry(0.03, 6, 4).scale(1, 0.4, 1).translate(Math.sin(w) * 1.04, y, Math.cos(w) * 1.04), 1, 0.86, 0.6)); }
  const rim = [arc(1.03, W, 0.01, 0.024), arc(1.03, W, 0.99, 0.024), arc(1.03, W * 0.45, 0.62, 0.06)].map((g) => { const n = g.toNonIndexed(); n.deleteAttribute('uv'); return dye(n, () => [1, 1, 1, 1]); }); return [mergeGeometries(l)!, mergeGeometries(rim)!];
}
/** 낮은 차단벽 한 칸: 노랑과 검정 빗금 (너비 2, 높이 1, 앞 +z) · 위에 얹은 경광등 */
function barricade(): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: readonly [number, number, number], rx = 0) => { const n = new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z).toNonIndexed(); n.deleteAttribute('uv'); return dye(n, () => [c[0], c[1], c[2], 1]); }, l = [box(1.9, 0.72, 0.1, 0, 0.5, 0, [0.17, 0.17, 0.19]), box(1.96, 0.12, 0.2, 0, 0.9, 0, [0.42, 0.42, 0.45]), box(1.96, 0.12, 0.26, 0, 0.08, 0, [0.42, 0.42, 0.45])];
  for (let i = 0; i < 6; i++) { const s = new THREE.Shape(), x = -0.9 + i * 0.3; ([[x, 0.18], [x + 0.15, 0.18], [x + 0.32, 0.82], [x + 0.17, 0.82]] as const).forEach(([a, b], k) => (k ? s.lineTo(a, b) : s.moveTo(a, b))); for (const z of [0.056, -0.056]) { const g = new THREE.ShapeGeometry(s).translate(0, 0, z).toNonIndexed(); g.deleteAttribute('uv'); if (z < 0) { const P = g.attributes.position; for (let k = 0; k < P.count; k += 3) { const a = [P.getX(k + 1), P.getY(k + 1)], b = [P.getX(k + 2), P.getY(k + 2)]; P.setXY(k + 1, b[0], b[1]); P.setXY(k + 2, a[0], a[1]); } g.computeVertexNormals(); } l.push(dye(g, () => [1, 0.62, 0.08, 1])); } }
  for (const x of [-0.8, 0.8]) l.push(box(0.12, 0.9, 0.1, x, 0.42, 0.16, [0.3, 0.3, 0.33], 0.3), box(0.12, 0.9, 0.1, x, 0.42, -0.16, [0.3, 0.3, 0.33], -0.3)); const lamp = new THREE.CylinderGeometry(0.1, 0.13, 0.2, 10).translate(0, 1.04, 0).toNonIndexed(); lamp.deleteAttribute('uv'); return [mergeGeometries(l)!, dye(lamp, () => [1, 1, 1, 1])];
}
/** 가장자리가 스미는 어둠 (반지름 1): 빛깔이 바래지 않게 밑에 깐다 */
const murk = () => { const g = new THREE.RingGeometry(0.02, 1, 48, 10).rotateX(-PI / 2); return dye(g, (x, _y, z) => [1, 1, 1, 1 - S(0.35, 1, Math.hypot(x, z))]); };
/** 휘두른 자취: 부채꼴 (반지름 1, 앞 +x, 반각 w). 앞선 쪽이 밝다 */
const fan = (w: number) => { const g = new THREE.RingGeometry(0.42, 1, 36, 5, -w, w * 2).rotateX(-PI / 2); return shade(g, (x, _y, z) => { const r = Math.hypot(x, z), a = Math.atan2(-z, x); return S(0.42, 0.8, r) * (1 - S(0.94, 1, r)) * (0.25 + 0.75 * S(-w, w, a)); }); };
/** 도는 경광등의 빛줄기: 좁은 부채 둘 (반지름 1) */
const sweepLight = () => { const l = [0, PI].map((o) => new THREE.RingGeometry(0.04, 1, 12, 8, o - 0.3, 0.6).rotateX(-PI / 2)), g = mergeGeometries(l)!; return shade(g, (x, _y, z) => { const r = Math.hypot(x, z), a = Math.atan2(-z, x), q = Math.abs(Math.atan2(Math.sin(a * 2), Math.cos(a * 2)) / 2); return (1 - S(0, 0.3, q)) * (1 - S(0.5, 1, r)) * S(0.04, 0.12, r); }); };
/** 경고 띠: 빗금이 든 고리 (반지름 1) */
const hazard = () => { const l: THREE.BufferGeometry[] = []; for (let i = 0; i < 40; i++) { const g = new THREE.RingGeometry(0.93, 1, 3, 1, i * TAU / 40, TAU / 80), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), r = Math.hypot(x, y), a = Math.atan2(y, x) + (r > 0.96 ? 0.05 : 0); P.setXY(k, Math.cos(a) * r, Math.sin(a) * r); } l.push(g); } l.push(new THREE.RingGeometry(1.005, 1.02, 96, 1), new THREE.RingGeometry(0.905, 0.918, 96, 1)); const g = mergeGeometries(l)!.rotateX(-PI / 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
/** 드론 모형을 두 덩이로 뽑는다 (여럿을 한 번에 그리려고): 몸 · 불빛 */
function droneBits(): [THREE.BufferGeometry, THREE.BufferGeometry] { const p = drone(CYAN, 1), l: THREE.BufferGeometry[] = []; p.root.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh && l.length < 2) l.push(q.geometry.clone()); }); p.dispose(); return [l[0], l[1]]; }

/* ───────────── 재질 ───────────── */

/** 땅을 어둡게 까는 막: 그 위의 빛깔이 바래지 않게 한다 */
const veil = (c: number) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }); m.userData.low = true; return m; };

const NOISE = /* glsl */`
float hs(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
float cel(vec2 p,float t){ vec2 i=floor(p),f=fract(p); float d=1.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=vec2(hs(i+g),hs(i+g+5.2)); o=.5+.42*sin(t*(1.+hs(i+g+9.))+6.28*o); d=min(d,length(g+o-f)); } return d; }`;
const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
/** 땅에 덮이는 살아 있는 막. 바깥으로 자라는 맥과 젖은 윤기. uG 자란 정도 · uA 짙기 · uV 맥의 빛깔 · uP 두근거림 */
function creepMat(vein: number, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uG: { value: 0 }, uA: { value: 0 }, uP: { value: 0 }, uS: { value: seed }, uV: { value: new THREE.Color(vein) } },
    vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float uT,uG,uA,uP,uS; uniform vec3 uV; ${NOISE}
float hgt(vec2 p){ return ns(p*5.+uS)*.6+ns(p*11.-uS)*.3+(1.-cel(p*6.+uS,uT*.15))*.5; }
void main(){ float r=length(q),a=atan(q.y,q.x); float lob=.80+.07*sin(a*5.+uS)+.05*sin(a*9.+uS*2.)+.06*(ns(q*6.+uS)-.5)*2.+.05*sin(a*17.+uS*3.); float ed=lob*uG; if(r>ed) discard; float k=r/max(ed,.01);
 vec2 w=q+.10*vec2(ns(q*4.+uS)-.5,ns(q*4.+uS+7.)-.5); float wa=atan(w.y,w.x)+.35*(ns(w*3.1+uS)-.5);
 float t1=abs(sin(wa*4.5+uS)),t2=abs(sin(wa*11.+1.3+.9*sin(r*7.+uS))); float v=smoothstep(.10/(.35+r*2.2),.0,t1)*smoothstep(.02,.16,r)+smoothstep(.11/(.5+r*2.),.0,t2)*smoothstep(.28,.5,k)*.8; v+=smoothstep(.05,.0,abs(ns(w*6.5+uS)-.5))*.35*smoothstep(.35,.7,k); v=min(v,1.)*(1.-smoothstep(.9,1.,k)*.6);
 vec2 e=vec2(.012,0.); float h=hgt(q); vec3 n=normalize(vec3(h-hgt(q+e.xy),.045,h-hgt(q+e.yx))); float dif=.55+.6*max(0.,dot(n,normalize(vec3(-.5,.7,-.4)))),sp=pow(max(0.,dot(n,normalize(vec3(-.25,.92,.3)))),26.);
 vec3 c=mix(vec3(.105,.022,.060),vec3(.30,.075,.13),h*.75)*dif; c+=vec3(.9,.8,.85)*sp*.30; c=mix(c,vec3(.03,.006,.02),smoothstep(.12,.0,abs(k-.93))*.65); c+=vec3(.55,.18,.26)*smoothstep(.035,.0,abs(k-.975));
 float run=pow(.5+.5*sin(r*13.-uT*3.4),5.); c=mix(c,uV*(.36+.95*run+1.1*uP),v*.88); gl_FragColor=vec4(c,uA*smoothstep(1.,.95,k)*.95);${TAIL}` });
}
/** 끓는 산성 웅덩이. uG 퍼진 정도 · uA 짙기 · uH 막 떨어진 번쩍임 */
function acidMat(c: number, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uG: { value: 0 }, uA: { value: 0 }, uH: { value: 0 }, uS: { value: seed }, uC: { value: new THREE.Color(c) } },
    vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float uT,uG,uA,uH,uS; uniform vec3 uC; ${NOISE}
void main(){ float r=length(q); float n=ns(q*3.4+uS)*.62+ns(q*8.+uS)*.26+ns(q*17.-uS)*.12; float m=uG*1.12-r*.78-n*.42; if(m<0.) discard; float edge=smoothstep(.09,.0,m),in_=smoothstep(.0,.05,m);
 vec2 w=q+.05*vec2(sin(q.y*9.+uT*1.3),cos(q.x*8.-uT*1.1)); float b=cel(w*5.5+uS,uT*1.8),bs=cel(w*12.-uS,uT*2.6); float ring=smoothstep(.07,.0,abs(b-.33))*.8+smoothstep(.09,.0,abs(bs-.3))*.45,pop=smoothstep(.16,.0,b);
 vec3 c=uC*(.20+.34*ns(w*4.+uT*.3)); c+=uC*ring*.85+vec3(1.,1.,.72)*pop*.75; c=mix(c,vec3(.035,.05,.0),edge*.82); c+=uC*smoothstep(.03,.0,abs(m-.115))*.9; c+=uC*uH*(.18+.3*n); gl_FragColor=vec4(c*.72,uA*in_*.92);${TAIL}` });
}

interface Show { draw(now: number, real: number, dt: number): void; dispose(): void; live: boolean }
interface Bed { p: ReturnType<typeof nest>; floor: Decal; mat: THREE.ShaderMaterial; at: number; laid: number; dead: number; x: number; z: number; y: number; R: number; seen: boolean; giant: boolean; side: Side; blink: Blink; sore: number; shine: number }

export class HatchFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<HatchFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private beds = new Map<number, Bed>(); private marks = new Map<number, { d: Decal; live: boolean }>(); private a!: ArenaState; private last = 0;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'hatch'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }), glow = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    const [hull, lamp] = droneBits(), [plate, rim] = armor(), [fence, beacon] = barricade(), lit = () => new THREE.MeshBasicMaterial({ fog: false, vertexColors: true });
    this.st.world.add(this.root);
    const G = {
      pond: k(pond(1)), murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.04)), aim: k(reticle()), scar: k(stain(5, 0.25, 0.25)), fan: k(fan(0.87)), sweep: k(sweepLight()), hazard: k(hazard()),
      smoke: many(soot(), flat(), 300, 8), dust: many(soot(), flat(), 260, 6), glow: many(soot(), glow(), 220, 10), fire: many(blob(), flame('ball'), 60, 9), spark: many(streak(), glow(), 700, 11), ink: many(streak(), flat(), 420, 10), rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.9 }), 160, 0),
      drop: many(tear(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0, emissive: 0x3c4a08 }), 160, 0), hull: many(hull, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.5 }), 80, 0), lamp: many(lamp, lit(), 80, 0),
      plate: many(plate, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.8, roughness: 0.5, metalness: 0.35, side: THREE.DoubleSide, depthWrite: false }), 24, 7), trim: many(rim, glow(), 24, 8), fence: many(fence, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 }), 60, 0), beacon: many(beacon, lit(), 60, 0),
    };
    for (const c of [G.rock, G.hull, G.fence]) c.mesh.castShadow = !this.lite; G.fence.mesh.receiveShadow = true; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private decal(p: { x: number; y: number }, r: number, up: number, layers: Array<[THREE.BufferGeometry, THREE.Material]>): Decal { const d = layDecal(this.root, this.st, p, r, up, layers); layers.forEach(([, m], i) => { if (m.userData.low) d.root.children[i].renderOrder = 2; }); return d; }
  /** 편의 빛깔: 우리 것은 영웅의 빛깔, 적의 것은 붉은빛 */
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }

  /** 두 점을 잇는 빛줄기 (장면의 자리) */
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, to = this.G.spark): void {
    V1.set(bx - ax, by - ay, bz - az); const l = V1.length(); if (l < 0.01) return; V1.multiplyScalar(1 / l); V3.crossVectors(EYE, V1); if (V3.lengthSq() < 1e-4) V3.set(0, 0, 1); V3.normalize(); V2.crossVectors(V1, V3); X1.makeBasis(V1, V3, V2); E1.setFromRotationMatrix(X1); to.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  /** 밝은 땅에서도 빛깔이 바래지 않는 줄기: 짙은 빛깔을 깔고 가운데에 흰 심을 얹는다 */
  private vivid(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, core = 0.35): void { this.seg(ax, ay, az, bx, by, bz, w, c === CYAN ? DEEP : c, this.G.ink); if (core) this.seg(ax, ay, az, bx, by, bz, w * core, 0xd8f8ff); }
  /** 지그재그 번개. k 는 밝기 */
  private bolt(ax: number, ay: number, az: number, bx: number, by: number, bz: number, seed: number, w: number, c: number, amp = 1.6): void {
    const N = 6; let x = ax, y = ay, z = az; for (let i = 1; i <= N; i++) { const v = i / N, j = i < N ? amp : 0, X = mix(ax, bx, v) + (rnd(seed + i * 3.1) - 0.5) * 2 * j, Y = mix(ay, by, v) + (rnd(seed + i * 5.7) - 0.5) * j, Z = mix(az, bz, v) + (rnd(seed + i * 7.9) - 0.5) * 2 * j; this.vivid(x, y, z, X, Y, Z, w * 1.5, c, 0.4); x = X; y = Y; z = Z; }
  }
  /** 쇠와 부딪친 자리: 흰 섬광, 사방으로 튀는 불똥, 떨어지는 쇳조각, 회색 먼지. dir 는 튀는 쪽 */
  private clang(x: number, y: number, z: number, t: number, dir: number, k: number, c = 0xffc070): void {
    if (t < 0 || t > 0.7) return; const G = this.G; if (t < 0.16) { const f = 1 - t / 0.16; G.glow.put(x, y, z + 0.5, 6 * k * (0.6 + 0.6 * f), 6 * k * (0.6 + 0.6 * f), 1, LEAN, 0, 0, mixHex(0x000000, 0xffffff, f)); G.glow.put(x, y, z, 11 * k, 7 * k, 1, LEAN, 0, 0, mixHex(0x000000, c, f)); for (let i = 0; i < 4; i++) G.spark.put(x, y, z + 0.4, 15 * k * f, 1.1 * k, 1, LEAN, 0, i * PI / 4 + 0.3, 0xffffff); }
    if (t < 0.5) for (let i = 0; i < 18; i++) { const w = dir + (rnd(i + x) - 0.5) * 3.4, sp = (9 + 19 * rnd(i + 2)) * k, up = (7 + 17 * rnd(i + 5)) * k, v = 1 - t / 0.5, X = x + Math.cos(w) * sp * t, Y = y + up * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.045; if (Y < y - 5) continue; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (up - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.55 * k * (0.4 + v), i % 3 ? c : 0xfff2d0); }
    for (let i = 0; i < 6; i++) { const w = dir + (rnd(i + 9) - 0.5) * 2.6, sp = (6 + 10 * rnd(i + 3)) * k, h = y + (8 + 7 * rnd(i)) * t - 30 * t * t, s = 0.4 * k * (0.7 + rnd(i + 1)) * (1 - S(0.5, 0.7, t)); if (h > y - 5) G.rock.put(x + Math.cos(w) * sp * t, h, z + Math.sin(w) * sp * t, s, s * 0.4, s, t * 14 + i, i, t * 9, 0x9aa0a8); }
    for (let i = 0; i < 7; i++) { const w = i * 0.9 + dir, d = 1 + 5 * k * S(0, 0.6, t), s = k * (1.3 + 2 * S(0, 0.5, t)) * (1 - S(0.3, 0.7, t)); G.dust.put(x + Math.cos(w) * d, y - 1 + 1.6 * t, z + Math.sin(w) * d, s, s * 0.8, 1, LEAN, 0, i, i % 2 ? DUST : 0x8b8178); }
  }
  /** 무거운 것이 땅에 박힌다: 둘레로 번지는 먼지와 튀는 돌 */
  private quake(x: number, y: number, z: number, R: number, t: number, n: number, c = DUST): void {
    if (t < 0 || t > 0.85) return; const G = this.G, v = t / 0.85; for (let i = 0; i < n * 2; i++) { const w = i * TAU / (n * 2) + rnd(i), d = R * (0.25 + 0.9 * (1 - (1 - v) ** 3)), s = R * 0.17 * (0.7 + 0.6 * rnd(i)) * (1 - v * v); G.dust.put(x + Math.cos(w) * d, y + s * 0.6, z + Math.sin(w) * d, s, s * 0.8, 1, LEAN, 0, i, i % 2 ? c : 0x8b8178); }
    for (let i = 0; i < n; i++) { const w = i * 2.4, sp = R * (0.6 + 0.8 * rnd(i)), h = 15 * t * (1 + rnd(i + 3)) - 28 * t * t, s = (0.45 + 0.7 * rnd(i + 1)) * (1 - v); G.rock.put(x + Math.cos(w) * (R * 0.25 + sp * t), y + Math.max(0.2, h), z + Math.sin(w) * (R * 0.25 + sp * t), s, s, s, t * 8 + i, i, 0, i % 2 ? 0x5a4f49 : 0x9c8f84); }
  }
  /** 드론 한 기. yaw 는 바라보는 쪽(판의 각), on 불빛 */
  private fly(x: number, y: number, z: number, yaw: number, s: number, bank: number, c: number): void { const G = this.G, ry = PI / 2 - yaw; G.hull.put(x, y, z, s, s, s, 0.1, ry, bank, 0xffffff); G.lamp.put(x, y, z, s, s, s, 0.1, ry, bank, c); }

  update(a: ArenaState, real: number): void {
    this.a = a; const now = a.b.time, dt = Math.min(0.1, Math.max(0, real - this.last)); this.last = real; FLAME_TIME.value = real % 600; if (!this.kit && !a.hatch.length && !a.nests.length && !a.heroes.some((h) => h.def.key === 'marta' || h.def.key === 'volkova' || h.def.key === 'arche')) return;
    for (const s of this.shows.values()) s.live = false; for (const m of this.marks.values()) m.live = false; for (const c of this.crowds) c.begin();
    for (const p of a.hatch) { if (!inView(a, p) && !this.near(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); if (!s) continue; this.shows.set(p.id, s); } s.live = true; s.draw(now, real, dt); }
    this.nests(a, now, real); for (const u of a.b.units) if (u.hp > 0) this.body(a, u, now, real); for (const p of a.b.projectiles) if (this.takes(p)) this.tracer(p);
    for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); } for (const [id, m] of this.marks) if (!m.live) { m.d.dispose(); this.marks.delete(id); }
  }
  /** 몸을 따라다니는 것은 임자가 보이면 그린다 */
  private near(p: Hatch): boolean { const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }

  /* ───────────── 볼코바의 탄 ───────────── */
  /** 볼코바와 드론의 평타는 푸른 탄줄기로 대신 그린다 (view 가 원래 탄을 감춘다) */
  takes(p: ProjectileState): boolean { if (p.impacted || !this.a) return false; const u = unitOf(this.a, p.ownerUid); return !!u && heroOf(this.a, u)?.def.key === 'volkova'; }
  private tracer(p: ProjectileState): void {
    const U = this.st.unit, w = Math.atan2(p.target.y - p.pos.y, p.target.x - p.pos.x), x = p.pos.x * U, z = p.pos.y * U, small = p.def.trailLength === 7, ran = Math.hypot(p.pos.x - p.from.x, p.pos.y - p.from.y), all = ran + Math.hypot(p.target.x - p.pos.x, p.target.y - p.pos.y), drop = small ? 2.8 : 0, y = this.y(p.pos.x, p.pos.y) + 6.4 + drop * (1 - ran / Math.max(1, all)), L = Math.min(small ? 7 : 16, ran * U), c = this.hue(p.side, CYAN), k = small ? 0.5 : 1; // 드론은 어깨 높이에 떠 있다
    this.vivid(x - Math.cos(w) * L, y + (small ? drop * L / Math.max(1, all * U) : 0.3), z - Math.sin(w) * L, x + Math.cos(w) * 1.6, y, z + Math.sin(w) * 1.6, 1.9 * k, c); this.G.glow.put(x, y, z, 1.9 * k, 1.9 * k, 1, LEAN, 0, 0, c);
    if (ran < 70) { const f = 1 - ran / 70, X = p.from.x * U, Z = p.from.y * U, q = small ? 0.75 : 3.4; this.G.glow.put(X, this.y(p.from.x, p.from.y) + 6.4 + drop, Z, q * f, q * f, 1, LEAN, 0, 0, small ? 0xa8ecff : 0xffffff); }
  }

  private make(p: Hatch): Show | undefined {
    switch (p.kind) { case 'bash': return this.bash(p); case 'close': return this.close(p); case 'wall': return this.wall(p); case 'hold': return this.hold(p); case 'over': return this.over(p); case 'scan': return this.scan(p); case 'swarm': return this.swarm(p); case 'storm': return this.storm(p); case 'acid': return this.acid(p); case 'sow': return this.sow(p); case 'hum': return this.hum(p); case 'birth': return this.birth(p); case 'slam': return this.slam(p); }
  }

  /* ───────────── 마르타 ───────────── */
  /** 문짝이 쓸고 간 부채꼴과 맞은 자리의 불똥 */
  private bash(p: Hatch): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, 0xffc890), arc = new THREE.Mesh(G.fan, light(c, 0, 2.2)); arc.renderOrder = 8; arc.frustumCulled = false; this.root.add(arc); const R = p.r * U;
    return { live: true, draw: (now) => {
      const t = now - p.at, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y); arc.position.set(x, y + 4.4, z); arc.rotation.y = -p.dir + mix(0.9, 0, S(-0.12, 0.04, t)); arc.scale.setScalar(R * mix(0.72, 1.04, S(-0.12, 0.08, t))); (arc.material as THREE.Material).opacity = p.gone ? 0 : 0.6 * S(-0.12, -0.02, t) * (1 - S(0.05, 0.3, t)); arc.visible = t > -0.12 && t < 0.3; if (p.gone || t < 0) return;
      if (t < 0.6) for (let i = 0; i < 20; i++) { const w = p.dir + (i / 19 - 0.5) * 1.7, v = 1 - (1 - C01(t / 0.6)) ** 2.4, d = R * (0.45 + 0.7 * v * (0.8 + 0.3 * rnd(i))), s = (1.2 + 2.6 * v) * (1 - S(0.3, 0.6, t)); G.dust.put(x + Math.cos(w) * d, y + s * 0.6, z + Math.sin(w) * d, s, s * 0.75, 1, LEAN, 0, i, i % 2 ? DUST : 0x8b8178); if (t < 0.22 && i % 2) { const q = d * 0.82; this.seg(x + Math.cos(w) * q, y + 3.4, z + Math.sin(w) * q, x + Math.cos(w) * (q + 5), y + 3.4, z + Math.sin(w) * (q + 5), 0.7, 0xfff0d8); } }
      for (const h of p.hits) this.clang(h.x * U, this.y(h.x, h.y) + 5.5, h.y * U, t, p.dir, 1.15);
    }, dispose: () => { arc.removeFromParent(); (arc.material as THREE.Material).dispose(); } };
  }
  /** 문짝을 두 번 울리고 소리의 고리가 퍼진다 */
  private close(p: Hatch): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, AMBER), d = this.decal(p.pos, p.r, 0.25, [[G.hoop, light(c, 0, 2.8)], [G.hoop, light(0xffe6c0, 0, 2.4)], [G.pond, light(c, 0, 1.4)]]);
    return { live: true, draw: (now) => { d.move(p.pos); const t = now - p.at, off = p.gone ? 0 : 1; [0, 0.22].forEach((s, i) => { const e = C01((t - s) / 0.55); d.on(i, t < s ? 0 : off * (1 - e) ** 1.3, 0.08 + 0.95 * (1 - (1 - e) ** 2.3)); const u = bodyOf(this.a, this.a.heroes[p.hero]); if (u && off) this.clang((u.pos.x + Math.cos(u.facing) * 16) * U, this.y(u.pos.x, u.pos.y) + 6, (u.pos.y + Math.sin(u.facing) * 16) * U, t - s, u.facing, 0.6); }); d.on(2, t < 0 ? 0 : off * 0.6 * Math.exp(-t * 5), 1); }, dispose: () => d.dispose() };
  }
  /** 격벽: 쇠가 내려앉고 양옆이 펼쳐진다. 탄이 부딪치면 그 자리가 번쩍이고, 끝나면 앞으로 밀고 나간다 */
  private wall(p: Hatch): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, AMBER), half = p.r * U, K = half * 2 / 4.2, B = bulkhead(c, K), cx = Math.cos(p.dir), cy = Math.sin(p.dir), foot = this.decal(p.pos, p.r, 0.18, [[G.scar, veil(SOOT)], [G.pond, light(c, 0, 1)]]); this.root.add(B.root); B.root.rotation.y = PI / 2 - p.dir; let shine = 0; B.root.traverse((o) => { if (this.lite) o.castShadow = false; });
    return { live: true, draw: (now, real) => {
      const t = now - p.at, end = p.gone || p.until, e = now - end, shove = p.gone ? 0 : 62 * S(-0.02, 0.16, e), X = (p.pos.x + cx * shove) * U, Z = (p.pos.y + cy * shove) * U, y = this.y(p.pos.x + cx * shove, p.pos.y + cy * shove), h = p.hits.length && e < 0 ? p.hits[p.hits.length - 1] : null; shine = h ? C01(1 - (now - h.at) / 0.3) : e > 0 ? C01(1 - e / 0.3) : 0;
      B.root.position.set(X, y + 9 * (1 - S(-0.1, 0, t)) ** 2, Z); B.update(real, C01(t / 0.5), shine, S(0.25, 0.75, e)); if (t < -0.1) B.root.visible = false; const k = S(0, 0.2, t) * (1 - S(0, 0.4, e)); foot.on(0, 0.55 * k, 0.8); foot.on(1, 0.35 * k, 1); if (t < 0) return;
      // 내려앉는 순간: 가운데서 양끝으로 먼지와 불똥이 달린다
      if (t < 0.95) { const f = C01(t / 0.45); for (let i = 0; i < 26; i++) { const l = (i / 25 * 2 - 1), born = Math.abs(l) * 0.4, v = (t - born) / 0.5; if (v < 0 || v > 1) continue; const x = X - cy * l * half, z = Z + cx * l * half, d = 4.5 * (1 - (1 - v) ** 2) * (i % 2 ? 1 : -0.8), s = (1.4 + 1.9 * v) * (1 - v * v); G.dust.put(x + cx * d, y + s * 0.5 + 0.8 * v, z + cy * d, s * 1.3, s, 1, LEAN, 0, i, i % 3 ? DUST : 0x8b8178); if (v < 0.5) this.seg(x, y + 0.5 + 9 * v, z, x + (rnd(i) - 0.5) * 6 * v, y + 2.4 + 12 * v, z + 3 * v, 0.6 * (1 - v), 0xffd080); } if (f < 1) for (const s of [-1, 1]) { G.glow.put(X - cy * s * half * f, y + 1, Z + cx * s * half * f, 3, 2.2, 1, LEAN, 0, 0, 0xffc070); } this.quake(X, y, Z, 9, t, 9); if (t < 0.2) G.glow.put(X, y + 4, Z, 14 * (1 - t / 0.2), 10 * (1 - t / 0.2), 1, LEAN, 0, 0, 0xffc890); }
      for (const q of p.hits) if (q.at < end) this.clang(q.x * U, this.y(q.x, q.y) + 6, q.y * U, now - q.at, p.dir, 0.62); else this.clang(q.x * U, this.y(q.x, q.y) + 5.5, q.y * U, now - q.at, p.dir, 1);
      if (e > 0 && !p.gone && e < 0.7) { const v = 1 - (1 - C01(e / 0.7)) ** 2.6; for (let i = 0; i < 30; i++) { const l = rnd(i) * 2 - 1, far = (WALL.ahead + 130 * v * (0.55 + 0.5 * rnd(i + 5))) * U, x = p.pos.x * U - cy * l * half + cx * far, z = p.pos.y * U + cx * l * half + cy * far, s = (1.6 + 2.6 * v) * (1 - S(0.35, 0.7, e)); G.dust.put(x, y + s * 0.6, z, s * 1.2, s, 1, LEAN, 0, i, i % 2 ? DUST : 0x8b8178); if (e < 0.35 && i % 2) this.seg(x - cx * 7, y + 2 + 4 * rnd(i + 8), z - cy * 7, x, y + 2 + 4 * rnd(i + 8), z, 0.9 * (1 - e / 0.35), 0xffe0b0); } }
    }, dispose: () => { B.dispose(); foot.dispose(); } };
  }
  /** 열하루째: 붉은 비상등이 돌고 차단벽이 둘러선다. 끝나면 충격파 */
  private hold(p: Hatch): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, 0xff8a1e), d = this.decal(p.pos, p.r, 0.24, [[G.pond, light(c, 0, 1.6)], [G.sweep, light(c, 0, 3)], [G.hazard, light(p.side === 'player' ? 0xffc23c : FOE, 0, 2.6)], [G.hoop, light(0xffe2b0, 0, 3)], [G.hoop, light(c, 0, 3)]]), N = this.lite ? 16 : 22, B = { x: p.pos.x, y: p.pos.y };
    return { live: true, draw: (now, real) => {
      if (!p.gone && now < p.until) { B.x = p.pos.x; B.y = p.pos.y; } d.move(B); const t = now - p.at, end = p.gone || p.until, e = now - end, x = B.x * U, z = B.y * U, y = this.y(B.x, B.y), k = S(0, 0.3, t) * (1 - S(0, 0.25, e)), beat = 0.5 + 0.5 * Math.sin(now * 9);
      d.on(0, k * (0.4 + 0.3 * beat), 1); d.on(1, k, 1, -now * 3.1); d.on(2, 0.95 * k, mix(0.3, 1, S(0, 0.35, t)), now * 0.25); const q = C01(t / 0.6); d.on(3, t < 0 ? 0 : (1 - q) ** 1.3, 0.1 + 1.05 * (1 - (1 - q) ** 2.4)); const w2 = C01(e / 0.6); d.on(4, e < 0 || p.gone ? 0 : (1 - w2) ** 1.1, 0.12 + 1.05 * (1 - (1 - w2) ** 2.6)); if (t < 0) return;
      if (k > 0.01) for (let i = 0; i < N; i++) { const w = i * TAU / N, q2 = C01((t - 0.02 * (i % 11)) / 0.28), px = B.x + Math.cos(w) * p.r * 0.985, py = B.y + Math.sin(w) * p.r * 0.985, Y = this.y(px, py) - 4 * (1 - k) + 13 * (1 - q2) ** 2, X = px * U, Z = py * U, wide = R * PI / N * 0.6; if (q2 <= 0) continue; G.fence.put(X, Y, Z, wide, 3, 3, 0, PI / 2 - w, 0); const on = Math.sin(now * 10 + i * PI) > 0 ? 1 : 0.12; G.beacon.put(X, Y, Z, 3, 3, 3, 0, PI / 2 - w, 0, on > 0.5 ? 0xffa040 : 0x4a1a08); if (on > 0.5) G.glow.put(X, Y + 3.3, Z, 3.4 * k, 3.4 * k, 1, LEAN, 0, 0, c); const dt = t - 0.28 - 0.02 * (i % 11); if (dt > 0 && dt < 0.45) for (let j = 0; j < 2; j++) { const s = (1.2 + 2.4 * dt) * (1 - dt / 0.45); G.dust.put(X + (j - 0.5) * 3, Y + 0.6, Z, s, s * 0.8, 1, LEAN, 0, i, DUST); } }
      // 마르타의 머리 위에서 도는 경광등 빛
      if (k > 0.05) for (let i = 0; i < 2; i++) { const w = now * 3.1 + i * PI, X = x + Math.cos(w) * 15, Z = z + Math.sin(w) * 15; this.seg(x, y + 10, z, X, y + 5, Z, 5 * k, mixHex(0, c, 0.5)); }
      if (t < 0.7) { this.clang(x + Math.cos(p.dir) * 3, y + 2, z + Math.sin(p.dir) * 3, t, p.dir, 1.4); this.quake(x, y, z, 13, t, 14); }
      for (const h of this.a.heroes) { const u = h.side === p.side ? bodyOf(this.a, h) : null; if (!u || !active(this.a, p) || d2(u.pos, B) > p.r ** 2 || !seen(this.a, 'player', u)) continue; const X = u.pos.x * U, Z = u.pos.y * U, Y = this.y(u.pos.x, u.pos.y), hard = u.hp < u.stats.maxHp * 0.12; for (let i = 0; i < (hard ? 12 : 7); i++) { const v = fr(real * (hard ? 1.6 : 0.9) + i / 7), w = i * 2.4 + real; this.seg(X + Math.cos(w) * 3.4, Y + 0.4 + 8 * v, Z + Math.sin(w) * 3.4, X + Math.cos(w) * 3.4, Y + 2.8 + 8 * v, Z + Math.sin(w) * 3.4, 0.75 * (1 - v), hard ? 0xffe6b8 : 0xffa848); } }
      if (e > 0 && !p.gone) { this.quake(x, y, z, R * 0.8, e, 26); if (e < 0.55) for (let i = 0; i < 40; i++) { const w = i * TAU / 40 + rnd(i), v = 1 - (1 - e / 0.55) ** 2.2, r = R * v * (0.85 + 0.2 * rnd(i)); this.seg(x + Math.cos(w) * Math.max(0, r - 6), y + 2.5, z + Math.sin(w) * Math.max(0, r - 6), x + Math.cos(w) * r, y + 1.6, z + Math.sin(w) * r, 1.3 * (1 - e / 0.55), i % 2 ? 0xffc060 : 0xffffff); } if (e < 0.2) G.glow.put(x, y + 5, z, 26 * (1 - e / 0.2), 18 * (1 - e / 0.2), 1, LEAN, 0, 0, 0xffc890); }
    }, dispose: () => d.dispose() };
  }

  /* ───────────── 볼코바 ───────────── */
  /** 드론 여섯이 자리를 둘러싸고 전류를 내리꽂는다 */
  private over(p: Hatch): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, CYAN), d = this.decal(p.pos, p.r, 0.24, [[G.aim, light(c, 0, 2.4)], [G.pond, light(c, 0, 2.2)], [G.hoop, light(0xe8fbff, 0, 2.8)], [G.scar, veil(0x0c1016)], [G.murk, veil(NIGHT)]]);
    return { live: true, draw: (now, real) => {
      const b = now - p.born, t = now - p.at, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), fx = p.from.x * U, fz = p.from.y * U, off = p.gone && t < 0 ? 0 : 1; d.on(0, off * 0.85 * S(0, 0.12, b) * (1 - S(0, 0.15, t)), 1.15 - 0.15 * C01(b / OVERLOAD.late), real); d.on(1, t < 0 ? 0.25 * off * S(0.2, 0.5, b) : 0.95 * Math.exp(-t * 4), 1); const e = C01(t / 0.4); d.on(2, t < 0 ? 0 : (1 - e) ** 1.2, 0.2 + 0.85 * (1 - (1 - e) ** 2.4)); d.on(3, t < 0 ? 0 : 0.6 * S(0, 0.05, t) * (1 - S(0.9, 1.5, t)), 0.85); d.on(4, off * 0.7 * S(0.05, 0.3, b) * (1 - S(0.3, 0.9, t)), 1); if (!off) return;
      const go = S(0.08, 0.4, b), home = S(0.45, 0.85, t); if (home < 1) for (let i = 0; i < 8; i++) { const w = i * TAU / 8 + real * 2.2, px = mix(mix(fx + Math.cos(w) * 3, x + Math.cos(w) * R * 0.62, go), fx + Math.cos(w) * 3, home), pz = mix(mix(fz + Math.sin(w) * 3, z + Math.sin(w) * R * 0.62, go), fz + Math.sin(w) * 3, home), py = y + 8.5 + 4 * Math.sin(PI * go) + 0.6 * Math.sin(real * 7 + i); this.fly(px, py, pz, w + PI, 2.3, 0.3, c); if (t > -0.14 && t < 0.34) { const n = Math.floor(real * 26) + i * 5; this.bolt(px, py - 0.4, pz, x + Math.cos(w * 1.7 + n) * R * 0.5 * rnd(n), y + 0.4, z + Math.sin(w * 1.7 + n) * R * 0.5 * rnd(n), n, 0.9 * (t < 0 ? 0.5 : 1 - t / 0.34), c); } }
      if (t < 0) return; if (t < 0.18) { const f = 1 - t / 0.18; G.glow.put(x, y + 3, z, R * 1.5 * f, R * f, 1, LEAN, 0, 0, 0xc8f4ff); } if (t < 0.55) for (let i = 0; i < 10; i++) { const n = Math.floor(now * 22) + i * 7, w = rnd(n) * TAU, r = R * (0.25 + 0.7 * rnd(n + 3)), w2 = w + 0.5 + rnd(n + 1); this.bolt(x + Math.cos(w) * r, y + 0.7, z + Math.sin(w) * r, x + Math.cos(w2) * r * 0.9, y + 0.9, z + Math.sin(w2) * r * 0.9, n, 0.75 * (1 - t / 0.55), c, 1); }
      for (const h of p.hits) this.clang(h.x * U, this.y(h.x, h.y) + 5, h.y * U, t, 0, 0.6, c); if (t < 0.8) for (let i = 0; i < 9; i++) { const s = (1.4 + 3 * t) * (1 - t / 0.8), w = i * 2.4; G.smoke.put(x + Math.cos(w) * R * 0.45 * (0.5 + t), y + 1 + 4 * t, z + Math.sin(w) * R * 0.45 * (0.5 + t), s, s, 1, LEAN, 0, i, 0x46525e); }
    }, dispose: () => d.dispose() };
  }
  /** 분석 빛: 볼코바에게서 표적까지 */
  private scan(p: Hatch): Show {
    const U = this.st.unit, c = this.hue(p.side, CYAN), G = this.G, d = this.decal(p.pos, p.r, 0.24, [[G.aim, light(c, 0, 2.2)]]);
    return { live: true, draw: (now, real) => {
      const b = now - p.born, t = now - p.at; d.on(0, p.gone ? 0 : 0.9 * S(0, 0.12, b) * (1 - S(0.05, 0.3, t)), 1.2 - 0.2 * S(0, SCAN.late, b), real * 2); const m = unitOf(this.a, p.mark), u = bodyOf(this.a, this.a.heroes[p.hero]); if (!u || !m || t < 0 || t > 0.5) return; const k = 1 - S(0.3, 0.5, t), ax = u.pos.x * U, az = u.pos.y * U, ay = this.y(u.pos.x, u.pos.y) + 9, bx = m.pos.x * U, bz = m.pos.y * U, by = this.y(m.pos.x, m.pos.y);
      for (let i = 0; i < 7; i++) { const h = by + 0.6 + i * 1.6; this.vivid(ax, ay, az, bx, h, bz, 0.7 * k, c, i % 2 ? 0 : 0.4); } const h = by + 0.6 + 10 * fr(t * 4); this.seg(ax, ay, az, bx, h, bz, 1.8 * k, 0xffffff); G.glow.put(bx, h, bz, 6 * k, 1.4 * k, 1, LEAN, 0, 0, c);
    }, dispose: () => d.dispose() };
  }
  /** 집결: 드론이 날아가 하나로 뭉치고, 날개 끝에서 탄줄기를 뿜는다 */
  private swarm(p: Hatch): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, CYAN), B = swarmBody(c, M * 1.12), d = this.decal(p.pos, p.r, 0.22, [[G.rim, light(c, 0, 2)], [G.pond, light(c, 0, 1.2)], [G.hoop, light(0xe8fbff, 0, 2.4)], [G.murk, veil(NIGHT)]]); this.root.add(B.root); let yaw = p.dir; if (this.lite) B.root.traverse((o) => { o.castShadow = false; });
    return { live: true, draw: (now, real, dt) => {
      const b = now - p.born - GATHER.late, t = now - p.at, end = p.gone || p.until, e = now - end, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), h = p.hits[p.hits.length - 1], since = h ? now - h.at : 9; const w = p.aim - yaw; yaw += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 12); B.root.position.set(x, y, z); B.root.rotation.y = PI / 2 - yaw; const g = S(GATHER.fly * 0.4, GATHER.fly + 0.2, b) * (1 - S(0, 0.5, e)); B.update(real, g, C01(1 - since / 0.2)); B.root.visible = b > GATHER.fly * 0.35 && e < 0.55;
      const k = S(0, 0.3, t) * (1 - S(0, 0.4, e)); d.on(0, 0.8 * k, 1, real * 0.2); d.on(3, 0.6 * k, 0.5); d.on(1, 0.4 * k * (1 + C01(1 - since / 0.2)), 0.42); const q = C01(t / 0.5); d.on(2, t < 0 ? 0 : (1 - q) ** 1.3, 0.05 + 0.5 * q);
      const u = bodyOf(this.a, this.a.heroes[p.hero]), hx = (u?.pos.x ?? p.from.x) * U, hz = (u?.pos.y ?? p.from.y) * U, N = 14; const path = (i: number, v: number, o: THREE.Vector3) => { const s = v * v * (3 - 2 * v), side = (rnd(i) - 0.5) * 22 * Math.sin(PI * s) + 3 * Math.sin(s * 9 + i) * Math.sin(PI * s); return o.set(mix(hx, x, s) - Math.sin(p.dir) * side, y + 8 + (2 + 6 * rnd(i + 4)) * Math.sin(PI * s) + 1.2 * Math.sin(s * 11 + i * 2) * Math.sin(PI * s), mix(hz, z, s) + Math.cos(p.dir) * side); };
      for (let i = 0; i < N; i++) { const gap = 0.02 * i, out = C01((b - gap) / (GATHER.fly - 0.1)), back = C01((e - gap) / 0.42), v = e > 0 ? 1 - back : out; if (v <= 0 || (e <= 0 && v >= 1) || e > 0 && (back >= 1 || !u)) continue; const r = e > 0 ? -1 : 1, A = path(i, v, P1), B = path(i, C01(v - r * 0.09), P2), w = Math.atan2(A.z - B.z, A.x - B.x), C = path(i, C01(v + r * 0.09), P3), turn = Math.atan2(C.z - A.z, C.x - A.x) - w; this.fly(A.x, A.y, A.z, w, 2.2 * S(0, 0.12, v), Math.max(-0.9, Math.min(0.9, -4 * Math.atan2(Math.sin(turn), Math.cos(turn)))), c); this.vivid(B.x, B.y, B.z, A.x, A.y, A.z, 0.55, c, 0.25); }
      for (const s of p.hits) { const f = (now - s.at) / 0.2; if (f < 0 || f > 3.5) continue; const tx = s.x * U, tz = s.y * U, ty = this.y(s.x, s.y) + 5, cx = Math.cos(yaw), cy = Math.sin(yaw); if (f < 1) for (let i = -2; i <= 2; i++) { const ax = x + cx * 2.4 - cy * i * 3.4, az = z + cy * 2.4 + cx * i * 3.4, ay = y + 7.8 + Math.abs(i) * 0.3, head = 1, tail = C01(f * 1.5 - Math.abs(i) * 0.12); if (head <= tail) continue; this.vivid(mix(ax, tx, tail), mix(ay, ty, tail), mix(az, tz, tail), mix(ax, tx, head), mix(ay, ty, head), mix(az, tz, head), i ? 1.2 : 1.9, c); if (f < 0.35) G.glow.put(ax, ay, az, 2.4, 2.4, 1, LEAN, 0, 0, c); } this.clang(tx, ty, tz, now - s.at, yaw, 0.5, c); }
    }, dispose: () => { B.dispose(); d.dispose(); } };
  }
  /** 군집 폭풍: 불어난 드론이 저마다 적을 쫓으며 쏜다 */
  private storm(p: Hatch): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, CYAN), N = this.lite ? 24 : 44, P = new Float32Array(N * 3), V = new Float32Array(N * 3), foes: UnitState[] = [], d = this.decal(p.pos, p.r, 0.24, [[G.rim, light(c, 0, 2.6)], [G.pond, light(c, 0, 1.1)], [G.hoop, light(0xe8fbff, 0, 3)], [G.aim, light(c, 0, 1.8)], [G.murk, veil(p.side === 'player' ? NIGHT : 0x3a0c08)]]); let first = true;
    return { live: true, draw: (now, real, dt) => {
      d.move(p.pos); const t = now - p.at, end = p.gone || p.until, e = now - end, k = S(0, 0.3, t) * (1 - S(0, 0.5, e)), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y); d.on(0, 0.9 * k, 1, real * 0.5); d.on(1, 0.5 * k, 1); d.on(3, 0.6 * k, 0.55, -real * 0.9); d.on(4, 0.7 * k, 1.12); const q = C01(t / 0.6); d.on(2, t < 0 ? 0 : (1 - q) ** 1.2, 0.08 + 1 * (1 - (1 - q) ** 2.4)); if (t < 0) return;
      foes.length = 0; if (e < 0) for (const u of preyOf(this.a, p.side)) if (d2(u.pos, p.pos) <= (p.r + u.radius) ** 2 && !guarded(this.a, u) && seen(this.a, 'player', u) && foes.length < 8) foes.push(u);
      if (first) { first = false; for (let i = 0; i < N; i++) { P[i * 3] = x; P[i * 3 + 1] = y + 9; P[i * 3 + 2] = z; const w = i * 2.4; V[i * 3] = Math.cos(w) * 60; V[i * 3 + 1] = 10; V[i * 3 + 2] = Math.sin(w) * 60; } } const h = Math.min(0.034, dt), size = 3.3 * S(0, 0.15, t) * (1 - S(0.15, 0.6, e));
      for (let i = 0; i < N; i++) {
        // 셋 가운데 둘은 적을, 나머지는 볼코바 둘레를 돈다
        const j = i * 3, u = foes.length && i % 3 && e < 0 ? foes[i % foes.length] : null, w = i * 2.4 + real * (u ? 3.4 + rnd(i) * 1.6 : 1.7 + rnd(i) * 0.8) * (i % 2 ? 1 : -1), r = u ? 5 + 3.5 * rnd(i + 5) + u.radius * U : e > 0 ? 3 : R * (0.22 + 0.62 * rnd(i + 3)), tx = (u ? u.pos.x : p.pos.x) * U + Math.cos(w) * r, tz = (u ? u.pos.y : p.pos.y) * U + Math.sin(w) * r, ty = y + (u ? 7 + 4 * rnd(i + 8) : 6 + 8 * rnd(i + 8)) + 1.2 * Math.sin(real * 5 + i);
        const f = 60, g = 9; V[j] += ((tx - P[j]) * f - V[j] * g) * h; V[j + 1] += ((ty - P[j + 1]) * f - V[j + 1] * g) * h; V[j + 2] += ((tz - P[j + 2]) * f - V[j + 2] * g) * h; P[j] += V[j] * h; P[j + 1] += V[j + 1] * h; P[j + 2] += V[j + 2] * h; const X = P[j], Y = P[j + 1], Z = P[j + 2], sp = Math.hypot(V[j], V[j + 2]), yaw = u ? Math.atan2(u.pos.y * U - Z, u.pos.x * U - X) : Math.atan2(V[j + 2], V[j]); this.fly(X, Y, Z, yaw, size, C01(sp / 60) * 0.7 * (i % 2 ? 1 : -1), c); if (sp > 4) this.vivid(X - V[j] * 0.17, Y - V[j + 1] * 0.17, Z - V[j + 2] * 0.17, X, Y, Z, 1, c, 0.3);
        if (u) { const s = fr(now * 2 + rnd(i + 11)); if (s < 0.16) { const o = s / 0.16, bx = u.pos.x * U, bz = u.pos.y * U, by = this.y(u.pos.x, u.pos.y) + 4.5; this.vivid(mix(X, bx, o * 0.6), mix(Y, by, o * 0.6), mix(Z, bz, o * 0.6), mix(X, bx, C01(o + 0.4)), mix(Y, by, C01(o + 0.4)), mix(Z, bz, C01(o + 0.4)), 1.4, c, 0.5); G.glow.put(X, Y, Z, 1.7, 1.7, 1, LEAN, 0, 0, c); if (o > 0.6) G.glow.put(bx + (rnd(i) - 0.5) * 3, by + (rnd(i + 1) - 0.5) * 4, bz + 1, 2.4, 2.4, 1, LEAN, 0, 0, 0xc8f4ff); } }
      }
      for (const s of p.hits) this.clang(s.x * U, this.y(s.x, s.y) + 5, s.y * U, now - s.at, now * 3, 0.42, c); if (k > 0.02) for (let i = 0; i < 26; i++) { const w = i * TAU / 26 + real * 1.4, r = R * (0.9 + 0.08 * Math.sin(i * 3)), Y = y + 1 + 3 * rnd(i) + 1.5 * Math.sin(real * 3 + i), X = x + Math.cos(w) * r, Z = z + Math.sin(w) * r; this.vivid(X, Y, Z, x + Math.cos(w + 0.16) * r, Y + 0.4, z + Math.sin(w + 0.16) * r, 1.1 * k, c, i % 3 ? 0 : 0.5); }
      if (t < 0.25) G.glow.put(x, y + 7, z, 24 * (1 - t / 0.25), 18 * (1 - t / 0.25), 1, LEAN, 0, 0, 0xb8f0ff);
    }, dispose: () => d.dispose() };
  }

  /* ───────────── 아르케 ───────────── */
  /** 방울이 떨어져 튀는 자리: 왕관처럼 솟는 물방울과 노란 김 */
  private splash(x: number, y: number, z: number, t: number, k: number, seed: number, c: number): void {
    if (t < 0 || t > 1.3) return; const G = this.G; if (t < 0.14) G.glow.put(x, y + 1, z, 5 * k * (1 - t / 0.14), 3.4 * k * (1 - t / 0.14), 1, LEAN, 0, 0, c); if (t < 0.5) for (let i = 0; i < 7; i++) { const w = i * TAU / 7 + seed, sp = (5 + 5 * rnd(i + seed)) * k, up = (12 + 7 * rnd(i + seed + 2)) * k, h = up * t - 34 * k * t * t, s = 0.55 * k * (0.6 + 0.7 * rnd(i)) * (1 - S(0.35, 0.5, t)); if (h > -0.2) G.drop.put(x + Math.cos(w) * sp * t, y + 0.3 + h, z + Math.sin(w) * sp * t, s, s * 1.3, s, -Math.sin(w) * 0.7, 0, Math.cos(w) * 0.7, c); }
    for (let i = 0; i < 3; i++) { const v = C01((t - 0.08 - i * 0.1) / 1); if (v <= 0 || v >= 1) continue; const s = k * (1 + 2.6 * v) * Math.sin(PI * v ** 0.6) * 0.9; G.smoke.put(x + (rnd(i + seed) - 0.5) * 3 + Math.sin(t * 3 + i), y + 1 + 7 * v, z + (rnd(i + seed + 5) - 0.5) * 2, s, s * 1.2, 1, LEAN, 0, i + t, i % 2 ? 0xd2de7c : 0x8c9a48); }
  }
  private acid(p: Hatch): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = p.side === 'player' ? 0xe2ff3c : 0xffa040, mat = acidMat(c, p.id % 17), d = this.decal(p.pos, p.r, 0.24, [[G.pond, mat], [G.rim, light(c, 0, 2.2)]]), N = this.a.heroes[p.hero].def.skills[0].hits!, X = p.pos.x * U, Z = p.pos.y * U, Y = this.y(p.pos.x, p.pos.y);
    return { live: true, draw: (now, real) => {
      const b = now - p.born, t = now - p.at, end = (p.gone || p.until) + (p.gone ? 0 : 0.7), wet = C01((t + 0.05) / 0.5), off = p.gone && t < 0; mat.uniforms.uT.value = real; mat.uniforms.uG.value = t < 0 ? 0 : 0.45 + 0.55 * wet ** 0.6; const k = t < 0 ? 0 : 1 - S(0, 0.85, now - end); mat.uniforms.uA.value = k; mat.uniforms.uH.value = t < 0 ? 0 : Math.exp(-fr(t / ACID.every) * 6) * (t < N * ACID.every ? 1 : 0); d.on(0, k, 1.02); d.on(1, off ? 0 : 0.85 * S(0.1, 0.3, b) * (1 - S(end - 0.3, end, now)), 1);
      if (off) return; // 입에서 뿜어 올린 덩이가 하늘로 솟았다가 비가 되어 떨어진다
      const f = (b - ACID.late) / 0.3; if (f > 0 && f < 1) for (let i = 0; i < 9; i++) { const v = C01(f * 1.25 - i * 0.03), s = (1.5 - 0.1 * i) * Math.sin(PI * Math.max(0.05, v)) ** 0.4; if (v <= 0 || v >= 1) continue; const q = v * 0.7; G.drop.put(mix(p.from.x * U, X, q) + (rnd(i) - 0.5) * 2, Y + 9 + 22 * Math.sin(v * PI / 2), mix(p.from.y * U, Z, q) + (rnd(i + 3) - 0.5) * 2, s, s * 1.4, s, 0, 0, 0.6 * (Z > 0 ? -1 : 1), c); }
      for (let n = 0; n < N; n++) for (let i = 0; i < 9; i++) { const land = p.at + n * ACID.every + (rnd(n * 9 + i) - 0.35) * 0.16, e = now - land; if (e < -0.34 || e > 1.3 || p.gone && land > p.gone) continue; const w = i * 2.4 + n * 1.3, r = R * 0.9 * Math.sqrt((i + 0.4) / 9), x = X + Math.cos(w) * r, z = Z + Math.sin(w) * r, big = 0.7 + 0.5 * rnd(i + n * 5); if (e < 0) { const h = -e / 0.34, s = 0.95 * big; G.drop.put(x + h * 5, Y + 27 * h, z, s, s * 1.7, s, 0, 0, -0.18, c); this.seg(x + h * 5 + 1.1, Y + 27 * h + 6, z, x + h * 5, Y + 27 * h, z, 0.7, c); } else this.splash(x, Y, z, e, big, i + n * 3, c); }
      if (t > 0 && k > 0.05) for (let i = 0; i < 12; i++) { const v = fr(real * 0.55 + rnd(i)), w = i * 2.4, r = R * 0.75 * Math.sqrt(rnd(i + 6)), s = (1.2 + 2.4 * v) * Math.sin(PI * v) * k; G.smoke.put(X + Math.cos(w) * r + 1.4 * Math.sin(real + i), Y + 1 + 9 * v, Z + Math.sin(w) * r, s, s * 1.25, 1, LEAN, 0, i, i % 3 ? 0xcfdc74 : 0x76843c); }
    }, dispose: () => d.dispose() };
  }
  /** 알주머니가 날아가 땅에 박힌다 */
  private sow(p: Hatch): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, LIME), d = this.decal(p.pos, p.r, 0.24, [[G.rim, light(c, 0, 2)]]);
    return { live: true, draw: (now, real) => { const b = now - p.born, t = now - p.at, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), f = (b - NEST.late) / NEST.fly; d.on(0, p.gone ? 0 : 0.8 * S(0.1, 0.3, b) * (1 - S(0.2, 0.8, t)), 1); if (p.gone && t < 0) return; if (f > 0 && f < 1) { const X = mix(p.from.x * U, x, f), Z = mix(p.from.y * U, z, f), Y = y + 5 * (1 - f) + 30 * f * (1 - f); G.drop.put(X, Y, Z, 3.4, 3.4, 3.4, real * 9, 0, real * 7, c); for (let i = 1; i < 6; i++) { const q = Math.max(0, f - i * 0.05); G.drop.put(mix(p.from.x * U, x, q), y + 5 * (1 - q) + 30 * q * (1 - q), mix(p.from.y * U, z, q), 1.1 - i * 0.16, 1.1 - i * 0.16, 1.1 - i * 0.16, i, 0, i, c); } } if (t >= 0) { this.quake(x, y, z, 7, t, 9, 0x7a5a5e); this.splash(x, y, z, t, 1.7, p.id, c); } }, dispose: () => d.dispose() };
  }
  /** 군체 의식: 울림이 퍼지고, 새끼마다 어미와 이어진 빛이 뛴다 */
  private hum(p: Hatch): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, LIME), d = this.decal(p.pos, 150, 0.26, [[G.hoop, light(c, 0, 2.8)], [G.hoop, light(0xf6ffd0, 0, 2.6)], [G.pond, light(c, 0, 1.4)]]);
    return { live: true, draw: (now, real) => {
      const h = this.a.heroes[p.hero], u = bodyOf(this.a, h), t = now - p.at, on = u && active(this.a, p) ? 1 - S(p.until - p.at - 0.4, p.until - p.at, t) : 0; if (u) d.move(u.pos); for (let i = 0; i < 2; i++) { const e = C01((t - i * 0.16) / 0.7), beat = fr(now * 0.8 + i * 0.5); d.on(i, t < i * 0.16 ? 0 : e < 1 ? (1 - e) ** 1.2 : 0.35 * on * (1 - beat), e < 1 ? 0.1 + 1.2 * (1 - (1 - e) ** 2.2) : 0.12 + 0.4 * beat); } d.on(2, t < 0 ? 0 : 0.7 * Math.exp(-t * 3) + 0.25 * on, 0.45); if (!on || !u) return; const ax = u.pos.x * U, az = u.pos.y * U, ay = this.y(u.pos.x, u.pos.y);
      for (let i = 0; i < 9; i++) { const v = fr(real * 1.1 + i / 9), w = i * 2.4 + real * 2; this.seg(ax + Math.cos(w) * 3.2, ay + 1 + 9 * v, az + Math.sin(w) * 3.2, ax + Math.cos(w + 0.5) * 3.2, ay + 3 + 9 * v, az + Math.sin(w + 0.5) * 3.2, 0.8 * (1 - v), i % 2 ? c : 0xf4ffc8); }
      for (const v of pupsOf(this.a, h)) { if (!seen(this.a, 'player', v)) continue; const x = v.pos.x * U, z = v.pos.y * U, y = this.y(v.pos.x, v.pos.y), r = v.radius * U * 2.2; for (let i = 0; i < 6; i++) { const w = i * TAU / 6 + real * 4; this.seg(x + Math.cos(w) * r, y + 1.2, z + Math.sin(w) * r, x + Math.cos(w + 0.7) * r, y + 1.4, z + Math.sin(w + 0.7) * r, 0.8, c); } if (t < 0.7 && d2(v.pos, u.pos) < 500 ** 2) this.bolt(ax, ay + 7, az, x, y + 2, z, Math.floor(now * 18) + v.uid, 0.7 * (1 - t / 0.7), c, 1.2); }
    }, dispose: () => d.dispose() };
  }
  /** 모체 강림: 땅이 부풀어 갈라지고, 거대한 둥지가 살과 돌을 튀기며 솟는다 */
  private birth(p: Hatch): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, LIME), d = this.decal(p.pos, p.r, 0.3, [[G.aim, light(c, 0, 2.6)], [G.pond, light(c, 0, 1.8)], [G.hoop, light(0xf6ffd0, 0, 3)], [G.hoop, light(c, 0, 2.6)]]), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y);
    return { live: true, draw: (now, real) => {
      const b = now - p.born, t = now - p.at, off = p.gone && t < 0; const w = C01(b / MOTHER.late); d.on(0, off ? 0 : 0.95 * S(0, 0.12, b) * (1 - S(0, 0.2, t)), 1.1 - 0.1 * w, real * 1.5); d.on(1, off ? 0 : t < 0 ? 0.7 * w * (0.7 + 0.3 * Math.sin(real * 24)) : 0.9 * Math.exp(-t * 2.4), t < 0 ? 0.3 + 0.5 * w : 1); [0, 0.14].forEach((s, i) => { const e = C01((t - s) / 0.7); d.on(2 + i, off || t < s ? 0 : (1 - e) ** 1.2, 0.12 + 1.05 * (1 - (1 - e) ** 2.4)); }); if (off) return;
      if (t < 0) { for (let i = 0; i < 16; i++) { const v = fr(real * 1.6 + rnd(i)), a = i * 2.4, r = R * 0.55 * Math.sqrt(rnd(i + 2)) * w, s = (0.8 + 1.8 * v) * Math.sin(PI * v) * w; G.dust.put(x + Math.cos(a) * r, y + 0.5 + 4 * v, z + Math.sin(a) * r, s * 1.2, s, 1, LEAN, 0, i, i % 2 ? 0x8a6a70 : DUST); if (i < 9) { const q = 0.6 * w * (0.5 + rnd(i)); G.rock.put(x + Math.cos(a) * r, y + 1.4 * Math.abs(Math.sin(real * 19 + i)) * w, z + Math.sin(a) * r, q, q, q, i, real * 5, i, 0x6a5a58); } } for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + 0.3; this.bolt(x, y + 0.6, z, x + Math.cos(a) * R * 0.7 * w, y + 0.6, z + Math.sin(a) * R * 0.7 * w, i * 9 + p.id, 1.1 * w, c, 1.4); } return; }
      this.quake(x, y, z, R * 0.72, t, 26, 0x9a7a80); if (t < 0.22) G.glow.put(x, y + 6, z, 17 * (1 - t / 0.22), 14 * (1 - t / 0.22), 1, LEAN, 0, 0, 0xc8e878); if (t < 1.1) for (let i = 0; i < 30; i++) { const a = i * 2.4, sp = 8 + 17 * rnd(i), up = 22 + 22 * rnd(i + 4), h = up * t - 34 * t * t, s = (0.7 + 1.1 * rnd(i + 7)) * (1 - S(0.8, 1.1, t)); if (h > -1) G.drop.put(x + Math.cos(a) * sp * t, y + 2 + h, z + Math.sin(a) * sp * t, s, s * 1.4, s, -Math.sin(a) * 0.8 * (t < 0.4 ? 1 : 2.4), 0, Math.cos(a) * 0.8 * (t < 0.4 ? 1 : 2.4), i % 3 ? c : 0x9a3a4a); }
      if (t < 1.5) for (let i = 0; i < 16; i++) { const v = C01((t - 0.03 * i) / 1.1), a = i * 2.4, s = (2.6 + 5 * v) * Math.sin(PI * v ** 0.5) * 0.9; G.smoke.put(x + Math.cos(a) * R * 0.35 * (0.4 + v), y + 2 + 13 * v, z + Math.sin(a) * R * 0.3 * (0.4 + v) - 1, s, s, 1, LEAN, 0, i, i % 2 ? 0x5a3a48 : 0xa8b46a); }
    }, dispose: () => d.dispose() };
  }
  /** 모체의 두 낫이 땅을 찍은 자리: 패인 두 줄과 돌 */
  private slam(p: Hatch): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, LIME), d = this.decal(p.pos, p.r, 0.24, [[G.hoop, light(c, 0, 2.2)], [G.scar, veil(0x160a10)]]), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), cx = Math.cos(p.dir), cy = Math.sin(p.dir);
    return { live: true, draw: (now) => { const t = now - p.at, e = C01(t / 0.4); d.on(0, (1 - e) ** 1.2, 0.2 + 0.85 * (1 - (1 - e) ** 2.2)); d.on(1, 0.7 * (1 - S(0.7, 1.5, t)), 0.6); this.quake(x, y, z, p.r * U * 0.7, t, 10); if (t < 0.24) for (const s of [-1, 1]) this.seg(x - cx * 6 - cy * s * 2.6, y + 1 + 9 * (0.24 - t) * 2, z - cy * 6 + cx * s * 2.6, x + cx * 4 - cy * s * 1.6, y + 0.6, z + cy * 4 + cx * s * 1.6, 2 * (1 - t / 0.24), i2(s) ? 0xf4ffc8 : c); if (t < 0.12) G.glow.put(x, y + 2, z, 9 * (1 - t / 0.12), 6 * (1 - t / 0.12), 1, LEAN, 0, 0, c); }, dispose: () => d.dispose() };
  }

  /** 둥지: 규칙의 병력을 따라 세우고, 부서지거나 시들면 오그라든다 */
  private nests(a: ArenaState, now: number, real: number): void {
    const U = this.st.unit; for (const u of a.nests) {
      const s = u.hp > 0 ? a.info.get(u.uid)?.nest : undefined; if (!s) continue; let b = this.beds.get(u.uid);
      if (!b) { const c = this.hue(u.side, 0xb8e05a), R = s.r * U, p = nest(c, (s.giant ? 1.02 : 1.08) * R / CREEP), mat = creepMat(u.side === 'player' ? 0xc6f04a : 0xff8a4a, u.uid % 23), floor = this.decal(u.pos, s.r, 0.2, [[this.G.pond, mat]]); let n = 0; p.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.castShadow && (this.lite || n++)) o.castShadow = false; }); // 그림자는 딱지 꽃잎만 드리운다
        const y = this.y(u.pos.x, u.pos.y); p.root.position.set(u.pos.x * U, y, u.pos.y * U); p.root.rotation.y = u.uid; this.root.add(p.root); this.beds.set(u.uid, b = { p, floor, mat, at: s.at, laid: s.laid, dead: 0, x: u.pos.x * U, y, z: u.pos.y * U, R, seen: true, giant: s.giant, side: u.side, blink: new Blink(), sore: -9, shine: 0 }); }
      b.dead = 0; b.laid = s.laid; b.seen = seen(a, 'player', u); b.p.root.visible = b.floor.root.visible = b.seen; if (!b.seen) continue; const t = now - b.at, soon = C01(1 - (s.next - now) / 0.7) * (s.next < s.until ? 1 : 0), birth = Math.max(0, 1 - (now - b.laid) / 0.45), g = C01(t / (b.giant ? 0.75 : 0.6)); if (u.hitFlash > b.shine + 0.04 && real - b.sore > 0.4) b.sore = real; b.shine = u.hitFlash; const q = (real - b.sore) / 0.36, sore = q >= 0 && q < 1 ? Math.sin(PI * Math.sqrt(q)) * (b.giant ? 0.6 : 1) : 0; b.p.update(real, g, 0, Math.max(birth, soon * 0.6 * (0.6 + 0.4 * Math.sin(real * 30))), false, { sore, side: u.uid % 2 ? 1 : -1, flash: 0.55 * b.blink.step(u.hitFlash / 0.12 * BLINK.plain, real) }); if (q >= 0 && q < 1) for (let i = 0; i < (this.lite ? 2 : 4); i++) { const w = i * 2.4 + u.uid + b.sore, v = q, r = b.R * (0.16 + 0.34 * v); this.G.drop.put(b.x + Math.cos(w) * r, b.y + 2.5 + (b.giant ? 9 : 6) * v * (1 - v) * (0.7 + 0.6 * rnd(i)) * 2, b.z + Math.sin(w) * r, 0.5 * (1 - v * v), 0.7 * (1 - v * v), 0.5 * (1 - v * v), 0, 0, 0, this.hue(u.side, LIME)); } b.p.root.visible = true;
      b.mat.uniforms.uT.value = real; b.mat.uniforms.uG.value = 0.12 + 1.05 * (1 - (1 - C01(t / 1.1)) ** 2.2); b.mat.uniforms.uA.value = S(0, 0.2, t); b.mat.uniforms.uP.value = birth; b.floor.on(0, 1, 1); if (birth > 0) this.splash(b.x + Math.cos(u.facing) * 3, b.y + 1, b.z + Math.sin(u.facing) * 3, now - b.laid, 1, u.uid, this.hue(u.side, LIME));
      for (let i = 0; i < (b.giant ? 10 : 4); i++) { const v = fr(real * 0.3 + i / (b.giant ? 10 : 4)), w = i * 2.4, r = b.R * 0.62 * rnd(i + 3); this.G.glow.put(b.x + Math.cos(w) * r, b.y + 0.6 + (b.giant ? 12 : 7) * v, b.z + Math.sin(w) * r + Math.sin(real + i), 0.7 * Math.sin(PI * v), 0.7 * Math.sin(PI * v), 1, LEAN, 0, 0, this.hue(u.side, LIME)); }
    }
    for (const [id, b] of this.beds) {
      if (a.nests.some((u) => u.uid === id && u.hp > 0)) continue; if (!b.dead) b.dead = now; const e = now - b.dead; if (e > 1.5 || e < 0 || !b.seen) { b.p.dispose(); b.floor.dispose(); this.beds.delete(id); continue; }
      b.p.update(real, 1, C01(e / 1.1), 0, false); b.mat.uniforms.uT.value = real; b.mat.uniforms.uA.value = 1 - S(0.3, 1.5, e); b.mat.uniforms.uG.value = 1.17 - 0.45 * S(0, 1.5, e); b.floor.on(0, 1, 1); if (e < 0.9) { this.quake(b.x, b.y, b.z, b.giant ? 14 : 7, e, b.giant ? 18 : 9, 0x8a6a70); for (let i = 0; i < 4; i++) this.splash(b.x + (rnd(i) - 0.5) * b.R * 0.6, b.y + 1, b.z + (rnd(i + 4) - 0.5) * b.R * 0.5, e - i * 0.07, b.giant ? 2 : 1.3, i, this.hue(b.side, LIME)); }
    }
  }

  /** 몸에 걸린 것: 보호막 판, 도발, 분석 표시, 산성의 거품 */
  private body(a: ArenaState, u: UnitState, now: number, real: number): void {
    const i = a.info.get(u.uid); if (!i || !(i.cocoon?.rally || i.taunt || i.scan || i.acidUntil) || !seen(a, 'player', u) || guarded(a, u)) return; const G = this.G, U = this.st.unit, x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), r = Math.max(3.4, u.radius * U * 2.1);
    const c = i.kind === 'hero' && i.cocoon?.rally ? cocoonOf(a, u) : null; if (c?.rally) { const k = S(0, 0.25, now - c.at) * (1 - S(0, 0.3, now - c.until + 0.3)), hit = C01(u.hitFlash / 0.12), n = Math.max(1, Math.ceil(c.hp / c.max * 5)), h = this.hue(u.side, AMBER); for (let j = 0; j < 5; j++) { const w = j * TAU / 5 + real * 0.7, drop = 9 * (1 - S(j * 0.04, 0.2 + j * 0.04, now - c.at)); if (j >= n) { continue; } G.plate.put(x, y + 1.2 + drop, z, r * 1.22 * k, 7 * k, r * 1.22 * k, 0, w, 0); G.trim.put(x, y + 1.2 + drop, z, r * 1.22 * k, 7 * k, r * 1.22 * k, 0, w, 0, hit > 0.2 ? 0xffffff : h); } }
    const m = tauntOf(a, u); if (m) { const bx = m.pos.x * U, bz = m.pos.y * U, l = Math.hypot(bx - x, bz - z) || 1; for (let j = 0; j < 6; j++) { const v = fr(real * 2.4 + j / 6), q = Math.min(1, v + 2 / l); this.seg(mix(x, bx, v), y + 6 + 2 * Math.sin(PI * v), mix(z, bz, v), mix(x, bx, q), y + 6 + 2 * Math.sin(PI * q), mix(z, bz, q), 1.5 * Math.sin(PI * v), 0xff6a2a); } for (let j = 0; j < 3; j++) { const w = j * TAU / 3 + real * 5; this.seg(x + Math.cos(w) * r, y + 0.8, z + Math.sin(w) * r, x + Math.cos(w + 1) * r, y + 0.8, z + Math.sin(w + 1) * r, 1.1, 0xff7a30); } }
    if (scanned(a, u)) { const s = i.scan!, col = s.side === 'player' ? CYAN : FOE, k = S(0, 0.25, now - s.at) * C01((s.until - now) / 0.3); let mk = this.marks.get(u.uid); if (!mk) this.marks.set(u.uid, mk = { d: this.decal(u.pos, u.radius * 2.6 + 14, 0.3, [[G.aim, light(col, 0, 2.8)], [G.pond, light(col, 0, 1.2)]]), live: true }); mk.live = true; mk.d.move(u.pos); mk.d.on(0, k, 1 + 0.6 * (1 - S(0, 0.3, now - s.at)), real * 0.9); mk.d.on(1, 0.5 * k, 0.9);
      const v = fr(real * 0.8), h = y + 0.8 + 9.5 * (v < 0.5 ? v * 2 : 2 - v * 2); for (let j = 0; j < 8; j++) { const w = j * TAU / 8 + real; this.seg(x + Math.cos(w) * r, h, z + Math.sin(w) * r, x + Math.cos(w + TAU / 8) * r, h, z + Math.sin(w + TAU / 8) * r, 0.7 * k, j % 2 ? col : 0xe8fcff); } for (let j = 0; j < 2; j++) { const w = real * 1.5 + j * PI, X = x + Math.cos(w) * (r + 3.4), Z = z + Math.sin(w) * (r + 3.4), Y = y + 9 + 0.6 * Math.sin(real * 4 + j); this.fly(X, Y, Z, w + PI, 2.1 * k, 0.2, col); this.seg(X, Y, Z, x, h, z, 0.5 * k, col); } }
    if (now < (i.acidUntil ?? 0)) { const cc = 0xdcf23c, k = C01((i.acidUntil! - now) / 0.5); for (let j = 0; j < 5; j++) { const v = fr(real * 0.9 + j / 5), w = j * 2.4 + u.uid; G.drop.put(x + Math.cos(w) * r * 0.62, y + 7.5 * (1 - v), z + Math.sin(w) * r * 0.62 + 0.4, 0.34 * k, 0.5 * k, 0.34 * k, 0, 0, 0, cc); const s = (0.7 + 1.5 * v) * Math.sin(PI * v) * k; G.smoke.put(x + Math.cos(w + 1) * r * 0.5, y + 4 + 6 * v, z + Math.sin(w + 1) * 1.5, s, s, 1, LEAN, 0, j, 0xc4d26a); } }
  }

  dispose(): void {
    for (const s of this.shows.values()) s.dispose(); for (const b of this.beds.values()) { b.p.dispose(); b.floor.dispose(); } for (const m of this.marks.values()) m.d.dispose(); for (const o of this.own) o.dispose();
    this.own = []; this.crowds = []; this.shows.clear(); this.beds.clear(); this.marks.clear(); this.kit = null; this.root.removeFromParent(); this.root.clear();
  }
}
const P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), P3 = new THREE.Vector3(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), X1 = new THREE.Matrix4(), E1 = new THREE.Euler(), EYE = new THREE.Vector3(0, 0.8, 0.6), i2 = (s: number) => s > 0;
/** 두 빛깔을 섞는다 (새 물건을 만들지 않는다) */
function mixHex(a: number, b: number, k: number): number { const q = C01(k), f = (s: number) => Math.round(mix((a >> s) & 255, (b >> s) & 255, q)) << s; return f(16) | f(8) | f(0); }

/** 배우의 몸에 붙은 물건을 상태에 맞춘다: 격벽이 서 있는 동안 문짝을 감추고, 집결하는 동안 드론을 보내고, 폭풍 동안 불린다 */
export function dress(a: ArenaState, u: UnitState, root: THREE.Object3D): void {
  const h = heroOf(a, u); if (!h) return;
  if (h.def.key === 'marta') { const s = root.userData.shield as THREE.Object3D | undefined; if (s) s.visible = !wallOf(a, h); }
  else if (h.def.key === 'volkova') { const d = root.userData.drones as { away: number; many: number } | undefined; if (d) { d.away = dronesAway(a, h) ? 1 : 0; d.many = a.hatch.some((p) => p.kind === 'storm' && p.hero === h.id && active(a, p)) ? 1 : 0; } }
}

/** 새끼와 모체를 그리는 이 (굴벌레의 Worms 와 같은 꼴). 뼈의 묶는 방식은 그대로 둔다 */
interface Pup { p: ReturnType<typeof brood>; big: boolean; n: Nerve }
const PUP_K = M * 1.5, MATRON_K = M * 1.08;
export class Pups {
  private pen = new Map<number, Pup>(); private scene: THREE.Scene | null = null; constructor(private lite = false) {}
  enter(scene: THREE.Scene): void { this.scene = scene; }
  readonly hooks: Partial<MotionSet> = {
    owns: (id) => id === 'arh_brood' || id === 'arh_matron', tallOf: (id) => (id === 'arh_matron' ? 2.7 * MATRON_K : 0.42 * PUP_K),
    place: (u, at, now, t) => {
      let e = this.pen.get(u.uid); if (!e) { if (!this.scene) return; const big = u.defId === 'arh_matron', c = u.side === 'player' ? 0xc4ee58 : 0xff7a4a, p = big ? matron(c, MATRON_K) : brood(c, PUP_K); let n = 0; p.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.castShadow && (this.lite || !big || n++)) o.castShadow = false; }); this.scene.add(p.root); this.pen.set(u.uid, e = { p, big, n: new Nerve(u, at, t) }); }
      e.n.feel(u, at, t, { top: e.big ? 7 : 5, quick: e.big ? 7 : 12, late: true, tough: e.big ? 0.7 : 1 }); void now; const s = t - e.n.hitAt, bite = e.big ? (s < 0.45 ? s : 0.45 + (s - 0.45) * 0.6) : s < 0.2 ? s * 2 : s < 0.28 ? 0.4 + (s - 0.2) : 0.48 + (s - 0.28) * 1.3; this.stand(e, t, bite < 1 ? bite : 0, S(0, e.big ? 0.9 : 0.45, t - e.n.born), 0);
    },
    fallen: (uid, sec, floor, _n, t) => { const e = this.pen.get(uid); if (!e) return; e.n.rest(t); e.n.y = floor - (e.big ? 9 : 3) * S(1.2, 2, sec); this.stand(e, t, 0, 1, S(0, e.big ? 0.8 : 0.5, sec)); },
  };
  private stand(e: Pup, t: number, bite: number, rise: number, fall: number): void { const r = e.p.root, n = e.n; r.visible = true; r.position.set(n.x, n.y, n.z); r.rotation.y = n.yaw + PI / 2; e.p.update(t + n.beat, n.path / (e.big ? MATRON_STRIDE * MATRON_K : BROOD_STRIDE * PUP_K), n.go, bite, rise, fall, n); }
  sweep(t: number): void { for (const [id, e] of this.pen) if (e.n.seen !== t) { e.p.root.visible = false; if (t - e.n.seen > 1) { e.p.dispose(); this.pen.delete(id); } } }
  dispose(): void { for (const e of this.pen.values()) e.p.dispose(); this.pen.clear(); }
}

/** 이름표에 띄울 상태 글 (없으면 빈 글) */
export function hatchWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u); if (!h) return ''; const now = a.b.time;
  return taunted(a, u) ? '도발' : a.hatch.length && upheld(a, u) ? '버팀' : scanned(a, u) ? '분석됨' : now < (a.info.get(u.uid)?.acidUntil ?? 0) ? '부식' : now < h.hatch.humUntil ? '군체 의식' : a.nests.length && creeping(a, u) ? '점막' : behind(a, h, u) ? '내 뒤로' : '';
}
