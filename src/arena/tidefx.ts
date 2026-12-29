/**
 * 린네아·마렌·마그나의 그림: 녹이는 숨결과 솟는 빙하, 얼음 성소와 성채, 물대포와 큰 물결, 샘과 소용돌이, 자기력선과 끌려가는 고철, 거대 자석.
 * 규칙은 tide.ts. 물보라·물방울·얼음 조각·고철은 종류마다 한 벌(Crowd)로 모아 그리고, 땅에 놓인 것은 처음 볼 때 한 번만 짓는다(Show).
 * 첫 전장은 주황빛이라 녹과 노란빛이 묻히고, 셋째 전장은 눈밭이라 얼음과 물이 묻힌다. 그래서 무엇이든 밑에 짙은 그늘을 깔고 가장자리를 어둡게 둘러 띄운다.
 */
import * as THREE from 'three';
import type { Side, UnitState } from '../engine/types';
import { Crowd, LEAN, dye, soot, stain, streak } from './elementsfx';
import { beam, hoop, light, pond, type FinaleStage } from './finale';
import { FLAME_TIME } from './flamefx';
import { inView } from './groundfx';
import { iceRampart, sanctum } from './hero/linnea';
import { bigMagnet, scrapChunk } from './hero/magna';
import { geyser, whirlpool } from './hero/maren';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, heroOf, seen, type ArenaState } from './rules';
import { BREATH, FIELD, LEDGER, LUMP, POLE, RAMPART, SPRING, THAW, TUG, WHIRL, sheltered, type Tide } from './tide';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
/** 1 m 를 판의 길이로 (키 1.83 m 영웅에 맞춘다) */
const M = 5.75;
const MINT = 0x8ff0dc, DEEP = 0x0b2f55, SEA = 0x38c8ff, WAVES = 0x1f98dc, FOAM = 0xf2fbff, SHADE = 0x1c5c8c, GOLD = 0xffcf5a, VOLT = 0x3f8cff, IRON = 0x17120d, FOE = 0xff7a5e, DUST = 0xb9aea0;

/* ───────────── 모양과 재질 ───────────── */

export const NOISE = /* glsl */`
float hs(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
float nw(vec2 p,float w){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=mod(i.x,w),b=mod(i.x+1.,w); return mix(mix(hs(vec2(a,i.y)),hs(vec2(b,i.y)),f.x),mix(hs(vec2(a,i.y+1.)),hs(vec2(b,i.y+1.)),f.x),f.y); }
float tb(vec2 p){ return ns(p)*.55+ns(p*2.1+7.)*.29+ns(p*4.3+19.)*.16; }
vec3 brine(float s){ vec3 q=mix(vec3(.004,.045,.13),vec3(.015,.24,.5),smoothstep(0.,.45,s)); q=mix(q,vec3(.12,.62,.92),smoothstep(.4,.72,s)); return mix(q,vec3(.86,.96,1.),smoothstep(.7,1.,s)); }`;
const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
/** 물보라와 눈안개 한 장: 잡음이 가장자리를 뜯고 위가 밝고 아래가 어둡다. 판의 z 배율이 짙기다 (Crowd 의 sz) */
export function spray(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetUnits: -2500 }); // 밑동이 땅에 잘리지 않게 조금 당겨 그린다
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = FLAME_TIME;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 bUv; varying float bK,bS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nbUv=uv*2.-1.; bK=1.; bS=0.;\n#ifdef USE_INSTANCING\nbK=length(instanceMatrix[2].xyz); bS=fract(float(gl_InstanceID)*.618034)*37.;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 bUv; varying float bK,bS; uniform float uTime;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
{ float r=length(bUv); vec2 p=bUv*2.3+bS+vec2(uTime*.1,-uTime*.45); float n=tb(p),u=tb(p+vec2(.06,.2)); float grit=ns(bUv*19.+bS+vec2(0.,-uTime*2.)); float d=(1.-r)*1.35+(n-.55)*2.1*smoothstep(0.,.5,r)+(grit-.5)*.34*smoothstep(.2,.8,r); float a=smoothstep(.02,.75,d)*smoothstep(1.,.8,r);
 float lit=clamp(.6+(n-u)*3.+bUv.y*.3,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.5,.72,.88),diffuseColor.rgb,lit); diffuseColor.a*=a*clamp(bK,0.,1.); if(diffuseColor.a<.01) discard; }`);
  };
  m.customProgramCacheKey = () => 'tide-spray'; return m;
}
/** 모난 얼음 가시 (키 1, 밑 y=0): 밑은 짙은 남빛, 끝은 희다 */
export function spike(): THREE.BufferGeometry {
  const ring = (r: number, y: number, n: number, s: number, tx = 0) => Array.from({ length: n }, (_, i) => { const w = i / n * TAU + 0.4 * (rnd(s + i) - 0.5), k = r * (0.8 + 0.4 * rnd(s + i * 3)); return [Math.cos(w) * k + tx, y + 0.09 * (rnd(s + i * 5) - 0.5) * (y > 0.1 ? 1 : 0), Math.sin(w) * k]; }), L = [ring(0.15, -0.04, 6, 1), ring(0.17, 0.3, 6, 1, 0.01), ring(0.12, 0.66, 6, 1, 0.03)], top = [0.05, 1, 0.01], P: number[] = [];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const a = L[j][i], b = L[j][(i + 1) % 6], c = L[j + 1][i], d = L[j + 1][(i + 1) % 6]; P.push(...a, ...c, ...b, ...b, ...c, ...d); } for (let i = 0; i < 6; i++) P.push(...L[2][i], ...top, ...L[2][(i + 1) % 6]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return dye(g, (_x, y) => { const k = S(0, 0.95, y); return [mix(0.02, 0.62, k * k), mix(0.16, 0.86, k), mix(0.36, 1.0, k), 1]; });
}
/** 얼음의 검푸른 테: 조금 부풀려 뒷면만 그린다 */
export const rind = () => dye(spike().scale(1.25, 1.05, 1.25), () => [1, 1, 1, 1]);
export const chip = () => new THREE.TetrahedronGeometry(1, 0);
/** 얼음의 살: 속에서 비치는 푸른 빛과 거미줄 같은 금, 빛을 스치는 모서리. 눈밭에서도 붉은 땅에서도 푸르게 읽힌다 */
export function glacier(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.05, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = FLAME_TIME; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 bP; varying float bS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nbP=position; bS=0.;\n#ifdef USE_INSTANCING\nbS=fract(float(gl_InstanceID)*.618034)*31.;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 bP; varying float bS; uniform float uTime;\n${NOISE}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec2 q=vec2(bP.x*3.4+bP.z*2.6,bP.y*2.4)+bS; float n=tb(q*2.1),w=abs(tb(q*1.7+3.)-.5); float cr=smoothstep(.022,.0,w)*smoothstep(1.,.6,bP.y); float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2); float h=clamp(bP.y,0.,1.);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.45,.72,.95),smoothstep(.62,.35,n)); totalEmissiveRadiance+=vec3(.02,.2,.42)*(1.-h)*(.55+.5*n)+vec3(.1,.55,.8)*(cr*.8+rim*.55)+vec3(.02,.13,.2)*(.5+.5*sin(uTime*2.+bS)); }`);
  };
  m.customProgramCacheKey = () => 'tide-glacier'; return m;
}
/** 고철 덩이의 모양을 모형에서 뽑고 쇳빛을 올린다 */
function lump(): THREE.BufferGeometry {
  const p = scrapChunk(GOLD, 1, 2); let g: THREE.BufferGeometry | null = null; p.root.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh && !g) g = q.geometry.clone(); }); p.dispose(); const c = g!.attributes.color as THREE.BufferAttribute; for (let i = 0; i < c.count; i++) { const l = c.getX(i) * 0.35 + c.getY(i) * 0.45 + c.getZ(i) * 0.2; c.setXYZ(i, mix(l * 1.7, c.getX(i), 0.3), mix(l * 1.8, c.getY(i), 0.3), mix(l * 1.95, c.getZ(i), 0.3)); } return g!;
}
const lumpRind = () => dye(lump().scale(1.2, 1.2, 1.2), () => [1, 1, 1, 1]);
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 8).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.4, 1, Math.hypot(x, z))]);
const veil = (c: number) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }); m.userData.low = true; return m; };

/** 땅 그림. ice 번지는 서리 · melt 녹는 자리 · pool 고인 물 · iron 자기력선. uA 짙기 · uG 퍼진 정도 · uP 두근거림 · uF 극이 뒤집힌 정도 */
const FACE = {
  ice: `float f=tb(q*5.+uS),g=ns(q*17.+uS); float s=abs(mod(a+uS+.5236,1.0472)-.5236),x=r*cos(s),y=r*sin(s); float fern=0.; for(int i=0;i<5;i++){ float o=.1+float(i)*.16; float d=abs((x-o)*.8-y*.68+.03*(f-.5)); fern=max(fern,smoothstep(.012,.002,d)*step(y,.2)*step(o,x)); } fern=max(fern,smoothstep(.014,.003,y+.02*(g-.5)));
 float cr=smoothstep(.035,0.,abs(tb(q*3.4+uS*2.)-.5)); float rime=smoothstep(.45,.9,k+.35*(f-.5)); vec3 c=mix(vec3(.01,.06,.16),vec3(.05,.27,.46),f); c=mix(c,vec3(.55,.84,.96),clamp(fern*.95+rime*.75*(.5+.8*g)+cr*.35,0.,1.)); c+=uC*(fern*.55+cr*.3)*(.5+uP*1.6); al=.86;`,
  melt: `float f=tb(q*4.+uS-uT*.15),w=tb(q*7.+uS+uT*.3); float caus=smoothstep(.07,0.,abs(w-.5)); float wave=pow(.5+.5*sin(r*20.-uT*7.),6.); vec3 c=mix(vec3(.01,.10,.12),vec3(.03,.34,.34),f); c+=uC*(caus*.75+wave*.5+uP*.6)+vec3(1.,.72,.3)*(pow(1.-k,2.)*.55*(.4+uP)+caus*.18); al=.8;`,
  pool: `float f=tb(q*4.+uS-uT*.2),w=tb(q*8.+vec2(uT*.35,-uT*.2)+uS),w2=tb(q*8.+vec2(uT*.35,-uT*.2)+uS+.16); float caus=smoothstep(.06,0.,abs(w-.5)); float foam=smoothstep(.86,.97,k+.1*(f-.5))+caus*.35; float ring=smoothstep(.08,0.,abs(r-uP*1.05))*step(.01,uP)*(1.-uP); vec3 c=brine(clamp(.16+.3*f+(w-w2)*1.8+.62*foam+ring*.9,0.,1.)); al=.74+.24*foam;`,
  iron: `vec2 A=q-vec2(.26,0.),B=q+vec2(.26,0.); float psi=atan(A.y,A.x)-atan(B.y,B.x),pot=log(length(A)+.04)-log(length(B)+.04); float ln=smoothstep(.62,.95,.5+.5*sin(psi*12.)+.25*(ns(q*30.)-.5)); float grain=smoothstep(.35,.6,ns(vec2(psi*24.,pot*20.-uT*mix(2.2,-6.,step(.02,uF))))); float dir=mix(1.,-1.,step(.02,uF)); float pul=pow(.5+.5*sin(r*17.+dir*uT*8.),7.); vec3 hot=mix(uC,vec3(.08,.36,1.),step(.02,uF)); vec3 c=mix(vec3(.016,.013,.018),vec3(.075,.06,.055),tb(q*6.+uS)); c=mix(c,hot*1.2,ln*(.3+.7*grain)*.85); c+=hot*(pul*(.25+.5*uP)*smoothstep(.05,.3,r)+smoothstep(.035,0.,abs(k-.93))*.9); al=.8;`,
} as const;
function face(kind: keyof typeof FACE, c: number, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uG: { value: 0 }, uP: { value: 0 }, uF: { value: 0 }, uS: { value: seed }, uC: { value: new THREE.Color(c) } },
    vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float uT,uA,uG,uP,uF,uS; uniform vec3 uC; ${NOISE}
void main(){ float r=length(q),a=atan(q.y,q.x); float ed=(.93+.13*(tb(q*5.+uS)-.5)+.05*(ns(q*21.+uS)-.5))*uG; if(r>ed) discard; float k=r/max(ed,.01),al=1.; ${FACE[kind]} gl_FragColor=vec4(c,al*uA*smoothstep(1.,.95,k));${TAIL}` });
}
/** 물줄기. x=0 에서 1 로 뻗는 통. uL 길이 · uW 끝의 굵기 · uH 앞머리 · uE 꼬리 (0~1) · uIn 1 이면 속심지 */
function stream(inner: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uL: { value: 1 }, uW: { value: 1 }, uH: { value: 0 }, uE: { value: 0 }, uIn: { value: inner } },
    vertexShader: `uniform float uT,uL,uW,uIn; varying vec2 u; varying vec3 n; ${NOISE}
void main(){ u=vec2(uv.x,position.x); float v=position.x,w=nw(vec2(uv.x*8.,v*uL*.16-uT*9.),8.)-.5; float R=mix(.36,1.,pow(v,.7))*uW*mix(1.,.5,uIn)*(1.+w*.8*smoothstep(.02,.25,v)); vec3 p=vec3(v*uL,position.y*R+sin(v*3.1416)*uL*.035,position.z*R); n=normalize(normalMatrix*vec3(0.,position.y,position.z)); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uT,uL,uH,uE,uIn; varying vec2 u; varying vec3 n; ${NOISE}
void main(){ float v=u.y; if(v>uH||v<uE) discard; float l=v*uL; float s=nw(vec2(u.x*10.,l*.11-uT*8.),10.)*.55+nw(vec2(u.x*26.,l*.2-uT*12.),26.)*.45; float s2=nw(vec2(u.x*10.+.4,l*.11-uT*8.+.1),10.)*.55+nw(vec2(u.x*26.+.5,l*.2-uT*12.+.1),26.)*.45; float edge=1.-abs(n.z); float tear=smoothstep(.55,1.,v)*.5+smoothstep(uH-.12,uH,v)*.5+smoothstep(uE+.1,uE,v)*step(.01,uE)*.6; float a=smoothstep(.0,.2,s-tear*.62+.06*(1.-uIn)+uIn*.3);
 float foam=smoothstep(.58,.8,s)+smoothstep(.12,0.,v)*.7+smoothstep(.7,1.,v)*.35; float lit=.5+(s-s2)*2.4; float b=clamp(.16+.34*lit+.5*foam+uIn*.25-edge*.34,0.,1.); vec3 c=brine(b)+vec3(1.)*pow(clamp(lit,0.,1.),6.)*.35; gl_FragColor=vec4(c,a*mix(.9,.95,uIn)); if(gl_FragColor.a<.01) discard;${TAIL}` });
}
/** 말려 드는 물결 한 장. x -1~1 너비 · y 0~1 밑에서 물마루 끝까지. uK 솟은 정도 */
function billowing(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uF: { value: 0 }, uW: { value: 1 }, uY: { value: 1 } },
    vertexShader: `uniform float uT,uK,uW,uY; varying vec2 u; varying vec3 vp; ${NOISE}
void main(){ float x=position.x*2.,v=position.y+.5; u=vec2(x,v); float e=1.-pow(abs(x),2.6),w=ns(vec2(x*3.+uT*1.5,v*3.-uT*4.))-.5; float b=clamp(v/.5,0.,1.),k=clamp((v-.5)/.5,0.,1.);
 float z=mix(-2.3,0.,b)+1.05*smoothstep(0.,.42,k)-1.0*smoothstep(.42,.74,k)+.35*smoothstep(.74,1.,k)-.55*x*x; float y=b*b*(3.-2.*b)-.3*smoothstep(.12,.44,k)-.42*smoothstep(.42,.72,k)-.28*smoothstep(.7,1.,k);
 vec3 p=vec3(x*uW*(1.+.06*w),max(0.,y*(.3+.7*e)*uK*(1.+.2*w))*uY,(z+.16*w)*uY*mix(.5,.9,uK)); vec4 q=modelViewMatrix*vec4(p,1.); vp=q.xyz; gl_Position=projectionMatrix*q; }`,
    fragmentShader: `uniform float uT,uK,uF; varying vec2 u; varying vec3 vp; ${NOISE}
void main(){ float v=u.y; float s=ns(vec2(u.x*7.,v*3.+uT*5.))*.55+ns(vec2(u.x*17.,v*5.+uT*8.))*.45,s2=ns(vec2(u.x*7.+.2,v*3.+uT*5.-.14))*.55+ns(vec2(u.x*17.+.2,v*5.+uT*8.-.14))*.45; vec3 n=normalize(cross(dFdx(vp),dFdy(vp))); float lit=clamp(.5+(s-s2)*2.6+.25*dot(n*sign(n.z),normalize(vec3(-.4,.8,.4))),0.,1.); float foam=smoothstep(.16,.0,abs(v-.7)-.05*s)*(.55+.9*s)+smoothstep(.62,.82,s)*.5+smoothstep(.75,1.,abs(u.x)+.25*(s-.5))*.7+smoothstep(.14,0.,v+.1*(s-.5))*.6+smoothstep(.9,1.,v)*.6; float a=smoothstep(1.,.9,abs(u.x)+.2*(s-.5))*smoothstep(0.,.12,v-.12*s); a*=1.-uF*smoothstep(uF-.3,uF,s+.1); vec3 c=brine(clamp(.08+.4*lit+.55*foam,0.,1.)); gl_FragColor=vec4(c,a*.96*smoothstep(0.,.2,uK)); if(gl_FragColor.a<.01) discard;${TAIL}` });
}
/** 물이 훑고 간 길. x 0~1 길이 · y -.5~.5 너비. uH 앞머리 · uA 짙기 */
function wake(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetUnits: -2500, uniforms: { uT: { value: 0 }, uL: { value: 1 }, uH: { value: 0 }, uA: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float uT,uL,uH,uA; ${NOISE}
void main(){ float l=u.x*uL,y=abs(u.y-.5)*2.; float f=tb(vec2(l*.16,u.y*3.)),w=tb(vec2(l*.3-uT*1.6,u.y*6.)),w2=tb(vec2(l*.3-uT*1.6+.2,u.y*6.+.1)); float g=ns(vec2(l*1.3,u.y*13.)); float ed=.84+.42*(f-.5)+.12*(g-.5),bow=(y*y*22.+(f-.5)*9.+(g-.5)*3.)/uL,hd=uH-bow; ed*=smoothstep(0.,1.,min(1.,(u.x-bow*.5)*uL/7.+.25)); if(u.x>hd||y>ed) discard; float foam=smoothstep(ed-.2,ed,y)*.8+smoothstep(.06,0.,abs(w-.5))*.6+smoothstep(hd-.1,hd,u.x)*.7; vec3 c=brine(clamp(.12+.26*f+(w-w2)*1.6+.55*foam,0.,1.)); gl_FragColor=vec4(c,(.62+.32*foam)*uA*smoothstep(0.,.04,u.x)*smoothstep(ed,ed-.06,y)*smoothstep(hd,hd-1.5/uL,u.x));${TAIL}` });
}

interface Show { draw(now: number, real: number, dt: number): void; dispose(): void; live: boolean }

export class TideFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<TideFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private last = 0; private a!: ArenaState; private tips = new Map<number, THREE.Object3D>();
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'tide'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }), glow = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const tube = new THREE.CylinderGeometry(1, 1, 1, 24, 40, true).rotateZ(-PI / 2).translate(0.5, 0, 0), sheet = () => new THREE.PlaneGeometry(2, 2);
    const G = {
      pond: k(pond(1)), murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.045)), scar: k(stain(5, 0.25, 0.25)), pole: k(beam(1, 1, 6)), tube: k(tube), curl: k(new THREE.PlaneGeometry(1, 1, 44, 26)),
      low: many(sheet(), spray(), 260, 7), mist: many(sheet(), spray(), 420, 9), dust: many(soot(), flat(), 260, 6), glow: many(soot(), glow(), 260, 11), spark: many(streak(), glow(), 620, 12), ink: many(streak(), flat(), 560, 10),
      drop: many(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.08, emissive: 0x0e5a94, emissiveIntensity: 0.55 }), 420, 8),
      ice: many(spike(), glacier(), 320, 1), rind: many(rind(), new THREE.MeshBasicMaterial({ color: 0x06305c, side: THREE.BackSide, fog: false }), 320, 0), chip: many(chip(), new THREE.MeshStandardMaterial({ roughness: 0.15, emissive: 0x145a8a, emissiveIntensity: 0.45, flatShading: true }), 260, 2),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 140, 0), junk: many(lump(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, emissive: 0x1c1712 }), 160, 1), shell: many(lumpRind(), new THREE.MeshBasicMaterial({ color: 0x0c0806, side: THREE.BackSide, fog: false }), 160, 0),
    };
    for (const c of [G.ice, G.rock, G.junk]) c.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private decal(p: { x: number; y: number }, r: number, layers: Array<[THREE.BufferGeometry, THREE.Material]>, up = 0.2): Decal { const d = layDecal(this.root, this.st, p, r, up, layers); layers.forEach(([, m], i) => { if (m.userData.low) d.root.children[i].renderOrder = 2; }); return d; }
  /** 편의 테두리: 우리 것은 제 빛깔, 적의 것은 붉은빛 */
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }
  /** 두 점을 잇는 줄기 (장면의 자리) */
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, to = this.G.spark): void {
    V1.set(bx - ax, by - ay, bz - az); const l = V1.length(); if (l < 0.01) return; V1.multiplyScalar(1 / l); V3.crossVectors(EYE, V1); if (V3.lengthSq() < 1e-4) V3.set(0, 0, 1); V3.normalize(); V2.crossVectors(V1, V3); X1.makeBasis(V1, V3, V2); E1.setFromRotationMatrix(X1); to.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0, to = this.G.mist): void { if (k > 0.02) to.put(x, y, z, s, s * 0.88, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 얼음 가시 하나와 그 테. w 쪽으로 lean 만큼 눕는다 */
  private thorn(x: number, y: number, z: number, w: number, lean: number, l: number, fat: number, c = 0xffffff): void { const G = this.G; G.ice.put(x, y, z, l * fat, l, l * fat, 0, -w, -lean, c); G.rind.put(x, y, z, l * fat, l, l * fat, 0, -w, -lean); }
  private scrap(x: number, y: number, z: number, s: number, rx: number, ry: number, rz: number, c = 0xffffff): void { this.G.junk.put(x, y, z, s, s, s, rx, ry, rz, c); this.G.shell.put(x, y, z, s, s, s, rx, ry, rz); }
  /** 물이 부딪쳐 튄다: 왕관처럼 솟는 물방울과 흩어지는 물보라. dir 가 있으면 그쪽으로 더 튄다 */
  private burst(x: number, y: number, z: number, t: number, k: number, seed: number, n = 14, dir: number | null = null): void {
    if (t < 0 || t > 0.75) return; const v = t / 0.75, G = this.G;
    for (let i = 0; i < n; i++) { const w = dir === null ? i * 2.4 + seed : dir + (rnd(i + seed) - 0.5) * 2.2, sp = (6 + 13 * rnd(i + seed)) * k, up = (13 + 16 * rnd(i + 5)) * k, h = up * t - 42 * k * t * t, X = x + Math.cos(w) * sp * t, Z = z + Math.sin(w) * sp * t; if (h < -1) continue; const s = (0.16 + 0.34 * rnd(i + 9) ** 2) * k * (1 - 0.6 * v), q = 0.04, c = i % 3 ? 0x6cc4ee : 0xc8efff; G.drop.put(X, y + h, Z, s, s * 1.5, s, 0, 0, 0, c); if (i % 2) this.seg(X, y + h, Z, X - Math.cos(w) * sp * q * 2, y + h - (up - 84 * k * t) * q, Z - Math.sin(w) * sp * q * 2, s * 1.7, i % 4 === 1 ? SHADE : 0xc8efff, G.ink); }
    for (let i = 0; i < 5; i++) { const w = i * 1.26 + seed, d = (1 + 6 * S(0, 0.6, t)) * k; this.puff(x + Math.cos(w) * d, y + (1 + 4 * Math.sin(PI * C01(v * 1.2)) * rnd(i + 2)) * k, z + Math.sin(w) * d, (1.6 + 2.8 * v) * k, 0.6 * (1 - v), i % 3 ? FOAM : 0x8accf0, w); }
  }
  /** 얼음이 깨져 흩어진다 */
  private shatter(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, tall = 6): void {
    if (t < 0 || t > 1) return; for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = 6 + 15 * rnd(i + seed), o = R * Math.sqrt(rnd(i + 4)), h = Math.max(0.15, tall * rnd(i + 8) + (7 + 13 * rnd(i + 2)) * t - 34 * t * t), s = (0.3 + 0.9 * rnd(i + 6) ** 2) * (1 - S(0.6, 1, t)); this.G.chip.put(x + Math.cos(w) * (o + sp * Math.min(t, 0.6)), y + h, z + Math.sin(w) * (o + sp * Math.min(t, 0.6)), s * 0.6, s * 1.5, s * 0.5, i + t * 9, i * 2, t * 7, i % 3 ? 0xbfe9ff : 0x5fb4e0); }
    for (let i = 0; i < 9; i++) { const w = i * 0.7 + seed, v = C01(t / 0.8), o = R * (0.4 + 0.8 * v); this.puff(x + Math.cos(w) * o, y + 1.5 + 3 * v * rnd(i), z + Math.sin(w) * o, R * 0.32 * (0.7 + 0.7 * v), 0.7 * (1 - v), i % 3 ? 0xeaf8ff : 0x8cc4e8, w); }
  }
  /** 무거운 것이 땅에 박힌다: 둘레로 구르는 먼지와 튀는 돌, 불똥 */
  private quake(x: number, y: number, z: number, R: number, t: number, n: number, hot = 0): void {
    if (t < 0 || t > 1) return; const G = this.G, e = 1 - (1 - t) ** 3; for (let i = 0; i < n * 2; i++) { const w = i * TAU / (n * 2) + rnd(i), d = R * (0.25 + 0.9 * e * (0.8 + 0.3 * rnd(i + 2))), s = R * (0.24 + 0.24 * e) * (0.7 + 0.6 * rnd(i)); G.dust.put(x + Math.cos(w) * d, y + s * 0.5 + 1.4 * t, z + Math.sin(w) * d, s, s * 0.75, 1, LEAN, 0, i, hot ? (i % 3 ? 0x4c5a78 : 0x232a3c) : i % 3 ? DUST : 0x5d5048); if (t > (hot ? 0.3 : 0.6)) break; }
    for (let i = 0; i < n; i++) { const w = i * 2.4, sp = R * (0.7 + 0.9 * rnd(i)), h = 15 * t * (1 + rnd(i + 3)) - 28 * t * t, s = (0.4 + 0.7 * rnd(i + 1)) * (1 - t); G.rock.put(x + Math.cos(w) * (R * 0.25 + sp * t), y + Math.max(0.2, h), z + Math.sin(w) * (R * 0.25 + sp * t), s, s, s, t * 8 + i, i, 0, i % 2 ? 0x4d443f : 0x9c8f84); }
    if (t < 0.5) for (let i = 0; i < 12; i++) { const w = i * 2.4 + 1, sp = 10 + 18 * rnd(i), up = 10 + 18 * rnd(i + 5), X = x + Math.cos(w) * sp * t, Y = y + up * t - 36 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.045; if (Y > y - 2) this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (up - 72 * t) * q, Z + Math.sin(w) * sp * q, 0.42 * (1.4 - 2 * t), hot ? (i % 2 ? VOLT : 0xbfe0ff) : i % 3 ? 0xffb040 : 0xfff0c8); }
  }
  /** 지직거리는 자기의 불꽃 줄기 */
  private arc(ax: number, ay: number, az: number, bx: number, by: number, bz: number, bow: number, w: number, c: number, seed: number): void {
    let px = ax, py = ay, pz = az; const n = this.lite ? 6 : 9; for (let i = 1; i <= n; i++) { const k = i / n, j = i < n ? 1 : 0, X = mix(ax, bx, k) + (rnd(seed + i) - 0.5) * 2 * j, Y = mix(ay, by, k) + Math.sin(PI * k) * bow + (rnd(seed + i * 3) - 0.5) * 1.8 * j, Z = mix(az, bz, k) + (rnd(seed + i * 7) - 0.5) * 2 * j, ox = (X - px) * 0.3, oy = (Y - py) * 0.3, oz = (Z - pz) * 0.3; this.seg(px - ox, py - oy, pz - oz, X + ox, Y + oy, Z + oz, w * 1.5, 0x2a1a08, this.G.ink); this.seg(px - ox, py - oy, pz - oz, X + ox, Y + oy, Z + oz, w * 0.72, c); px = X; py = Y; pz = Z; }
  }
  /** 땅을 따라 까는 띠 (길이 x, 너비 y) */
  private strip(from: { x: number; y: number }, dir: number, len: number, wide: number, m: THREE.Material): THREE.Mesh {
    const g = new THREE.PlaneGeometry(1, 1, 28, 4), P = g.attributes.position, U = this.st.unit, cx = Math.cos(dir), cy = Math.sin(dir); for (let i = 0; i < P.count; i++) { const l = (P.getX(i) + 0.5) * len, o = P.getY(i) * wide, X = from.x + cx * l - cy * o, Y = from.y + cy * l + cx * o; P.setXYZ(i, X * U, this.y(X, Y) + 0.24, Y * U); } const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 4; this.root.add(o); return o;
  }

  /** 몸을 그릴 때마다: 마그나에게 붙은 쇳조각 수를 알리고, 도구의 끝을 기억해 둔다 */
  seat(a: ArenaState, u: UnitState, root: THREE.Object3D): void { const h = heroOf(a, u); if (!h) return; if (h.def.key === 'magna') root.userData.scrap = h.tide.scrap; const t = root.userData[TOOL[h.def.key]] as THREE.Object3D | undefined; if (t && this.tips.get(u.uid) !== t) { if (this.tips.size > 24) this.tips.clear(); this.tips.set(u.uid, t); } }
  /** 도구 끝의 자리 (아직 못 보았으면 가슴 앞) */
  private tip(hero: number, dir: number, out: THREE.Vector3): THREE.Vector3 { const u = bodyOf(this.a, this.a.heroes[hero]), t = u && this.tips.get(u.uid); if (t) return t.getWorldPosition(out); const U = this.st.unit; return u ? out.set(u.pos.x * U + Math.cos(dir) * 5, this.y(u.pos.x, u.pos.y) + 7, u.pos.y * U + Math.sin(dir) * 5) : out.set(0, -99, 0); }

  update(a: ArenaState, real: number): void {
    this.a = a; const now = a.b.time, dt = Math.min(0.1, Math.max(0, real - this.last)); this.last = real; FLAME_TIME.value = real % 600; if (!this.kit && !a.heroes.some((h) => h.def.key === 'linnea' || h.def.key === 'maren' || h.def.key === 'magna')) return;
    for (const s of this.shows.values()) s.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.tides) { if (!inView(a, p) && !this.near(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real, dt); }
    this.auras(a, now, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); }
  }
  private near(p: Tide): boolean { const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Tide): Show {
    switch (p.kind) { case 'thaw': return this.thaw(p); case 'jail': return this.jail(p); case 'sanctum': return this.shrine(p); case 'rampart': return this.rampart(p); case 'jet': return this.jet(p); case 'wave': return this.wave(p); case 'spring': return this.spring(p); case 'whirl': return this.whirl(p); case 'field': return this.field(p); case 'lumps': return this.lumps(p); case 'tug': return this.tug(p); case 'pole': return this.pole(p); case 'splash': return this.splash(p); }
  }
  /** 몸에 딸린 것: 서리 숨결의 눈발, 아껴 둔 물살, 날아와 붙는 쇳조각 */
  private auras(a: ArenaState, now: number, real: number): void {
    const U = this.st.unit; for (const h of a.heroes) {
      const u = bodyOf(a, h); if (!u || !seen(a, 'player', u)) continue; const x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y);
      if (h.def.key === 'linnea') { for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null; if (!v || Math.hypot(v.pos.x - u.pos.x, v.pos.y - u.pos.y) > BREATH.r) continue; const X = v.pos.x * U, Z = v.pos.y * U, Y = this.y(v.pos.x, v.pos.y); for (let i = 0; i < 5; i++) { const q = fr(real * 0.4 + rnd(i + o.id * 9)), w = i * 2.4 + real * 0.9, r = 3.4 + 1.4 * Math.sin(q * 5 + i), k = Math.sin(PI * q); this.seg(X + Math.cos(w) * r, Y + 0.6 + 7 * q, Z + Math.sin(w) * r, X + Math.cos(w + 0.28) * r, Y + 1.1 + 7 * q, Z + Math.sin(w + 0.28) * r, 0.75 * k, i % 2 ? 0x2f7ea8 : 0xe6fbff, this.G.ink); } } }
      if (h.def.key === 'maren' && h.tide.surge) for (let i = 0; i < 9; i++) { const w = real * 5.5 + i * TAU / 9, r = 3.6 + 0.3 * Math.sin(real * 9 + i * 2), Y = y + 1.1 + 0.5 * Math.sin(real * 7 + i * 1.7); this.seg(x + Math.cos(w) * r, Y, z + Math.sin(w) * r, x + Math.cos(w - 0.55) * r, Y - 0.2, z + Math.sin(w - 0.55) * r, 1, i % 3 ? 0x2f9ed8 : 0xf4fcff, this.G.ink); if (i % 3 === 0) this.G.drop.put(x + Math.cos(w) * r, Y + 0.5, z + Math.sin(w) * r, 0.3, 0.3, 0.3, 0, 0, 0, 0xbfeaff); }
      if (h.def.key === 'magna') h.tide.flying.forEach((s, i) => { const t = now - s.at; if (t < 0) return; const v = C01(t / LEDGER.fly), e = v * v, X = mix(s.from.x * U, x, e), Z = mix(s.from.y * U, z, e), Y = mix(this.y(s.from.x, s.from.y) + 1, y + 7, v) + 5 * Math.sin(PI * v); this.scrap(X, Y, Z, 2.4 * (1 - 0.4 * v), t * 14 + i, i, t * 11); if (v > 0.15) this.arc(X, Y, Z, x, y + 7, z, 1.5, 0.5, h.side === 'player' ? GOLD : FOE, Math.floor(real * 20) + i * 9); });
    }
  }

  /* ───────────── 린네아 ───────────── */

  /** 해빙의 숨결: 창끝에서 흘러나온 따뜻한 김이 땅에 닿아 서리를 녹이며 퍼진다. 다친 이의 둘레로 금빛 물방울이 오른다 */
  private thaw(p: Tide): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, MINT), m = face('melt', p.side === 'player' ? MINT : 0xff9a7a, p.id % 17), d = this.decal(p.pos, p.r, [[G.murk, veil(0x04282c)], [G.pond, m], [G.hoop, light(c, 0, 2.6)], [G.rim, light(0xffe2a0, 0, 2.4)]]), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), T = new THREE.Vector3();
    return { live: true, draw: (now, real) => {
      const t = now - p.at; if (p.gone && t < 0) { d.on(0, 0); d.on(1, 0); return; }
      if (t < 0.1) { const v = S(-THAW.late + 0.1, 0, t); this.tip(p.hero, p.dir, T); for (let i = 0; i < 18; i++) { const q = fr(i / 18 + real * 1.6) * v, w = Math.sin(q * 9 + i) * 1.6, X = mix(T.x, x, q) + w, Y = mix(T.y, y + 2, q) + 5 * Math.sin(PI * q), Z = mix(T.z, z, q) + w * 0.5; this.puff(X, Y, Z, 1 + 2.4 * q, 0.55 * v, i % 3 ? 0xcffff0 : 0xffdc98, i); if (i % 2) this.seg(X, Y, Z, mix(T.x, x, q + 0.06), mix(T.y, y + 2, q + 0.06) + 5 * Math.sin(PI * (q + 0.06)), mix(T.z, z, q + 0.06), 0.9, i % 4 === 1 ? c : 0xffe2a0); } }
      const k = S(0, 0.08, t) * (1 - S(0.7, EBB_, t)), e = 1 - (1 - C01(t / 0.55)) ** 2.4; m.uniforms.uT.value = real; m.uniforms.uA.value = k * 0.95; m.uniforms.uG.value = 0.2 + 0.85 * e; m.uniforms.uP.value = 1 - S(0.1, 0.8, t); d.on(0, 0.75 * k, 1.12); d.on(1, 1, 1); d.on(2, t < 0 ? 0 : 0.9 * (1 - C01(t / 0.6)), 0.15 + 0.9 * e); d.on(3, t < 0 ? 0 : 0.8 * (1 - C01((t - 0.1) / 0.6)), 0.1 + 0.85 * S(0.1, 0.7, t)); if (t < 0 || t > 1.5) return;
      for (let i = 0; i < 26; i++) { const w = i * 2.4, o = R * Math.sqrt(rnd(i)) * 0.95 * Math.min(1, e + 0.2), v = C01((t - rnd(i + 3) * 0.3) / 1); if (v <= 0) continue; const X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o; if (i % 2 || o > R * 0.6) this.puff(X, y + 1.2 + 10 * v, Z, (1.8 + 3 * v) * (0.6 + 0.6 * rnd(i)), 0.34 * Math.sin(PI * Math.min(1, v * 1.05 + 0.08)), i % 4 ? 0xd4fff0 : 0xffdf9c, w); if (i % 2) this.seg(X, y + 13 * v, Z, X, y + 13 * v + 3.4 * (1 - v), Z, 0.9 * (1 - v), i % 4 === 1 ? 0xffd890 : c); }
      for (const h of p.hits) { const X = h.x * U, Z = h.y * U, Y = this.y(h.x, h.y); for (let i = 0; i < 12; i++) { const v = C01(t / 1.1 - rnd(i) * 0.25), w = i * TAU / 6 + v * 5, r = 4.2 * (1 - 0.45 * v); if (v <= 0) continue; const Q = Y + 0.8 + 11 * v, s = 0.42 * Math.sin(PI * v); G.drop.put(X + Math.cos(w) * r, Q, Z + Math.sin(w) * r, s, s, s, 0, 0, 0, 0xffe9b0); this.seg(X + Math.cos(w) * r, Q, Z + Math.sin(w) * r, X + Math.cos(w - 0.6) * r, Q - 1.6, Z + Math.sin(w - 0.6) * r, 1.9 * Math.sin(PI * v), i % 2 ? 0xffd890 : MINT); } }
    }, dispose: () => d.dispose() };
  }
  /** 빙하 감옥: 발밑의 서리 금이 내달려 고른 자리에서 모난 빙하로 솟고, 풀릴 때 부서진다 */
  private jail(p: Tide): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, MINT), m = face('ice', c, p.id % 7), d = this.decal(p.pos, p.r * 1.12, [[G.murk, veil(DEEP)], [G.pond, m], [G.hoop, light(c, 0, 2.6)], [G.rim, light(this.hue(p.side, 0x9fe8ff), 0, 2)]]), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), n = this.lite ? 20 : 34, L = Array.from({ length: n }, (_, i) => { const mid = i < n * 0.3, w = i * 2.4 + 0.4 * rnd(i), o = R * (mid ? 0.3 + 0.22 * rnd(i + 3) : 0.62 + 0.34 * rnd(i + 5)), back = Math.sin(w) < 0.1; return { w, o, h: (mid ? (back ? 11 + 6 * rnd(i + 1) : 4 + 3 * rnd(i + 1)) : (back ? 7 : 3.2) + 5 * rnd(i + 2)), lean: (mid ? 0.16 : 0.34) + 0.34 * rnd(i + 7), late: 0.1 * o / R + 0.05 * rnd(i) }; });
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.until), hold = Math.min(1, S(0, 0.1, t)); if (p.gone && p.gone < p.at) { d.on(1, 0); d.on(0, 0); return; }
      const k = S(-0.35, 0, t) * (1 - S(0.5, 1.5, e)); m.uniforms.uT.value = real; m.uniforms.uA.value = k; m.uniforms.uG.value = 0.25 * S(-0.35, 0, t) + 0.8 * S(0, 0.22, t); m.uniforms.uP.value = Math.max(0, 1 - Math.abs(t) * 3) + 0.25; d.on(0, 0.8 * k, 1.12); d.on(1, 1, 1); const q = C01(t / 0.4); d.on(2, t < 0 ? 0 : 0.9 * (1 - q), 0.2 + 0.95 * q); d.on(3, 0.55 * k * (1 - hold * 0.4), 0.88);
      if (t < 0.25) { const v = S(-0.36, 0, t), fx = p.from.x, fy = p.from.y, off = 1 - S(0, 0.25, t); for (let i = 0; i < 20; i++) { const o = (i + 0.5) / 20; if (o > v) break; const X = mix(fx, p.pos.x, o) + (rnd(i) - 0.5) * 16, Y = mix(fy, p.pos.y, o) + (rnd(i + 4) - 0.5) * 16, s = S(0, 0.12, v - o) * off * (1.6 + 2 * rnd(i + 8)); this.thorn(X * U, this.y(X, Y), Y * U, p.dir + (i % 2 ? 0.9 : -0.9), 0.5, s, 1.4); if (v - o < 0.12) this.puff(X * U, this.y(X, Y) + 1, Y * U, 2.6, 0.7, 0xeaf8ff, i, G.low); } }
      if (t < 0) return; const gone = S(0, 0.12, e); if (gone < 1) for (const s of L) { const v = C01((t - s.late) / 0.13), up = v < 1 ? v * (2 - v) * 1.12 : 1 + 0.12 * (1 - S(0, 0.12, t - s.late - 0.13)); if (v > 0) this.thorn(x + Math.cos(s.w) * s.o, y - 0.3, z + Math.sin(s.w) * s.o, s.w, s.lean, s.h * up * (1 - gone), 0.82 + 0.36 * rnd(s.o)); }
      if (t < 0.7) for (let i = 0; i < 16; i++) { const w = i * TAU / 16, v = C01(t / 0.7), o = R * (0.5 + 0.7 * (1 - (1 - v) ** 2)); this.puff(x + Math.cos(w) * o, y + 1.2 + 2 * v, z + Math.sin(w) * o, 3 + 4 * v, 0.85 * (1 - v), i % 3 ? 0xeaf8ff : 0x7fbfe6, w, G.low); }
      if (t < 0.18) this.orb(x, y + 5, z + 1, R * 1.1 * (1 - t / 0.18), 0x3a90c0); if (e < 0) for (let i = 0; i < 12; i++) { const v = fr(real * 0.7 + rnd(i)), w = i * 2.4; this.seg(x + Math.cos(w) * R * 0.7, y + 8 * v, z + Math.sin(w) * R * 0.7, x + Math.cos(w) * R * 0.7, y + 8 * v + 1.4, z + Math.sin(w) * R * 0.7, 0.7 * Math.sin(PI * v), 0xdff8ff); }
      this.shatter(x, y, z, R * 0.7, e, this.lite ? 26 : 46, p.id % 9, 8);
    }, dispose: () => d.dispose() };
  }
  /** 얼음 성소: 서리꽃이 번진 땅에 기둥 아홉이 둘러서고, 닫힐 때 안쪽이 한꺼번에 얼어붙는다 */
  private shrine(p: Tide): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, MINT), q = sanctum(p.side === 'player' ? MINT : 0xffa08a, R / 2.75), m = face('ice', c, p.id % 5), d = this.decal(p.pos, p.r * 1.16, [[G.murk, veil(DEEP)], [G.pond, m], [G.rim, light(c, 0, 2.6)], [G.hoop, light(0xdff8ff, 0, 2.6)]], 0.14), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y); q.root.position.set(x, y + 0.25, z); this.root.add(q.root);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.until), full = !p.gone, k = S(-0.25, 0.1, t) * (1 - S(0.5, 1.4, e)); if (p.gone && p.gone < p.at) { q.root.visible = false; d.on(1, 0); d.on(0, 0); return; }
      q.update(real, C01((t + 0.12) / 0.75), C01((e + 0.18) / 1.15)); m.uniforms.uT.value = real; m.uniforms.uA.value = 0.92 * k; m.uniforms.uG.value = 1.02 * S(-0.3, 0.45, t); m.uniforms.uP.value = 0.3 + (full ? 1.6 * (S(-0.6, 0, e) - S(0, 0.4, e)) : 0); d.on(0, 0.85 * k, 1.1); d.on(1, 1, 1); d.on(2, 0.75 * k * (0.75 + 0.25 * Math.sin(real * 3)), 0.87); const v = C01(e / 0.45); d.on(3, full && e > 0 ? 0.9 * (1 - v) : 0, 0.95 - 0.75 * v); if (t < -0.1 || k < 0.02) return;
      const live = e < 0; if (live) for (let i = 0; i < 16; i++) { const w = i * 2.4 + real * 0.3, o = R * (0.2 + 0.75 * rnd(i)), g = fr(real * 0.28 + rnd(i + 3)); this.puff(x + Math.cos(w) * o, y + 0.8 + 1.6 * g, z + Math.sin(w) * o, 3.2 + 2.2 * g, 0.4 * k * Math.sin(PI * g), i % 3 ? 0xdff4ff : 0x78b4dc, w, G.low); const s = fr(real * 0.5 + rnd(i + 11)), X = x + Math.cos(w * 1.7) * o, Z = z + Math.sin(w * 1.7) * o; this.seg(X, y + 9 * s, Z, X, y + 9 * s + 2, Z, 0.8 * Math.sin(PI * s) * k, i % 2 ? c : 0xffffff); }
      if (full && e > -0.05 && e < 0.9) { for (let i = 0; i < (this.lite ? 16 : 28); i++) { const w = i * 2.4, o = R * 0.88 * Math.sqrt(rnd(i + 2)), s = S(0, 0.1, e - 0.08 * rnd(i)) * (1 - S(0.6, 0.85, e)); this.thorn(x + Math.cos(w) * o, y, z + Math.sin(w) * o, w, 0.35 * rnd(i + 5), (2 + 3.6 * rnd(i + 1)) * s, 1.25); } for (const h of p.hits) this.shatter(h.x * U, this.y(h.x, h.y), h.y * U, 3, e, 8, h.x, 5); }
      if (e > 0) this.shatter(x, y, z, R * 0.95, e, this.lite ? 22 : 40, p.id % 11, 9);
    }, dispose: () => { q.dispose(); d.dispose(); } };
  }
  /** 얼음 성채: 땅이 얼어붙으며 성벽이 한 바퀴 돌아 솟고, 안에서는 눈보라가 감돈다. 끝나면 벽이 금 가다 무너진다 */
  private rampart(p: Tide): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, MINT), K = M * 1.28, q = iceRampart(p.side === 'player' ? 0x78cdff : 0xffa08a, K, R / K), m = face('ice', c, p.id % 5), d = this.decal(p.pos, p.r * 1.3, [[G.murk, veil(0x07264a)], [G.pond, m], [G.hoop, light(c, 0, 3)], [G.rim, light(0xdff8ff, 0, 3)]], 0.14), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), T = new THREE.Vector3(); q.root.position.set(x, y + 0.25, z); this.root.add(q.root);
    const sky = new THREE.MeshBasicMaterial({ color: new THREE.Color(this.hue(p.side, 0x3f9fd8)).multiplyScalar(0.34), transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), ray = new THREE.Mesh(G.pole, sky); ray.position.set(x, y, z); ray.frustumCulled = false; ray.renderOrder = 6; this.root.add(ray);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, end = p.gone || p.until, e = now - end; if (p.gone && p.gone < p.at) { q.root.visible = ray.visible = false; d.on(0, 0); d.on(1, 0); return; }
      const k = S(-0.6, 0, t) * (1 - S(0.6, 1.5, e)); q.update(real, C01((t + 0.06) / RAMPART.rise), e < -0.9 ? 0 : e < 0 ? 0.3 * (1 + e / 0.9) : 0.34 + 0.66 * C01(e / 1.25));
      m.uniforms.uT.value = real; m.uniforms.uA.value = 0.95 * k; m.uniforms.uG.value = 0.3 * S(-0.6, -0.1, t) + 0.74 * S(-0.05, 0.3, t); m.uniforms.uP.value = 0.35 + 1.4 * Math.max(0, 1 - Math.abs(t - 0.1) * 2.2); d.on(0, 0.88 * k, 1.1); d.on(1, 1, 1); const w1 = C01(t / 0.55), w2 = C01((t - 0.12) / 0.7); d.on(2, t < 0 ? 0 : 1 * (1 - w1) ** 1.3, 0.1 + 1.05 * (1 - (1 - w1) ** 2.4)); d.on(3, w2 <= 0 ? 0 : 0.8 * (1 - w2), 0.1 + 1.1 * w2);
      const b = S(-0.1, 0.06, t) * (1 - S(0.35, 0.95, t)); ray.visible = b > 0.01; sky.opacity = 0.75 * b; ray.scale.set(R * 0.75 * (0.6 + 0.4 * b), 46, R * 0.75 * (0.6 + 0.4 * b));
      if (t < 0) { const v = S(-0.7, 0, t); this.tip(p.hero, p.dir, T); for (let i = 0; i < 22; i++) { const w = i * TAU / 22 + real * 2.4, o = R * (1.25 - 0.55 * v), h = 1 + 9 * fr(i * 0.37 + real); this.seg(x + Math.cos(w) * o, y + h, z + Math.sin(w) * o, x + Math.cos(w - 0.16) * o, y + h - 0.6, z + Math.sin(w - 0.16) * o, 1.3 * v, i % 2 ? 0x2a78a8 : 0xf0fbff, G.ink); } for (let i = 0; i < 10; i++) { const w = i * 0.63 + real; this.puff(x + Math.cos(w) * R * 0.8, y + 1.2, z + Math.sin(w) * R * 0.8, 5, 0.5 * v, i % 2 ? 0xe6f6ff : 0x78b4dc, w, G.low); } return; }
      for (const h of p.hits) { const s = now - h.at; if (s > 0.5) continue; const X = h.x * U, Z = h.y * U, Y = this.y(h.x, h.y) + 6.5, f = 1 - s / 0.5; this.orb(X, Y, Z + 0.6, 4.4 * f, 0x7fdcff); for (let i = 0; i < 7; i++) { const w = h.dir + (rnd(i + h.x) - 0.5) * 2.6, o = 9 * (1 - f * f); this.G.chip.put(X + Math.cos(w) * o, Y + 6 * s - 20 * s * s + (rnd(i) - 0.5) * 2, Z + Math.sin(w) * o, 0.45 * f, 0.9 * f, 0.4 * f, i + s * 9, i, s * 8, 0xcdf0ff); } }
      if (t < 0.9) for (let i = 0; i < 28; i++) { const w = i * TAU / 28, v = C01(t / 0.9), o = R * (0.95 + 0.35 * (1 - (1 - v) ** 2)); this.puff(x + Math.cos(w) * o, y + 1.6 + 4 * v * rnd(i), z + Math.sin(w) * o, 4 + 5 * v, 0.9 * (1 - v), i % 3 ? 0xf0faff : 0x6fb0dc, w); }
      if (e < 0) for (let i = 0; i < 34; i++) { const g = fr(real * 0.32 + rnd(i)), w = i * 2.4 + real * 1.5, o = R * (0.25 + 0.65 * rnd(i + 6)), h = y + 1 + 15 * g, s = Math.sin(PI * g) * S(0.1, 0.5, t); this.seg(x + Math.cos(w) * o, h, z + Math.sin(w) * o, x + Math.cos(w - 0.2) * o, h - 0.7, z + Math.sin(w - 0.2) * o, 0.95 * s, i % 3 ? 0xf4fcff : 0x3a8cc0, G.ink); if (i % 4 === 0) this.puff(x + Math.cos(w * 0.4) * o, y + 1 + 2 * g, z + Math.sin(w * 0.4) * o, 4.5, 0.32 * s, 0xdff4ff, w, G.low); }
      if (e > 0) for (let i = 0; i < 8; i++) { const w = i * TAU / 8; this.shatter(x + Math.cos(w) * R, y, z + Math.sin(w) * R, 5, e, this.lite ? 4 : 7, i * 3, 11); }
    }, dispose: () => { q.dispose(); d.dispose(); ray.removeFromParent(); sky.dispose(); } };
  }

  /* ───────────── 마렌 ───────────── */

  /** 물대포: 총구에서 굵은 물줄기가 뻗어 땅을 때리고, 물이 훑은 길이 젖는다 */
  private jet(p: Tide): Show {
    const G = this.G, U = this.st.unit, A = stream(0), B = stream(1), o = new THREE.Mesh(G.tube, A), i2 = new THREE.Mesh(G.tube, B), w = wake(), len = p.r, T = new THREE.Vector3(), E = new THREE.Vector3(), cx = Math.cos(p.dir), cy = Math.sin(p.dir), path = this.strip({ x: p.from.x + cx * 18, y: p.from.y + cy * 18 }, p.dir, len - 6, 62, w); w.uniforms.uL.value = len * U; for (const q of [i2, o]) { q.frustumCulled = false; this.root.add(q); } i2.renderOrder = 7; o.renderOrder = 8; let tail = 0;
    return { live: true, draw: (now, real) => {
      const t = now - p.at, stop = (p.gone || p.until) - p.at, e = t - stop; w.uniforms.uT.value = real; w.uniforms.uH.value = S(0, 0.22, t); w.uniforms.uA.value = S(0, 0.1, t) * (1 - S(0.3, 1.4, e)); path.visible = t > 0; const head = 1 - (1 - C01(t / 0.16)) ** 2; tail = C01(e / 0.2); o.visible = i2.visible = t > 0 && tail < 1 && stop > 0; if (!o.visible) return;
      this.tip(p.hero, p.dir, T); const ex = p.pos.x + cx * len, ey = p.pos.y + cy * len; E.set(ex * U, this.y(ex, ey) + 2.6, ey * U); V1.copy(E).sub(T); const L = V1.length(); V1.multiplyScalar(1 / L); Q1.setFromUnitVectors(X0, V1); for (const [q, m] of [[o, A], [i2, B]] as const) { q.position.copy(T); q.quaternion.copy(Q1); m.uniforms.uT.value = real; m.uniforms.uL.value = L; m.uniforms.uW.value = 30 * U * 0.62; m.uniforms.uH.value = head; m.uniforms.uE.value = tail; }
      const at = (k: number) => { V2.copy(V1).multiplyScalar(L * k).add(T); V2.y += Math.sin(PI * k) * L * 0.035; return V2; }, q = at(0.03); if (e < 0) { this.puff(q.x, q.y, q.z, 2.6 + 0.6 * rnd(Math.floor(real * 30)), 0.9, FOAM, real * 3); this.orb(q.x, q.y, q.z + 0.4, 2.4, 0x4aa8d8); }
      for (let i = 0; i < 26; i++) { const k = tail + (head - tail) * fr(rnd(i) + real * 2.2), a = i * 2.4, r = (1.6 + 3.4 * k) * (0.9 + 0.5 * rnd(i + 3)), v = at(k), X = v.x - cy * Math.cos(a) * r, Y = v.y + Math.sin(a) * r, Z = v.z + cx * Math.cos(a) * r; this.seg(X, Y, Z, X + V1.x * 5.4, Y + V1.y * 5.4, Z + V1.z * 5.4, 0.36 + 0.34 * k, i % 3 ? 0xf4fcff : SHADE, G.ink); if (i % 2) { const s = 0.2 + 0.25 * rnd(i + 8); G.drop.put(X, Y - 0.6, Z, s * 1.8, s, s, 0, -p.dir, 0, i % 4 === 1 ? 0xc8efff : 0x5cbcea); } }
      for (let i = 0; i < 10; i++) { const k = tail + (head - tail) * (0.25 + 0.75 * rnd(i + Math.floor(real * 9 + i * 0.37) * 3)), v = at(k), g = fr(real * 9 + i * 0.37); this.puff(v.x - V1.x * 2 * g, v.y - 1.4 - 1.5 * g, v.z - V1.z * 2 * g, 2 + 3.4 * k * (0.6 + g), 0.55 * (1 - g), i % 3 ? 0xe8f7ff : 0x79bce4, i); }
      if (head > 0.98 && e < 0.1) for (let i = 0; i < 9; i++) { const g = fr(real * 2.6 + i / 9), a = p.dir + (rnd(i + 2) - 0.5) * 2.4, d = 9 * g; this.puff(E.x + Math.cos(a) * d, E.y + 5 * Math.sin(PI * g) - 1, E.z + Math.sin(a) * d, 3 + 4.4 * g, 0.95 * (1 - g), i % 3 ? FOAM : 0x8cc8ea, a); const h = 11 * g - 14 * g * g; G.drop.put(E.x + Math.cos(a) * d * 1.5, E.y + h, E.z + Math.sin(a) * d * 1.5, 0.38, 0.6, 0.38, 0, 0, 0, 0xbfeaff); }
      for (const h of p.hits) this.burst(h.x * U, this.y(h.x, h.y) + 5.5, h.y * U, now - h.at, 0.62, h.at * 7, 10, p.dir);
    }, dispose: () => { for (const q of [o, i2, path]) q.removeFromParent(); path.geometry.dispose(); for (const m of [A, B, w]) m.dispose(); } };
  }
  /** 큰 물결: 말려 드는 물마루가 마렌을 태우고 나아가며 뒤로 젖은 길을 남긴다 */
  private wave(p: Tide): Show {
    const G = this.G, U = this.st.unit, m = billowing(), o = new THREE.Mesh(G.curl, m), w = wake(), reach = this.a.heroes[p.hero].def.skills[1].range, path = this.strip(p.from, p.dir, reach + 20, p.r * 1.25, w), cx = Math.cos(p.dir), cy = Math.sin(p.dir); o.frustumCulled = false; o.renderOrder = 8; o.rotation.y = PI / 2 - p.dir; this.root.add(o); w.uniforms.uL.value = reach * U; m.uniforms.uW.value = p.r * 0.72 * U; let lx = p.from.x, ly = p.from.y;
    return { live: true, draw: (now, real) => {
      const t = now - p.at, stop = (p.gone || p.until) - p.at, e = t - stop, run = Math.hypot(p.pos.x - p.from.x, p.pos.y - p.from.y); if (stop <= 0) { o.visible = path.visible = false; return; }
      if (e <= 0) { const k = 1 - Math.exp(-0.4); lx = mix(lx, p.pos.x, k); ly = mix(ly, p.pos.y, k); } else { lx = mix(lx, p.pos.x + cx * 26, 0.12); ly = mix(ly, p.pos.y + cy * 26, 0.12); } const k = S(-0.12, 0.14, t) * (1 - S(0.05, 0.5, e)), X = (lx + cx * 16) * U, Z = (ly + cy * 16) * U, y = this.y(lx, ly), H = 10.5; m.uniforms.uT.value = real; m.uniforms.uK.value = k; m.uniforms.uF.value = S(0, 0.5, e); m.uniforms.uY.value = H; o.position.set(X, y - 0.2, Z); o.visible = k > 0.01; w.uniforms.uT.value = real; w.uniforms.uH.value = C01((run + 22) / (reach + 20)); w.uniforms.uA.value = S(0, 0.1, t) * (1 - S(0.4, 1.5, e)); path.visible = t > 0; if (t < 0) return;
      const W = p.r * 0.72 * U; for (let i = 0; i < 26; i++) { const u = (rnd(i) - 0.5) * 2, g = fr(real * 2.4 + rnd(i + 5)), f = 4 + 6 * g, h = H * k * (1 - 0.7 * u * u) * (1 - 0.7 * g * g) + 1, a = X + cx * f - cy * u * W, b = Z + cy * f + cx * u * W; if (k > 0.05) { this.puff(a, y + h * (0.55 + 0.4 * rnd(i + 9)), b, 1.8 + 2.4 * g, 0.85 * k * (1 - g), i % 4 ? FOAM : 0x86c6ea, i); if (i % 2) { const s = 0.12 + 0.22 * rnd(i + 2); G.drop.put(a + cx * 3 * g, y + h + 3 * Math.sin(PI * g), b + cy * 3 * g, s, s * 1.3, s, 0, 0, 0, 0xc8efff); } } }
      for (let i = 0; i < 14; i++) { const v = fr(real * 1.2 + rnd(i)), l = 10 + 60 * v, u = (rnd(i + 3) - 0.5) * p.r * 1.1; if (l > run + 20) continue; const a = lx - cx * l - cy * u, b = ly - cy * l + cx * u; this.puff(a * U, this.y(a, b) + 1.2 + 1.4 * v, b * U, 2.4 + 2.6 * v, 0.6 * (1 - v) * (1 - S(0, 0.5, e)), i % 3 ? FOAM : 0x7fbfe6, i, G.low); }
      for (const h of p.hits) this.burst(h.x * U, this.y(h.x, h.y) + 4, h.y * U, now - h.at, 0.8, h.x, 14, p.dir); if (e > 0) this.burst(X + cx * 6, y + 1, Z + cy * 6, e, 1.2, p.id, this.lite ? 14 : 26, p.dir);
    }, dispose: () => { o.removeFromParent(); path.removeFromParent(); path.geometry.dispose(); m.dispose(); w.dispose(); } };
  }
  /** 물보라 샘: 고인 물이 번지고 2초마다 물기둥이 터진다 */
  private spring(p: Tide): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, SEA), q = geyser(WAVES, R / 2.4), m = face('pool', c, p.id % 9), d = this.decal(p.pos, p.r * 1.14, [[G.murk, veil(0x062a4c)], [G.pond, m], [G.rim, light(c, 0, 2.6)], [G.hoop, light(0xe6faff, 0, 2)]], 0.14), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y); q.root.position.set(x, y + 0.2, z); this.root.add(q.root);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.until); if (p.gone && p.gone < p.at) { q.root.visible = false; d.on(0, 0); d.on(1, 0); return; } const k = S(-0.15, 0.2, t) * (1 - S(0, 0.9, e)), n = Math.min(2, Math.floor(Math.max(0, t) / SPRING.every)), v = t < 0 ? -1 : t - n * SPRING.every, cut = p.gone ? 1 - S(0, 0.4, e) : 1, b = v < 0 ? 0 : C01(v / 1.4) * (cut < 1 ? 1 : 1);
      q.update(real, v < 0 || b >= 1 || cut <= 0.02 ? 0 : b, k); m.uniforms.uT.value = real; m.uniforms.uA.value = 0.95 * k; m.uniforms.uG.value = S(-0.1, 0.5, t); m.uniforms.uP.value = v >= 0 && v < 0.7 ? v / 0.7 : 0; d.on(0, 0.85 * k, 1.12); d.on(1, 1, 1); d.on(2, 0.7 * k * (0.7 + 0.3 * Math.sin(real * 4)), 0.89); const g = C01(v / 0.5); d.on(3, v < 0 || g >= 1 ? 0 : 0.7 * (1 - g) * cut, 0.15 + 0.9 * g); if (k < 0.02 || t < 0) return;
      const near = v < 0 ? 0 : 1 - S(0.5, 1.1, v); if (v >= 0 && cut > 0.5) { this.burst(x, y + 1, z, v, 1.35, n * 5 + 1, this.lite ? 14 : 28); for (let i = 0; i < 16; i++) { const w = i * TAU / 16, f = C01(v / 0.7), o = R * (0.2 + 0.85 * (1 - (1 - f) ** 2)); if (f < 1) this.puff(x + Math.cos(w) * o, y + 1.4 + 3 * Math.sin(PI * f), z + Math.sin(w) * o, 2.2 + 2.2 * f, 0.6 * (1 - f), i % 3 ? FOAM : 0x7fc0e8, w); } }
      for (let i = 0; i < 12; i++) { const w = i * 2.4 + real * 0.7, f = fr(real * 0.6 + rnd(i)), o = R * (0.3 + 0.6 * rnd(i + 4)); this.puff(x + Math.cos(w) * o, y + 0.8 + 2.4 * f, z + Math.sin(w) * o, 2 + 2.4 * f, (0.35 + 0.35 * near) * k * Math.sin(PI * f), i % 3 ? 0xeaf8ff : 0x86c6ea, w, G.low); if (i % 2) this.seg(x + Math.cos(w) * o, y + 1 + 6 * f, z + Math.sin(w) * o, x + Math.cos(w) * o, y + 3 + 6 * f, z + Math.sin(w) * o, 0.7 * k * Math.sin(PI * f), 0xbff0ff); }
    }, dispose: () => { q.dispose(); d.dispose(); } };
  }
  /** 격류: 바다의 소용돌이가 열려 모든 것을 가운데로 감아 들이고, 마지막에 커다란 물기둥이 솟는다 */
  private whirl(p: Tide): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, SEA), K = M * 1.25, q = whirlpool(WAVES, K, R / K), top = geyser(WAVES, M * 1.55), m = face('pool', c, p.id % 9), d = this.decal(p.pos, p.r * 1.2, [[G.murk, veil(0x04213f)], [G.pond, m], [G.hoop, light(c, 0, 2.8)], [G.rim, light(this.hue(p.side, 0xbff0ff), 0, 2.6)]], 0.12), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y); q.root.position.set(x, y + 0.2, z); q.root.scale.y *= 0.72; top.root.position.set(x, y + 0.5, z); this.root.add(q.root, top.root);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.until); if (p.gone && p.gone < p.at) { q.root.visible = top.root.visible = false; d.on(0, 0); d.on(1, 0); return; }
      const open = S(-0.05, 0.4, t) * (1 - S(p.gone ? 0 : 0.25, p.gone ? 0.6 : 0.95, e)), last = p.gone ? 0 : C01(e / 1.4), k = S(-0.3, 0.2, t) * (1 - S(0.5, 1.5, e)), wind = 1.6 + 1.6 * S(WHIRL.sec - 1.2, WHIRL.sec, t); q.update(real, open, wind, p.side === 'player' ? 0.62 : 0.75); top.root.visible = e > 0 && last > 0 && last < 1; if (top.root.visible) top.update(real, last, 0);
      m.uniforms.uT.value = real; m.uniforms.uA.value = 0.7 * k; m.uniforms.uG.value = S(-0.2, 0.4, t); m.uniforms.uP.value = e > 0 ? C01(e / 0.8) : t < 0.6 && t > 0 ? t / 0.6 : 0; d.on(0, 0.6 * k, 1.12); d.on(1, 1, 1); const f = e > 0 && !p.gone ? C01(e / 0.6) : C01(t / 0.6); d.on(2, t < 0 || f >= 1 ? 0 : (1 - f) ** 1.3, 0.1 + 0.95 * (1 - (1 - f) ** 2.2)); d.on(3, 0.75 * open * (0.75 + 0.25 * Math.sin(real * 6)), 0.87); if (t < -0.3) return;
      if (t < 0) { for (let i = 0; i < 16; i++) { const v = S(-0.3, 0, t), w = i * TAU / 16 + real * 3, o = R * 0.5 * (1.3 - v); this.seg(x + Math.cos(w) * o, y + 1.5 + 9 * (1 - v), z + Math.sin(w) * o, x + Math.cos(w - 0.4) * o, y + 1 + 9 * (1 - v), z + Math.sin(w - 0.4) * o, 1.4 * v, i % 2 ? SHADE : 0xf4fcff, G.ink); } return; }
      this.burst(x, y + 1, z, t, 1.9, 3, this.lite ? 16 : 30); if (e < 0 || p.gone) for (let i = 0; i < 44; i++) { const g = fr(real * (0.45 + 0.25 * rnd(i)) + rnd(i + 3)), w = -(i * 2.4 + real * 1.4 * wind) - g * 3.4, o = R * mix(1.0, 0.16, g), h = y + 0.8 + 3.8 * (1 - g) * (0.5 + 0.7 * rnd(i + 7)), a = Math.sin(PI * g) * open; this.seg(x + Math.cos(w) * o, h, z + Math.sin(w) * o, x + Math.cos(w + 0.3) * o * 1.05, h + 0.3, z + Math.sin(w + 0.3) * o * 1.05, 1.3 * a, i % 3 ? 0xf4fcff : SHADE, G.ink); if (i % 3 === 0) this.puff(x + Math.cos(w) * R * (0.9 + 0.12 * rnd(i)), y + 2.6 + 3 * g, z + Math.sin(w) * R * (0.9 + 0.12 * rnd(i)), 3.4 + 2.6 * g, 0.75 * a, i % 2 ? FOAM : 0x7fbfe6, w); }
      if (e > 0 && !p.gone) { this.burst(x, y + 2, z, e, 2.6, 7, this.lite ? 22 : 44); this.burst(x, y + 12, z, e - 0.2, 2, 11, this.lite ? 12 : 26); for (let i = 0; i < 24; i++) { const w = i * TAU / 24, v = C01(e / 0.9), o = R * (0.15 + 0.95 * (1 - (1 - v) ** 2)); this.puff(x + Math.cos(w) * o, y + 2 + 5 * Math.sin(PI * v), z + Math.sin(w) * o, 3.6 + 3.2 * v, 0.7 * (1 - v), i % 3 ? FOAM : 0x5aa6d8, w); } if (e < 0.2) this.orb(x, y + 10, z + 2, 20 * (1 - e / 0.2), 0x3a90c0); }
    }, dispose: () => { q.dispose(); top.dispose(); d.dispose(); } };
  }
  /** 물살을 실은 평타가 터지는 자리 */
  private splash(p: Tide): Show { const U = this.st.unit; return { live: true, draw: (now) => { const t = now - p.at, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y); this.burst(x, y + 5, z, t, 0.9, p.id, 18, p.dir); if (t < 0.4) for (let i = 0; i < 7; i++) { const w = p.dir + (i - 3) * 0.24, o = 3 + 16 * (1 - (1 - t / 0.4) ** 2), k = 1 - t / 0.4; this.seg(x + Math.cos(w) * (o - 4), y + 4, z + Math.sin(w) * (o - 4), x + Math.cos(w) * o, y + 4, z + Math.sin(w) * o, 2 * k, i % 2 ? 0x4aaee0 : 0xf4fcff, this.G.ink); } }, dispose: () => { /* 따로 지은 것이 없다 */ } }; }

  /* ───────────── 마그나 ───────────── */

  /** 자기장 덫: 검은 쇳가루가 힘의 줄을 따라 눕고, 두 극 사이로 불꽃 줄기가 튄다 */
  private field(p: Tide): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, GOLD), m = face('iron', c, p.id % 9), d = this.decal(p.pos, p.r * 1.08, [[G.murk, veil(IRON)], [G.pond, m], [G.hoop, light(c, 0, 3)], [G.rim, light(c, 0, 2.6)]]), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), T = new THREE.Vector3();
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.until); if (p.gone && p.gone < p.at) { d.on(0, 0); d.on(1, 0); return; } const k = S(-0.05, 0.15, t) * (1 - S(0, 0.6, e)), beat = t < 0 ? 0 : 1 - fr(t / FIELD.every), tick = Math.floor(real * 18); m.uniforms.uT.value = real; m.uniforms.uA.value = k; m.uniforms.uG.value = 0.25 + 0.8 * S(-0.05, 0.3, t); m.uniforms.uP.value = beat ** 3; d.on(0, 0.85 * k, 1.12); d.on(1, 1, 1); const q = fr(Math.max(0, t) / FIELD.every); d.on(2, 0.75 * k * q * (e < 0 ? 1 : 0), 1 - 0.8 * q); d.on(3, 0.8 * k, 0.86);
      if (t < 0) { this.tip(p.hero, p.dir, T); const v = S(-0.3, 0, t); for (let i = 0; i < 3; i++) this.arc(T.x, T.y, T.z, mix(T.x, x, v), mix(T.y, y + 1, v), mix(T.z, z, v), 5 + i * 2, 0.8 * v, c, tick + i * 17); return; } if (k < 0.02) return;
      const px = 0.26 * R; for (let i = 0; i < 4; i++) { const s = tick + i * 31, on = rnd(s) > 0.35; if (!on) continue; const w = i * 1.6 + rnd(s + 3), o = R * (0.6 + 0.35 * rnd(s + 5)); this.arc(x + (i % 2 ? px : -px), y + 1, z, x + Math.cos(w) * o, y + 0.6, z + Math.sin(w) * o, 4 + 3 * rnd(s + 9), 0.75 * k, i % 2 ? c : 0xfff2c0, s); } this.arc(x - px, y + 1, z, x + px, y + 1, z, 7 + Math.sin(real * 9), 1.1 * k, c, tick);
      for (let i = 0; i < 12; i++) { const w = i * TAU / 12 + real * 0.8 * (i % 2 ? 1 : -1), o = R * (0.35 + 0.5 * rnd(i + 2)), h = y + 1.2 + 3 * rnd(i) + 0.7 * Math.sin(real * 6 + i * 2) + 1.4 * beat ** 2, s = (1.3 + 1.1 * rnd(i + 5)) * k; this.scrap(x + Math.cos(w) * o + (rnd(tick + i) - 0.5) * 0.4, h, z + Math.sin(w) * o, s, real * 3 + i, i, real * 2); }
      for (let i = 0; i < 20; i++) { const g = fr(real * 1.1 + rnd(i)), w = i * 2.4, o = R * (1 - 0.75 * g); this.seg(x + Math.cos(w) * o, y + 0.8 + 3 * g, z + Math.sin(w) * o, x + Math.cos(w) * (o + 2.6), y + 0.6 + 3 * g, z + Math.sin(w) * (o + 2.6), 0.8 * Math.sin(PI * g) * k, i % 3 ? IRON : c, i % 3 ? G.ink : G.spark); }
      for (const h of p.hits) { const s = now - h.at; if (s < FIELD.hold) for (let i = 0; i < 3; i++) { const w = i * 2.1 + real * 5; this.arc(h.x * U + Math.cos(w) * 3, y + 1, h.y * U + Math.sin(w) * 3, h.x * U - Math.cos(w) * 3, y + 7, h.y * U - Math.sin(w) * 3, 1, 0.7, 0xfff2c0, tick + i * 5); } }
    }, dispose: () => d.dispose() };
  }
  /** 고철 낙하: 덩이가 차례로 떨어져 박힌다. 자기장에 이끌린 덩이는 푸른 불꽃을 끌고 온다 */
  private lumps(p: Tide): Show {
    const G = this.G, U = this.st.unit, R = LUMP.r * U, c = this.hue(p.side, GOLD), L = p.spots.map((s, i) => { const q = scrapChunk(GOLD, M * 1.35, p.id % 7 + i + 1), at = { x: s.x, y: s.y }; q.root.position.set(s.x * U, this.y(s.x, s.y), s.y * U); q.root.visible = false; this.root.add(q.root); return { q, x: s.x * U, z: s.y * U, y: this.y(s.x, s.y), d: this.decal(at, LUMP.r, [[G.scar, veil(0x120d0a)], [G.rim, light(c, 0, 2.6)], [G.hoop, light(c, 0, 2.8)]]) }; });
    return { live: true, draw: (now, real) => { L.forEach((l, i) => {
      const t = now - p.born - LUMP.at[i], off = p.gone && p.gone - p.born < LUMP.at[i], hot = p.spots[i].hot; if (off || t < -LUMP.fall) { l.q.root.visible = false; l.d.on(0, 0); l.d.on(1, off ? 0 : 0.35 * S(0, 0.2, now - p.born), 0.9); l.d.on(2, 0); return; }
      const v = C01((t + LUMP.fall) / LUMP.fall), fade = S(0.7, 1.4, t); l.q.update(real, t < 0 ? 0.8 * v : C01(0.8 + t / 0.6), fade); if (t < 0) { l.d.on(0, 0.55 * v, 0.35 + 0.35 * v); l.d.on(1, 0.7, 0.95 - 0.15 * v); l.d.on(2, 0); const h = l.y + 30 * (1 - v * v) + 3; for (let j = 0; j < 4; j++) this.seg(l.x + (j - 1.5) * 1.2, h + 9 + 4 * rnd(j), l.z, l.x + (j - 1.5) * 1.2, h + 1, l.z, 1, j % 2 ? 0x2c211a : 0xe8dcc8, G.ink); if (hot || v > 0.3) this.arc(l.x, h, l.z, l.x + 3, l.y, l.z, 1, 0.5, c, Math.floor(real * 20) + i); return; }
      const f = C01(t / 0.4); l.d.on(0, 0.85 * (1 - S(0.8, 1.5, t)), 0.85); l.d.on(1, 0); l.d.on(2, 0.9 * (1 - f), 0.2 + 0.85 * f); this.quake(l.x, l.y, l.z, R * 0.72, t, this.lite ? 6 : 9, hot ? 1 : 0); if (t < 0.14) { this.orb(l.x, l.y + 2, l.z + 1, 9 * (1 - t / 0.14), hot ? 0x9fd4ff : 0xffc070); } if (hot && t < 0.45) for (let j = 0; j < 4; j++) { const w = j * PI / 2 + real * 3; this.arc(l.x, l.y + 2.5, l.z, l.x + Math.cos(w) * R, l.y + 0.5, l.z + Math.sin(w) * R, 3, 1.1 * (1 - t / 0.45), j % 2 ? VOLT : 0xbfdcff, Math.floor(real * 24) + j * 7); }
      for (let j = 0; j < 4; j++) { const w = j * 1.7 + i, sp = 7 + 7 * rnd(j + i), h = 13 * t - 26 * t * t; if (h > -1) this.scrap(l.x + Math.cos(w) * sp * t, l.y + h + 0.5, l.z + Math.sin(w) * sp * t, 1.1 * (1 - f * 0.4), t * 12 + j, j, t * 9); }
    }); }, dispose: () => { for (const l of L) { l.q.dispose(); l.d.dispose(); } } };
  }
  /** 거대 자석: 자석의 두 극에서 힘의 줄이 부채꼴로 뻗고, 쇳가루와 고철이 그 줄을 타고 빨려 든다 */
  private tug(p: Tide): Show {
    const G = this.G, U = this.st.unit, half = this.a.heroes[p.hero].def.skills[2].size * PI / 180, c = this.hue(p.side, GOLD), T = new THREE.Vector3(), m = face('iron', c, p.id % 9), d = this.decal(p.from, 62, [[G.murk, veil(IRON)], [G.pond, m], [G.hoop, light(c, 0, 3)]]), fan = this.fan(p.from, p.dir, half, p.r, c);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, span = TUG.hit - TUG.late, e = t - (p.gone ? p.gone - p.at : span), k = S(-0.25, 0.05, t) * (1 - S(0, 0.35, e)), tick = Math.floor(real * 20), L = p.r * U; this.tip(p.hero, p.dir, T); const y = this.y(p.pos.x, p.pos.y), gx = p.pos.x * U, gz = p.pos.y * U; d.move(p.pos); fan.m.uniforms.uT.value = real; fan.m.uniforms.uA.value = k; fan.m.uniforms.uG.value = S(-0.2, 0.12, t); m.uniforms.uT.value = real; m.uniforms.uA.value = 0.8 * k; m.uniforms.uG.value = 1; m.uniforms.uP.value = 0.5; d.on(0, 0.7 * k, 1); d.on(1, 1, 1); const f = e > 0 && !p.gone ? C01(e / 0.4) : 1; d.on(2, 1 - f, 0.2 + 1.1 * f); if (k < 0.02 && e > 0.7) return;
      if (e < 0.05) for (let i = 0; i < 9; i++) { const w = p.dir + (i / 8 - 0.5) * 2 * half, far = L * (0.75 + 0.25 * rnd(tick + i)) * S(-0.2, 0.1, t); this.arc(T.x, T.y, T.z, gx + Math.cos(w) * far, y + 1.5, gz + Math.sin(w) * far, 5 * Math.sin(i * 1.7) + 4, (i % 3 ? 0.6 : 1) * k, i % 3 ? c : 0xfff2c0, tick + i * 13); }
      for (let i = 0; i < 46; i++) { const g = fr(real * 1.9 + rnd(i)), w = p.dir + (rnd(i + 3) - 0.5) * 2 * half * (1 - 0.35 * g), o = L * (1 - g * g * 0.94), h = mix(y + 1 + 5 * rnd(i + 6), T.y, g * g), X = gx + Math.cos(w) * o, Z = gz + Math.sin(w) * o; this.seg(X, h, Z, X + Math.cos(w) * (3 + 6 * g), h - 0.4, Z + Math.sin(w) * (3 + 6 * g), 1 * k * Math.sin(PI * g), i % 3 ? 0x1a130d : c, i % 3 ? G.ink : G.spark); if (i % 4 === 0) this.scrap(X, h + 1, Z, 1.8 * k * Math.sin(PI * Math.min(1, g + 0.1)), real * 9 + i, i, real * 7); }
      if (e < 0) for (let i = 0; i < 6; i++) { const g = fr(real * 1.5 + i / 6), o = L * (1 - g), w = p.dir + (rnd(i + Math.floor(real * 1.5 + i / 6)) - 0.5) * half * 1.4; G.dust.put(gx + Math.cos(w) * o, y + 1.4, gz + Math.sin(w) * o, 4, 2.6, 1, LEAN, 0, i, i % 2 ? DUST : 0x6a5a4e); }
      if (e >= 0 && !p.gone) { this.quake(T.x, y, T.z, 9, e, 8); if (e < 0.16) this.orb(T.x, T.y, T.z + 1, 12 * (1 - e / 0.16), 0xffd890); for (const h of p.hits) { const s = now - h.at, X = h.x * U, Z = h.y * U; if (s < TUG.stun) for (let i = 0; i < 3; i++) this.arc(X + Math.cos(i * 2 + real * 7) * 3, y + 1, Z + Math.sin(i * 2 + real * 7) * 3, X, y + 8, Z, 1, 0.8 * (1 - s / TUG.stun), 0xfff2c0, tick + i * 9); } }
    }, dispose: () => { d.dispose(); fan.o.removeFromParent(); fan.o.geometry.dispose(); fan.m.dispose(); } };
  }
  /** 부채꼴 땅 그림: 검은 쇳가루 위로 힘의 줄이 자석 쪽으로 흐른다 */
  private fan(from: { x: number; y: number }, dir: number, half: number, r: number, c: number): { o: THREE.Mesh; m: THREE.ShaderMaterial } {
    const g = new THREE.PlaneGeometry(1, 1, 22, 14), P = g.attributes.position, U = this.st.unit; for (let i = 0; i < P.count; i++) { const w = dir + P.getX(i) * 2 * half, o = (P.getY(i) + 0.5) * r + 12, X = from.x + Math.cos(w) * o, Y = from.y + Math.sin(w) * o; P.setXYZ(i, X * U, this.y(X, Y) + 0.26, Y * U); }
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetUnits: -2500, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uG: { value: 0 }, uC: { value: new THREE.Color(c) } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float uT,uA,uG; uniform vec3 uC; ${NOISE}
void main(){ float v=u.y; if(v>uG) discard; float x=u.x-.5; float ln=smoothstep(.6,.96,.5+.5*cos(x*50.+1.4*sin(v*3.1416)*sign(x))+.3*(ns(vec2(x*60.,v*24.))-.5)); float gr=smoothstep(.36,.62,ns(vec2(x*70.,v*26.+uT*9.))); float pul=pow(.5+.5*sin(v*26.+uT*15.),6.); float ed=smoothstep(.5,.43,abs(x)+.03*(ns(vec2(v*12.,1.))-.5)); vec3 c=mix(vec3(.02,.016,.018),vec3(.09,.07,.06),tb(u*7.)); c=mix(c,uC*1.3,ln*gr*.9); c+=uC*(pul*.45+smoothstep(.41,.46,abs(x))*.8); gl_FragColor=vec4(c,uA*ed*(.74*smoothstep(1.,.7,v/max(uG,.01))+.2*pul)*smoothstep(0.,.08,v));${TAIL}` }), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 4; this.root.add(o); return { o, m };
  }
  /** 역극성: 하늘에서 거대한 말굽자석이 내려와 땅에 박히고, 모든 쇠가 감겨 들다가 극이 뒤집히며 푸른 충격으로 튕겨 나간다 */
  private pole(p: Tide): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = this.hue(p.side, GOLD), K = M * 1.5, q = bigMagnet(GOLD, K), m = face('iron', c, p.id % 9), d = this.decal(p.pos, p.r * 1.06, [[G.murk, veil(IRON)], [G.pond, m], [G.hoop, light(c, 0, 3)], [G.rim, light(VOLT, 0, 3.4)], [G.scar, veil(0x0c0a0c)]]), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y); q.root.position.set(x, y + 0.3, z); this.root.add(q.root);
    return { live: true, draw: (now, real) => {
      const t = now - p.at, cut = p.gone && p.gone < p.at + POLE.hold ? now - p.gone : -1, e = cut >= 0 ? -1 : t - POLE.hold, tick = Math.floor(real * 20), late = S(1, 1.5, cut >= 0 ? cut * 1.3 + 0.7 : e), k = S(-0.15, 0.1, t) * (1 - late), charge = S(0, 0.25, t); q.update(real, C01((t + POLE.late) / POLE.late), charge, e < 0 ? 0 : Math.max(0.001, C01(e / 0.9)), S(0.75, 1.5, cut >= 0 ? cut * 1.4 : e));
      m.uniforms.uT.value = real; m.uniforms.uA.value = 0.95 * k; m.uniforms.uG.value = 0.2 * S(-0.4, 0, t) + 0.82 * S(0, 0.3, t); m.uniforms.uP.value = e >= 0 ? 1 - S(0, 0.7, e) : 0.3 + 0.7 * S(0.6, 1.5, t); m.uniforms.uF.value = e >= 0 ? 1 : 0; d.on(0, 0.9 * k + 0.4 * S(-0.5, 0, t) * (t < 0 ? 1 : 0), 1.1); d.on(1, 1, 1); d.on(4, e > 0 ? 0.7 * k : 0, 0.8);
      if (e < 0) { const g = fr(Math.max(0, t) * 2.2); d.on(2, t > 0 ? 0.9 * g * k : 0.7 * S(-0.5, -0.1, t), t > 0 ? 1.02 - 0.85 * g : 0.98); d.on(3, 0); } else { const g = C01(e / 0.5), g2 = C01((e - 0.1) / 0.7); d.on(2, 0.9 * (1 - g2) * (g2 > 0 ? 1 : 0), 0.1 + 1.05 * g2); d.on(3, (1 - g) ** 1.2 * 1.2, 0.1 + 1.1 * (1 - (1 - g) ** 2.6)); }
      if (t < 0) { const v = S(-0.45, 0, t), h = y + 58 * (1 - v * v); for (let i = 0; i < 9; i++) { const w = i * TAU / 9, o = 9; this.seg(x + Math.cos(w) * o, h + 26, z + Math.sin(w) * o, x + Math.cos(w) * o, h + 6, z + Math.sin(w) * o, 1.3 * v, i % 2 ? 0x2c211a : 0xffe2a0, i % 2 ? G.ink : G.spark); } return; }
      this.quake(x, y, z, R * 0.55, t, this.lite ? 9 : 15); if (t < 0.18) this.orb(x, y + 5, z + 2, 26 * (1 - t / 0.18), 0xffc870);
      if (e < 0 && k > 0.05) { for (let i = 0; i < 7; i++) { const s = tick + i * 23, w = i * 0.9 + rnd(s), o = R * (0.65 + 0.33 * rnd(s + 2)); if (rnd(s + 7) > 0.25) this.arc(x + (i % 2 ? 1 : -1) * 0.95 * K, y + 3, z, x + Math.cos(w) * o, y + 1, z + Math.sin(w) * o, 7 * rnd(s + 4) + 3, (i % 3 ? 0.8 : 1.3) * k, i % 3 ? c : 0xfff2c0, s); }
        for (let i = 0; i < 54; i++) { const g = fr(real * (1 + 0.5 * rnd(i)) + rnd(i + 1)), w = i * 2.4 + g * 1.6, o = R * (1 - 0.82 * g * g), X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o, h = y + 1 + 9 * g * g * rnd(i + 4); this.seg(X, h, Z, X + Math.cos(w) * (3 + 5 * g), h - 0.3, Z + Math.sin(w) * (3 + 5 * g), 1.1 * Math.sin(PI * g) * k, i % 3 ? 0x1a130d : c, i % 3 ? G.ink : G.spark); if (i % 4 === 0) this.scrap(X, h + 1, Z, 2.6 * Math.sin(PI * Math.min(1, g + 0.12)) * k, real * 7 + i, i, real * 5); }
        for (let i = 0; i < 8; i++) { const g = fr(real * 1.2 + i / 8), w = i * 2.4; G.dust.put(x + Math.cos(w) * R * (1 - g), y + 1.5, z + Math.sin(w) * R * (1 - g), 6, 3.6, 1, LEAN, 0, i, i % 2 ? DUST : 0x6a5a4e); } }
      if (e >= 0) { this.quake(x, y, z, R * 0.8, e, this.lite ? 10 : 18, 1); if (e < 0.22) { this.orb(x, y + 8, z + 3, 40 * (1 - e / 0.22), 0x2f6fe0); this.orb(x, y + 8, z + 3.4, 12 * (1 - e / 0.22), 0xffffff); } if (e < 0.6) { const f = 1 - e / 0.6; for (let i = 0; i < 26; i++) { const w = i * TAU / 26 + rnd(i) * 0.2, o = R * (0.12 + 1.05 * (1 - (1 - e / 0.6) ** 2)) * (0.8 + 0.3 * rnd(i + 2)); this.seg(x + Math.cos(w) * o * 0.7, y + 2, z + Math.sin(w) * o * 0.7, x + Math.cos(w) * o, y + 2 + 3 * rnd(i), z + Math.sin(w) * o, 1.7 * f, i % 3 ? VOLT : 0xcfe6ff); if (i % 2) this.scrap(x + Math.cos(w) * o, y + 3 + 12 * e * (1 - e) * rnd(i + 5) * 3, z + Math.sin(w) * o, 2.6 * f, e * 18 + i, i, e * 14); } for (let i = 0; i < 6; i++) { const w = i * TAU / 6 + 0.3; this.arc(x, y + 6, z, x + Math.cos(w) * R * (1 - f * 0.6), y + 1, z + Math.sin(w) * R * (1 - f * 0.6), 4, 2 * f, i % 2 ? VOLT : 0xbfdcff, tick + i * 11); } } }
    }, dispose: () => { q.dispose(); d.dispose(); } };
  }

  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); this.tips.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; this.root.removeFromParent(); }
}
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), X0 = new THREE.Vector3(1, 0, 0), X1 = new THREE.Matrix4(), E1 = new THREE.Euler(), Q1 = new THREE.Quaternion(), EYE = new THREE.Vector3(0, 0.8, 0.6), EBB_ = 1.5;
/** 스킬이 뿜어 나오는 자리로 쓰는 도구의 끝 */
const TOOL: Record<string, string> = { linnea: 'staff', maren: 'muzzle', magna: 'magnet' };

/** 이름표에 띄울 상태 글 (없으면 빈 글) */
export function tideWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u); if (!h) return ''; if (h.def.key === 'magna' && h.tide.scrap) return `쇳조각 ${h.tide.scrap}`; if (a.tides.length && sheltered(a, h.side, u.pos)) return '성소 안'; return h.def.key === 'maren' && h.tide.surge ? '물살' : '';
}
