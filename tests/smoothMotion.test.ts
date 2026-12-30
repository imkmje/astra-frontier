/* 4.79 부드러운 움직임: 자세 섞기 · 쓰러지는 연출 · 방향 부드럽게 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DEATH_SEC, UnitLayer, deathStyle, morphGeo, unitLook } from '../src/render3d/units3d';
import { unitById } from '../src/data/registry';
import type { UnitState } from '../src/engine/types';

const part = (n: number, y: number) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(y), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0), 3));
  g.addGroup(0, n, 0);
  return { geo: g, mats: [], pivot: new THREE.Vector3() };
};

describe('자세 묶기', () => {
  it('점 개수가 같은 자세들은 모프 타깃으로 묶인다', () => {
    const g = morphGeo([part(6, 0), part(6, 1), part(6, 2)]);
    expect(g).not.toBeNull();
    expect(g!.morphAttributes.position.length).toBe(3);
    expect(g!.morphTargetsRelative).toBe(false);
  });
  it('구조가 다르면 묶지 않는다 (예전 방식으로)', () => {
    expect(morphGeo([part(6, 0), part(9, 1)])).toBeNull();
  });
});

const unit = (uid: number, defId: string, x = 100): UnitState => ({
  uid, defId, side: 'enemy', controller: 'enemyAI', pos: { x, y: 100 }, vel: { x: 0, y: 0 }, radius: 10, facing: 0, turretAngle: 0,
  hp: 10, shield: 0, cooldown: 0, targetUid: null, targetPointId: null, order: { type: 'idle' }, spawnedAt: 0, hitFlash: 0, muzzleFlash: 0, recoil: 0,
  slowUntil: 0, slowFactor: 1, stats: {} as never, siegeMul: 1, buffs: [], stillFor: 0, holding: false, siegeState: 'mobile', siegeTimer: 0, pendingOrder: null, retargetAt: 0, lastAttacker: null, waveId: null,
} as unknown as UnitState);

describe('쓰러지는 연출', () => {
  it('사람·생물·차량·비행은 쓰러지고, 시설은 그대로 사라진다', () => {
    const d = (id: string) => unitById.get(id)!;
    expect(deathStyle('soldier', d('en_infantry'))).toBe(1);
    expect(deathStyle('crusher', d('en_carapace'))).toBe(2);
    const was = unitLook.frontier; unitLook.frontier = true;
    // 5.154 결정은 깨지고, 돌은 허물어지고, 나무는 넘어간다
    expect(deathStyle('mite', d('en_mite'))).toBe(6);
    expect(deathStyle('walker', d('en_colossus'))).toBe(7);
    expect(deathStyle('soldier', d('rie_wisp'))).toBe(4);
    expect(deathStyle('walker', d('ru_ancient'))).toBe(1);
    unitLook.frontier = was;
    expect(deathStyle('tank', d('en_crusher'))).toBe(3);
    expect(deathStyle('turret', d('df_turret'))).toBe(0);
  });
  it('사라진 유닛은 정해진 시간 동안만 더 그려진다', () => {
    unitLook.frontier = false;
    const scene = new THREE.Scene();
    const L = new UnitLayer(scene);
    const defs = (id: string) => unitById.get(id);
    const g = () => 0;
    const drawn = () => scene.children.reduce((n, o) => n + ((o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : 0), 0);
    const u = unit(1, 'en_mite');
    L.update([u], defs, g, 0);
    const alive = drawn();
    expect(alive).toBeGreaterThan(0);
    L.update([], defs, g, 0.1);              // 방금 죽음 → 쓰러지는 중
    expect(drawn()).toBe(alive);
    L.update([], defs, g, 0.1 + DEATH_SEC * 0.5);
    expect(drawn()).toBe(alive);
    L.update([], defs, g, 0.1 + DEATH_SEC + 0.05); // 다 쓰러짐 → 사라짐
    expect(drawn()).toBe(0);
  });
  it('판이 끝나면 여러 판이 나눠 쓰는 그림자 재질도 놓는다 (안 놓으면 지난 판의 그리기 장치가 남는다)', () => {
    const was = unitLook.frontier; unitLook.frontier = true;
    try {
      const seen = new Set<THREE.Material>(), run = () => {
        const scene = new THREE.Scene(), L = new UnitLayer(scene), pools = (L as unknown as { animList: unknown[] }).animList;
        for (let i = 0; i < 400 && !pools.length; i++) L.update([unit(1, 'en_mite')], (id) => unitById.get(id), () => 0, i * 0.05); // 자세를 다 구우면 섞어 그리는 묶음이 선다
        scene.traverse((o) => { const m = (o as THREE.Mesh).customDepthMaterial; if (m) seen.add(m); }); return L;
      };
      const L = run(); expect(seen.size).toBe(1); const m = [...seen][0]; let gone = 0; m.addEventListener('dispose', () => gone++);
      L.dispose(); expect(gone).toBe(1); run().dispose(); expect(seen.size).toBe(1); expect(gone).toBe(2); // 다음 판에서도 같은 재질을 다시 쓴다
    } finally { unitLook.frontier = was; }
  });
});

describe('방향 부드럽게', () => {
  it('방향이 확 바뀌어도 한 화면에 다 돌지 않고, 조금 뒤에는 따라간다', () => {
    unitLook.frontier = false;
    const scene = new THREE.Scene();
    const L = new UnitLayer(scene);
    const defs = (id: string) => unitById.get(id);
    const u = unit(7, 'en_mite');
    const yawNow = () => {
      const m = scene.children.find((o) => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count > 0) as THREE.InstancedMesh;
      const mat = new THREE.Matrix4(); m.getMatrixAt(0, mat);
      const q = new THREE.Quaternion(); mat.decompose(new THREE.Vector3(), q, new THREE.Vector3());
      return new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
    };
    L.update([u], defs, () => 0, 0);
    expect(Math.abs(yawNow())).toBeLessThan(1e-6);
    u.facing = -Math.PI / 2; u.turretAngle = -Math.PI / 2;
    L.update([u], defs, () => 0, 1 / 60);
    const a = yawNow();
    expect(a).toBeGreaterThan(0.05);
    expect(a).toBeLessThan(Math.PI / 2 - 0.3);
    for (let i = 2; i < 40; i++) L.update([u], defs, () => 0, i / 60);
    expect(yawNow()).toBeCloseTo(Math.PI / 2, 2);
  });
});
