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

const MAX = 480;
/** 드론 크기 배율 (몸통 폭 약 1m) */
const SIZE = 1.9;
/** 한 병력에 그리는 드론 최대 수 */
export const DRONES_PER_UNIT = 6;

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
    for (const u of state.units) {
      const n0 = u.stats.drone;
      if (!n0 || u.hp <= 0 || u.riftHeld) continue;
      away ??= { player: swarmAway(state, 'player'), allyAI: swarmAway(state, 'allyAI') };
      if (away[u.controller]) continue;
      const fast = !!storm && storm.owner === u.controller;
      const n = Math.min(DRONES_PER_UNIT, Math.floor(n0) * (fast ? 3 : 1));
      if (n <= 0 || c + n > MAX) continue;
      const X = u.pos.x * S, Z = u.pos.y * S;
      const top = topOf(u);
      const R = Math.max(1.8, u.radius * S * 1.5) * (fast ? 1.35 : 1);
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
        this.m.compose(this.eye.set(x, y, z), this.q, this.one);
        this.hull.setMatrixAt(c, this.m); this.glow.setMatrixAt(c, this.m);
        // 레이저 시작점 = 렌즈 눈
        p.set(0.25 * SIZE, 0, 0).applyQuaternion(this.q).add(this.eye); arr.push(p);
        // 떠 도는 테: 몸과 따로 기울어 돈다
        this.er.set(0.5 + 0.2 * Math.sin(t + i), t * 2.2 + i, 0.3);
        this.qr.setFromEuler(this.er);
        this.m.compose(this.eye, this.qr, this.one);
        this.ring.setMatrixAt(c, this.m);
        c++;
      }
      this.spots.set(u.uid, arr);
    }
    this.hull.count = c; this.glow.count = c; this.ring.count = c;
    for (const im of [this.hull, this.glow, this.ring]) im.instanceMatrix.needsUpdate = true;
  }
}

/** 그 쪽 드론이 집결 구조체로 떠나 있는가 */
export function swarmAway(state: BattleState, who: 'player' | 'allyAI'): boolean {
  const st = who === 'player' ? state.mechanic : state.ally?.mechanic;
  if (!st || st.swarmUid === undefined) return false;
  return state.units.some((x) => x.uid === st.swarmUid && x.hp > 0);
}
