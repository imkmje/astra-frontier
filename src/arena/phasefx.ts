/**
 * 야누·아이언클레드·미로가 땅에 남기는 표시: 덫, 돌아올 자리, 저편으로 가는 문, 층의 발밑 빛, 공성 모드의 사거리.
 * 규칙은 phase.ts. 바닥의 부드러운 빛 위에 고리와 네모(접힌 틈)를 겹쳐 그리고, 남은 시간만큼 고리가 줄어든다.
 */
import * as THREE from 'three';
import type { ProjectileState, Side, UnitState, Vec2 } from '../engine/types';
import { hoop, light, pond, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { BEYOND, FOLD, SIEGE, TRAP, away, marching, sieged } from './phase';
import { bodyOf, dist, heroOf, seen, unitOf, type ArenaState } from './rules';

interface Mark { root: THREE.Group; glow: THREE.Mesh; rim: THREE.Mesh; fold: THREE.Mesh; mats: THREE.MeshBasicMaterial[]; live: boolean }
/** 표시 하나의 모습: 자리 · 반지름(지도 px) · 빛깔 · 바닥빛 · 고리 · 네모의 세기 · 고리와 네모의 크기 배율 · 네모가 도는 각 */
export interface Look { key: string; pos: Vec2; r: number; color: number; glow: number; rim: number; fold: number; ring: number; box: number; turn: number }
const LIGHT = 0x7fe9ff, SHADE = 0xff6ad5, STEEL = 0xf0a03c, RIFT = 0x4fd8f0, FOE = 0xff7a66;
/** 한 번에 그리는 포탄 조각 (한 발에 꼬리와 알 둘) */
const SHELLS = 48, WHITE = new THREE.Color(0xffffff), TINT = new THREE.Color(), TO = new THREE.Vector3(), AT = new THREE.Vector3(), DUMMY = new THREE.Object3D();
const C01 = (x: number) => Math.min(1, Math.max(0, x));

/** 적의 덫은 내 영웅이 바로 곁에 있을 때만 희미하게 보인다 0~1 */
export function trapShown(a: ArenaState, t: { side: Side; pos: Vec2 }): number {
  if (t.side === 'player') return 1;
  const me = bodyOf(a, a.heroes[0]); return !me || me.hp <= 0 ? 0 : 0.45 * C01((TRAP.near - dist(me.pos, t.pos)) / 40);
}

/** 지금 땅에 그릴 표시들 (그림 없이 셈만 한다) */
export function marksOf(a: ArenaState, real: number): Look[] {
  const out: Look[] = [], now = a.b.time;
  const add = (m: Partial<Look> & Pick<Look, 'key' | 'pos' | 'r' | 'color'>) => out.push({ glow: 0, rim: 0, fold: 0, ring: 1, box: 1, turn: 0, ...m });
  for (const t of a.traps) {
    const k = trapShown(a, t) * C01((t.until - now) / 1.5); if (k <= 0) continue;
    const arm = C01((now - t.at) / TRAP.arm), p = 0.8 + 0.2 * Math.sin(real * 3 + t.id);
    add({ key: `t${t.id}`, pos: t.pos, r: t.r, color: t.side === 'player' ? RIFT : FOE, glow: 0.35 * k * arm * p, rim: 0.5 * k * arm, fold: 0.9 * k * p, ring: 1.6 - 0.6 * arm, box: 0.35 + 0.35 * arm, turn: real * 0.5 + (1 - arm) * 4 });
  }
  for (const h of a.heroes) {
    const u = bodyOf(a, h); if (!u || u.hp <= 0) continue;
    if (h.fold && now < h.fold.until && inView(a, { side: h.side, pos: h.fold, r: 30 })) {
      const left = C01((h.fold.until - now) / FOLD.sec); add({ key: `f${h.id}`, pos: h.fold, r: 58, color: RIFT, glow: 0.5, rim: 0.9, fold: 0.7, ring: 0.35 + 0.65 * left, box: 0.5, turn: -real * 1.4 });
    }
    if (!seen(a, 'player', u) || away(a, u)) continue;
    if (h.def.key === 'janu') {
      const both = marching(a, h), flip = C01(1 - (now - h.layerAt) / 0.5), c = both ? (Math.sin(real * 7) > 0 ? LIGHT : SHADE) : h.shade ? SHADE : LIGHT;
      add({ key: `l${h.id}`, pos: u.pos, r: u.radius * (both ? 3 : 2.2), color: c, glow: 0.4 + 0.5 * flip + (both ? 0.3 : 0), rim: 0.45 + 0.5 * flip, ring: 1 + 0.5 * flip });
    }
    if (h.def.key === 'ironclad' && sieged(a, h)) {
      const on = C01((now - h.layerAt) / 0.35), left = C01((h.siegeUntil - now) / SIEGE.sec);
      add({ key: `s${h.id}`, pos: u.pos, r: 62, color: STEEL, glow: 0.4 * on, rim: 0.8 * on, fold: 0.6 * on, ring: 0.45 + 0.55 * left, box: 0.95, turn: Math.PI / 4 });
      if (h.me) add({ key: `r${h.id}`, pos: u.pos, r: u.stats.attackRange, color: STEEL, rim: 0.4 * on });
    }
  }
  for (const u of a.b.units) {
    const i = a.info.get(u.uid); if (!i?.sent || !away(a, u)) continue;
    const left = C01((i.awayUntil! - now) / BEYOND.sec); if (!inView(a, { side: i.sent.hero < 3 ? 'player' : 'enemy', pos: u.pos, r: 60 })) continue;
    add({ key: `b${u.uid}`, pos: u.pos, r: Math.max(44, u.radius * 2.6), color: RIFT, glow: 0.6, rim: 1, fold: 1, ring: 0.3 + 0.7 * left, box: 0.4 + 0.4 * left, turn: real * 2.4 });
  }
  return out;
}

export class PhaseFx {
  private marks = new Map<string, Mark>(); private geo: { glow: THREE.BufferGeometry; rim: THREE.BufferGeometry; thin: THREE.BufferGeometry; fold: THREE.BufferGeometry } | null = null;
  /** 영웅마다 무기 끝 (포구가 있으면 포구, 없으면 두 손) · 이번 장면에 그릴 탄 · 날아가는 탄이 떠난 자리 */
  private guns = new Map<number, THREE.Object3D[]>(); private shots: ProjectileState[] = []; private left = new Map<number, THREE.Vector3>(); private shells: THREE.InstancedMesh | null = null; private a: ArenaState | null = null;
  constructor(private st: FinaleStage) { this.shells = this.load(); }
  /** 탄의 꼴. 첫 탄이 나갈 때 셰이더를 만드느라 멈칫하지 않도록 처음부터 세워 둔다 (빛깔 칸까지 있어야 같은 셰이더가 된다) */
  private load(): THREE.InstancedMesh {
    const g = new THREE.ConeGeometry(0.5, 1, 6, 1).translate(0, 0.5, 0).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.92, depthWrite: false, fog: false }), SHELLS);
    m.setColorAt(0, TINT); m.count = 0; m.visible = false; m.frustumCulled = false; m.renderOrder = 7; this.st.world.add(m); return m;
  }

  /** 몸이 서거나 바뀔 때 무기 끝을 찾아 둔다 */
  seat(a: ArenaState, u: UnitState, root: THREE.Object3D): void {
    if (!heroOf(a, u) || this.bodies.get(u.uid) === root) return; this.bodies.set(u.uid, root); const gun = root.userData.muzzle as THREE.Object3D | undefined, l = (gun ? [gun] : [root.getObjectByName('hand_r'), root.getObjectByName('hand_l')]).filter((o): o is THREE.Object3D => !!o); if (l.length) this.guns.set(u.uid, l); else this.guns.delete(u.uid);
  }
  private bodies = new Map<number, THREE.Object3D>();
  /** 무기 끝의 지금 자리. 원작 그림은 병사 키(1.6)를 무기 높이로 알고 있어, 키가 열 남짓인 영웅은 무릎에서 번쩍인다 */
  tipOf(uid: number, out: THREE.Vector3): THREE.Vector3 | null {
    const g = this.guns.get(uid), root = this.bodies.get(uid); if (!g || !root) return null; let far = -1;
    // 맨손으로 쏘는 영웅은 몸에서 더 멀리 내민 손이 쏘는 손이다
    root.getWorldPosition(TO); for (const o of g) { o.updateWorldMatrix(true, false); AT.setFromMatrixPosition(o.matrixWorld); const d = Math.hypot(AT.x - TO.x, AT.z - TO.z); if (d > far) { far = d; out.copy(AT); } }
    return out;
  }
  /** 제 포구에서 따로 번쩍이는 몸 */
  armed(u: UnitState): boolean { return !!this.bodies.get(u.uid)?.userData.muzzle; }
  /** 다른 그림이 맡지 않은 영웅의 탄을 가져온다 (view 가 정강이 높이로 나는 원래 탄에서 뺀다). 남은 탄을 돌려준다 */
  take(list: ProjectileState[]): ProjectileState[] { this.shots = []; return list.filter((p) => { if (p.impacted || p.def.arc || !(p.def.style === 'bullet' || p.def.style === 'tracer') || !this.guns.has(p.ownerUid)) return true; this.shots.push(p); return false; }); }
  /** 영웅의 탄: 무기 끝에서 상대의 가슴으로 곧게 난다. 제 빛깔의 꼬리에 밝은 알 */
  private fire(a: ArenaState): void {
    const list = this.shots, U = this.st.unit; for (const id of this.left.keys()) if (!list.some((p) => p.id === id)) this.left.delete(id);
    if (!list.length) { if (this.shells) this.shells.visible = false; return; }
    const S = this.shells ??= this.load(), D = DUMMY; let n = 0; S.visible = true;
    for (const p of list) {
      if (n + 2 > SHELLS) break; const foe = p.targetUid === null ? undefined : unitOf(a, p.targetUid), end = foe?.pos ?? p.target, tall = foe && heroOf(a, foe) ? 6.5 : 3.4;
      let from = this.left.get(p.id); if (!from) { from = this.tipOf(p.ownerUid, new THREE.Vector3())!; this.left.set(p.id, from); }
      TO.set(end.x * U, this.st.heightAt(end.x * U, end.y * U) + tall, end.y * U); AT.lerpVectors(from, TO, C01(p.progress)); const gone = AT.distanceTo(from), w = p.def.style === 'bullet' ? 0.8 : 0.55; D.position.copy(AT); D.lookAt(TO);
      TINT.set(p.def.color ?? (p.side === 'player' ? '#ffb45a' : '#ff7a4a')); D.scale.set(w, w, Math.min(7, 1 + gone)); D.updateMatrix(); S.setMatrixAt(n, D.matrix); S.setColorAt(n++, TINT); D.translateZ(0.15); D.scale.set(w * 0.58, w * 0.58, Math.min(3, 0.6 + gone)); D.updateMatrix(); S.setMatrixAt(n, D.matrix); S.setColorAt(n++, TINT.lerp(WHITE, 0.78));
    }
    S.count = n; S.instanceMatrix.needsUpdate = true; if (S.instanceColor) S.instanceColor.needsUpdate = true;
  }

  update(a: ArenaState, real: number): void {
    if (this.a !== a) { this.a = a; this.left.clear(); } this.fire(a);
    for (const m of this.marks.values()) m.live = false;
    for (const l of marksOf(a, real)) {
      let m = this.marks.get(l.key); if (!m) this.marks.set(l.key, m = this.make(l.key[0] === 'r')); m.live = true;
      const S = this.st.unit, r = l.r * S, x = l.pos.x * S, z = l.pos.y * S; m.root.position.set(x, this.st.heightAt(x, z) + 0.14, z);
      m.glow.scale.setScalar(r); m.rim.scale.setScalar(r * l.ring); m.fold.scale.setScalar(r * l.box); m.fold.rotation.y = l.turn;
      [l.glow, l.rim, l.fold].forEach((k, n) => { const q = m.mats[n]; q.opacity = k; q.color.set(l.color).offsetHSL(0, 0.1, -0.1).multiplyScalar(n ? 0.9 : 0.6); [m.glow, m.rim, m.fold][n].visible = k > 0.01; });
    }
    for (const [k, m] of this.marks) if (!m.live) { m.root.removeFromParent(); for (const q of m.mats) q.dispose(); this.marks.delete(k); }
  }
  private make(thin: boolean): Mark {
    const G = this.geo ??= { glow: pond(1), rim: hoop(0.12), thin: hoop(0.02), fold: new THREE.RingGeometry(0.78, 1, 4, 1).rotateX(-Math.PI / 2) };
    const root = new THREE.Group(), mats = [0, 1, 2].map(() => light(0xffffff, 0)), [glow, rim, fold] = [G.glow, thin ? G.thin : G.rim, G.fold].map((g, n) => { const o = new THREE.Mesh(g, mats[n]); o.renderOrder = 3 + n; o.position.y = n * 0.03; o.frustumCulled = false; root.add(o); return o; });
    // 네모에는 꼭짓점 밝기가 없다
    mats[2].vertexColors = false; this.st.world.add(root); return { root, glow, rim, fold, mats, live: true };
  }
  dispose(): void {
    for (const m of this.marks.values()) { m.root.removeFromParent(); for (const q of m.mats) q.dispose(); } this.marks.clear(); if (this.shells) { this.shells.removeFromParent(); this.shells.geometry.dispose(); (this.shells.material as THREE.Material).dispose(); this.shells.dispose(); this.shells = null; } this.guns.clear(); this.bodies.clear(); this.left.clear();
    if (this.geo) for (const g of Object.values(this.geo)) g.dispose(); this.geo = null;
  }
}
