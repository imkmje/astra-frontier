/**
 * 하겐·이바르의 그림. 규칙은 muster.ts (a.musters 와 몸에 적힌 계급·물듦을 읽기만 한다).
 * 하겐: 진압봉의 호, 줄지어 떨어지는 포탄, 호각 소리의 물결, 머리 위에 걸리는 훈장과 갈매기 계급장, 발 구르기에 줄지어 솟는 놋쇠빛 기둥.
 * 이바르: 땅에서 일렁이는 오로라 장막, 부채꼴로 도는 등대 불빛, 내리꽂히는 고드름, 여섯 장막이 닫힌 밤과 내려앉는 하늘.
 * 색으로만 알리지 않는다: 적의 것은 테가 붉고 톱니가 있으며, 우리 것은 테가 매끈하다. 빛(Light)은 켜지 않고 조각과 판으로만 그린다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Side, Vec2 } from '../engine/types';
import { Crowd, LEAN, dye, soot, streak } from './elementsfx';
import { hoop, light, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { layDecal, rubble, type Decal } from './outpostfx';
import { bodyOf, seen, type ArenaState } from './rules';
import { spray } from './tidefx';
import { ATTEN, BEAM, CHARGE, DOME, ICE, VEIL, beamAt, dyed, rankOf, type Muster } from './muster';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
const FOE = 0xff5a44, BRASS = 0xffc45a, HOT = 0xfff0c8, DUST = 0x8d7a5e, SOOT = 0x2c2725, MINT = 0x5ff0b4, PALE = 0xe4fff4, VIOLET = 0x8a6cf0, ICY = 0xbfeaff;

/** 편 가르는 테: 우리 것은 매끈하고 적의 것은 안쪽으로 톱니가 난다 */
const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.9, 0, Math.sin(m) * 0.9); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.4, 1, Math.hypot(x, z))]);
const veil = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false });
/** 부채꼴 (+x 쪽, 반지름 1): 끝으로 갈수록 near → far 로 밝기가 바뀐다 */
const fan = (half: number, n: number, near: number, far: number) => { const P: number[] = [], C: number[] = [], ix: number[] = [], M = 6; for (let j = 0; j <= M; j++) for (let i = 0; i <= n; i++) { const w = half * (2 * i / n - 1), r = j / M, e = 1 - Math.abs(2 * i / n - 1) ** 3; P.push(Math.cos(w) * r, 0, Math.sin(w) * r); C.push(1, 1, 1, mix(near, far, r) * (j === M ? 0.2 : 1) * (0.25 + 0.75 * e)); } for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(ix); return g; };
const shapeOf = (p: Array<[number, number]>) => new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))));
const flatten = (l: THREE.BufferGeometry[]) => { const q = l.map((g) => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); o.deleteAttribute('normal'); return o; }); return mergeGeometries(q)!; };
/** 갈매기 계급장 (너비 2, 화면을 보는 판). 어두운 테가 둘려 어느 땅에서나 보인다 */
const chevron = () => { const v = (e: number): Array<[number, number]> => [[0, 0.62 + e], [1 + e, -0.02 + e * 0.5], [1 + e, -0.42 - e], [0, 0.2 - e], [-1 - e, -0.42 - e], [-1 - e, -0.02 + e * 0.5]]; return flatten([dye(shapeOf(v(0.17)), () => [0.12, 0.09, 0.05, 0.85]), dye(shapeOf(v(0)).translate(0, 0, 0.02), () => [1, 1, 1, 1])]); };
/** 훈장: 리본에 매단 별 (높이 2 남짓) */
const medal = () => { const star = (r: number, q: number) => Array.from({ length: 10 }, (_, i): [number, number] => { const w = i / 10 * TAU + PI / 2, d = i % 2 ? q : r; return [Math.cos(w) * d, Math.sin(w) * d - 0.35]; }); return flatten([dye(shapeOf([[-0.42, 1.3], [0.42, 1.3], [0.42, 0.62], [0, 0.28], [-0.42, 0.62]]), () => [0.62, 0.2, 0.16, 1]), dye(shapeOf([[-0.13, 1.3], [0.13, 1.3], [0.13, 0.42], [0, 0.3], [-0.13, 0.42]]).translate(0, 0, 0.02), () => [1, 0.95, 0.8, 1]), dye(shapeOf(star(0.92, 0.46)).translate(0, 0, 0.03), () => [0.3, 0.2, 0.08, 0.95]), dye(shapeOf(star(0.78, 0.36)).translate(0, 0, 0.05), (_x, y) => [1, 0.94 + 0.06 * y, 0.8, 1]), dye(new THREE.CircleGeometry(0.2, 14).translate(0, -0.35, 0.07), () => [1.3, 1.25, 1.1, 1])]); };
/** 고드름: 아래로 뾰족한 여섯 모 (키 1, 끝이 0) */
const icicle = () => { const g = new THREE.CylinderGeometry(0.16, 0.012, 1, 6, 3).translate(0, 0.5, 0).toNonIndexed(); g.deleteAttribute('uv'); g.computeVertexNormals(); return g; };

/** 오로라의 결: x 는 장막을 따라, y 는 높이. 밑단이 밝은 초록이고 위로 갈수록 보랏빛으로 옅어진다 */
const NOISE = 'float h1(float x){return fract(sin(x*91.7+3.1)*4375.5);} float n1(float x){float i=floor(x),f=fract(x);return mix(h1(i),h1(i+1.),f*f*(3.-2.*f));}';
function aurora(own: boolean, amp: number, span: number, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { t: { value: 0 }, k: { value: 0 }, amp: { value: amp }, span: { value: span }, seed: { value: seed }, lo: { value: new THREE.Color(own ? 0x26e08c : 0xff4c3a) }, hi: { value: new THREE.Color(own ? 0x7a55f0 : 0xb03a90) } },
    vertexShader: 'uniform float t,amp,span,seed; varying vec2 v; void main(){ v=uv; float x=uv.x*span+seed; float w=amp*(sin(x*1.1+t*1.3)*.6+sin(x*2.7-t*1.9)*.3+sin(x*5.3+t*2.6)*.12*uv.y)*(.35+1.15*uv.y); vec4 p=modelMatrix*vec4(position,1.); vec3 n=normalize(mat3(modelMatrix)*normal); p.xz+=n.xz*w; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `uniform float t,k,span,seed; uniform vec3 lo,hi; varying vec2 v; ${NOISE} void main(){ float x=v.x*span+seed; float ray=.35+.65*n1(x*3.1+t*.8)*(.55+.6*n1(x*9.7-t*1.7)); float top=.55+.45*n1(x*1.3-t*.5); float y=v.y/top; float a=(1.-smoothstep(.25,1.,y))*ray; float foot=exp(-pow((v.y-.045)*17.,2.)); float e=smoothstep(0.,.03,v.x)*smoothstep(1.,.97,v.x); vec3 c=mix(lo,hi,smoothstep(.12,.8,y)); float o=(a*.95+foot*.9)*e*k; gl_FragColor=vec4((c*(1.05*a+1.3*foot)+vec3(.8)*foot*.2)*e*k,min(.78,o*.85)); }` });
}
/** 장막 발치에 고인 빛: 길이 방향으로 흐르는 결 */
function pool(own: boolean, span: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { t: { value: 0 }, k: { value: 0 }, span: { value: span }, lo: { value: new THREE.Color(own ? 0x2fd893 : 0xff4c3a) }, hi: { value: new THREE.Color(own ? 0x7a55f0 : 0xb03a90) } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float t,k,span; uniform vec3 lo,hi; varying vec2 v; ${NOISE} void main(){ float y=abs(v.y-.5)*2.; float x=v.x*span; float w=.55+.45*n1(x*2.3+t*.7+y*2.); float b=n1(x*3.+sin(v.y*7.+t)*1.2-t*.6); float e=smoothstep(0.,.04,v.x)*smoothstep(1.,.96,v.x)*(1.-smoothstep(w*.7,1.,y)); gl_FragColor=vec4(mix(lo,hi,b*.75)*(.35+.6*b)*e*k,.6*e*k); }` });
}
/** 내려앉는 하늘: 소용돌이치는 오로라의 둥근 판 */
function heaven(own: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { t: { value: 0 }, k: { value: 0 }, lo: { value: new THREE.Color(own ? 0x46f0a4 : 0xff4c3a) }, hi: { value: new THREE.Color(own ? 0x7a55f0 : 0xb03a90) } },
    vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float t,k; uniform vec3 lo,hi; varying vec2 v; ${NOISE} void main(){ float r=length(v); if(r>1.) discard; float w=atan(v.y,v.x); float q=w*3.+r*7.-t*1.6; float b=.5+.5*sin(q+1.2*sin(r*9.+t)); b*=.6+.5*sin(w*17.+r*5.+t*2.); float e=smoothstep(1.,.86,r); vec3 c=mix(lo,hi,.5+.5*sin(q*.5+r*4.)); vec2 g=floor(v*26.); float st=step(.965,h1(g.x*7.1+g.y*3.7))*(1.-smoothstep(.1,.4,length(fract(v*26.)-.5))); gl_FragColor=vec4((c*(.15+.95*max(b,0.))+vec3(st*.9))*e*k,.6*e*k); }` });
}

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class MusterFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<MusterFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState; private marks = new Map<string, { d: Decal; live: boolean }>();
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'muster'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), sign = () => new THREE.MeshBasicMaterial({ transparent: true, vertexColors: true, side: THREE.DoubleSide, fog: false }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const sheet = () => new THREE.PlaneGeometry(2, 2);
    const G = {
      murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.05)), teeth: k(teeth()), zone: k(fan(BEAM.arc, 28, 0.25, 0.6)), ray: k(fan(0.075, 6, 1, 0.45)), core: k(fan(0.026, 4, 1, 0.7)),
      sheet: k(new THREE.PlaneGeometry(1, 1, this.lite ? 26 : 48, 5).translate(0.5, 0.5, 0)), floor: k(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2)), wall: k(new THREE.CylinderGeometry(1, 1, 1, this.lite ? 10 : 18, 5, true, 0, TAU / 6 * 0.98).translate(0, 0.5, 0)), disc: k(new THREE.CircleGeometry(1, 40).rotateX(-PI / 2)),
      mist: many(sheet(), spray(), 320, 9), glow: many(soot(), flat(true), 380, 11), spark: many(streak(), flat(true), 640, 12), /* 계급장과 훈장은 뜻을 알리는 그림이라 난전에서도 접히지 않게 깊이를 적는다 (brawl.ts 는 깊이를 안 적는 것만 접는다) */ bar: many(chevron(), sign(), 150, 13), medal: many(medal(), sign(), 40, 14),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 200, 0), ice: many(icicle(), new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.1, emissive: 0x2f7f86, emissiveIntensity: 0.8, flatShading: true }), 70, 0),
    };
    G.rock.mesh.castShadow = G.ice.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }
  /** 바닥 표시: 짙은 그늘 위에 편의 테. 적의 것은 톱니를 하나 더 두른다. 넷째 층은 퍼지는 고리 */
  private ring(side: Side, p: { x: number; y: number }, r: number, c: number, shade = 0x120b08): Decal { const G = this.G; return layDecal(this.root, this.st, p, r, 0.16, [[G.murk, veil(shade)], [G.rim, light(this.hue(side, c), 0, 2.6)], [side === 'player' ? G.rim : G.teeth, light(this.hue(side, c), 0, 2.4)], [G.hoop, light(this.hue(side, c), 0, 2.6)]]); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number): void {
    V1.set(bx - ax, by - ay, bz - az); const l = V1.length(); if (l < 0.01) return; V1.multiplyScalar(1 / l); V4.crossVectors(EYE, V1); if (V4.lengthSq() < 1e-4) V4.set(0, 0, 1); V4.normalize(); V2.crossVectors(V1, V4); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); this.G.spark.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0): void { if (k > 0.02) this.G.mist.put(x, y, z, s, s * 0.88, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  private bar(x: number, y: number, z: number, s: number, c: number, turn = 0): void { this.G.bar.put(x, y, z, s, s, 1, LEAN, 0, turn, c); }
  /** 땅에 그은 고리 토막 */
  private arc(x: number, y: number, z: number, r: number, a: number, b: number, w: number, c: number, n = 8): void { for (let i = 0; i < n; i++) { const p = mix(a, b, i / n), q = mix(a, b, (i + 1.1) / n); this.seg(x + Math.cos(p) * r, y, z + Math.sin(p) * r, x + Math.cos(q) * r, y, z + Math.sin(q) * r, w, c); } }
  /** 흙먼지와 불티 */
  private burst(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, c: number, cold = false): void {
    if (t < 0 || t > 1) return; const e = 1 - (1 - C01(t / 0.8)) ** 3;
    for (let i = 0; i < n; i++) { const w = i * TAU / n + rnd(i + seed), d = R * (0.2 + 0.75 * e * (0.7 + 0.4 * rnd(i + 2))); this.puff(x + Math.cos(w) * d, y + 1 + 5 * t * rnd(i + 4), z + Math.sin(w) * d, R * (0.2 + 0.24 * e) * (0.7 + 0.6 * rnd(i)), 0.7 * (1 - S(0.12, 0.95, t)), cold ? (i % 2 ? ICY : 0xf4fbff) : i % 3 ? DUST : SOOT, i); }
    for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = R * (0.6 + 0.9 * rnd(i)), h = 20 * t * (1 + rnd(i + 3)) - 36 * t * t, s = (0.25 + 0.4 * rnd(i + 1)) * (1 - t); if (h > -1) this.G.rock.put(x + Math.cos(w) * sp * t, y + Math.max(0.2, h), z + Math.sin(w) * sp * t, s, s, s, t * 8 + i, i, 0, cold ? 0xcfeef6 : 0x6a5c48); }
    if (t < 0.45) for (let i = 0; i < n * 2; i++) { const w = i * 2.4 + seed, sp = R * (0.9 + 1.5 * rnd(i + seed)), u = 12 + 18 * rnd(i + 5), X = x + Math.cos(w) * sp * t, Y = y + 0.6 + u * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.06; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.5 * (1 - t / 0.45), i % 3 ? c : cold ? 0xffffff : HOT); }
    const b = 1 - S(0, 0.26, t); if (b > 0) { this.orb(x, y + 2, z, R * 0.95 * b, c); this.orb(x, y + 2, z, R * 0.42 * b, cold ? 0xffffff : HOT); }
  }

  update(a: ArenaState, real: number): void {
    this.a = a; const now = a.b.time; if (!this.kit && !a.musters.length && !a.heroes.some((h) => h.def.key === 'hagen' || h.def.key === 'ivar')) return;
    for (const s of this.shows.values()) s.live = false; for (const m of this.marks.values()) m.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.musters) { if (!this.shown(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.auras(a, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); } for (const [k, m] of this.marks) if (!m.live) { m.d.dispose(); this.marks.delete(k); }
  }
  /** 내 편 것이거나, 두 끝과 가운데 가운데 하나라도 보이는 곳 */
  private shown(p: Muster): boolean { if (inView(this.a, { ...p, to: undefined }) || p.kind === 'veil' && inView(this.a, p)) return true; const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Muster): Show {
    switch (p.kind) { case 'volley': return this.volley(p); case 'charge': return this.charge(p); case 'award': return this.award(p); case 'atten': return this.atten(p); case 'name': return this.name(p); case 'veil': return this.veil(p); case 'beam': return this.beam(p); case 'ice': return this.iceFall(p); case 'dome': return this.dome(p); }
  }
  /** 몸에 딸린 것: 머리 위의 계급장, 버티기의 고리, 오로라에 물든 빛 */
  private auras(a: ArenaState, real: number): void {
    const U = this.st.unit, now = a.b.time, mark = (key: string, make: () => Decal): Decal => { let m = this.marks.get(key); if (!m) this.marks.set(key, m = { d: make(), live: true }); m.live = true; return m.d; };
    for (const t of a.b.units) {
      if (t.hp <= 0) continue; const i = a.info.get(t.uid); if (!i || !i.rank && !i.salute && !i.dye) continue; const r = rankOf(a, t), s = i.salute, on = !!s && !s.used && now < s.until, wet = dyed(a, t); if (!r && !on && !wet && !(s?.used && now - s.used < 0.9) || !seen(a, 'player', t)) continue;
      const x = t.pos.x * U, z = t.pos.y * U, y = this.y(t.pos.x, t.pos.y), own = t.side === 'player', hero = i.kind === 'hero', top = y + (hero ? 18.6 : 8.4), c = own ? BRASS : FOE, R = (t.radius + 9) * U;
      if (r) { const q = i.rank!, pop = 1 + 0.9 * (1 - S(0, 0.35, now - q.at)), k = S(0, 0.6, q.until - now), g = hero ? 1.25 : 0.85; for (let j = 0; j < r; j++) this.bar(x, top + j * g * 0.85, z, g * pop * (0.35 + 0.65 * k), c); }
      if (on) { const d = mark(`s${t.uid}`, () => layDecal(this.root, this.st, t.pos, t.radius + 11, 0.15, [[this.G.murk, veil(0x1a1206)], [own ? this.G.rim : this.G.teeth, light(c, 0, 2.6)]])); d.move(t.pos); d.on(0, 0.4); d.on(1, 0.85, 1); if (hero || !this.lite) for (let j = 0; j < 4; j++) { const w = j * PI / 2 + real * 0.9; this.seg(x + Math.cos(w) * R, y + 0.6, z + Math.sin(w) * R, x + Math.cos(w) * R, y + 4.2, z + Math.sin(w) * R, 0.5, c); } }
      if (s?.used) { const e = now - s.used; if (e < 0.9) { this.orb(x, y + 5, z, 9 * (1 - S(0, 0.6, e)), c); this.arc(x, y + 1 + 9 * e, z, R * 1.1, 0, TAU, 1.1 * (1 - e / 0.9), own ? HOT : c, 14); } }
      if (wet) { const q = i.dye!, k = S(0, 0.5, q.until - now), m = own ? FOE : MINT, d = mark(`d${t.uid}`, () => layDecal(this.root, this.st, t.pos, t.radius + 8, 0.14, [[this.G.murk, light(m, 0, 1.6)], [own ? this.G.teeth : this.G.rim, light(m, 0, 2)]])); d.move(t.pos); d.on(0, 0.3 * k); d.on(1, 0.55 * k); const n = hero ? 5 : 3; for (let j = 0; j < n; j++) { const f = fr(real * 0.55 + j / n + rnd(t.uid)), w = f * 5 + j * TAU / n, h = hero ? 11 : 6; this.seg(x + Math.cos(w) * R * 0.75, y + 0.8 + h * f, z + Math.sin(w) * R * 0.75, x + Math.cos(w + 0.55) * R * 0.72, y + 0.8 + h * (f + 0.13), z + Math.sin(w + 0.55) * R * 0.72, 0.95 * Math.sin(PI * f) * k, j % 2 ? VIOLET : m); } this.orb(x, y + (hero ? 6 : 3), z, (hero ? 5 : 3) * k * (0.8 + 0.2 * Math.sin(real * 4 + t.uid)), own ? 0x7a2a22 : 0x1f7a58); }
    }
  }

  /* ───────────── 하겐 ───────────── */
  /** 집중 사격: 봉이 그린 호와, 가리킨 쪽으로 줄지어 떨어지는 포탄 셋 */
  private volley(p: Muster): Show {
    const U = this.st.unit, c = this.hue(p.side, BRASS), rings: Decal[] = [], C = Math.cos(p.dir), N = Math.sin(p.dir);
    return { live: true, draw: (now) => { const t = now - p.at, u = bodyOf(this.a, this.a.heroes[p.hero]), o = u && t < 0.1 ? u.pos : p.pos, x = o.x * U, z = o.y * U, y = this.y(o.x, o.y) + 3.5, lost = p.gone ? 1 - S(0, 0.3, now - p.gone) : 1;
      if (t > -0.12 && t < 0.35) { const f = S(-0.1, 0.06, t), k = 1 - S(0.02, 0.35, t), R = p.r * U; for (let j = 0; j < 4; j++) this.arc(x, y + j * 0.15, z, R * (0.95 - j * 0.13), p.dir - 1.15, p.dir - 1.15 + 2.3 * f, (1.9 - j * 0.35) * k, j ? c : HOT, 12); if (t > 0) this.orb(x + C * R * 0.6, y, z + N * R * 0.6, 7 * (1 - S(0, 0.25, t)), c); }
      p.falls.forEach((f, i) => { const D = (rings[i] ??= this.ring(p.side, f, f.r, BRASS)), s = now - f.at, X = f.x * U, Z = f.y * U, Y = this.y(f.x, f.y), R = f.r * U, k = (s < 0 ? S(-0.75, -0.4, s) : 1 - S(0.35, 0.9, s)) * lost; D.on(0, 0.5 * k); D.on(1, 0.75 * k, 1); D.on(2, 0.7 * k, s < 0 ? mix(0.1, 0.97, S(-0.45, 0, s)) : 0.97); D.on(3, s < 0 ? 0 : 0.85 * (1 - S(0, 0.35, s)) * lost, 0.2 + 0.85 * S(0, 0.22, s)); if (lost < 0.5) return;
        if (s < 0) { const v = 1 + s / 0.32; if (v > 0) { const h = 34 * (1 - v), bx = X - C * 12 * (1 - v), bz = Z - N * 12 * (1 - v); this.G.rock.put(bx, Y + h, bz, 0.8, 1.5, 0.8, 0.3, 0, 0, 0x5a5348); this.orb(bx, Y + h, bz, 3, c); this.seg(bx, Y + h, bz, bx - C * 3, Y + h + 8, bz - N * 3, 1.4, HOT); this.seg(bx - C * 2, Y + h + 6, bz - N * 2, bx - C * 5, Y + h + 14, bz - N * 5, 0.9, c); } } else this.burst(X, Y, Z, R * 0.85, s, this.lite ? 5 : 9, p.id + i, c); });
    }, dispose: () => rings.forEach((r) => r?.dispose()) };
  }
  /** 돌격 구령: 달려간 길의 먼지, 호각 소리의 물결, 부딪힌 자리 */
  private charge(p: Muster): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, BRASS), c = this.hue(p.side, BRASS), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), sx = p.to.x * U, sz = p.to.y * U, sy = this.y(p.to.x, p.to.y);
    return { live: true, draw: (now) => { const t = now - p.at, e = now - p.born, k = 1 - S(0.4, 1, t); d.on(0, 0.5 * k); d.on(1, 0.75 * k, 1); d.on(2, 0.7 * k, t < 0 ? mix(0.15, 0.97, S(-CHARGE.late, 0, t)) : 0.97); d.on(3, t < 0 ? 0 : 0.95 * (1 - S(0, 0.4, t)), 0.2 + 0.85 * S(0, 0.28, t));
      // 구령: 떠난 자리에서 퍼지는 소리의 물결 셋
      for (let j = 0; j < 3; j++) { const f = C01((e - j * 0.13) / 0.6); if (f <= 0 || f >= 1) continue; const r = CHARGE.r * U * f; this.arc(sx, sy + 1, sz, r, 0, TAU, 1.3 * (1 - f), j % 2 ? HOT : c, 26); }
      for (let i = 0; i < 8; i++) { const v = i / 8, f = C01((e - v * 0.25) / 0.7); if (f > 0 && f < 1) this.puff(mix(sx, x, v), mix(sy, y, v) + 1 + 2 * f, mix(sz, z, v), 2 + 3 * f, 0.6 * (1 - f), i % 2 ? DUST : 0xb09a78, i); }
      this.burst(x, y, z, R * 0.9, t, this.lite ? 6 : 12, p.id, c); if (t > 0 && t < 0.5) for (let i = 0; i < 6; i++) { const w = i / 6 * TAU + p.dir, r0 = R * 0.2, r1 = R * (0.4 + 0.6 * S(0, 0.2, t)); this.seg(x + Math.cos(w) * r0, y + 0.7, z + Math.sin(w) * r0, x + Math.cos(w) * r1, y + 0.7, z + Math.sin(w) * r1, 1.3 * (1 - t / 0.5), i % 2 ? c : HOT); }
      // 구령을 들은 이의 발밑에서 앞으로 밀려가는 갈매기 무늬
      const h = this.a.heroes[p.hero]; if (e < 1.5) for (const o of this.a.heroes) { const u = o.side === p.side ? bodyOf(this.a, o) : null; if (!u || !seen(this.a, 'player', u) || o !== h && Math.hypot(u.pos.x - p.to.x, u.pos.y - p.to.y) > CHARGE.r * 1.5) continue; const X = u.pos.x * U, Z = u.pos.y * U, Y = this.y(u.pos.x, u.pos.y); for (let j = 0; j < 3; j++) { const f = fr(e * 1.6 + j / 3); this.bar(X, Y + 2 + 12 * f, Z + 0.5, 1.5 * Math.sin(PI * f) * (1 - S(1, 1.5, e)), j % 2 ? HOT : c); } }
    }, dispose: () => d.dispose() };
  }
  /** 훈장 수여: 받는 이마다 훈장이 내려와 가슴 위에 걸리고, 놋쇠빛 조각이 흩어진다 */
  private award(p: Muster): Show {
    const U = this.st.unit, c = this.hue(p.side, BRASS);
    return { live: true, draw: (now) => { const t = now - p.born; if (t > 1.5) return; const giver = bodyOf(this.a, this.a.heroes[p.hero]);
      p.uids.forEach((id, i) => { const u = this.a.b.units.find((q) => q.uid === id); if (!u || u.hp <= 0) return; const e = t - i * 0.06; if (e < 0) return; const big = i ? 0.55 : 1, x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), h = (i ? 7 : 12) + 14 * (1 - S(0, 0.32, e)), k = S(0, 0.12, e) * (1 - S(1.0, 1.45, e));
        this.G.medal.put(x, y + h, z + 0.6, 2.7 * big * k, 2.7 * big * k, 1, LEAN, 0, 0.12 * Math.sin(e * 9) * (1 - S(0.3, 1.2, e)), p.side === 'player' ? 0xffd27a : 0xff8a70); this.orb(x, y + h - 1, z, 6 * big * k * (1 - 0.5 * S(0.32, 1, e)), c);
        if (e > 0.3) { const f = (e - 0.3) / 0.8; if (f < 1) { for (let j = 0; j < 8; j++) { const w = j / 8 * TAU + i; const r = 1 + 6 * big * f; this.seg(x + Math.cos(w) * r, y + h - 1 + Math.sin(w) * r * 0.7, z + 0.6, x + Math.cos(w) * (r + 1.6), y + h - 1 + Math.sin(w) * (r + 1.6) * 0.7, z + 0.6, 0.7 * (1 - f) * big, j % 2 ? HOT : c); } this.arc(x, y + 0.7, z, (2 + 5 * f) * big, 0, TAU, 0.9 * (1 - f), c, 12); } }
        if (giver && giver.uid !== id && e < 0.35) { const gx = giver.pos.x * U, gz = giver.pos.y * U, gy = this.y(giver.pos.x, giver.pos.y) + 9, v = e / 0.35; this.seg(mix(gx, x, v * 0.8), mix(gy, y + h, v * 0.8), mix(gz, z, v * 0.8), mix(gx, x, v), mix(gy, y + h, v), mix(gz, z, v), 1.2 * big, HOT); } });
    }, dispose: () => {} };
  }
  /** 전원 차렷: 구른 발에서 땅이 갈라지고, 둥글게 줄지은 빛기둥과 커다란 갈매기 셋이 일제히 솟는다 */
  private atten(p: Muster): Show {
    const U = this.st.unit, R = p.r * U, K = ATTEN.r * U, d = this.ring(p.side, p.pos, p.r, BRASS), foot = this.ring(p.side, p.pos, ATTEN.r, BRASS), c = this.hue(p.side, BRASS), n = this.lite ? 16 : 24;
    return { live: true, draw: (now, real) => { const t = now - p.at, f = S(-ATTEN.late, 0, t), k = 1 - S(1.1, 1.6, t), u = bodyOf(this.a, this.a.heroes[p.hero]), q = t < 0 && u ? u.pos : p.pos, x = q.x * U, z = q.y * U, y = this.y(q.x, q.y); d.move(q); foot.move(q);
      d.on(0, 0.3 * k); d.on(1, 0.75 * k, t < 0 ? 0.3 + 0.7 * f : 1); d.on(2, 0.5 * k, t < 0 ? 0.28 + 0.69 * f : 0.97); d.on(3, t < 0 ? 0 : 1 - S(0, 0.7, t), 0.15 + 0.85 * S(0, 0.5, t)); const g = 1 - S(0.35, 0.9, t); foot.on(0, 0.45 * g); foot.on(1, 0.8 * g, 1); foot.on(2, 0.7 * g, t < 0 ? mix(0.15, 0.97, f) : 0.97); foot.on(3, t < 0 ? 0 : 0.95 * (1 - S(0, 0.35, t)), 0.2 + 0.85 * S(0, 0.25, t));
      if (t < 0) { this.orb(x, y + 2, z, 6 * f, c); return; } this.burst(x, y, z, K * 0.8, t, this.lite ? 10 : 18, p.id, c);
      if (t < 0.9) for (let i = 0; i < 10; i++) { const w = i / 10 * TAU + 0.3 * rnd(i + p.id); let px = x, pz = z; for (let j = 1; j <= 4; j++) { if (j / 4 > S(0, 0.2, t) + 0.05) break; const r = K * 0.24 * j, ww = w + 0.2 * (rnd(i * 5 + j) - 0.5) * j, nx = x + Math.cos(ww) * r, nz = z + Math.sin(ww) * r; this.seg(px, y + 0.6, pz, nx, y + 0.6, nz, 1.3 * (1 - t / 0.9) * (1 - j * 0.14), j < 2 ? HOT : c); px = nx; pz = nz; } }
      // 둘레에 차렷 자세로 선 빛기둥
      for (let i = 0; i < n; i++) { const w = i / n * TAU, e = t - 0.12 - 0.012 * (i % 8), up = S(0, 0.22, e), h = 13 * up * (1 - 0.3 * S(0.9, 1.5, t)), X = x + Math.cos(w) * R * 0.96, Z = z + Math.sin(w) * R * 0.96, Y = this.y(X / U, Z / U); if (up <= 0) continue; this.seg(X, Y, Z, X, Y + h, Z, 2.2 * k, c); this.seg(X, Y, Z, X, Y + h * 0.8, Z, 0.9 * k, HOT); this.orb(X, Y + h, Z, 1.6 * k, HOT); }
      // 하겐 머리 위의 큰 계급장
      if (u) { const X = u.pos.x * U, Z = u.pos.y * U, Y = this.y(u.pos.x, u.pos.y); for (let j = 0; j < 3; j++) { const e = t - 0.18 - j * 0.12, s = S(0, 0.16, e); if (s > 0) this.bar(X, Y + 23.5 + j * 3.6, Z, (3.9 + 1.6 * (1 - S(0, 0.25, e))) * s * k, j === 2 ? HOT : c); } this.orb(X, Y + 27, Z, 11 * S(0.2, 0.4, t) * k * (0.85 + 0.15 * Math.sin(real * 6)), c); }
      for (const id of p.uids) { const v = this.a.b.units.find((b) => b.uid === id); if (!v || v.hp <= 0) continue; const X = v.pos.x * U, Z = v.pos.y * U, Y = this.y(v.pos.x, v.pos.y), b = S(0.05, 0.2, t) * (1 - S(0.6, 1.2, t)); if (b > 0.02) { this.seg(X, Y, Z, X, Y + 20, Z, 4.5 * b, c); this.orb(X, Y + 3, Z, 6 * b, HOT); } }
    }, dispose: () => { d.dispose(); foot.dispose(); } };
  }
  /** 끝까지 부르는 이름: 쓰러진 자리에서 인식표 하나가 떠오르고, 빛줄기가 하겐에게 돌아간다 */
  private name(p: Muster): Show {
    const U = this.st.unit, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), c = this.hue(p.side, BRASS);
    return { live: true, draw: (now) => { const t = now - p.born, k = S(0, 0.15, t) * (1 - S(1, 1.6, t)); if (k <= 0.01) return; this.bar(x, y + 4 + 7 * S(0, 1, t), z, 1.9 * k, HOT); this.orb(x, y + 4 + 7 * S(0, 1, t), z, 4.5 * k, c); this.arc(x, y + 0.7, z, 2 + 5 * t, 0, TAU, 0.9 * k, c, 12);
      const u = bodyOf(this.a, this.a.heroes[p.hero]); if (u && t < 0.9) { const X = u.pos.x * U, Z = u.pos.y * U, Y = this.y(u.pos.x, u.pos.y) + 7, v = S(0.2, 0.9, t), at = (q: number): [number, number, number] => [mix(x, X, q), mix(y + 5, Y, q) + 5 * Math.sin(PI * q), mix(z, Z, q)]; for (let j = 0; j < 5; j++) { const q = v - j * 0.05; if (q > 0.01) this.seg(...at(q), ...at(Math.max(0, q - 0.06)), 1.1 * (1 - j / 5), j ? c : HOT); } }
    }, dispose: () => {} };
  }

  /* ───────────── 이바르 ───────────── */
  /** 장막에 막 닿은 이에게 튀는 빛 */
  private struck(p: Muster, now: number, c: number): void {
    const U = this.st.unit; for (const m of p.met) { const e = now - m.at; if (e < 0 || e > 0.45) continue; const u = this.a.b.units.find((q) => q.uid === m.uid); if (!u || !seen(this.a, 'player', u)) continue; const x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), k = 1 - e / 0.45; this.orb(x, y + 5, z, 8 * k, c); for (let i = 0; i < 8; i++) { const w = i / 8 * TAU + m.uid, r = 2 + 9 * e; this.seg(x + Math.cos(w) * r, y + 4 + 3 * Math.sin(i * 2.1), z + Math.sin(w) * r, x + Math.cos(w) * (r + 2), y + 4.5 + 3 * Math.sin(i * 2.1), z + Math.sin(w) * (r + 2), 0.8 * k, i % 2 ? PALE : c); } }
  }
  /** 두 끝을 잇는 땅의 금. 적의 것에는 톱니가 난다 */
  private sill(a: Vec2, b: Vec2, side: Side, k: number, real: number, c: number): void {
    const U = this.st.unit, n = 14, l = Math.hypot(b.x - a.x, b.y - a.y) || 1, px = -(b.y - a.y) / l, py = (b.x - a.x) / l; for (let i = 0; i < n; i++) { const at = (v: number, off = 0): [number, number, number] => { const X = mix(a.x, b.x, v) + px * off, Y = mix(a.y, b.y, v) + py * off; return [X * U, this.y(X, Y) + 0.6, Y * U]; }; for (const s of [1, -1]) { this.seg(...at(i / n, s * VEIL.wide), ...at((i + 1.05) / n, s * VEIL.wide), 0.7 * k, c); if (side === 'enemy') this.seg(...at((i + 0.5) / n, s * VEIL.wide), ...at((i + 0.5) / n, s * (VEIL.wide + 13)), 0.9 * k, c); } if (i % 2) { const q = at((i + 0.5) / n); this.orb(q[0], q[1] + 0.6, q[2], 4.5 * k * (0.75 + 0.25 * Math.sin(real * 3 + i)), c); } }
  }
  /** 오로라 장막: 가운데서 두 끝으로 펼쳐지며 솟아 일렁인다 */
  private veil(p: Muster): Show {
    const U = this.st.unit, own = p.side === 'player', c = own ? MINT : FOE, L = Math.hypot(p.to.x - p.pos.x, p.to.y - p.pos.y) * U, mid = { x: (p.pos.x + p.to.x) / 2, y: (p.pos.y + p.to.y) / 2 }, w = Math.atan2(p.to.y - p.pos.y, p.to.x - p.pos.x), layers = [0, 1, 2].slice(this.lite ? 1 : 0).map((i) => { const m = aurora(own, [1.8, 2.6, 3.2][i], L * 0.16, p.id * 1.7 + i * 5.3), o = new THREE.Mesh(this.G.sheet, m); o.frustumCulled = false; o.renderOrder = 8 + i; o.rotation.y = -w; this.root.add(o); return { o, m, i }; }), wet = pool(own, L * 0.16), floor = new THREE.Mesh(this.G.floor, wet); floor.frustumCulled = false; floor.renderOrder = 7; floor.rotation.y = -w; this.root.add(floor);
    return { live: true, draw: (now, real) => { const t = now - p.at, end = now - (p.gone || p.until), f = S(-VEIL.late, 0.1, t), k = f * (1 - S(-0.2, 0.7, end)), span = 0.15 + 0.85 * f, y = this.y(mid.x, mid.y);
      for (const { o, m, i } of layers) { const l = L * span; o.visible = k > 0.01; o.scale.set(l, [25, 20, 16][i] * (0.3 + 0.7 * f) * (1 + 0.35 * S(0, 0.7, end)), 1); const off = (i - 1) * 1.5; o.position.set(mid.x * U - Math.cos(w) * l / 2 - Math.sin(w) * off, y - 0.4, mid.y * U - Math.sin(w) * l / 2 + Math.cos(w) * off); m.uniforms.t.value = real + i * 7; m.uniforms.k.value = k * (i === 1 ? 1 : 0.7); }
      floor.visible = k > 0.01; floor.position.set(mid.x * U, y + 0.35, mid.y * U); floor.scale.set(L * span, 1, VEIL.wide * 3 * U); wet.uniforms.t.value = real; wet.uniforms.k.value = k;
      const s = (1 - span) / 2; this.sill({ x: mix(p.pos.x, p.to.x, s), y: mix(p.pos.y, p.to.y, s) }, { x: mix(p.to.x, p.pos.x, s), y: mix(p.to.y, p.pos.y, s) }, p.side, k, real, c);
      const n = this.lite ? 6 : 12; for (let i = 0; i < n; i++) { const g = fr(real * (0.18 + 0.1 * rnd(i)) + rnd(i + p.id)), v = rnd(i * 3 + 1), X = mix(p.pos.x, p.to.x, v) * U, Z = mix(p.pos.y, p.to.y, v) * U; this.orb(X + 2 * Math.sin(real + i), y + 1 + 17 * g, Z, 0.9 * Math.sin(PI * g) * k, i % 3 ? c : VIOLET); } this.struck(p, now, c);
    }, dispose: () => { floor.removeFromParent(); wet.dispose(); for (const { o, m } of layers) { o.removeFromParent(); m.dispose(); } } };
  }
  /** 등대 불빛: 부채꼴 자리를 옅게 깔고, 굵은 빛줄기가 한쪽 끝에서 다른 끝까지 돈다 */
  private beam(p: Muster): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, own = p.side === 'player', c = own ? 0x9fffd8 : FOE, d = layDecal(this.root, this.st, p.pos, p.r, 0.17, [[G.zone, light(c, 0, 0.9)], [G.ray, light(c, 0, 1.5)], [G.core, light(own ? 0xe8fff4 : 0xffc0b0, 0, 1.4)]]);
    return { live: true, draw: (now, real) => { const t = now - p.at, u = bodyOf(this.a, this.a.heroes[p.hero]), q = u && !p.gone && now < p.until ? u.pos : p.pos, x = q.x * U, z = q.y * U, y = this.y(q.x, q.y), end = now - (p.gone || p.until), k = 1 - S(0, 0.28, end), w = beamAt(p, now), f = S(-BEAM.late, 0, t); d.move(q);
      d.on(0, 0.5 * f * k, 1, p.dir); d.on(1, (t < 0 ? 0.35 * f : 0.95) * k, 1, w); d.on(2, t < 0 ? 0 : 0.85 * k, 1, w); if (k <= 0.02) return;
      for (const s of [1, -1]) { const a0 = p.dir + s * BEAM.arc; this.seg(x + Math.cos(a0) * R * 0.12, y + 0.7, z + Math.sin(a0) * R * 0.12, x + Math.cos(a0) * R, y + 0.7, z + Math.sin(a0) * R, 0.55 * f * k, c); } this.arc(x, y + 0.7, z, R, p.dir - BEAM.arc, p.dir + BEAM.arc, 0.6 * f * k, c, 16); if (!own) for (let i = 0; i <= 10; i++) { const a0 = p.dir + BEAM.arc * (i / 5 - 1); this.seg(x + Math.cos(a0) * R, y + 0.7, z + Math.sin(a0) * R, x + Math.cos(a0) * R * 0.93, y + 0.7, z + Math.sin(a0) * R * 0.93, 0.9 * f * k, c); }
      const C = Math.cos(w), N = Math.sin(w), hx = x + C * 8, hz = z + N * 8, hy = y + 8.2; this.orb(hx, hy, hz, (t < 0 ? 2.4 * f : 3.6 + 0.4 * Math.sin(real * 30)) * k, own ? PALE : c); if (t < 0) return;
      // 총끝에서 땅으로 퍼지는 빛기둥: 겹친 줄기 다섯
      for (let i = -2; i <= 2; i++) { const a0 = w + i * 0.026, e = R * (1 - 0.03 * Math.abs(i)); this.seg(hx, hy, hz, x + Math.cos(a0) * e, y + 1.2, z + Math.sin(a0) * e, (i ? 1.5 : 2.2) * k, i ? c : own ? 0xf4fff9 : 0xffd0c4); } this.orb(x + C * R * 0.96, y + 1.5, z + N * R * 0.96, 8 * k, c);
      const n = this.lite ? 5 : 11; for (let i = 0; i < n; i++) { const v = fr(rnd(i + p.id) + real * 0.6), r = mix(10, R, v); this.orb(x + C * r + 2 * Math.sin(i * 3 + real * 2), y + mix(8, 2, v) + 1.5 * Math.sin(i + real * 3), z + N * r, 0.8 * k, own ? PALE : c); }
      for (const id of p.uids) { const v = this.a.b.units.find((b) => b.uid === id); if (!v || v.hp <= 0 || !seen(this.a, 'player', v)) continue; const X = v.pos.x * U, Z = v.pos.y * U, Y = this.y(v.pos.x, v.pos.y); this.orb(X, Y + 5, Z, 4 * k, c); }
    }, dispose: () => d.dispose() };
  }
  /** 고드름: 떨어질 자리의 테가 조여들고, 얼음이 내리꽂혀 잠깐 서 있다가 부서진다 */
  private iceFall(p: Muster): Show {
    const U = this.st.unit, c = this.hue(p.side, ICY), d = this.ring(p.side, p.pos, p.r, ICY), rings: Decal[] = [];
    return { live: true, draw: (now) => { const t = now - p.born, lost = p.gone ? 1 - S(0, 0.3, now - p.gone) : 1, K = S(0, 0.15, t) * (1 - S(ICE.late, ICE.late + 0.6, t)) * lost; d.on(0, 0.2 * K); d.on(1, 0.5 * K, 1); d.on(2, 0.35 * K, 0.97); d.on(3, 0.5 * K * (1 - S(0.05, 0.5, t)), 0.2 + 0.8 * S(0, 0.45, t));
      const H = bodyOf(this.a, this.a.heroes[p.hero]); if (H && t < 0.5) { const f = S(0.1, 0.5, t), X = H.pos.x * U, Z = H.pos.y * U, Y = this.y(H.pos.x, H.pos.y) + 11; if (f > 0) { this.seg(X, Y + 30 * f, Z, X, Y + 30 * f - 6, Z, 1.5 * (1 - f), c); this.orb(X, Y + 30 * f, Z, 4 * (1 - f * 0.5), c); } }
      p.falls.forEach((f, i) => { const D = (rings[i] ??= this.ring(p.side, f, f.r, ICY)), s = now - f.at, X = f.x * U, Z = f.y * U, Y = this.y(f.x, f.y), R = f.r * U, k = (s < 0 ? S(-0.5, -0.3, s) : 1 - S(0.35, 0.8, s)) * lost; D.on(0, 0.4 * k); D.on(1, 0.75 * k, 1); D.on(2, 0.7 * k, s < 0 ? mix(0.1, 0.97, S(-0.45, 0, s)) : 0.97); D.on(3, s < 0 ? 0 : 0.8 * (1 - S(0, 0.32, s)) * lost, 0.2 + 0.85 * S(0, 0.2, s)); if (lost < 0.5) return; const lean = 0.18 * (rnd(i + p.id) - 0.5);
        if (s < 0) { const v = 1 + s / 0.24; if (v > 0) { const h = 38 * (1 - v); this.G.ice.put(X + lean * h, Y + h, Z, 5.5, 9.5, 5.5, 0, i, -lean, 0xd4f4ff); this.seg(X + lean * h, Y + h + 6, Z, X + lean * (h + 14), Y + h + 18, Z, 1.6, c); } }
        else { const q = 1 - S(0.4, 0.75, s); if (q > 0) { this.G.ice.put(X, Y - 1.6 - 3 * (1 - q), Z, 5.5, 9.5, 5.5, 0, i, -lean * 1.6, 0xd4f4ff); for (let j = 0; j < 3; j++) { const w = j * 2.1 + i; this.G.ice.put(X + Math.cos(w) * 2.6, Y - 0.8, Z + Math.sin(w) * 2.6, 2.6, 4.2 * q, 2.6, 0.35 * Math.sin(w), 0, -0.35 * Math.cos(w), 0xbfeaff); } } this.burst(X, Y, Z, R * 0.8, s, this.lite ? 4 : 7, p.id + i, c, true); } });
    }, dispose: () => { d.dispose(); rings.forEach((r) => r?.dispose()); } };
  }
  /** 하늘이 내려앉는 밤: 여섯 장막이 둘레를 닫고, 머리 위에서 돌던 오로라의 하늘이 끝에 땅까지 내려앉는다 */
  private dome(p: Muster): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, own = p.side === 'player', c = own ? MINT : FOE, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), d = this.ring(p.side, p.pos, p.r, MINT), sky = heaven(own), roof = new THREE.Mesh(G.disc, sky); roof.frustumCulled = false; roof.renderOrder = 10; this.root.add(roof);
    const walls = Array.from({ length: 6 }, (_, i) => { const m = aurora(own, 1.6, 11, i * 3.7 + p.id), o = new THREE.Mesh(G.wall, m); o.frustumCulled = false; o.renderOrder = 8; o.rotation.y = i / 6 * TAU; this.root.add(o); return { o, m, i }; });
    return { live: true, draw: (now, real) => { const t = now - p.at, end = now - (p.gone || p.until), f = S(-DOME.late, 0, t), k = f * (1 - S(0, 0.45, end)), fell = !p.gone && end >= -0.05 ? end + 0.02 : -1, T = p.until - p.at;
      d.on(0, 0.75 * k); d.on(1, 0.9 * k, 1); d.on(2, 0.7 * k, t < 0 ? mix(0.15, 0.96, f) : 0.96); d.on(3, fell >= 0 ? 1 - S(0, 0.6, fell) : t < 0 ? 0 : 0.35 * k * (1 - fr(t)), fell >= 0 ? 0.1 + 0.95 * S(0, 0.35, fell) : 0.2 + 0.76 * fr(t));
      for (const { o, m, i } of walls) { const g = S(-DOME.late + i * 0.07, -0.1 + i * 0.03, t), q = g * k; o.visible = q > 0.01; o.position.set(x, y - 0.4, z); o.scale.set(R, 22 * g * (1 + 0.4 * S(0, 0.45, end)), R); m.uniforms.t.value = real + i * 3; m.uniforms.k.value = q; }
      const drop = S(T - 0.55, T, t) ** 2, h = mix(24, 1.2, drop), open = S(-0.1, 0.6, t); roof.visible = k > 0.01 && open > 0.01; roof.position.set(x, y + h, z); roof.scale.setScalar(R * (0.55 + 0.45 * Math.max(drop, 0.35 * open)) * Math.max(0.01, open)); sky.uniforms.t.value = real; sky.uniforms.k.value = (0.42 + 0.58 * drop) * open * (fell >= 0 ? 1 - S(0.05, 0.4, fell) : 1) * (p.gone ? k : 1);
      const n = this.lite ? 10 : 22; for (let i = 0; i < n; i++) { const g = fr(real * (0.25 + 0.15 * rnd(i)) + rnd(i + 3)), w = i * 2.4 + p.id, r = R * Math.sqrt(rnd(i + 8)) * 0.92; this.seg(x + Math.cos(w) * r, y + 22 * (1 - g), z + Math.sin(w) * r, x + Math.cos(w) * r, y + 22 * (1 - g) + 1.6, z + Math.sin(w) * r, 0.5 * Math.sin(PI * g) * k, i % 3 ? c : VIOLET); }
      if (t > 0 && fell < 0) { const s = fr(t / DOME.every); this.arc(x, y + 0.8, z, R * (0.25 + 0.65 * s), real, real + TAU, 0.8 * (1 - s) * k, i2(t) ? VIOLET : c, 20); }
      this.struck(p, now, own ? ICY : FOE); if (fell >= 0) { this.burst(x, y, z, R * 0.85, fell, this.lite ? 14 : 26, p.id, c, true); if (fell < 0.7) for (let i = 0; i < 16; i++) { const w = i / 16 * TAU, r = R * (0.3 + 0.7 * S(0, 0.3, fell)); this.seg(x + Math.cos(w) * r * 0.5, y + 1, z + Math.sin(w) * r * 0.5, x + Math.cos(w) * r, y + 1, z + Math.sin(w) * r, 2 * (1 - fell / 0.7), i % 2 ? PALE : i % 4 ? c : VIOLET); } }
    }, dispose: () => { d.dispose(); roof.removeFromParent(); sky.dispose(); for (const { o, m } of walls) { o.removeFromParent(); m.dispose(); } } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const m of this.marks.values()) m.d.dispose(); this.marks.clear(); for (const g of this.own) g.dispose(); this.own = []; this.crowds = []; this.root.removeFromParent(); this.kit = null; }
}
const i2 = (t: number): boolean => Math.floor(t / DOME.every) % 2 === 1;
