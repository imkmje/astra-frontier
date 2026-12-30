/**
 * 평타 그림의 모양과 재질 (그리는 곳은 basicfx.ts).
 *  · 날아가는 것(뼈 작살, 석궁살, 깃펜, 시곗바늘 …)은 한 덩이로 합쳐 두고, 조각마다 적힌 번호가 다른 세모는 접어 버린다. 영웅이 몇이 섞여도 그리기 명령은 하나다
 *  · 꼬리와 닿는 순간의 무늬(베인 자국, 불티, 얼음 부스러기, 물방울 …)는 네모 한 장에 셰이더로 그린다. 이것도 명령 하나다
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, blade, chunk, ring, spike, sweep, turn } from './hero/bits';
import { dye } from './hero/props';
import { NOISE } from './tidefx';

const PI = Math.PI;
type Part = [number, THREE.BufferGeometry];
const seg = (z0: number, z1: number, r: number, r1 = r, n = 7) => new THREE.CylinderGeometry(r1, r, z1 - z0, n).rotateX(PI / 2).translate(0, 0, (z0 + z1) / 2);
const plate = (w: number, l: number, h: number) => new THREE.BoxGeometry(w, h, l);
/** 네 갈래 별 (납작하게 z=0 판 위) */
const star4 = (R: number, r: number, h: number) => { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, q = i % 2 ? r : R; if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(q, 0); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 1 }).translate(0, 0, -h / 2).rotateX(PI / 2); };

/** 날아가는 것. +z 가 앞이고 길이는 장면의 자(m) 그대로다. 첫 묶음은 제 빛깔로 물든 물건, 둘째 묶음은 스스로 빛나는 곳 */
const FORMS = {
  /** 테레스의 뼈 작살 */ pike: () => [[[0xf0e6cc, blade([[0.6, 0.3, 0.16], [1.4, 0.34, 0.16], [2.9, 0.03, 0.03]])], [0xe4d8b8, spike([[0.18, 0, 1.3], [0.55, 0, 0.7], [0.62, 0, 0.1]], 0.13, 0.7, 4)], [0xe4d8b8, spike([[-0.18, 0, 1.3], [-0.55, 0, 0.7], [-0.62, 0, 0.1]], 0.13, 0.7, 4)], [0x8a7350, seg(-3, 0.7, 0.13)], [0x5a4630, seg(0.2, 0.7, 0.2)]], []],
  /** 스카디의 석궁살 */ dart: () => [[[0x5b6a78, seg(-1.9, 0.7, 0.1)], [0xdfeaf2, plate(0.7, 0.8, 0.05).translate(0, 0, -1.6)], [0xdfeaf2, plate(0.05, 0.8, 0.7).translate(0, 0, -1.6)]], [[0xbfeaff, blade([[0.5, 0.3, 0.2], [1, 0.34, 0.2], [2.1, 0.02, 0.02]])]]],
  /** 카논의 깃펜 */ quill: () => [[[0xfff2cc, sweep([[0, 0, 0.4], [0.05, 0.1, -0.8], [0.3, 0.25, -2.3]], [[0.08, 0.03], [0.5, 0.05], [0.42, 0.05], [0.04, 0.03]], { seg: 6, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] })], [0x7a5a2a, seg(0.2, 1, 0.09, 0.06)]], [[0xffd76a, new THREE.ConeGeometry(0.16, 0.9, 5).rotateX(PI / 2).translate(0, 0, 1.4)]]],
  /** 오르와 메리디아의 시곗바늘 */ hand: () => [[[0xc49a4a, plate(0.2, 2.6, 0.12).translate(0, 0, -0.4)], [0xe2bd6a, ring(0.42, 0.1, 12, PI * 2, 5).rotateX(PI / 2).translate(0, 0, -1.3)], [0xe2bd6a, blade([[0.7, 0.12, 0.08], [1.1, 0.42, 0.1], [2.3, 0.02, 0.02]])]], [[0xffffff, plate(0.08, 2.2, 0.16).translate(0, 0, -0.2)]]],
  /** 녹스의 검은 해 */ sun: () => [[[0x07050c, ball(0.82, 0.82, 0.82, 8)]], [[0xffa02c, ring(0.98, 0.09, 16, PI * 2, 4)], ...[0, 1, 2, 3, 4, 5].map((i): Part => [0xff7a1c, new THREE.ConeGeometry(0.14, 0.6, 4).translate(0, 1.25, 0).rotateZ(i / 6 * PI * 2 + 0.2)])]],
  /** 루엔의 가시 씨앗 */ thorn: () => [[[0x4c3a22, spike([[0, 0, -0.9], [0.06, 0.05, 0.4], [0, 0, 2]], 0.34, 0.9, 6)], [0x6f9a38, plate(0.62, 1.1, 0.06).rotateY(0.6).translate(0.34, 0, -0.9)], [0x86b040, plate(0.62, 1.1, 0.06).rotateY(-0.6).translate(-0.34, 0, -0.9)]], [[0xc8f070, ball(0.2, 0.2, 0.3, 6).translate(0, 0.2, -0.2)]]],
  /** 베스파의 독침 */ sting: () => [[[0x2a1826, chunk(0.5, 3).translate(0, 0, -0.5)], [0x571f3d, spike([[0, 0, -0.5], [0, 0.16, 0.5], [0, -0.05, 1.9]], 0.3, 0.9, 6)]], [[0xff6fb5, ball(0.24, 0.24, 0.4, 6).translate(0, 0.22, -0.2)]]],
  /** 유리와 결정 조각: 미로, 야누의 그늘, 에반 */ shard: () => [[], [[0xffffff, new THREE.OctahedronGeometry(1, 0).scale(0.42, 0.24, 1.7)], [0x9aa4b8, new THREE.OctahedronGeometry(1, 0).scale(0.2, 0.2, 0.8).translate(0.5, 0.1, -0.8)]]],
  /** 보레아와 린네아의 얼음 */ ice: () => [[[0x7fb4d8, new THREE.CylinderGeometry(0.36, 0.2, 1.5, 5).rotateX(PI / 2).translate(0, 0, -0.5)], [0xe4f5ff, new THREE.ConeGeometry(0.36, 1.7, 5).rotateX(PI / 2).translate(0, 0, 1.1)]], [[0xbfe8ff, new THREE.ConeGeometry(0.2, 1.1, 4).rotateX(PI / 2).translate(0.34, 0.16, -0.1)]]],
  /** 아우레아의 저울추 */ coin: () => [[[0xf2ead8, turn([[0, 0.2], [0.72, 0.2], [0.9, 0.1], [0.9, -0.1], [0.72, -0.2], [0, -0.2]], 10)]], [[0xffd87a, ring(0.62, 0.09, 14, PI * 2, 4).rotateX(PI / 2).translate(0, 0.19, 0)]]],
  /** 모르간의 대갈못 */ rivet: () => [[[0xa8adb0, seg(-1, 0.9, 0.17)], [0xc7a35a, seg(-1.3, -0.95, 0.42, 0.3)]], [[0xff9a3c, new THREE.ConeGeometry(0.19, 0.8, 6).rotateX(PI / 2).translate(0, 0, 1.2)]]],
  /** 총알: 세라프, 카야 */ round: () => [[[0xb8863a, seg(-0.9, 0.5, 0.2)], [0x8f6a30, seg(-1, -0.85, 0.25)]], [[0xffe6a8, new THREE.ConeGeometry(0.2, 1, 7).rotateX(PI / 2).translate(0, 0, 1)]]],
  /** 포탄: 브란, 아이언클레드 */ shell: () => [[[0x4a4238, turn([[0, -1.2], [0.5, -1.2], [0.56, -0.6], [0.56, 0.4], [0.36, 1], [0, 1.5]], 10).rotateX(PI / 2)], [0xc58a3a, seg(-0.4, -0.1, 0.6)]], [[0xff8a2c, seg(-1.45, -1.2, 0.3, 0.4)]]],
  /** 벨켄의 불붙은 돌 */ rock: () => [[[0x2c2320, chunk(1.05, 5)]], [[0xff7a24, chunk(0.72, 2).translate(0.2, 0.28, 0.3)]]],
  /** 누비의 편지 */ letter: () => [[[0xf4e6c8, plate(1.7, 1.15, 0.07)], [0xd8c298, plate(1.15, 0.06, 0.1).rotateY(0.6).translate(-0.4, 0.02, 0.12)], [0xd8c298, plate(1.15, 0.06, 0.1).rotateY(-0.6).translate(0.4, 0.02, 0.12)]], [[0x9adf5a, turn([[0, 0.09], [0.2, 0.09], [0.22, 0]], 8)]]],
  /** 라엘의 별 */ star: () => [[], [[0xf2f6ff, star4(1.35, 0.36, 0.1)], [0x9ab4ff, star4(0.8, 0.24, 0.16).rotateY(PI / 4)]]],
  /** 리코의 쇠 패 */ card: () => [[[0xe9e2d2, plate(1.15, 1.7, 0.07)], [0xb02a2a, plate(0.42, 0.42, 0.11).rotateY(PI / 4)]], [[0xffcf5a, plate(1.3, 0.08, 0.09).translate(0, 0, 0.86)], [0xffcf5a, plate(1.3, 0.08, 0.09).translate(0, 0, -0.86)]]],
  /** 아레의 점판암 날 */ slate: () => [[[0x3a4450, blade([[-1.6, 0.14, 0.07], [-0.4, 0.5, 0.09], [0.8, 0.42, 0.08], [2, 0.02, 0.02]])]], [[0x8fe6ff, plate(0.06, 3.2, 0.2).translate(0, 0, 0.1)]]],
  /** 나디르의 추 */ plumb: () => [[[0x171a2e, new THREE.OctahedronGeometry(1, 0).scale(0.5, 0.5, 1.15).translate(0, 0, 0.3)], [0xb08a48, seg(-1.1, -0.6, 0.18, 0.34)]], [[0x8fb4ff, ring(0.62, 0.05, 16, PI * 2, 4).translate(0, 0, 0.1)]]],
  /** 타마르의 구리 작살 */ bolt: () => [[[0xb8703a, seg(-1.7, 0.6, 0.12)], [0xd8935a, blade([[0.4, 0.42, 0.1], [0.8, 0.3, 0.12], [2, 0.02, 0.02]])], [0x6e4a30, seg(-1.9, -1.5, 0.24, 0.16)]], [[0x8fdcff, ring(0.26, 0.06, 10, PI * 2, 4).translate(0, 0, 0.2)]]],
  /** 헬리아의 볕살 */ beam: () => [[], [[0xfff2c0, new THREE.OctahedronGeometry(1, 0).scale(0.24, 0.24, 2.2)], [0xffc83c, new THREE.OctahedronGeometry(1, 0).scale(0.75, 0.12, 0.5).translate(0, 0, 0.7)], [0xffc83c, new THREE.OctahedronGeometry(1, 0).scale(0.12, 0.75, 0.5).translate(0, 0, 0.7)]]],
} satisfies Record<string, () => [Part[], Part[]]>;
export type Form = keyof typeof FORMS;
export const FORM_LIST = Object.keys(FORMS) as Form[];

/** 모든 모양을 한 덩이로. aForm = [모양의 번호, 스스로 빛나는 정도] */
export function formsGeometry(): THREE.BufferGeometry {
  const all: THREE.BufferGeometry[] = [];
  FORM_LIST.forEach((f, n) => FORMS[f]().forEach((l, lit) => { if (!l.length) return; const g = dye(l as Part[]); g.deleteAttribute('bindPos'); const c = g.attributes.position.count, q = new Float32Array(c * 2); for (let i = 0; i < c; i++) { q[i * 2] = n; q[i * 2 + 1] = lit; } g.setAttribute('aForm', new THREE.BufferAttribute(q, 2)); all.push(g); }));
  const out = mergeGeometries(all)!; for (const g of all) g.dispose(); return out;
}
/** 등을 읽지 않고 제자리에서 음영을 셈한다 (등의 수가 바뀌어도 셰이더가 그대로다) */
export function formsMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: `attribute vec2 aForm; attribute float aPick; varying vec3 vC,vN; varying float vL; void main(){ vC=color*(aForm.y>.5?instanceColor:vec3(1.)); vL=aForm.y; vN=normalize(mat3(instanceMatrix)*normal);
      gl_Position=abs(aForm.x-aPick)<.5?projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.):vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec3 vC,vN; varying float vL; void main(){ vec3 n=normalize(vN); float d=max(0.,dot(n,vec3(.32,.82,.47))),s=pow(max(0.,dot(n,vec3(.2,.86,.47))),14.); gl_FragColor=vec4(vL>.5?vC*(1.1+.7*d):vC*(.42+.95*d)+s*.3,1.); }',
    vertexColors: true,
  });
}

/** 무늬의 번호. 앞의 셋은 두 점을 잇는 띠, 나머지는 화면을 보는 네모 */
export const KIND = { comet: 0, lash: 1, volt: 2, burst: 3, cut: 4, claw: 5, shock: 6, puff: 7, drops: 8, chips: 9, arcs: 10, glow: 11 } as const;
export type Kind = keyof typeof KIND;
/** 네모를 카메라 쪽으로 당기는 거리(m): 맞은 몸속에 묻히지 않게 */
const PULL = 4;

export function marksMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    // iA 머리(폭) · iB 꼬리나 향한 곳(짙기) · iC 빛깔 · iD 무늬, 흐른 몫 0~1, 씨앗, 돌린 각
    vertexShader: `attribute vec4 iA,iB,iD; attribute vec3 iC; varying vec2 vQ; varying vec4 vD; varying vec3 vC; varying float vA,vR;
void main(){ vD=iD; vC=iC; vA=iB.w; vR=1.; vec4 a=viewMatrix*vec4(iA.xyz,1.),b=viewMatrix*vec4(iB.xyz,1.); vec3 p; vQ=position.xy*2.;
 if(iD.x<2.5){ vec3 d=normalize(a.xyz-b.xyz+vec3(1e-4)),s=normalize(cross(d,-a.xyz)); vR=distance(a.xyz,b.xyz)/iA.w; p=mix(b.xyz,a.xyz,position.x+.5)+s*vQ.y*iA.w; p*=1.-1./length(p); }
 else { vec2 d=b.xy-a.xy; float w=(length(d)>1e-3?atan(d.y,d.x):0.)+iD.w,c=cos(w),s=sin(w); p=a.xyz; p.xy+=vec2(vQ.x*c-vQ.y*s,vQ.x*s+vQ.y*c)*iA.w; p*=1.-${PULL.toFixed(1)}/length(p); }
 gl_Position=projectionMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vD; varying vec3 vC; varying float vA,vR;
${NOISE}
float r1(float n){ return fract(sin(n*127.1+vD.z*3.7)*43758.5453); }
float lens(vec2 q,float g){ float head=-1.+2.*min(1.,g*4.5),tail=-1.+2.*max(0.,g*1.7-.7),w=(1.-q.x*q.x)*.085*(1.1-g*.7),d=abs(q.y-.2*(1.-q.x*q.x)+.1); return (1.-smoothstep(w*.35,w+.012,d))*smoothstep(tail-.05,tail+.45,q.x)*(1.-smoothstep(head-.05,head,q.x)); }
void main(){ vec2 q=vQ; float k=vD.x,g=vD.y,sd=vD.z,r=length(q),e=1.-pow(1.-g,3.),I=0.,hot=0.,cov=.5; vec3 c=vC;
 if(k<.5){ float u=q.x*.5+.5,v=abs(q.y),n=tb(vec2(u*vR*.42-g*7.+sd,q.y*1.4+sd)),w=pow(u,.8)*sqrt(max(0.,1.-smoothstep(.9,1.,u)))*.8; float b=1.-smoothstep(w*.35,w+.04,v+(n-.45)*.9*(1.-u)); hot=(1.-smoothstep(0.,w*.42+.01,v))*smoothstep(.45,.95,u); I=b*(.12+.88*u*u); cov=.72; }
 else if(k<1.5){ float u=q.x*.5+.5,o=(sin(u*8.+sd)*.6+sin(u*15.+sd*2.)*.25)*sin(u*3.14159)*vD.w*(1.+g),d=abs(q.y-o),w=mix(.13,.24,u); I=(1.-smoothstep(w*.5,w,d))*(1.-g); hot=(1.-smoothstep(0.,w*.5,d))*.55; I+=.22*(1.-smoothstep(0.,.6,d))*(1.-g); cov=.85; }
 else if(k<2.5){ float u=q.x*.5+.5,x=u*max(4.,vR*.8),i=floor(x),t=floor(g*6.)*17.,o=mix(r1(i+t),r1(i+1.+t),fract(x))*1.5-.75; o*=sin(u*3.14159)*.9+.1; float d=abs(q.y-o); hot=1.-smoothstep(.02,.13,d); I=(hot+.35*(1.-smoothstep(0.,.55,d)))*(1.-g); cov=.3; }
 else if(k<3.5){ float a=atan(q.y,q.x),N=13.,x=(a/6.28318+.5)*N,i=floor(x),R=r1(i),far=mix(.42,1.,R)*mix(.5,1.,.5+.5*cos(a)),H=far*e,T=far*max(0.,e*1.5-.62),d=abs(fract(x)-.5-(R-.5)*.4)*6.28318/N*r,w=.05*(1.-g)+.014; float s=(1.-smoothstep(w*.4,w,d))*smoothstep(T-.02,T+.1,r)*(1.-smoothstep(H-.06,H,r)); float m=(1.-smoothstep(0.,.36,r))*pow(1.-g,3.); hot=max(s*.7*(1.-g),m); I=s*(1.1-g*.6)+m; cov=.35; }
 else if(k<4.5){ float s=lens(q,g); hot=s*(1.-g*.8); float h=1.-smoothstep(0.,.3*(1.-q.x*q.x)+.01,abs(q.y-.12*(1.-q.x*q.x))); I=s*(1.2-g*.6)+h*.3*(1.-g); cov=.45; }
 else if(k<5.5){ for(int j=-1;j<2;j++){ float o=float(j),s=lens((q-vec2(-.08*abs(o),o*.34))*vec2(1.12,1.35),clamp(g*1.15-.07*(o+1.),0.,1.)); I+=s; } hot=min(1.,I)*(1.-g)*.8; I*=1.1-g*.5; cov=.6; }
 else if(k<6.5){ float n=tb(q*3.4+sd),m=tb(q*1.3+sd*2.),R=(.2+.64*e)*(.8+.4*m),w=(.24*(1.-g)+.05)*(.4+1.1*n); float s=(1.-smoothstep(0.,w,abs(r-R)))*smoothstep(.42+.24*g,.72+.16*g,n+.3*m)*smoothstep(-.9,.35,q.x/max(r,.05)); I=s*pow(1.-g,1.5)*1.15; hot=s*pow(1.-g,3.)*.6; cov=.45; }
 else if(k<7.5){ float n=tb(q*1.7/(0.6+.4*e)+sd+vec2(0.,-g*.9)),d=(1.-smoothstep(.15,.95,r+(n-.5)*1.1))*smoothstep(g*.8-.12,g*.8+.2,n); I=d*.8; c*=.55+.9*n; cov=.85; }
 else if(k<8.5){ for(int j=0;j<8;j++){ float f=float(j),a=(r1(f)-.5)*3.6,l=(.35+.65*r1(f+9.))*e; vec2 p=vec2(cos(a),sin(a))*l+vec2(0.,-.35*g*g),d=q-p; float z=(.07+.09*r1(f+21.))*(1.-g*.75); d*=mat2(cos(a),-sin(a),sin(a),cos(a)); d.x*=.55; float s=1.-smoothstep(z*.6,z,length(d)); I=max(I,s); hot=max(hot,1.-smoothstep(0.,z*.45,length(d-vec2(z*.2,z*.2)))); } hot*=.6; cov=.9; }
 else if(k<9.5){ for(int j=0;j<7;j++){ float f=float(j),a=(r1(f)-.5)*4.4,l=(.3+.62*r1(f+5.))*e; vec2 d=q-vec2(cos(a),sin(a))*l-vec2(0.,-.3*g*g); float w=a+g*5.*(r1(f+3.)-.5),z=(.1+.12*r1(f+13.))*(1.-g*.6); d=vec2(d.x*cos(w)+d.y*sin(w),-d.x*sin(w)+d.y*cos(w)); float t=max(abs(d.y)*2.2+d.x*.7,-d.x)-z; float s=1.-smoothstep(-.02,.012,t); I=max(I,s*(.55+.6*r1(f+31.))); hot=max(hot,s*step(d.y,0.)*.5); } I*=1.-smoothstep(.7,1.,g); cov=1.; }
 else if(k<10.5){ float a=abs(atan(q.y,q.x+.25)),R=length(q+vec2(.25,0.)); for(int j=0;j<3;j++){ float f=float(j),h=.36+f*.3+.3*g,w=.055-.012*f; float s=(1.-smoothstep(w*.4,w,abs(R-h)))*(1.-smoothstep(.5,.95,a+f*.08)); I+=s*(1.-.26*f); } hot=I*.45*(1.-g); I*=(1.-g)*1.1; cov=.5; }
 else { float s=max(0.,1.-r); I=s*s*(1.-g); hot=s*s*s*s*(1.-g); cov=.15; }
 I=clamp(I,0.,1.4)*vA; hot=clamp(hot,0.,1.)*min(1.,vA*1.3); if(I<.006&&hot<.006) discard; vec3 o=mix(c,vec3(1.,.985,.95),hot*.8)*(1.+hot*.45); gl_FragColor=vec4(o*min(1.,I),min(1.,I)*cov); }`,
  });
}
