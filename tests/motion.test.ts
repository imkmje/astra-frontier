/* 5.14 움직임 1차: 보통 병력의 공격 동작 · 숨쉬기 · 브란 거신 공격/숨쉬기 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bendModel, GEN_ATK_FRAME, GEN_ATK_STEPS, GEN_IDLE_FRAME, genAttackPick, idleWeight } from '../src/render3d/motion';
import { bake, setPanels } from '../src/render3d/bake';
import { UnitLayer, genMotionOf, unitLook } from '../src/render3d/units3d';
import { MODELS as BRAN } from '../src/render3d/models/bran_colossus';
import { ATTACK_POSE, ATTACK_STEPS, IDLE_POSE, IDLE_STEPS } from '../src/render3d/frontierModels';
import { ATTACK_UNITS, IDLE_UNITS } from '../src/render3d/knightModel';
import { unitById } from '../src/data/registry';
import type { UnitState } from '../src/engine/types';

/** 키 2, 앞뒤 0.4 짜리 막대 사람 */
function stick(): ReturnType<typeof bake> {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 2, 0.4, 2, 8, 2).translate(0, 1, 0), new THREE.MeshStandardMaterial()));
  return bake(g);
}
const range = (geo: THREE.BufferGeometry, lo: number, hi: number) => {
  const p = geo.attributes.position; let x = 0, y = 0, n = 0;
  for (let i = 0; i < p.count; i++) if (p.getY(i) >= lo && p.getY(i) <= hi) { x += p.getX(i); y += p.getY(i); n++; }
  return { x: x / n, y: y / n };
};

describe('공격 흐름', () => {
  it('겨누기 → 쏘기 → 거두기 → 서 있는 모양으로 이어진다', () => {
    const seq = [0, 0.06, 0.2, 0.4, 0.6, 0.99].map(genAttackPick);
    expect(seq[0].a).toBe(GEN_ATK_FRAME);
    expect(seq[2].a).toBe(GEN_ATK_FRAME + 1);
    expect(seq[4].a).toBe(GEN_ATK_FRAME + 2);
    expect(seq[5].b).toBe(-1);
    expect(seq[5].f).toBeGreaterThan(0.99);
    for (const s of seq) { expect(s.f).toBeGreaterThanOrEqual(0); expect(s.f).toBeLessThanOrEqual(1); }
    // 단계 경계에서 모습이 튀지 않는다: 앞 단계 끝(다음 자세 100%) = 뒤 단계 시작(그 자세 100%)
    const a = genAttackPick(0.1199), b = genAttackPick(0.12);
    expect(a.b).toBe(b.a); expect(a.f).toBeGreaterThan(0.99); expect(b.f).toBeLessThan(0.01);
  });
});

describe('숨쉬기', () => {
  it('0~1 사이를 오가고, 유닛마다 박자가 다르다', () => {
    let lo = 1, hi = 0;
    for (let t = 0; t < 8; t += 0.05) { const w = idleWeight(t, 7); lo = Math.min(lo, w); hi = Math.max(hi, w); }
    expect(lo).toBeLessThan(0.05); expect(hi).toBeGreaterThan(0.95);
    const same = [1, 2, 3, 4, 5, 6].map((u) => idleWeight(3.3, u));
    expect(new Set(same.map((v) => v.toFixed(2))).size).toBeGreaterThan(3);
  });
});

describe('몸 휘기', () => {
  it('점 개수는 그대로, 다리는 그대로, 윗몸만 숙이고 젖힌다', () => {
    const m = stick();
    const n = m.hull.geo.attributes.position.count;
    const base = range(m.hull.geo, 1.7, 2), feet = range(m.hull.geo, 0, 0.3);
    const aim = bendModel(m, GEN_ATK_FRAME), fire = bendModel(m, GEN_ATK_FRAME + 1), idle = bendModel(m, GEN_IDLE_FRAME);
    for (const b of [aim, fire, idle]) {
      expect(b.hull.geo.attributes.position.count).toBe(n);
      expect(b.hull.geo.groups.map((g) => g.count)).toEqual(m.hull.geo.groups.map((g) => g.count));
      const f = range(b.hull.geo, 0, 0.3);
      expect(Math.abs(f.x - feet.x)).toBeLessThan(0.01);
      expect(Math.abs(f.y - feet.y)).toBeLessThan(0.02);
      // 원래 모양은 건드리지 않는다
      expect(range(m.hull.geo, 1.7, 2).x).toBeCloseTo(base.x, 6);
    }
    expect(range(aim.hull.geo, 1.6, 2.1).x).toBeGreaterThan(base.x + 0.05);   // 겨누며 앞으로
    expect(range(fire.hull.geo, 1.6, 2.1).x).toBeLessThan(base.x - 0.05);     // 반동에 뒤로
    expect(range(idle.hull.geo, 1.6, 2.1).y).toBeGreaterThan(base.y);         // 들이쉬면 올라간다
    // 공격 자세 수
    expect(GEN_ATK_STEPS).toBe(3);
  });
});

const unit = (uid: number, defId: string): UnitState => ({
  uid, defId, side: 'enemy', controller: 'enemyAI', pos: { x: 100, y: 100 }, vel: { x: 0, y: 0 }, radius: 10, facing: 0, turretAngle: 0,
  hp: 10, shield: 0, cooldown: 0, targetUid: null, targetPointId: null, order: { type: 'idle' }, spawnedAt: 0, hitFlash: 0, muzzleFlash: 0, recoil: 0,
  slowUntil: 0, slowFactor: 1, stats: {} as never, siegeMul: 1, buffs: [], stillFor: 0, holding: false, siegeState: 'mobile', siegeTimer: 0, pendingOrder: null, retargetAt: 0, lastAttacker: null, waveId: null,
} as unknown as UnitState);

describe('보통 병력에 붙이기', () => {
  it('보병·보행 기갑만, 손으로 지은 동작이 있는 영웅은 빼고, 끄면 없다', () => {
    unitLook.frontier = true; unitLook.motion = true;
    expect(genMotionOf('soldier', 'en_infantry')).toBe(2);
    expect(genMotionOf('walker', 'pl_walker')).toBe(2);
    expect(genMotionOf('tank', 'en_crusher')).toBe(0);
    expect(genMotionOf('walker', 'brn_colossus')).toBe(0);
    expect(genMotionOf('soldier', 'vlo_squire')).toBe(1);
    unitLook.motion = false;
    expect(genMotionOf('soldier', 'en_infantry')).toBe(0);
    unitLook.motion = true; unitLook.frontier = false;
  });
  it('굽기가 끝나면 서 있는 보병이 숨쉬고, 쏘면 공격 자세를 섞는다', () => {
    // 무늬 그림(캔버스)을 만드는 재질이 있어 가짜 document 를 둔다 (gaitStride 시험과 같은 방법)
    (globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
    setPanels(false);
    unitLook.frontier = true; unitLook.motion = true;
    try {
      const scene = new THREE.Scene();
      const L = new UnitLayer(scene);
      const defs = (id: string) => unitById.get(id);
      const u = unit(3, 'en_infantry');
      L.update([u], defs, () => 0, 0);
      while (L.bakeStep(50)) { /* 다 굽는다 */ }
      const st = (L as unknown as { blendState: Map<number, { w: Float32Array; pool: { anim: { frames: number[] } } }> }).blendState;
      const wOf = (f: number) => { const s = st.get(u.uid * 4)!; return s.w[s.pool.anim.frames.indexOf(f)]; };
      let maxIdle = 0;
      for (let t = 0.1; t < 4; t += 0.1) { L.update([u], defs, () => 0, t); maxIdle = Math.max(maxIdle, wOf(GEN_IDLE_FRAME)); }
      expect(maxIdle).toBeGreaterThan(0.5);
      u.recoil = 1; L.update([u], defs, () => 0, 4.0);
      let maxFire = 0;
      for (let t = 4.02; t < 4.4; t += 0.02) { u.recoil = Math.max(0, u.recoil - 0.08); L.update([u], defs, () => 0, t); maxFire = Math.max(maxFire, wOf(GEN_ATK_FRAME + 1)); }
      expect(maxFire).toBeGreaterThan(0.5);
      // 맞으면 움찔 (몸이 뒤로 기운다)
      u.hitFlash = 0.12; L.update([u], defs, () => 0, 5.0); L.update([u], defs, () => 0, 5.05);
      const m = scene.children.find((o) => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count > 0) as THREE.InstancedMesh;
      const mat = new THREE.Matrix4(); m.getMatrixAt(0, mat);
      const up = new THREE.Vector3(0, 1, 0).applyMatrix4(mat.setPosition(0, 0, 0)).normalize();
      expect(up.y).toBeLessThan(0.9995);
    } finally { unitLook.frontier = false; }
  });
});

describe('브란 거신 공격·숨쉬기 (5.14)', () => {
  const verts = (g: THREE.Group) => { let n = 0; g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) n += m.geometry.attributes.position.count; }); return n; };
  it('공격·숨쉬기 영웅으로 등록되어 있고, 모든 자세의 점 개수가 같다 (서로 섞인다)', () => {
    expect(ATTACK_UNITS.has('brn_colossus')).toBe(true);
    expect(IDLE_UNITS.has('brn_colossus')).toBe(true);
    const n = verts(BRAN.brn_colossus(-1));
    for (let i = 0; i < ATTACK_STEPS; i++) expect(verts(BRAN.brn_colossus(ATTACK_POSE + i / ATTACK_STEPS))).toBe(n);
    for (let i = 0; i < IDLE_STEPS; i++) expect(verts(BRAN.brn_colossus(IDLE_POSE + i / IDLE_STEPS))).toBe(n);
    expect(verts(BRAN.brn_colossus(0.25))).toBe(n);
  });
  it('공격 자세는 서 있는 자세와 다르고, 발은 땅에 붙어 있다', () => {
    const box = (ph: number) => new THREE.Box3().setFromObject(BRAN.brn_colossus(ph));
    const st = box(-1), hit = box(ATTACK_POSE + 2 / ATTACK_STEPS), wind = box(ATTACK_POSE);
    expect(Math.abs(hit.max.x - st.max.x) + Math.abs(wind.max.y - st.max.y)).toBeGreaterThan(0.2);
    for (const b of [hit, wind]) { expect(b.min.y).toBeGreaterThan(-0.2); expect(b.max.y).toBeGreaterThan(5); }
  });
});
