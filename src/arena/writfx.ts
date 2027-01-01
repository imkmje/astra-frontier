/**
 * 엑스마키나의 그림. 규칙은 writ.ts 와 moves.ts 의 lance (읽기만 한다).
 *  · 선고: 선고받은 적의 발밑에 금빛 시계가 눕는다. 지난 만큼 눈금이 꺼지고 바늘이 돈다
 *  · 맞힌 수: 선고까지 남은 수만큼 비어 있는 세 조각의 가는 테
 *  · 두 갈래 창: 창끝에서 두 줄기 빛이 뻗어 나가 끝에서 벌어진다. 둘째는 더 굵고 높다
 * 그리기 명령은 하나다. 빛(Light)은 켜지 않는다.
 */
import * as THREE from 'three';
import { upload } from '../render3d/lean';
import type { FinaleStage } from './finale';
import { away } from './phase';
import { bodyOf, inSky, seen, unitOf, type ArenaState } from './rules';
import { NOISE } from './tidefx';
import { LANCE, WRIT, countOn, sentenced } from './writ';

const C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const WRIT_FX = { most: 14, stab: 0.34 };
const C = new THREE.Color();

function material(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    // iA 자리와 크기 · iB 찌르기의 끝점이나 땅의 기울기, 짙기 · iC 빛깔 · iD 무늬(0 찌르기, 1 시계, 2 맞힌 수), 흐른 몫, 씨앗이나 수, 막 내려진 몫
    vertexShader: `attribute vec4 iA,iB,iD; attribute vec3 iC; varying vec2 vQ; varying vec4 vD; varying vec3 vC; varying float vA;
void main(){ vD=iD; vC=iC; vA=iB.w; vQ=position.xy*2.; vec3 p; float pull;
 if(iD.x<.5){ vec3 a=(viewMatrix*vec4(iA.xyz,1.)).xyz,b=(viewMatrix*vec4(iB.xyz,1.)).xyz,d=normalize(b-a+vec3(1e-4)),s=normalize(cross(d,-a)); p=mix(a,b,position.x+.5)+s*vQ.y*iA.w; pull=3.; }
 else { float x=vQ.x*iA.w,z=vQ.y*iA.w; p=(viewMatrix*vec4(iA.x+x,iA.y+x*iB.x+z*iB.y,iA.z+z,1.)).xyz; pull=.9; }
 p*=1.-pull/length(p); gl_Position=projectionMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vD; varying vec3 vC; varying float vA;
${NOISE}
float ln(float d,float w){ return 1.-smoothstep(w*.35,w,abs(d)); }
void main(){ vec2 q=vQ; float k=vD.x,g=vD.y,I=0.,hot=0.,cov=.5;
 if(k<.5){ float u=q.x*.5+.5,head=1.-pow(1.-min(1.,g*3.2),3.),tail=smoothstep(.25,1.,g)*1.05,on=smoothstep(tail-.18,tail+.02,u)*(1.-smoothstep(head-.03,head,u)); // 앞머리가 먼저 닿고 꼬리가 따라온다
  float gap=.34+.4*pow(u,3.),w=(.17+.08*(1.-g))*(1.-.72*u)*smoothstep(0.,.1,u),n=tb(vec2(u*9.-g*6.,q.y*3.+vD.z)),d=abs(abs(q.y)-gap); // 두 갈래: 끝으로 갈수록 벌어지고 가늘어진다
  hot=ln(d+(n-.5)*.05,w)*on; I=hot+on*(1.-smoothstep(0.,.5,d))*(.28+.4*n); float h=abs(u-head)*7.; I+=(1.-smoothstep(0.,1.,h+abs(q.y)))*step(g,.4)*.8; I*=1.-smoothstep(.7,1.,g); hot*=1.-smoothstep(.5,.95,g); cov=.35; }
 else { float r=length(q),a=atan(q.x,-q.y)/6.28318+.5; a=fract(a); // 위에서 시작해 시계 방향으로
  if(k<1.5){ float live=step(g,a),s=fract(a*12.)-.5,big=step(.5,1.-min(1.,abs(mod(floor(a*12.+.5),3.)))),tick=ln((abs(s)-.5)*r/12.*6.283,.05+.03*big)*smoothstep(.66-.1*big,.69-.1*big,r)*(1.-smoothstep(.84,.87,r));
   float rim=ln(r-.92,.05)*(.3+.7*live)+ln(r-.6,.022)*.5; float h=(a-g); h-=floor(h+.5); float hand=ln(h*6.283*r,.055)*step(r,.84)*smoothstep(.06,.14,r);
   I=rim+tick*(.25+.75*live)+hand+.1*live*(1.-smoothstep(.5,.95,r)); hot=hand*.9+tick*live*.5+rim*live*.25; float p=vD.w; I+=ln(r-(1.-.55*p),.1)*p*.9; I*=step(r,1.); cov=.62; }
  else { float s=fract(a*3.),i=floor(a*3.),lit=step(i+.5,vD.z); I=ln(r-.9,.06)*smoothstep(.03,.07,s)*(1.-smoothstep(.93,.97,s))*(.22+.78*lit); hot=I*lit*.3; cov=.55; } }
 I=clamp(I,0.,1.3)*vA; hot=clamp(hot,0.,1.)*min(1.,vA*1.2); if(I<.006&&hot<.006) discard; vec3 o=mix(vC,vec3(1.,.98,.9),hot*.75)*(1.+hot*.4); gl_FragColor=vec4(o*min(1.,I),min(1.,I)*cov); }`,
  });
}

export class WritFx {
  private mesh: THREE.Mesh; private rows: THREE.InstancedBufferAttribute[]; private n = 0;
  constructor(private st: FinaleStage, _lite = false) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.setAttribute('position', q.attributes.position); g.setIndex(q.index);
    this.rows = [4, 4, 3, 4].map((k) => new THREE.InstancedBufferAttribute(new Float32Array(WRIT_FX.most * k), k).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute); ['iA', 'iB', 'iC', 'iD'].forEach((k, i) => g.setAttribute(k, this.rows[i])); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, material()); this.mesh.name = 'writ'; this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; st.world.add(this.mesh);
  }
  /** 지금 그린 수 (시험에 쓴다) */
  get load(): number { return this.n; }
  private y(x: number, z: number): number { return this.st.heightAt(x, z) || 0; }
  private put(k: number, x: number, y: number, z: number, size: number, bx: number, by: number, bz: number, alpha: number, hue: THREE.ColorRepresentation, age: number, seed: number, pop: number): void {
    if (this.n >= WRIT_FX.most || alpha <= 0.01) return; const n = this.n++, [A, B, H, D] = this.rows; A.setXYZW(n, x, y, z, size); B.setXYZW(n, bx, by, bz, alpha); C.set(hue); H.setXYZ(n, C.r, C.g, C.b); D.setXYZW(n, k, age, seed, pop);
  }
  private lay(k: number, x: number, z: number, size: number, alpha: number, hue: THREE.ColorRepresentation, age: number, seed: number, pop = 0): void {
    const r = size * 0.7, lim = (v: number) => Math.max(-0.5, Math.min(0.5, v)), e = this.y(x + r, z), w = this.y(x - r, z), s = this.y(x, z + r), n = this.y(x, z - r), c = this.y(x, z);
    this.put(k, x, Math.max(c, Math.min(c + 0.8, (e + w + s + n) / 4)) + 0.4, z, size, lim((e - w) / (2 * r)), lim((s - n) / (2 * r)), 0, alpha, hue, age, seed, pop);
  }

  update(a: ArenaState, _real: number): void {
    this.n = 0; const now = a.b.time, U = this.st.unit;
    for (const h of a.heroes) {
      if (h.def.key !== 'exmachina') continue; const hue = h.def.color;
      for (const o of a.heroes) {
        if (o.side === h.side) continue; const v = bodyOf(a, o); if (!v || v.hp <= 0 || inSky(a, v) || away(a, v) || !seen(a, 'player', v)) continue;
        const on = sentenced(a, h, v), c = on ? 0 : countOn(a, h, o.id); if (!on && !c) continue; const x = v.pos.x * U, z = v.pos.y * U, R = Math.max(5.4, v.radius * U * 3.1);
        if (on) { const t = now - h.writ.at, W = h.writ; this.lay(1, x, z, R * (1 + 0.5 * (1 - S(0, 0.22, t))), S(0, 0.12, t) * S(0, 0.25, W.until - now), hue, C01(1 - (W.until - now) / WRIT.sec), 0, 1 - S(0, 0.45, t)); }
        else this.lay(2, x, z, R * 0.86, (h.me || o.me ? 0.85 : 0.5) * S(WRIT.keep, WRIT.keep - 0.6, now - h.writ.seen[o.id]), hue, 0, c);
      }
    }
    for (const r of a.runs) {
      if (r.kind !== 'lance') continue; const u = unitOf(a, r.uid); if (!u || !seen(a, 'player', u)) continue;
      for (let i = 0; i < 2; i++) {
        const t = (now - r.born - LANCE.at[i] + 0.05) / WRIT_FX.stab; if (t < 0 || t >= 1) continue; const from = i && r.dash !== undefined && u.leapFrom ? u.leapFrom : u.pos, c = Math.cos(r.dir), s = Math.sin(r.dir), near = u.radius * 0.9, x = (from.x + c * near) * U, z = (from.y + s * near) * U, X = (from.x + c * r.len) * U, Z = (from.y + s * r.len) * U, up = i ? 6.2 : 4.8;
        this.put(0, x, this.y(x, z) + up, z, i ? 3 : 2.3, X, this.y(X, Z) + up - 0.8, Z, 1, a.heroes[r.hero].def.color, t, i * 5.3 + r.hero, 0);
      }
    }
    const g = this.mesh.geometry as THREE.InstancedBufferGeometry; g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) for (const k of this.rows) upload(k, this.n);
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
