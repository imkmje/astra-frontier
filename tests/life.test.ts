/* 움직임 3차: 군체 꿈틀거림 · 망령 일렁임 · 결정체 흔들림 · 맨몸 투사 들썩임 */
import { describe, expect, it } from 'vitest';
import { LIFE_CRYSTAL, LIFE_GAIT, LIFE_GHOST, LIFE_HIVE, LIFE_MAX_TILT, lifePose, lifeStep, newLife, type LifeMode, type LifePose } from '../src/render3d/motion';
import { classify, lifeModeOf, rideModeOf, genMotionOf, unitLook } from '../src/render3d/units3d';
import { unitById } from '../src/data/registry';
import * as THREE from 'three';
import { setPanels } from '../src/render3d/bake';
import { UnitLayer } from '../src/render3d/units3d';
import type { UnitState } from '../src/engine/types';

const blank = (): LifePose => ({ pitch: 0, roll: 0, yaw: 0, lift: 0, fwd: 0, side: 0, sx: 1, sy: 1, sz: 1 });
const KEYS = ['pitch', 'roll', 'yaw', 'lift', 'fwd', 'side', 'sx', 'sy', 'sz'] as const;
const MODES: LifeMode[] = [LIFE_HIVE, LIFE_GHOST, LIFE_CRYSTAL, LIFE_GAIT];

/** spdAt·yawAt·recAt 대로 0.016초씩 돌리며 몸 모양을 모은다 */
function run(mode: LifeMode, T: number, spdAt: (t: number) => number, yawAt: (t: number) => number = () => 0, recAt: (t: number) => number = () => 0, uid = 7, size = 10) {
  const s = newLife(0, spdAt(0), yawAt(0), uid, size);
  const out: Array<LifePose & { t: number }> = [];
  let gait = 0;
  for (let t = 0.016; t <= T; t += 0.016) {
    lifeStep(s, t, spdAt(t), yawAt(t), recAt(t));
    gait = (gait + 0.016 * spdAt(t) * 1.5) % 1;
    out.push({ t, ...lifePose(mode, s, t, uid, gait, blank()) });
  }
  return out;
}
const span = (r: Array<Record<string, number>>, k: string) => Math.max(...r.map((x) => x[k])) - Math.min(...r.map((x) => x[k]));

describe('생동감: 끊김 없음·한도', () => {
  it('빠르기·방향·공격이 한꺼번에 바뀌어도(±π 넘김 포함) 한 화면 사이에 튀지 않는다', () => {
    for (const mode of MODES) {
      const r = run(mode, 6, (t) => (t < 2 ? 0 : t < 4 ? 1.4 : 0), (t) => (t < 3 ? 3.1 : -3.1), (t) => { const p = (t % 0.9) / 0.25; return p < 1 ? 1 - p : 0; });
      for (let i = 1; i < r.length; i++) {
        for (const k of KEYS) {
          // 반동은 한 화면에 0 → 1 로 튀지만 몸은 지수 꼴로 따라가 0.016초 사이엔 조금만 바뀐다 (덮치기는 일부러 빠르다)
          expect(Math.abs(r[i][k] - r[i - 1][k]), `${mode}:${k}@${r[i].t.toFixed(3)}`).toBeLessThan(0.09);
        }
      }
    }
  });
  it('기울기는 한도 안, 몸 배율은 0.82~1.22 안', () => {
    for (const mode of MODES) {
      const r = run(mode, 8, (t) => (t % 2 < 1 ? 1.5 : 0), (t) => t * 6, () => 1);
      for (const x of r) {
        for (const k of ['pitch', 'roll', 'yaw'] as const) expect(Math.abs(x[k])).toBeLessThanOrEqual(LIFE_MAX_TILT + 1e-9);
        for (const k of ['sx', 'sy', 'sz'] as const) { expect(x[k]).toBeGreaterThanOrEqual(0.82); expect(x[k]).toBeLessThanOrEqual(1.22); }
        expect(Math.abs(x.lift)).toBeLessThan(0.2);
        expect(Math.abs(x.fwd)).toBeLessThan(0.25);
      }
    }
  });
  it('끄면(갈래 0) 아무것도 바뀌지 않는다', () => {
    const s = newLife(0, 1, 0, 3);
    lifeStep(s, 0.5, 1, 1, 1);
    expect(lifePose(0, s, 0.5, 3, 0.3, blank())).toEqual(blank());
  });
});

describe('군체 꿈틀거림', () => {
  it('서 있어도 조금, 기어가면 더 크고 잦게 꿈틀거린다 (눈에 보이게)', () => {
    const idle = run(LIFE_HIVE, 6, () => 0).filter((x) => x.t > 1);
    const move = run(LIFE_HIVE, 6, () => 1).filter((x) => x.t > 1);
    expect(span(idle, 'sx')).toBeGreaterThan(0.06);
    expect(span(move, 'sx')).toBeGreaterThan(span(idle, 'sx') * 1.8);
    expect(span(move, 'yaw')).toBeGreaterThan(0.18);          // 좌우 흔들기 ±0.1 라디안 남짓 (약 6°)
    // 잦기: sx 가 1 을 넘나드는 횟수
    const cross = (r: typeof idle) => r.filter((x, i) => i > 0 && (r[i - 1].sx - 1) * (x.sx - 1) < 0).length;
    expect(cross(move)).toBeGreaterThan(cross(idle) * 2);
  });
  it('늘어날 때 폭은 줄어든다 (부피를 지키는 꿈틀거림)', () => {
    for (const x of run(LIFE_HIVE, 3, () => 1).slice(30)) if (Math.abs(x.sx - 1) > 0.03) expect(Math.sign(x.sz - 1)).toBe(-Math.sign(x.sx - 1));
  });
  it('공격하면 앞으로 덮치며 늘어났다가, 거두며 찌부러지고, 제자리로 돌아온다', () => {
    // 엔진처럼: 공격하면 1, 초당 4 씩 줄어든다
    const r = run(LIFE_HIVE, 2, () => 0, () => 0, (t) => (t >= 0.5 ? Math.max(0, 1 - (t - 0.5) * 4) : 0), 7, 1e9);
    const base = run(LIFE_HIVE, 2, () => 0, () => 0, () => 0, 7, 1e9);
    const d = r.map((x, i) => ({ t: x.t, fwd: x.fwd, sx: x.sx / base[i].sx }));
    const peak = d.reduce((a, b) => (b.fwd > a.fwd ? b : a));
    expect(peak.fwd).toBeGreaterThan(0.1);
    expect(peak.t).toBeLessThan(0.65);
    expect(Math.max(...d.map((x) => x.sx))).toBeGreaterThan(1.1);   // 늘어남
    expect(Math.min(...d.filter((x) => x.t > 0.6).map((x) => x.sx))).toBeLessThan(0.97); // 찌부러짐
    expect(d[d.length - 1].fwd).toBeLessThan(0.01);
    expect(Math.abs(d[d.length - 1].sx - 1)).toBeLessThan(0.01);
  });
  it('큰 몸은 느리게 꿈틀거린다', () => {
    const cross = (size: number) => { const r = run(LIFE_HIVE, 6, () => 1, () => 0, () => 0, 7, size); return r.filter((x, i) => i > 0 && (r[i - 1].sx - 1) * (x.sx - 1) < 0).length; };
    expect(cross(44)).toBeLessThan(cross(8) * 0.7);
  });
});

describe('망령·결정체·투사', () => {
  it('망령은 유닛마다 다른 박자로 오르내리고, 움직이면 앞으로 숙이며, 도는 안쪽으로 눕는다', () => {
    const at = [1, 2, 3, 4, 5, 6].map((u) => run(LIFE_GHOST, 2.2, () => 0, () => 0, () => 0, u).pop()!.lift);
    expect(new Set(at.map((v) => v.toFixed(2))).size).toBeGreaterThan(3);
    expect(span(run(LIFE_GHOST, 8, () => 0), 'lift')).toBeGreaterThan(0.18);
    const idle = run(LIFE_GHOST, 4, () => 0), mv = run(LIFE_GHOST, 4, () => 1);
    const avg = (r: typeof idle, k: 'pitch' | 'roll') => r.slice(-60).reduce((a, x) => a + x[k], 0) / 60;
    expect(avg(mv, 'pitch') - avg(idle, 'pitch')).toBeGreaterThan(0.1);
    const left = run(LIFE_GHOST, 3, () => 1, (t) => t * 1.5);
    expect(avg(left, 'roll') - avg(mv, 'roll')).toBeLessThan(-0.08);
  });
  it('결정체는 서 있을 때 기운 축이 돌고(세차), 움직이면 줄며, 쏘는 순간 앞으로 툭 숙인다', () => {
    const idle = run(LIFE_CRYSTAL, 6, () => 0);
    expect(span(idle, 'pitch')).toBeGreaterThan(0.15); expect(span(idle, 'roll')).toBeGreaterThan(0.15);
    expect(span(idle, 'yaw')).toBeGreaterThan(0.2);
    const mv = run(LIFE_CRYSTAL, 6, () => 1).filter((x) => x.t > 2);
    expect(span(mv, 'roll')).toBeLessThan(span(idle, 'roll') * 0.6);
    const fire = run(LIFE_CRYSTAL, 1.5, () => 0, () => 0, (t) => (t >= 0.5 ? Math.max(0, 1 - (t - 0.5) * 4) : 0));
    const calm = run(LIFE_CRYSTAL, 1.5, () => 0);
    const dp = fire.map((x, i) => x.pitch - calm[i].pitch);
    expect(Math.max(...dp)).toBeGreaterThan(0.15);
    expect(dp.findIndex((v) => v > 0.1) * 0.016).toBeLessThan(0.6);    // 쏜 뒤 0.1초 안에
  });
  it('맨몸 투사는 걸을 때만 들썩인다', () => {
    expect(span(run(LIFE_GAIT, 3, () => 0), 'lift')).toBeLessThan(1e-6);
    expect(span(run(LIFE_GAIT, 3, () => 1).slice(60), 'lift')).toBeGreaterThan(0.03);
  });
});

describe('어느 병력이 받나', () => {
  it('군체·망령·결정체·투사를 데이터로 고르고, 1·2차와 겹치지 않으며, 끄면 없다', () => {
    unitLook.frontier = true; unitLook.motion = true;
    try {
      const got = new Map<number, string[]>();
      for (const def of unitById.values()) {
        const { kind } = classify(def);
        for (const tur of [false, true]) {
          const m = lifeModeOf(kind, def, tur);
          if (m) {
            expect(rideModeOf(kind, def, tur)).toBe(0);
            expect(genMotionOf(kind, def.id)).toBe(0);
            expect(def.stats.moveSpeed).toBeGreaterThan(0);
            expect(def.tags.includes('structure')).toBe(false);
          }
          if (!tur && m) got.set(m, [...(got.get(m) ?? []), def.id]);
        }
      }
      const has = (m: number, id: string) => expect(got.get(m) ?? [], `${m}:${id}`).toContain(id);
      has(LIFE_HIVE, 'urs_tendril'); has(LIFE_HIVE, 'urs_bog'); has(LIFE_HIVE, 'urs_inker');
      // 5.62~5.66 외계 생물로 바뀐 병력은 꿈틀거리지 않고 걸음에 맞춰 출렁인다
      for (const id of ['arc_swarmling', 'sel_broodling', 'ves_larva', 'en_mite', 'en_maw', 'en_hiveMother', 'ksh_jaw', 'sl_spinner', 'odr_worm', 'odr_digger']) has(LIFE_GAIT, id);
      has(LIFE_GHOST, 'ech_dirge'); has(LIFE_GHOST, 'oy_bearer'); has(LIFE_GHOST, 'en_siphon'); has(LIFE_GHOST, 'cd_eye');
      has(LIFE_CRYSTAL, 'orr_shard'); has(LIFE_CRYSTAL, 'ion_needle'); has(LIFE_CRYSTAL, 'orr_shardling'); has(LIFE_CRYSTAL, 'ion_shade');
      has(LIFE_GAIT, 'zrk_novice');
      // 손으로 지은 동작이 있는 영웅은 받지 않는다
      for (const id of ['zrk_hero', 'cha_hero', 'ion_hero']) expect(lifeModeOf(classify(unitById.get(id)!).kind, unitById.get(id)!, false)).toBe(0);
      unitLook.motion = false;
      for (const def of unitById.values()) expect(lifeModeOf(classify(def).kind, def, false)).toBe(0);
    } finally { unitLook.motion = true; unitLook.frontier = false; }
  });
});

const unit = (uid: number, defId: string, x = 100): UnitState => ({
  uid, defId, side: 'enemy', controller: 'enemyAI', pos: { x, y: 100 }, vel: { x: 0, y: 0 }, radius: 10, facing: 0, turretAngle: 0,
  hp: 10, shield: 0, cooldown: 0, targetUid: null, targetPointId: null, order: { type: 'idle' }, spawnedAt: 0, hitFlash: 0, muzzleFlash: 0, recoil: 0,
  slowUntil: 0, slowFactor: 1, stats: {} as never, siegeMul: 1, buffs: [], stillFor: 0, holding: false, siegeState: 'mobile', siegeTimer: 0, pendingOrder: null, retargetAt: 0, lastAttacker: null, waveId: null,
} as unknown as UnitState);

describe('그리기에 붙이기', () => {
  it('꿈틀거리는 생물은 서 있어도 몸 길이가 바뀌고, 끄면 그대로다 (엔진 상태는 안 건드린다)', () => {
    (globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
    setPanels(false);
    const lens = (on: boolean) => {
      unitLook.frontier = true; unitLook.motion = on;
      try {
        const scene = new THREE.Scene();
        const L = new UnitLayer(scene);
        const defs = (id: string) => unitById.get(id);
        const u = unit(11, 'urs_tendril');
        const before = JSON.stringify(u);
        const out: number[] = [];
        for (let t = 0; t < 2; t += 0.1) {
          L.update([u], defs, () => 0, t);
          const m = scene.children.find((o) => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count > 0) as THREE.InstancedMesh;
          const mat = new THREE.Matrix4(); m.getMatrixAt(0, mat);
          const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); mat.decompose(p, q, sc);
          out.push(sc.x / sc.z);
        }
        expect(JSON.stringify(u)).toBe(before);
        return out;
      } finally { unitLook.motion = true; unitLook.frontier = false; }
    };
    const on = lens(true), off = lens(false);
    expect(Math.max(...on) - Math.min(...on)).toBeGreaterThan(0.05);
    expect(Math.max(...off) - Math.min(...off)).toBeLessThan(1e-6);
  });
});
