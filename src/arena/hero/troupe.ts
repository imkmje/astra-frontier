/** 한 판에 나오는 영웅 배우들을 맡는다. 그림 층(units3d)이 자리를 알려 주면 그 자리에 세우고 움직인다 */
import { BLINK, Blink } from './blink';
import * as THREE from 'three';
import type { UnitState } from '../../engine/types';
import type { MotionSet } from '../../render3d/bodyMotion';
import { Actor, type Place } from './actor';
import { beastsReady } from './beasts';
import { uncrate } from './cargo';
import { gaugeOf } from './gauge';
import { DESIGNS, dress, hold, tailor } from './index';
import { hush, loadSimplifier, slim, type Simplifier } from './lean';
import type { Suit } from './stage';
import { HOMES, HOME_SEC, HomeFx } from './home';
import { loadRig, type Rig } from './rig';
import { order } from './smith';
import { reelsReady } from './troops';
import type { MotionSet as Hooks } from '../../render3d/bodyMotion';
/** 영웅 말고 다른 무리(병사 떼, 괴수)를 맡는 쪽 */
export interface Herd { hooks: Partial<Hooks>; /** 총구의 지금 자리 */ tipOf?(uid: number, out: THREE.Vector3): THREE.Vector3 | null; enter(scene: THREE.Scene): void; sweep(t: number): void; dispose(): void }

export interface Mood { size: number; heat: number; sink: number; /** 몸이 흩어진 정도 0~1 (다른 차원) */ gone?: number; /** 쓸 평타 번호 · 자리를 박았나 · 그늘의 층인가 · 두 몸이 함께 싸우나 · 대변이한 몸인가 (0 또는 1) */ hit?: number; post?: number; shade?: number; both?: number; mutate?: number; /** 아우레아의 천칭: 왼쪽·오른쪽 접시에 쌓인 무게 0~1 */ panL?: number; panR?: number }
const PLAIN: Mood = { size: 1, heat: 1, sink: 0 };

/** 전장용으로 줄인 몸. 한 판에 영웅은 여섯이다. 조금 넉넉히 남겨 같은 영웅으로 다시 할 때 빨리 연다 */
const shelf = new Map<string, Suit>(), SHELF = 8, keyOf = (id: string, fine: number, error: number) => `${id}|${fine}|${error}`;
/** 고르는 동안 미리 지었지만 아직 전투에 나오지 않은 몸. 여러 영웅을 눌러 보아도 이만큼만 쥔다 */
const early: string[] = [], EARLY = 2;

/** 일꾼에게 맡겨 한 벌을 받는다. 일꾼이 못 지으면 false */
async function forge(R: Rig, id: string, fine: number, error: number, first = false): Promise<boolean> {
  const key = keyOf(id, fine, error); if (shelf.has(key)) return true;
  const b = (await order({ kind: 'hero', id, fine, error }, first))?.body; if (!b) return shelf.has(key);
  if (!shelf.has(key)) hold(shelf, key, dress(R, id, { geo: uncrate(b.geo), shade: b.shade && uncrate(b.shade), looks: b.looks, tris: b.tris }), SHELF); return true;
}
/** 고르기 화면에서 미리: 지금 고른 영웅을 먼저 짓고, 이어서 어느 판에나 나오는 병사와 괴수를 마련한다. 모두 일꾼이 하므로 화면은 멈추지 않는다 */
export async function ahead(id: string, fine: number, error: number): Promise<void> {
  const R = await loadRig(), key = keyOf(id, fine, error), body = DESIGNS[id] && !shelf.has(key) ? forge(R, id, fine, error, true) : null; void beastsReady(fine, error); void reelsReady();
  if (!body || !await body || early.includes(key)) return;
  early.push(key); while (early.length > EARLY) { const k = early.shift()!, s = shelf.get(k); if (s) { shelf.delete(k); s.geo.dispose(); s.shade?.dispose(); } }
}

/** 이 판의 영웅들을 일꾼에게 한꺼번에 맡긴다 (받는 것은 Troupe.ready) */
export async function bespeak(ids: string[], fine: number, error: number): Promise<void> { const R = await loadRig(); await Promise.all(ids.map((id) => DESIGNS[id] && forge(R, id, fine, error))); }

export class Troupe {
  private cast = new Map<number, { id: string; actor: Actor; at: Place; seen: number; mood?: Mood; last?: number; gone?: number; blink: Blink }>(); private scene: THREE.Scene | null = null;
  /** 이 유닛이 묶여 있나 */
  stunned: (u: UnitState) => boolean = () => false;
  /** 스킬에 맞은 티: 번쩍임과 움찔함 0~1 · 느려진 몸의 서리 0~1 */
  struckOf: (u: UnitState) => number = () => 0; frostOf: (u: UnitState) => number = () => 0;
  tintOf: (u: UnitState) => number = () => 0x58b7ff;
  /** 몸에 붙은 물건을 상태에 맞춘다 (마르타의 문짝, 볼코바의 드론) */
  dressOf: (u: UnitState, root: THREE.Object3D) => void = () => {};
  /** 몸집 배율 · 빛나는 정도 · 땅속에 묻힌 정도 (0~1). 바뀌면 부드럽게 따라간다 */
  moodOf: (u: UnitState) => Mood = () => PLAIN;
  /** 귀환을 시작한 지 몇 초 (하지 않으면 -1) 와 둘레의 물건 */
  homeOf: (u: UnitState) => number = () => -1; homes: HomeFx | null = null; private home = new Map<number, { x: number; y: number; z: number; yaw: number; was: number; off?: [number, number, number]; /** 돌아선 각 */ spin?: number; cut?: number }>();
  /** fine: 판을 뜨는 촘촘함 · error: 화면에서 티가 안 나는 만큼 세모를 합칠 때 참는 어긋남(m) */
  constructor(private R: Rig, private fine: number, private error: number, private herds: Herd[] = []) {}
  private Z: Simplifier | null = null;
  private suit(id: string): Suit { const key = keyOf(id, this.fine, this.error); let s = shelf.get(key); if (!s) { s = tailor(this.R, id, this.fine); if (this.Z) { const full = s; s = slim(full, this.Z, this.error); } } return hold(shelf, key, s, SHELF); }
  /** 나올 영웅의 모형을 미리 짓는다. 일꾼들이 나누어 짓고, 못 지은 것은 여기서 한 벌씩 짓는다 (지을 때마다 화면에 숨을 돌린다) */
  async ready(ids: string[], alive: () => boolean): Promise<void> {
    const all = [...new Set(ids)].filter((id) => DESIGNS[id]), keys = all.map((id) => keyOf(id, this.fine, this.error)); for (let i = early.length; i--;) if (keys.includes(early[i])) early.splice(i, 1);
    for (const k of keys) { const s = shelf.get(k); if (s) hold(shelf, k, s, SHELF); } // 이번 판에 쓸 것을 뒤로 보내 먼저 버려지지 않게
    const done = await Promise.all(all.map((id) => forge(this.R, id, this.fine, this.error))); if (done.every(Boolean)) return;
    this.Z = await loadSimplifier(); for (const [i, id] of all.entries()) if (!done[i]) { if (!alive()) return; this.suit(id); await new Promise((r) => setTimeout(r)); }
  }
  enter(scene: THREE.Scene, units: UnitState[]): void { this.scene = scene; if (this.homes) scene.add(this.homes.root); for (const h of this.herds) h.enter(scene); for (const u of units) this.of(u.uid, u.defId, u); }
  private of(uid: number, id: string, u?: UnitState): { id: string; actor: Actor; at: Place; seen: number; mood?: Mood; last?: number; gone?: number; blink: Blink } | null {
    let c = this.cast.get(uid); if (c || !DESIGNS[id] || !this.scene) return c ?? null;
    const actor = new Actor(this.R, this.suit(id), DESIGNS[id].moves); if (u) actor.doll.live.uRim.value.set(this.tintOf(u)); if (u?.side === 'enemy' && DESIGNS[id].foe) actor.doll.live.uRimK.value = DESIGNS[id].foe; actor.group.visible = false; this.scene.add(actor.group);
    this.cast.set(uid, c = { id, actor, at: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: DESIGNS[id].tall }, seen: -1, blink: new Blink() }); return c;
  }
  private herd(id: string): Herd | undefined { return this.herds.find((h) => h.hooks.owns!(id)); }
  /** 쏘는 병사의 총구 */
  tipOf(uid: number, out: THREE.Vector3): THREE.Vector3 | null { for (const h of this.herds) { const p = h.tipOf?.(uid, out); if (p) return p; } return null; }
  readonly hooks: Partial<MotionSet> = {
    owns: (id) => id in DESIGNS || !!this.herd(id), gaugeOf,
    tallOf: (id) => DESIGNS[id]?.tall ?? this.herd(id)!.hooks.tallOf!(id),
    place: (u, at, now, t) => { if (!DESIGNS[u.defId]) { this.herd(u.defId)?.hooks.place!(u, at, now, t); return; } const c = this.of(u.uid, u.defId, u); if (!c) return; Object.assign(c.at, at); this.dressOf(u, c.actor.doll.root); const m = this.moodOf(u), was = c.mood, e = was && c.last ? 1 - Math.exp(-Math.max(0, t - c.last) * 9) : 1, q = c.mood = was ? { size: was.size + (m.size - was.size) * e, heat: was.heat + (m.heat - was.heat) * e, sink: was.sink + (m.sink - was.sink) * e } : { ...m }; c.last = t; c.at.tall = DESIGNS[u.defId].tall * q.size; c.at.y = at.y - q.sink * c.at.tall * 0.86; const back = this.homeOf(u), H = back >= 0 ? HOMES[u.defId] : undefined; let hb: ReturnType<typeof HOMES[string]['body']> = {};
      // 귀환: 시작한 자리와 방향을 붙들고, 몸이 뜨고 가라앉고 사라지는 것을 얹는다
      if (H && back < HOME_SEC) { let o = this.home.get(u.uid); if (!o) this.home.set(u.uid, o = { x: c.at.x, y: c.at.y, z: c.at.z, yaw: H.turn ?? c.at.yaw, was: c.at.yaw }); hb = H.body(back); this.homes?.show(u.uid, u.defId, o, c.at.tall, back, t); const T = c.at.tall, a = o.yaw + Math.PI / 2; c.at.x = o.x + Math.sin(a) * (hb.fwd ?? 0) * T; c.at.z = o.z + Math.cos(a) * (hb.fwd ?? 0) * T; c.at.y = o.y + (hb.up ?? 0) * T; const dy = o.yaw - o.was; c.at.yaw = o.was + Math.atan2(Math.sin(dy), Math.cos(dy)) * Math.min(1, back / 0.35) + (hb.spin ?? 0); c.at.pitch = hb.tip ?? 0; c.at.roll = 0; c.at.tall = T * (hb.size ?? 1); o.off = [c.at.x - o.x, c.at.y - o.y, c.at.z - o.z]; o.spin = Math.atan2(Math.sin(c.at.yaw - at.yaw), Math.cos(c.at.yaw - at.yaw)); o.cut = undefined; }
      else { // 끊기면 떠 있던 자리에서 재빨리 돌아온다. 마쳐서 본진으로 옮겨 갔으면 그대로 둔다
        const o = this.home.get(u.uid); if (o) { o.cut ??= t; const left = 1 - (t - o.cut) / 0.2; if (left <= 0 || Math.hypot(at.x - o.x, at.z - o.z) > 3) this.home.delete(u.uid); else if (o.off) { c.at.x += o.off[0] * left; c.at.y += o.off[1] * left; c.at.z += o.off[2] * left; c.at.yaw += (o.spin ?? 0) * left; } } }
      c.gone = (c.gone ?? 0) + ((m.gone ?? 0) - (c.gone ?? 0)) * e; if (c.gone < 0.01) c.gone = 0;
      c.actor.want = { hit: m.hit, post: m.post ?? 0, shade: m.shade ?? 0, both: m.both ?? 0, mutate: m.mutate ?? 0, panL: m.panL, panR: m.panR }; c.actor.doll.live.uMelt.value = Math.max(hb.melt ?? 0, c.gone);
      const hit = this.struckOf(u), F = c.actor.doll.live.uFrost; F.value += (Math.max(hb.frost ?? 0, this.frostOf(u)) - F.value) * e; c.actor.update(u, c.at, now, t, { heat: q.heat, flash: Math.max(c.blink.step(Math.max(u.hitFlash / 0.12 * BLINK.plain, hit * 1.9), t), hb.flash ?? 0), home: H ? { act: H.act, at: back } : undefined, jolt: hit, stun: this.stunned(u) }); },
    fallen: (uid, sec, floor, now, t) => { const c = this.cast.get(uid); if (!c) { for (const h of this.herds) h.hooks.fallen!(uid, sec, floor, now, t); return; } c.seen = t; const sink = Math.max(0, sec - 1.6) / 0.5; c.actor.doll.live.uMelt.value = Math.min(1.1, sink * 1.1); c.actor.update(null, { ...c.at, y: c.at.y + (floor - c.at.y) * Math.min(1, sec / 0.3) }, now, t, { dead: sec }); },
  };
  /** 이번 화면에 그려지지 않은 배우는 감춘다 */
  /** 되살아난 영웅은 몸을 새로 짓는다. 새 몸이 화면에 한 번 선 뒤에 옛 몸을 치운다 (먼저 치우면 그림 셈법까지 버려져, 되살아날 때 다시 짓느라 끊긴다) */
  private bury(t: number, alive: (uid: number) => boolean): void {
    for (const [uid, c] of this.cast) { if (t - c.actor.seen < 3 || alive(uid)) continue; let next = false; for (const [k, o] of this.cast) if (k > uid && o.id === c.id && o.actor.seen >= 0) next = true; if (!next) continue; const keep = new Set<THREE.BufferGeometry | THREE.Material>(); for (const o of this.cast.values()) if (o !== c) for (const x of o.actor.gears()) keep.add(x); c.actor.dispose(keep); this.cast.delete(uid); this.home.delete(uid); }
  }
  sweep(t: number, alive?: (uid: number) => boolean): void { if (alive) this.bury(t, alive); this.homes?.update(t); for (const h of this.herds) h.sweep(t); for (const c of this.cast.values()) { if (c.seen !== t) c.actor.group.visible = false; else if (c.actor.doll.live.uMelt.value && !c.actor.isDead) c.actor.doll.live.uMelt.value = 0; } }
  dispose(): void { for (const h of this.herds) h.dispose(); for (const c of this.cast.values()) { c.actor.dispose(); c.actor.suit.geo.dispose(); c.actor.suit.shade?.dispose(); } hush.dispose(); this.cast.clear(); this.homes?.dispose(); }
}
