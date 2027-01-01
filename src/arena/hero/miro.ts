/**
 * 미로: 틈 장난꾼. 눈·코·입 대신 지문 같은 동심원이 청록으로 빛나는 매끈한 얼굴, 종이를 접은 듯한 단발,
 * 접힌 별밤 천으로 지은 비대칭 옷. 둘레에는 정이십면체 유리 조각 여섯이 떠서 돈다. 무기는 없다.
 * 접힌 면은 모두 평평한 세모로 짓고, 꼭짓점 색에 '모서리까지의 거리'를 담아 셰이더가 접힌 선을 빛나게 그린다 (paper · starry).
 * 옷자락은 천(cloth.ts)의 움직임을 읽어 주름 접힌 종이로 다시 세운다 (foldGear).
 */
import { press } from './hew';
import * as THREE from 'three';
import { ramp, type Axis, type Forge } from './forge';
import { Kit, PI } from './kit';
import { paint, type Look } from './paint';
import type { Mats } from './velo';
import type { Act, Moves } from './actor';
import type { Doll, Suit } from './stage';

type P3 = [number, number, number];
const V = (p: P3) => new THREE.Vector3(...p), fr = (x: number) => x - Math.floor(x), rnd = (i: number) => fr(Math.sin(i * 127.1 + 3.7) * 43758.55);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const TAU = PI * 2;

/* ───────────── 접힌 종이 ───────────── */
/** 세모 하나. e: 맞은편 변이 빛나는 세기 (0 이면 빛나지 않는다) */
interface Tri { p: [P3, P3, P3]; e: [number, number, number] }
/** 꼭짓점마다 세 변까지의 거리(m). 십의 자리부터는 그 변이 빛나는 세기(열 배)라서 한 값에 둘을 담는다 */
function edgesOf(t: Tri): number[] {
  const p = t.p.map(V), area = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).length(), out = new Array<number>(9).fill(9), S = t.e.map((e) => 10 * Math.round(e * 10) + 2);
  for (let i = 0; i < 3; i++) if (t.e[i] > 0) { const L = p[(i + 1) % 3].distanceTo(p[(i + 2) % 3]); for (let v = 0; v < 3; v++) out[v * 3 + i] = S[i] + (v === i ? Math.min(6, area / (L || 1)) : 0); }
  return out;
}
function paper(tris: Tri[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (const t of tris) { const [a, b, c] = t.p.map(V), n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.length() < 1e-7) continue; n.normalize(); for (const q of t.p) { pos.push(...q); nor.push(n.x, n.y, n.z); } col.push(...edgesOf(t)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
interface Creases { /** 세로줄 · 가로줄 · 빗금이 빛나는 세기 */ col?: (c: number) => number; row?: (r: number) => number; diag?: number; /** 한 바퀴 이어 붙인다 */ loop?: boolean }
/** 점의 줄들을 접힌 면으로 잇는다. 줄마다 빗금이 엇갈려 종이접기의 접힌 자국이 된다 */
function grid(G: P3[][], o: Creases = {}): Tri[] {
  const T: Tri[] = [], R = G.length, C = G[0].length, col = (c: number) => o.col?.(c) ?? 1, row = (r: number) => o.row?.(r) ?? (r === 0 || r === R - 1 ? 1 : 0.4), dg = o.diag ?? 0.4;
  for (let r = 0; r < R - 1; r++) for (let c = 0; c < (o.loop ? C : C - 1); c++) {
    const c2 = (c + 1) % C, a = G[r][c], b = G[r][c2], d = G[r + 1][c], e = G[r + 1][c2];
    if ((r + c) % 2) T.push({ p: [a, d, b], e: [dg, row(r), col(c)] }, { p: [b, d, e], e: [row(r + 1), col(c + 1), dg] }); else T.push({ p: [a, d, e], e: [row(r + 1), dg, col(c)] }, { p: [a, e, b], e: [col(c + 1), row(r), dg] });
  }
  return T;
}

/* ───────────── 재질: 별밤 천 · 별을 품은 살 · 미로 얼굴 ───────────── */
/** 거칠기로 재질을 알아본다 (paint 가 만든 재질에 gear 가 무늬를 얹는다) */
const ROUGH = { paper: 0.581, hair: 0.561, glass: 0.381, face: 0.341 };
const NIGHT: Look = { color: 0x0a1930, kind: 'steel', metal: 0, rough: ROUGH.paper, freq: 34, bump: 0.25 };
/** 은하 소용돌이: 처음 자세의 자리 · 보는 쪽 · 크기. 옷자락은 z 를 5 부터 띄운 제 평면에 둔다 */
const GAL: Array<[P3, P3, number]> = [
  [[-0.2, 1.555, -0.05], [0, 1, 0.25], 0.085], [[0.075, 1.4, 0.17], [0.25, 0, 1], 0.075], [[-0.05, 1.24, 0.15], [-0.2, 0, 1], 0.05], [[0.0, 1.38, -0.12], [0, 0, -1], 0.085],
  [[0.19, 1.5, 0.05], [1, 0.8, 0.5], 0.07], [[0.16, 1.5, -0.12], [0.6, 0.5, -1], 0.07], [[-0.1, 0.8, 0.07], [-0.2, 0, 1], 0.075], [[0.1, 1.77, -0.06], [1, 0.2, -0.6], 0.045],
  [[0.2, -0.42, 5], [0, 0, 1], 0.12], [[0.42, -0.2, 5], [0, 0, 1], 0.07], [[0.2, -0.5, 6], [0, 0, 1], 0.1], [[0.16, -0.24, 7], [0, 0, 1], 0.08], [[0.2, -0.52, 8], [0, 0, 1], 0.12], [[0.1, -0.25, 8], [0, 0, 1], 0.06],
];
/** 접힌 선: x 선의 밝기, y 둘레로 번진 빛. 약한 선은 가늘고 어둡다. 멀어지면 약한 선부터 꺼지고 자락 끝선(세기 1.1 이상)만 남는다 */
const CREASE = /* glsl */`vec2 creases(vec3 c,float w,float px,float r){ vec3 s=floor(c/10.),d=c-10.*s-2.; s*=.1; vec3 W=max(w*(.35+.65*s),vec3(px*.45)),l=(1.-smoothstep(W-px*.35,W+px*.6,d))*pow(s,vec3(2.6))*min(vec3(1.),.5*smoothstep(.95,1.1,s)+w*(.35+.65*s)*1.7/px),h=exp(-d/r)*s*s*s*smoothstep(.02,.004,px); return vec2(max(l.x,max(l.y,l.z)),max(h.x,max(h.y,h.z))); }`;
const SKY = /* glsl */`
float starAt(vec3 p,float f,float den,float sz,float px){ vec3 g=p*f,c=floor(g),r=hh3(c); float s=sz*(.4+.6*r.y),d=length(fract(g)-.25-.5*r); return step(den,hh(c+9.))*smoothstep(s,s*.15,d)*smoothstep(1.1,.3,px*f); }
vec3 whorl(vec2 q,float r,float t){ float a=atan(q.y,q.x),w=2.*a+26.*pow(r,.62)-t*.35,arm=.5+.5*cos(w),g=.55+.9*vn(vec3(q*26.,r*9.)); return (vec3(.09,.68,.78)*exp(-r*2.7)*(.1+1.5*arm*arm*arm*g)+vec3(.55,1.,1.)*exp(-r*r*190.)*2.2+vec3(.05,.4,.48)*exp(-r*r*22.))*smoothstep(1.,.62,r); }
vec3 night(vec3 p,float t,float px){ float tw=.75+.25*sin(t*2.+p.x*60.+p.y*47.); vec3 e=vec3(.3,.85,.92)*starAt(p,150.,.5,.34,px)*.6+vec3(.25,.8,.9)*starAt(p+1.7,84.,.6,.26,px)*.8+vec3(.5,.95,1.)*starAt(p+3.1,52.,.72,.17,px)*1.1*tw+vec3(.75,1.,1.)*starAt(p+7.7,21.,.72,.09,px)*1.8*tw;
 float n=fbm(p*5.+vec3(0.,t*.03,0.)); return e+vec3(.01,.16,.24)*pow(n,3.2)*.7; }`;
/** paint 재질 위에 별밤 무늬를 얹는다 */
function starry(m: THREE.MeshStandardMaterial, mode: keyof typeof ROUGH, U: { uSway: { value: THREE.Vector3 }; uFaceAt: { value: THREE.Vector3 } }): void {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey(), fold = mode === 'paper' || mode === 'hair'; m.customProgramCacheKey = () => `${key}miro${mode}`; if (fold) m.flatShading = true;
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r); Object.assign(s.uniforms, U, { uGal: { value: GAL.map(([c, , k]) => new THREE.Vector4(...c, k)) }, uGalN: { value: GAL.map(([, n]) => V(n).normalize()) } });
    // 머리 자락: 움직임에 한 박자 늦게 따라온다. 아래로 갈수록 크게
    if (mode === 'hair') s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uSway;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float w=smoothstep(1.80,1.60,bindPos.y); transformed+=uSway*w*w; }');
    if (fold) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '').replace('(1.-vColor.r)*.25', '0.');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec4 uGal[${GAL.length}]; uniform vec3 uGalN[${GAL.length}]; uniform vec3 uFaceAt; ${CREASE} ${SKY}
void main() {`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directSpecular*=${fold ? 'vec3(.12,.24,.3)' : 'vec3(.3,.55,.62)'}; reflectedLight.indirectSpecular*=${fold ? 'vec3(.3,.5,.6)' : 'vec3(.55,.8,.9)'};`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 P=vBind; float px=length(fwidth(P)),nv=clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.); vec3 e=vec3(0.);
${mode === 'face' ? `
 vec3 q=P-uFaceAt; vec2 c1=vec2(.006,.018),c2=vec2(-.034,-.05); vec2 a=q.xy-c1,b=q.xy-c2; a.x*=1.12; float turn=atan(a.y,a.x)/6.2832;
 float wob=(vn(q*26.)-.5)*.016+(vn(q*60.+4.)-.5)*.004; float d1=length(a)+max(0.,.05-q.z)*.9,d2=length(b*vec2(1.,1.25))*1.15+.03; float h=clamp(.5+.5*(d2-d1)/.03,0.,1.); float f=mix(d2,d1,h)-.03*h*(1.-h)+wob*smoothstep(0.,.03,d1);
 float sp=.0074,lod=max(0.,log2(px*3.2/sp)),l0=floor(lod),lf=smoothstep(.3,.9,fract(lod)); vec2 L; for(int i=0;i<2;i++){ float S=sp*exp2(l0+float(i)); float x=abs(fract(f/S+turn*step(l0+float(i),.5))-.5)*S; float w=S*(.115+.07*vn(q*90.)); float aa=px*.6; L[i]=1.-smoothstep(w-aa,w+aa,x); }
 float line=mix(L.x,L.y,lf),grain=.55+.75*vn(q*210.); float hot=exp(-d1*17.);
 e+=vec3(.12,.80,.88)*line*mix(grain,1.,smoothstep(.0008,.003,px))*(.5+1.5*hot)+vec3(.55,1.,1.)*exp(-d1*d1*16000.)*2.2+vec3(.01,.17,.22)*(hot*.7+.04); e+=night(P,uTime,px)*.25;
 diffuseColor.rgb*=1.-.35*line;` : `
 e+=night(P,uTime,px)*${mode === 'hair' ? '.7' : '1.'};
 for(int i=0;i<${GAL.length};i++){ vec3 d=P-uGal[i].xyz; float R=uGal[i].w; if(dot(d,d)<R*R*1.4){ vec3 n=uGalN[i],u=normalize(cross(n,vec3(.31,.93,.19))),w=cross(n,u); vec2 k=vec2(dot(d,u),dot(d,w)*1.45)/R; float rr=length(k); if(rr<1.&&abs(dot(d,n))<R*.75) e+=whorl(k,rr,uTime)*1.5; } }`}
${fold ? `
 vec2 cr=creases(vColor.rgb,.0018,px,.012); e*=1.-.6*cr.x; e+=vec3(.10,.74,.84)*(cr.x*1.4+cr.y*.07)+vec3(.12,.3,.3)*cr.x*cr.x;` : ''}
 e+=vec3(.05,.55,.66)*pow(1.-nv,3.)*${fold ? '.25' : '.8'}; totalEmissiveRadiance+=e*(.35+.65*uHeat)${mode === 'face' ? '' : '*mix(1.,.5,smoothstep(.003,.012,px))'}; }`);
  };
}
/** 허공에 뜨는 유리·종이의 재질: 어두운 별빛 면과 빛나는 모서리. uK: 진하기 · uHot: 달아오른 정도 */
export function voidPaper(o: { alpha?: number; w?: number; stars?: number } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uK: { value: 1 }, uHot: { value: 0 } },
    vertexShader: `attribute vec3 aE; varying vec3 vE,vP,vW; varying float vH; void main(){ vE=aE; vP=position; vec4 w=vec4(position,1.); vH=0.;
#ifdef USE_INSTANCING
 w=instanceMatrix*w;
#endif
#ifdef USE_INSTANCING_COLOR
 vH=instanceColor.r;
#endif
 vec4 mv=modelViewMatrix*w; vW=mv.xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vE,vP,vW; varying float vH; uniform float uTime,uK,uHot;
float hh(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
${CREASE}
void main(){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))),v=normalize(-vW); float nv=abs(dot(n,v)),px=length(fwidth(vP)),hot=vH+uHot; vec2 cr=creases(vE,${(o.w ?? 0.0028).toFixed(4)},px,${((o.w ?? 0.0028) * 4).toFixed(4)}); float line=cr.x,halo=cr.y;
 vec3 g=vP*${(o.stars ?? 30).toFixed(1)},c=floor(g); float st=step(.8,hh(c+3.))*smoothstep(.22,.05,length(fract(g)-.3-.4*vec3(hh(c),hh(c+1.),hh(c+2.))))*smoothstep(1.2,.4,px*${(o.stars ?? 30).toFixed(1)});
 float spec=pow(max(0.,dot(reflect(-v,n*sign(dot(n,v))),normalize(vec3(.35,.8,.5)))),14.),fre=pow(1.-nv,2.5);
 vec3 col=vec3(.012,.05,.085)*(.6+.8*nv)+vec3(.1,.5,.6)*fre*.6+vec3(.6,.95,1.)*spec*.8+vec3(.6,1.,1.)*st*1.2+vec3(.14,.82,.92)*(line*1.3+halo*(.15+hot))+vec3(.4,.95,1.)*hot*(.25+line);
 float a=clamp(${(o.alpha ?? 0.5).toFixed(3)}+fre*.35+spec*.4+line+halo*.3+st+hot*.4,0.,1.)*clamp(uK,0.,1.); gl_FragColor=vec4(col,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
}
/** 허공용 그물: 모서리 거리를 aE 로 옮긴다 */
export function voidGeo(tris: Tri[]): THREE.BufferGeometry { const g = paper(tris); g.setAttribute('aE', g.attributes.color); g.deleteAttribute('color'); return g; }
export { grid as foldGrid, paper as foldPaper, edgesOf as foldEdges, CREASE as FOLD_LINES }; export type FoldTri = Tri;

/* ───────────── 몸 ───────────── */
const FACE = { at: new THREE.Vector3() };
export function miro(f: Forge, m: Mats): void {
  const cloth = m(NIGHT), inner = m({ ...NIGHT, color: 0x07121f }), hair = m({ ...NIGHT, color: 0x0d2c40, rough: ROUGH.hair }), glass = m({ color: 0x0a2134, kind: 'steel', metal: 0.2, rough: ROUGH.glass, freq: 20, bump: 0.15 }), face = m({ color: 0x0b2a3a, kind: 'steel', metal: 0.2, rough: ROUGH.face, freq: 20, bump: 0.1, coat: 0.35 });
  const K = new Kit(f), g = f.fig, k = K.k, n = g.at('neck_01'), H = g.at('Head'), y0 = K.body.a.y;
  f.suit(glass, glass, 0, (b) => b !== 'Head' && !/^(foot|ball)/.test(b));
  /** 접힌 면을 뼈에 단다: 뼈 이름 하나, 또는 몸통을 따라 휘게 */
  const put = (T: Tri[], mat: THREE.Material, bone?: string) => { const q = paper(T); if (bone) { f.part(q, mat, bone); return; } const P = q.attributes.position; f['add'](q, mat, (i) => K.body.weigh(P.getY(i) - y0)); };
  /** 몸통 겉의 자리: th 앞이 0, 왼쪽이 + */
  const B = (th: number, l: number, lift: number): P3 => { const r = K.body.rad(th, l * k) + lift; return [Math.sin(th) * r, y0 + l * k, Math.cos(th) * r]; };
  /** 팔다리 둘레의 자리 */
  const L = (A: Axis, th: number, l: number, r: number): P3 => A.a.clone().addScaledVector(A.y, l).addScaledVector(A.x, Math.sin(th) * r).addScaledVector(A.z, Math.cos(th) * r).toArray() as P3;

  headOf(f, face, hair, inner, [n.x, n.y, n.z], [H.x, H.y, H.z]);
  // 목: 비틀어 접은 기둥
  { const rows: Array<[number, number, number]> = [[n.y - 0.002, 0.056, 0.002], [n.y + 0.035, 0.05, 0.008], [n.y + 0.07, 0.047, 0.014], [H.y + 0.04, 0.049, 0.02]]; put(grid(rows.map(([y, r, z], i) => Array.from({ length: 9 }, (_, c): P3 => { const a = c / 9 * TAU + i * 0.3; return [Math.sin(a) * r, y, n.z + z + Math.cos(a) * r * 1.05]; })), { loop: true, col: () => 0.6, diag: 0, row: (r) => (r ? 0 : 0.8) }), cloth, 'neck_01'); }

  // 몸판: 두 어깨 밑까지 올라오는 천. 접힌 줄이 몸을 감아 내려간다. sash 는 그 위에 비스듬히 두른 띠의 높이 (왼쪽이 높다)
  const N = 18, top = (s: number) => 0.58 - 0.06 * ramp(0.75, 1, Math.abs(s)), sash = (s: number) => 0.43 + 0.15 * ramp(-0.92, 0.35, s) - 0.06 * ramp(0.75, 1, s);
  put(grid([0, 1, 2, 3, 4].map((r) => Array.from({ length: N }, (_, c) => { const th = c / N * TAU + r * 0.15 - 0.3, up = top(Math.sin(th)), l = mix(0.13, up, r / 4) + (r > 0 && r < 4 ? (c % 2 ? 0.016 : -0.016) : 0); return B(th, l, 0.017 + 0.017 * ((c + r) % 2) + (r === 4 ? -0.004 : 0)); })), { loop: true, col: (c) => (c % 2 ? 0.5 : 0.9), diag: 0.35, row: (r) => (r === 4 ? 1.1 : r ? 0.3 : 0) }), cloth);
  // 두 어깨를 넘어가는 자락
  const yoke: P3[][] = [[[0.055, 1.44, 0.168], [0.11, 1.45, 0.168], [0.165, 1.46, 0.13]], [[0.05, 1.535, 0.125], [0.105, 1.545, 0.112], [0.17, 1.545, 0.07]], [[0.058, 1.592, 0.03], [0.11, 1.585, 0.018], [0.18, 1.572, -0.01]], [[0.055, 1.575, -0.08], [0.11, 1.57, -0.088], [0.175, 1.555, -0.09]], [[0.04, 1.48, -0.135], [0.1, 1.48, -0.165], [0.17, 1.47, -0.15]]];
  for (const m1 of [1, -1]) put(grid(yoke.map((r) => (m1 > 0 ? r : [...r].reverse()).map(([x, y, z]): P3 => [x * m1, y, z])), { diag: 0.6 }), cloth, 'spine_03');
  // 오른 깃: 오른목에서 내려와 왼깃 밑으로 든다 (초상화처럼 깃이 가슴에서 엇갈린다)
  put(grid([[[-0.112, 1.545, -0.105], [-0.075, 1.575, -0.105], [-0.05, 1.565, -0.1]], [[-0.112, 1.588, -0.02], [-0.075, 1.615, -0.02], [-0.052, 1.612, -0.02]], [[-0.112, 1.545, 0.088], [-0.074, 1.572, 0.09], [-0.05, 1.575, 0.075]], [B(-0.52, 0.49, 0.02), B(-0.34, 0.5, 0.036), B(-0.16, 0.51, 0.022)], [B(-0.3, 0.39, 0.02), B(-0.12, 0.41, 0.036), B(0.04, 0.43, 0.022)]], { col: (c) => (c === 2 ? 1.1 : c === 1 ? 0.5 : 0.8), diag: 0.25, row: () => 0 }), inner, 'spine_03');
  // 겹깃 셋: 왼목에서 오른 허리로 엇비스듬히 내려와 띠 속으로 든다
  for (let q = 0; q < 3; q++) {
    const o = q * 0.036, w = 0.062, up = 0.02 + q * 0.008, path: P3[][] = [];
    path.push([[0.05 + o, 1.565 - o * 0.3, -0.1], [0.075 + o, 1.575 - o * 0.3, -0.105], [0.05 + w + o, 1.545 - o * 0.4, -0.115]], [[0.052 + o, 1.612 - o * 0.5, -0.02], [0.075 + o, 1.615 - o * 0.5, -0.02], [0.052 + w + o, 1.588 - o * 0.4, -0.02]], [[0.05 + o, 1.575 - o * 0.6, 0.075], [0.072 + o, 1.572 - o * 0.6, 0.088], [0.052 + w + o, 1.545 - o * 0.6, 0.088]]);
    for (const [th, l] of [[0.16, 0.5], [-0.25, 0.4], [-0.62, 0.3], [-0.95, 0.2], [-1.15, 0.12]]) { const d = 0.7 / 0.15; path.push([B(th + o * d, l - o * 0.7, up), B(th + (o + w * 0.45) * d, l - (o + w * 0.45) * 0.7, up + 0.016), B(th + (o + w) * d, l - (o + w) * 0.7, up + 0.003)]); }
    put(grid(path, { col: (c) => (c === 0 ? 1.1 : c === 1 ? 0.5 : 0.8), diag: 0.25, row: () => 0 }), q % 2 ? inner : cloth, 'spine_03');
  }
  // 오른 가슴에서 등으로 도는 좁은 띠: 오른 어깨 밑을 가로지른다
  put(grid([0, 1, 2].map((r) => Array.from({ length: 9 }, (_, c) => { const th = -0.35 - c * 0.42; return B(th, sash(Math.sin(th)) + 0.012 - r * 0.032 - (r === 2 && c % 2 ? 0.018 : 0), 0.038 + (r === 1 ? 0.014 : 0)); })), { col: () => 0.4, diag: 0.3, row: (r) => (r === 1 ? 0.5 : 1) }), inner);
  // 허리띠: 빗금으로 접은 넓은 띠와 왼 허리의 접은 매듭
  put(grid([0, 1, 2, 3].map((r) => Array.from({ length: 16 }, (_, c) => { const th = (c + r * 0.5) / 16 * TAU; return B(th, 0.045 + r * 0.038, (r === 0 || r === 3 ? 0.026 : 0.04) + 0.008 * (c % 2)); })), { loop: true, col: () => 0.55, diag: 0, row: (r) => (r === 0 || r === 3 ? 1.1 : 0) }), inner);
  { const c = B(0.75, 0.1, 0.055), out = V([Math.sin(0.75), 0, Math.cos(0.75)]), sd = V([Math.cos(0.75), 0, -Math.sin(0.75)]), at = (x: number, y: number, z: number): P3 => V(c).addScaledVector(sd, x).addScaledVector(out, z).add(V([0, y, 0])).toArray() as P3, T: Tri[] = []; // 바람개비 매듭
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.3, r = (e: number, R: number, z: number) => at(Math.cos(a + e) * R, Math.sin(a + e) * R, z); T.push({ p: [at(0, 0, 0.022), r(0, 0.075, 0.004), r(0.75, 0.052, 0.022)], e: [1, 0.6, 0.9] }, { p: [at(0, 0, 0.022), r(0.75, 0.052, 0.022), r(TAU / 4, 0.03, -0.005)], e: [0.6, 0, 0.9] }); }
    for (const [x, y] of [[0.03, -0.2], [-0.035, -0.16]]) T.push({ p: [at(0, -0.01, 0.006), at(x - 0.028, y * 0.7, 0.012), at(x, y, 0.004)], e: [1, 0.6, 1] }, { p: [at(0, -0.01, 0.006), at(x, y, 0.004), at(x + 0.026, y * 0.62, 0)], e: [1, 1, 0.6] }); put(T, cloth, 'pelvis'); }

  // 왼어깨 덮개: 접힌 부채처럼 앞 옆 뒤로 벌어지고 끝이 각지게 뾰족하다
  for (let q = 1; q >= 0; q--) {
    const C = 11, rows: Array<[number, number, number]> = q ? [[0.075, 1.598, 0], [0.15, 1.578, 0.006], [0.215, 1.515, 0.012], [0.262, 1.39, 0.022]] : [[0.07, 1.612, 0], [0.135, 1.597, 0.006], [0.2, 1.55, 0.012], [0.236, 1.475, 0.02]];
    put(grid(rows.map(([r, y, z], i) => Array.from({ length: C }, (_, c): P3 => { const u = c / (C - 1), a = 0.72 + u * 2.55 + (q ? 0.1 : 0), s = Math.sin(a), odd = c % 2, R = r + (odd ? z : -z) + 0.012 * s, tip = i === 3 ? (odd ? -0.045 : 0.012) - 0.03 * s : 0; return [0.012 + s * R * 1.02, y + tip - 0.03 * i / 3 * (1 - s), -0.012 + Math.cos(a) * R * (0.86 + 0.06 * i)]; })), { col: (c) => (c === 0 || c === 10 ? 1.1 : c % 4 === 1 ? 1 : c % 2 ? 0.7 : 0.3), diag: 0.2, row: (r) => (r === 3 ? 1.2 : r === 0 ? 0.8 : 0.2) }), q ? inner : cloth, 'spine_03');
  }
  // 목 뒤로 세운 깃: 왼쪽이 높다
  put(grid([0, 1, 2].map((r) => Array.from({ length: 9 }, (_, c): P3 => { const u = c / 8, a = 0.85 + u * 3.3, left = Math.max(0, Math.sin(a)), R = 0.068 + r * 0.014 + (c % 2 ? 0.008 * r : 0); return [Math.sin(a) * R * 1.05, n.y + 0.005 + r * (0.018 + 0.012 * left) + (r === 2 ? (c % 2 ? 0.014 : -0.004) : 0), n.z - 0.004 + Math.cos(a) * R]; })), { col: (c) => (c % 2 ? 0.9 : 0.4), diag: 0.2, row: (r) => (r === 2 ? 1 : 0) }), cloth, 'spine_03');

  // 소매: 왼팔은 어깨에서 이어진 넓은 소매, 오른팔은 팔꿈치 아래에만 두른 토시
  const tube = (A: Axis, rows: Array<[number, number, number, number]>, C: number, o: Creases, tw = 0.12): Tri[] => grid(rows.map(([l, r, zig, tip], i) => Array.from({ length: C }, (_, c) => { const odd = c % 2, th = c / C * TAU + i * tw; return L(A, th, l + (odd ? tip : 0), Math.max(r, A.rad(th, Math.min(A.len, Math.max(0, l))) + 0.006) + (odd ? zig : 0)); })), { loop: true, ...o });
  const foreR = f.limb('lowerarm_r'), armR = f.limb('upperarm_r', undefined, ['upperarm_r', 'clavicle_r'], [0.07, 0]), FL = K.fore.len, last = (n2: number, k2 = 1.1) => (r: number) => (r === n2 ? k2 : r === 0 ? 0.8 : 0.25);
  put(tube(K.arm, [[0.05, 0.062, 0.004, 0], [0.13, 0.06, 0.01, 0.014], [0.2, 0.057, 0.008, -0.012], [K.arm.len + 0.012, 0.06, 0.012, 0.02]], 8, { col: (c) => (c % 2 ? 0.7 : 0.35), diag: 0.25, row: last(3, 0.8) }), cloth, 'upperarm_l');
  put(tube(K.fore, [[0.0, 0.05, 0.006, -0.01], [0.09, 0.06, 0.012, 0.01], [0.18, 0.082, 0.018, 0.01], [FL - 0.025, 0.112, 0.026, 0.045]], 10, { col: (c) => (c % 2 ? 1 : 0.5), diag: 0.25, row: last(3) }), cloth, 'lowerarm_l');
  put(tube(K.fore, [[0.15, 0.052, 0.004, 0], [0.21, 0.066, 0.01, 0.01], [FL + 0.005, 0.082, 0.016, 0.03]], 8, { col: (c) => (c % 2 ? 0.8 : 0.3), diag: 0, row: last(2, 0.9) }, 0.2), inner, 'lowerarm_l');
  put(tube(foreR, [[0.055, 0.047, 0.004, -0.02], [0.12, 0.05, 0.009, 0.01], [0.19, 0.063, 0.013, 0.01], [FL - 0.02, 0.086, 0.02, 0.036]], 9 - 1, { col: (c) => (c % 2 ? 1 : 0.5), diag: 0.25, row: last(3) }), cloth, 'lowerarm_r');
  put(tube(armR, [[0.165, 0.05, 0.004, -0.012], [0.19, 0.058, 0.008, 0], [0.215, 0.05, 0.004, 0.016]], 8, { col: () => 0.5, diag: 0, row: () => 0.9 }, 0.35), inner, 'upperarm_r');

  // 다리: 무릎 앞이 솟은 접힌 각반과 코가 뾰족한 종이 신
  const mk = f.mark(), S = K.shin, x = g.at('foot_l').x, SL = S.len;
  put(tube(S, [[0.045, 0.062, 0.006, -0.028], [0.12, 0.062, 0.012, 0.014], [0.24, 0.054, 0.01, -0.01], [0.33, 0.048, 0.008, 0.012], [SL - 0.045, 0.06, 0.014, 0.03]], 8, { col: (c) => (c % 2 ? 0.9 : 0.4), diag: 0.25, row: last(4) }, 0), cloth, 'calf_l');
  { const c = S.a, T: Tri[] = [], tp: P3 = [x, c.y + 0.075, 0.052], lo: P3 = [x, c.y - 0.075, 0.066], md: P3 = [x, c.y + 0.0, 0.09]; for (const s of [1, -1]) { const e: P3 = [x + s * 0.058, c.y + 0.005, 0.035]; T.push({ p: [tp, e, md], e: [0.6, 0.8, 1] }, { p: [md, e, lo], e: [1, 0.8, 0.6] }); } put(T, cloth, 'calf_l'); } // 무릎의 마름모
  const sec = (z: number, w: number, h: number, base = 0): P3[] => [[x - w * 0.8, 0.004 + base, z], [x - w, 0.03 + base, z], [x - w * 0.42, h * 0.8 + base, z], [x, h + base, z], [x + w * 0.42, h * 0.8 + base, z], [x + w, 0.03 + base, z], [x + w * 0.8, 0.004 + base, z]];
  put(grid([sec(-0.1, 0.024, 0.07), sec(-0.075, 0.04, 0.125), sec(-0.02, 0.046, 0.135), sec(0.045, 0.05, 0.095), sec(0.105, 0.05, 0.068)], { loop: true, col: (c) => (c === 3 ? 1 : c === 1 || c === 5 ? 0.6 : 0), diag: 0.25, row: (r) => (r === 0 ? 0.6 : r === 3 ? 0.7 : 0) }), cloth, 'foot_l');
  put(grid([sec(0.09, 0.0505, 0.069), sec(0.15, 0.043, 0.054), sec(0.2, 0.024, 0.044, 0.004), sec(0.24, 0.002, 0.036, 0.016)], { loop: true, col: (c) => (c === 3 ? 1 : c === 1 || c === 5 ? 0.7 : 0), diag: 0.25, row: () => 0.3 }), cloth, 'ball_l');
  f.mirror(mk);
}

/** 머리: 매끈한 얼굴과, 여러 장을 접어 벌린 단발 */
function headOf(f: Forge, face: THREE.Material, hair: THREE.Material, inner: THREE.Material, _n: P3, H: P3): void {
  const lo = H[1] - 0.002, hi = H[1] + 0.236, U = 44, W = 34, pos: number[] = [], ix: number[] = []; FACE.at.set(0, mix(lo, hi, 0.5), 0.0);
  const wide = (v: number) => 0.08 * (v > 0.6 ? Math.sqrt(Math.max(0, 1 - ((v - 0.6) / 0.4) ** 2)) : (1 - ((0.6 - v) / 0.6) ** 2.6) ** 0.62), deep = (v: number) => 0.104 * (v > 0.52 ? Math.sqrt(Math.max(0, 1 - ((v - 0.52) / 0.48) ** 2.2)) : (1 - ((0.52 - v) / 0.52) ** 3) ** 0.52);
  for (let j = 0; j <= W; j++) for (let i = 0; i < U; i++) { const v = 0.5 - 0.5 * Math.cos(j / W * PI), a = i / U * TAU, c = Math.cos(a), s = Math.sin(a), cz = 0.012 + 0.024 * (1 - v) ** 2, w = wide(v), d = c > 0 ? deep(v) : deep(v) * (0.35 + 0.6 * ramp(0.1, 0.5, v)); pos.push(s * w * (1 - 0.06 * Math.max(0, c) ** 3), mix(lo, hi, v), cz + c * d); }
  for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const a = j * U + i, b = j * U + (i + 1) % U; ix.push(a, b, a + U, b, b + U, a + U); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); f.part(g, face, 'Head');
  // 단발: 가르마에서 갈라져 내려와 턱 높이에서 벌어진다. 고리마다 [높이, 옆 반지름, 앞뒤 반지름, 얼굴이 열린 각, 접힌 깊이]
  const shell = (rings: Array<[number, number, number, number, number]>, C: number, seed: number): P3[][] => rings.map(([y, rx, rz, open, zig], r) => Array.from({ length: C }, (_, c): P3 => {
    const u = c / (C - 1), a = open + u * (TAU - open * 2), odd = c % 2, e = r / (rings.length - 1), side = Math.abs(Math.sin(a)), hem = r === rings.length - 1, z = (odd ? zig : -zig * 0.6) * (0.75 + 0.5 * rnd(c + seed)), cut = hem ? (odd ? -0.03 : 0.012) * (0.6 + 0.8 * rnd(c * 3 + seed)) + (c % 5 === 2 ? 0.026 : 0) - 0.014 * Math.max(0, -Math.sin(a)) : 0;
    return [Math.sin(a) * (rx + z + 0.012 * e * e * side), H[1] + y + cut, 0.006 + Math.cos(a) * (rz + z * 0.9) - 0.004 * e]; }));
  const lines: Creases = { col: (c) => (c === 0 || c === 20 ? 1.1 : c % 4 === 1 ? 0.95 : c % 2 ? 0.55 : 0.2), diag: 0.15 };
  f.part(paper(grid(shell([[0.268, 0.008, 0.035, 0.02, 0], [0.256, 0.053, 0.082, 0.12, 0.002], [0.214, 0.086, 0.113, 0.42, 0.005], [0.145, 0.094, 0.122, 0.74, 0.007], [0.07, 0.1, 0.13, 0.86, 0.012], [0.008, 0.138, 0.152, 0.8, 0.021]], 21, 1), { ...lines, row: (r) => (r === 5 ? 1.15 : r === 0 ? 0.8 : r === 4 ? 0.3 : 0) })), hair, 'Head');
  f.part(paper(grid(shell([[0.14, 0.088, 0.108, 1.0, 0.004], [0.055, 0.1, 0.114, 1.06, 0.01], [-0.012, 0.126, 0.13, 1.02, 0.018]], 18, 9), { ...lines, row: (r) => (r === 2 ? 1 : 0) })), inner, 'Head');
}

/* ───────────── 딸린 부품: 접힌 옷자락 · 유리 조각 · 손끝에서 접히는 종이 ───────────── */
const SHARDS = 6;
/** 몸에 붙은 자리(몸 좌표) */
interface Spots { r: THREE.Vector3; l: THREE.Vector3; rt: THREE.Vector3; lt: THREE.Vector3; chest: THREE.Vector3 }
interface Shard { p: THREE.Vector3; /** 크기 · 빛 · 따라가는 빠르기 */ k: number; hot: number; rate: number }
interface Trick { /** 조각마다 갈 곳. o.p 에는 평소 도는 자리가 들어 있다 */ s: (i: number, o: Shard) => void; /** 검지로 가리키기 · 손 펴기 (오른손, 왼손) */ pr: number; pl: number; or: number; ol: number; /** 두 손 사이의 종이 [진하기, 높이] */ sheet: [number, number]; /** 허공에 그린 고리 [진하기, 그린 각, 크기] */ arc: [number, number, number]; arcAt: THREE.Vector3; /** 손끝 빛 */ tip: number }
type Play = (t: number, A: Spots, o: Trick) => void;
const PLAYS = new WeakMap<Act, Play>(), play = (a: Act, fn: Play): Act => { PLAYS.set(a, fn); return a; };
/** 옷자락마다 접는 결: [접힌 깊이, 끝이 뾰족하게 갈라지는 길이] */
const FOLDS: Array<[number, number]> = [[0.02, 0.05], [0.02, 0.055], [0.017, 0.045], [0.022, 0.07]];
const ICO = ((): Tri[] => { const g = new THREE.IcosahedronGeometry(1, 0), P = g.attributes.position, T: Tri[] = []; for (let i = 0; i < P.count; i += 3) T.push({ p: [0, 1, 2].map((j) => [P.getX(i + j), P.getY(i + j), P.getZ(i + j)]) as Tri['p'], e: [1, 1, 1] }); g.dispose(); return T; })();
const FING = ['index', 'middle', 'ring', 'pinky'];

function foldGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const root = doll.root, box = root.parent!, live = doll.live, U = { uSway: { value: new THREE.Vector3() }, uFaceAt: { value: FACE.at } }; live.uRimK.value = 0.07;
  for (const m of doll.mesh.material as THREE.MeshStandardMaterial[]) for (const k of Object.keys(ROUGH) as Array<keyof typeof ROUGH>) if (Math.abs(m.roughness - ROUGH[k]) < 1e-4) starry(m, k, U);
  const night = paint(NIGHT, live); starry(night, 'paper', U);
  // 천의 그물은 감추고, 그 점들을 골과 마루로 접어 다시 세운다
  const sheets = box.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh) && !!o.geometry.attributes.bindPos);
  const skirts = sheets.map((src, n) => {
    src.visible = false; const spec = miroMoves.cloth![n], W = (spec.top.length - 1) * 4 + 1, H = ((spec.rows ?? 8) - 1) * 4 + 1, C = (spec.top.length - 1) * 2 + 1, js = [0, 0.2, 0.42, 0.68, 1].map((q) => Math.round(q * (H - 1))), R = js.length;
    const pts: P3[][] = js.map(() => Array.from({ length: C }, (): P3 => [0, 0, 0])), T = grid(pts, { col: (c) => (c === 0 || c === C - 1 ? 1.1 : c % 4 === 1 ? 0.95 : c % 2 ? 0.6 : 0.2), diag: 0.25, row: (r) => (r === R - 1 ? 1.2 : r ? 0.2 : 0.6) }), N = T.length * 9, g = new THREE.BufferGeometry(), bind = new Float32Array(N), wide = spec.top.slice(1).reduce((s, p, i) => s + V(p).distanceTo(V(spec.top[i])), 0);
    // 무늬는 펼친 종이 위의 자리로 그린다. grid 는 점을 그대로 넘기므로 어느 점인지 되찾을 수 있다
    const where = new Map<P3, [number, number]>(); pts.forEach((row, r) => row.forEach((p, c) => where.set(p, [r, c]))); T.forEach((t, i) => t.p.forEach((p, v) => { const [r, c] = where.get(p)!, o = i * 9 + v * 3; bind[o] = c / (C - 1) * wide * 1.25; bind[o + 1] = -js[r] / (H - 1) * spec.len; bind[o + 2] = 5 + n; }));
    const pos = new THREE.BufferAttribute(new Float32Array(N), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N).fill(0.577), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N).fill(9), 3)); g.setAttribute('bindPos', new THREE.BufferAttribute(bind, 3));
    const o = new THREE.Mesh(g, night); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; box.add(o); let first = true; const [deep, tip] = FOLDS[n];
    return (k: number, slump: number) => {
      const A = src.geometry.attributes.position.array as Float32Array, B = src.geometry.attributes.normal.array as Float32Array, F = pos.array as Float32Array;
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const j = js[r], i = c * 2, a = (j * W + i) * 3, up = ((j - 2 < 0 ? j : j - 2) * W + i) * 3, e = r / (R - 1), odd = c % 2, d = (odd ? 1 : -1) * deep * k * (0.25 + 0.95 * e), q = pts[r][c]; for (let x = 0; x < 3; x++) q[x] = A[a + x] + B[a + x] * d; if (r === R - 1) { let l = 0; for (let x = 0; x < 3; x++) l += (A[a + x] - A[up + x]) ** 2; l = Math.sqrt(l) || 1; const L = (odd ? tip : -tip * 0.35) * k * (0.7 + 0.6 * rnd(c + n * 7)); for (let x = 0; x < 3; x++) q[x] += (A[a + x] - A[up + x]) / l * L; } }
      // 쓰러지면 반 망토가 등 위로 힘없이 늘어진다
      if (n === 3 && slump > 0) for (let c = 0; c < C; c++) for (let r = 1; r < R; r++) { const p = pts[r][c], o = pts[0][c], l = js[r] / (H - 1) * spec.len * k, dx = (p[0] - o[0]) * 0.6, dz = (p[2] - o[2]) * 0.6, h = Math.min(l * 0.95, Math.hypot(dx, dz)); p[0] = mix(p[0], o[0] + dx, slump); p[2] = mix(p[2], o[2] + dz, slump); p[1] = mix(p[1], Math.max(root.position.y + 0.03 * k, o[1] - Math.sqrt(l * l - h * h) * (c % 2 ? 0.97 : 1)), slump); }
      T.forEach((t, i) => t.p.forEach((p, v) => { const o2 = i * 9 + v * 3; F[o2] = p[0]; F[o2 + 1] = p[1]; F[o2 + 2] = p[2]; })); pos.needsUpdate = true;
      if (first && Math.abs(A[1] - A[(js[1] * W) * 3 + 1]) > 1e-4) { first = false; const E = g.attributes.color.array as Float32Array; T.forEach((t, i) => edgesOf({ p: t.p.map((p) => p.map((x) => x / k)) as Tri['p'], e: t.e }).forEach((x, z) => (E[i * 9 + z] = x))); g.attributes.color.needsUpdate = true; }
    };
  });
  // 유리 조각: 겉은 비치는 정이십면체, 속에 작은 불씨
  const icoT = [...ICO.map((t): Tri => ({ p: t.p, e: [1.2, 1.2, 1.2] })), ...ICO.map((t): Tri => ({ p: t.p.map((p) => p.map((x) => x * 0.2)) as Tri['p'], e: [1, 1, 1] }))], glassM = voidPaper({ alpha: 0.42, w: 0.045, stars: 2.6 }), icoG = voidGeo(icoT), shards = new THREE.InstancedMesh(icoG, glassM, SHARDS); shards.frustumCulled = false; shards.renderOrder = 4; shards.castShadow = false; root.add(shards); for (let i = 0; i < SHARDS; i++) shards.setColorAt(i, new THREE.Color(0, 0, 0));
  // 두 손 사이의 종이: 가운데가 접히는 두 폭. 고리: 손끝이 그린 자취
  const flat = Array.from({ length: 5 }, () => Array.from({ length: 7 }, (): P3 => [0, 0, 0])), sheetT = grid(flat, { col: (c) => (c === 0 || c === 6 || c === 3 ? 1.2 : 0.5), row: (r) => (r === 0 || r === 4 ? 1.2 : 0.5), diag: 0.4 }), sheetG = new THREE.BufferGeometry(), sheetP = new THREE.BufferAttribute(new Float32Array(sheetT.length * 9), 3).setUsage(THREE.DynamicDrawUsage), sheetE = new THREE.BufferAttribute(new Float32Array(sheetT.length * 9), 3).setUsage(THREE.DynamicDrawUsage); sheetG.setAttribute('position', sheetP); sheetG.setAttribute('aE', sheetE);
  const sheetM = voidPaper({ alpha: 0.5, w: 0.004, stars: 26 }), sheet = new THREE.Mesh(sheetG, sheetM); sheet.frustumCulled = false; sheet.visible = false; sheet.renderOrder = 4; root.add(sheet);
  const arcM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uA: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    // 고리 자취: 지나온 만큼만, 머리 쪽이 밝다. 열두 눈금이 거꾸로 켜진다
    fragmentShader: `varying vec2 q; uniform float uK,uA; void main(){ float r=length(q),a=atan(q.x,q.y); a=a<0.?a+6.28318:a; float back=mod(uA-a,6.28318),on=step(back,uA)*exp(-back*.42); float px=fwidth(r),w=max(.022,px); float l=smoothstep(w,0.,abs(r-.92))+.5*smoothstep(w*.7,0.,abs(r-.7)); float tk=abs(fract(a/6.28318*12.+.5)-.5)*6.28318/12.*r; float t=smoothstep(max(.02,px),0.,tk)*step(.74,r)*step(r,.88); gl_FragColor=vec4(vec3(.16,.85,.95)*(l+t)*on*uK*1.5,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` }), arc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), arcM); arc.frustumCulled = false; arc.visible = false; arc.renderOrder = 5; root.add(arc);
  const tipM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q=position.xy; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); float s=length(modelMatrix[0].xyz); c.xy+=position.xy*s; gl_Position=projectionMatrix*c; }', fragmentShader: `varying vec2 q; uniform float uK; void main(){ float r=length(q),s=max(0.,1.-abs(q.x)*14.)*max(0.,1.-abs(q.y))+max(0.,1.-abs(q.y)*14.)*max(0.,1.-abs(q.x)); gl_FragColor=vec4((vec3(.2,.85,.95)*(exp(-r*5.)*smoothstep(1.,.6,r)+s*.6)+vec3(.8)*exp(-r*r*60.))*uK,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` }), tip = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), tipM); tip.frustumCulled = false; tip.visible = false; tip.renderOrder = 6; root.add(tip);
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { for (const q of [night, glassM, sheetM, arcM, tipM]) q.dispose(); for (const q of [icoG, sheetG, arc.geometry, tip.geometry]) q.dispose(); shards.dispose(); });
  // 손가락: 쉬는 손을 바탕으로 검지만 펴 가리키거나 활짝 편다
  const fing: Array<{ b: THREE.Bone; q: THREE.Quaternion; left: boolean; point: number; open: number }> = [];
  for (const s of ['l', 'r']) { FING.forEach((n, f) => [1, 2, 3].forEach((j) => { const i = fig.names.indexOf(`${n}_0${j}_${s}`); if (i >= 0) fing.push({ b: doll.bones[i], q: doll.bones[i].quaternion.clone(), left: s === 'l', point: f ? [58, 62, 34][j - 1] : [-10, -20, -10][j - 1], open: [-14 - f * 5, -20 - f * 4, -10 - f * 3][j - 1] }); })); [24, 18, 24].forEach((a, j) => { const i = fig.names.indexOf(`thumb_0${j + 1}_${s}`); if (i >= 0) fing.push({ b: doll.bones[i], q: doll.bones[i].quaternion.clone(), left: s === 'l', point: a, open: -12 }); }); }
  const id = (n: string) => doll.bones[fig.id(n)], hr = id('hand_r'), hl = id('hand_l'), ir = id('index_03_r'), il = id('index_03_l'), ch = id('spine_03'), hd = id('Head'), v0 = () => new THREE.Vector3();
  const A: Spots = { r: v0(), l: v0(), rt: v0(), lt: v0(), chest: v0() }, st = Array.from({ length: SHARDS }, (_, i) => ({ p: v0(), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2, i * 3)), ax: V([rnd(i) - 0.5, rnd(i + 4) - 0.3, rnd(i + 8) - 0.5]).normalize(), k: 1, hot: 0, v: 0 })), S: Shard = { p: v0(), k: 1, hot: 0, rate: 6 };
  const T: Trick = { s: () => {}, pr: 0, pl: 0, or: 0, ol: 0, sheet: [0, 0], arc: [0, 0, 0], arcAt: v0(), tip: 0 }, hand = { pr: 0, pl: 0, or: 0, ol: 0 };
  const now = v0(), was = v0(), vel = v0(), tmp = v0(), mid = v0(), hw = v0(), hv = v0(), sw = U.uSway.value, q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), mat = new THREE.Matrix4(), col = new THREE.Color(), AX = new THREE.Vector3(1, 0, 0); let clock = Math.random() * 30, orbit = Math.random() * TAU, first = true;
  const local = (b: THREE.Bone, out: THREE.Vector3) => root.worldToLocal(out.setFromMatrixPosition(b.matrixWorld)), nil = () => {};
  return (act, at, dead, dt) => {
    clock += dt; root.updateMatrixWorld(true); local(hr, A.r); local(hl, A.l); local(ir, A.rt); local(il, A.lt); local(ch, A.chest); const k = root.scale.x; for (const f of skirts) f(k, ramp(0.9, 1.9, dead));
    q.copy(root.quaternion).invert(); now.setFromMatrixPosition(root.matrixWorld); if (dt > 0 && !first) { tmp.copy(now).sub(was).multiplyScalar(1 / (dt * k)).applyQuaternion(q); if (tmp.length() > 12) tmp.set(0, 0, 0); vel.lerp(tmp, 1 - Math.exp(-dt * 5)); } was.copy(now);
    // 머리 자락의 용수철
    local(hd, tmp); if (first) hw.copy(tmp); if (dt > 0) { const h = Math.min(0.033, dt), mx = -THREE.MathUtils.clamp((tmp.x - hw.x) / dt + vel.x, -3, 3) * 0.014, mz = -THREE.MathUtils.clamp((tmp.z - hw.z) / dt + vel.z, -3, 3) * 0.014, my = THREE.MathUtils.clamp(-(tmp.y - hw.y) / dt, -2, 2) * 0.01; for (const [c, goal] of [['x', mx + 0.002 * Math.sin(clock * 1.7)], ['y', my], ['z', mz + 0.002 * Math.sin(clock * 1.3)]] as const) { hv[c] += ((goal - sw[c]) * 150 - hv[c] * 11) * h; sw[c] = THREE.MathUtils.clamp(sw[c] + hv[c] * h, -0.045, 0.045); } } hw.copy(tmp);
    T.s = nil; T.pr = T.pl = T.or = T.ol = T.tip = 0; T.sheet[0] = T.arc[0] = 0; const fn = act && dead < 0 ? PLAYS.get(act) : undefined; fn?.(at, A, T);
    // 평소: 허리에서 가슴 높이를 느리게 돈다. 손바닥을 들어 올리고 있으면 한 조각이 그 위에 뜬다
    orbit += dt * 0.42; const palm = act || dead >= 0 ? 0 : ramp(A.chest.y - 0.38, A.chest.y - 0.28, A.r.y) * ramp(0.05, 0.13, A.r.z - A.chest.z);
    st.forEach((e, i) => {
      const a = orbit + i / SHARDS * TAU, R = 0.6 + 0.04 * Math.sin(clock * 0.7 + i * 2.1), y = A.chest.y - 0.18 + 0.13 * Math.sin(a * 2 + 0.8 + i) + 0.02 * Math.sin(clock * 1.9 + i * 1.7); S.p.set(Math.sin(a) * R, y, Math.cos(a) * R); S.k = 1; S.hot = 0.05 + 0.05 * Math.sin(clock * 2 + i); S.rate = 6; if (i === 0 && palm > 0) { S.p.lerp(tmp.set(A.rt.x, A.rt.y + 0.13 + 0.012 * Math.sin(clock * 2.2), A.rt.z), palm); S.hot += 0.25 * palm; }
      T.s(i, S); S.p.addScaledVector(vel, -0.05);
      if (dead >= 0) { // 빛을 잃고 하나씩 떨어져 땅에 구른다
        const d = dead - 0.15 - i * 0.09, r = 0.05; if (d > 0) { e.v += 7 * dt; e.p.y -= e.v * dt; if (e.p.y < r) { e.p.y = r; e.v *= -0.35; if (Math.abs(e.v) < 0.3) e.v = 0; } const out = 0.22 * dt * ramp(1.7, 0.4, d); e.p.x += e.p.x * out; e.p.z += e.p.z * out; q.setFromAxisAngle(e.ax, dt * 5 * ramp(1.6, 0.3, d)); e.q.premultiply(q); } e.hot += (0 - e.hot) * (1 - Math.exp(-dt * 5)); e.k += (0.8 - e.k) * (1 - Math.exp(-dt * 3));
      } else { e.v = 0; const m = first ? 1 : 1 - Math.exp(-dt * S.rate); e.p.lerp(S.p, m); e.k += (S.k - e.k) * (first ? 1 : 1 - Math.exp(-dt * 16)); e.hot += (S.hot - e.hot) * (first ? 1 : 1 - Math.exp(-dt * 24)); q.setFromAxisAngle(e.ax, dt * (0.7 + 9 * e.hot)); e.q.premultiply(q); }
      const s = Math.max(1e-4, (0.044 + 0.008 * rnd(i + 2)) * e.k); shards.setMatrixAt(i, mat.compose(e.p, e.q, tmp.setScalar(s))); shards.setColorAt(i, col.setRGB(e.hot, 0, 0));
    });
    shards.instanceMatrix.needsUpdate = true; shards.instanceColor!.needsUpdate = true; glassM.uniforms.uTime.value = sheetM.uniforms.uTime.value = clock; glassM.uniforms.uK.value = 1 - ramp(0, 0.8, live.uMelt.value); first = false;
    // 두 손 사이의 종이: 손이 가까워지는 만큼 가운데가 앞으로 밀려나며 반으로 접힌다
    sheet.visible = T.sheet[0] > 0.01 && T.sheet[1] > 0.01; if (sheet.visible) { mid.copy(A.r).add(A.l).multiplyScalar(0.5); const gap = A.l.x - A.r.x, half = Math.abs(gap) / 2, wide = 0.6, deep = Math.sqrt(Math.max(0, wide * wide - half * half)) * 0.75, h = T.sheet[1]; flat.forEach((row, r) => row.forEach((p, c) => { const u = c / 3 - 1, w = 1 - Math.abs(u), y = r / 2 - 1; p[0] = mid.x - u * -half * 1.06 + 0; p[1] = mid.y + 0.03 - y * h * (1 - 0.12 * w); p[2] = mid.z + 0.07 + w * deep + (r % 2 ? 0.03 : 0) * (c % 2 ? 1 : -1); })); sheetT.forEach((t, i) => { t.p.forEach((p, v) => sheetP.setXYZ(i * 3 + v, ...p)); sheetE.array.set(edgesOf(t), i * 9); }); sheetP.needsUpdate = sheetE.needsUpdate = true; sheetM.uniforms.uK.value = T.sheet[0]; sheetM.uniforms.uHot.value = T.tip * 0.6; }
    arc.visible = T.arc[0] > 0.01; if (arc.visible) { arc.position.copy(T.arcAt); arc.scale.setScalar(T.arc[2]); arcM.uniforms.uK.value = T.arc[0]; arcM.uniforms.uA.value = T.arc[1]; }
    tip.visible = T.tip > 0.01; if (tip.visible) { tip.position.copy(T.sheet[0] > 0 ? mid : T.pl > T.pr ? A.lt : A.rt); if (T.sheet[0] > 0) tip.position.z += 0.1; tip.scale.setScalar(0.06 + 0.07 * T.tip); tipM.uniforms.uK.value = Math.min(1.6, T.tip); }
    const e = 1 - Math.exp(-dt * 18); for (const c of ['pr', 'pl', 'or', 'ol'] as const) hand[c] += (T[c] - hand[c]) * e; for (const f of fing) f.b.quaternion.copy(f.q).multiply(q2.setFromAxisAngle(AX, (f.point * (f.left ? hand.pl : hand.pr) + f.open * (f.left ? hand.ol : hand.or)) * PI / 180));
  };
}

/* ───────────── 동작 ───────────── */
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t), bell = (c: number, w: number, t: number) => Math.exp(-(((t - c) / w) ** 2));
/** 무릎을 굽혀 낮춘다 */
const squat = (a: number, lean = 0): Record<string, P3> => ({ thigh_l: [-a, 0, 0], thigh_r: [-a + lean, 0, 0], calf_l: [2 * a, 0, 0], calf_r: [2 * a + lean, 0, 0], foot_l: [-a, 0, 0], foot_r: [-a - lean, 0, 0] });
/** 굽힌 만큼 내려앉는 높이 */
const drop = (a: number) => -0.9 * (1 - Math.cos(a));

export const miroMoves: Moves = {
  idle: 'idle', calm: 'shieldIdle', run: 'walk', stride: 2.05, heft: 0.1, lean: 0.07, poise: 0.35, gear: foldGear,
  // 걸음: 발끝으로 톡톡 튀듯. 디딜 때마다 가볍게 떠오르고 어깨와 고개가 엇갈려 흔들린다
  gait: (ph) => { const s = Math.sin(ph * TAU), h = Math.abs(Math.sin(ph * TAU + 0.5)); return { up: 0.03 * h, bend: { spine_01: [0.05, 0, 0], spine_02: [0.02, -0.1 * s, 0.04 * s], spine_03: [0, -0.08 * s, 0.03 * s], Head: [-0.04 + 0.03 * h, 0.14 * s, -0.09 * s], upperarm_l: [0.1, 0, 0.16 + 0.06 * h], upperarm_r: [0.1, 0, -0.16 - 0.06 * h], lowerarm_l: [-0.35, 0, 0.12], lowerarm_r: [-0.35, 0, -0.12] } }; },
  attacks: [
    // 튕기기: 곁에 온 유리 조각을 오른손 검지로 겨눴다가 톡 튕겨 빛살을 쏜다
    play({ keys: [[0, 'idle', 0], [0.9, 'idle', 0.7]], hit: 0.26, heat: (t) => 1 + 0.9 * bell(0.28, 0.1, t),
      bend: (t) => { const w = hump(0, 0.14, 0.17, 0.24, t), f = hump(0.17, 0.25, 0.44, 0.84, t), on = hump(0, 0.16, 0.46, 0.86, t); return { spine_02: [0.03 * f, -0.12 * w + 0.12 * f, 0], spine_03: [0, -0.18 * w + 0.22 * f, 0.03 * f], Head: [0.02 * on, 0.22 * w - 0.2 * f, 0.12 * on], upperarm_r: [-0.7 * w - 1.12 * f, 0.12 * w, -0.16 * on], lowerarm_r: [-1.35 * w - 0.12 * f, 0.35 * w, 0], hand_r: [0.45 * w - 0.25 * f, 0, 0], upperarm_l: [0.4 * f, 0, 0.25 * on], lowerarm_l: [-0.5 * on, 0, 0] }; },
      sway: (t) => ({ fwd: -0.03 * hump(0, 0.14, 0.17, 0.24, t) + 0.07 * hump(0.17, 0.25, 0.42, 0.82, t), pitch: 0.04 * hump(0.17, 0.25, 0.42, 0.82, t), yaw: 0.08 * hump(0.17, 0.25, 0.42, 0.82, t) }) },
    (t, A, o) => { const near = hump(0, 0.13, 0.24, 0.34, t), out = hump(0.24, 0.31, 0.34, 0.62, t); o.pr = hump(0, 0.1, 0.42, 0.7, t); o.tip = 1.3 * bell(0.27, 0.05, t) + 0.35 * near; o.s = (i, s) => { if (i === 1) { s.p.lerp(new THREE.Vector3(A.rt.x, A.rt.y + 0.01, A.rt.z + 0.1), near).lerp(new THREE.Vector3(A.rt.x, A.rt.y, A.rt.z + 0.42), out); s.rate = 24; s.k = 1 + 0.35 * near; s.hot = 0.35 * near + 1.5 * bell(0.28, 0.07, t); } }; }),
    // 손등으로 튕기기: 왼손을 오른어깨께로 감았다가 바깥으로 활짝 펼치며 조각을 스쳐 쏜다
    play({ keys: [[0, 'idle', 0.7], [0.92, 'idle', 1.4]], hit: 0.28, heat: (t) => 1 + 0.9 * bell(0.3, 0.1, t),
      bend: (t) => { const w = hump(0, 0.17, 0.22, 0.3, t), f = hump(0.22, 0.3, 0.46, 0.86, t), on = hump(0, 0.16, 0.46, 0.88, t); return { spine_02: [0, -0.16 * w + 0.14 * f, 0], spine_03: [0.02 * f, -0.2 * w + 0.16 * f, -0.04 * f], Head: [0, 0.3 * w - 0.22 * f, -0.12 * on], upperarm_l: [-0.95 * w - 1.2 * f, -0.3 * w + 0.12 * f, 0.1 * f], lowerarm_l: [-0.95 * w - 0.1 * f, -0.85 * w, 0], hand_l: [0.2 * w - 0.3 * f, 0.35 * f, 0], upperarm_r: [0.35 * f, 0, -0.3 * on], lowerarm_r: [-0.55 * on, 0, 0] }; },
      sway: (t) => ({ fwd: 0.05 * hump(0.22, 0.3, 0.44, 0.84, t), yaw: -0.1 * hump(0, 0.17, 0.22, 0.3, t) + 0.08 * hump(0.22, 0.31, 0.44, 0.84, t), up: 0.015 * bell(0.3, 0.09, t) }) },
    (t, A, o) => { const near = hump(0.02, 0.18, 0.26, 0.36, t), out = hump(0.26, 0.33, 0.37, 0.64, t); o.pl = hump(0, 0.1, 0.24, 0.32, t); o.ol = hump(0.24, 0.3, 0.46, 0.8, t); o.tip = 0; o.s = (i, s) => { if (i === 4) { s.p.lerp(new THREE.Vector3(0.08, A.chest.y - 0.02, A.chest.z + 0.46), near).lerp(new THREE.Vector3(0.06, A.chest.y, A.chest.z + 0.82), out); s.rate = 24; s.k = 1 + 0.35 * near; s.hot = 0.35 * near + 1.5 * bell(0.3, 0.07, t); } }; }),
  ].map((a, i) => press(a, 0.9, a.hit, i ? -1 : 1)),
  casts: {
    // 틈 덫: 검지를 높이 들었다가 사뿐히 숙이며 앞땅을 콕 찍는다. 조각 하나가 손끝을 따라 땅속으로 스민다
    mech_miro: play({ whole: true, keys: [[0, 'idle', 0], [1.05, 'idle', 0.6]], heat: (t) => 1 + 1.1 * bell(0.36, 0.14, t),
      bend: (t) => { const up = hump(0, 0.15, 0.2, 0.32, t), dn = hump(0.18, 0.35, 0.54, 0.98, t); return { spine_01: [-0.06 * up + 0.3 * dn, 0, 0], spine_02: [-0.08 * up + 0.3 * dn, 0.12 * dn, 0], spine_03: [-0.08 * up + 0.24 * dn, -0.12 * up + 0.2 * dn, 0], neck_01: [-0.15 * dn, 0, 0], Head: [-0.12 * up - 0.3 * dn, 0, 0.16 * up + 0.1 * dn], upperarm_r: [-2.3 * up - 1.25 * dn, 0, -0.12 * up], lowerarm_r: [-0.7 * up - 0.02 * dn, 0, 0], hand_r: [0.35 * dn, 0, 0], upperarm_l: [0.2 * up + 0.3 * dn, 0, 0.25 * up + 0.75 * dn], lowerarm_l: [-0.4 * up, 0, 0.35 * dn], ...squat(0.62 * dn, 0.1 * dn) }; },
      sway: (t) => { const dn = hump(0.18, 0.35, 0.54, 0.98, t); return { up: 0.03 * hump(0, 0.14, 0.2, 0.3, t) + drop(0.62) * dn, fwd: 0.07 * dn }; } },
    (t, A, o) => { const near = hump(0, 0.14, 0.36, 0.44, t), sink = ramp(0.34, 0.42, t), back = ramp(0.7, 1.0, t); o.pr = hump(0, 0.1, 0.6, 0.95, t); o.tip = 0.4 * near + 1.4 * bell(0.36, 0.06, t); o.s = (i, s) => { if (i === 0) { s.p.lerp(new THREE.Vector3(A.rt.x, mix(A.rt.y + 0.03, 0.02, sink), A.rt.z + 0.05), Math.max(near, 1 - back)); s.rate = 26; s.k = 1 - sink * (1 - back); s.hot = 0.6 * near + bell(0.37, 0.07, t); } else { s.p.y -= 0.1 * hump(0.2, 0.36, 0.54, 0.95, t); s.hot += 0.5 * bell(0.4, 0.08, t); } }; }),
    // 되돌리기: 팔을 뻗어 검지로 시계 반대로 두 바퀴 감고, 감은 실을 채듯 몸 쪽으로 홱 당긴다. 조각들도 같은 쪽으로 감긴다
    mr_rewind: play({ keys: [[0, 'idle', 0], [1.25, 'idle', 0.7]], heat: (t) => 1 + 1.3 * hump(0.1, 0.5, 0.8, 1.15, t),
      bend: (t) => { const on = hump(0, 0.14, 0.68, 0.8, t), a = TAU * 2 * ramp(0.06, 0.74, t), c = Math.cos(a) * on, s = Math.sin(a) * on, pull = hump(0.68, 0.8, 0.94, 1.2, t); return { spine_02: [0.04 * on - 0.06 * pull, 0.06 * s - 0.1 * pull, 0], spine_03: [0.03 * on - 0.08 * pull, 0.08 * s + 0.12 * on - 0.26 * pull, 0.03 * s], Head: [-0.05 * c, 0.1 * s + 0.2 * pull, 0.14 * on - 0.12 * pull], upperarm_r: [-1.3 * on - 0.17 * c - 0.35 * pull, 0.24 * s, -0.3 * pull], lowerarm_r: [-0.12 * on - 0.07 * c - 1.55 * pull, 0.2 * s, 0], upperarm_l: [0.3 * on - 0.5 * pull, 0, 0.35 * on + 0.15 * pull], lowerarm_l: [-0.5 * on - 0.3 * pull, 0, 0] }; },
      sway: (t) => { const pull = hump(0.68, 0.8, 0.94, 1.2, t); return { fwd: 0.05 * hump(0, 0.16, 0.66, 0.78, t) - 0.07 * pull, yaw: -0.12 * pull, pitch: -0.05 * pull }; } },
    (t, A, o) => { const a = TAU * 2 * ramp(0.06, 0.74, t), on = hump(0.04, 0.2, 0.7, 0.86, t), pull = ramp(0.7, 0.82, t); o.pr = hump(0, 0.1, 0.72, 0.8, t); o.tip = 0.7 * hump(0.04, 0.14, 0.7, 0.8, t); o.arcAt.set(-0.14, A.chest.y + 0.04, A.chest.z + mix(0.72, 0.4, pull)); o.arc[0] = hump(0.06, 0.2, 0.7, 0.86, t); o.arc[1] = a; o.arc[2] = 0.3 * (1 - 0.75 * pull); o.s = (i, s) => { const b = a + i / SHARDS * TAU, r = 0.36 * (1 - 0.6 * pull); s.p.lerp(tmpV.set(o.arcAt.x + Math.sin(b) * r, o.arcAt.y + Math.cos(b) * r, o.arcAt.z), on); s.rate = on > 0.1 ? 22 : 7; s.hot += 0.5 * on + 0.9 * bell(0.8, 0.06, t); s.k = 1 - 0.25 * on; }; }),
    // 접힌 길: 몸을 반으로 접듯 작게 웅크렸다가, 건너편에서 톡 펴진다
    mr_fold: play({ whole: true, keys: [[0, 'idle', 0], [0.64, 'idle', 0.4]], heat: (t) => 1 + 2.2 * hump(0, 0.12, 0.22, 0.5, t),
      bend: (t) => { const c = hump(0, 0.13, 0.17, 0.35, t), o = hump(0.17, 0.33, 0.38, 0.63, t); return { spine_01: [0.4 * c - 0.05 * o, 0, 0], spine_02: [0.45 * c - 0.07 * o, 0, 0], spine_03: [0.35 * c - 0.1 * o, 0, 0], neck_01: [0.2 * c, 0, 0], Head: [0.25 * c - 0.08 * o, 0, 0.14 * o], upperarm_r: [-1.1 * c - 0.25 * o, 0.35 * c, -1.15 * o], upperarm_l: [-1.1 * c - 0.25 * o, -0.35 * c, 1.15 * o], lowerarm_r: [-1.3 * c, 0.6 * c, -0.25 * o], lowerarm_l: [-1.3 * c, -0.6 * c, 0.25 * o], ...squat(0.95 * c), ...(o > c ? { thigh_l: [-0.12 * o, 0, 0] as P3, calf_l: [0.3 * o, 0, 0] as P3, foot_l: [0.35 * o, 0, 0] as P3, foot_r: [0.3 * o, 0, 0] as P3 } : {}) }; },
      sway: (t) => { const c = hump(0, 0.13, 0.17, 0.35, t); return { up: drop(0.95) * c + 0.045 * hump(0.2, 0.34, 0.38, 0.56, t) }; } },
    (t, A, o) => { const c = hump(0, 0.12, 0.17, 0.26, t), out = bell(0.32, 0.09, t); o.or = o.ol = hump(0.17, 0.27, 0.36, 0.6, t); o.s = (_i, s) => { tmpV.set(0, A.chest.y - 0.16, A.chest.z); s.p.sub(tmpV).multiplyScalar(1 - 0.62 * c + 0.4 * out).add(tmpV); s.rate = 26; s.hot += 1.1 * c + 0.7 * out; s.k = 1 - 0.3 * c; }; }),
    // 접힌 저편: 두 팔을 벌려 허공을 종이처럼 펴 잡고, 반으로 접고 또 접어, 손뼉으로 탁 닫는다. 닫은 채 버티다가 빈손을 펴 보인다
    ult: play({ whole: true, keys: [[0, 'idle', 0], [2.45, 'idle', 1.6]], heat: (t) => 1.2 + 1.8 * hump(0.2, 1.3, 1.6, 2.2, t),
      bend: (t) => { const sp = hump(0.02, 0.45, 0.72, 1.3, t), fw = hump(0.55, 1.2, 1.78, 2.2, t), cl = hump(1.24, 1.34, 1.78, 2.1, t), rv = hump(1.82, 2.02, 2.12, 2.42, t), tr = hump(0.8, 1.1, 1.2, 1.26, t) * Math.sin(t * 55) * 0.012, in2 = ramp(0.72, 1.33, t); return {
        spine_01: [-0.04 * sp + 0.08 * cl, 0, 0], spine_02: [-0.1 * sp + 0.1 * cl, 0, 0], spine_03: [-0.12 * sp + 0.12 * cl, 0, tr], Head: [-0.14 * sp + 0.02 * cl, 0, 0.16 * rv],
        upperarm_r: [-1.12 * Math.max(sp, fw) - 0.1 * cl, mix(-0.78, 0.3, in2) * Math.max(sp, fw), -0.15 * sp - 0.3 * rv], upperarm_l: [-1.12 * Math.max(sp, fw) - 0.1 * cl, mix(0.78, -0.3, in2) * Math.max(sp, fw), 0.15 * sp + 0.3 * rv], lowerarm_r: [-0.35 * Math.max(sp, fw) - 0.35 * cl - 0.5 * rv, mix(-0.12, 0.42, in2) * Math.max(sp, fw), 0], lowerarm_l: [-0.35 * Math.max(sp, fw) - 0.35 * cl - 0.5 * rv, mix(0.12, -0.42, in2) * Math.max(sp, fw), 0], ...squat(0.22 * cl) }; },
      sway: (t) => { const up = hump(0.05, 0.6, 1.1, 1.3, t), cl = hump(1.24, 1.34, 1.78, 2.15, t); return { up: 0.12 * up + drop(0.22) * cl, pitch: -0.05 * up + 0.05 * cl, fwd: 0.05 * cl }; } },
    (t, A, o) => { const on = hump(0.12, 0.45, 1.3, 1.42, t), shut = bell(1.35, 0.07, t), orb = hump(0.1, 0.6, 1.2, 1.36, t), pop = hump(1.32, 1.42, 1.5, 2.2, t); o.or = o.ol = hump(0, 0.3, 2.2, 2.42, t); o.sheet[0] = on; o.sheet[1] = 0.4 * ramp(0.14, 0.55, t) * (1 - 0.55 * ramp(0.95, 1.15, t)) * (1 - 0.8 * ramp(1.2, 1.36, t)); o.tip = 1.6 * shut + 0.25 * on;
      o.s = (i, s) => { const a = i / SHARDS * TAU + t * 1.6, x = Math.abs(A.l.x - A.r.x) * 0.5 + 0.16; tmpV.set(Math.cos(a) * x, A.chest.y + 0.02 + Math.sin(a) * (0.14 + o.sheet[1] * 0.75), A.chest.z + 0.55); s.p.lerp(tmpV, orb); if (pop > 0) { tmpV.set(0, A.chest.y - 0.14, A.chest.z); s.p.sub(tmpV).multiplyScalar(1 + 0.3 * pop * ramp(2, 1.45, t)).add(tmpV); } s.rate = 14; s.hot += 0.45 * orb + 1.3 * shut; }; }),
  },
  // 쓰러짐: 휘청이다 무릎이 꺾이고, 종이 인형이 접히듯 윗몸이 앞으로 포개진다. 조각들은 빛을 잃고 떨어진다
  death: { keys: [[0, 'hit', 0.05], [0.25, 'hit', 0.3], [1.0, 'kneel', 0.7], [1.4, 'kneel', 0.85], [2.1, 'kneel', 0.9]], heat: (t) => 0.1 + 0.9 * ramp(1.5, 0.3, t), sway: (t) => ({ fwd: -0.08 * ramp(0.02, 0.3, t), up: -0.04 * ramp(1.2, 1.7, t) }),
    bend: (t) => { const re = hump(0.1, 0.45, 0.8, 1.15, t), f = ramp(0.95, 1.7, t) ** 1.5; return { spine_01: [0.12 * f, 0, 0], spine_02: [-0.08 * re + 0.16 * f, 0, 0.06 * f], spine_03: [-0.12 * re + 0.16 * f, 0, 0.08 * f], neck_01: [0.16 * f, 0, 0], Head: [-0.25 * re + 0.3 * f, 0, 0.2 * re + 0.15 * f], upperarm_r: [-1.5 * re - 0.35 * f, 0, -0.35 * re - 0.2 * f], lowerarm_r: [-0.5 * re - 0.2 * f, 0, 0], upperarm_l: [-0.4 * re - 0.3 * f, 0, 0.3 * re + 0.2 * f], lowerarm_l: [-0.3 * re - 0.2 * f, 0, 0] }; } },
  clothLooks: [{ color: 0x0b2036, kind: 'cloth', rough: 0.6 }],
  cloth: [
    // 뒷자락 · 왼쪽 긴 앞자락 · 오른쪽 짧은 앞자락 · 왼어깨에서 흘러내린 반 망토
    { bone: 'pelvis', look: 0, len: 0.74, rows: 8, flare: 1.6, stiff: 0.16, wind: 0.8, pleat: [1, 0], drop: [0.02, -1, -0.1], hem: (u) => 0.82 + 0.2 * u, top: [[-0.172, 1.035, 0.045], [-0.162, 1.035, -0.055], [-0.1, 1.035, -0.125], [-0.02, 1.035, -0.155], [0.06, 1.035, -0.145], [0.135, 1.035, -0.1], [0.176, 1.035, -0.005]] },
    { bone: 'pelvis', look: 0, len: 0.82, rows: 8, flare: 1.35, stiff: 0.5, wind: 0.2, lap: ['thigh_l', 0.65], crisp: [0.97, 0.9], pleat: [1, 0], drop: [0.04, -1, 0.07], hem: (u) => 0.7 + 0.3 * Math.sin((0.25 + u * 0.5) * PI), top: [[-0.02, 1.035, 0.145], [0.045, 1.035, 0.145], [0.112, 1.035, 0.122], [0.17, 1.035, 0.062], [0.19, 1.035, -0.035]] },
    { bone: 'pelvis', look: 0, len: 0.46, rows: 6, flare: 1.35, stiff: 0.6, wind: 0.2, lap: ['thigh_r', 0.7], crisp: [0.97, 0.9], pleat: [1, 0], drop: [-0.03, -1, 0.08], hem: (u) => 0.62 + 0.4 * u, top: [[-0.186, 1.04, -0.01], [-0.156, 1.04, 0.088], [-0.08, 1.04, 0.14], [0.01, 1.04, 0.158], [0.07, 1.04, 0.15]] },
    { bone: 'spine_03', look: 0, len: 0.92, rows: 9, flare: 1.45, stiff: 0.1, wind: 0.95, pleat: [1, 0], drop: [0.04, -1, -0.12], hem: (u) => 0.78 + 0.22 * u, top: [[-0.03, 1.5, -0.165], [0.04, 1.515, -0.185], [0.11, 1.515, -0.185], [0.175, 1.5, -0.15], [0.225, 1.47, -0.085]] },
  ],
};
const tmpV = new THREE.Vector3();

/** 귀환 자세 (home.ts): 손끝으로 발밑을 콕 찍어 별종이를 펼치고, 두 팔을 벌려 자락을 불러 올린 뒤 살짝 뛰어올라 몸을 접는다 */
export const miroHome: Act = play({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 1.2 * ramp(1.5, 3.4, t),
  bend: (t) => { const p = hump(0.05, 0.45, 0.6, 1.1, t), r = hump(1.1, 2.0, 2.6, 3.2, t), c = ramp(2.7, 3.5, t), w = r * Math.sin(t * 5) * 0.05; return { spine_01: [0.22 * p + 0.3 * c, 0, 0], spine_02: [0.22 * p - 0.08 * r + 0.32 * c, 0, 0], spine_03: [0.18 * p - 0.1 * r + 0.25 * c, 0.15 * p, w], Head: [0.05 * p - 0.28 * r + 0.3 * c, 0, 0.14 * r], upperarm_r: [-1.2 * p - 0.5 * r - 1.0 * c, 0.3 * c, -1.9 * r - w], upperarm_l: [0.3 * p - 0.5 * r - 1.0 * c, -0.3 * c, 0.5 * p + 1.9 * r - w], lowerarm_r: [-0.3 * r - 1.3 * c, 0.6 * c, -0.3 * r], lowerarm_l: [-0.3 * r - 1.3 * c, -0.6 * c, 0.3 * r], hand_r: [0.3 * p, 0, 0.4 * r], hand_l: [0, 0, -0.4 * r], ...squat(0.5 * p + 0.85 * c) }; },
  sway: (t) => ({ up: drop(0.5) * hump(0.05, 0.45, 0.6, 1.1, t) + drop(0.85) * ramp(2.7, 3.5, t) }) },
(t, A, o) => { const p = hump(0.05, 0.4, 0.6, 1.0, t), c = ramp(2.6, 3.5, t); o.pr = p; o.tip = 0.4 * p + 1.2 * bell(0.5, 0.08, t); o.or = o.ol = hump(1.1, 1.6, 2.5, 3.0, t); o.s = (i, s) => { const a = i / SHARDS * TAU + t * (1 + 1.2 * ramp(1, 3, t)), r = 0.58 * (1 - 0.72 * c); s.p.lerp(tmpV.set(Math.sin(a) * r, A.chest.y - 0.15 + 0.1 * Math.sin(a * 2), Math.cos(a) * r), ramp(0.8, 1.6, t)); s.rate = 10; s.hot += 0.6 * ramp(1.2, 3.2, t); s.k = 1 - ramp(3.3, 3.9, t); }; });
