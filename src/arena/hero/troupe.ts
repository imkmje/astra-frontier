/** 한 판에 나오는 영웅 배우들을 맡는다. 그림 층(units3d)이 자리를 알려 주면 그 자리에 세우고 움직인다 */
import * as THREE from 'three';
import type { UnitState } from '../../engine/types';
import type { MotionSet } from '../../render3d/bodyMotion';
import { Actor, type Place } from './actor';
import { DESIGNS, suitOf } from './index';
import type { Rig } from './rig';
import type { MotionSet as Hooks } from '../../render3d/bodyMotion';
/** 영웅 말고 다른 무리(병사 떼, 괴수)를 맡는 쪽 */
export interface Herd { hooks: Partial<Hooks>; enter(scene: THREE.Scene): void; sweep(t: number): void; dispose(): void }

export interface Mood { size: number; heat: number; sink: number }
const PLAIN: Mood = { size: 1, heat: 1, sink: 0 };

export class Troupe {
  private cast = new Map<number, { actor: Actor; at: Place; seen: number; mood?: Mood; last?: number }>(); private scene: THREE.Scene | null = null;
  /** 이 유닛이 묶여 있나 */
  stunned: (u: UnitState) => boolean = () => false;
  /** 스킬에 맞은 티: 번쩍임과 움찔함 0~1 · 느려진 몸의 서리 0~1 */
  struckOf: (u: UnitState) => number = () => 0; frostOf: (u: UnitState) => number = () => 0;
  tintOf: (u: UnitState) => number = () => 0x58b7ff;
  /** 몸집 배율 · 빛나는 정도 · 땅속에 묻힌 정도 (0~1). 바뀌면 부드럽게 따라간다 */
  moodOf: (u: UnitState) => Mood = () => PLAIN;
  constructor(private R: Rig, private fine: number, private herds: Herd[] = []) {}
  /** 나올 영웅의 모형을 미리 짓는다. 한 벌 지을 때마다 화면에 숨을 돌린다 */
  async ready(ids: string[]): Promise<void> { for (const id of new Set(ids)) if (DESIGNS[id]) { suitOf(this.R, id, this.fine); await new Promise((r) => setTimeout(r)); } }
  enter(scene: THREE.Scene, units: UnitState[]): void { this.scene = scene; for (const h of this.herds) h.enter(scene); for (const u of units) this.of(u.uid, u.defId, u); }
  private of(uid: number, id: string, u?: UnitState): { actor: Actor; at: Place; seen: number; mood?: Mood; last?: number } | null {
    let c = this.cast.get(uid); if (c || !DESIGNS[id] || !this.scene) return c ?? null;
    const actor = new Actor(this.R, suitOf(this.R, id, this.fine), DESIGNS[id].moves); if (u) actor.doll.live.uRim.value.set(this.tintOf(u)); actor.group.visible = false; this.scene.add(actor.group);
    this.cast.set(uid, c = { actor, at: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: DESIGNS[id].tall }, seen: -1 }); return c;
  }
  private herd(id: string): Herd | undefined { return this.herds.find((h) => h.hooks.owns!(id)); }
  readonly hooks: Partial<MotionSet> = {
    owns: (id) => id in DESIGNS || !!this.herd(id),
    tallOf: (id) => DESIGNS[id]?.tall ?? this.herd(id)!.hooks.tallOf!(id),
    place: (u, at, now, t) => { if (!DESIGNS[u.defId]) { this.herd(u.defId)?.hooks.place!(u, at, now, t); return; } const c = this.of(u.uid, u.defId, u); if (!c) return; Object.assign(c.at, at); const m = this.moodOf(u), was = c.mood, e = was && c.last ? 1 - Math.exp(-Math.max(0, t - c.last) * 9) : 1, q = c.mood = was ? { size: was.size + (m.size - was.size) * e, heat: was.heat + (m.heat - was.heat) * e, sink: was.sink + (m.sink - was.sink) * e } : { ...m }; c.last = t; c.at.tall = DESIGNS[u.defId].tall * q.size; c.at.y = at.y - q.sink * c.at.tall * 0.86; const hit = this.struckOf(u), F = c.actor.doll.live.uFrost; F.value += (this.frostOf(u) - F.value) * e; c.actor.update(u, c.at, now, t, { heat: q.heat, flash: Math.max(Math.min(1, u.hitFlash / 0.12), hit * 1.9), jolt: hit, stun: this.stunned(u) }); },
    fallen: (uid, sec, floor, now, t) => { const c = this.cast.get(uid); if (!c) { for (const h of this.herds) h.hooks.fallen!(uid, sec, floor, now, t); return; } c.seen = t; const sink = Math.max(0, sec - 1.6) / 0.5; c.actor.doll.live.uMelt.value = Math.min(1.1, sink * 1.1); c.actor.update(null, { ...c.at, y: c.at.y + (floor - c.at.y) * Math.min(1, sec / 0.3) }, now, t, { dead: sec }); },
  };
  /** 이번 화면에 그려지지 않은 배우는 감춘다 */
  sweep(t: number): void { for (const h of this.herds) h.sweep(t); for (const c of this.cast.values()) { if (c.seen !== t) c.actor.group.visible = false; else if (c.actor.doll.live.uMelt.value && !c.actor.isDead) c.actor.doll.live.uMelt.value = 0; } }
  dispose(): void { for (const h of this.herds) h.dispose(); for (const c of this.cast.values()) c.actor.dispose(); this.cast.clear(); }
}
