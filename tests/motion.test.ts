/* 5.14 움직임 1차: 보통 병력의 공격 동작 · 숨쉬기 · 브란 거신 공격/숨쉬기 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bendModel, GEN_ATK_FRAME, GEN_ATK_STEPS, GEN_IDLE_FRAME, genAttackPick, hoverBob, idleWeight, kickTilt, newRide, RIDE_AIR, RIDE_GROUND, rideStep, treadJitter } from '../src/render3d/motion';
import { bake, setPanels } from '../src/render3d/bake';
import { UnitLayer, classify, genMotionOf, rideModeOf, unitLook } from '../src/render3d/units3d';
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

/* 움직임 2차: 차량·비행체 몸 기울기 */
describe('차량 몸 기울기', () => {
  /** spdAt(t)·yawAt(t) 대로 0.016초씩 돌리며 기울기 기록을 모은다 */
  const run = (P = RIDE_GROUND, T: number, spdAt: (t: number) => number, yawAt: (t: number) => number = () => 0, recAt: (t: number) => number = () => 0) => {
    const s = newRide(0, 0, yawAt(0));
    const out: Array<{ t: number; pitch: number; roll: number; kick: number }> = [];
    for (let t = 0.016; t <= T; t += 0.016) { rideStep(s, t, spdAt(t), yawAt(t), recAt(t), P); out.push({ t, pitch: s.pitch, roll: s.roll, kick: s.kick }); }
    return out;
  };
  it('출발하면 앞이 들렸다가(젖힘) 달리는 동안 제자리로 돌아온다', () => {
    const r = run(RIDE_GROUND, 4, () => 1);
    const min = Math.min(...r.map((x) => x.pitch));
    expect(min).toBeLessThan(-0.03);
    expect(min).toBeGreaterThanOrEqual(-RIDE_GROUND.accPitch - 1e-9);
    expect(Math.abs(r[r.length - 1].pitch)).toBeLessThan(0.005);
  });
  it('서면 앞으로 숙였다가 돌아온다', () => {
    const r = run(RIDE_GROUND, 5, (t) => (t < 2.5 ? 1 : 0)).filter((x) => x.t > 2.5);
    expect(Math.max(...r.map((x) => x.pitch))).toBeGreaterThan(0.03);
    expect(Math.abs(r[r.length - 1].pitch)).toBeLessThan(0.005);
  });
  it('왼쪽으로 돌면 지상 차량은 바깥(오른쪽, +)으로, 비행체는 안쪽(왼쪽, -)으로 기운다', () => {
    const g = run(RIDE_GROUND, 3, () => 1, (t) => t * 1.2);
    const a = run(RIDE_AIR, 3, () => 1, (t) => t * 1.2);
    expect(g[g.length - 1].roll).toBeGreaterThan(0.02);
    expect(g[g.length - 1].roll).toBeLessThanOrEqual(RIDE_GROUND.maxRoll + 1e-9);
    expect(a[a.length - 1].roll).toBeLessThan(-0.15);
    // 오른쪽으로 돌면 반대
    const a2 = run(RIDE_AIR, 3, () => 1, (t) => -t * 1.2);
    expect(a2[a2.length - 1].roll).toBeGreaterThan(0.15);
    // 서 있는 차량이 제자리에서 돌면 거의 기울지 않는다 (현가 쏠림은 빠르기에 비례)
    const g0 = run(RIDE_GROUND, 3, () => 0, (t) => t * 1.2);
    expect(Math.abs(g0[g0.length - 1].roll)).toBeLessThan(0.002);
  });
  it('방향이 한 번에 크게 바뀌어도(±π 넘김 포함) 기울기는 튀지 않고 한도 안에 있다', () => {
    const r = run(RIDE_AIR, 3, () => 1, (t) => (t < 1 ? 3.1 : -3.1));
    let maxStep = 0;
    for (let i = 1; i < r.length; i++) maxStep = Math.max(maxStep, Math.abs(r[i].roll - r[i - 1].roll), Math.abs(r[i].pitch - r[i - 1].pitch));
    expect(maxStep).toBeLessThan(0.05);
    for (const x of r) expect(Math.abs(x.roll)).toBeLessThanOrEqual(RIDE_AIR.maxRoll + 1e-9);
  });
  it('비행체는 빨리 날수록 앞으로 숙인다', () => {
    const r = run(RIDE_AIR, 5, () => 1);
    expect(r[r.length - 1].pitch).toBeGreaterThan(0.1);
    const idle = run(RIDE_AIR, 5, () => 0);
    expect(Math.abs(idle[idle.length - 1].pitch)).toBeLessThan(0.001);
  });
  it('쏘면 반동이 빠르게 올라갔다가 천천히 가라앉고, 쏜 쪽 반대로 젖혀진다', () => {
    // 엔진처럼: 쏘면 1, 초당 4 씩 줄어든다
    const r = run(RIDE_GROUND, 1.5, () => 0, () => 0, (t) => (t >= 0.5 ? Math.max(0, 1 - (t - 0.5) * 4) : 0));
    const peak = r.reduce((a, b) => (b.kick > a.kick ? b : a));
    expect(peak.kick).toBeGreaterThan(0.7);
    expect(peak.t).toBeLessThan(0.62);
    expect(r[r.length - 1].kick).toBeLessThan(0.05);
    const front = kickTilt(1, 0, 0.1), right = kickTilt(1, -Math.PI / 2, 0.1), back = kickTilt(1, Math.PI, 0.1);
    expect(front.pitch).toBeLessThan(-0.09);          // 앞으로 쏘면 앞이 들린다
    expect(back.pitch).toBeGreaterThan(0.09);         // 뒤로 쏘면 뒤가 들린다
    expect(right.roll).toBeLessThan(-0.09);           // 오른쪽으로 쏘면 왼쪽으로 기운다
  });
  it('잔떨림은 움직일 때만, 작게', () => {
    expect(treadJitter(1, 5, 0, 1)).toEqual({ pitch: 0, roll: 0, y: 0 });
    let mx = 0;
    for (let t = 0; t < 2; t += 0.01) { const j = treadJitter(t, 5, 1, 1); mx = Math.max(mx, Math.abs(j.pitch), Math.abs(j.roll)); }
    expect(mx).toBeGreaterThan(0.004); expect(mx).toBeLessThan(0.02);
  });
  it('떠 있는 비행체는 유닛마다 박자가 다르게 오르내리고, 빨리 날면 덜 흔들린다', () => {
    const amp = (spd: number) => { let m = 0; for (let t = 0; t < 10; t += 0.05) m = Math.max(m, Math.abs(hoverBob(t, 9, spd))); return m; };
    expect(amp(0)).toBeGreaterThan(0.3);
    expect(amp(1)).toBeLessThan(amp(0) * 0.5);
    const same = [1, 2, 3, 4, 5, 6].map((u) => hoverBob(2.2, u, 0));
    expect(new Set(same.map((v) => v.toFixed(2))).size).toBeGreaterThan(3);
  });
  it('차량·비행체만 받고, 붙박이 시설·보병은 빼며, 끄면 없다', () => {
    unitLook.frontier = true; unitLook.motion = true;
    try {
      let tanks = 0, air = 0;
      for (const def of unitById.values()) {
        const { kind } = classify(def);
        const m = rideModeOf(kind, def, true);
        if (def.stats.moveSpeed <= 0 || kind === 'soldier' || kind === 'turret') expect(m).toBe(0);
        if (kind === 'tank' && def.stats.moveSpeed > 0) { expect(m).toBe(1); tanks++; }
        if ((kind === 'air' || kind === 'drone') && def.stats.moveSpeed > 0) { expect(m).toBe(2); air++; }
      }
      expect(tanks).toBeGreaterThan(0); expect(air).toBeGreaterThan(0);
      unitLook.motion = false;
      for (const def of unitById.values()) expect(rideModeOf(classify(def).kind, def, true)).toBe(0);
    } finally { unitLook.motion = true; unitLook.frontier = false; }
  });
});
