/**
 * 영웅 재질. 무늬를 그림이 아니라 '처음 자세의 자리'에서 셈하므로 가까이 봐도 뭉개지지 않고, 움직여도 몸에 붙어 있다.
 *  steel 긁힌 쇠 · cloth 짠 천 · hide 가죽 · stone 돌 · scale 껍질 · void 별하늘 · sky 별빛이 흐르는 천(성운과 별, 위에서 아래로 흐르는 가는 번개)
 *  crack 갈라진 틈(안에서 빛이 흐른다), rim 편 색 테두리, flash 맞은 번쩍임, melt 흩어져 사라짐
 */
import * as THREE from 'three';
import { inkOf } from './shade';

export type Kind = 'steel' | 'cloth' | 'hide' | 'stone' | 'scale' | 'void' | 'sky' | 'glow';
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
  /** 별빛이 흐르는 천(sky)의 별 · 성운 · 번개의 세기 */
  /** 넷째는 가장자리에 도는 빛의 세기 (안 적으면 1) */
  sky?: [number, number, number, number?];
  /** 유약 광택 (0~1) */
  coat?: number; two?: boolean; opacity?: number;
  /** 팔을 들면 크게 일그러지는 천: 뼈를 따라 옮긴 결이 실제 면과 어긋난 데서는 면의 방향을 쓴다. 안 그러면 테두리 빛이 천을 가득 덮는다. 거친 모직이라 번들거림도 거의 없앤다 */
  bent?: boolean;
}
/** 한 영웅의 모든 재질이 나눠 쓰는 값 */
export interface Live { uTime: { value: number }; uFlash: { value: number }; uRim: { value: THREE.Color }; uRimK: { value: number }; uMelt: { value: number }; uHeat: { value: number }; uFrost: { value: number }; /** 그림자 지도를 그린 뒤로 몸이 옮겨 간 만큼 (전체 좌표) */ uLag: { value: THREE.Vector3 } }
export const newLive = (): Live => ({ uTime: { value: 0 }, uFlash: { value: 0 }, uRim: { value: new THREE.Color(0x58b7ff) }, uRimK: { value: 0.16 }, uMelt: { value: 0 }, uHeat: { value: 1 }, uFrost: { value: 0 }, uLag: { value: new THREE.Vector3() } });

export const NOISE = /* glsl */`
float hh(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 hh3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
/* 여덟 귀퉁이를 네 칸 묶음 둘로 셈한다. 값은 hh 를 여덟 번 부른 것과 같고, 셰이더 글이 훨씬 짧아 만드는 시간이 준다 */
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 vec4 x=fract(vec2(i.x,i.x+1.)*.1031).xyxy,y=fract(vec2(i.y,i.y+1.)*.1030).xxyy,q=x*(y+33.33)+y*(x+33.33); vec2 z=fract(vec2(i.z,i.z+1.)*.0973);
 vec4 d=q+z.x*(z.x+33.33),e=q+z.y*(z.y+33.33),a=fract((x+d+(y+d))*(z.x+d)),b=fract((x+e+(y+e))*(z.y+e)),m=mix(vec4(a.xz,b.xz),vec4(a.yw,b.yw),f.x); vec2 n=mix(m.xz,m.yw,f.y); return mix(n.x,n.y,f.z); }
/* 배율, 밀기, 세기. 되풀이로 적어 vn 이 한 번만 박히게 한다 */
const vec3 OCT[4]=vec3[4](vec3(1.,0.,.5),vec3(2.03,7.1,.27),vec3(4.1,3.3,.15),vec3(8.3,0.,.08));
float fbm(vec3 p){ float s=0.; for(int k=0;k<4;k++) s+=vn(p*OCT[k].x+OCT[k].y)*OCT[k].z; return s; }
/* 멀어지면 잔무늬부터 지우는 fbm. w: 화소 하나가 덮는 넓이(p 단위). 화소보다 잔 무늬는 얼룩(모아레)이 되므로 그리지 않는다 (더 잔 것은 모두 지워지므로 거기서 멈춘다) */
float fbf(vec3 p,float w){ float s=.5; for(int k=0;k<4;k++){ float a=smoothstep(.7,.25,w*OCT[k].x); if(a<=0.) break; s+=(vn(p*OCT[k].x+OCT[k].y)-.5)*OCT[k].z*a; } return s; }
/* 틈: 이웃한 두 덩이까지의 거리 차 */
float veins(vec3 p){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z),r=g+hh3(i+g)-f; float d=dot(r,r); if(d<a){b=a;a=d;}else if(d<b)b=d; } return sqrt(b)-sqrt(a); }`;

/**
 * 요철(높이)과 빛깔. 쇠·천·돌·가죽·껍질은 셰이더 하나로 그린다: 어느 무늬를 쓸지(knd), 틈과 벗겨진 칠이 있는지를 숫자로 고른다.
 * 숫자는 lean.ts 의 share 가 값으로 빼므로 재질마다 셰이더를 따로 만들지 않는다 (전투를 여는 시간의 많은 몫이 셰이더 만들기다). 고르는 값은 한 재질 안에서 늘 같다
 */
const SOLID: Kind[] = ['steel', 'cloth', 'stone', 'hide', 'scale'];
/** 큰 얼룩 d 와 잔무늬 e 의 크기와 화소 넓이 배율, 비늘·주름 v 가 지워지는 때와 크기 (SOLID 차례) */
const GRAIN = [[0.16, 0.26, 1, 2], [0.12, 0.2, 0.4, 0.8], [0.14, 0.22, 0.45, 0.9], [0.1, 0.16, 1, 2, 0.55, 0.55, 0.55], [0.12, 0.2, 2, 4, 0.6, 0.6, 0.42]];
const relief = (kind: number): string => { const g = [...GRAIN[kind], 0.5, 0.5, 0.5].map((x) => x.toFixed(4)); return `float knd=${kind.toFixed(4)},d=fbf(q*${g[0]},fw*${g[1]}),e=fbf(q*${g[2]},fw*${g[3]}),v=1.,vf=0.; if(knd>2.5){ vf=smoothstep(${g[4]},.2,fw); if(vf>0.) v=veins(q*vec3(${g[5]},${g[6]},${g[5]})); }
if(knd<.5){ float sc=.5+(vn(vec3(q.x*9.,q.y*.35,q.z*9.))-.5)*smoothstep(.07,.025,fw); hgt=(e-.5)*.6+(d-.5)*.8; tone=mix(.8,1.12,d)*mix(.93,1.05,sc); rgh+=(sc-.5)*.16+(d-.5)*.34; }
else if(knd<1.5){ float w=sin(q.x*3.1+q.z*2.)*sin(q.y*3.1)*smoothstep(.34,.12,fw),tw=sin(q.x*.8+q.y*.8+q.z*.5)*smoothstep(1.7,.6,fw); hgt=w*.5+tw*.07+(e-.5); tone=mix(.7,1.12,d)*(.94+w*.06); }
else if(knd<2.5){ float s=fbf(q*1.3,fw*2.4); hgt=(e-.5)*1.7+(s-.5)*.9; tone=mix(.66,1.14,d)*mix(.8,1.1,s); rgh+=(s-.5)*.2; }
else if(knd<3.5){ hgt=smoothstep(0.,.28,v)*.8*smoothstep(.32,.1,fw)+(e-.5)*.5; tone=mix(.62,1.12,d)*mix(1.,mix(.72,1.,smoothstep(0.,.2,v)),vf); rgh+=(d-.5)*.3; }
else { hgt=smoothstep(0.,.5,v)*1.6*smoothstep(.5,.16,fw)+(e-.5)*.25; tone=mix(.55,1.2,d)*mix(1.,mix(.45,1.05,smoothstep(0.,.22,v)),vf); rgh+=(.5-smoothstep(0.,.4,v))*.25*vf; }`; };
const VOID = 'float d=fbm(q*.1+uTime*.05); hgt=(fbf(q*.3,fw*.6)-.5)*1.2; tone=mix(.5,1.2,d);';
/** 별빛이 흐르는 천: 번개는 세로로 길게 늘인 무늬의 등고선이라 갈라진 돌이 아니라 물줄기처럼 보인다. 옷마다 다른 숫자는 셋(별·성운·번개의 세기) */
const SKY = (o: Look): string => { const k = o.sky ?? [1, 1, 1]; return `{ vec3 b=vBind; float nb=fbm(b*3.4+vec3(1.7,uTime*.05,0.)),band=smoothstep(.48,.78,nb); float st=0.;
 for(int i=0;i<2;i++){ float s=i==0?20.:47.; vec3 g=b*s+vec3(0.,uTime*(i==0?.10:.16),0.),c=floor(g),r=hh3(c+float(i)*17.); float d=length(g-c-.22-.56*r),w=max(length(fwidth(g))*.55,i==0?.075:.12); st+=step(i==0?.80:.70,hh(c+9.))*smoothstep(w,w*.25,d)*min(1.,(i==0?.13:.2)/w)*(.65+.35*sin(uTime*2.2+r.x*40.))*(.35+1.1*band)*(i==0?1.5:.8); }
 vec3 sky=st*vec3(.72,1.,.96)*${(1.5 * k[0]).toFixed(4)}+mix(vec3(.004,.05,.058),vec3(.05,.27,.25),band)*band*band*${(0.55 * k[1]).toFixed(4)};
 float bolt=${k[2].toFixed(4)}; if(bolt>0.){ vec3 p=vec3(b.x*4.6,b.y*.8+uTime*.03,b.z*4.6)+(vn(b*vec3(13.,8.,13.))-.5)*.34+(vn(b*vec3(41.,27.,41.))-.5)*.09; float ln=vn(p)*.66+vn(p*2.1+4.)*.34-.5,lw=max(fwidth(ln)*.8,.0035),on=smoothstep(.5,.62,vn(b*vec3(2.6,.8,2.6)+3.3)); sky+=vec3(.20,.95,.86)*bolt*uHeat*on*(smoothstep(lw*1.8,lw*.4,abs(ln))*min(1.,.010/lw)*(.5+1.3*smoothstep(.3,1.,sin(b.y*5.+uTime*2.4+b.x*7.)))+exp(-abs(ln)*42.)*.10); }
 float ed=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6); totalEmissiveRadiance+=sky+mix(vec3(.05,.30,.30),uRim*.42,.6)*ed${k[3] === undefined ? '' : `*${k[3].toFixed(4)}`}; }`; };
const NO_CRACK: NonNullable<Look['crack']> = { freq: 1, w: 1, color: 0, glow: 0 }, NO_CHIP: NonNullable<Look['chip']> = { color: 0, amt: 0, freq: 1 };

/** 그림자 지도는 두 장면에 한 번만 그린다. 그사이 걸어간 몸은 지도를 그린 때의 제 자리에서 그늘을 읽어야, 망토의 그늘이 장면마다 밀렸다 돌아오며 깜빡이지 않는다.
 *  몸통만 되돌려서는 휘두르는 팔다리와 펄럭이는 천이 남는다. 그래서 뼈로 움직이는 몸은 그때의 뼈(uBoneWas)로, 따로 흔들리는 물건은 그때의 자리(uBack)로, 옷감은 점마다 적어 둔 그때의 자리(aInk, cloth.ts)로 되돌린다.
 *  무엇으로 되돌릴지는 uInk 가 고른다 (shade.ts 의 BACK). 0 이면 그런 기록이 없는 것이라 몸이 옮겨 간 만큼(uLag)만 되돌린다.
 *  얇은 천은 안팎이 한 장이라, 해를 등진 쪽으로 적힌 면 방향은 해 쪽으로 돌려 놓고 읽는다 (제 그늘에 얼룩지지 않게) */
const SHADE_AT = `#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
{ vec3 toSun=-vec3(directionalShadowMatrix[0][0][2],directionalShadowMatrix[0][1][2],directionalShadowMatrix[0][2][2]); if(dot(transformNormalByInverseViewMatrix(transformedNormal,viewMatrix),toSun)<0.) transformedNormal=-transformedNormal; }
{ vec3 nowAt=worldPosition.xyz; worldPosition.xyz-=uLag;
#ifdef USE_SKINNING
if(uInk>2.5){ vec4 bp=bindMatrix*vec4(position,1.); worldPosition.xyz=((boneWas(skinIndex.x)*skinWeight.x+boneWas(skinIndex.y)*skinWeight.y+boneWas(skinIndex.z)*skinWeight.z+boneWas(skinIndex.w)*skinWeight.w)*bp).xyz; }
#else
if(uInk>1.5) worldPosition.xyz=(uBack*vec4(nowAt,1.)).xyz; else if(uInk>.5) worldPosition.xyz=aInk;
#endif
#include <shadowmap_vertex>
worldPosition.xyz=nowAt; }
#else
#include <shadowmap_vertex>
#endif`;

const BONE_WAS = `#ifdef USE_SKINNING
uniform highp sampler2D uBoneWas; mat4 boneWas(float i){ int w=textureSize(uBoneWas,0).x,j=int(i)*4; ivec2 p=ivec2(j%w,j/w); return mat4(texelFetch(uBoneWas,p,0),texelFetch(uBoneWas,p+ivec2(1,0),0),texelFetch(uBoneWas,p+ivec2(2,0),0),texelFetch(uBoneWas,p+ivec2(3,0),0)); }
#endif`;

export function paint(o: Look, live: Live): THREE.MeshStandardMaterial {
  const col = new THREE.Color(o.color), glow = o.glow ?? 0, solid = SOLID.includes(o.kind), C = o.crack ?? (solid ? NO_CRACK : undefined), H = o.chip ?? (solid ? NO_CHIP : undefined), on = (b: unknown) => (b ? '1.0000' : '0.0000');
  const m = o.coat ? new THREE.MeshPhysicalMaterial({ clearcoat: o.coat, clearcoatRoughness: 0.25 }) : new THREE.MeshStandardMaterial();
  m.color.copy(o.kind === 'glow' ? new THREE.Color(0) : col); m.roughness = o.rough ?? 0.5; m.metalness = o.metal ?? 0; m.vertexColors = true; m.side = o.two === false ? THREE.FrontSide : THREE.DoubleSide;
  if (o.kind === 'glow') { m.emissive.copy(col); m.emissiveIntensity = glow || 2.4; } if (o.opacity !== undefined) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; }
  const f = (x: number) => x.toFixed(4), v3 = (c: number) => { const k = new THREE.Color(c); return `vec3(${f(k.r)},${f(k.g)},${f(k.b)})`; };
  const ink = inkOf(m); // 갓 지은 재질도 알아보게 미리 만들어 둔다 (shade.ts)
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, live); s.uniforms.uInk = ink.how; s.uniforms.uBoneWas = ink.bones; s.uniforms.uBack = ink.back;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 bindPos; varying vec3 vBind; uniform vec3 uLag; attribute vec3 aInk; uniform float uInk; uniform mat4 uBack;\n' + BONE_WAS).replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind=bindPos;').replace('#include <shadowmap_vertex>', SHADE_AT);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vBind; uniform float uTime,uFlash,uRimK,uMelt,uHeat,uFrost; uniform vec3 uRim; float gHgt=0.,gVein=0.; ${NOISE}
vec3 bumped(vec3 n,float h,float k){ vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); vec3 r1=cross(dy,n),r2=cross(n,dx); float d=dot(dx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-k*g); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ if(uMelt>0.){ float q=fbm(vBind*14.); if(q<uMelt*1.05-.1) discard; gVein+=smoothstep(uMelt+.06,uMelt-.02,q)*step(.01,uMelt)*1.5; } }
float rgh=0.; { vec3 q=vBind*${f(o.freq ?? 60)}; float fw=length(fwidth(q)); float far=smoothstep(1.5,.45,fw); float hgt=0.,tone=1.; ${solid ? `{ ${relief(SOLID.indexOf(o.kind))} }` : o.kind === 'void' || o.kind === 'sky' ? VOID : ''}
${C ? `float vv=0.; if(${on(o.crack)}>.5){ float cw=${f(C.w)}*(.35+1.3*fbm(vBind*${f(C.freq * 0.35)}+5.)); float cv=veins(vBind*${f(C.freq)}+(fbm(vBind*${f(C.freq * 1.7)})-.5)*.55); float on=smoothstep(${f(1 - (C.spread ?? 1))},${f(1.18 - (C.spread ?? 1))},fbm(vBind*${f(C.freq * 0.22)}+2.7)+.12); float ca=min(fwidth(cv)*.7,cw*2.); vv=(1.-smoothstep(cw*.35-ca,cw+ca,cv))*on; hgt-=smoothstep(cw*2.6,0.,cv)*on*2.2; tone*=mix(1.,${f(C.dark ?? 0.25)},smoothstep(cw*2.2,cw*.4,cv)*on); gVein+=vv; }` : ''}
${H ? `if(${on(o.chip)}>.5){ vec3 hp=vBind*${f(H.freq)}; float hn=fbm(hp)*.72+vn(hp*vec3(5.,1.4,5.))*.28, ha=max(fwidth(hn)*1.3,.02), ho=smoothstep(${f(0.72 - H.amt * 0.44)}-ha,${f(0.72 - H.amt * 0.44)}+ha,hn), he=smoothstep(${f(0.655 - H.amt * 0.44)},${f(0.72 - H.amt * 0.44)},hn); diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.62,he),${v3(H.color)}*mix(.5,1.,vColor.g)*(.6+.9*vn(hp*3.)),ho); hgt-=ho*.7; rgh+=ho*.22; }` : ''}
gHgt=hgt*far; diffuseColor.rgb*=mix(1.,tone,.35+.65*far); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.88,1.),uFrost*.75*smoothstep(.2,.7,fbm(vBind*9.)+.25)); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+rgh+(1.-vColor.r)*.25,.06,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.bent ? '{ vec3 fc=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))); normal=normalize(mix(fc,normal,smoothstep(.55,.9,dot(fc,normal)))); }\n' : ''}${o.kind === 'glow' ? '' : `normal=bumped(normal,gHgt,${f((o.bump ?? 1) * 0.0022)});`}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${o.bent ? 'reflectedLight.directSpecular*=.12; reflectedLight.indirectSpecular*=.12;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${o.pulse || o.kind === 'glow' ? `totalEmissiveRadiance*=1.+${f(o.pulse ?? 0)}*sin(uTime*3.+vBind.y*9.);` : ''}${o.kind === 'glow' ? 'totalEmissiveRadiance*=uHeat;' : ''}
${C ? `if(${on(o.crack)}>.5){ float fl=.55+.65*vn(vBind*7.-vec3(0.,uTime*.9,0.)); totalEmissiveRadiance+=${v3(C.color)}*gVein*${f(C.glow)}*fl*uHeat; } else ` : ''}totalEmissiveRadiance+=uRim*gVein*2.;
${o.kind === 'void' ? `{ vec3 g=vBind*52.,c=floor(g); vec3 r=hh3(c); float d=length(fract(g)-.2-.6*r); float st=step(.86,hh(c+9.))*smoothstep(.2,.0,d); vec3 vd=normalize(vViewPosition); float neb=fbm(vBind*5.+vd*.6+vec3(0.,uTime*.06,0.)); totalEmissiveRadiance+=st*vec3(.75,1.,.98)*(1.2+sin(uTime*2.+r.x*40.))*1.1+vec3(.02,.3,.3)*pow(neb,3.)*.16; }` : ''}
${o.kind === 'sky' ? SKY(o) : ''}
{ float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.2); ${o.bent ? 'fr*=.3; totalEmissiveRadiance+=diffuseColor.rgb*vec3(.12,.1,.05);' : ''} totalEmissiveRadiance+=uRim*fr*uRimK+vec3(1.,.95,.86)*uFlash*(.25+fr); }`);
  };
  m.customProgramCacheKey = () => JSON.stringify([o.kind, o.freq, o.bump, C, o.pulse, H, o.sky, o.bent]);
  return m;
}
