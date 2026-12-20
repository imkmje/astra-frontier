/**
 * 볼코바 「흩어진 몸」 드론 (3D).
 * 드론 스탯이 있는 병력 머리 위를 눈알 포드가 돈다: 매끈한 검은 달걀 몸통 + 청록 렌즈 눈 하나 + 몸에서 떨어져 떠 도는 얇은 테.
 * 눈은 바깥을 내려다보고 저마다 조금씩 오르내린다. 군집 폭풍 동안은 빠르고 넓게 돈다.
 * 레이저는 쏜 병력의 드론 하나에서 적에게 뻗는다 (battle3d 가 줄기를 그리고, 여기서는 드론 자리만 알려 준다).
 * 같은 모양 한 번에 그리기(InstancedMesh) 세 벌: 몸통, 눈빛, 테.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BattleState, UnitState } from '../engine/types';
import { S } from './terrain3d';
import { HUNT_RANGE, dronesUp, vkDoctrine } from '../engine/drones';

const MAX = 480;
/** 드론 크기 배율 (몸통 폭 약 1m) */
const SIZE = 1.9;
/** 한 병력에 그리는 드론 최대 수 */
export const DRONES_PER_UNIT = 6;
/** 레녹스 무인 편대: 강화복 · 그리는 최대 수 · 크기 배율 */
const WING_HOST = 'lnx_suit';
const WING_MAX = 8;
const WING_SCALE = 0.6;

const clean = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); n.computeVertexNormals(); return n; }))!;
/** 눈알 포드: 매끈한 검은 달걀 몸통 + 앞(+x) 청록 렌즈 눈 + 몸에서 떨어져 떠 도는 얇은 테(spin). 폭 약 0.55(테 0.85) × sc */
export function eyePodGeos(sc = 1): { hull: THREE.BufferGeometry; glow: THREE.BufferGeometry; spin: THREE.BufferGeometry } {
  const hull = clean([
    new THREE.SphereGeometry(0.26, 20, 14).scale(1.05, 0.85, 0.95),
    new THREE.TorusGeometry(0.13, 0.025, 8, 24).rotateY(Math.PI / 2).translate(0.235, 0, 0),   // 렌즈 테
    new THREE.ConeGeometry(0.09, 0.16, 12).rotateZ(Math.PI / 2).translate(-0.3, 0, 0),         // 뒤꼭지
  ]).scale(sc, sc, sc);
  const glow = clean([new THREE.SphereGeometry(0.1, 14, 10).scale(0.45, 1, 1).translate(0.245, 0, 0)]).scale(sc, sc, sc);
  const spin = clean([new THREE.TorusGeometry(0.42, 0.018, 6, 40).rotateX(Math.PI / 2)]).scale(sc, sc, sc);
  return { hull, glow, spin };
}

export class DroneFlock {
  readonly group = new THREE.Group();
  private hull: THREE.InstancedMesh;
  private glow: THREE.InstancedMesh;
  private ring: THREE.InstancedMesh;
  private qr = new THREE.Quaternion();
  private er = new THREE.Euler();
  private eye = new THREE.Vector3();
  /** 병력 uid → 이번 프레임 드론 자리 (레이저 시작점) */
  readonly spots = new Map<number, THREE.Vector3[]>();
  private pool: THREE.Vector3[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private one = new THREE.Vector3(1, 1, 1);
  private small = new THREE.Vector3(WING_SCALE, WING_SCALE, WING_SCALE);
  /** 5.26 집결·해산 비행: 병력 곁 ↔ 구조체 사이를 드론이 빛 꼬리를 끌며 날아간다 */
  private flights: Flight[] = [];
  private wasAway = { player: false, allyAI: false };
  private gate: Record<'player' | 'allyAI', THREE.Vector3 | null> = { player: null, allyAI: null };
  /** 이번 프레임 비행 꼬리 (battle3d 가 빛줄기로 그린다): [ax, ay, az, bx, by, bz, 세기] */
  readonly trails: number[][] = [];
  /** 5.27 군집 사냥 교리: 병력마다 드론 떼가 도는 중심 (병력 ↔ 표적 사이를 부드럽게 오간다) */
  private centers = new Map<number, THREE.Vector3>();
  private lastT = 0;

  constructor() {
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.38, metalness: 0.75 });
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5fe3ff).multiplyScalar(2.2), toneMapped: false });
    const geo = eyePodGeos(SIZE);
    this.hull = new THREE.InstancedMesh(geo.hull, hullMat, MAX);
    this.glow = new THREE.InstancedMesh(geo.glow, glowMat, MAX);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.35, metalness: 0.85, emissive: 0x1b6f80, emissiveIntensity: 0.7 });
    this.ring = new THREE.InstancedMesh(geo.spin, ringMat, MAX);
    for (const im of [this.hull, this.glow, this.ring]) { im.count = 0; im.frustumCulled = false; this.group.add(im); }
    this.hull.castShadow = true;
  }

  /** 드론 그리기. topOf = 병력 머리 높이(m) */
  update(state: BattleState, ground: (x: number, z: number) => number, topOf: (u: UnitState) => number, t: number): void {
    for (const arr of this.spots.values()) for (const v of arr) this.pool.push(v);
    this.spots.clear();
    const storm = state.droneStorm && state.time < state.droneStorm.until ? state.droneStorm : null;
    let away: Record<string, boolean> | null = null;
    let c = 0;
    this.trails.length = 0;
    const returning = new Set<number>();
    c = this.updateFlights(state, ground, topOf, t, c, returning);
    // 5.27 볼코바 교리: 요격망·자폭은 부서지거나 터진 드론을 빼고, 군집 사냥은 드론이 표적 둘레로 몰려간다
    const doc = vkDoctrine(state);
    const prey = doc === 'hunt' && state.droneHunt !== undefined ? state.units.find((x) => x.uid === state.droneHunt && x.hp > 0) : undefined;
    const dt = Math.min(0.1, Math.max(0, t - this.lastT)); this.lastT = t;
    const ease = 1 - Math.exp(-dt * 4);
    for (const u of state.units) {
      const n0 = u.stats.drone;
      if (!n0 || u.hp <= 0 || u.riftHeld) { if (doc === 'hunt') this.centers.delete(u.uid); continue; }
      away ??= { player: swarmAway(state, 'player'), allyAI: swarmAway(state, 'allyAI') };
      if (away[u.controller] || returning.has(u.uid)) continue;
      const fast = !!storm && storm.owner === u.controller;
      const mineDoc = doc && u.controller === 'player';
      const up = mineDoc && doc !== 'hunt' ? dronesUp(state, u) : Math.floor(n0);
      // 레녹스 「무인 편대」 교리: 강화복 둘레를 작은 무인기들이 어깨 높이로 넓게 돈다 (최대 WING_MAX 기)
      const wing = u.defId === WING_HOST;
      const n = Math.min(wing ? WING_MAX : DRONES_PER_UNIT, up * (fast ? 3 : 1));
      if (n <= 0 || c + n > MAX) continue;
      let X = u.pos.x * S, Z = u.pos.y * S;
      let top = wing ? topOf(u) * 0.55 : topOf(u);
      let R = wing ? 3.4 : Math.max(1.8, u.radius * S * 1.5) * (fast ? 1.35 : 1);
      const sc = wing ? this.small : this.one;
      if (mineDoc && doc === 'hunt') {
        const dx = prey ? prey.pos.x - u.pos.x : 0, dy = prey ? prey.pos.y - u.pos.y : 0;
        const go = !!prey && dx * dx + dy * dy <= HUNT_RANGE * HUNT_RANGE;
        const tx = go ? prey!.pos.x * S : X, tz = go ? prey!.pos.y * S : Z;
        let cen = this.centers.get(u.uid);
        if (!cen) { cen = new THREE.Vector3(X, 0, Z); this.centers.set(u.uid, cen); }
        cen.x += (tx - cen.x) * ease; cen.z += (tz - cen.z) * ease;
        const far = Math.hypot(cen.x - X, cen.z - Z);
        if (far > 0.5) {
          X = cen.x; Z = cen.z;
          // 표적 둘레에 넓게 퍼져 돈다 (병력마다 높이·반지름이 조금씩 다르다)
          if (go) { top = topOf(prey!) * 0.6 + (u.uid % 3) * 0.5; R = Math.max(2.2, prey!.radius * S * 1.4) * (1 + (u.uid % 4) * 0.12); }
        }
      }
      const w = (fast ? 2.6 : 1.5) * (u.uid % 2 ? 1 : -1);          // 병력마다 도는 방향이 다르다
      const base = ground(X, Z) + top + 1.3;
      const arr: THREE.Vector3[] = [];
      for (let i = 0; i < n; i++) {
        const a = t * w + (u.uid % 7) + (i / n) * Math.PI * 2;
        const rr = R * (1 + 0.12 * Math.sin(t * 1.3 + i * 2.1));
        const y = base + 0.35 * Math.sin(t * 2.4 + i * 1.7 + u.uid) + (i % 2) * 0.35;
        const x = X + Math.cos(a) * rr, z = Z + Math.sin(a) * rr;
        // 머리 = 도는 방향(접선). three 의 yaw: +x 가 앞일 때 rotation.y = -atan2(dz, dx)
        const dx = -Math.sin(a) * Math.sign(w), dz = Math.cos(a) * Math.sign(w);
        const yaw = -Math.atan2(dz, dx);
        // 눈은 가는 쪽에서 조금 바깥을 내려다본다
        this.e.set(0, yaw - 0.5 * Math.sign(w), -0.35 + 0.06 * Math.sin(t * 2 + i));
        this.q.setFromEuler(this.e);
        const p = this.pool.pop() ?? new THREE.Vector3();
        this.m.compose(this.eye.set(x, y, z), this.q, sc);
        this.hull.setMatrixAt(c, this.m); this.glow.setMatrixAt(c, this.m);
        // 레이저 시작점 = 렌즈 눈
        p.set(0.25 * SIZE * sc.x, 0, 0).applyQuaternion(this.q).add(this.eye); arr.push(p);
        // 떠 도는 테: 몸과 따로 기울어 돈다
        this.er.set(0.5 + 0.2 * Math.sin(t + i), t * 2.2 + i, 0.3);
        this.qr.setFromEuler(this.er);
        this.m.compose(this.eye, this.qr, sc);
        this.ring.setMatrixAt(c, this.m);
        c++;
      }
      this.spots.set(u.uid, arr);
    }
    this.hull.count = c; this.glow.count = c; this.ring.count = c;
    for (const im of [this.hull, this.glow, this.ring]) im.instanceMatrix.needsUpdate = true;
  }

  /** 병력 머리 위 n 기 가운데 i 번째 드론이 평소 도는 자리 */
  private home(u: UnitState, i: number, n: number, t: number, ground: (x: number, z: number) => number, topOf: (u: UnitState) => number, out: THREE.Vector3): THREE.Vector3 {
    const X = u.pos.x * S, Z = u.pos.y * S;
    const R = Math.max(1.8, u.radius * S * 1.5), w = 1.5 * (u.uid % 2 ? 1 : -1);
    const a = t * w + (u.uid % 7) + (i / n) * Math.PI * 2;
    return out.set(X + Math.cos(a) * R, ground(X, Z) + topOf(u) + 1.3 + (i % 2) * 0.35, Z + Math.sin(a) * R);
  }

  /** 집결이 시작·끝나는 순간을 잡아 비행을 만들고, 날고 있는 드론을 그린다. 돌려주는 값 = 쓴 칸 수 */
  private updateFlights(state: BattleState, ground: (x: number, z: number) => number, topOf: (u: UnitState) => number, t: number, c: number, returning: Set<number>): number {
    for (const who of ['player', 'allyAI'] as const) {
      const st = who === 'player' ? state.mechanic : state.ally?.mechanic;
      const sw = st?.swarmUid !== undefined ? state.units.find((x) => x.uid === st.swarmUid && x.hp > 0) : undefined;
      if (sw) {
        const X = sw.pos.x * S, Z = sw.pos.y * S;
        (this.gate[who] ??= new THREE.Vector3()).set(X, ground(X, Z) + topOf(sw) * 0.55, Z);
      }
      const now = !!sw;
      if (now !== this.wasAway[who]) {
        const g = this.gate[who];
        if (g) {
          let made = 0;
          for (const u of state.units) {
            if (u.controller !== who || u.hp <= 0 || !u.stats.drone || u.riftHeld) continue;
            const n = Math.min(DRONES_PER_UNIT, Math.floor(u.stats.drone));
            for (let i = 0; i < n && made < FLIGHT_MAX; i++, made++) {
              const p = this.home(u, i, n, t, ground, topOf, new THREE.Vector3());
              const off = new THREE.Vector3(Math.sin(u.uid * 3.1 + i * 2.3), Math.cos(u.uid * 1.7 + i * 1.9), Math.sin(u.uid + i * 4.1)).multiplyScalar(1.6);
              const delay = (made % 12) * 0.04;
              this.flights.push(now
                ? { a: p, b: g.clone().add(off), t0: t + delay, dur: 0.75 + (i % 3) * 0.08, uid: -1, i, n, curl: (i % 2 ? 1 : -1) }
                : { a: g.clone().add(off), b: p, t0: t + delay, dur: 0.85 + (i % 3) * 0.08, uid: u.uid, i, n, curl: (i % 2 ? 1 : -1) });
            }
          }
        }
        this.wasAway[who] = now;
        if (!now) this.gate[who] = null;
      }
    }
    if (!this.flights.length) return c;
    const pos = new THREE.Vector3(), prev = new THREE.Vector3(), tgt = new THREE.Vector3();
    const live: Flight[] = [];
    for (const f of this.flights) {
      const e0 = (t - f.t0) / f.dur;
      if (e0 >= 1) continue;
      live.push(f);
      if (f.uid >= 0) returning.add(f.uid);
      if (e0 < 0) {
        if (f.uid >= 0) continue;   // 아직 떠나지 않은 드론은 제자리 (모이기 전)
      }
      const e = Math.max(0, e0);
      // 돌아가는 드론은 움직이는 병력을 따라간다
      let b = f.b;
      if (f.uid >= 0) { const u = state.units.find((x) => x.uid === f.uid && x.hp > 0); if (u) b = this.home(u, f.i, f.n, t, ground, topOf, tgt); }
      const at = (k: number, o: THREE.Vector3) => {
        const s2 = k * k * (3 - 2 * k);
        o.lerpVectors(f.a, b, s2);
        const arc = Math.sin(Math.PI * k);
        o.y += arc * 3.2;
        o.x += arc * f.curl * 1.4 * (b.z - f.a.z) * 0.08;
        o.z -= arc * f.curl * 1.4 * (b.x - f.a.x) * 0.08;
        return o;
      };
      at(e, pos); at(Math.max(0, e - 0.14), prev);
      if (c >= MAX) continue;
      const dx = pos.x - prev.x, dz = pos.z - prev.z, dy = pos.y - prev.y;
      this.e.set(0, -Math.atan2(dz, dx), Math.atan2(dy, Math.hypot(dx, dz) || 1e-3));
      this.q.setFromEuler(this.e);
      this.m.compose(pos, this.q, this.one);
      this.hull.setMatrixAt(c, this.m); this.glow.setMatrixAt(c, this.m);
      this.er.set(Math.PI / 2, t * 6 + f.i, 0); this.qr.setFromEuler(this.er);
      this.m.compose(pos, this.qr, this.one); this.ring.setMatrixAt(c, this.m);
      c++;
      if (e > 0.02) this.trails.push([prev.x, prev.y, prev.z, pos.x, pos.y, pos.z, Math.sin(Math.PI * e)]);
    }
    this.flights = live;
    return c;
  }
}

interface Flight { a: THREE.Vector3; b: THREE.Vector3; t0: number; dur: number; uid: number; i: number; n: number; curl: number }
/** 한 번에 날아가는 드론 수 상한 */
const FLIGHT_MAX = 72;

/** 그 쪽 드론이 집결 구조체로 떠나 있는가 */
export function swarmAway(state: BattleState, who: 'player' | 'allyAI'): boolean {
  const st = who === 'player' ? state.mechanic : state.ally?.mechanic;
  if (!st || st.swarmUid === undefined) return false;
  return state.units.some((x) => x.uid === st.swarmUid && x.hp > 0);
}
