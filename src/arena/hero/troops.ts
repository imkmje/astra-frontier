/**
 * 병사 떼. 한 종을 한 번에 그린다: 뼈 움직임을 미리 표(그림)로 구워 두고, 병사마다 '몇 번째 장면인가' 만 넘겨 그림 장치가 직접 자세를 잡게 한다.
 * 수십 명이 저마다 다른 걸음과 공격을 해도 부담이 거의 늘지 않는다.
 */
import { boneMarks, dimShadow } from '../coarse';
import * as THREE from 'three';
import type { UnitState } from '../../engine/types';
import type { MotionSet } from '../../render3d/bodyMotion';
import { Actor, type Place } from './actor';
import { figureOf, type Rig } from './rig';
import { order } from './smith';
import { SOLDIERS } from './soldiers';

type Ref = [string, number, number];
type Pack = Record<string, Record<'pos' | 'nor' | 'col' | 'srf' | 'si' | 'sw' | 'ix', Ref>>;
export interface TroopData { head: Pack; get(r: Ref): Uint8Array }
export function readTroops(buf: ArrayBuffer): TroopData {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Pack, T = { Uint8Array, Uint16Array, Int16Array, Int8Array } as unknown as Record<string, new (b: ArrayBuffer, o: number, l: number) => Uint8Array>;
  return { head, get: (r) => new T[r[0]](buf, 4 + n + r[1], r[2]) };
}
let data: Promise<TroopData> | null = null;
export const loadTroops = (url = `${import.meta.env.BASE_URL}assets3d/arena/troops.bin`): Promise<TroopData> => (data ??= fetch(url).then((r) => { if (!r.ok) throw new Error(`troops ${r.status}`); return r.arrayBuffer(); }).then(readTroops).catch((e) => { data = null; throw e; }));

const FPS = 30, MAX = 48;
interface Span { from: number; n: number; sec: number; loop: boolean }
export interface Reel { tex: THREE.DataTexture; frames: number; bones: number; idle: Span; run: Span; atk: Span; dead: Span; /** 공격 장면에서 맞는 순간 */ hit: number }

/** 영웅 배우를 빌려 한 종의 모든 장면을 뼈 표로 굽는다 */
export function bakeReel(R: Rig, id: string): Reel {
  const D = SOLDIERS[id], fig = figureOf(R, D.frame), a = new Actor(R, { fig, geo: new THREE.BufferGeometry(), mats: () => [new THREE.MeshBasicMaterial()], tris: 0 }, D.moves), B = fig.names.length, rows: Float32Array[] = [], m = new THREE.Matrix4(), g = new THREE.Matrix4();
  const at: Place = { x: 0, y: 0, z: 0, yaw: -Math.PI / 2, pitch: 0, roll: 0, tall: 1.83 }, dt = 1 / FPS; let t = 0;
  const snap = () => { const r = new Float32Array(B * 12); g.makeTranslation(-at.x, 0, -at.z); for (let i = 0; i < B; i++) { m.multiplyMatrices(a.doll.bones[i].matrixWorld, fig.inv[i]).premultiply(g); const e = m.elements; for (let k = 0; k < 3; k++) for (let c = 0; c < 4; c++) r[i * 12 + k * 4 + c] = e[c * 4 + k]; } rows.push(r); };
  const u = { uid: 1, cooldown: 9, recoil: 0, targetUid: null as number | null, cast: null }, step = (o = {}, w: unknown = u) => { t += dt; a.update(w as UnitState | null, at, t, t, o); };
  const span = (n: number, sec: number, loop: boolean, f: (i: number) => void): Span => { const from = rows.length; for (let i = 0; i < n; i++) { f(i); snap(); } return { from, n, sec, loop }; };
  // 서 있기: 되풀이되는 한 바퀴
  const is = R.clips.get(D.moves.idle)!.sec, ni = Math.round(is * FPS); t = 0; for (let i = 0; i < ni; i++) step(); const idle = span(ni, is, true, () => step());
  // 달리기: 걸음 한 바퀴
  const nr = 24, sp = 3.4, dx = D.moves.stride / nr; for (let i = 0; i < nr * 2; i++) { t += dx / sp; at.z += dx; a.update(u as unknown as UnitState, at, t, t); } const run = span(nr, 1, true, () => { t += dx / sp; at.z += dx; a.update(u as unknown as UnitState, at, t, t); });
  // 공격: 무기를 들 때부터 거둘 때까지
  const A = D.moves.attacks[0], len = A.keys[A.keys.length - 1][0]; for (let i = 0; i < 40; i++) step(); u.targetUid = 9; u.cooldown = A.hit!; const atk = span(Math.ceil(len * FPS) + 1, len, false, () => { u.cooldown = Math.max(0, u.cooldown - dt); u.recoil = Math.max(0, u.recoil - dt * 4); if (u.cooldown <= 0 && !u.targetUid) u.cooldown = 9; if (u.cooldown <= 1e-6 && u.targetUid) { u.recoil = 1; u.cooldown = 9; u.targetUid = null; } step(); });
  for (let i = 0; i < 40; i++) step(); const dead = span(Math.round(2.2 * FPS), 2.2, false, (i) => step({ dead: i / FPS + 0.001 }, null));
  a.dispose(); const W = B * 3, H = rows.length, buf = new Float32Array(W * H * 4); rows.forEach((r, i) => buf.set(r, i * W * 4)); const tex = new THREE.DataTexture(buf, W, H, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  return { tex, frames: H, bones: B, idle, run, atk, dead, hit: A.hit! };
}

const SKIN = /* glsl */`
attribute vec2 sIdx, sWgt; attribute vec4 iPose, iMisc; uniform highp sampler2D uBones;
mat4 rowAt(int b,int f){ vec4 a=texelFetch(uBones,ivec2(b*3,f),0),c=texelFetch(uBones,ivec2(b*3+1,f),0),d=texelFetch(uBones,ivec2(b*3+2,f),0); return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.); }
mat4 boneOf(int b,vec4 p,float w){ mat4 m=rowAt(b,int(p.x))*(1.-p.z)+rowAt(b,int(p.y))*p.z; return w>.001?m*(1.-w)+rowAt(b,int(p.w))*w:m; }
mat4 poseAt(vec4 p,float w){ mat4 m=boneOf(int(sIdx.x+.5),p,w); return sWgt.y>.02?m*sWgt.x+boneOf(int(sIdx.y+.5),p,w)*sWgt.y:m; }
mat4 poseNow(){ return poseAt(iPose,iMisc.x); }`;
/** 그림자 지도를 그린 때의 자세와 자리로 돌아가 그늘을 읽는다: 지도는 두 장면에 한 번만 그리므로, 휘두르는 팔이 제 그늘에 한 장면씩 걸려 깜빡이지 않게 (paint.ts 의 SHADE_AT 과 같은 까닭) */
const TROOP_SHADE = `#ifdef USE_SHADOWMAP
vec4 nowAt=worldPosition;
if(uStale>.5){ vec3 v=(poseAt(iOldPose,iOldAt.w)*vec4(position,1.)).xyz*length(instanceMatrix[0].xyz); v+=2.*cross(iOldTurn.xyz,cross(iOldTurn.xyz,v)+iOldTurn.w*v); worldPosition=modelMatrix*vec4(v+iOldAt.xyz,1.); }
#include <shadowmap_vertex>
worldPosition=nowAt;
#else
#include <shadowmap_vertex>
#endif`;
const MELT = 'float hq(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); } float nq(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hq(i),hq(i+vec3(1,0,0)),f.x),mix(hq(i+vec3(0,1,0)),hq(i+vec3(1,1,0)),f.x),f.y),mix(mix(hq(i+vec3(0,0,1)),hq(i+vec3(1,0,1)),f.x),mix(hq(i+vec3(0,1,1)),hq(i+vec3(1,1,1)),f.x),f.y),f.z); }';

/** 한 장면의 모습: 움직임 표의 자리[앞, 뒤, 섞기, 이전 동작] · 선 자리[x, y, z, 이전 동작이 남은 만큼] · 돌아선 방향 */
interface Stance { pose: THREE.Vector4; at: THREE.Vector4; turn: THREE.Quaternion }
const stance = (): Stance => ({ pose: new THREE.Vector4(), at: new THREE.Vector4(), turn: new THREE.Quaternion() }), keep = (a: Stance, b: Stance): void => { a.pose.copy(b.pose); a.at.copy(b.at); a.turn.copy(b.turn); };
interface Man { id: string; at: Place; x: number; z: number; t: number; speed: number; phase: number; rec: number; hitAt: number; key: string; frame: number; prev: number; mix: number; seed: number; /** 지난 장면의 모습 · 그림자 지도를 그린 때의 모습 */ was: Stance; ink: Stance }
class Squad {
  mesh: THREE.InstancedMesh; n = 0; private pose = new Float32Array(MAX * 4); private misc = new Float32Array(MAX * 4); private old = { iOldPose: new Float32Array(MAX * 4), iOldAt: new Float32Array(MAX * 4), iOldTurn: new Float32Array(MAX * 4) }; private stale = { value: 0 }; /** 지난 장면에 그림자 지도를 그렸나 */ inked = false;
  constructor(D: TroopData, id: string, readonly reel: Reel, rim: number) {
    const h = D.head[id], g = new THREE.BufferGeometry(), P = D.get(h.pos), f = new Float32Array(P.length); for (let i = 0; i < P.length; i++) f[i] = P[i] / 12000;
    g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(D.get(h.nor), 3, true)); g.setAttribute('sCol', new THREE.BufferAttribute(D.get(h.col), 4, true)); g.setAttribute('sSrf', new THREE.BufferAttribute(D.get(h.srf), 2, true)); g.setAttribute('sIdx', new THREE.BufferAttribute(D.get(h.si), 2)); g.setAttribute('sWgt', new THREE.BufferAttribute(D.get(h.sw), 2, true)); g.setIndex(new THREE.BufferAttribute(D.get(h.ix), 1));
    g.setAttribute('iPose', new THREE.InstancedBufferAttribute(this.pose, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iMisc', new THREE.InstancedBufferAttribute(this.misc, 4).setUsage(THREE.DynamicDrawUsage)); for (const [n, a] of Object.entries(this.old)) g.setAttribute(n, new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage));
    const uni = { uBones: { value: reel.tex }, uRim: { value: new THREE.Color(rim) }, uStale: this.stale }, mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SKIN}\nattribute vec4 sCol; attribute vec2 sSrf; varying vec4 vCol; varying vec3 vSrf, vRest; attribute vec4 iOldPose, iOldAt, iOldTurn; uniform float uStale;`).replace('#include <shadowmap_vertex>', TROOP_SHADE).replace('#include <beginnormal_vertex>', 'mat4 sM=poseNow(); vec3 objectNormal=normalize(mat3(sM)*normal);').replace('#include <begin_vertex>', 'vec3 transformed=(sM*vec4(position,1.)).xyz; vCol=vec4(sCol.rgb*sCol.rgb,sCol.a*5.1); vSrf=vec3(sSrf,iMisc.y); vRest=position; vMelt=iMisc.z;').replace('varying vec4 vCol;', 'varying vec4 vCol; varying float vMelt;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vCol; varying vec3 vSrf, vRest; varying float vMelt; uniform vec3 uRim; ${MELT}`)
        .replace('#include <color_fragment>', 'float edge=0.; if(vMelt>0.){ float q=nq(vRest*14.)*.65+nq(vRest*31.)*.35; if(q<vMelt*1.05-.05) discard; edge=smoothstep(vMelt+.08,vMelt-.02,q); } float grit=nq(vRest*vec3(70.,34.,70.)); diffuseColor.rgb=vCol.rgb*mix(.82,1.1,grit)*(1.-min(1.,vCol.a));')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vSrf.x+(grit-.5)*.22,.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSrf.y;')
        .replace('#include <emissivemap_fragment>', '{ float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.); totalEmissiveRadiance+=vCol.rgb*vCol.a+uRim*(fr*.2+edge*2.4)+vec3(1.,.95,.86)*vSrf.z*(.25+fr); }');
    };
    dep.onBeforeCompile = (s) => { Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SKIN}`).replace('#include <begin_vertex>', 'vec3 transformed=(poseNow()*vec4(position,1.)).xyz;'); };
    mat.customProgramCacheKey = () => 'arena-troop'; dep.customProgramCacheKey = () => 'arena-troop-depth';
    this.mesh = new THREE.InstancedMesh(g, mat, MAX); this.mesh.customDepthMaterial = dep; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.onBeforeShadow = () => { this.inked = true; this.stale.value = 0; };
    dimShadow(this.mesh, 0.012, [[boneMarks(g.attributes.sIdx as THREE.BufferAttribute, g.attributes.sWgt as THREE.BufferAttribute), 0.04]]);
  }
  put(m: THREE.Matrix4, p: [number, number, number, number], q: [number, number, number, number], o: Stance): void { if (this.n >= MAX) return; this.mesh.setMatrixAt(this.n, m); this.pose.set(p, this.n * 4); this.misc.set(q, this.n * 4); o.pose.toArray(this.old.iOldPose, this.n * 4); o.at.toArray(this.old.iOldAt, this.n * 4); o.turn.toArray(this.old.iOldTurn, this.n * 4); this.n++; }
  flush(): void { const g = this.mesh.geometry; this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = g.attributes.iPose.needsUpdate = g.attributes.iMisc.needsUpdate = true; for (const n in this.old) g.attributes[n].needsUpdate = true; } this.n = 0; this.inked = false; this.stale.value = 1; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.customDepthMaterial!.dispose(); this.mesh.dispose(); }
}
const reels = new Map<string, Reel>(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), ease = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** 병사의 움직임 표를 일꾼에게 맡겨 둔다. 일꾼이 못 구우면 Troops 가 직접 굽는다 */
export const reelsReady = (): Promise<unknown> => Promise.all(Object.keys(SOLDIERS).map(async (id) => {
  if (reels.has(id)) return; const f = (await order({ kind: 'reel', id, fine: 1, error: 0 }))?.film; if (!f || reels.has(id)) return;
  const { rows, ...r } = f, tex = new THREE.DataTexture(rows, r.bones * 3, r.frames, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; reels.set(id, { ...r, tex });
}));

export class Troops {
  private squads = new Map<string, Squad>(); private men = new Map<number, Man>();
  constructor(R: Rig, D: TroopData) { for (const id of Object.keys(SOLDIERS)) { let r = reels.get(id); if (!r) reels.set(id, r = bakeReel(R, id)); this.squads.set(id, new Squad(D, id, r, id === 'cha_wraith' ? 0xa56bff : id.startsWith('ug_') ? 0xff5a3c : 0x58b7ff)); } }
  enter(scene: THREE.Scene): void { for (const s of this.squads.values()) scene.add(s.mesh); }
  /** 구간 안의 초 → 앞 장면, 뒤 장면, 섞기 */
  private film(s: Span, sec: number): [number, number, number] { const f = s.loop ? (((sec / s.sec) % 1) + 1) % 1 * s.n : Math.min(s.n - 1, Math.max(0, sec / s.sec * (s.n - 1))), i = Math.floor(f); return [s.from + i, s.from + (s.loop ? (i + 1) % s.n : Math.min(s.n - 1, i + 1)), f - i]; }
  readonly hooks: Partial<MotionSet> = {
    owns: (id) => id in SOLDIERS,
    tallOf: (id) => SOLDIERS[id].tall,
    place: (u, at, _now, t) => {
      const D = SOLDIERS[u.defId], q = this.squads.get(u.defId)!, R = q.reel, k = D.tall / 1.83; let c = this.men.get(u.uid);
      if (!c) this.men.set(u.uid, c = { id: u.defId, at: { ...at, tall: D.tall }, x: at.x, z: at.z, t, speed: 0, phase: (u.uid * 0.37) % 1, rec: u.recoil, hitAt: -9, key: '', frame: R.idle.from, prev: R.idle.from, mix: -9, seed: (u.uid * 7.31) % 5, was: stance(), ink: stance() });
      const dt = Math.min(0.1, Math.max(0, t - c.t)), d = Math.hypot(at.x - c.x, at.z - c.z); if (dt > 0) c.speed += (Math.min(d / dt / k, 6) - c.speed) * (1 - Math.exp(-dt * 12)); c.x = at.x; c.z = at.z; c.t = t; Object.assign(c.at, at); if (d < 1.2 * k) c.phase = (c.phase + d / (D.moves.stride * k)) % 1;
      if (u.recoil > c.rec + 0.2) c.hitAt = t; c.rec = u.recoil; const since = t - c.hitAt, left = u.cooldown; let key: string, f: [number, number, number];
      if (u.targetUid !== null && left > 0 && left < R.hit && since > 0.3 && c.speed < 1.2) { key = 'atk'; f = this.film(R.atk, R.hit - left); }
      else if (since < R.atk.sec - R.hit - 0.05 && c.speed < 1.2) { key = 'atk'; f = this.film(R.atk, R.hit + since); }
      else if (c.speed > (c.key === 'run' ? 0.35 : 0.7)) { key = 'run'; f = this.film(R.run, c.phase); } else { key = 'idle'; f = this.film(R.idle, t + c.seed); }
      this.draw(c, q, key, f, t, k, Math.min(1, u.hitFlash / 0.12), 0, at.y, at.pitch + (key === 'run' ? (D.moves.lean ?? 0) * 0.5 : 0), at.roll);
    },
    fallen: (uid, sec, floor, _now, t) => { const c = this.men.get(uid); if (!c) return; const q = this.squads.get(c.id)!, D = SOLDIERS[c.id]; c.t = t; this.draw(c, q, 'dead', this.film(q.reel.dead, sec), t, D.tall / 1.83, 0, Math.min(1.1, Math.max(0, sec - 1.5) / 0.5 * 1.1), c.at.y + (floor - c.at.y) * Math.min(1, sec / 0.3), 0, 0); },
  };
  private draw(c: Man, q: Squad, key: string, f: [number, number, number], t: number, k: number, flash: number, melt: number, y: number, pitch: number, roll: number): void {
    if (key !== c.key) { if (c.key) { c.prev = c.frame; c.mix = t; } c.key = key; } c.frame = f[2] > 0.5 ? f[1] : f[0]; const w = 1 - ease((t - c.mix) / (key === 'atk' || key === 'dead' ? 0.12 : 0.22));
        _q.setFromAxisAngle(Y, c.at.yaw + Math.PI / 2).multiply(_r.setFromAxisAngle(X, pitch)).multiply(_r.setFromAxisAngle(Z, -roll));
    if (q.inked) keep(c.ink, c.was); c.was.pose.set(f[0], f[1], f[2], c.prev); c.was.at.set(c.at.x, y, c.at.z, w); c.was.turn.copy(_q); if (Math.hypot(c.at.x - c.ink.at.x, y - c.ink.at.y, c.at.z - c.ink.at.z) > 0.5 * k) keep(c.ink, c.was); // 막 나왔거나 순간 이동한 병사는 제자리에서 읽는다
    q.put(_m.compose(_p.set(c.at.x, y, c.at.z), _q, _s.setScalar(k)), [f[0], f[1], f[2], c.prev], [w, flash, melt, c.seed], c.ink);
  }
  sweep(t: number): void { for (const s of this.squads.values()) s.flush(); for (const [id, c] of this.men) if (t - c.t > 4) this.men.delete(id); }
  dispose(): void { for (const s of this.squads.values()) s.dispose(); this.squads.clear(); this.men.clear(); }
}
