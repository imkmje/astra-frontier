/** 한 판에 나오는 영웅 배우들을 맡는다. 그림 층(units3d)이 자리를 알려 주면 그 자리에 세우고 움직인다 */
import * as THREE from 'three';
import type { UnitState } from '../../engine/types';
import type { MotionSet } from '../../render3d/bodyMotion';
import { Actor, type Place } from './actor';
import { DESIGNS, suitOf } from './index';
import type { Rig } from './rig';

export class Troupe {
  private cast = new Map<number, { actor: Actor; at: Place; seen: number }>(); private scene: THREE.Scene | null = null;
  /** 이 유닛이 묶여 있나 */
  stunned: (u: UnitState) => boolean = () => false;
  tintOf: (u: UnitState) => number = () => 0x58b7ff;
  constructor(private R: Rig, private fine: number) {}
  /** 나올 영웅의 모형을 미리 짓는다. 한 벌 지을 때마다 화면에 숨을 돌린다 */
  async ready(ids: string[]): Promise<void> { for (const id of new Set(ids)) if (DESIGNS[id]) { suitOf(this.R, id, this.fine); await new Promise((r) => setTimeout(r)); } }
  enter(scene: THREE.Scene, units: UnitState[]): void { this.scene = scene; for (const u of units) this.of(u.uid, u.defId, u); }
  private of(uid: number, id: string, u?: UnitState): { actor: Actor; at: Place; seen: number } | null {
    let c = this.cast.get(uid); if (c || !DESIGNS[id] || !this.scene) return c ?? null;
    const actor = new Actor(this.R, suitOf(this.R, id, this.fine), DESIGNS[id].moves); if (u) actor.doll.live.uRim.value.set(this.tintOf(u)); actor.group.visible = false; this.scene.add(actor.group);
    this.cast.set(uid, c = { actor, at: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: DESIGNS[id].tall }, seen: -1 }); return c;
  }
  readonly hooks: Partial<MotionSet> = {
    owns: (id) => id in DESIGNS,
    tallOf: (id) => DESIGNS[id].tall,
    place: (u, at, now, t) => { const c = this.of(u.uid, u.defId, u); if (!c) return; Object.assign(c.at, at); c.seen = t; c.actor.update(u, c.at, now, t, { flash: Math.min(1, u.hitFlash / 0.12), stun: this.stunned(u) }); },
    fallen: (uid, sec, floor, now, t) => { const c = this.cast.get(uid); if (!c) return; c.seen = t; const sink = Math.max(0, sec - 1.6) / 0.5; c.actor.doll.live.uMelt.value = Math.min(1.1, sink * 1.1); c.actor.update(null, { ...c.at, y: c.at.y + (floor - c.at.y) * Math.min(1, sec / 0.3) }, now, t, { dead: sec }); },
  };
  /** 이번 화면에 그려지지 않은 배우는 감춘다 */
  sweep(t: number): void { for (const c of this.cast.values()) { if (c.seen !== t) c.actor.group.visible = false; else if (c.actor.doll.live.uMelt.value && !c.actor.isDead) c.actor.doll.live.uMelt.value = 0; } }
  dispose(): void { for (const c of this.cast.values()) c.actor.dispose(); this.cast.clear(); }
}
