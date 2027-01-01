/**
 * 병과의 힘의 그림. 규칙은 trait.ts (영웅의 h.trait 와 몸에 적힌 보호막·표식을 읽기만 한다).
 *  · 선봉: 몸을 감싸는 얇은 막. 두르는 순간 아래에서 위로 빛이 훑고, 깎일수록 군데군데 뜯겨 나간다
 *  · 방벽: 대신 입어 준 순간 방벽에서 그 우리 영웅에게 빛줄기가 건너간다
 *  · 추격: 내 영웅이 쫓을 적의 발밑에 안쪽으로 굽은 발톱 자국 셋, 쫓아 달리는 내 발밑에 지나온 길을 따라 눕는 빛
 *  · 사격: 벼린 한 방이 맞은 자리로 네 눈금이 모여든다 (굵어지는 탄은 basicfx.ts)
 *  · 제압: 표식이 남은 적의 허리를 가시 셋이 안으로 겨눈 채 돈다. 터지면 밖으로 튄다
 *  · 지원: 발밑에서 연둣빛 물결이 번진다
 * 영웅 여섯이 엉킨 자리에서도 조용해야 한다: 모두 몸보다 작거나 옅고, 머리 위 체력 띠에는 걸리지 않는다. 빛(Light)은 켜지 않는다.
 * 그리기 명령은 아무리 많아도 셋(막 · 무늬 · 가시)이다. 자리는 처음에 잡아 두고 장면마다 새로 만들지 않는다.
 */
import * as THREE from 'three';
import type { UnitState } from '../engine/types';
import { upload } from '../render3d/lean';
import { CLASSES, CLASS_RULE } from './classes';
import { Crowd } from './elementsfx';
import type { FinaleStage } from './finale';
import { cocoonOf } from './links';
import { away } from './phase';
import { bodyOf, inSky, seen, type ArenaState, type HeroSt } from './rules';
import { NOISE } from './tidefx';
import { chasePace, preyFor, snareOn } from './trait';

const TAU = Math.PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 가장 많이 그리는 막 · 무늬 · 가시. 지나온 길의 마디 수와 마디 사이(초) */
export const TRAIT_FX = { shells: 6, marks: 48, barbs: 30, steps: 12, step: 0.045, bear: 0.35, boom: 0.26, burst: 0.3 };
const HUNT = new THREE.Color(CLASSES.hunter.color).getHex(), CARE = 0x6fe08e;

/** 무늬의 번호. 앞의 둘은 두 점을 잇는 띠, 가운데 셋은 땅(과 허리 높이)에 눕는 판, 끝의 둘은 화면을 보는 네모 */
const KIND = { beam: 0, trail: 1, prey: 2, ripple: 3, band: 4, boom: 5, guard: 6 } as const;
type Kind = keyof typeof KIND;

function marksMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    // iA 자리(크기) · iB 반대쪽 끝이나 땅의 기울기(짙기) · iC 빛깔 · iD 무늬, 흐른 몫, 씨앗, 돌린 각(띠에서는 꼬리의 짙기)
    vertexShader: `attribute vec4 iA,iB,iD; attribute vec3 iC; varying vec2 vQ; varying vec4 vD; varying vec3 vC; varying float vA,vR;
void main(){ vD=iD; vC=iC; vA=iB.w; vR=1.; vQ=position.xy*2.; vec3 p; float pull;
 if(iD.x<1.5){ vec4 a=viewMatrix*vec4(iA.xyz,1.),b=viewMatrix*vec4(iB.xyz,1.); vec3 d=normalize(a.xyz-b.xyz+vec3(1e-4)),s=normalize(cross(d,-a.xyz)); vR=distance(a.xyz,b.xyz)/iA.w; p=mix(b.xyz,a.xyz,position.x+.5)+s*vQ.y*iA.w; pull=iD.x<.5?2.5:.8; }
 else if(iD.x<4.5){ float x=vQ.x*iA.w,z=vQ.y*iA.w; p=(viewMatrix*vec4(iA.x+x,iA.y+x*iB.x+z*iB.y,iA.z+z,1.)).xyz; pull=iD.x<3.5?.9:0.; }
 else { vec3 a=(viewMatrix*vec4(iA.xyz,1.)).xyz,b=(viewMatrix*vec4(iB.xyz,1.)).xyz; vec2 d=b.xy-a.xy; float w=(length(d)>1e-3?atan(d.y,d.x):0.)+iD.w,c=cos(w),s=sin(w); p=a; p.xy+=vec2(vQ.x*c-vQ.y*s,vQ.x*s+vQ.y*c)*iA.w; pull=4.; }
 p*=1.-pull/length(p); gl_Position=projectionMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vD; varying vec3 vC; varying float vA,vR;
${NOISE}
void main(){ vec2 q=vQ; float k=vD.x,g=vD.y,sd=vD.z,r=length(q),I=0.,hot=0.,cov=.45;
 if(k<.5){ float u=q.x*.5+.5,n=tb(vec2(u*vR*.5+g*5.+sd,sd)),o=(n-.5)*.5*sin(u*3.1416),d=abs(q.y-o),e=sin(u*3.1416)*.55+.45,w=.3*e; float head=smoothstep(-.05,.25,g*4.2-(1.-u)),run=exp(-pow((fract(g*2.2)-(1.-u))*5.,2.)); hot=(1.-smoothstep(0.,w*.55,d))*head; I=head*((1.-smoothstep(w*.4,w,d))*(.55+.6*run)+.3*(1.-smoothstep(0.,.95,d))); cov=.4; }
 else if(k<1.5){ float u=q.x*.5+.5,n=ns(vec2(u*vR*.9+sd*3.,q.y*2.+sd)),d=abs(q.y),a=mix(vD.w,1.,u); I=a*((1.-smoothstep(.1,.42,d+(n-.5)*.3))*.85+.25*(1.-smoothstep(0.,1.,d))); hot=(1.-smoothstep(0.,.2,d))*a*.55; cov=.5; }
 else if(k<2.5){ float a=atan(q.y,q.x)+vD.w,s=fract(a/2.0944)*2.0944,t=s/1.5; /* 셋으로 나눈 부채꼴마다 굽은 발톱 하나: 밖에서 굵게 시작해 안으로 가늘어진다 */ float R=mix(.9,.46,t*t*.6+t*.4),w=.085*(1.-t)*smoothstep(0.,.14,t)+.006,d=abs(r-R),n=tb(q*5.+sd); float c=t<1.?(1.-smoothstep(w*.55,w,d+(n-.5)*.03)):0.; float soft=t<1.?(1.-smoothstep(0.,.2,d))*(1.-t):0.; I=c+.28*soft+.1*(1.-smoothstep(.2,.95,r)); hot=c*(1.-smoothstep(0.,w*.6,d))*.5; cov=.7; }
 else if(k<3.5){ float n=tb(q*2.6+sd); for(int j=0;j<2;j++){ float f=fract(g+float(j)*.5),R=.25+.68*f,w=.05+.05*f,d=abs(r-R+(n-.5)*.07); float s=(1.-smoothstep(w*.2,w,d))*(1.-f)*smoothstep(0.,.15,f); I+=s; hot+=s*.25; } I=I*(.55+.9*n)+.16*(1.-smoothstep(.1,.8,r)); cov=.45; }
 else if(k<4.5){ float a=atan(q.y,q.x)-vD.w,s=abs(fract(a/2.0944)-.5)*2.,d=abs(r-.86); I=(1.-smoothstep(.015,.045,d))*smoothstep(.05,.55,s)*.75+.18*(1.-smoothstep(0.,.13,d)); hot=(1.-smoothstep(0.,.02,d))*.3; cov=.6; }
 else if(k<5.5){ float e=1.-pow(1.-min(1.,g*2.4),2.),far=mix(1.,.26,e),x=max(abs(q.x),abs(q.y)),y=min(abs(q.x),abs(q.y)),w=.075*(1.-g*.8); float s=(1.-smoothstep(w*.4,w,y))*smoothstep(far-.02,far+.06,x)*(1.-smoothstep(far+.16,far+.34,x)); float p=smoothstep(.28,.42,g)*(1.-g),b=(1.-smoothstep(0.,.34,r))*p*1.7,c=(1.-smoothstep(.0,.07,abs(r-mix(.2,.72,smoothstep(.3,1.,g)))))*p*.9*smoothstep(.42,.6,tb(q*3.+sd)); I=s*1.25+b+c; hot=max(s*.75,b*.8); cov=.5; }
 else { float R=length(q-vec2(-.45,0.)),d=abs(R-.95),a=abs(q.y); float s=(1.-smoothstep(.02,.1,d))*(1.-smoothstep(.35,.85,a))*step(0.,q.x); I=(s+.35*(1.-smoothstep(0.,.32,d))*(1.-smoothstep(.2,.8,a))*step(R,.95)*step(0.,q.x))*(1.-g*g); hot=s*(1.-g)*.5; cov=.4; }
 I=clamp(I,0.,1.3)*vA; hot=clamp(hot,0.,1.)*min(1.,vA*1.2); if(I<.006&&hot<.006) discard; vec3 o=mix(vC,vec3(1.,.985,.95),hot*.75)*(1.+hot*.4); gl_FragColor=vec4(o*min(1.,I),min(1.,I)*cov); }`,
  });
}
/** 몸을 감싸는 막: 가장자리와 바라보는 쪽이 밝고 가운데는 비친다. iS = 짙기, 남은 몫, 두른 뒤 흐른 몫, 맞은 번쩍임 */
function shellMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 iS; varying vec3 vP,vN,vV,vC; varying vec4 vS; void main(){ vP=position; vS=iS; vC=instanceColor; mat3 m=mat3(instanceMatrix); vec3 k=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])); vec4 p=viewMatrix*instanceMatrix*vec4(position,1.); vN=normalize(mat3(viewMatrix)*(m*(position/k))); vV=normalize(-p.xyz); gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec3 vP,vN,vV,vC; varying vec4 vS;
${NOISE}
void main(){ float f=1.-abs(dot(normalize(vN),vV)),front=.5+.5*vP.x,w=atan(vP.z,vP.x); vec2 c=vec2(w*1.9,vP.y*2.4+vS.z*.4); float n=tb(c),cell=abs(ns(c*1.7+3.)-.5)*2.; float left=mix(.16,1.1,vS.y),keep=smoothstep(n-.1,n+.06,left),edge=keep*(1.-smoothstep(0.,.16,left-n)); float t=vS.z,y=vP.y*.5+.5,lift=smoothstep(y-.12,y+.02,t*3.2),band=exp(-pow((t*3.2-y)*7.,2.)); float rim=pow(f,2.1),I=(rim*(.6+.5*front)+.1*front+.1*(1.-smoothstep(0.,.12,cell))+.5*edge*(.3+f)+vS.w*(.25+.5*rim))*keep*lift+band*(.16+.5*rim); I*=smoothstep(0.,.22,y); float hot=clamp(rim*rim*.5*keep*lift+band*.3*(.3+rim)+vS.w*.25,0.,1.); I=clamp(I,0.,1.2)*vS.x; if(I<.006) discard; vec3 o=mix(vC,vec3(1.,.985,.95),hot*.7)*(1.+hot*.3); gl_FragColor=vec4(o*min(1.,I),min(1.,I)*.5); }`,
  });
}
/** 제압의 가시: 끝이 +x 를 가리키는 휜 쇠가시 (길이 1). 앞은 달아오르고 밑동은 어둡다 */
function barb(): THREE.BufferGeometry {
  const rings: Array<[number, number, number]> = [[-0.5, 0.2, 0.02], [-0.32, 0.05, 0.13], [0.05, -0.03, 0.09], [0.5, 0.05, 0.004]], n = 4, P: number[] = [];
  const at = (i: number, j: number): [number, number, number] => { const [x, y, r] = rings[i], w = j / n * TAU; return [x, y + Math.cos(w) * r * 1.5, Math.sin(w) * r]; };
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) P.push(...at(i, j), ...at(i + 1, j), ...at(i, j + 1), ...at(i, j + 1), ...at(i + 1, j), ...at(i + 1, j + 1));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
function barbMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vC,vN; varying float vX; void main(){ vC=instanceColor; vX=position.x+.5; vN=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 vC,vN; varying float vX; void main(){ float d=abs(dot(normalize(vN),vec3(.32,.82,.47))); vec3 c=mix(vC*.22,vC*1.05,smoothstep(.15,.8,vX))*(.55+.6*d)+vec3(1.,.97,.92)*.35*smoothstep(.7,1.,vX); gl_FragColor=vec4(c,1.); }',
  });
}

/** 몸에 남은 표식을 지켜본다: 터져서 사라졌는지 알아야 가시가 튄다 */
interface Mark { by: number; until: number; x: number; y: number; z: number; r: number; gone: number; hue: number }
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();

export class TraitFx {
  private root = new THREE.Group(); private shells: THREE.InstancedMesh; private state: THREE.InstancedBufferAttribute; private marks: THREE.Mesh; private rows: THREE.InstancedBufferAttribute[]; private barbs: Crowd;
  private ns = 0; private nm = 0; private a: ArenaState | null = null;
  private held: Mark[] = []; private booms: Array<{ seen: number; at: number; x: number; y: number; z: number }> = []; /** 지나온 길: x, y, z, 지난 때 */ private path = new Float32Array(TRAIT_FX.steps * 4); private head = 0; private laid = -9;
  constructor(private st: FinaleStage, private lite = false) {
    this.root.name = 'trait'; const ball = new THREE.SphereGeometry(1, lite ? 18 : 28, lite ? 12 : 18); this.state = new THREE.InstancedBufferAttribute(new Float32Array(TRAIT_FX.shells * 4), 4); ball.setAttribute('iS', this.state);
    this.shells = new THREE.InstancedMesh(ball, shellMaterial(), TRAIT_FX.shells); this.shells.setColorAt(0, C.set(0xffffff)); this.shells.renderOrder = 7; this.shells.name = 'trait-shells';
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.setAttribute('position', q.attributes.position); g.setIndex(q.index); this.rows = [4, 4, 3, 4].map((k) => new THREE.InstancedBufferAttribute(new Float32Array(TRAIT_FX.marks * k), k)); ['iA', 'iB', 'iC', 'iD'].forEach((k, i) => g.setAttribute(k, this.rows[i])); g.instanceCount = 0;
    this.marks = new THREE.Mesh(g, marksMaterial()); this.marks.renderOrder = 6; this.marks.name = 'trait-marks'; this.barbs = new Crowd(barb(), barbMaterial(), TRAIT_FX.barbs, 0); this.barbs.mesh.name = 'trait-barbs';
    for (const o of [this.shells, this.marks]) { o.visible = false; o.frustumCulled = false; this.root.add(o); } this.root.add(this.barbs.mesh); for (const o of [this.state, ...this.rows]) o.setUsage(THREE.DynamicDrawUsage); st.world.add(this.root);
  }
  /** 지금 그린 수 (시험과 재기에 쓴다) */
  get load(): { shells: number; marks: number; barbs: number } { return { shells: this.ns, marks: this.nm, barbs: this.barbs.mesh.visible ? this.barbs.mesh.count : 0 }; }

  private y(x: number, z: number): number { return this.st.heightAt(x, z) || 0; }
  private mark(kind: Kind, x: number, y: number, z: number, size: number, bx: number, by: number, bz: number, alpha: number, hue: THREE.ColorRepresentation, age = 0, seed = 0, rot = 0): void {
    if (this.nm >= TRAIT_FX.marks || alpha <= 0.01) return; const n = this.nm++, [A, B, H, D] = this.rows; A.setXYZW(n, x, y, z, size); B.setXYZW(n, bx, by, bz, alpha); C.set(hue); H.setXYZ(n, C.r, C.g, C.b); D.setXYZW(n, KIND[kind], age, seed, rot);
  }
  /** 땅의 기울기에 맞춰 눕힌다 */
  private lay(kind: Kind, x: number, z: number, size: number, alpha: number, hue: THREE.ColorRepresentation, age: number, seed: number, rot = 0): void {
    const k = size * 0.7, e = this.y(x + k, z), w = this.y(x - k, z), s = this.y(x, z + k), n = this.y(x, z - k), c = this.y(x, z), lim = (v: number) => Math.max(-0.5, Math.min(0.5, v)); this.mark(kind, x, Math.max(c, Math.min(c + 0.8, (e + w + s + n) / 4)) + 0.3, z, size, lim((e - w) / (2 * k)), lim((s - n) / (2 * k)), 0, alpha, hue, age, seed, rot);
  }
  /** 내 편 눈에 보이고 땅 위에 서 있는 몸 */
  private shown(a: ArenaState, h: HeroSt): UnitState | null { const u = bodyOf(a, h); return u && u.hp > 0 && !h.trip && !inSky(a, u) && !away(a, u) && seen(a, 'player', u) ? u : null; }

  update(a: ArenaState, real: number): void {
    if (this.a !== a) { this.a = a; this.laid = -9; this.path.fill(-9); this.held = a.heroes.map(() => ({ by: -1, until: 0, x: 0, y: 0, z: 0, r: 0, gone: -9, hue: 0 })); this.booms = a.heroes.map((h) => ({ seen: h.trait.boomAt, at: -9, x: 0, y: 0, z: 0 })); }
    this.ns = this.nm = 0; this.barbs.begin(); const now = a.b.time, U = this.st.unit;
    for (let i = 0; i < a.heroes.length; i++) {
      const h = a.heroes[i], u = this.shown(a, h); this.boom(a, h, i); if (!u) { this.held[i].by = -1; this.burst(this.held[i], now); continue; }
      this.brunt(a, h, u); this.snare(a, u, i, real); this.care(h, u, now, real); if (h.def.cls === 'bulwark' && now - h.trait.bearAt < TRAIT_FX.bear) this.bear(a, h, u, now);
      if (h.me) this.hunt(a, h, u, now, real, U);
    }
    this.barbs.end();
    this.shells.count = this.ns; this.shells.visible = this.ns > 0; if (this.ns) { upload(this.shells.instanceMatrix, this.ns); upload(this.shells.instanceColor!, this.ns); upload(this.state, this.ns); }
    (this.marks.geometry as THREE.InstancedBufferGeometry).instanceCount = this.nm; this.marks.visible = this.nm > 0; if (this.nm) for (let i = 0; i < 4; i++) upload(this.rows[i], this.nm);
  }

  /** 선봉의 보호막. 바라보는 쪽이 밝다 */
  private brunt(a: ArenaState, h: HeroSt, u: UnitState): void {
    const c = cocoonOf(a, u); if (!c?.brunt || this.ns >= TRAIT_FX.shells) return; const U = this.st.unit, now = a.b.time, t = now - c.at, n = this.ns++, r = Math.max(3.1, u.radius * U * 1.75) * (1 + 0.22 * (1 - S(0, 0.22, t))), x = u.pos.x * U, z = u.pos.y * U;
    this.shells.setMatrixAt(n, M.compose(P.set(x, this.y(x, z) + 5.2, z), Q.setFromEuler(E.set(0, -u.facing, 0)), Z.set(r, 6.2, r))); this.shells.setColorAt(n, C.set(h.def.color)); const left = C01(c.hp / Math.max(1, c.max));
    this.state.setXYZW(n, (0.5 + 0.4 * left + 0.35 * (1 - S(0.1, 0.6, t))) * S(0, 0.25, c.until - now), left, Math.min(3, t), C01(u.hitFlash / 0.12));
  }
  /** 방벽에서 지킨 영웅으로 건너가는 빛줄기와, 지킨 영웅 앞에 서는 작은 방패 빛 */
  private bear(a: ArenaState, h: HeroSt, u: UnitState, now: number): void {
    const o = a.heroes[h.trait.bearTo], v = o && this.shown(a, o); if (!v) return; const U = this.st.unit, t = (now - h.trait.bearAt) / TRAIT_FX.bear, k = 1 - S(0.45, 1, t), x = u.pos.x * U, z = u.pos.y * U, X = v.pos.x * U, Zz = v.pos.y * U, y = this.y(x, z) + 5, Y = this.y(X, Zz) + 4.6, l = Math.hypot(X - x, Zz - z); if (l < 1) return;
    const cx = (X - x) / l, cz = (Zz - z) / l, r = Math.min(l * 0.4, u.radius * U), R = Math.min(l * 0.4, v.radius * U * 1.15); this.mark('beam', X - cx * R, Y, Zz - cz * R, 0.95, x + cx * r, y, z + cz * r, 0.9 * k, h.def.color, t, h.id * 3.7);
    this.mark('guard', X - cx * R * 0.6, Y, Zz - cz * R * 0.6, 2.7, x, y, z, 0.95 * k, h.def.color, t);
  }
  /** 추격: 쫓을 적의 발밑, 그리고 쫓아 달리는 동안 내가 지나온 길 */
  private hunt(a: ArenaState, h: HeroSt, u: UnitState, now: number, real: number, U: number): void {
    if (h.def.cls !== 'hunter') return; const v = preyFor(a, h, u), N = TRAIT_FX.steps, p = this.path;
    if (v && !inSky(a, v) && !away(a, v)) { const beat = 0.5 + 0.5 * Math.sin(real * 4.2); this.lay('prey', v.pos.x * U, v.pos.y * U, Math.max(4.6, v.radius * U * 2.9) * (1 - 0.05 * beat), 0.75 + 0.2 * beat, HUNT, 0, v.uid % 17, -real * 0.7); }
    const x = u.pos.x * U, z = u.pos.y * U, life = N * TRAIT_FX.step; if (now < this.laid) this.laid = -9;
    if (v && chasePace(a, h, u) > 1 && now - this.laid >= TRAIT_FX.step) { const i = this.head * 4; p[i] = x; p[i + 1] = this.y(x, z) + 0.55; p[i + 2] = z; p[i + 3] = now; this.head = (this.head + 1) % N; this.laid = now; }
    if (now - this.laid > life) return; let X = x, Y = this.y(x, z) + 0.55, W = z, k = now - this.laid < TRAIT_FX.step * 3 ? 1 : 0; // 달리는 동안에만 발끝까지 잇는다
    for (let j = 1; j <= N; j++) {
      const i = ((this.head - j + N) % N) * 4, q = C01(1 - (now - p[i + 3]) / life); if (q <= 0) break; const l = Math.hypot(p[i] - X, p[i + 2] - W); if (l > 8) break; /* 순간 이동은 잇지 않는다 */
      if (l > 0.02 && k > 0) { const nx = -(p[i + 2] - W) / l, nz = (p[i] - X) / l; this.mark('trail', X, Y, W, 1.05 * (0.35 + 0.65 * k), p[i], p[i + 1], p[i + 2], 0.85 * k, HUNT, 0, i, q / k); if (!this.lite) for (const s of SIDES) this.mark('trail', X + nx * s, Y, W + nz * s, 0.5 * k, p[i] + nx * s, p[i + 1], p[i + 2] + nz * s, 0.5 * k, HUNT, 0, i + s, q / k); }
      X = p[i]; Y = p[i + 1]; W = p[i + 2]; k = q;
    }
  }
  /** 사격: 벼린 한 방이 맞은 자리. 규칙은 때만 적으므로, 그때 맞은 몸을 찾는다 */
  private boom(a: ArenaState, h: HeroSt, i: number): void {
    if (h.def.cls !== 'marksman') return; const b = this.booms[i], now = a.b.time, T = h.trait.boomAt;
    if (T !== b.seen) { b.seen = T; b.at = -9; if (now - T < TRAIT_FX.boom) for (const u of a.b.units) { if (u.side === h.side || u.hurtAt === undefined || Math.abs(u.hurtAt - T) > 0.02 || !seen(a, 'player', u)) continue; const o = a.info.get(u.uid), v = o && o.hero !== null && o.kind === 'hero' ? a.heroes[o.hero] : null; if (v ? Math.abs((v.hurtBy.get(h.id) ?? -9) - T) > 0.02 : o?.kind !== 'beast') continue; b.at = T; b.x = u.pos.x * this.st.unit; b.z = u.pos.y * this.st.unit; b.y = this.y(b.x, b.z) + (v ? 5 : 4.4); break; } }
    const t = (now - b.at) / TRAIT_FX.boom; if (t >= 0 && t < 1) this.mark('boom', b.x, b.y, b.z, 3.9, b.x, b.y, b.z, 1, h.def.color, t, T % 9, 0.5);
  }
  /** 제압의 표식: 허리 둘레를 도는 가시 셋. 사라질 때가 되면 옅어지는 대신 작아지고, 터지면 밖으로 튄다 */
  private snare(a: ArenaState, u: UnitState, i: number, real: number): void {
    const s = snareOn(a, a.info.get(u.uid)), m = this.held[i], now = a.b.time, U = this.st.unit, x = u.pos.x * U, z = u.pos.y * U;
    if (!s) { if (m.by >= 0) { m.by = -1; if (now < m.until - 0.02) { m.gone = now; m.x = x; m.z = z; } } this.burst(m, now); return; }
    const r = Math.max(2.5, u.radius * U * 1.35), t = now - s.at, k = S(0, 0.2, t) * S(0, 0.3, s.until - now), w0 = real * 1.1, y = this.y(x, z) + 4.4, R = r * (1 + 1.1 * (1 - S(0, 0.22, t))); m.by = s.hero; m.until = s.until; m.x = x; m.y = y; m.z = z; m.r = r; m.gone = -9; m.hue = C.set(a.heroes[s.hero].def.color).getHex();
    for (let j = 0; j < 3; j++) { const w = w0 + j * TAU / 3; this.barbs.put(x + Math.cos(w) * (R + 1.1), y + 0.22 * Math.sin(real * 2.6 + j * 2), z + Math.sin(w) * (R + 1.1), 3 * k, 3.4 * k, 3.4 * k, 0, Math.PI - w, 0, m.hue); }
    this.mark('band', x, y, z, (R + 0.5) / 0.86, 0, 0, 0, 0.75 * k, m.hue, 0, 0, w0);
  }
  private burst(m: Mark, now: number): void {
    const t = (now - m.gone) / TRAIT_FX.burst; if (t < 0 || t >= 1) return; const e = 1 - (1 - t) ** 2, k = 3 * (1 - S(0.45, 1, t));
    for (let j = 0; j < 6; j++) { const w = j * TAU / 6 + 0.4, d = m.r * (0.5 + 1.5 * e * (j % 2 ? 1 : 0.75)); this.barbs.put(m.x + Math.cos(w) * d, m.y + 2.6 * e - 3.4 * t * t, m.z + Math.sin(w) * d, k * 0.8, k * 0.8, k * 0.8, 0, -w, 0.5 - 1.6 * t, m.hue); }
  }
  /** 지원의 손길로 빨라진 동안 발밑의 물결 */
  private care(h: HeroSt, u: UnitState, now: number, real: number): void {
    let left = 0; for (const b of h.boosts) if (b.id === 'care') left = b.until - now; if (left <= 0) return; const U = this.st.unit; this.lay('ripple', u.pos.x * U, u.pos.y * U, Math.max(4.4, u.radius * U * 2.7), S(0, 0.45, left) * S(0, 0.15, CLASS_RULE.support.sec - left + 0.06), CARE, real * 0.9 % 1, h.id * 1.7);
  }

  dispose(): void { this.shells.geometry.dispose(); (this.shells.material as THREE.Material).dispose(); this.shells.dispose(); this.marks.geometry.dispose(); (this.marks.material as THREE.Material).dispose(); this.barbs.dispose(); this.root.clear(); this.root.removeFromParent(); this.held = []; this.booms = []; this.a = null; }
}
const SIDES = [-0.95, 0.95] as const;

/** 이름표에 덧붙이는 말: 제압의 표식이 남았나. 「표식」이라 적으면 크쉬르의 피의 표식과 헷갈리므로 힘의 이름으로 적는다 */
export const traitWord = (a: ArenaState, u: UnitState): string => (snareOn(a, a.info.get(u.uid)) ? CLASSES.controller.trait : '');
