/**
 * 에코·에반·그리트의 그림: 날아드는 넋과 우는 안개, 땅에서 일어나 줄지어 걷는 망령, 몸에 돋는 결정과 그 파편, 굴러가는 포자 폭풍, 떨어져 튀는 고철과 덧댄 판, 고철 거인의 발밑.
 * 규칙은 relic.ts. 먼지·불똥·결정·고철은 종류마다 한 벌(Crowd)로 모아 그리고, 넋은 몇 장을 돌려 쓰며, 땅에 놓인 것은 처음 볼 때 한 번만 짓는다(Show).
 * 첫 전장은 주황빛이라 포자와 고철은 검은 연기와 테를 두르고 속만 밝히고, 둘째 전장은 짙은 풀빛이라 넋은 어두운 안개 위에 밝은 청록으로 띄운다.
 */
import * as THREE from 'three';
import type { Side, UnitState } from '../engine/types';
import type { MotionSet } from '../render3d/bodyMotion';
import { dimShadow, lighter } from './coarse';
import { Crowd, LEAN, dye, soot, stain, streak } from './elementsfx';
import { hoop, light, pond, type FinaleStage } from './finale';
import { FLAME_TIME } from './flamefx';
import { inView } from './groundfx';
import { ghost, soul } from './hero/echo';
import { crystal } from './hero/evan';
import { scrapGiant, scrapHeap } from './hero/grit';
import { Nerve } from './hero/nerve';
import { cocoonOf } from './links';
import { layDecal, rubble, type Decal } from './outpostfx';
import { BLIGHT, CALL, CHAIN, JUNK, MARCHING, NADE, RAISE, SCRAP, SOUL, SPINNING, SPORES, TITAN, WAIL, blightOf, marchFront, type Relic } from './relic';
import { bodyOf, guarded, heroOf, kindOf, seen, type ArenaState } from './rules';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
/** 1 m 를 판의 길이로 (키 1.83 m 영웅에 맞춘다) */
const M = 5.75;
const TEAL = 0x7ff0d8, PALE = 0xd8fff4, ABYSS = 0x06201f, AMBER = 0xff9a2e, SPORE = 0xffb84a, CHAR = 0x1a100b, UMBER = 0x4a2a14, RUST = 0xffa850, FOE = 0xff7a5e, DUST = 0xb9aea0, SOOT = 0x17110e;

/* ───────────── 모양과 재질 ───────────── */

/** 결정 조각: 밑이 검고 끝이 달아오른 육각 가시 (키 1, 밑 y=0) */
function thorn(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.16, 0.1, 0.36, 5, 2).translate(0, 0.18, 0).toNonIndexed(), t = new THREE.ConeGeometry(0.16, 0.64, 5, 2).translate(0, 0.68, 0).toNonIndexed(), P = [...(g.attributes.position.array as Float32Array), ...(t.attributes.position.array as Float32Array)]; g.dispose(); t.dispose();
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.computeVertexNormals(); return dye(q, (_x, y) => { const k = S(0.05, 0.95, y); return [mix(0.1, 1.5, k), mix(0.035, 0.62, k * k), mix(0.02, 0.16, k * k), 1]; });
}
/** 결정의 검은 테: 조금 부풀려 뒷면만 그린다 */
const husk = () => { const g = thorn().scale(1.28, 1.05, 1.28).translate(0, -0.02, 0); return dye(g, () => [1, 1, 1, 1]); };
/** 고철 더미의 모양을 모형에서 뽑는다 (너비 약 0.55 m) */
function heapShape(): THREE.BufferGeometry { const p = scrapHeap(0xff9a3c, 1); let g: THREE.BufferGeometry | null = null; p.root.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh && !g && q.castShadow) g = q.geometry.clone(); }); const q = lighter(steel(g!), 0.0014); if (q !== g) g!.dispose(); p.dispose(); return q; }
/** 녹빛을 덜고 쇳빛을 올린다 (붉은 땅에서 묻히지 않게) */
function steel(g: THREE.BufferGeometry): THREE.BufferGeometry { const c = g.attributes.color as THREE.BufferAttribute | undefined; if (c) for (let i = 0; i < c.count; i++) { const R = c.getX(i), G = c.getY(i), B = c.getZ(i), l = R * 0.35 + G * 0.45 + B * 0.2, hot = R > 0.55 && R > B * 3 ? 1 : 0; c.setXYZ(i, mix(l * 1.55, R * 1.15, 0.25 + 0.5 * hot), mix(l * 1.62, G * 1.1, 0.25 + 0.5 * hot), mix(l * 1.75, B, 0.25 + 0.5 * hot)); } return g; }
/** 고철의 검은 테: 가운데에서 조금 부풀려 뒷면만 그린다 */
function heapHusk(): THREE.BufferGeometry { const g = heapShape(); g.computeBoundingBox(); const m = g.boundingBox!.getCenter(new THREE.Vector3()); g.translate(-m.x, -m.y, -m.z).scale(1.2, 1.24, 1.2).translate(m.x, m.y, m.z); return dye(lighter(g, 0.003, true), () => [1, 1, 1, 1]); }
/** 가장자리가 스미는 어둠 (반지름 1) */
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 8).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.35, 1, Math.hypot(x, z))]);
const sheet = () => new THREE.PlaneGeometry(2, 2);
const veil = (c: number) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }); m.userData.low = true; return m; };
const NOISE = /* glsl */`
float hs(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
float tb(vec2 p){ return ns(p)*.55+ns(p*2.1+7.)*.29+ns(p*4.3+19.)*.16; }`;
/** 뭉게구름 한 장: 잡음이 가장자리를 뜯고, 위쪽이 밝고 아래가 어둡다. 아래쪽은 깊이를 앞으로 당겨 땅에 반듯하게 잘리지 않게 한다. 판의 z 배율이 짙기다 (Crowd 의 sz) */
export function billow(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = FLAME_TIME;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 bUv; varying float bK,bS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nbUv=uv*2.-1.; bK=1.; bS=0.;\n#ifdef USE_INSTANCING\nbK=length(instanceMatrix[2].xyz); bS=fract(float(gl_InstanceID)*.618034)*37.;\n#endif').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\n{ float dn=max(0.,-(instanceMatrix*vec4(position,0.)).y); vec4 nr=projectionMatrix*(mvPosition+vec4(0.,0.,dn*2.2,0.)); gl_Position.z=nr.z/nr.w*gl_Position.w; }\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 bUv; varying float bK,bS; uniform float uTime;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
{ float r=length(bUv); vec2 p=bUv*1.7+bS+vec2(uTime*.16,-uTime*.22); float n=tb(p),u=tb(p+vec2(.05,.22)); float d=(1.-r)*1.5+(n-.52)*1.9*smoothstep(0.,.55,r); float a=smoothstep(.05,.6,d)*smoothstep(1.,.82,r);
 float lit=clamp(.62+(n-u)*2.6+bUv.y*.28,.18,1.7); diffuseColor.rgb*=lit; diffuseColor.a*=a*clamp(bK,0.,1.); if(diffuseColor.a<.01) discard; }`);
  };
  m.customProgramCacheKey = () => 'relic-billow'; return m;
}
/** 땅에 번지는 넋의 물결(kind 0)과 포자의 잔뿌리(kind 1). uA 짙기 · uG 퍼진 정도 · uP 두근거림 */
function haunt(kind: 0 | 1, c: number, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uG: { value: 0 }, uP: { value: 0 }, uS: { value: seed }, uC: { value: new THREE.Color(c) } },
    vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float uT,uA,uG,uP,uS; uniform vec3 uC; ${NOISE}
void main(){ float r=length(q),a=atan(q.y,q.x); float ed=(.9+.1*(tb(q*4.+uS)-.5)*2.)*uG; if(r>ed) discard; float k=r/max(ed,.01),rim=smoothstep(1.,.86,k);
${kind === 0 ? ` vec2 w=vec2(cos(a+r*3.-uT*.7),sin(a+r*3.-uT*.7))*r; float f=tb(w*4.+uS+vec2(0.,uT*.4)),g=tb(w*9.-uS-uT*.3); float wisp=smoothstep(.085,.0,abs(f-.5))*(.5+g)+smoothstep(.05,.0,abs(g-.5))*.4; float wave=pow(.5+.5*sin((r+.10*(f-.5))*24.-uT*9.),8.)*smoothstep(.08,.3,r);
 vec3 c=mix(vec3(.005,.035,.035),vec3(.02,.13,.12),f)+uC*(wisp*.95+wave*(.45+uP*.9))+vec3(.75,1.,.92)*pow(wisp,3.)*.35; float al=.72+.28*min(1.,wisp+wave);` : ` float wa=a+.7*(tb(q*3.+uS)-.5); float v=smoothstep(.13/(.4+r*2.5),.0,abs(sin(wa*4.5+uS)))*smoothstep(.04,.2,r)+smoothstep(.12/(.5+r*2.),.0,abs(sin(wa*11.+sin(r*8.+uS))))*smoothstep(.25,.5,k)*.8; v=min(v,1.); float f=tb(q*6.+uS),run=pow(.5+.5*sin(r*12.-uT*3.),5.); float dot_=smoothstep(.72,.84,ns(q*17.+uS));
 vec3 c=mix(vec3(.022,.012,.008),vec3(.13,.06,.03),f); c=mix(c,uC*(.45+run+uP),v*.85); c+=uC*dot_*(.5+.5*sin(uT*4.+f*30.))*1.3; float al=.86;`}
 c+=uC*smoothstep(.05,.0,abs(k-.95))*.5; gl_FragColor=vec4(c,al*uA*rim);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}
/** 갈라진 땅 (반지름 1). 틈으로 불빛이 새고 식는다. uH 불빛 · uA 짙기 · uG 뻗은 정도 */
export function rift(c: number, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: 0 }, uG: { value: 0 }, uH: { value: 0 }, uS: { value: seed }, uC: { value: new THREE.Color(c) } },
    vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float uA,uG,uH,uS; uniform vec3 uC; ${NOISE}
void main(){ float r=length(q); if(r>1.) discard; float a=atan(q.y,q.x)+.55*(tb(q*4.+uS)-.5),n=7.; float s=(a/6.28318+.5)*n+uS,id=floor(s),x=abs(fract(s)-.5)/n*6.28318*r; float len=(.55+.45*hs(vec2(id,uS)))*uG; float w=.030*(1.-r/max(len,.01))+.004; float cr=smoothstep(w,w*.35,x)*step(r,len); float b=abs(sin(a*9.+uS+3.*tb(q*5.)))*r; cr=max(cr,smoothstep(.022,.0,b)*step(r,len*.6)*step(.16,r)*.9);
 float pit=smoothstep(.36,.05,r+.16*(tb(q*7.+uS)-.5)); vec3 c=mix(vec3(.03,.018,.012),uC*1.6,cr*uH); float al=max(cr,pit*.75)*uA; if(al<.01) discard; gl_FragColor=vec4(c+uC*pit*uH*.55,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}

interface Show { draw(now: number, real: number, dt: number): void; dispose(): void; live: boolean }

export class RelicFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<RelicFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private souls: Array<ReturnType<typeof soul>> = []; private used = 0; private a!: ArenaState; private last = 0;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'relic'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }), glow = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root);
    const G = {
      pond: k(pond(1)), murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.05)), scar: k(stain(5, 0.25, 0.25)),
      cloud: many(sheet(), billow(), 420, 8), low: many(sheet(), billow(), 260, 6), dust: many(soot(), flat(), 240, 7), glow: many(soot(), glow(), 420, 11), spark: many(streak(), glow(), 700, 12), ink: many(streak(), flat(), 420, 10),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.9 }), 160, 0), thorn: many(thorn(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.05, emissive: 0x7a2600, emissiveIntensity: 0.55 }), 420, 1), husk: many(husk(), new THREE.MeshBasicMaterial({ color: 0x120804, side: THREE.BackSide, fog: false }), 420, 0),
      heap: many(heapShape(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.3, emissive: 0x1c1612 }), 220, 1), shell: many(heapHusk(), new THREE.MeshBasicMaterial({ color: 0x0d0806, side: THREE.BackSide, fog: false }), 220, 0),
    };
    for (const c of [G.rock, G.heap]) c.mesh.castShadow = !this.lite; dimShadow(G.heap.mesh, 0.012); return G;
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
  /** 화면을 바라보는 뭉게구름. k 는 짙기 */
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0, to = this.G.cloud): void { if (k > 0.02) to.put(x, y, z, s, s * 0.86, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 떠도는 넋 하나. 몇 장을 돌려 쓴다 */
  private wisp(x: number, y: number, z: number, show: number, seed: number, drawn: number, k: number, c: number): void {
    if (show < 0.01) return; let s = this.souls[this.used]; if (!s) { if (this.used > 27) return; this.souls.push(s = soul(TEAL, 1)); this.root.add(s.root); } this.used++;
    if (s.root.userData.c !== c) { s.root.userData.c = c; s.root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined; if (m?.uniforms?.uC) (m.uniforms.uC.value as THREE.Color).set(c); }); }
    s.root.position.set(x, y - 0.55 * M * k, z); s.root.scale.setScalar(M * k); s.update(this.last, show, seed, drawn);
  }
  /** 결정 하나: 달아오른 가시와 검은 테. w 로 기울고 lean 만큼 눕는다 */
  private spike(x: number, y: number, z: number, w: number, lean: number, l: number, fat: number, hot = 1): void { const G = this.G; G.thorn.put(x, y, z, l * fat, l, l * fat, 0, -w, -lean, hot > 1.2 ? 0xffffff : 0xe0d0c0); G.husk.put(x, y, z, l * fat, l, l * fat, 0, -w, -lean); }
  /** 고철 한 줌과 그 검은 테 */
  private junkAt(x: number, y: number, z: number, sx: number, sy: number, sz: number, rx: number, ry: number, rz: number, c = 0xffffff): void { this.G.heap.put(x, y, z, sx, sy, sz, rx, ry, rz, c); this.G.shell.put(x, y, z, sx, sy, sz, rx, ry, rz); }
  /** 쇠와 쇠가 부딪친 자리: 섬광과 튀는 불똥, 쇳조각, 검은 연기 */
  private clang(x: number, y: number, z: number, t: number, k: number, seed: number, bits = 6): void {
    if (t < 0 || t > 0.8) return; const G = this.G; if (t < 0.16) { const f = 1 - t / 0.16; this.orb(x, y, z + 0.5, 6 * k * (0.5 + 0.5 * f), mixHex(0, 0xffffff, f)); G.glow.put(x, y, z, 12 * k, 8 * k, 1, LEAN, 0, 0, mixHex(0, 0xff9a3c, f)); for (let i = 0; i < 3; i++) G.spark.put(x, y, z + 0.4, 15 * k * f, 1.1 * k, 1, LEAN, 0, i * PI / 3 + seed, 0xffffff); }
    if (t < 0.55) for (let i = 0; i < 16; i++) { const w = i * 2.4 + seed, sp = (8 + 17 * rnd(i + seed)) * k, up = (10 + 18 * rnd(i + 5)) * k, v = 1 - t / 0.55, X = x + Math.cos(w) * sp * t, Y = y + up * t - 36 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.045; if (Y < y - 4) continue; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (up - 72 * t) * q, Z + Math.sin(w) * sp * q, 0.6 * k * (0.4 + v), i % 3 ? 0xffa040 : 0xfff0c8); }
    for (let i = 0; i < bits; i++) { const w = i * 1.9 + seed * 3, sp = (5 + 9 * rnd(i + 3)) * k, h = y + (12 + 9 * rnd(i)) * t - 32 * t * t, s = 0.42 * k * (0.7 + rnd(i + 1)) * (1 - S(0.55, 0.8, t)); if (h > y - 4) this.junkAt(x + Math.cos(w) * sp * t, h, z + Math.sin(w) * sp * t, s * 3.4, s * 3.4, s * 3.4, t * 12 + i, i, t * 9); }
    for (let i = 0; i < 4; i++) { const w = i * 1.6 + seed, d = 1.2 * k + 5 * k * S(0, 0.7, t); this.puff(x + Math.cos(w) * d, y + 2.4 * t, z + Math.sin(w) * d, k * (2.2 + 3.4 * S(0, 0.6, t)), 0.8 * (1 - S(0.25, 0.8, t)), i % 2 ? 0x3a2c24 : 0x6b5a4e, i); }
  }
  /** 무거운 것이 땅에 박힌다: 둘레로 구르는 먼지와 튀는 돌 */
  private quake(x: number, y: number, z: number, R: number, t: number, n: number, c = DUST): void {
    if (t < 0 || t > 1) return; const G = this.G, v = t, e = 1 - (1 - v) ** 3; for (let i = 0; i < n * 2; i++) { const w = i * TAU / (n * 2) + rnd(i), d = R * (0.2 + 0.95 * e * (0.8 + 0.3 * rnd(i + 2))), s = R * (0.15 + 0.16 * e) * (0.7 + 0.6 * rnd(i)); this.puff(x + Math.cos(w) * d, y + s * 0.55 + 1.6 * v, z + Math.sin(w) * d, s, 0.6 * (1 - v * v), i % 3 ? c : 0x5d5048, i); }
    for (let i = 0; i < n; i++) { const w = i * 2.4, sp = R * (0.6 + 0.8 * rnd(i)), h = 17 * t * (1 + rnd(i + 3)) - 28 * t * t, s = (0.5 + 0.8 * rnd(i + 1)) * (1 - v); G.rock.put(x + Math.cos(w) * (R * 0.25 + sp * t), y + Math.max(0.2, h), z + Math.sin(w) * (R * 0.25 + sp * t), s, s, s, t * 8 + i, i, 0, i % 2 ? 0x5a4f49 : 0x9c8f84); }
  }
  /** 넋이 스친 자리: 청록 불씨가 뒤로 흩날린다 */
  private chillAt(x: number, y: number, z: number, t: number, dir: number, seed: number, c: number): void {
    if (t < 0 || t > 0.5) return; const v = t / 0.5; if (t < 0.12) this.orb(x, y, z + 0.4, 3.4 * (1 - t / 0.12), c); for (let i = 0; i < 7; i++) { const w = dir + (rnd(i + seed) - 0.5) * 2, d = 9 * (1 - (1 - v) ** 2) * (0.5 + rnd(i + 3)), X = x + Math.cos(w) * d, Z = z + Math.sin(w) * d, Y = y + 3 * v * rnd(i + 7); this.seg(X, Y, Z, X + Math.cos(w) * 2.6 * (1 - v), Y + 0.8, Z + Math.sin(w) * 2.6 * (1 - v), 1 * (1 - v), i % 2 ? c : PALE); } for (let i = 0; i < 2; i++) this.puff(x + Math.cos(dir) * 5 * v, y + 1.5 * v, z + Math.sin(dir) * 5 * v, 2.6 + 3 * v, 0.6 * (1 - v), 0x1c5a52, i + seed);
  }

  update(a: ArenaState, real: number): void {
    this.a = a; const now = a.b.time, dt = Math.min(0.1, Math.max(0, real - this.last)); this.last = real; FLAME_TIME.value = real % 600; if (!this.kit && !a.heroes.some((h) => h.def.key === 'echo' || h.def.key === 'evan' || h.def.key === 'grit')) return;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin(); this.used = 0;
    for (const p of a.relics) { if (!inView(a, p) && !this.near(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real, dt); }
    this.gather(a, now, real); this.scraps(a, now, real); for (const u of a.b.units) if (u.hp > 0) this.body(a, u, now, real);
    for (const c of this.crowds) c.end(); for (let i = this.used; i < this.souls.length; i++) this.souls[i].root.visible = false; for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  private near(p: Relic): boolean { const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }

  private make(p: Relic): Show {
    switch (p.kind) { case 'wail': return this.wail(p); case 'call': return this.call(p); case 'raise': return this.raise(p); case 'march': return this.march(p); case 'nade': return this.nade(p); case 'cover': return this.cover(p); case 'chain': return this.chain(p); case 'burst': return this.burst(p); case 'hop': return this.hop(p); case 'storm': return this.storm(p); case 'junk': return this.junk(p); case 'spin': return this.spin(p); case 'plate': return this.plate(p); case 'titan': return this.titan(p); case 'stomp': return this.stomp(p); }
  }

  /* ───────────── 에코 ───────────── */

  /** 쓰러진 자리에서 그에게 날아드는 넋 */
  private gather(a: ArenaState, now: number, real: number): void {
    const U = this.st.unit; for (const h of a.heroes) {
      if (!h.relic.flying.length) continue; const u = bodyOf(a, h); if (!u || !seen(a, 'player', u)) continue; const c = this.hue(h.side, TEAL);
      h.relic.flying.forEach((s, i) => { const t = now - s.at; if (t < 0) return; const v = C01((t - 0.25) / (SOUL.fly - 0.25)), e = v * v * (3 - 2 * v), w = i * 2.4 + s.at, side = Math.sin(PI * e) * 10, at = (k: number, o: number) => [mix(s.from.x * U, u.pos.x * U, k) + Math.cos(w) * o, mix(this.y(s.from.x, s.from.y), this.y(u.pos.x, u.pos.y), k) + 4 + 5 * Math.sin(PI * k) + 2.5 * S(0, 0.25, t), mix(s.from.y * U, u.pos.y * U, k) + Math.sin(w) * o] as const, [x, y, z] = at(e, side);
        this.wisp(x, y, z, S(0, 0.22, t) * (1 - S(0.94, 1, v)), w, v, 1.25, c); this.orb(x, y, z, 1.8, h.side === 'player' ? 0x1c6a5c : 0x6a2418); let px = x, py = y, pz = z; for (let j = 1; j < 5; j++) { const k = Math.max(0, e - j * 0.05), [X, Y, Z] = at(k, Math.sin(PI * k) * 10); this.seg(X, Y, Z, px, py, pz, 0.9 * (1 - j / 5), c); px = X; py = Y; pz = Z; }
        if (t < 0.4) for (let j = 0; j < 3; j++) this.puff(s.from.x * U + (rnd(j + w) - 0.5) * 5, this.y(s.from.x, s.from.y) + 1.5 + 5 * t, s.from.y * U + (rnd(j + 4) - 0.5) * 3, 2.4 + 4 * t, 0.7 * (1 - t / 0.4), 0x1c5a52, j); void real; });
    }
  }
  /** 통곡: 소용돌이치는 검푸른 물결 위로 반쯤 솟은 망령들이 울고, 넋이 맴돈다 */
  private wail(p: Relic): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, TEAL), mat = haunt(0, c, p.id % 19), d = this.decal(p.pos, p.r * 1.08, 0.2, [[G.murk, veil(ABYSS)], [G.pond, mat], [G.hoop, light(c, 0, 2.4)], [G.rim, light(PALE, 0, 2.2)]]), N = this.lite ? 2 : 4, L = Array.from({ length: N }, () => ghost(c, M * 1.05)); for (const g of L) this.root.add(g.root); const x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.until), k = S(-0.3, 0.2, t) * (1 - S(0, 0.5, e)), beat = t < 0 ? 0 : Math.max(0, 1 - fr(t / WAIL.every) * 2.2) * (e < 0 ? 1 : 0); mat.uniforms.uT.value = real; mat.uniforms.uA.value = k; mat.uniforms.uG.value = 0.2 + 0.9 * S(-0.3, 0.35, t); mat.uniforms.uP.value = beat; d.on(0, 0.75 * k, 1.12); d.on(1, 1, 1); const q = t < 0 || e > 0 ? 1 : fr(t / WAIL.every); d.on(2, 0.65 * (1 - q) ** 1.4, 0.15 + 0.85 * (1 - (1 - q) ** 2)); d.on(3, 0.6 * k, 0.93 + 0.02 * beat);
      L.forEach((g, i) => { const w = i * TAU / N + real * 0.35, o = 0.52 * R, X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o; g.root.position.set(X, y - 3.2 + 0.7 * Math.sin(real * 3 + i), Z); g.root.rotation.y = PI / 2 - (w + PI * 0.75); g.update(real + i, 0.72 * S(-0.15 + i * 0.05, 0.45 + i * 0.05, t), i, 0, 0.2 + 0.12 * Math.sin(real * 5 + i * 2), S(-0.1, 0.5, e)); });
      if (k < 0.02) return; for (let i = 0; i < 14; i++) { const w = i * 2.4 - real * 0.5, o = R * (0.35 + 0.6 * rnd(i)), v = fr(real * 0.3 + rnd(i + 3)); this.puff(x + Math.cos(w) * o, y + 1 + 3 * v, z + Math.sin(w) * o, 3.4 + 3 * v, 0.55 * k * Math.sin(PI * v), i % 3 ? 0x123f3b : 0x2f8c7c, w, G.low); }
      for (let i = 0; i < 5; i++) { const w = i * TAU / 5 - real * 1.5, o = R * (0.28 + 0.1 * Math.sin(real * 2 + i * 2)), h = 6 + 4 * Math.sin(real * 1.7 + i * 1.9); this.wisp(x + Math.cos(w) * o, y + h, z + Math.sin(w) * o * 0.8, k, i, 0.4, 1.15, c); }
      for (let i = 0; i < 12; i++) { const v = fr(real * 0.8 + rnd(i)), w = i * 2.4, o = R * 0.85 * Math.sqrt(rnd(i + 9)), X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o, h = y + 12 * v; this.seg(X, h, Z, X, h + 3 * k, Z, 0.7 * Math.sin(PI * v) * k, i % 2 ? c : PALE); }
      for (const h of p.hits) this.chillAt(h.x * U, this.y(h.x, h.y) + 5, h.y * U, now - h.at, -PI / 2, h.x, c);
    }, dispose: () => { d.dispose(); for (const g of L) g.dispose(); } };
  }
  /** 넋 부르기: 나란히 나는 넋 셋이 안개 자락을 끌고 지나간다 */
  private call(p: Relic): Show {
    const U = this.st.unit, c = this.hue(p.side, TEAL), cx = Math.cos(p.dir), cy = Math.sin(p.dir);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, stop = p.gone ? p.gone - p.at : p.r / CALL.speed, fade = 1 - S(0, 0.25, t - stop), X = p.from.x, Y = p.from.y;
      if (t < 0) { const k = S(-0.42, 0, t); for (let i = 0; i < 3; i++) { const w = i * TAU / 3 + real * 9, u = bodyOf(this.a, this.a.heroes[p.hero]); if (!u || p.gone) break; const o = 7 * (1.2 - k); this.wisp(u.pos.x * U + Math.cos(w) * o, this.y(u.pos.x, u.pos.y) + 8, u.pos.y * U + Math.sin(w) * o * 0.7, k, i, 0.3, 1.2, c); } }
      else if (fade > 0) for (const l of [0, 1, -1]) { const f = Math.min(t, stop) * CALL.speed - (l ? 24 : 0), O = l * CALL.gap; if (f < 0) continue; const px = X + cx * f - cy * O, py = Y + cy * f + cx * O, x = px * U, z = py * U, bob = Math.sin(real * 13 + l * 2) * 0.8, y = this.y(px, py) + 5.6 + bob; this.wisp(x, y, z, fade, l + 2, 1, 2.1, c); this.orb(x, y, z, 3 * fade, p.side === 'player' ? 0x1c6a5c : 0x6a2418);
        for (let j = 0; j < 9; j++) { const b = f - j * 11; if (b < 0) break; const sw = Math.sin(real * 13 + l * 2 - j * 0.7) * (0.6 + j * 0.42), qx = (X + cx * b - cy * O) * U - cy * sw, qz = (Y + cy * b + cx * O) * U + cx * sw, h = this.y(X + cx * b, Y + cy * b) + 5.4; this.seg(qx - cx * 4, h - 0.2, qz - cy * 4, qx + cx * 3, h, qz + cy * 3, 3.4 * (1 - j / 9) * fade, 0x0c5a52, this.G.ink); this.seg(qx - cx * 4, h, qz - cy * 4, qx + cx * 3, h + 0.1, qz + cy * 3, 1.1 * (1 - j / 9) * fade, j < 1 ? c : p.side === 'player' ? 0x2f9c86 : 0x9c3a2a); if (j % 2) this.puff(qx, h - 1.4, qz, 2.2 + j * 0.25, 0.55 * (1 - j / 9) * fade, 0x1b5f56, j, this.G.low); } }
      for (const h of p.hits) this.chillAt(h.x * U, this.y(h.x, h.y) + 5.5, h.y * U, now - h.at, p.dir, h.x + h.at, c);
    }, dispose: () => { /* 따로 지은 것이 없다 */ } };
  }
  /** 망령 일으키기: 쓴 넋이 땅에 스미고, 그 자리에서 빛나는 안개가 솟는다 (망령의 몸은 Raised 가 그린다) */
  private raise(p: Relic): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, TEAL), pits: Array<{ d: Decal; m: THREE.ShaderMaterial; x: number; y: number; z: number }> = [];
    return { live: true, draw: (now, real) => {
      const t = now - p.at, u = bodyOf(this.a, this.a.heroes[p.hero]); if (t < 0 && u && !p.gone) { const k = S(-0.55, -0.1, t), X = u.pos.x * U, Z = u.pos.y * U, Y = this.y(u.pos.x, u.pos.y); for (let i = 0; i < 9; i++) { const w = i * TAU / 9 + real * 2, v = fr(real * 0.9 + i / 9), o = 10 * (1 - v) + 2; this.puff(X + Math.cos(w) * o, Y + 1 + v, Z + Math.sin(w) * o, 2.6, 0.6 * k * Math.sin(PI * v), i % 2 ? 0x14463f : 0x2f8c7c, w, G.low); } return; }
      if (!pits.length && p.spots.length) for (const s of p.spots) { const m = haunt(0, c, s.x % 17); pits.push({ d: this.decal(s, 46, 0.2, [[G.murk, veil(ABYSS)], [G.pond, m], [G.hoop, light(c, 0, 2.6)]]), m, x: s.x * U, y: this.y(s.x, s.y), z: s.y * U }); }
      const k = S(0, 0.12, t) * (1 - S(0.7, 1.4, t)); for (const q of pits) { q.m.uniforms.uT.value = real * 1.6; q.m.uniforms.uA.value = k; q.m.uniforms.uG.value = 0.25 + 0.85 * S(0, 0.4, t); q.m.uniforms.uP.value = 1 - S(0, 0.6, t); q.d.on(0, 0.7 * k, 1.1); q.d.on(1, 1, 1); const e = C01(t / 0.5); q.d.on(2, 0.7 * (1 - e), 0.2 + 0.9 * e);
        if (t < 0.18 && u) this.seg(u.pos.x * U, q.y + 8, u.pos.y * U, q.x, q.y + 1, q.z, 1.8 * (1 - t / 0.18), PALE); for (let i = 0; i < 9; i++) { const v = C01(t / 0.9 - rnd(i) * 0.25), w = i * 2.4 + real, o = 1.6 + 5 * v; if (v <= 0) continue; this.puff(q.x + Math.cos(w) * o, q.y + 1 + 7 * v * rnd(i + 2), q.z + Math.sin(w) * o * 0.8, 2.2 + 3 * v, 0.75 * k * (1 - v * 0.6), i % 3 ? 0x14463f : 0x3aa593, w); if (t < 0.7) { const h = q.y + 18 * v * rnd(i + 5); this.seg(q.x + Math.cos(w) * 2.4, h, q.z + Math.sin(w) * 2.4, q.x + Math.cos(w) * 2.4, h + 3.4, q.z + Math.sin(w) * 2.4, 0.9 * (1 - v), i % 2 ? c : PALE); } } }
    }, dispose: () => { for (const q of pits) q.d.dispose(); } };
  }
  /** 망자의 행렬: 등 뒤의 땅이 열리고 열두 망령이 일어나 칼을 들고 줄지어 걷는다. 발밑으로 안개가 구르고 넋이 깃발처럼 따른다 */
  private march(p: Relic): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, TEAL), N = MARCHING.rows * MARCHING.files, K = M * 1.12, cx = Math.cos(p.dir), cy = Math.sin(p.dir), half = 75, L = Array.from({ length: N }, () => ghost(c, K)); for (const g of L) { this.root.add(g.root); g.root.rotation.y = PI / 2 - p.dir; } const m = haunt(0, c, p.id % 13), mid = MARCHING.ahead - MARCHING.length / 2, d = this.decal({ x: p.from.x + cx * mid, y: p.from.y + cy * mid }, 130, 0.2, [[G.murk, veil(ABYSS)], [G.pond, m], [G.hoop, light(c, 0, 2.6)]]);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, end = p.gone ? p.gone - p.at : MARCHING.sec, e = t - end, f = (p.gone ? Math.min(MARCHING.ahead + (p.r - MARCHING.ahead) * C01(end / MARCHING.sec), marchFront(this.a, p)) : marchFront(this.a, p)) + Math.max(0, e) * 60, k = S(-0.8, -0.2, t) * (1 - S(0, 0.6, e)), go = S(-0.05, 0.25, t); d.move({ x: p.from.x + cx * (f - MARCHING.length / 2), y: p.from.y + cy * (f - MARCHING.length / 2) }); m.uniforms.uT.value = real; m.uniforms.uA.value = 0.9 * k; m.uniforms.uG.value = 0.3 + 0.75 * S(-0.8, 0, t); m.uniforms.uP.value = 0.5 + 0.5 * Math.sin(real * 8); d.on(0, 0.7 * k, 1.15); d.on(1, 1, 1); const q = C01(t / 0.5); d.on(2, t < 0 ? 0 : 0.8 * (1 - q), 0.3 + 1 * q);
      const put = (al: number, off: number): [number, number, number] => { const X = p.from.x + cx * al - cy * off, Y = p.from.y + cy * al + cx * off; return [X * U, this.y(X, Y), Y * U]; };
      L.forEach((g, i) => { const row = Math.floor(i / MARCHING.files), col = i % MARCHING.files - 1, late = -0.75 + row * 0.12 + rnd(i) * 0.12, al = f - 14 - row * (MARCHING.length - 28) / (MARCHING.rows - 1) - (col ? 9 : 0), [x, y, z] = put(al, col * 46 + (rnd(i + 3) - 0.5) * 9), s = fr(t * 0.9 + rnd(i + 5)); g.root.position.set(x, y, z); g.update(real + i, S(late, late + 0.6, t), (f - MARCHING.ahead) * U / (2.3 * K) * TAU + i, go, t > 0.1 && e < 0 && row < 2 ? s : 0.12, S(-0.05, 0.6, e - row * 0.05)); });
      if (k < 0.02) return; for (let i = 0; i < 30; i++) { const v = fr(real * 0.7 + rnd(i)), [x, y, z] = put(f - 10 - (MARCHING.length + 40) * rnd(i + 2) - 40 * v * go, (rnd(i + 7) - 0.5) * 2.2 * half); this.puff(x, y + 1.4 + 3 * v, z, 4 + 4.5 * v, 0.62 * k * Math.sin(PI * v), i % 4 ? 0x103b37 : 0x2f8c7c, i + real * 0.4, G.low); }
      for (let i = 0; i < 6; i++) { const [x, y, z] = put(f - 20 - i * 34, (i % 2 ? 1 : -1) * (52 + 14 * Math.sin(real * 3 + i))); this.wisp(x, y + 13 + 2 * Math.sin(real * 2.4 + i), z, k, i, 0.8, 1.7, c); }
      if (go > 0 && e < 0) for (let i = 0; i < 18; i++) { const v = fr(real * 1.5 + rnd(i + 4)), o = (rnd(i + 8) - 0.5) * 2 * half, [x, y, z] = put(f + 12 - 90 * v, o), [X, Y, Z] = put(f - 8 - 90 * v, o); this.seg(X, Y + 2 + 9 * rnd(i), Z, x, y + 2 + 9 * rnd(i), z, 0.8 * Math.sin(PI * v), i % 2 ? c : PALE); }
      for (let i = 0; i < 9; i++) { const [x, y, z] = put(f + 6, (i / 8 - 0.5) * 2 * half); if (go > 0 && e < 0) this.puff(x, y + 1.6, z, 4.6, 0.6 * k, i % 2 ? 0x3aa593 : 0x14463f, i + real * 2); }
      for (const h of p.hits) this.chillAt(h.x * U, this.y(h.x, h.y) + 5.5, h.y * U, now - h.at, p.dir, h.x + h.at, c);
    }, dispose: () => { d.dispose(); for (const g of L) g.dispose(); } };
  }

  /* ───────────── 에반 ───────────── */

  /** 포자 수류탄: 던진 씨앗이 터지고, 검은 포자가 땅을 기며 잔뿌리를 뻗는다 */
  private nade(p: Relic): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, SPORE), m = haunt(1, p.side === 'player' ? 0xff9a2a : 0xff5a3a, p.id % 17), d = this.decal(p.pos, p.r * 1.05, 0.2, [[G.murk, veil(SOOT)], [G.pond, m], [G.hoop, light(c, 0, 3)]]), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.until); if (t < 0) { const v = C01((t + NADE.fly) / NADE.fly); if (t > -NADE.fly && !p.gone) { const ax = p.from.x * U, az = p.from.y * U, ay = this.y(p.from.x, p.from.y) + 9, at = (k: number) => [mix(ax, x, k), mix(ay, y + 1, k) + 15 * Math.sin(PI * k), mix(az, z, k)] as const, [X, Y, Z] = at(v); G.rock.put(X, Y, Z, 1.25, 1.25, 1.25, real * 14, real * 9, 0, 0x2a1a12); for (let i = 0; i < 5; i++) this.spike(X, Y, Z, i * TAU / 5 + real * 9, 1.1, 1.7, 1); this.orb(X, Y, Z, 3.6, c); for (let i = 1; i < 6; i++) { const [q, w, r] = at(Math.max(0, v - i * 0.045)); this.puff(q, w, r, 1 + i * 0.35, 0.8 * (1 - i / 6), i % 2 ? CHAR : UMBER, i); } } d.on(0, 0.35 * v, 0.5); return; }
      const k = S(0, 0.15, t) * (1 - S(-0.3, 0.6, e)), beat = Math.max(0, 1 - fr(t / NADE.every) * 2.5); m.uniforms.uT.value = real; m.uniforms.uA.value = k; m.uniforms.uG.value = 0.3 + 0.8 * S(0, 0.45, t); m.uniforms.uP.value = beat; d.on(0, 0.8 * k, 1.1); d.on(1, 1, 1); const q = C01(t / 0.45); d.on(2, 0.9 * (1 - q) ** 1.3, 0.15 + 1 * (1 - (1 - q) ** 2.4));
      if (t < 0.8 && !p.gone) { if (t < 0.18) { const f = 1 - t / 0.18; this.orb(x, y + 4, z + 1, 9 * f, 0xc85a14); this.orb(x, y + 4, z + 1.3, 4 * f, 0xffe0b0); } for (let i = 0; i < 16; i++) { const w = i * 2.4, v = C01(t / 0.7), o = R * 0.8 * (1 - (1 - v) ** 2.6) * (0.5 + 0.6 * rnd(i)); this.puff(x + Math.cos(w) * o, y + 2 + 8 * v * rnd(i + 2), z + Math.sin(w) * o * 0.85, 3.5 + 5.5 * v, 0.95 * (1 - v * v), i % 4 ? (i % 2 ? CHAR : UMBER) : 0xb0621c, w); if (t < 0.6) { const h = (12 + 12 * rnd(i + 6)) * t - 30 * t * t; if (h > -1) this.spike(x + Math.cos(w) * 26 * t * (0.5 + rnd(i)), y + 3 + h, z + Math.sin(w) * 26 * t * (0.5 + rnd(i)), w, 1 + t * 9, 1.8 * (1 - t), 1.1); } } }
      for (let i = 0; i < 26; i++) { const v = fr(real * 0.22 + rnd(i)), w = i * 2.4 + real * 0.25, o = R * (0.2 + 0.75 * rnd(i + 3)); this.puff(x + Math.cos(w) * o, y + 1.2 + 4.5 * v, z + Math.sin(w) * o, 3.4 + 3.6 * v, 0.74 * k * Math.sin(PI * v), i % 5 ? (i % 2 ? 0x24160e : UMBER) : 0x9a5a1c, w, G.low); }
      this.motes(x, y, z, R * 0.92, 30, 9, k, real, c);
    }, dispose: () => d.dispose() };
  }
  /** 떠오르며 깜박이는 포자 알갱이 */
  private motes(x: number, y: number, z: number, R: number, n: number, H: number, k: number, real: number, c: number): void { for (let i = 0; i < n; i++) { const v = fr(real * (0.25 + 0.3 * rnd(i + 1)) + rnd(i)), w = i * 2.4 + real * 0.6, o = R * Math.sqrt(rnd(i + 5)), s = (0.35 + 0.45 * rnd(i + 2)) * Math.sin(PI * v) * k * (0.7 + 0.3 * Math.sin(real * 9 + i)), X = x + Math.cos(w) * o, Y = y + 0.8 + H * v, Z = z + Math.sin(w) * o; this.G.dust.put(X, Y, Z, s * 1.7, s * 1.7, 1, LEAN, 0, 0, 0x2a1408); this.orb(X, Y, Z + 0.1, s * 1.5, c); this.orb(X, Y, Z + 0.2, s * 0.6, 0xffffff); } }
  /** 엄호 사격: 검은 테를 두른 주황 탄줄기 여섯 발 */
  private cover(p: Relic): Show {
    const U = this.st.unit, c = this.hue(p.side, AMBER), from: Array<{ x: number; y: number }> = [];
    return { live: true, draw: (now) => { p.hits.forEach((h, i) => {
      const t = now - h.at; from[i] ??= { x: p.pos.x, y: p.pos.y }; if (t > 0.6 || t < 0) return; const o = from[i], w = Math.atan2(h.y - o.y, h.x - o.x), ax = (o.x + Math.cos(w) * 20) * U, az = (o.y + Math.sin(w) * 20) * U, ay = this.y(o.x, o.y) + 7.4, bx = h.x * U, bz = h.y * U, by = this.y(h.x, h.y) + 5.4, v = C01(t / 0.09), b = Math.max(0, v - 0.55);
      if (t < 0.17) { const k = t < 0.09 ? 1 : 1 - (t - 0.09) / 0.08, X = mix(ax, bx, b), Y = mix(ay, by, b), Z = mix(az, bz, b), P = mix(ax, bx, v), Q = mix(ay, by, v), R = mix(az, bz, v); this.seg(X, Y, Z, P, Q, R, 3.6 * k, CHAR, this.G.ink); this.seg(X, Y, Z, P, Q, R, 2.2 * k, c, this.G.ink); this.seg(X, Y, Z, P, Q, R, 1.3 * k, 0xfff0c0); }
      if (t < 0.09) { const f = 1 - t / 0.09; this.orb(ax, ay, az, 5 * f, AMBER); this.orb(ax, ay, az + 0.2, 2.4 * f, 0xffffff); for (const s of [-0.5, 0, 0.5]) this.seg(ax, ay, az, ax + Math.cos(w + s) * 6 * f, ay + 0.4, az + Math.sin(w + s) * 6 * f, 1.4 * f, 0xffd890); } this.puff(ax + Math.cos(w) * 5 * t, ay + 4 * t, az + Math.sin(w) * 5 * t, 1.4 + 5 * t, 0.6 * (1 - t / 0.6), 0x3a2c22, i);
      const e = t - 0.08; if (e > 0) { const f = e / 0.52; if (e < 0.1) this.orb(bx, by, bz + 0.4, 5 * (1 - e / 0.1), 0xffe0a0); for (let j = 0; j < 7; j++) { const q = w + PI + (rnd(j + i) - 0.5) * 2.6, s = 16 * (0.4 + rnd(j + 3)), X = bx + Math.cos(q) * s * e, Z = bz + Math.sin(q) * s * e, Y = by + 13 * e * rnd(j + 5) - 26 * e * e; if (j < 3) this.spike(X, Y, Z, q, 1 + e * 12, 1.3 * (1 - f), 1.1); else this.seg(X, Y, Z, X + Math.cos(q) * 1.6, Y + 0.4, Z + Math.sin(q) * 1.6, 0.6 * (1 - f), 0xffb050); } this.puff(bx, by, bz, 1.6 + 4 * f, 0.7 * (1 - f), UMBER, i); }
    }); }, dispose: () => { from.length = 0; } };
  }
  /** 결정화 연쇄: 움켜쥐는 손에서 불빛이 번져 나가 잠식된 몸마다 닿는다 */
  private chain(p: Relic): Show {
    const G = this.G, c = this.hue(p.side, AMBER), d = this.decal(p.pos, p.r, 0.22, [[G.hoop, light(c, 0, 2.2)], [G.murk, veil(SOOT)]]), U = this.st.unit;
    return { live: true, draw: (now, real) => { d.move(p.pos); const t = now - p.at, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y); if (p.gone) { d.on(0, 0); d.on(1, 0); return; } const q = C01((t + 0.06) / 0.4); d.on(0, t < -0.06 ? 0 : 0.6 * (1 - q) ** 1.4, 0.05 + 0.95 * (1 - (1 - q) ** 2)); d.on(1, 0.3 * S(-0.5, -0.05, t) * (1 - S(0, 0.4, t)), 0.3);
      if (t < 0) { const k = S(-CHAIN.late, 0, t); for (let i = 0; i < 16; i++) { const v = fr(real * 2 + i / 16), w = i * 2.4, o = 15 * (1 - v), X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o, Y = y + 8 - 5 * (1 - v) * rnd(i); this.seg(X, Y, Z, X - Math.cos(w) * 2.4, Y + 0.5, Z - Math.sin(w) * 2.4, 0.9 * k * v, i % 2 ? 0xffb050 : 0xfff0c0); } this.orb(x, y + 8.4, z + 1.5, 2.2 * k, AMBER); } else if (t < 0.15) this.orb(x, y + 8.4, z + 1.5, 4 * (1 - t / 0.15), 0xffb050); }, dispose: () => d.dispose() };
  }
  /** 결정이 깨진다: 솟은 결정이 터져 파편이 사방으로 날고 검은 가루가 남는다 */
  private burst(p: Relic): Show {
    const U = this.st.unit, big = p.n > 3, k = 0.55 + 0.055 * p.n, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), C = big ? crystal(this.hue(p.side, 0xff7a22), M * 0.95 * k) : null, N = 7 + p.n * 2; if (C) { C.root.position.set(x, y, z); C.root.rotation.y = p.id; this.root.add(C.root); }
    return { live: true, draw: (now, real) => {
      const t = now - p.at, v = C01(t / 0.8); C?.update(real, 1, 0.02 + 0.98 * v); if (t > 0.95) return; if (t < 0.18) { const f = 1 - t / 0.18; this.orb(x, y + 5, z + 1.4, 7.5 * k * f, 0xc85a14); this.orb(x, y + 5, z + 1.7, 3 * k * f, 0xffe0b0); for (let i = 0; i < 4; i++) this.G.spark.put(x, y + 5, z + 1.8, 20 * k * f, 0.8 * k, 1, LEAN, 0, i * PI / 4 + p.id, 0xffb050); }
      for (let i = 0; i < N; i++) { const w = i * 2.4 + p.id, sp = (13 + 24 * rnd(i)) * k, h = y + 5 + (10 + 20 * rnd(i + 4)) * k * t - 34 * t * t, l = (1.6 + 2.6 * rnd(i + 2)) * k * (1 - S(0.5, 0.95, t)); if (h > y - 0.5) this.spike(x + Math.cos(w) * sp * t, Math.max(y + 0.3, h), z + Math.sin(w) * sp * t, w, 0.9 + t * (6 + 8 * rnd(i + 6)), l, 1, 2); if (t < 0.35 && i % 2) this.seg(x + Math.cos(w) * sp * t * 0.7, h, z + Math.sin(w) * sp * t * 0.7, x + Math.cos(w) * sp * t, h, z + Math.sin(w) * sp * t, 0.8 * (1 - t / 0.35), 0xffc060); }
      for (let i = 0; i < 9; i++) { const w = i * TAU / 9 + p.id, o = 11 * k * (1 - (1 - v) ** 3) * (0.5 + 0.6 * rnd(i)); this.puff(x + Math.cos(w) * o, y + 3 + 4 * v, z + Math.sin(w) * o, (2.4 + 4 * v) * k * 1.3, 0.5 * (1 - v * v), i % 3 ? CHAR : 0x7a4216, w); }
    }, dispose: () => { C?.dispose(); } };
  }
  /** 잠식이 옮겨 간다: 포자 알갱이가 포물선으로 건너뛴다 */
  private hop(p: Relic): Show {
    const U = this.st.unit, ax = p.from.x * U, az = p.from.y * U, ay = this.y(p.from.x, p.from.y) + 5, bx = p.pos.x * U, bz = p.pos.y * U, by = this.y(p.pos.x, p.pos.y) + 5, N = 3 + p.n;
    return { live: true, draw: (now) => { const t = now - p.at; if (t > 0.65) return; for (let i = 0; i < N; i++) { const v = C01((t - rnd(i) * 0.14) / 0.42); if (v <= 0 || v >= 1) continue; const o = (rnd(i + 3) - 0.5) * 7 * Math.sin(PI * v), X = mix(ax, bx, v) + o, Y = mix(ay, by, v) + (6 + 6 * rnd(i + 6)) * Math.sin(PI * v), Z = mix(az, bz, v) + o * 0.6; this.puff(X, Y, Z, 1.7, 0.8, CHAR, i); this.spike(X, Y, Z, Math.atan2(bz - az, bx - ax), 1.2 + v, 1.5, 1.1, 2); this.orb(X, Y, Z + 0.4, 2, SPORE); } }, dispose: () => { /* 따로 지은 것이 없다 */ } };
  }
  /** 포자 폭풍의 기억: 검은 흙먼지의 벽이 그를 두고 굴러 돌고, 안에서 주황 알갱이가 옆으로 날린다 */
  private storm(p: Relic): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, SPORE), m = haunt(1, p.side === 'player' ? 0xff9a2a : 0xff5a3a, p.id % 11), d = this.decal(p.pos, p.r, 0.2, [[G.murk, veil(SOOT)], [G.pond, m], [G.hoop, light(c, 0, 3)], [G.hoop, light(c, 0, 2)]]), at = { x: p.pos.x, y: p.pos.y };
    return { live: true, draw: (now, real) => {
      if (!p.gone && now < p.until) { at.x = p.pos.x; at.y = p.pos.y; } d.move(at); const t = now - p.at, e = now - (p.gone || p.until), x = at.x * U, z = at.y * U, y = this.y(at.x, at.y), k = S(-0.05, 0.35, t) * (1 - S(0, 0.8, e)), wide = R * mix(0.25, 1, 1 - (1 - C01((t + 0.05) / 0.5)) ** 3) * (1 + 0.12 * S(0, 0.8, e)), beat = Math.max(0, 1 - fr(t * 2) * 2);
      if (t < 0) { const v = S(-SPORES.late, 0, t); for (let i = 0; i < 18; i++) { const q = fr(real * 1.4 + i / 18), w = i * 2.4 + real * 3, o = R * 0.55 * (1 - q); this.puff(x + Math.cos(w) * o, y + 1.5 + 4 * q, z + Math.sin(w) * o * 0.8, 3.4, 0.8 * v * Math.sin(PI * q), i % 3 ? CHAR : 0x8a4c18, w); } return; }
      m.uniforms.uT.value = real; m.uniforms.uA.value = 0.6 * k; m.uniforms.uG.value = wide / R; m.uniforms.uP.value = beat * 0.7; d.on(0, 0.36 * k, 1.1 * wide / R); d.on(1, 1, 1); const q = C01(t / 0.6); d.on(2, (1 - q) ** 1.2, 0.1 + 1.05 * (1 - (1 - q) ** 2.4)); const q2 = fr(t * 2); d.on(3, 0.22 * k * (1 - q2), 0.4 + 0.6 * q2);
      if (t < 0.22) { const f = 1 - t / 0.22; this.orb(x, y + 6, z + 1, 13 * f, 0xc85a14); this.orb(x, y + 6, z + 1.5, 5 * f, 0xffe0b0); }
      // 바깥 벽: 세 층의 구름이 높이마다 다른 빠르기로 돈다. 앞쪽(화면 아래)은 낮추고 모두 옅게 두어, 안에 든 몸과 뒤편이 읽힌다
      const W = this.lite ? 30 : 48; for (let i = 0; i < W; i++) { const lay = i % 3, w = i * TAU / W + real * (1.25 - lay * 0.22) + rnd(i) * 0.3, front = S(-0.2, 0.9, Math.sin(w)), s = (4.6 + 2.6 * rnd(i + 2)) * (1 - 0.25 * front), o = wide * (0.93 + 0.08 * Math.sin(real * 2 + i) - lay * 0.03), h = 2.2 + lay * 3.6 * (1 - 0.72 * front) + Math.sin(real * 3 + i * 1.7) * 0.9; this.puff(x + Math.cos(w) * o, y + h, z + Math.sin(w) * o, s, (0.5 - 0.09 * lay) * k * (1 - 0.45 * front), lay === 0 ? (i % 2 ? 0x2a1a10 : 0x4a2c16) : lay === 1 ? (i % 4 ? 0x4a2a14 : 0xb86a20) : (i % 2 ? 0x3c2514 : 0x8a5220), w * 2 + real, lay === 0 ? G.low : G.cloud); }
      // 안쪽: 낮게 깔려 도는 옅은 먼지
      for (let i = 0; i < 16; i++) { const w = i * 2.4 + real * 1.7, o = wide * (0.3 + 0.5 * rnd(i + 5)); this.puff(x + Math.cos(w) * o, y + 1.4 + rnd(i), z + Math.sin(w) * o, 4 + 1.6 * rnd(i), 0.2 * k, i % 3 ? 0x2a1a10 : 0x8a5018, w + real, G.low); }
      // 옆으로 날리는 불티와 결정 조각
      const F = this.lite ? 24 : 44; for (let i = 0; i < F; i++) { const w = i * 2.399 + real * (1.8 + 1.1 * rnd(i)), o = wide * (0.25 + 0.72 * Math.sqrt(rnd(i + 3))), h = y + 1.5 + 14 * rnd(i + 7) + Math.sin(real * 4 + i), X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o, a2 = 2.4 / o + 0.05; this.seg(x + Math.cos(w - a2) * o, h - 0.3, z + Math.sin(w - a2) * o, X, h, Z, (i % 3 ? 0.3 : 0.4) * k, i % 3 ? c : 0xffdf9a); if (i % 4 === 0) this.orb(X, h + 2, Z, 0.7 * k, c); if (i % 6 === 1) this.spike(X, h, Z, w + real * 5, real * 6 + i, 1.7 * k, 1); }
      for (const s of p.hits) { const T = now - s.at; if (T < 0.4) { const X = s.x * U, Z = s.y * U, Y = this.y(s.x, s.y) + 5; this.orb(X, Y, Z + 0.6, 4 * (1 - T / 0.4), 0xffb050); this.puff(X, Y, Z, 2 + 7 * T, 0.7 * (1 - T / 0.4), UMBER, s.x); } }
    }, dispose: () => d.dispose() };
  }

  /* ───────────── 그리트 ───────────── */

  /** 땅에 놓인 고철: 튀어나와 구르고, 자리 잡고, 가까이 오면 빨려 든다 */
  private scraps(a: ArenaState, now: number, real: number): void {
    const G = this.G, U = this.st.unit; for (const s of a.scraps) {
      const h = a.heroes[s.hero], mine = h.side === 'player', u = bodyOf(a, h); if (!mine && !(u && seen(a, 'player', u)) && !inView(a, { side: h.side, pos: s.pos, r: 20 })) continue;
      const t = now - s.at, v = C01(t / SCRAP.land), end = S(0, 0.45, now - s.until), b = v < 0.72 ? Math.sin(PI * v / 0.72) * 9 : Math.abs(Math.sin(PI * (v - 0.72) / 0.28)) * 2; let x = mix(s.from.x, s.pos.x, v) * U, z = mix(s.from.y, s.pos.y, v) * U, y = this.y(s.pos.x, s.pos.y) + b, k = 1 - end; const warn = s.until - now < 2 && !s.taken && fr(real * 4) < 0.4 ? 0.55 : 1;
      if (s.taken) { const q = C01((now - s.taken) / 0.32); if (!u || q >= 1) continue; const e = q * q; x = mix(s.pos.x, u.pos.x, e) * U; z = mix(s.pos.y, u.pos.y, e) * U; y = this.y(s.pos.x, s.pos.y) + 7 * Math.sin(PI * 0.5 * q); k = 1 - 0.6 * e; this.seg(s.pos.x * U, this.y(s.pos.x, s.pos.y) + 1, s.pos.y * U, x, y + 1, z, 0.9 * (1 - q), 0xffa040); }
      const K = M * 1.3 * k, spin = (1 - v) * 9 + s.id; G.dust.put(x, this.y(s.pos.x, s.pos.y) + 0.3, z, 4.6 * k, 3.6 * k, 1, -PI / 2, 0, 0, 0x140c08); this.junkAt(x, y + 0.15, z, K, K, K, (1 - v) * 5, spin, (1 - v) * 7, warn < 1 ? 0x8a7a6a : 0xffffff);
      if (v >= 1 && !s.taken) { const g = Math.max(0, Math.sin(real * 2.6 + s.id)) ** 10 * k * (mine ? 1 : 0.5); if (g > 0.05) { G.spark.put(x + 0.8, y + 2.2, z + 1, 6.5 * g, 0.7, 1, LEAN, 0, 0.5, 0xffe8c0); G.spark.put(x + 0.8, y + 2.2, z + 1, 6.5 * g, 0.7, 1, LEAN, 0, 0.5 + PI / 2, 0xffe8c0); } this.orb(x, y + 1, z, (2.2 + 0.5 * Math.sin(real * 3 + s.id)) * k * warn, mine ? 0x8a4a14 : 0x7a2c1c); }
      const T = t - SCRAP.land * 0.72; if (T > 0 && T < 0.35) { const f = 1 - T / 0.35; for (let i = 0; i < 6; i++) { const w = i * 1.05 + s.id, d = 15 * T; this.seg(x + Math.cos(w) * d, y + 1 + 8 * T - 22 * T * T, z + Math.sin(w) * d, x + Math.cos(w) * (d + 1.4), y + 1.3 + 8 * T - 22 * T * T, z + Math.sin(w) * (d + 1.4), 0.55 * f, 0xffc060); } for (let i = 0; i < 3; i++) this.puff(x + (i - 1) * 2.4, y + 0.8, z, 1.8 + 4 * T, 0.6 * f, 0x7a6a5c, i); }
    }
  }
  /** 고철 포격: 불똥을 끄는 덩이 다섯이 떨어져 땅을 깨고 튄다 */
  private junk(p: Relic): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, RUST), aim = this.decal(p.pos, p.r, 0.2, [[G.murk, veil(SOOT)], [G.rim, light(c, 0, 2)]]), pits = p.spots.map((s, i) => { const m = rift(0xff8a2a, p.id + i * 1.7); return { d: this.decal(s, JUNK.r * 1.15, 0.24, [[G.pond, m]]), m }; });
    return { live: true, draw: (now, real) => {
      const t = now - p.at, w = S(-JUNK.fly, -0.1, t) * (1 - S(0.4, 0.8, t)) * (p.gone ? 0 : 1); aim.on(0, 0.42 * w, 1); aim.on(1, 0.55 * w, 1, real); p.spots.forEach((s, i) => {
        const T = t - i * JUNK.every, x = s.x * U, z = s.y * U, y = this.y(s.x, s.y), q = pits[i]; q.m.uniforms.uA.value = T < 0 || p.gone && p.gone < p.at + i * JUNK.every ? 0 : 0.95 * (1 - S(0.8, 1.5, T)); q.m.uniforms.uG.value = S(-0.02, 0.09, T); q.m.uniforms.uH.value = 1 - S(0.05, 0.7, T); q.d.on(0, T < 0 ? 0 : 1, 1); if (p.gone && T < 0) return;
        if (T < 0 && T > -JUNK.fly) { const at = (v: number) => [mix(p.from.x * U, x, v), mix(this.y(p.from.x, p.from.y) + 9, y + 1, v) + 15 * Math.sin(PI * v * 0.94), mix(p.from.y * U, z, v)] as const, v = 1 + T / JUNK.fly, [X, Y, Z] = at(v); for (let j = 0; j < 3; j++) this.junkAt(X + (rnd(j + i) - 0.5) * 2, Y + (rnd(j + 4) - 0.5) * 2, Z, M * 1.5, M * 1.5, M * 1.5, real * 7 + j * 2, real * 5 + j, j); this.orb(X, Y, Z, 5, 0xff8a2a); for (let j = 1; j < 7; j++) { const [a, b, d] = at(Math.max(0, v - j * 0.05)); this.puff(a, b, d, 1.8 + j * 0.45, 0.8 * (1 - j / 7), j % 2 ? 0x2a1d16 : 0x55443a, j); if (j < 4) this.seg(a, b, d, X, Y, Z, 1.5 * (1 - j / 4), 0xffb050); } }
        if (T >= 0) { this.clang(x, y + 2, z, T, 1.25, i + 1, 4); this.quake(x, y, z, JUNK.r * U * 0.72, T, 7, 0x8f7a68); }
      });
    }, dispose: () => { aim.dispose(); for (const q of pits) q.d.dispose(); } };
  }
  /** 고철 폭풍: 휘두른 렌치를 따라 쇳조각과 흙먼지가 돌며 안으로 조여들고, 휩쓸린 적이 함께 끌려온다 */
  private spin(p: Relic): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, [t0, t1] = SPINNING.at, c = this.hue(p.side, RUST), d = this.decal(p.pos, p.r, 0.22, [[G.murk, veil(SOOT)], [G.rim, light(c, 0, 2.2)], [G.hoop, light(c, 0, 2.6)], [G.hoop, light(0xffe0b0, 0, 2.6)]]), n = this.lite ? 14 : 28;
    /** 그때 회오리의 너비: 첫 바퀴에 가장 넓고 둘째 바퀴까지 조여든다 */
    const wide = (T: number): number => R * mix(0.94, 0.36, S(t0 - 0.05, t1 + 0.06, T));
    return { live: true, draw: (now, real) => {
      d.move(p.pos); const T = now - p.born, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), k = p.gone ? 0 : S(0.18, 0.36, T) * (1 - S(0.92, 1.25, T)), head = p.dir + (T < 0.2 ? 0 : (T - 0.42) / 0.44 * TAU), in_ = p.gone ? 0 : S(t0 - 0.04, t0 + 0.06, T) * (1 - S(t1, t1 + 0.16, T));
      d.on(0, 0.5 * k, 1); d.on(1, p.gone ? 0 : 0.8 * S(0.02, 0.2, T) * (1 - S(t1, t1 + 0.25, T)), 1); // 닿는 둘레
      for (const i of [0, 1]) { const q = C01((T - t0 - i * 0.2) / 0.42); d.on(i + 2, q <= 0 || q >= 1 || p.gone ? 0 : 0.85 * Math.sin(PI * Math.min(1, q * 1.15 + 0.12)), mix(1, 0.24, q ** 0.8)); } // 안으로 오므라드는 고리 둘
      if (k > 0.02) {
        for (let j = 0; j < 24; j++) { const w = head - j * 0.13, f = 1 - j / 24, h = y + 5.4, o = wide(T - j * 0.012), w2 = w - 0.42, o2 = wide(T - j * 0.012 - 0.04), X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o, X2 = x + Math.cos(w2) * o2, Z2 = z + Math.sin(w2) * o2; this.seg(X2, h, Z2, X, h, Z, 5 * f * k, 0x2a1a12, G.ink); this.seg(X2, h, Z2, X, h, Z, 2.4 * f * k, 0xd06a20, G.ink); this.seg(X2, h + 0.1, Z2, X, h + 0.1, Z, 0.8 * f * k, 0xffc070); if (j % 2 === 0) { const s = M * (0.55 + 0.5 * rnd(j)) * f * k; this.junkAt(x + Math.cos(w - 0.1) * o * 0.92, h - 2.6 + 4.6 * rnd(j + 3), z + Math.sin(w - 0.1) * o * 0.92, s, s, s, T * 13 + j, j, T * 9); } }
        for (let j = 0; j < 22; j++) { const w = head - j * 0.28, o = wide(T - j * 0.01) * (0.8 + 0.4 * rnd(j)), s = 3 + 3.4 * rnd(j + 1); this.puff(x + Math.cos(w) * o, y + 1.6 + 1.6 * rnd(j + 2), z + Math.sin(w) * o, s, 0.72 * k * (1 - j / 24), j % 3 ? 0x8f7a68 : 0x3a2c24, w, G.low); } }
      // 가장자리에서 가운데로 휘어 드는 바람 줄기와 쇳조각
      if (in_ > 0.02) for (let i = 0; i < n; i++) { const f = fr(real * 2.2 + rnd(i + p.id)), w = i * 2.4 + p.id + f * 0.9, r0 = R * (1.02 - 0.78 * f), r1 = r0 - R * 0.16, h = y + 1.2 + 4.5 * rnd(i + 2), a = in_ * Math.sin(PI * f); this.seg(x + Math.cos(w) * r0, h, z + Math.sin(w) * r0, x + Math.cos(w + 0.2) * r1, h + 0.3, z + Math.sin(w + 0.2) * r1, 2.2 * a, 0x2a1a12, G.ink); this.seg(x + Math.cos(w) * r0, h + 0.1, z + Math.sin(w) * r0, x + Math.cos(w + 0.2) * r1, h + 0.4, z + Math.sin(w + 0.2) * r1, 1 * a, i % 3 ? 0xffb868 : 0xfff0c8); if (i % 4 === 0) { const s = M * 0.55 * a; this.junkAt(x + Math.cos(w + 0.2) * r1, h, z + Math.sin(w + 0.2) * r1, s, s, s, real * 11 + i, i, real * 8); } }
      // 끌려오는 적의 발밑에 끌린 자국과 흙먼지가 남는다
      if (p.tally && !p.gone && T < t1 + 0.5) { const f = 1 - S(t1, t1 + 0.5, T); let i = 0; for (const uid of p.tally.keys()) { const q = this.a.b.units.find((v) => v.uid === uid), s = p.hits[i++]; if (!q || !s) continue; const ax = s.x * U, az = s.y * U, bx = q.pos.x * U, bz = q.pos.y * U; if (Math.hypot(ax - bx, az - bz) < 1.5) continue; const ay = this.y(s.x, s.y), by = this.y(q.pos.x, q.pos.y); for (const o of [-1.1, 1.1]) this.seg(ax, ay + 0.35, az + o, bx, by + 0.35, bz + o, 1.1 * f, 0x2a1d16, G.ink); for (let j = 0; j < 5; j++) { const v = (j + 0.5) / 5; this.puff(mix(ax, bx, v), mix(ay, by, v) + 1.2 + 1.5 * (1 - f), mix(az, bz, v), 1.6 + 1.6 * v, 0.6 * f * (0.4 + 0.6 * v), j % 2 ? 0x8f7a68 : 0x6b5a4e, j, G.low); } } }
      for (const s of p.hits) this.clang(s.x * U, this.y(s.x, s.y) + 5.5, s.y * U, now - s.at, 0.85, s.x + s.at, 3);
    }, dispose: () => d.dispose() };
  }
  /** 재조립: 흩어진 고철이 날아와 몸을 두르고, 끝나면 판이 사방으로 터진다 */
  private plate(p: Relic): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, RUST), d = this.decal(p.pos, p.r, 0.22, [[G.hoop, light(c, 0, 3)], [G.pond, light(c, 0, 1.2)]]), end = this.decal(p.pos, p.r, 0.24, [[G.murk, veil(SOOT)]]);
    return { live: true, draw: (now, real) => {
      d.move(p.pos); end.move(p.pos); const t = now - p.at, u = bodyOf(this.a, this.a.heroes[p.hero]), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), h = p.hits[0]; d.on(1, p.gone || h ? 0 : 0.5 * S(-0.4, 0, t) * (1 - S(0, 0.5, t)), 0.5);
      if (t < 0 && !p.gone) { const k = S(-0.5, 0, t); for (let i = 0; i < 14; i++) { const v = fr(real * 1.8 + i / 14), w = i * 2.4, o = 24 * (1 - v); this.seg(x + Math.cos(w) * o, y + 1 + 6 * v, z + Math.sin(w) * o, x + Math.cos(w) * (o - 3), y + 1.4 + 6 * v, z + Math.sin(w) * (o - 3), 0.9 * k * v, i % 2 ? 0xffb050 : 0xfff0c8); } }
      if (t >= 0 && t < 0.4 && !p.gone) p.spots.forEach((s, i) => { const v = C01(t / 0.34), e = v * v, X = mix(s.x * U, x, e), Z = mix(s.y * U, z, e), Y = this.y(s.x, s.y) + 1 + 9 * Math.sin(PI * 0.55 * v); if (v < 1) { this.junkAt(X, Y, Z, M, M, M, real * 11 + i, real * 9, 0); this.seg(s.x * U, this.y(s.x, s.y) + 1, s.y * U, X, Y, Z, 1 * (1 - v), 0xffa040); this.puff(X, Y, Z, 2, 0.6, 0x3a2c24, i); } });
      const a = u && this.a.info.get(u.uid)?.cocoon?.plate ? cocoonOf(this.a, u) : null; if (u && a && !h && !p.gone) { const N = 10, left = Math.max(2, Math.ceil(a.hp / a.max * N)), hit = C01(u.hitFlash / 0.12), on = S(0.18, 0.42, t); for (let i = 0; i < left; i++) { const lay = i % 2, w = i * TAU / N + real * (lay ? -1.1 : 1.3), o = 6.6 + 0.8 * lay, Y = y + 3.6 + lay * 4.4 + 0.4 * Math.sin(real * 3 + i), s = M * 1.2 * on * (1 + 0.15 * hit), X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o * 0.92; this.junkAt(X, Y, Z, s, s * 1.25, s * 0.7, 0.3, -w + PI / 2, 0.4 * Math.sin(i), hit > 0.3 ? 0xffe0b0 : 0xffffff); if (hit > 0.2) this.orb(X, Y, Z, 2.8 * hit, 0xffc070); if (i % 2) { const w2 = w - 0.5; this.seg(x + Math.cos(w2) * o, Y, z + Math.sin(w2) * o * 0.92, X, Y, Z, 0.9 * on, 0xff9a3c); } } if (t < 0.5) this.clang(x, y + 6, z + 2, t - 0.3, 0.7, 2, 0); }
      const q = h ? C01((now - h.at) / 0.55) : 1; d.on(0, h ? (1 - q) ** 1.2 : 0, 0.15 + 0.9 * (1 - (1 - q) ** 2.4)); end.on(0, h ? 0.5 * (1 - S(0.3, 1.2, now - h.at)) : 0, 0.9);
      if (h) { const T = now - h.at, X = h.x * U, Z = h.y * U, Y = this.y(h.x, h.y); this.clang(X, Y + 5, Z, T, 1.7, 5, 0); this.quake(X, Y, Z, p.r * U * 0.85, T, 10, 0x8f7a68); if (T < 0.8) for (let i = 0; i < 14; i++) { const w = i * TAU / 14, sp = p.r * U * 1.35, H = 5 + (13 + 9 * rnd(i)) * T - 34 * T * T, s = M * (0.7 + 0.5 * rnd(i + 2)) * (1 - S(0.55, 0.8, T)); if (H < -0.5) continue; this.junkAt(X + Math.cos(w) * sp * T, Y + H, Z + Math.sin(w) * sp * T, s, s, s, T * 14 + i, i, T * 8); this.seg(X + Math.cos(w) * sp * T * 0.75, Y + H, Z + Math.sin(w) * sp * T * 0.75, X + Math.cos(w) * sp * T, Y + H, Z + Math.sin(w) * sp * T, 1.1 * (1 - T / 0.8), 0xffb050); } }
    }, dispose: () => { d.dispose(); end.dispose(); } };
  }
  /** 고철 거인이 일어설 자리: 땅이 갈라지고 둘레의 고철이 굴러 모인다. 다 일어서면 한 번 크게 울린다 (몸은 Raised 가 그린다) */
  private titan(p: Relic): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, RUST), m = rift(0xff8a2a, p.id % 9), d = this.decal(p.pos, p.r * 1.15, 0.24, [[G.murk, veil(SOOT)], [G.pond, m], [G.hoop, light(c, 0, 3)], [G.rim, light(0xffe0b0, 0, 2.4)]]), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, b = t - TITAN.rise, k = S(-0.7, -0.1, t) * (1 - S(0.7, 1.4, b)) * (p.gone ? 0 : 1); m.uniforms.uA.value = k; m.uniforms.uG.value = 0.25 * S(-0.7, 0, t) + 0.75 * S(-0.02, 0.1, b); m.uniforms.uH.value = 0.8 * S(-0.7, 0, t) * (1 - S(0.1, 1, b)); d.on(0, 0.6 * k, 1); d.on(1, 1, 1); const q = C01(b / 0.6); d.on(2, b < 0 || p.gone ? 0 : (1 - q) ** 1.1, 0.12 + 1 * (1 - (1 - q) ** 2.6)); d.on(3, 0.6 * S(-0.5, -0.1, t) * (1 - S(-0.1, 0.1, b)) * (p.gone ? 0 : 1), 0.87, real * 0.6); if (p.gone) return;
      if (b < 0.1) for (let i = 0; i < 22; i++) { const v = C01((t + 0.75 - rnd(i) * 0.7) / 0.7); if (v <= 0 || v >= 1) continue; const w = i * 2.4, o = R * 1.5 * (1 - v * v) + 2, s = M * (0.8 + 0.7 * rnd(i + 1)), Y = y + 1 + Math.abs(Math.sin(v * 9 + i)) * 2.4 * (1 - v); this.junkAt(x + Math.cos(w) * o, Y, z + Math.sin(w) * o, s, s, s, v * 13, w, v * 9); this.puff(x + Math.cos(w) * (o + 2), y + 1, z + Math.sin(w) * (o + 2), 2.4, 0.6 * (1 - v), 0x8f7a68, i, G.low); }
      if (t > 0 && b < 0) for (let i = 0; i < 16; i++) { const v = fr(real * 1.7 + rnd(i)), w = i * 2.4, o = 3 + 5 * rnd(i + 2), Y = y + 22 * v; this.seg(x + Math.cos(w) * o, Y, z + Math.sin(w) * o, x + Math.cos(w) * o, Y + 3, z + Math.sin(w) * o, 1.1 * Math.sin(PI * v), i % 2 ? 0xffa040 : 0xfff0c8); if (i % 3 === 0) this.puff(x + Math.cos(w) * 9, y + 2 + 6 * v, z + Math.sin(w) * 8, 5, 0.7 * Math.sin(PI * v), 0x4a3a30, i); }
      if (b >= 0) { this.quake(x, y, z, R * 0.95, b, 18, 0x8f7a68); this.clang(x, y + 2, z + 3, b, 1.5, 3, 8); for (const h of p.hits) this.clang(h.x * U, this.y(h.x, h.y) + 5, h.y * U, now - h.at, 0.8, h.x, 2); }
    }, dispose: () => d.dispose() };
  }
  /** 거인의 내리찍기: 갈라진 땅과 튀는 돌, 낮게 퍼지는 먼지 고리 */
  private stomp(p: Relic): Show {
    const G = this.G, U = this.st.unit, m = rift(0xff7a1e, p.id % 7), d = this.decal(p.pos, p.r * 1.1, 0.24, [[G.murk, veil(SOOT)], [G.pond, m], [G.hoop, light(this.hue(p.side, RUST), 0, 2.6)]]), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y);
    return { live: true, draw: (now) => { const t = now - p.at, k = 1 - S(0.8, 1.5, t); m.uniforms.uA.value = k; m.uniforms.uG.value = 0.4 + 0.6 * S(0, 0.08, t); m.uniforms.uH.value = 1 - S(0.05, 0.6, t); d.on(0, 0.55 * k, 0.9); d.on(1, 1, 1); const q = C01(t / 0.4); d.on(2, 0.85 * (1 - q) ** 1.3, 0.15 + 0.95 * (1 - (1 - q) ** 2.4)); this.quake(x, y, z, p.r * U * 0.85, t, 13, 0x9a8674); this.clang(x, y + 1.5, z, t, 1.5, p.id % 5, 5); }, dispose: () => d.dispose() };
  }

  /* ───────────── 몸에 붙은 것 ───────────── */

  /** 잠식: 겹마다 결정이 하나씩 돋고, 가득 차면 불빛이 두근거린다. 덧댄 고철: 겹마다 조각 하나가 허리 둘레를 돈다 */
  private body(a: ArenaState, u: UnitState, now: number, real: number): void {
    const i = a.info.get(u.uid); if (!i || !i.blight && i.kind !== 'hero' || !seen(a, 'player', u) || guarded(a, u)) return; const n = i.blight ? blightOf(a, u) : 0, U = this.st.unit, x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y);
    if (n) {
      const s = i.blight!, man = i.kind === 'hero', r = Math.max(2.2, u.radius * U * (man ? 1.3 : 1.05)), tall = man ? 1 : kindOf(a, u) === 'beast' ? Math.min(1.5, u.radius / 14) : 0.72, full = n >= BLIGHT.max, left = s.at + BLIGHT.sec - now, fade = S(0, 0.6, left), up = a.relics.find((p) => p.kind === 'chain' && p.hero === s.by && !p.gone && now < p.at), swell = up ? 1 + 0.9 * S(up.born, up.at, now) : 1, beat = full ? 0.5 + 0.5 * Math.sin(real * 7) : 0;
      for (let j = 0; j < (man || kindOf(a, u) === 'beast' ? n : Math.min(6, n)); j++) { const w = j * 2.4 + u.uid, back = Math.sin(w) < -0.2 ? 0.75 : 1, h = (1.4 + 6.8 * fr(j * 0.618 + 0.15)) * tall, g = j === n - 1 ? 0.3 + 0.7 * S(0, 0.25, now - s.grew) + 0.5 * Math.sin(PI * C01((now - s.grew) / 0.3)) : 1, l = (man ? 2.7 + 1.5 * rnd(j + 4) : 2.5 + 1.2 * rnd(j + 4)) * tall * g * swell * fade * back * (1 + 0.1 * beat), o = r * (0.55 + 0.15 * rnd(j)); this.spike(x + Math.cos(w) * o, y + h, z + Math.sin(w) * o * 0.8 + 0.5, w, 0.75 + 0.3 * rnd(j + 2), l, 1.05, full ? 2 : 1); }
      if (n > 3) this.orb(x, y + 5 * tall, z + 1, (1.6 + 0.35 * n + 2 * beat) * tall * fade, full ? 0xff7a1e : 0x9a4210); if (full) for (let j = 0; j < 5; j++) { const v = fr(real * 0.9 + j / 5), w = j * 2.4 + u.uid; this.orb(x + Math.cos(w) * r, y + 2 + 10 * v * tall, z + Math.sin(w) * r, 1.3 * Math.sin(PI * v), SPORE); this.puff(x + Math.cos(w + 1) * r, y + 1 + 8 * v * tall, z + Math.sin(w + 1) * r, 1.8 + v, 0.5 * Math.sin(PI * v), CHAR, j); }
    }
    const h = i.hero !== null && i.kind === 'hero' ? a.heroes[i.hero] : null; if (h && h.relic.plates && !i.cocoon?.plate) for (let j = 0; j < h.relic.plates; j++) { const w = j * TAU / h.relic.plates + real * 1.4, k = M * 0.5 * S(0, 0.5, h.relic.plateUntil - now); this.junkAt(x + Math.cos(w) * 5.6, y + 5 + 0.4 * Math.sin(real * 3 + j), z + Math.sin(w) * 5.2, k, k, k, real + j, -w, 0.4); }
  }

  dispose(): void {
    for (const s of this.shows.values()) s.dispose(); for (const s of this.souls) s.dispose(); for (const o of this.own) o.dispose();
    this.own = []; this.crowds = []; this.souls = []; this.shows.clear(); this.kit = null; this.root.removeFromParent(); this.root.clear();
  }
}
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), X1 = new THREE.Matrix4(), E1 = new THREE.Euler(), EYE = new THREE.Vector3(0, 0.8, 0.6);
/** 두 빛깔을 섞는다 (새 물건을 만들지 않는다) */
function mixHex(a: number, b: number, k: number): number { const q = C01(k), f = (s: number) => Math.round(mix((a >> s) & 255, (b >> s) & 255, q)) << s; return f(16) | f(8) | f(0); }

/** 배우의 몸에 붙은 것을 상태에 맞춘다: 에코 곁을 도는 넋의 수 (넋 둘에 하나씩, 다섯까지) */
export function haloOf(a: ArenaState, u: UnitState, root: THREE.Object3D): void { const h = heroOf(a, u); if (h?.def.key === 'echo') root.userData.souls = Math.ceil(h.relic.souls / 2); }

/** 망령과 고철 거인을 그리는 이 (hatchfx 의 Pups 와 같은 꼴) */
interface Risen { ghost: ReturnType<typeof ghost> | null; giant: ReturnType<typeof scrapGiant> | null; root: THREE.Group; n: Nerve }
const GHOST_K = M * 1.02, GIANT_K = M * 0.98;
export class Raised {
  private pen = new Map<number, Risen>(); private scene: THREE.Scene | null = null; constructor(private lite = false) {}
  enter(scene: THREE.Scene): void { this.scene = scene; }
  readonly hooks: Partial<MotionSet> = {
    owns: (id) => id === 'ech_ghost' || id === 'grt_titan', tallOf: (id) => (id === 'grt_titan' ? 3.9 * GIANT_K : 1.8 * GHOST_K),
    place: (u, at, _now, t) => {
      let e = this.pen.get(u.uid); if (!e) { if (!this.scene) return; const big = u.defId === 'grt_titan', mine = u.side === 'player', G = big ? null : ghost(mine ? TEAL : FOE, GHOST_K), T = big ? scrapGiant(mine ? 0xff9a3c : 0xff4a2a, GIANT_K) : null, root = (G ?? T!).root; if (this.lite) root.traverse((o) => { o.castShadow = false; }); this.scene.add(root); this.pen.set(u.uid, e = { ghost: G, giant: T, root, n: new Nerve(u, at, t) }); }
      e.n.feel(u, at, t, { top: 6, quick: e.giant ? 6 : 12, late: true, tough: e.giant ? 0.7 : 1 }); const s = t - e.n.hitAt, blow = s < 0.45 ? s : 0.45 + (s - 0.45) * (e.giant ? 0.7 : 1.1); this.stand(e, t, blow < 1 ? blow : 0, 0);
    },
    fallen: (uid, sec, floor, _n, t) => { const e = this.pen.get(uid); if (!e) return; e.n.rest(t); e.n.y = floor - (e.giant ? 4 * S(1.4, 2.1, sec) : 0); this.stand(e, t, 0, C01(sec / (e.giant ? 1.7 : 0.8))); },
  };
  private stand(e: Risen, t: number, blow: number, fall: number): void { const n = e.n, walk = n.path / (e.giant ? 2.6 * GIANT_K : 1.5 * GHOST_K) * TAU; e.root.visible = true; e.root.position.set(n.x, n.y, n.z); e.root.rotation.y = n.yaw + PI / 2; if (e.ghost) e.ghost.update(t + n.beat, S(0, RAISE.rise, t - n.born), walk, n.go, blow, fall, n); else e.giant!.update(t + n.beat, C01((t - n.born) / (TITAN.rise + 0.12)), walk, blow, fall, n.go, n); }
  sweep(t: number): void { for (const [id, e] of this.pen) if (e.n.seen !== t) { e.root.visible = false; if (t - e.n.seen > 1) { (e.ghost ?? e.giant!).dispose(); this.pen.delete(id); } } }
  dispose(): void { for (const e of this.pen.values()) (e.ghost ?? e.giant!).dispose(); this.pen.clear(); }
}

/** 이름표에 띄울 상태 글 (없으면 빈 글) */
export function relicWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u); if (!h) return ''; const n = blightOf(a, u);
  return n ? `잠식 ${n}` : h.def.key === 'grit' && h.relic.plates ? `고철 ${h.relic.plates}` : h.def.key === 'echo' && h.relic.souls ? `넋 ${h.relic.souls}` : '';
}
