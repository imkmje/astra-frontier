/**
 * 케흐트가 벗어 놓은 「허물」: 무릎을 끌어안고 웅크린 몸 꼴의 빈 껍질. 등이 갈라져 있고 눈 자리가 뚫려 속이 들여다보인다.
 * 길이는 장면 단위(영웅 키가 12쯤, 허물은 7.5쯤). 우리 편은 연둣빛 금과 고리, 적은 붉은 금과 고리.
 * 모양은 처음 한 번만 짓고 나눠 쓴다 (disposeHusks 로 버린다). 깨지고 바스러지는 움직임은 셰이더가 조각마다 옮긴다.
 */
import * as THREE from 'three';

type P3 = [number, number, number];
const PI = Math.PI, S = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, fr = (x: number) => x - Math.floor(x), rnd = (i: number) => fr(Math.sin(i * 127.1 + 3.7) * 43758.55);
/** 허물의 키와 폭 (장면 단위) */
export const HUSK_SIZE = { tall: 7.5, wide: 5.2 };

/* ───────────── 모양: 몸의 뼈대를 둥글게 부풀린 겉면 ───────────── */
type Bone = [P3, P3, number, number];
interface Pose { bones: Bone[]; head: P3; /** 고개 숙임 */ nod: number; top: number; box: [P3, P3]; /** 등의 갈라진 틈: 아래, 위, 반폭 */ slit: [number, number, number]; cell: number }
const both = (a: P3, b: P3, r0: number, r1: number): Bone[] => [1, -1].map((s): Bone => [[a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], r0, r1]);
const CROUCH: Pose = { head: [0, 0.99, 0.2], nod: 0.45, top: 1.13, box: [[-0.52, -0.04, -0.48], [0.52, 1.2, 0.58]], slit: [0.42, 0.9, 0.055], cell: 0.036,
  bones: [[[0, 0.27, -0.14], [0, 0.5, -0.1], 0.17, 0.17], [[0, 0.5, -0.1], [0, 0.76, 0.02], 0.17, 0.18], [[0, 0.78, 0.04], [0, 0.92, 0.14], 0.085, 0.07], ...both([0.05, 0.8, 0.0], [0.24, 0.77, 0.03], 0.11, 0.105), ...both([0.25, 0.76, 0.04], [0.34, 0.5, 0.17], 0.095, 0.08), ...both([0.34, 0.5, 0.17], [0.12, 0.42, 0.4], 0.095, 0.075), ...both([0.12, 0.42, 0.4], [0.03, 0.4, 0.44], 0.062, 0.05), ...both([0.1, 0.24, -0.12], [0.2, 0.52, 0.24], 0.12, 0.09), ...both([0.2, 0.52, 0.24], [0.17, 0.09, 0.08], 0.088, 0.062), ...both([0.17, 0.045, 0.04], [0.19, 0.03, 0.26], 0.058, 0.045), ...both([0.1, 0.72, -0.12], [0.24, 0.1, -0.3], 0.1, 0.06), [[0, 0.7, -0.14], [0, 0.08, -0.34], 0.1, 0.06]] };
const STAND: Pose = { head: [0, 1.67, 0.1], nod: 0.35, top: 1.83, box: [[-0.6, -0.04, -0.46], [0.6, 1.9, 0.42]], slit: [0.75, 1.52, 0.06], cell: 0.042,
  bones: [[[0, 0.98, 0], [0, 1.2, 0], 0.17, 0.17], [[0, 1.2, 0], [0, 1.38, 0.0], 0.18, 0.2], [[0, 1.44, 0.02], [0, 1.6, 0.07], 0.085, 0.07], ...both([0.05, 1.46, 0], [0.27, 1.45, 0], 0.11, 0.12), ...both([0.29, 1.43, 0], [0.38, 1.16, -0.02], 0.115, 0.09), ...both([0.38, 1.16, -0.02], [0.37, 0.92, 0.1], 0.115, 0.095), ...both([0.37, 0.9, 0.11], [0.34, 0.8, 0.14], 0.06, 0.05), ...both([0.1, 0.92, 0], [0.16, 0.5, 0.04], 0.12, 0.085), ...both([0.16, 0.5, 0.04], [0.18, 0.08, -0.02], 0.08, 0.06), ...both([0.18, 0.045, -0.03], [0.22, 0.03, 0.16], 0.058, 0.045), ...both([0.15, 1.38, -0.12], [0.32, 0.42, -0.28], 0.09, 0.05), [[0, 1.38, -0.16], [0, 0.4, -0.34], 0.09, 0.05], ...both([0.08, 1.38, -0.15], [0.17, 0.4, -0.33], 0.09, 0.05)] };
function field(P: Pose, x: number, y: number, z: number): number {
  let d = 9; const K = 0.045, join = (e: number) => { const h = Math.max(K - Math.abs(d - e), 0) / K; d = Math.min(d, e) - h * h * K * 0.25; };
  for (const [a, b, r0, r1] of P.bones) { const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez))); join(Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t, z - a[2] - ez * t) - r0 - (r1 - r0) * t); }
  d -= 0.012 * Math.max(0, 1 - fr(y * 8.6 + 0.35)) * S(P.head[1] - 0.1, P.head[1] - 0.16, y); // 겹친 판의 줄이 옆모습에도 비친다
  // 머리: 위가 넓고 턱이 좁은 알
  const [hx, hy, hz] = P.head, c = Math.cos(P.nod), s = Math.sin(P.nod), px = x - hx, py = (y - hy) * c + (z - hz) * s, pz = (z - hz) * c - (y - hy) * s, w = 0.094 * (1 - 0.3 * S(0, -0.13, py)); join((Math.hypot(px / w, py / 0.135, pz / 0.118) - 1) * 0.09);
  return d - 0.004 * Math.sin(x * 47 + y * 31) * Math.sin(z * 43 - y * 27);
}
/** 겉면을 세모로 (칸마다 점 하나를 두고 잇는다) */
function build(P: Pose, tall: number): THREE.BufferGeometry {
  const [lo, hi] = P.box, h = P.cell, n = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1), [nx, ny, nz] = n, id = (i: number, j: number, k: number) => (k * ny + j) * nx + i, F = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = field(P, lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const V: number[] = [], at = new Int32Array(F.length).fill(-1), E: Array<[number, number]> = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const f = Array.from({ length: 8 }, (_, c) => F[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]); if (f.every((q) => q > 0) || f.every((q) => q <= 0)) continue; let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of E) if ((f[a] > 0) !== (f[b] > 0)) { const t = f[a] / (f[a] - f[b]), g = (s: number) => ((a >> s) & 1) + (((b >> s) & 1) - ((a >> s) & 1)) * t; x += g(0); y += g(1); z += g(2); m++; } at[id(i, j, k)] = V.length / 3; V.push(lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h); }
  const T: number[] = [], quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) T.push(a, c, b, a, d, c); else T.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const f = F[id(i, j, k)] > 0; if (f !== F[id(i + 1, j, k)] > 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], f); if (f !== F[id(i, j + 1, k)] > 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], f); if (f !== F[id(i, j, k + 1)] > 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], f); }
  // 깨질 때 한 덩이로 움직일 조각들
  const seeds: P3[] = []; for (let i = 0; seeds.length < 40 && i < 900; i++) { const q = Math.floor(rnd(i + 9) * V.length / 3) * 3, p: P3 = [V[q], V[q + 1], V[q + 2]]; if (seeds.every((e) => Math.hypot(e[0] - p[0], e[1] - p[1], e[2] - p[2]) > (P === STAND ? 0.2 : 0.15))) seeds.push(p); }
  const k = tall / P.top, pos: number[] = [], nor: number[] = [], cen: number[] = [], ran: number[] = [], e = 0.02, NV: number[] = [];
  for (let o = 0; o < V.length; o += 3) { const x = V[o], y = V[o + 1], z = V[o + 2], gx = field(P, x + e, y, z) - field(P, x - e, y, z), gy = field(P, x, y + e, z) - field(P, x, y - e, z), gz = field(P, x, y, z + e) - field(P, x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; NV.push(gx / l, gy / l, gz / l); }
  for (let i = 0; i < T.length; i += 3) {
    const m: P3 = [0, 1, 2].map((a) => (V[T[i] * 3 + a] + V[T[i + 1] * 3 + a] + V[T[i + 2] * 3 + a]) / 3) as P3; let best = 0, bd = 9; seeds.forEach((g, j) => { const d = Math.hypot(g[0] - m[0], g[1] - m[1], g[2] - m[2]) + 0.03 * Math.sin(m[0] * 40 + m[1] * 33 + j); if (d < bd) { bd = d; best = j; } });
    for (let a = 0; a < 3; a++) { const o = T[i + a] * 3, x = V[o], y = V[o + 1], z = V[o + 2]; pos.push(x * k, Math.max(0, y) * k, z * k); nor.push(NV[o], NV[o + 1], NV[o + 2]); cen.push(seeds[best][0] * k, seeds[best][1] * k, seeds[best][2] * k); ran.push(best); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aCen', new THREE.Float32BufferAttribute(cen, 3)); g.setAttribute('aRan', new THREE.Float32BufferAttribute(ran, 1)); g.computeBoundingSphere(); return g;
}

/* ───────────── 재질 ───────────── */
/** crack 금 0~1 · burst 터진 지 몇 초 · fall 바스러진 정도 0~1 · lit 금빛 세기 · size 한 단위의 길이 */
interface Dials { uCrack: { value: number }; uBurst: { value: number }; uFall: { value: number }; uLit: { value: number }; uTime: { value: number }; uUnit: { value: number }; uTint: { value: THREE.Color }; uTop: { value: number }; uHead: { value: THREE.Vector4 }; uSlit: { value: THREE.Vector3 } }
const dials = (tint: number, unit: number, P: Pose): Dials => ({ uTop: { value: P.top }, uHead: { value: new THREE.Vector4(...P.head, P.nod) }, uSlit: { value: new THREE.Vector3(...P.slit) }, uCrack: { value: 0 }, uBurst: { value: 0 }, uFall: { value: 0 }, uLit: { value: 1 }, uTime: { value: 0 }, uUnit: { value: unit }, uTint: { value: new THREE.Color(tint) } });
const HEAD = 'uniform float uCrack,uBurst,uFall,uLit,uTime,uUnit; uniform vec3 uTint; uniform float uTop; uniform vec4 uHead; uniform vec3 uSlit;';
function shellMat(D: Dials): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide, shadowSide: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, D);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD} attribute vec3 aCen; attribute float aRan; varying vec3 vAt;
float hr(float n){ return fract(sin(n*127.1+3.7)*43758.55); }
mat3 spun(vec3 a,float t){ a=normalize(a); float c=cos(t),s=sin(t),o=1.-c; return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c); }
vec3 ax(){ return vec3(hr(aRan+1.)-.5,hr(aRan+2.)-.5,hr(aRan+3.)-.5)+.01; }
float turn(){ float f=max(0.,uFall*1.7-.7*(1.-clamp(aCen.y/uUnit,0.,1.))-.15*hr(aRan+8.)); return uBurst*(5.+8.*hr(aRan))+f*2.6; }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif(uBurst>0.||uFall>0.) objectNormal=spun(ax(),turn())*objectNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvAt=position/uUnit;
if(uBurst>0.||uFall>0.){ float f=clamp(uFall*1.7-.7*(1.-clamp(aCen.y/uUnit,0.,1.))-.15*hr(aRan+8.),0.,1.); vec3 q=spun(ax(),turn())*(position-aCen); vec3 d=normalize(vec3(aCen.x,0.,aCen.z)+vec3(hr(aRan+4.)-.5,0.,hr(aRan+5.)-.5)*uUnit*.3);
 vec3 c=aCen; c+=d*uUnit*(uBurst*(.7+.8*hr(aRan+6.))+f*.12); c.y+=uUnit*(uBurst*(.5+1.1*hr(aRan+7.))-3.1*uBurst*uBurst)-aCen.y*f*f; c.y=max(c.y,.02*uUnit);
 transformed=c+q*(1.-smoothstep(.45,.95,uBurst))*(1.-smoothstep(.55,1.,f)); transformed.y=max(transformed.y,.01*uUnit); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD} varying vec3 vAt; float gCut=0.,gUp=0.;
float h1(float n){ return fract(sin(n*127.1+3.7)*43758.55); }
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=0.; for(int k=0;k<8;k++){ vec3 o=vec3(k&1,(k>>1)&1,k>>2); vec3 w=mix(1.-f,f,o); a+=h3(i+o).x*w.x*w.y*w.z; } return a; }
float vein(vec3 p){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z),r=g+h3(i+g)-f; float d=dot(r,r); if(d<a){b=a;a=d;}else if(d<b)b=d; } return sqrt(b)-sqrt(a); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 q=vAt*uTop; float n=vn(vAt*34.)*.6+vn(vAt*90.)*.4, bare=smoothstep(uHead.y-.16,uHead.y-.1,q.y);
// 뚫린 곳: 등의 갈라진 틈과 두 눈
float sw=uSlit.z*smoothstep(uSlit.x,uSlit.x+.12,q.y)*smoothstep(uSlit.y,uSlit.y-.1,q.y)*(.55+.9*vn(vec3(q.y*26.,1.,sign(q.x)))); if(q.z<-.02&&abs(q.x-.025*sin(q.y*23.))<sw) discard;
vec3 d=q-uHead.xyz; float cn=cos(uHead.w),sn=sin(uHead.w); vec2 e=vec2(abs(d.x)-.042,d.y*cn+d.z*sn+.005); if(d.z*cn-d.y*sn>.03&&dot(e/vec2(.027,.018),e/vec2(.027,.018))<.8+.5*n) discard;
// 비늘처럼 겹친 판: 위 줄이 아래 줄을 덮는다
float A=atan(q.x,q.z)/6.28319*15.,Y=q.y*8.6+.35,id=0.,low=0.,rim=1.,gap=1.; for(int i=1;i>=0;i--){ float r=floor(Y)+float(i),x=A+mod(r,2.)*.5,c=floor(x),u=x-c-.5; id=r*31.+mod(c,15.); float t=r+.3-Y,b=1.28-.62*pow(abs(u)*2.,2.4)-.13*vn(vec3(x*4.,Y*4.,id)); low=clamp(t/b,0.,1.); rim=b-t; if(rim>0.) break; gap=-rim; }
float k=h1(id+5.); vec3 c=k>.9?vec3(.215,.195,.12):k>.66?vec3(.2,.095,.026):vec3(.12,.046,.02); c*=(.7+.6*h1(id+11.))*mix(.75,1.15,low)*(1.+.7*smoothstep(.1,.02,rim))*mix(.22,1.,smoothstep(0.,.32,gap))*(.86+.14*sin(rim*26.+id)); c=mix(c,vec3(.15,.06,.028)*(.8+.4*vn(vAt*9.)),bare); gUp=n*.009;
diffuseColor.rgb=c*(.68+.64*n); float on=smoothstep(.66-.5*uCrack,.8-.5*uCrack,vn(vAt*4.+2.7)); float w=(.016+.034*uCrack)*(.4+n); float v=vein(vAt*7.+(n-.5)*.35); gCut=(1.-smoothstep(w*.45,w,v))*on; diffuseColor.rgb*=1.-.75*(1.-smoothstep(w,w*2.6,v))*on;
if(!gl_FrontFacing){ diffuseColor.rgb*=.22; gCut*=.5; } }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition); float K=length(sx)/max(1e-6,length(dFdx(vAt)))/uTop; vec2 g=clamp(vec2(dFdx(gUp),dFdy(gUp))*K,-1.5*length(sx),1.5*length(sx)); vec3 a=cross(sy,normal),b=cross(normal,sx); float dt=dot(sx,a); normal=normalize(abs(dt)*normal-sign(dt)*(g.x*a+g.y*b)*faceDirection); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float e=(.75+.25*sin(uTime*2.6+vAt.y*8.))*uLit; totalEmissiveRadiance+=uTint*gCut*1.5*e; if(!gl_FrontFacing) totalEmissiveRadiance+=uTint*(.03+.1*uCrack)*e*vn(vAt*7.)*1.5; }`);
  };
  m.customProgramCacheKey = () => 'husk'; return m;
}
/** 독 가루: 화면을 보는 번짐 여럿을 한 덩어리로 */
function dustMat(D: Dials): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uBurst: D.uBurst, uFall: D.uFall, uUnit: D.uUnit, uTint: D.uTint },
    vertexShader: 'uniform float uBurst,uFall,uUnit; attribute vec4 aS; varying vec2 k; varying float a; varying float n; void main(){ float t=uBurst>0.?uBurst/1.1:uFall, big=uBurst>0.?1.:.45; k=position.xy; n=aS.w; a=smoothstep(0.,.08,t)*pow(max(0.,1.-t),1.5)*(uBurst>0.?.62:.3); vec3 c=vec3(cos(aS.x),0.,sin(aS.x))*aS.y*uUnit*(.12+.62*(1.-exp(-t*4.)))*big; c.y=uUnit*(.12+aS.z*(.35+.4*t)*big); vec4 mv=modelViewMatrix*vec4(c,1.); float r=length(modelViewMatrix[0].xyz)*uUnit*(.13+.26*sqrt(t))*big*(.7+.6*aS.w); mv.xy+=position.xy*r; mv.xyz*=1.-min(.5,1.2*r/length(mv.xyz)); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uTint; varying vec2 k; varying float a; varying float n; void main(){ float r=length(k)+.13*sin(k.x*5.+n*9.)*sin(k.y*4.3-n*7.); float f=smoothstep(1.,.1,r); gl_FragColor=vec4(mix(vec3(.30,.29,.13),uTint*.45,.35+.4*n),a*f*f); }' });
}
const N_DUST = 16;
interface Kit { crouch: THREE.BufferGeometry | null; stand: THREE.BufferGeometry | null; ring: THREE.BufferGeometry | null; dust: THREE.BufferGeometry | null; rings: Map<boolean, THREE.MeshBasicMaterial> }
const kit: Kit = { crouch: null, stand: null, ring: null, dust: null, rings: new Map() };
const TINT = { ally: 0x74f02a, foe: 0xff3a22 };
function dustGeo(): THREE.BufferGeometry { if (kit.dust) return kit.dust; const pos: number[] = [], s: number[] = [], ix: number[] = []; for (let i = 0; i < N_DUST; i++) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 0); s.push(i * 2.4, 0.35 + 0.65 * rnd(i), rnd(i + 20), rnd(i + 40)); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4)); g.setIndex(ix); return kit.dust = g; }
function ringOf(ally: boolean): THREE.Mesh {
  if (!kit.ring) { const g = kit.ring = new THREE.RingGeometry(0.76, 1, 48, 3).rotateX(-PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(Math.sin(PI * S(0.76, 1, Math.hypot(p.getX(i), p.getZ(i)))), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  let m = kit.rings.get(ally); if (!m) kit.rings.set(ally, m = new THREE.MeshBasicMaterial({ color: TINT[ally ? 'ally' : 'foe'], vertexColors: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); const r = new THREE.Mesh(kit.ring, m); r.renderOrder = 2; r.position.y = 0.06; return r;
}
/** 판이 시작될 때 미리 지어 둔다 (처음 세울 때 멈칫하지 않게) */
export function readyHusks(): void { kit.crouch ??= build(CROUCH, HUSK_SIZE.tall); kit.stand ??= build(STAND, 1); }
/** 나눠 쓰던 모양과 재질을 모두 버린다 (판이 끝날 때) */
export function disposeHusks(): void { for (const k of ['crouch', 'stand', 'ring', 'dust'] as const) { kit[k]?.dispose(); kit[k] = null; } for (const m of kit.rings.values()) m.dispose(); kit.rings.clear(); }

const RISE = 0.42, BREAK = 1.1, FALL = 1.2;
/** 허물 하나. 쓰는 법: new Husk(우리 편인가, 씨앗) → rise(now) → 화면마다 update(now) · hit · health · smash(깨짐) 또는 fade(시간 다함) → gone 이면 dispose */
export class Husk {
  readonly root = new THREE.Group(); private body = new THREE.Group(); private shell: THREE.Mesh; private dust: THREE.Mesh; private ring: THREE.Mesh; private D: Dials; private bornAt = -9; private hitAt = -9; private hitK = 0; private endAt = -1; private smashed = false; private last = 0; private hurt = 0; private lean: number; private k: number;
  constructor(readonly ally: boolean, seed = 0) {
    readyHusks(); this.D = dials(TINT[ally ? 'ally' : 'foe'], HUSK_SIZE.tall, CROUCH); this.lean = rnd(seed + 5) * PI * 2; this.k = 0.94 + 0.12 * rnd(seed + 2);
    this.shell = new THREE.Mesh(kit.crouch!, shellMat(this.D)); this.shell.castShadow = this.shell.receiveShadow = true; this.shell.frustumCulled = false; this.dust = new THREE.Mesh(dustGeo(), dustMat(this.D)); this.dust.frustumCulled = false; this.dust.visible = false; this.dust.renderOrder = 5;
    this.ring = ringOf(ally); this.body.rotation.y = (rnd(seed) - 0.5) * 0.5; this.body.add(this.shell); this.root.add(this.body, this.dust, this.ring);
  }
  /** 돋아난다. instant: 움직임 없이 바로 서 있게 */
  rise(now: number, instant = false): void { this.bornAt = instant ? now - RISE : now; }
  /** 맞았다: k 세기(0~1)만큼 휘청인다 */
  hit(now: number, k = 1): void { if (now >= this.hitAt && now - this.hitAt < 0.3) return; /* 흔들림이 한 바퀴 돌아 제자리에 온 뒤에만 다시: 잇달아 맞아도 뚝 끊기지 않는다 */ this.hitAt = now; this.hitK = 0.45 + 0.55 * k; if (rnd(now * 7 + this.lean) > 0.5) this.lean += PI * 0.7; }
  /** 남은 체력 0~1. 줄수록 금이 는다 */
  health(f: number): void { this.hurt = 1 - Math.min(1, Math.max(0, f)); }
  /** 깨진다: 조각이 튀고 독 가루가 퍼진다 */
  smash(now: number): void { if (this.endAt < 0) { this.endAt = now; this.smashed = true; } }
  /** 시간이 다해 조용히 바스러진다 (독 없음) */
  fade(now: number): void { if (this.endAt < 0) this.endAt = now; }
  get gone(): boolean { return this.endAt >= 0 && this.last - this.endAt >= (this.smashed ? BREAK : FALL); }
  /** 지금 키 (체력 막대를 띄울 높이) */
  get top(): number { return this.endAt >= 0 ? 0 : HUSK_SIZE.tall * this.body.scale.y; }
  update(now: number): void {
    this.last = now; const D = this.D, e = Math.min(1, Math.max(0, (now - this.bornAt) / RISE)), up = 1 + 2.2 * (e - 1) ** 3 + 1.2 * (e - 1) ** 2, h = now - this.hitAt, on = h >= 0 && h < 0.6, q = on ? Math.sin(h * 21) * Math.exp(-h * 6.5) * 0.24 * this.hitK : 0, /* 맞으면 밀렸다가 되돌아와 까딱인다 */ dent = on ? 0.09 * this.hitK * Math.sin(PI * Math.min(1, h / 0.22)) : 0, idle = 0.014 * Math.sin(now * 1.3 + this.lean) + 0.008 * Math.sin(now * 2.9), end = this.endAt < 0 ? -1 : now - this.endAt;
    (this.shell.material as THREE.MeshStandardMaterial).emissive.setScalar(on ? 0.05 * Math.exp(-h * 16) : 0); D.uTime.value = now; D.uCrack.value += (this.hurt - D.uCrack.value) * 0.25; D.uLit.value = 1 + 1.6 * (1 - e) + (on ? 1.4 * this.hitK * Math.exp(-h * 9) : 0);
    this.body.scale.set(this.k * (0.72 + 0.28 * up), Math.max(1e-3, this.k * up * (1 - dent)), this.k * (0.72 + 0.28 * up)); this.body.rotation.x = q * Math.cos(this.lean) + idle; this.body.rotation.z = q * Math.sin(this.lean) + idle * 0.6; this.body.visible = e > 0;
    this.ring.scale.setScalar(Math.max(1e-3, HUSK_SIZE.wide * 0.58 * S(0, 0.7, e) * (end < 0 ? 1 : 1 - S(0, 0.35, end))));
    if (end >= 0) { if (this.smashed) { D.uBurst.value = Math.max(1e-3, end); D.uCrack.value = 1; } else D.uFall.value = Math.min(1, Math.max(1e-3, end / FALL)); D.uLit.value = this.smashed ? 1 + 2.5 * Math.exp(-end * 6) : Math.max(0, 1 - end * 1.4); this.dust.visible = true; this.shell.castShadow = false; if (this.gone) this.root.visible = false; }
  }
  /** 장면에서 떼고 제 재질만 버린다 (모양은 나눠 쓴다) */
  dispose(): void { this.root.removeFromParent(); (this.shell.material as THREE.Material).dispose(); (this.dust.material as THREE.Material).dispose(); this.root.clear(); }
}
/** 귀환용: 선 채로 남은 빈 허물 (키 1, 앞 +z). set 의 crack 금 · fall 바스러짐 0~1 · lit 금빛. 모양은 나눠 쓰지 않는다 (귀환 물건은 통째로 버려진다) */
export function standingHusk(): { root: THREE.Group; set: (t: number, crack: number, fall: number, lit: number) => void } {
  kit.stand ??= build(STAND, 1); const D = dials(TINT.ally, 1, STAND), root = new THREE.Group(), a = new THREE.Mesh(kit.stand.clone(), shellMat(D)), b = new THREE.Mesh(dustGeo().clone(), dustMat(D)); a.castShadow = true; a.frustumCulled = b.frustumCulled = false; b.renderOrder = 5; root.add(a, b);
  return { root, set: (t, crack, fall, lit) => { D.uTime.value = t; D.uCrack.value = crack; D.uFall.value = fall; D.uLit.value = lit; b.visible = fall > 0; } };
}
