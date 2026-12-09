/**
 * 유닛 3D 표현 (2.3.0).
 * 병종 정의(태그·이동 방식·크기)를 보고 모델 종류를 고른 뒤, 종류마다 InstancedMesh 하나로 그린다.
 *  - 아군 기계 : 시안의 전차·부양 장갑차·보행기갑·자주포·포탑·수송선·보병
 *  - 적 기계   : 같은 모델에 붉은 표식등 (진영은 바닥 고리 색으로도 구별)
 *  - 군체 생물 : 진드기·분쇄종·망령 (셀린의 아군 생체 병력은 보랏빛)
 * 2.5.0 에서 병종마다 고유 모델로 늘린다.
 */
import * as THREE from 'three';
import * as M from '../mockup/models';
import { bake, type BakedModel, type BakedPart } from './bake';
import type { UnitDef, UnitState } from '../engine/types';

export type ModelKind = 'soldier' | 'tank' | 'apc' | 'walker' | 'artillery' | 'turret' | 'air' | 'drone' | 'mite' | 'crusher' | 'wraith';
export type Variant = 'ally' | 'enemy' | 'bio';

const MECH_TAGS = ['mech', 'vehicle', 'drone', 'infantry', 'structure'] as const;

export function isCreature(def: UnitDef): boolean {
  if (def.tags.includes('bio')) return true;
  return def.side === 'enemy' && !def.tags.some((t) => (MECH_TAGS as readonly string[]).includes(t));
}

export function classify(def: UnitDef): { kind: ModelKind; variant: Variant } {
  const size = def.visual.size;
  if (isCreature(def)) {
    const variant: Variant = def.side === 'enemy' ? 'enemy' : 'bio';
    if (def.tags.includes('air')) return { kind: 'wraith', variant };
    return { kind: size <= 10 ? 'mite' : 'crusher', variant };
  }
  const variant: Variant = def.side === 'enemy' ? 'enemy' : 'ally';
  const loco = def.visual.locomotion;
  if (def.tags.includes('structure') || def.stats.moveSpeed === 0) return { kind: 'turret', variant };
  if (def.tags.includes('drone')) return { kind: 'drone', variant };
  if (def.tags.includes('air')) return { kind: 'air', variant };
  if (def.tags.includes('infantry') || loco === 'foot') return { kind: 'soldier', variant };
  if (def.tags.includes('siege') && loco !== 'legs') return { kind: 'artillery', variant };
  if (loco === 'legs') return { kind: 'walker', variant };
  if (loco === 'hover' || loco === 'wheels') return { kind: 'apc', variant };
  return { kind: 'tank', variant };
}

/* ───────────── 재질 바꾸기 ───────────── */

const ENEMY_GLOW = new THREE.Color(0xff5236);
const BIO_GLOW = new THREE.Color(0xc58cff);

function recolorFor(variant: Variant): ((m: THREE.Material) => THREE.Material) | undefined {
  if (variant === 'ally') return undefined;
  return (m) => {
    const c = m.clone() as THREE.MeshStandardMaterial;
    if (!('emissive' in c)) return c;
    const glowing = c.emissiveIntensity > 1 && c.emissive.getHex() !== 0;
    if (variant === 'enemy') {
      if (glowing) { c.emissive.copy(ENEMY_GLOW); c.color.copy(ENEMY_GLOW); }
      else c.color.multiplyScalar(0.62).lerp(new THREE.Color(0x5a3a30), 0.25); // 적 기계: 어둡고 녹슨 빛
    } else {
      if (glowing) { c.emissive.copy(BIO_GLOW); c.color.copy(BIO_GLOW); }
      else c.color.lerp(new THREE.Color(0x4a3858), 0.55); // 길들인 생체: 보랏빛 갑각
    }
    return c;
  };
}

/* ───────────── 모델 틀 ───────────── */

function soldierRoot(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(M.soldierGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }));
  body.castShadow = true;
  g.add(body, new THREE.Mesh(M.visorGeometry(), M.visorMaterial()));
  return g;
}

function miteRoot(): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.Mesh(M.miteGeometry(), M.miteMaterial()); m.castShadow = true;
  g.add(m);
  return g;
}

function droneRoot(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x8a9094, roughness: 0.5, metalness: 0.4 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x7fd6e8, emissive: 0x7fd6e8, emissiveIntensity: 3 });
  const rotorM = new THREE.MeshStandardMaterial({ color: 0x2c3034, roughness: 0.4, metalness: 0.5, transparent: true, opacity: 0.75 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8).scale(1.3, 0.5, 1), body); core.castShadow = true; g.add(core);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.1), body); arm.position.set(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6); arm.rotation.y = -a; g.add(arm);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14), rotorM); rotor.position.set(Math.cos(a) * 1.1, 0.08, Math.sin(a) * 1.1); g.add(rotor);
  }
  // 앞쪽 눈 하나만 빛난다 (회전 날개까지 빛나면 번짐에 덮여 모양이 안 보인다)
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), glow); eye.position.set(0.62, 0.02, 0); g.add(eye);
  return g;
}

interface Template { model: BakedModel; base: number /* 바닥에서 띄우는 높이 */ }

function buildTemplate(kind: ModelKind, variant: Variant): Template {
  const recolor = recolorFor(variant);
  switch (kind) {
    case 'tank': { const v = M.buildTank(); return { model: bake(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'apc': { const v = M.buildAPC(); return { model: bake(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: v.hover ?? 0 }; }
    case 'walker': { const v = M.buildWalker(); return { model: bake(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'artillery': { const v = M.buildArtillery(); return { model: bake(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'turret': { const v = M.buildTurret(); return { model: bake(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'air': return { model: bake(M.buildDropship(), { recolor }), base: 9 };
    case 'drone': return { model: bake(droneRoot(), { recolor }), base: 5 };
    case 'soldier': return { model: bake(soldierRoot(), { recolor }), base: 0 };
    case 'mite': return { model: bake(miteRoot(), { recolor }), base: 0 };
    case 'crusher': { const c = M.buildCrusher(); return { model: bake(c.root, { recolor }), base: 0 }; }
    case 'wraith': { const c = M.buildWraith(); return { model: bake(c.root, { recolor }), base: 10 }; }
  }
}

/* ───────────── 묶음 그리기 ───────────── */

class Pool {
  hull: THREE.InstancedMesh;
  turret: THREE.InstancedMesh | null;
  count = 0;
  constructor(readonly tpl: Template, private scene: THREE.Object3D, private cap = 32) {
    this.hull = this.make(tpl.model.hull, cap);
    this.turret = tpl.model.turret ? this.make(tpl.model.turret, cap) : null;
  }
  private make(p: BakedPart, cap: number): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(p.geo, p.mats, cap);
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(m);
    return m;
  }
  ensure(n: number): void {
    if (n <= this.cap) return;
    while (this.cap < n) this.cap *= 2;
    for (const k of ['hull', 'turret'] as const) {
      const old = this[k];
      if (!old) continue;
      this.scene.remove(old); old.dispose();
      this[k] = this.make(k === 'hull' ? this.tpl.model.hull : this.tpl.model.turret!, this.cap);
    }
  }
  begin(): void { this.count = 0; }
  end(): void {
    this.hull.count = this.count; this.hull.instanceMatrix.needsUpdate = true;
    if (this.turret) { this.turret.count = this.count; this.turret.instanceMatrix.needsUpdate = true; }
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _off = new THREE.Vector3();

/** 화면에 보이는 크기 = 판정 반경 × 이 배율 (판정 원보다 조금 크게 그려야 손가락 아래에서도 보인다) */
const LOOK = 1.7;

export class UnitLayer {
  private pools = new Map<string, Pool>();
  private kindCache = new Map<string, { kind: ModelKind; variant: Variant }>();

  constructor(private scene: THREE.Object3D) {}

  kindOf(def: UnitDef): { kind: ModelKind; variant: Variant } {
    let k = this.kindCache.get(def.id);
    if (!k) { k = classify(def); this.kindCache.set(def.id, k); }
    return k;
  }

  private pool(kind: ModelKind, variant: Variant): Pool {
    const key = `${kind}:${variant}`;
    let p = this.pools.get(key);
    if (!p) { p = new Pool(buildTemplate(kind, variant), this.scene); this.pools.set(key, p); }
    return p;
  }

  /** 한 유닛의 화면 배율(모델 좌표 → m) */
  scaleOf(u: UnitState, def: UnitDef, tpl: Template, kind: ModelKind): number {
    const want = u.radius * 0.1 * 2 * LOOK; // m
    if (kind === 'soldier') return 1.25;   // 보병은 실제 사람 크기 (대신 셋이 한 조)
    return want / Math.max(0.5, tpl.model.footprint) * (def.tags.includes('boss') ? 1.15 : 1);
  }

  update(units: UnitState[], defs: (id: string) => UnitDef | undefined, ground: (x: number, z: number) => number, t: number): void {
    for (const p of this.pools.values()) p.begin();
    // 1차: 종류별 개수 세기(용량 확보)
    const counts = new Map<Pool, number>();
    const plan: Array<{ u: UnitState; def: UnitDef; pool: Pool; kind: ModelKind }> = [];
    for (const u of units) {
      if (u.hp <= 0) continue;
      const def = defs(u.defId);
      if (!def) continue;
      const { kind, variant } = this.kindOf(def);
      const pool = this.pool(kind, variant);
      const n = kind === 'soldier' ? 3 : 1;
      counts.set(pool, (counts.get(pool) ?? 0) + n);
      plan.push({ u, def, pool, kind });
    }
    for (const [pool, n] of counts) pool.ensure(n);

    for (const { u, def, pool, kind } of plan) {
      const tpl = pool.tpl;
      const sc = this.scaleOf(u, def, tpl, kind);
      const X = u.pos.x * 0.1, Z = u.pos.y * 0.1;
      const yaw = -u.facing;
      const tyaw = -u.turretAngle;
      const bob = kind === 'air' || kind === 'drone' || kind === 'wraith' ? Math.sin(t * 1.7 + u.uid) * 0.5
        : kind === 'crusher' || kind === 'mite' ? Math.abs(Math.sin(t * 6 + u.uid)) * 0.06 * sc : 0;
      const recoil = u.recoil * 0.25;
      if (kind === 'soldier') {
        // 보병 한 기 = 세 명 한 조 (삼각 대형)
        for (let i = 0; i < 3; i++) {
          const a = yaw + (i === 0 ? 0 : i === 1 ? 2.3 : -2.3);
          const r = i === 0 ? 0.9 : 1.1;
          const x = X + Math.cos(a) * r * (i === 0 ? 1 : 0.9), z = Z - Math.sin(a) * r;
          _p.set(x, ground(x, z), z);
          _q.setFromAxisAngle(UP, tyaw);
          _s.setScalar(sc);
          _m.compose(_p, _q, _s);
          pool.hull.setMatrixAt(pool.count++, _m);
        }
        continue;
      }
      const y = ground(X, Z) + tpl.base + bob;
      _p.set(X - Math.cos(yaw) * recoil, y, Z + Math.sin(yaw) * recoil);
      _q.setFromAxisAngle(UP, yaw);
      _s.setScalar(sc);
      _m.compose(_p, _q, _s);
      pool.hull.setMatrixAt(pool.count, _m);
      if (pool.turret) {
        // 포탑: 차체 위 pivot 자리에서 절대 방향으로 돈다
        _off.copy(tpl.model.turret!.pivot).multiplyScalar(sc).applyQuaternion(_q);
        _q2.setFromAxisAngle(UP, tyaw);
        _m.compose(_p.add(_off), _q2, _s);
        pool.turret.setMatrixAt(pool.count, _m);
      }
      pool.count++;
    }
    for (const p of this.pools.values()) p.end();
  }

  /** 포구 위치(m). 모델에 포구가 없으면 유닛 위쪽 */
  muzzleOf(u: UnitState, def: UnitDef, ground: (x: number, z: number) => number, out: THREE.Vector3): THREE.Vector3 {
    const { kind, variant } = this.kindOf(def);
    const pool = this.pool(kind, variant);
    const tpl = pool.tpl;
    const sc = this.scaleOf(u, def, tpl, kind);
    const X = u.pos.x * 0.1, Z = u.pos.y * 0.1;
    const y = ground(X, Z) + tpl.base;
    const yaw = -u.facing, tyaw = -u.turretAngle;
    if (tpl.model.muzzle && tpl.model.turret) {
      _q.setFromAxisAngle(UP, yaw);
      _off.copy(tpl.model.turret.pivot).multiplyScalar(sc).applyQuaternion(_q);
      _q2.setFromAxisAngle(UP, tyaw);
      return out.copy(tpl.model.muzzle).multiplyScalar(sc).applyQuaternion(_q2).add(_off).add(_p.set(X, y, Z));
    }
    const h = kind === 'soldier' ? 1.6 : Math.max(0.8, tpl.model.height * sc * 0.6);
    return out.set(X + Math.cos(tyaw) * u.radius * 0.1, y + h, Z - Math.sin(tyaw) * u.radius * 0.1);
  }

  /** 유닛 머리 위 높이(m) — 체력 막대 자리 */
  topOf(u: UnitState, def: UnitDef): number {
    const { kind, variant } = this.kindOf(def);
    const tpl = this.pool(kind, variant).tpl;
    return tpl.base + (kind === 'soldier' ? 2.4 : tpl.model.height * this.scaleOf(u, def, tpl, kind) + 0.6);
  }

  dispose(): void {
    for (const p of this.pools.values()) {
      for (const m of [p.hull, p.turret]) if (m) { this.scene.remove(m); m.dispose(); }
    }
    this.pools.clear();
  }
}
