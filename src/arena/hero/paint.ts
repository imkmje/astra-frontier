/**
 * 영웅 재질. 무늬를 그림이 아니라 '처음 자세의 자리'에서 셈하므로 가까이 봐도 뭉개지지 않고, 움직여도 몸에 붙어 있다.
 *  steel 긁힌 쇠 · cloth 짠 천 · hide 가죽 · stone 돌 · scale 껍질 · void 별하늘
 *  crack 갈라진 틈(안에서 빛이 흐른다), rim 편 색 테두리, flash 맞은 번쩍임, melt 흩어져 사라짐
 */
import * as THREE from 'three';

export type Kind = 'steel' | 'cloth' | 'hide' | 'stone' | 'scale' | 'void' | 'glow';
export interface Look {
  color: number; kind: Kind; rough?: number; metal?: number;
  /** 무늬 크기(1m 에 몇 번)와 요철 세기 */
  freq?: number; bump?: number;
  /** 갈라진 틈: 촘촘함 · 굵기 · 빛 색 · 밝기 · 얼마나 넓게 퍼지나(0~1) */
  crack?: { freq: number; w: number; color: number; glow: number; spread?: number; dark?: number };
  /** 벗겨진 칠: 드러난 바탕색 · 얼마나 벗겨졌나 0~1 · 1m 에 몇 번 */
  chip?: { color: number; amt: number; freq: number };
  /** 스스로 내는 빛 */
  glow?: number; pulse?: number;
  /** 유약 광택 (0~1) */
  coat?: number; two?: boolean; opacity?: number;
}
/** 한 영웅의 모든 재질이 나눠 쓰는 값 */
export interface Live { uTime: { value: number }; uFlash: { value: number }; uRim: { value: THREE.Color }; uRimK: { value: number }; uMelt: { value: number }; uHeat: { value: number }; uFrost: { value: number } }
export const newLive = (): Live => ({ uTime: { value: 0 }, uFlash: { value: 0 }, uRim: { value: new THREE.Color(0x58b7ff) }, uRimK: { value: 0.16 }, uMelt: { value: 0 }, uHeat: { value: 1 }, uFrost: { value: 0 } });

export const NOISE = /* glsl */`
float hh(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 hh3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3)*.08; }
/* 멀어지면 잔무늬부터 지우는 fbm. w: 화소 하나가 덮는 넓이(p 단위). 화소보다 잔 무늬는 얼룩(모아레)이 되므로 그리지 않는다 */
float fbf(vec3 p,float w){ return .5+(vn(p)-.5)*.5*smoothstep(.7,.25,w)+(vn(p*2.03+7.1)-.5)*.27*smoothstep(.7,.25,w*2.03)+(vn(p*4.1+3.3)-.5)*.15*smoothstep(.7,.25,w*4.1)+(vn(p*8.3)-.5)*.08*smoothstep(.7,.25,w*8.3); }
/* 틈: 이웃한 두 덩이까지의 거리 차 */
float veins(vec3 p){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z),r=g+hh3(i+g)-f; float d=dot(r,r); if(d<a){b=a;a=d;}else if(d<b)b=d; } return sqrt(b)-sqrt(a); }`;

/** 요철(높이) 을 재질별로 */
const RELIEF: Record<Kind, string> = {
  steel: 'float big=fbf(q*.16,fw*.26); float sc=.5+(vn(vec3(q.x*9.,q.y*.35,q.z*9.))-.5)*smoothstep(.07,.025,fw); hgt=(fbf(q,fw*2.)-.5)*.6+(big-.5)*.8; tone=mix(.8,1.12,big)*mix(.93,1.05,sc); rgh+=(sc-.5)*.16+(big-.5)*.34;',
  cloth: 'float w=sin(q.x*3.1+q.z*2.)*sin(q.y*3.1)*smoothstep(.34,.12,fw); float tw=sin(q.x*.8+q.y*.8+q.z*.5)*smoothstep(1.7,.6,fw); float d=fbf(q*.12,fw*.2); hgt=w*.5+tw*.07+(fbf(q*.4,fw*.8)-.5); tone=mix(.7,1.12,d)*(.94+w*.06);',
  hide: 'float vf=smoothstep(.55,.2,fw); float v=vf>0.?veins(q*.55):1.; float d=fbf(q*.1,fw*.16); hgt=smoothstep(0.,.28,v)*.8*smoothstep(.32,.1,fw)+(fbf(q,fw*2.)-.5)*.5; tone=mix(.62,1.12,d)*mix(1.,mix(.72,1.,smoothstep(0.,.2,v)),vf); rgh+=(d-.5)*.3;',
  stone: 'float d=fbf(q*.14,fw*.22); float s=fbf(q*1.3,fw*2.4); hgt=(fbf(q*.45,fw*.9)-.5)*1.7+(s-.5)*.9; tone=mix(.66,1.14,d)*mix(.8,1.1,s); rgh+=(s-.5)*.2;',
  scale: 'float vf=smoothstep(.6,.2,fw); float v=vf>0.?veins(q*vec3(.6,.42,.6)):1.; float d=fbf(q*.12,fw*.2); hgt=smoothstep(0.,.5,v)*1.6*smoothstep(.5,.16,fw)+(fbf(q*2.,fw*4.)-.5)*.25; tone=mix(.55,1.2,d)*mix(1.,mix(.45,1.05,smoothstep(0.,.22,v)),vf); rgh+=(.5-smoothstep(0.,.4,v))*.25*vf;',
  void: 'float d=fbm(q*.1+uTime*.05); hgt=(fbf(q*.3,fw*.6)-.5)*1.2; tone=mix(.5,1.2,d);',
  glow: '',
};

export function paint(o: Look, live: Live): THREE.MeshStandardMaterial {
  const col = new THREE.Color(o.color), glow = o.glow ?? 0, C = o.crack, H = o.chip;
  const m = o.coat ? new THREE.MeshPhysicalMaterial({ clearcoat: o.coat, clearcoatRoughness: 0.25 }) : new THREE.MeshStandardMaterial();
  m.color.copy(o.kind === 'glow' ? new THREE.Color(0) : col); m.roughness = o.rough ?? 0.5; m.metalness = o.metal ?? 0; m.vertexColors = true; m.side = o.two === false ? THREE.FrontSide : THREE.DoubleSide;
  if (o.kind === 'glow') { m.emissive.copy(col); m.emissiveIntensity = glow || 2.4; } if (o.opacity !== undefined) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; }
  const f = (x: number) => x.toFixed(4), v3 = (c: number) => { const k = new THREE.Color(c); return `vec3(${f(k.r)},${f(k.g)},${f(k.b)})`; };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, live);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 bindPos; varying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind=bindPos;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vBind; uniform float uTime,uFlash,uRimK,uMelt,uHeat,uFrost; uniform vec3 uRim; float gHgt=0.,gVein=0.; ${NOISE}
vec3 bumped(vec3 n,float h,float k){ vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); vec3 r1=cross(dy,n),r2=cross(n,dx); float d=dot(dx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-k*g); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ if(uMelt>0.){ float q=fbm(vBind*14.); if(q<uMelt*1.05-.1) discard; gVein+=smoothstep(uMelt+.06,uMelt-.02,q)*step(.01,uMelt)*1.5; } }
float rgh=0.; { vec3 q=vBind*${f(o.freq ?? 60)}; float fw=length(fwidth(q)); float far=smoothstep(1.5,.45,fw); float hgt=0.,tone=1.; ${RELIEF[o.kind]}
${C ? `float cw=${f(C.w)}*(.35+1.3*fbm(vBind*${f(C.freq * 0.35)}+5.)); float cv=veins(vBind*${f(C.freq)}+(fbm(vBind*${f(C.freq * 1.7)})-.5)*.55); float on=smoothstep(${f(1 - (C.spread ?? 1))},${f(1.18 - (C.spread ?? 1))},fbm(vBind*${f(C.freq * 0.22)}+2.7)+.12); float ca=min(fwidth(cv)*.7,cw*2.); float vv=(1.-smoothstep(cw*.35-ca,cw+ca,cv))*on; hgt-=smoothstep(cw*2.6,0.,cv)*on*2.2; tone*=mix(1.,${f(C.dark ?? 0.25)},smoothstep(cw*2.2,cw*.4,cv)*on); gVein+=vv;` : ''}
${H ? `vec3 hp=vBind*${f(H.freq)}; float hn=fbm(hp)*.72+vn(hp*vec3(5.,1.4,5.))*.28, ha=max(fwidth(hn)*1.3,.02), ho=smoothstep(${f(0.72 - H.amt * 0.44)}-ha,${f(0.72 - H.amt * 0.44)}+ha,hn), he=smoothstep(${f(0.655 - H.amt * 0.44)},${f(0.72 - H.amt * 0.44)},hn); diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.62,he),${v3(H.color)}*mix(.5,1.,vColor.g)*(.6+.9*vn(hp*3.)),ho); hgt-=ho*.7; rgh+=ho*.22;` : ''}
gHgt=hgt*far; diffuseColor.rgb*=mix(1.,tone,.35+.65*far); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.88,1.),uFrost*.75*smoothstep(.2,.7,fbm(vBind*9.)+.25)); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+rgh+(1.-vColor.r)*.25,.06,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.kind === 'glow' ? '' : `normal=bumped(normal,gHgt,${f((o.bump ?? 1) * 0.0022)});`}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${o.pulse ? `totalEmissiveRadiance*=1.+${f(o.pulse)}*sin(uTime*3.+vBind.y*9.);` : ''}${o.kind === 'glow' ? 'totalEmissiveRadiance*=uHeat;' : ''}
${C ? `{ float fl=.55+.65*vn(vBind*7.-vec3(0.,uTime*.9,0.)); totalEmissiveRadiance+=${v3(C.color)}*gVein*${f(C.glow)}*fl*uHeat; }` : 'totalEmissiveRadiance+=uRim*gVein*2.;'}
${o.kind === 'void' ? `{ vec3 g=vBind*52.,c=floor(g); vec3 r=hh3(c); float d=length(fract(g)-.2-.6*r); float st=step(.86,hh(c+9.))*smoothstep(.2,.0,d); vec3 vd=normalize(vViewPosition); float neb=fbm(vBind*5.+vd*.6+vec3(0.,uTime*.06,0.)); totalEmissiveRadiance+=st*vec3(.75,1.,.98)*(1.2+sin(uTime*2.+r.x*40.))*1.1+vec3(.02,.3,.3)*pow(neb,3.)*.16; }` : ''}
{ float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.2); totalEmissiveRadiance+=uRim*fr*uRimK+vec3(1.,.95,.86)*uFlash*(.25+fr); }`);
  };
  m.customProgramCacheKey = () => JSON.stringify([o.kind, o.freq, o.bump, C, o.pulse, H]);
  return m;
}
