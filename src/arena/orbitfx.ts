/**
 * 아스테르·리엔의 그림: 하늘에서 내려꽂히는 포탄과 불길, 표적과 그을린 땅, 수리 드론, 하늘을 덮는 전함 / 겹겹이 번지는 소리 물결, 몸에 남은 메아리, 반투명한 분신들.
 * 규칙은 orbit.ts. 불꽃·연기·돌·포탄은 종류마다 한 벌(Crowd)로 모아 그리고, 전함·드론·분신은 처음 볼 때 한 번만 짓는다(Show).
 * 첫 전장은 주황빛이라 불은 희게 달군 속과 검은 연기로 그리고, 셋째 전장은 눈밭이라 소리 물결은 짙은 보랏빛 그늘 위에 밝은 줄로 띄운다.
 */
import * as THREE from 'three';
import type { ProjectileState, Side, UnitState, Vec2 } from '../engine/types';
import { Crowd, LEAN, blob, dye, soot, stain, streak, tongue } from './elementsfx';
import { beam, hoop, light, pond, type FinaleStage } from './finale';
import { FLAME_TIME, flame } from './flamefx';
import { inView } from './groundfx';
import { repairDrone, shell, warship } from './hero/aster';
import { double } from './hero/rien';
import { layDecal, reticle, rubble, type Decal } from './outpostfx';
import { billow, rift } from './relicfx';
import { CHOIR, DOUBLE, ECHO, GUNS, SALVO, SHOCK, SHROUD, SUPPLY, WATCH, echoOf, type Orbit } from './orbit';
import { bodyOf, guarded, heroOf, kindOf, seen, unitOf, type ArenaState } from './rules';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
/** 1 m 를 판의 길이로 (키 1.83 m 영웅에 맞춘다) */
const M = 5.75;
const EMBER = 0xff9a4a, HOT = 0xfff3d6, LAMP = 0xffc27a, FOE = 0xff6a4a, SOOT = 0x15100d, ASH = 0x453d38, DUST = 0xb9aea0;
const VIOLET = 0xb18cff, PALE = 0xf0e8ff, NIGHT = 0x1a0b45, MAUVE = 0x9c6cff, FOE_WAVE = 0xff6f7e;
/** 포탄이 보이기 시작해 떨어지기까지 · 전함의 키와 크기 */
const FALL = 0.42, SHIP = { y: 5.4 * M, back: 1.6 * M, k: 1.08 };

const NOISE = /* glsl */`
float hs(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
float tb(vec2 p){ return ns(p)*.55+ns(p*2.1+7.)*.29+ns(p*4.3+19.)*.16; }`;
/** 땅에 번지는 소리: 여러 박자의 고리가 서로 어긋나며 떨린다. uA 짙기 · uG 퍼진 정도 · uP 방금 울린 세기 · uR 달려 나가는 고리의 자리 · uB 바탕의 짙기 */
function resonance(c: number, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uG: { value: 0 }, uP: { value: 0 }, uR: { value: 0 }, uB: { value: 0.8 }, uS: { value: seed }, uC: { value: new THREE.Color(c) } },
    vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float uT,uA,uG,uP,uR,uB,uS; uniform vec3 uC; ${NOISE}
float ring(float x,float n,float s,float w){ float f=abs(fract(x*n-uT*s)-.5)*2.; float e=fwidth(x*n)*2.; return smoothstep(w+e,.0,1.-f); }
void main(){ float r=length(q),a=atan(q.y,q.x); float wob=(tb(q*3.+uS+uT*.2)-.5); float jag=(ns(vec2(a*14.+uS,floor(uT*18.)))-.5)*(.02+.05*uP); float R=r+wob*.05+jag*smoothstep(.2,.8,r); float ed=uG*(.985+.03*wob); if(R>ed) discard; float k=R/max(ed,.01);
 vec2 o1=vec2(.05*sin(uT*1.3),.04*cos(uT*1.1)); float r1=length(q-o1)+wob*.06,r2=length(q+o1)+wob*.04;
 float A=ring(r1,5.,.75,.16),B=ring(r2,5.4,.62,.10),C=ring(R,13.,1.5,.22)*.35; float seg=.45+.55*smoothstep(.35,.6,ns(vec2(a*3.+uT*.5,r*5.+uS)));
 float run=exp(-pow((R-uR)*13.,2.)),trail=exp(-max(0.,uR-R)*7.)*step(R,uR); float lit=(A*.75+B*.6+C)*seg*(.55+.9*uP)+run*1.5*step(.001,uR)+trail*uP*.25;
 float rim=smoothstep(.93,.985,k)*smoothstep(1.,.99,k); vec3 deep=mix(vec3(.035,.012,.10),vec3(.12,.045,.26),tb(q*4.+uS-uT*.1)); vec3 pale=mix(uC,vec3(1.),.55); vec3 warm=mix(uC,vec3(.62,.36,1.),.5+.5*sin(a+uT*.7));
 vec3 c=deep+warm*(A*.55+C)*seg*(.6+.8*uP)+pale*(B*.5*seg+run*1.3+rim*.75)+warm*trail*uP*.28; float al=(uB*smoothstep(1.,.78,k)*(.7+.3*tb(q*5.))+min(1.,lit)*.75+rim*.7); gl_FragColor=vec4(c,clamp(al,0.,1.)*uA);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}
/** 공중에 선 소리 고리 한 장: 겹선이 셋이고 가장자리가 떨린다. 판의 z 배율이 짙기 (Crowd 의 sz), 색은 빛깔 */
function peal(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = FLAME_TIME; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 bUv; varying float bK,bS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nbUv=uv*2.-1.; bK=1.; bS=0.;\n#ifdef USE_INSTANCING\nbK=length(instanceMatrix[2].xyz); bS=fract(float(gl_InstanceID)*.618034)*37.;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 bUv; varying float bK,bS; uniform float uTime;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
{ float r=length(bUv),a=atan(bUv.y,bUv.x); r+=(ns(vec2(a*9.+bS,uTime*14.))-.5)*.05+(ns(vec2(a*2.+bS,uTime*3.))-.5)*.07; float px=fwidth(r)*1.2; float l1=smoothstep(.05+px,0.,abs(r-.88)),l2=smoothstep(.03+px,0.,abs(r-.74))*.7,l3=smoothstep(.02+px,0.,abs(r-.62))*.45; float veil=smoothstep(.4,.88,r)*smoothstep(.95,.88,r)*.34; float seg=.5+.5*smoothstep(.3,.55,ns(vec2(a*2.5+bS,uTime*2.)));
 float g=(l1+l2+l3)*seg; vec3 dark=vec3(.07,.02,.19); diffuseColor.rgb=mix(dark,mix(diffuseColor.rgb,vec3(1.),l1*.6),clamp(g*1.4,0.,1.)); diffuseColor.a*=clamp(g+veil,0.,1.)*clamp(bK,0.,1.); if(diffuseColor.a<.01) discard; }`);
  };
  m.customProgramCacheKey = () => 'orbit-peal'; return m;
}
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 8).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.35, 1, Math.hypot(x, z))]);
const veil = (c: number) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }); m.userData.low = true; return m; };
const sheet = () => new THREE.PlaneGeometry(2, 2);
/** 포탄의 몸과 달아오른 띠를 모형에서 뽑는다 (앞 +z, 길이 0.54 m) */
function shellBits(): [THREE.BufferGeometry, THREE.BufferGeometry] { const p = shell(0xffb060, 1), l: THREE.BufferGeometry[] = []; p.root.children[0].traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh && l.length < 2) l.push(q.geometry.clone()); }); p.dispose(); return [l[0], l[1]]; }

interface Show { draw(now: number, real: number, dt: number): void; dispose(): void; live: boolean }

export class OrbitFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<OrbitFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private last = 0; private a!: ArenaState;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'orbit'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (low = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, polygonOffset: low, polygonOffsetUnits: low ? -2500 : 0 }), glow = (low = false) => { const m = flat(low); m.blending = THREE.AdditiveBlending; return m; }, many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const [body, hot] = shellBits(), solid = new THREE.MeshBasicMaterial({ fog: false, color: 0xffe2b0 });
    const G = {
      pond: k(pond(1)), murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.045)), aim: k(reticle()), pole: k(beam(1, 1, 6)),
      burn: many(stain(9, 0.2, 0.3), flat(true), 110, 2), wave: many(hoop(0.2), glow(true), 60, 5), ringlet: many(hoop(0.09), glow(true), 60, 5), pool: many(pond(1), glow(true), 40, 4),
      low: many(sheet(), billow(), 300, 6), cloud: many(sheet(), billow(), 460, 8), fire: many(blob(), flame('ball'), 260, 9), lick: many(tongue(), flame('lick'), 200, 10), glow: many(soot(), glow(), 360, 11), spark: many(streak(), glow(), 760, 12), ink: many(streak(), flat(), 300, 9), peal: many(sheet(), peal(), 70, 11),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.95 }), 220, 0), shell: many(body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.5 }), 20, 0), hot: many(hot, solid, 20, 0),
    };
    G.rock.mesh.castShadow = G.shell.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private decal(p: Vec2, r: number, layers: Array<[THREE.BufferGeometry, THREE.Material]>, up = 0.2): Decal { const d = layDecal(this.root, this.st, p, r, up, layers); layers.forEach(([, m], i) => { if (m.userData.low) d.root.children[i].renderOrder = 2; }); return d; }
  /** 편의 빛깔: 우리 것은 제 빛깔, 적의 것은 붉은빛 */
  private hue(side: Side, c: number, foe = FOE): number { return side === 'player' ? c : foe; }
  /** 두 점을 잇는 빛줄기 (장면의 자리) */
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, to = this.G.spark): void {
    V1.set(bx - ax, by - ay, bz - az); const l = V1.length(); if (l < 0.01) return; V1.multiplyScalar(1 / l); V3.crossVectors(EYE, V1); if (V3.lengthSq() < 1e-4) V3.set(0, 0, 1); V3.normalize(); V2.crossVectors(V1, V3); X1.makeBasis(V1, V3, V2); E1.setFromRotationMatrix(X1); to.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0, to = this.G.cloud): void { if (k > 0.02) to.put(x, y, z, s, s * 0.86, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 땅에 누운 고리 하나 */
  private flat(to: Crowd, x: number, y: number, z: number, r: number, c: number, turn = 0): void { to.put(x, y, z, r, 1, r, 0, turn, 0, c); }

  /* ───────────── 포탄과 폭발 ───────────── */

  /** 떨어지는 포탄. v 0~1 은 (ax,ay,az)에서 (x,y,z)까지 내려온 몫, k 는 크기 */
  private round(ax: number, ay: number, az: number, x: number, y: number, z: number, v: number, k: number, seed: number): void {
    if (v <= 0 || v >= 1) return; const G = this.G, e = v * (0.55 + 0.45 * v), px = mix(ax, x, e), py = mix(ay, y, e), pz = mix(az, z, e); V1.set(x - ax, y - ay, z - az); const len = V1.length() || 1; V1.multiplyScalar(1 / len); Q1.setFromUnitVectors(FRONT, V1); E1.setFromQuaternion(Q1);
    const s = M * k; G.shell.put(px, py, pz, s, s, s, E1.x, E1.y, E1.z); G.hot.put(px, py, pz, s, s, s, E1.x, E1.y, E1.z); const tail = Math.min(len * e, 22 * k * (0.6 + v));
    // 꼬리: 검은 연기 속에 흰 심지와 주황 불길
    for (let i = 0; i < 6; i++) { const b = tail * (0.25 + i * 0.24); if (b > len * e) break; const w = i * 2.1 + seed; this.puff(px - V1.x * b + Math.sin(w) * 0.5 * k, py - V1.y * b, pz - V1.z * b + Math.cos(w) * 0.5 * k, (0.9 + i * 0.32) * k, 0.62 * (1 - i / 6.5), i % 2 ? 0x2a211c : 0x5a4d44, w); }
    this.seg(px - V1.x * tail, py - V1.y * tail, pz - V1.z * tail, px, py, pz, 2.6 * k, 0xc24a12); this.seg(px - V1.x * tail * 0.75, py - V1.y * tail * 0.75, pz - V1.z * tail * 0.75, px, py, pz, 1.5 * k, 0xffa040); this.seg(px - V1.x * tail * 0.45, py - V1.y * tail * 0.45, pz - V1.z * tail * 0.45, px + V1.x * k, py + V1.y * k, pz + V1.z * k, 0.8 * k, 0xffffff);
    this.orb(px, py, pz + 0.3, 2.4 * k, 0xffb060); this.orb(px + V1.x * 1.4 * k, py + V1.y * 1.4 * k, pz + 0.4, 1.2 * k, 0xffffff);
  }
  /** 폭발 하나. R 은 넓이(장면 길이), t 는 터진 뒤 흐른 초, big 은 알갱이의 양 */
  private boom(x: number, y: number, z: number, R: number, t: number, seed: number, big = 1): void {
    if (t < 0 || t > 1.7) return; const G = this.G, N = Math.max(5, Math.round(9 * big)), out = 1 - (1 - C01(t / 0.5)) ** 2.8;
    G.burn.put(x, y + 0.22, z, R * 0.72, 1, R * 0.72, 0, seed, 0, t < 0.25 ? 0x3a1808 : SOOT);
    if (t < 0.13) { const f = 1 - t / 0.13; this.orb(x, y + R * 0.25, z + 0.6, R * (0.7 + 0.5 * f), 0xffffff); G.glow.put(x, y + R * 0.2, z + 0.5, R * 1.7, R * 1.1, 1, LEAN, 0, 0, mixHex(0, 0xffb050, f)); for (let i = 0; i < 4; i++) G.spark.put(x, y + R * 0.25, z + 0.7, R * 3 * f * (0.7 + 0.5 * rnd(i + seed)), R * 0.1, 1, LEAN, 0, i * PI / 4 + seed, 0xffffff); }
    if (t < 0.6) this.flat(G.pool, x, y + 0.34, z, R * 1.5, mixHex(0, 0xff8a30, 1 - t / 0.6));
    if (t < 0.36) { const v = t / 0.36; this.flat(G.wave, x, y + 0.5, z, R * (0.25 + 1.2 * (1 - (1 - v) ** 2.4)), mixHex(0, 0xffe0a8, (1 - v) ** 1.3)); }
    if (t < 0.62) { const f = 1 - t / 0.62; for (let i = 0; i < N; i++) { const w = i * 2.4 + seed, q = Math.sqrt((i + 0.5) / N), d = R * 0.6 * q * (0.25 + 0.75 * out), s = R * (0.5 - 0.17 * q) * (0.4 + 0.85 * S(0, 0.1, t)) * f ** 0.65; G.fire.put(x + Math.cos(w) * d, y + R * 0.14 + R * 0.62 * out * (1.05 - q) + s * 0.2, z + Math.sin(w) * d * 0.8, s, s, 1, LEAN, 0, i * 1.7 + seed, t < 0.16 ? 0xffffff : 0xffd2a0); } }
    if (t < 0.5) for (let i = 0; i < N; i++) { const w = i * TAU / N + seed, s = R * (0.42 + 0.4 * rnd(i + seed)) * Math.sin(PI * C01(t / 0.5) ** 0.55); G.lick.put(x + Math.cos(w) * R * 0.5 * out, y, z + Math.sin(w) * R * 0.5 * out, s * 0.62, s * 1.5, 1, LEAN, 0, -Math.cos(w) * 0.95); }
    for (let i = 0, n = Math.round(9 * big); i < n; i++) { const w = i * 2.4 + seed * 3, b = 0.04 + 0.2 * rnd(i + 4), v = C01((t - b) / (1.62 - b)); if (v <= 0) continue; const d = R * (0.12 + 0.42 * rnd(i + 8)) * (0.6 + 0.6 * v), s = R * (0.2 + 0.36 * v ** 0.6); this.puff(x + Math.cos(w) * d, y + R * (0.2 + (0.5 + 0.75 * rnd(i)) * (1 - (1 - v) ** 2)), z + Math.sin(w) * d * 0.7 - 0.2, s, 0.92 * (1 - S(0.35, 1, v)), i % 3 ? SOOT : ASH, w); }
    for (let i = 0, n = Math.round(12 * big); i < n; i++) { const w = i * TAU / n + rnd(i), v = 1 - (1 - C01(t / 1.1)) ** 3, d = R * (0.4 + 0.8 * v), s = R * (0.15 + 0.17 * v); this.puff(x + Math.cos(w) * d, y + s * 0.5 + R * 0.05 * v, z + Math.sin(w) * d, s, 0.55 * (1 - S(0.3, 1.2, t)), i % 2 ? DUST : 0x8b8178, i, G.low); }
    for (let i = 0, n = Math.round(9 * big); i < n; i++) { const w = i * 2.4 + seed, sp = R * (1.1 + 1.3 * rnd(i + seed)), up = R * (2 + 1.6 * rnd(i + 3)), h = up * t - R * 3.6 * t * t, s = R * (0.035 + 0.05 * rnd(i + 5)) * (1 - S(1.1, 1.6, t)); G.rock.put(x + Math.cos(w) * sp * Math.min(t, 0.9), y + Math.max(s * 0.5, h), z + Math.sin(w) * sp * Math.min(t, 0.9), s, s, s, h > 0 ? t * 9 + i : i, i, t * 6, i % 3 ? 0x4a403b : 0x9c8f84); }
    if (t < 0.55) for (let i = 0, n = Math.round(14 * big); i < n; i++) { const w = i * 2.4 + 1 + seed, sp = R * (1.6 + 2 * rnd(i + seed)), up = R * (1.6 + 2.6 * rnd(i + 6)), g = R * 7, X = x + Math.cos(w) * sp * t, Y = y + 1 + up * t - g * t * t, Z = z + Math.sin(w) * sp * t, q = 0.05; if (Y > y) this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (up - 2 * g * t) * q, Z + Math.sin(w) * sp * q, Math.max(0.35, R * 0.035) * (1.3 - 2 * t), i % 3 ? 0xffc060 : 0xffffff); }
  }
  /** 떨어질 자리: 바깥에서 오므라드는 고리와 검은 그림자. v 가 1 이면 닿는다 */
  private omen(x: number, y: number, z: number, R: number, v: number, c: number): void { if (v <= 0 || v >= 1) return; const G = this.G; G.burn.put(x, y + 0.2, z, R * (0.3 + 0.35 * v), 1, R * (0.3 + 0.35 * v), 0, 0, 0, 0x120a08); this.flat(G.ringlet, x, y + 0.42, z, R * (1.35 - 0.95 * v), mixHex(0, c, 0.35 + 0.65 * v)); this.flat(G.pool, x, y + 0.3, z, R * 0.8, mixHex(0, c, 0.5 * v)); }

  update(a: ArenaState, real: number): void {
    this.a = a; const now = a.b.time, dt = Math.min(0.1, Math.max(0, real - this.last)); this.last = real; if (!this.kit && !a.heroes.some((h) => h.def.key === 'aster' || h.def.key === 'rien')) return; FLAME_TIME.value = real % 600;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.orbits) { if (!inView(a, p) && !this.near(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real, dt); }
    for (const u of a.b.units) if (u.hp > 0 && a.info.get(u.uid)?.echo) this.marked(a, u, now, real); for (const p of a.b.projectiles) this.shot(p, real);
    for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  private near(p: Orbit): boolean { const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Orbit): Show {
    switch (p.kind) { case 'watch': return this.watch(p); case 'salvo': return this.salvo(p); case 'shock': return this.shock(p); case 'supply': return this.supply(p); case 'guns': return this.guns(p); case 'burst': return this.burst(p); case 'shroud': return this.shroud(p); case 'double': return this.twin(p); case 'choir': return this.choir(p); case 'peal': return this.pealAt(p); case 'swap': return this.swap(p); }
  }

  /* ───────────── 평타 ───────────── */

  /** 아스테르의 탄은 희게 단 불줄기, 리엔의 탄은 앞으로 나아가는 소리 고리. 원작의 탄 그림 대신 여기서 그린다 */
  takes(p: ProjectileState): boolean { if (p.impacted || !this.a || !this.kit) return false; const u = unitOf(this.a, p.ownerUid), k = u ? heroOf(this.a, u)?.def.key : undefined; return k === 'aster' || k === 'rien'; }
  private shot(p: ProjectileState, real: number): void {
    if (!this.takes(p)) return; const u = unitOf(this.a, p.ownerUid)!, U = this.st.unit, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y) + 7, w = Math.atan2(p.target.y - p.pos.y, p.target.x - p.pos.x), cx = Math.cos(w), cz = Math.sin(w);
    if (heroOf(this.a, u)!.def.key === 'aster') { this.seg(x - cx * 13, y + 0.2, z - cz * 13, x, y, z, 1.9, 0x2a1208, this.G.ink); this.seg(x - cx * 12, y + 0.2, z - cz * 12, x + cx, y, z + cz, 1.3, 0xff7a24); this.seg(x - cx * 7, y + 0.1, z - cz * 7, x + cx * 1.6, y, z + cz * 1.6, 0.7, 0xffffff); this.orb(x, y, z + 0.3, 1.9, 0xffb868); return; }
    const c = this.hue(p.side, VIOLET, FOE_WAVE); for (let i = 0; i < 3; i++) { const b = i * 2.6, s = 2.7 - i * 0.55 + 0.25 * Math.sin(real * 30 + i); this.G.peal.put(x - cx * b, y, z - cz * b, s, s, 1 - i * 0.28, 0, PI / 2 - w, 0, c); } this.seg(x - cx * 10, y, z - cz * 10, x, y, z, 1.7, NIGHT, this.G.ink); this.seg(x - cx * 8, y, z - cz * 8, x + cx, y, z + cz, 0.7, PALE); this.orb(x, y, z + 0.3, 1.5, c);
  }

  /* ───────────── 아스테르 ───────────── */

  private watch(p: Orbit): Show {
    const U = this.st.unit, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, EMBER), R = p.r * U;
    return { live: true, draw: (now) => { const t = now - p.at; if (p.gone && p.gone < p.at) return; this.omen(x, y, z, R * 0.8, (t + WATCH.late) / WATCH.late, c); this.round(x - 9, y + 44, z - 18, x, y + 1, z, (t + WATCH.late) / WATCH.late, 0.95, p.id); this.boom(x, y, z, R * 0.62, t, p.id % 13, 0.62); }, dispose: () => { /* 따로 지은 것이 없다 */ } };
  }
  /** 함포 일제사: 표적을 짚자 조준 고리가 뜨고, 다섯 발이 잇달아 꽂힌다 */
  private salvo(p: Orbit): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, EMBER), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), d = this.decal(p.pos, p.r, [[G.murk, veil(0x1c0d08)], [G.aim, light(c, 0, 3.4)], [G.rim, light(HOT, 0, 2.4)]]);
    return { live: true, draw: (now, real) => {
      const t = now - p.born, end = p.until - p.born, k = S(0.05, SALVO.mark, t) * (1 - S(end - 0.1, end + 0.35, t)) * (p.gone ? 1 - S(0, 0.3, now - p.gone) : 1), lock = S(0.1, SALVO.mark, t); d.on(0, 0.5 * k, 1.1); d.on(1, 0.95 * k, 1.35 - 0.35 * lock, (1 - lock) * 1.6 + real * 0.15); d.on(2, 0.7 * k * (0.75 + 0.25 * Math.sin(real * 14)), 1);
      // 함선이 자리를 재는 가는 빛
      if (t > 0.2 && t < SALVO.late + 0.1 && !p.gone) { const v = S(0.2, SALVO.mark, t) * (1 - S(SALVO.late - 0.15, SALVO.late + 0.1, t)); this.seg(x - 12, y + 62, z - 24, x, y + 0.6, z, 0.9 * v, c); this.seg(x - 12, y + 62, z - 24, x, y + 0.6, z, 0.35 * v, 0xffffff); this.orb(x, y + 0.8, z, 3 * v, c); }
      p.spots.forEach((q, i) => { const land = t - SALVO.late - i * SALVO.every; if (p.gone && p.at + i * SALVO.every > p.gone) return; const X = q.x * U, Z = q.y * U, Y = this.y(q.x, q.y); if (land < 0) this.omen(X, Y, Z, SALVO.r * U * 0.85, 1 + land / 0.6, c); this.round(X - 12 - i, Y + 60, Z - 24, X, Y + 1, Z, 1 + land / FALL, 1.35, i + p.id); this.boom(X, Y, Z, SALVO.r * U * 0.82, land, p.id % 7 + i * 5, 0.95); });
    }, dispose: () => d.dispose() };
  }
  /** 충격 포탄: 커다란 그림자가 짙어지고 무거운 한 발이 땅을 깨뜨린다 */
  private shock(p: Orbit): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, EMBER), R = p.r * U, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), crack = rift(0xff8a2a, p.id % 9), d = this.decal(p.pos, p.r, [[G.murk, veil(0x140907)], [G.pond, crack], [G.aim, light(c, 0, 3.4)], [G.rim, light(p.side === 'player' ? c : 0xffd8cc, 0, 3.4)], [G.hoop, light(0xffe6b8, 0, 2.8)]]);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, w = now - p.born, off = p.gone && p.gone < p.at, k = S(0, 0.2, w) * (off ? 1 - S(0, 0.3, now - p.gone) : 1), pre = t < 0 ? 1 : 1 - S(0, 0.12, t), v = C01(w / SHOCK.late); d.on(0, (t < 0 ? 0.6 + 0.25 * v : 0.75 * (1 - S(0.9, 1.7, t))) * k, t < 0 ? 1.15 - 0.3 * v : 1); d.on(1, 1, 1); crack.uniforms.uA.value = off || t < 0 ? 0 : 1 - S(1, 1.75, t); crack.uniforms.uG.value = 0.35 + 0.75 * S(0, 0.1, t); crack.uniforms.uH.value = 1 - S(0.15, 1.2, t);
      d.on(2, 0.95 * k * pre, 1.02, real * 0.35); d.on(3, 0.95 * k * pre, 1.5 - 1.1 * v ** 1.5); const e = C01(t / 0.45); d.on(4, off || t < 0 ? 0 : 0.95 * (1 - e) ** 1.2, 0.1 + 1.25 * (1 - (1 - e) ** 2.5)); if (off) return;
      if (t < 0) { this.seg(x - 9, y + 66, z - 20, x, y + 0.6, z, (0.5 + 0.8 * v) * S(0.1, SHOCK.call, w), c); this.round(x - 9, y + 66, z - 20, x, y + 1, z, 1 + t / 0.5, 3.1, p.id); return; }
      this.boom(x, y, z, R * 0.92, t, p.id % 7, 1.7); if (t < 1) for (let i = 0; i < 16; i++) { const a = i * TAU / 16, o = R * (0.25 + 1.0 * (1 - (1 - t) ** 3)), s = R * (0.13 + 0.13 * t); this.puff(x + Math.cos(a) * o, y + s * 0.6, z + Math.sin(a) * o, s, 0.85 * (1 - t), i % 2 ? 0xa3978a : 0x5e534b, i, G.low); }
      if (t < 0.7) for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.3, h = R * (0.5 + 0.35 * rnd(i)) * Math.sin(PI * C01(t / 0.7) ** 0.6), o = R * 0.34; this.puff(x + Math.cos(a) * o * (1 + t), y + h * 0.75, z + Math.sin(a) * o * (1 + t), R * 0.14 * (1 + t), 0.9 * (1 - t / 0.7), i % 2 ? 0x3a2e28 : 0x8e8074, a); }
    }, dispose: () => d.dispose() };
  }
  /** 함선 보급: 드론 셋이 내려와 맴돌며 금빛 수리 빛을 비춘다 */
  private supply(p: Orbit): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, LAMP), R = p.r * U, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), d = this.decal(p.pos, p.r, [[G.murk, veil(0x2a1408)], [G.pond, light(c, 0, 1.3)], [G.rim, light(c, 0, 3)], [G.aim, light(c, 0, 1.6)]]), D = [0, 1, 2].map(() => { const q = repairDrone(p.side === 'player' ? 0xffb35c : FOE, M * 1.75); this.root.add(q.root); return q; });
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.until), k = S(-0.3, 0.2, t) * (1 - S(0, 0.45, e)), beat = t < 0 || e > 0 ? 0 : Math.max(0, 1 - fr(t / SUPPLY.every) * 1.8); d.on(0, 0.42 * k, 1.05); d.on(1, (0.3 + 0.3 * beat) * k); d.on(2, 0.85 * k, 1); d.on(3, 0.35 * k, 0.8, -real * 0.3);
      if (beat > 0) this.flat(G.wave, x, y + 0.45, z, R * (0.2 + 0.8 * (1 - beat ** 2)), mixHex(0, c, 0.7 * beat * k));
      D.forEach((q, i) => { const w = i * TAU / 3 + real * 0.9, o = R * 0.62, X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o, Y = this.y(X / U, Z / U); q.root.position.set(X, Y, Z); q.root.rotation.y = -w; q.update(real + i, S(-0.35 + i * 0.08, 0.35 + i * 0.08, t), S(0.2, 0.6, t), S(0, 0.7, e)); const s = 1 - S(-0.1, 0.4, t); if (s > 0 && t > -0.4) this.seg(X - 3, Y + 60, Z - 8, X, Y + 8 + 30 * s, Z, 1.1 * s, c); });
      for (const h of p.hits) { const v = (now - h.at) / 0.85; if (v < 0 || v > 1) continue; const X = h.x * U, Z = h.y * U, Y = this.y(h.x, h.y), g = Math.floor(rnd(h.x) * 3) % 3, w = g * TAU / 3 + real * 0.9; if (v < 0.4) { this.seg(x + Math.cos(w) * R * 0.62, Y + 12.5, z + Math.sin(w) * R * 0.62, X, Y + 6, Z, 1.1 * (1 - v / 0.4), c); this.orb(X, Y + 6, Z + 1, 3.4 * (1 - v / 0.4), c); } for (let i = 0; i < 9; i++) { const a = i * 2.4, u = C01(v * 1.25 - rnd(i) * 0.25); this.orb(X + Math.cos(a) * 4, Y + 1 + 10 * u, Z + Math.sin(a) * 3.4 + 0.6, 0.85 * Math.sin(PI * u), i % 2 ? c : HOT); } }
      if (k > 0.02) for (let i = 0; i < 14; i++) { const v = fr(real * 0.45 + rnd(i)), a = i * 2.4, o = R * 0.92 * Math.sqrt(rnd(i + 5)); G.spark.put(x + Math.cos(a) * o, y + 1 + 8 * v, z + Math.sin(a) * o, 3.4 * k * Math.sin(PI * v), 0.6, 1, LEAN, 0, PI / 2, i % 3 ? c : HOT); }
    }, dispose: () => { d.dispose(); for (const q of D) q.dispose(); } };
  }
  /** 트와일라잇 포격: 전함이 위쪽 하늘에 떠서 쏟아붓고, 주포로 마무리한다. 배는 자리보다 위쪽에 띄워 싸움터를 가리지 않는다 */
  private guns(p: Orbit): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, EMBER), R = p.r * U, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), crack = rift(0xff7a1e, p.id % 9), d = this.decal(p.pos, p.r, [[G.murk, veil(0x160a0c)], [G.pond, crack], [G.aim, light(c, 0, 3)], [G.rim, light(p.side === 'player' ? c : 0xffd8cc, 0, 3.4)], [G.hoop, light(0xffe6b8, 0, 3)]]), ship = warship(p.side === 'player' ? 0xff9a50 : FOE, M * SHIP.k), pole = new THREE.Mesh(G.pole, light(0xffb050, 0, 2.6)), way = p.pos.x >= p.from.x ? 1 : -1; ship.root.position.set(x, y + SHIP.y, z - SHIP.back); ship.root.rotation.y = way * PI / 2; pole.renderOrder = 9; pole.frustumCulled = false; this.root.add(ship.root, pole);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, w = now - p.born, end = p.gone ? p.gone - p.at : GUNS.sec, e = t - end, off = !!p.gone, k = S(0.1, GUNS.call, w) * (1 - S(off ? 0 : 0.25, off ? 0.4 : 1.5, e)), last = off ? -1 : t - GUNS.sec, load = off ? 0 : C01((t - GUNS.sec + 1.5) / 1.5);
      ship.update(real, S(GUNS.call, GUNS.late - 0.1, w), t > -0.1 && e < 0 ? 1 : 0, S(off ? 0 : 0.7, off ? 1.2 : 1.75, e), last < 0 ? load * 0.8 : last < 0.4 ? 0.8 + 0.5 * last : 0);
      d.on(0, (0.55 + 0.1 * Math.sin(real * 3)) * k, 1.12); d.on(1, 1, 1); crack.uniforms.uA.value = last < 0 ? 0 : 1 - S(1, 1.7, last); crack.uniforms.uG.value = 0.4 + 0.7 * S(0, 0.12, last); crack.uniforms.uH.value = 1 - S(0.2, 1.3, last); d.on(2, 0.7 * k * (last < 0 ? 1 : 0), 1.0 - 0.02 * Math.sin(real * 6), real * 0.12); d.on(3, 0.95 * k * (last < 0 ? 0.7 + 0.3 * Math.sin(real * (6 + 10 * load)) : 0), load > 0 && last < 0 ? 1 - 0.5 * load ** 2 : 1); const f = C01(last / 0.55); d.on(4, last < 0 ? 0 : 0.95 * (1 - f) ** 1.2, 0.08 + 1.3 * (1 - (1 - f) ** 2.5));
      // 전함에서 떨어지는 포탄들
      p.spots.forEach((q, i) => { const land = t - i * GUNS.sec / GUNS.n; if (off && i * GUNS.sec / GUNS.n > end || land > 1.7) return; const X = q.x * U, Z = q.y * U, Y = this.y(q.x, q.y), gx = x + way * (i % 6 - 2.5) * 4.8, gy = y + SHIP.y - 3, gz = z - SHIP.back + (i % 2 ? 4 : 1); if (land < 0) this.omen(X, Y, Z, GUNS.r * U * 0.8, 1 + land / GUNS.lead, c); const v = 1 + land / 0.46; if (v > 0 && v < 0.35) { const m = 1 - v / 0.35; G.fire.put(gx, gy, gz + 1, 3.2 * m, 3.2 * m, 1, LEAN, 0, i, 0xffffff); this.orb(gx, gy, gz + 1.5, 5 * m, 0xffb050); this.puff(gx, gy - 1, gz, 2 + 3 * (1 - m), 0.6 * m, 0x3a302a, i); } this.round(gx, gy, gz, X, Y + 1, Z, v, 1.55, i); this.boom(X, Y, Z, GUNS.r * U * 1.02, land, i * 3 + p.id % 5, this.lite ? 0.6 : 0.85); });
      // 이미 맞은 자리는 그을린 채 남고 잠깐 불이 붙어 있다
      if (!off && last < 0.3) p.spots.forEach((q, i) => { const land = t - i * GUNS.sec / GUNS.n; if (land < 0.4) return; const X = q.x * U, Z = q.y * U, Y = this.y(q.x, q.y); if (land > 1.7) G.burn.put(X, Y + 0.22, Z, GUNS.r * U * 0.72, 1, GUNS.r * U * 0.72, 0, i * 3 + p.id % 5, 0, SOOT); if (land < 2.4) for (let j = 0; j < 4; j++) { const a = j * 2.4 + i, o = GUNS.r * U * 0.42 * rnd(i + j), l = (3 + 3 * rnd(j + i * 2)) * S(0.4, 0.7, land) * (1 - S(1.5, 2.4, land)); G.lick.put(X + Math.cos(a) * o, Y + 0.2, Z + Math.sin(a) * o, l * 0.6, l, 1, LEAN, 0, 0); } });
      // 주포: 배 밑에 빛이 모이고, 굵은 빛기둥이 자리를 꿰뚫는다
      const bx = x, by = y + SHIP.y - 5.5, bz = z - SHIP.back; if (load > 0 && last < 0) { for (let i = 0; i < 10; i++) { const v = fr(real * 1.8 + i / 10), a = i * 2.4 + real, o = 15 * (1 - v) * load; this.seg(bx + Math.cos(a) * (o + 3), by + Math.sin(a) * (o + 3) * 0.7, bz + 1, bx + Math.cos(a) * o, by + Math.sin(a) * o * 0.7, bz + 1, 0.9 * v * load, i % 2 ? 0xffb050 : 0xffffff); } this.orb(bx, by, bz + 1.5, 7 * load, 0xff9a3a); this.orb(bx, by, bz + 2, 3.4 * load, 0xffffff); this.seg(bx, by, bz, x, y + 0.6, z, 0.5 + 0.7 * load, c); }
      const s = last < 0 ? 0 : (1 - S(0.12, 0.5, last)) * S(0, 0.03, last); (pole.material as THREE.MeshBasicMaterial).opacity = 0.75 * s; pole.visible = s > 0.01; if (pole.visible) { pole.position.set(x, y, z); pole.scale.set(R * 0.36 * (0.6 + 0.4 * s), SHIP.y * 1.1, R * 0.36 * (0.6 + 0.4 * s)); this.seg(bx, by, bz, x, y, z, 12 * s, 0xff8a2a); this.seg(bx, by, bz, x, y, z, 6 * s, 0xffffff); }
      if (last >= 0) { this.boom(x, y, z, R * 0.72, last, 3, this.lite ? 1.6 : 2.6); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.4, o = R * 0.62; this.boom(x + Math.cos(a) * o, y, z + Math.sin(a) * o, R * 0.27, last - 0.06 - 0.05 * i, i * 5, 0.5); } if (last < 1.6) for (let i = 0; i < 20; i++) { const a = i * 2.4, o = R * 0.8 * Math.sqrt(rnd(i + 2)), l = (4 + 5 * rnd(i)) * S(0.1, 0.35, last) * (1 - S(0.8, 1.6, last)); G.lick.put(x + Math.cos(a) * o, y + 0.2, z + Math.sin(a) * o, l * 0.55, l, 1, LEAN, 0, 0); } }
      // 하늘을 물들이는 노을빛 먼지와 배의 그림자
      if (k > 0.02 && last < 0) for (let i = 0; i < 12; i++) { const v = fr(real * 0.25 + rnd(i)), a = i * 2.4, o = R * (0.5 + 0.5 * rnd(i + 3)); this.puff(x + Math.cos(a) * o, y + 1.5 + 5 * v, z + Math.sin(a) * o, 4 + 4 * v, 0.34 * k * Math.sin(PI * v), i % 2 ? 0x3a2420 : 0x6e5348, a, G.low); }
    }, dispose: () => { d.dispose(); ship.dispose(); pole.removeFromParent(); (pole.material as THREE.Material).dispose(); } };
  }

  /* ───────────── 리엔 ───────────── */

  /** 땅에서 퍼지는 소리 고리 셋. 짙은 그늘 고리를 밑에 깔아 눈밭에서도 읽힌다 */
  private chant(x: number, y: number, z: number, R: number, t: number, sec: number, c: number, k = 1): void {
    for (let i = 0; i < 3; i++) { const v = C01((t - i * 0.1) / sec); if (v <= 0 || v >= 1) continue; const r = R * (0.12 + 0.9 * (1 - (1 - v) ** 2.2)), f = (1 - v) ** 1.1 * (1 - i * 0.25) * k; this.G.peal.put(x, y + 0.6 + i * 0.3, z, r * 1.13, r * 1.13, f, -PI / 2, 0, i + t, i % 2 ? MAUVE : c); this.flat(this.G.ringlet, x, y + 0.5, z, r, mixHex(0, i ? c : PALE, f)); }
  }
  /** 소리에 찢긴 조각과 보랏빛 안개 */
  private shiver(x: number, y: number, z: number, k: number, t: number, seed: number, c: number, n = 10): void {
    if (t < 0 || t > 0.6) return; const v = t / 0.6; if (t < 0.12) this.orb(x, y, z + 0.5, 5 * k * (1 - t / 0.12), PALE);
    for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, o = (1.5 + 10 * (1 - (1 - v) ** 2) * (0.5 + rnd(i + seed))) * k, X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o * 0.9, Y = y + (rnd(i + 3) - 0.4) * 5 * k * v; this.seg(X, Y, Z, X + Math.cos(w) * 3 * k * (1 - v), Y, Z + Math.sin(w) * 3 * k * (1 - v), 1.4 * k * (1 - v), NIGHT, this.G.ink); this.seg(X, Y + 0.1, Z, X + Math.cos(w) * 2.6 * k * (1 - v), Y + 0.1, Z + Math.sin(w) * 2.6 * k * (1 - v), 0.75 * k * (1 - v), i % 3 ? c : PALE); }
    for (let i = 0; i < 4; i++) { const w = i * 1.7 + seed, o = 3.5 * k * v; this.puff(x + Math.cos(w) * o, y + 1.5 * v, z + Math.sin(w) * o, (2 + 3 * v) * k, 0.6 * (1 - v), i % 2 ? 0x2a1560 : 0x6a48c0, w); }
  }
  /** 잔향 폭발: 흩어진 소리가 가운데로 모였다가 겹겹이 터진다 */
  private burst(p: Orbit): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, VIOLET, FOE_WAVE), R = p.r * U, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), m = resonance(c, p.id % 17), d = this.decal(p.pos, p.r, [[G.murk, veil(NIGHT)], [G.pond, m], [G.rim, light(c, 0, 3)]]);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, w = C01((now - p.born) / 0.4), off = p.gone && p.gone < p.at, k = off ? 1 - S(0, 0.25, now - p.gone) : 1 - S(0.35, 1.0, t); m.uniforms.uT.value = t < 0 ? -real * 3 : real * 3; m.uniforms.uA.value = k * S(0, 0.15, now - p.born); m.uniforms.uG.value = 1; m.uniforms.uP.value = t < 0 ? w : 1 - S(0, 0.5, t); m.uniforms.uR.value = t < 0 ? 1 - w * 0.95 : 0.05 + 1.1 * (1 - (1 - C01(t / 0.45)) ** 2); m.uniforms.uB.value = 0.72; d.on(0, 0.7 * k * S(0, 0.2, now - p.born), 1.12); d.on(1, 1, 1); d.on(2, 0.9 * k, 1); if (off) return;
      if (t < 0) { for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + w, o = R * (1 - w * (0.7 + 0.3 * rnd(i))), h = y + 1.5 + 4 * w * rnd(i + 2); this.seg(x + Math.cos(a) * (o + 5), h, z + Math.sin(a) * (o + 5), x + Math.cos(a) * o, h, z + Math.sin(a) * o, 0.8 * w, i % 3 ? c : PALE); } for (let i = 0; i < 2; i++) G.peal.put(x, y + 6, z, R * 0.6 * (1.1 - w) + 1 + i * 2, R * 0.6 * (1.1 - w) + 1 + i * 2, 0.8 * w, LEAN, 0, real * 2 + i, c); this.orb(x, y + 6, z + 1, 5 * w, c); return; }
      const n = 1 + 0.18 * p.main; this.chant(x, y, z, R * 1.05, t, 0.55, c); for (let i = 0; i < 4; i++) { const v = C01((t - i * 0.07) / 0.45); if (v > 0 && v < 1) { const r = R * (0.15 + 0.72 * (1 - (1 - v) ** 2)) * n * (1 - i * 0.1); G.peal.put(x, y + 6, z + i * 0.1, r, r, (1 - v) ** 1.2, LEAN, 0, i * 1.3, i % 2 ? MAUVE : c); } }
      if (t < 0.16) { const f = 1 - t / 0.16; this.orb(x, y + 5, z + 1, R * 0.75 * f + 3, 0xffffff); G.glow.put(x, y + 5, z + 0.8, R * 1.6, R, 1, LEAN, 0, 0, mixHex(0, c, f)); for (let i = 0; i < 5; i++) G.spark.put(x, y + 5, z + 1.2, R * 2.4 * f, 1.4, 1, LEAN, 0, i * PI / 5 + 0.2, PALE); }
      this.shiver(x, y + 5, z, R / 11 * n, t, p.id % 11, c, 22); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, v = C01(t / 0.9), o = R * (0.3 + 0.75 * (1 - (1 - v) ** 2)); this.puff(x + Math.cos(a) * o, y + 1.6 + 2 * v, z + Math.sin(a) * o, 3.4 + 3.4 * v, 0.7 * (1 - v), i % 2 ? 0x24104f : 0x7450c8, a, G.low); } for (const h of p.hits) this.shiver(h.x * U, this.y(h.x, h.y) + 6, h.y * U, 0.75, now - h.at - 0.05, h.x, c, 9);
    }, dispose: () => d.dispose() };
  }
  /** 메아리 장막: 땅 위로 울림이 서리고, 낮은 고리들이 떨며 오르내린다 */
  private shroud(p: Orbit): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, VIOLET, FOE_WAVE), R = p.r * U, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), m = resonance(c, p.id % 17), d = this.decal(p.pos, p.r, [[G.murk, veil(NIGHT)], [G.pond, m], [G.rim, light(c, 0, 2.6)]]);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.until), k = S(-0.35, 0.15, t) * (1 - S(0, 0.5, e)), run = t < 0 || e > 0 ? 0 : fr(t / SHROUD.every), full = Math.floor(t / SHROUD.every) % 2 === 0, beat = t < 0 || e > 0 ? 0 : (1 - run) ** 1.5 * (full ? 1 : 0.5); m.uniforms.uT.value = real; m.uniforms.uA.value = k; m.uniforms.uG.value = 0.15 + 0.85 * S(-0.35, 0.3, t); m.uniforms.uP.value = beat; m.uniforms.uR.value = run * 1.1; m.uniforms.uB.value = 0.66; d.on(0, 0.62 * k, 1.1); d.on(1, 1, 1); d.on(2, 0.75 * k, 1); if (k < 0.02) return;
      for (let i = 0; i < 4; i++) { const v = fr(real * 0.5 + i / 4), r = R * (0.98 - 0.16 * v); G.peal.put(x, y + 1 + 7.5 * v, z, r, r, 0.5 * k * Math.sin(PI * v), -PI / 2, 0, i + real * 0.3, i % 2 ? MAUVE : c); } if (t > 0 && e < 0 && full) this.chant(x, y, z, R, run * SHROUD.every, 0.5, c, 0.7 * k);
      for (let i = 0; i < 16; i++) { const v = fr(real * 0.35 + rnd(i)), a = i * 2.4 + real * 0.25, o = R * (0.3 + 0.66 * rnd(i + 3)); this.puff(x + Math.cos(a) * o, y + 1.2 + 3.5 * v, z + Math.sin(a) * o, 3.4 + 3 * v, 0.5 * k * Math.sin(PI * v), i % 3 ? 0x24104f : 0x8464d4, a, G.low); } for (const h of p.hits) this.shiver(h.x * U, this.y(h.x, h.y) + 5, h.y * U, 0.5, now - h.at, h.x, c, 6);
    }, dispose: () => d.dispose() };
  }
  /** 두고 온 분신: 리엔이 때리면 조금 늦게 같은 손짓을 한다 */
  private twin(p: Orbit): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, VIOLET, FOE_WAVE), g = double(c, M * 1.02), m = resonance(c, p.id % 17), d = this.decal(p.pos, 60, [[G.murk, veil(NIGHT)], [G.pond, m]]), far = p.side === 'player' ? this.decal(p.pos, p.r, [[G.rim, light(c, 0, 1.4)]]) : null; this.root.add(g.root); let hit = -9, yaw = p.dir;
    return { live: true, draw: (now, real, dt) => {
      const t = now - p.at, e = now - (p.gone || p.until), h = this.a.heroes[p.hero], k = S(-0.05, 0.3, t) * (1 - S(0, 0.6, e)), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), next = h.orbit.peals.find((s) => s.twin); if (next) { hit = next.at; const v = unitOf(this.a, next.target); if (v) yaw = Math.atan2(v.pos.y - p.pos.y, v.pos.x - p.pos.x); } const s = now < hit ? 0.45 * (1 - (hit - now) / DOUBLE.lag) : C01(0.45 + (now - hit) / 0.6);
      const turn = Math.atan2(Math.sin(PI / 2 - yaw - g.root.rotation.y), Math.cos(PI / 2 - yaw - g.root.rotation.y)); g.root.rotation.y += turn * (t < 0.1 ? 1 : Math.min(1, dt * 14)); g.root.position.set(x, y, z); g.update(real, 0.92 * S(0, 0.35, t), S(0, 0.6, e), 0, 0, s, 0);
      d.move(p.pos); m.uniforms.uT.value = real; m.uniforms.uA.value = 0.8 * k; m.uniforms.uG.value = 1; m.uniforms.uP.value = 0.25; m.uniforms.uB.value = 0.6; d.on(0, 0.6 * k, 1); d.on(1, 1, 0.75); if (far) { far.move(p.pos); far.on(0, 0.3 * k * (h.me ? 1 : 0), 1); }
      if (t > -0.1 && t < 0.7) { this.chant(x, y, z, 15, t + 0.1, 0.55, c); const u = bodyOf(this.a, h); if (u && t < 0.4 && t > 0) for (let i = 0; i < 5; i++) G.peal.put(x, y + 2 + i * 2.2, z + 0.3, 4 + 9 * t, 4 + 9 * t, (1 - t / 0.4) * 0.8, LEAN, 0, i, i % 2 ? MAUVE : c); }
      if (e > 0 && e < 0.6) this.shiver(x, y + 6, z, 0.9, e, p.id, c, 10); const left = p.until - now; if (!p.gone && left > 0 && left < 2) this.flat(G.ringlet, x, y + 0.5, z, 8 * left / 2 + 1, mixHex(0, c, 0.6)); if (k > 0.1) for (let i = 0; i < 4; i++) { const v = fr(real * 0.5 + i / 4), a = i * 2.4 + real; this.puff(x + Math.cos(a) * 3.4, y + 1 + 3 * v, z + Math.sin(a) * 3, 2 + 2 * v, 0.4 * k * Math.sin(PI * v), 0x4a2c9a, a, G.low); }
    }, dispose: () => { g.dispose(); d.dispose(); far?.dispose(); } };
  }
  /** 자리 바꾸기: 두 자리에서 몸이 소리로 풀리고, 그 사이를 잔상이 가로지른다 */
  private swap(p: Orbit): Show {
    const U = this.st.unit, c = this.hue(p.side, VIOLET, FOE_WAVE), A = p.from, B = p.pos, L = Array.from({ length: this.lite ? 2 : 4 }, () => double(c, M * 1.02)); for (const g of L) this.root.add(g.root);
    return { live: true, draw: (now, real) => {
      const t = now - p.born, ax = A.x * U, az = A.y * U, bx = B.x * U, bz = B.y * U, ay = this.y(A.x, A.y), by = this.y(B.x, B.y); this.chant(ax, ay, az, 17, t, 0.55, c); this.chant(bx, by, bz, 20, t, 0.6, c); this.shiver(ax, ay + 6, az, 0.9, t, 3, c, 10); this.shiver(bx, by + 6, bz, 1.1, t, 7, c, 12);
      L.forEach((g, i) => { const v = (i + 1) / (L.length + 1), s = C01((t - v * 0.12) / 0.4), X = mix(ax, bx, v), Z = mix(az, bz, v); g.root.position.set(X, this.y(X / U, Z / U), Z); g.root.rotation.y = PI / 2 - p.dir; g.update(real, 0.7 * S(0, 0.04, t - v * 0.12), s, v * 9, 1, 0, 0); }); if (t < 0.35) { const f = 1 - t / 0.35; for (let i = -1; i < 2; i++) { this.seg(ax, ay + 6 + i * 3, az, bx, by + 6 + i * 3, bz, 2.6 * f, NIGHT, this.G.ink); this.seg(ax, ay + 6 + i * 3, az, bx, by + 6 + i * 3, bz, 0.9 * f, i ? c : PALE); } }
    }, dispose: () => { for (const g of L) g.dispose(); } };
  }
  /** 천의 잔상: 다섯 분신이 넓게 둘러서서 노래하고, 1초마다 소리가 땅과 하늘을 한꺼번에 흔든다 */
  private choir(p: Orbit): Show {
    const G = this.G, U = this.st.unit, c = this.hue(p.side, VIOLET, FOE_WAVE), R = p.r * U, m = resonance(c, p.id % 17), d = this.decal(p.pos, p.r, [[G.murk, veil(NIGHT)], [G.pond, m], [G.rim, light(c, 0, 3)]]), L = Array.from({ length: CHOIR.n }, () => double(c, M * 1.06)); for (const g of L) this.root.add(g.root);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.until), k = S(-0.45, 0.1, t) * (1 - S(0, 0.6, e)), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), n = Math.floor(t / CHOIR.every), run = t < 0 || n > 5 || p.gone ? 1 : fr(t / CHOIR.every), beat = (1 - run) ** 1.6; d.move(p.pos); m.uniforms.uT.value = real; m.uniforms.uA.value = 0.74 * k; m.uniforms.uG.value = 0.1 + 0.9 * S(-0.45, 0.2, t); m.uniforms.uP.value = beat; m.uniforms.uR.value = run < 1 ? 1.15 * (1 - (1 - C01(run / 0.55)) ** 1.6) : 0; m.uniforms.uB.value = 0.5; d.on(0, 0.55 * k, 1.1); d.on(1, 1, 1); d.on(2, 0.9 * k, 1);
      L.forEach((g, i) => { const w = i * TAU / CHOIR.n - PI / 2 + PI / 5 + real * 0.12, o = CHOIR.ring * U * S(-0.1, 0.35, t), X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o; g.root.position.set(X, this.y(X / U, Z / U) + 0.8 * Math.sin(real * 2 + i), Z); g.root.rotation.y = PI / 2 - w; g.update(real + i * 1.7, 0.62 * S(-0.05 + i * 0.04, 0.35 + i * 0.04, t), S(0, 0.7, e), 0, 0, 0, 0.55 + 0.45 * beat); if (run < 0.35 && t > 0) { const v = run / 0.35; G.peal.put(X, this.y(X / U, Z / U) + 7, Z, 3 + 7 * v, 3 + 7 * v, 0.8 * (1 - v), LEAN, 0, i, i % 2 ? MAUVE : c); } });
      if (run < 1) { this.chant(x, y, z, R, run, 0.7, c, 0.55); if (run < 0.14) { const f = 1 - run / 0.14; G.glow.put(x, y + 4, z, R * 0.8, R * 0.5, 1, LEAN, 0, 0, mixHex(0, c, 0.7 * f)); } for (let i = 0; i < 24; i++) { const a = i * TAU / 24 + n, v = C01(run / 0.5), o = R * (0.2 + 0.8 * (1 - (1 - v) ** 2)); if (v < 1) this.seg(x + Math.cos(a) * (o - 6 * (1 - v)), y + 1.6, z + Math.sin(a) * (o - 6 * (1 - v)), x + Math.cos(a) * o, y + 1.6, z + Math.sin(a) * o, 1.1 * (1 - v), i % 3 ? c : PALE); } }
      // 처음 일어날 때 하늘로 솟는 큰 고리들
      if (t > -0.05 && t < 1.1) for (let i = 0; i < 6; i++) { const v = C01((t - i * 0.09) / 0.7); if (v > 0 && v < 1) G.peal.put(x, y + 2 + 30 * v, z, R * (0.55 - 0.05 * i) * (0.4 + 0.6 * v), R * (0.55 - 0.05 * i) * (0.4 + 0.6 * v), 0.85 * (1 - v), -PI / 2, 0, i, i % 2 ? MAUVE : c); }
      if (k > 0.02) for (let i = 0; i < 18; i++) { const v = fr(real * 0.3 + rnd(i)), a = i * 2.4 - real * 0.2, o = R * (0.55 + 0.45 * rnd(i + 3)); this.puff(x + Math.cos(a) * o, y + 1.4 + 4 * v, z + Math.sin(a) * o, 4 + 4 * v, 0.42 * k * Math.sin(PI * v), i % 3 ? 0x24104f : 0x7a58d0, a, G.low); } for (const h of p.hits) this.shiver(h.x * U, this.y(h.x, h.y) + 6, h.y * U, 0.7, now - h.at, h.x, c, 9);
    }, dispose: () => { d.dispose(); for (const g of L) g.dispose(); } };
  }
  /** 한 번 더 울린 타격: 때린 쪽에서 소리 한 줄기가 건너와 몸에서 겹고리로 터진다 */
  private pealAt(p: Orbit): Show {
    const U = this.st.unit, c = this.hue(p.side, VIOLET, FOE_WAVE), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y) + 6.5, ax = p.from.x * U, az = p.from.y * U, ay = this.y(p.from.x, p.from.y) + 7, k = p.n === 2 ? 1.15 : 0.8;
    return { live: true, draw: (now) => { const t = now - p.born; if (t > 0.6) return; if (t < 0.2) { const f = 1 - t / 0.2; this.seg(ax, ay, az, x, y, z, 2.2 * f * k, NIGHT, this.G.ink); this.seg(ax, ay, az, x, y, z, 0.9 * f * k, c); } for (let i = 0; i < 3; i++) { const v = C01((t - i * 0.06) / 0.34); if (v > 0 && v < 1) this.G.peal.put(x, y, z + 0.6 + i * 0.1, (2 + 7 * v) * k, (2 + 7 * v) * k, (1 - v) * 0.95, LEAN, 0, i, i % 2 ? MAUVE : c); } this.shiver(x, y, z, 0.6 * k, t, p.id, c, 8); }, dispose: () => { /* 따로 지은 것이 없다 */ } };
  }
  /** 몸에 남은 메아리: 겹마다 고리 하나가 다리 둘레를 떨며 돈다. 세 겹이면 밝게 두근거린다 */
  private marked(a: ArenaState, u: UnitState, now: number, real: number): void {
    const n = echoOf(a, u); if (!n || !seen(a, 'player', u) || guarded(a, u)) return; const s = a.info.get(u.uid)!.echo!, U = this.st.unit, x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), c = this.hue(u.side === 'enemy' ? 'player' : 'enemy', VIOLET, FOE_WAVE), r = Math.max(3, u.radius * U * (kindOf(a, u) === 'hero' ? 2 : 1.7)), full = n >= ECHO.max, fade = S(0, 0.8, s.at + ECHO.sec - now), beat = full ? 0.5 + 0.5 * Math.sin(real * 9) : 0;
    this.G.burn.put(x, y + 0.24, z, r * 1.25, 1, r * 1.25, 0, 0, 0, 0x1a0b45); for (let i = 0; i < n; i++) { const up = i === n - 1 ? S(0, 0.2, now - s.grew) : 1, R = r * (0.95 + 0.1 * i + 0.1 * beat) * (1.6 - 0.6 * up); this.G.peal.put(x, y + 0.9 + i * 1.9 + 0.25 * Math.sin(real * 5 + i), z, R, R, (0.55 + 0.2 * beat) * fade * up, -PI / 2, 0, real * (i % 2 ? 1.6 : -1.3) + i, full ? PALE : c); } if (full) this.flat(this.G.wave, x, y + 0.5, z, r * (0.9 + 0.5 * fr(real * 1.4)), mixHex(0, c, 0.8 * (1 - fr(real * 1.4)) * fade));
  }

  dispose(): void { for (const s of this.shows.values()) s.dispose(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.shows.clear(); this.kit = null; this.root.removeFromParent(); this.root.clear(); }
}
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), X1 = new THREE.Matrix4(), E1 = new THREE.Euler(), Q1 = new THREE.Quaternion(), EYE = new THREE.Vector3(0, 0.8, 0.6), FRONT = new THREE.Vector3(0, 0, 1);
/** 두 빛깔을 섞는다 (새 물건을 만들지 않는다) */
function mixHex(a: number, b: number, k: number): number { const q = C01(k), f = (s: number) => Math.round(mix((a >> s) & 255, (b >> s) & 255, q)) << s; return f(16) | f(8) | f(0); }

/** 이름표에 적을 메아리 */
export function orbitWord(a: ArenaState, u: UnitState): string { const n = heroOf(a, u) ? echoOf(a, u) : 0; return n ? `메아리 ${n}` : ''; }
