/**
 * 5.150 불을 뿜는 병력의 불길.
 * 전에는 화염 전차의 공격이 납작한 주황색 광선으로, 화염병의 공격이 불티 몇 개로만 보였다.
 * 포구에서 노린 쪽으로 불꽃 혀가 이어 나가며 커지고, 끝에서 말려 올라가 옅은 연기로 흩어진다. 그림만 바뀌고 전투 계산과는 무관하다.
 */
import * as THREE from 'three';
import type { FX } from '../mockup/fx';
import type { UnitDef } from '../engine/types';
import { FLAME } from '../data/combatSound';
import { CELL } from './puffs';

/** 불을 뿜는 병력인가 */
export const breathesFire = (d: UnitDef): boolean => !!d.projectile.cleave?.flame || FLAME.has(d.id);

/** 한 번 쏜 뒤 불길이 이어지는 시간(초). 쏘는 간격보다 조금 길어 끊겨 보이지 않는다 */
export const holdOf = (d: UnitDef): number => Math.min(0.45, d.stats.attackCooldown + 0.06);
const LIFE = 0.36, DRAG = 2.2, RATE = 80;
/** 끌림이 있는 조각이 LIFE 동안 가는 거리 = 처음 속도 × REACH */
const REACH = (1 - Math.exp(-DRAG * LIFE)) / DRAG;

/** 불길이 이보다 많으면 불길 하나의 조각 수를 줄인다 (느린 기기에서 칠하는 넓이가 늘지 않게) */
const CROWD = 5;

interface Jet { left: number; due: number; at: THREE.Vector3; to: THREE.Vector3; spread: number; big: number }

export class FlameJets {
  private jets = new Map<number, Jet>();
  private a = new THREE.Vector3(); private b = new THREE.Vector3();
  constructor(private fx: FX) {}

  /** 쏘는 순간마다 부른다: 포구 자리와 불길 끝 */
  fire(uid: number, at: THREE.Vector3, to: THREE.Vector3, hold: number, spread: number, big = 1): void {
    const j = this.jets.get(uid);
    if (j) { j.left = hold; j.at.copy(at); j.to.copy(to); j.spread = spread; j.big = big; }
    else this.jets.set(uid, { left: hold, due: 0, at: at.clone(), to: to.clone(), spread, big });
  }
  clear(): void { this.jets.clear(); }
  has(uid: number): boolean { return this.jets.has(uid); }

  update(dt: number, cam: THREE.Camera): void {
    const rate = RATE * Math.max(0.35, Math.min(1, CROWD / Math.max(1, this.jets.size)));
    for (const [uid, j] of this.jets) {
      if ((j.left -= dt) <= 0) { this.jets.delete(uid); continue; }
      const dx = j.to.x - j.at.x, dy = j.to.y - j.at.y, dz = j.to.z - j.at.z, len = Math.hypot(dx, dy, dz) || 1;
      // 불꽃 혀 그림은 위가 끝이다. 화면에서 불길이 뻗는 쪽으로 눕힌다
      const p = this.a.copy(j.at).project(cam), q = this.b.copy(j.to).project(cam), asp = (cam as THREE.PerspectiveCamera).aspect ?? 1;
      const lean = Math.atan2((q.x - p.x) * asp, q.y - p.y);
      const k = Math.min(1.25, 0.7 + len * 0.03) * j.big;
      for (j.due += dt * rate; j.due >= 1; j.due--) {
        const r = () => Math.random() - 0.5, v = (0.8 + Math.random() * 0.3) / REACH, side = r() * j.spread, up = r() * 0.12;
        const vx = (dx - dz * side) * v, vz = (dz + dx * side) * v, vy = (dy + len * up) * v;
        const early = Math.random() * dt; // 한 화면 안에서도 고르게 이어지도록 조금씩 앞당긴다
        const o = { x: j.at.x + vx * early, y: j.at.y + vy * early, z: j.at.z + vz * early, vx, vy, vz, drag: DRAG };
        this.fx.glow.add({ ...o, rise: 7, life: LIFE * (0.85 + Math.random() * 0.3), cell: CELL.tongue + Math.floor(Math.random() * CELL.tongues), heat: 0.4, rot: lean + r() * 0.7, spin: r() * 2, s0: 1.3 * k, s1: 4.6 * k, r: 1, g: 0.3 + Math.random() * 0.14, b: 0.06, a: 0.8 });
        if (Math.random() < 0.3) this.fx.glow.add({ ...o, life: LIFE * 0.5, s0: 0.8 * k, s1: 2.2 * k, r: 1, g: 0.55, b: 0.18, a: 0.5 });
        if (Math.random() < 0.08) this.fx.smoke.add({ x: j.to.x + r() * 2, y: j.to.y + 0.6, z: j.to.z + r() * 2, vx: dx * 0.15, vy: 2.2, vz: dz * 0.15, drag: 1.2, rise: 0.8, life: 0.9 + Math.random() * 0.5, s0: 1.2 * k, s1: 3.6 * k, r: 0.2, g: 0.18, b: 0.17, a: 0.4, heat: 0.5 });
      }
    }
  }
}
