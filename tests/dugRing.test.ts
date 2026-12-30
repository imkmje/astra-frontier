import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MOUND_REACH, MoundLayer, placeMounds } from '../src/render3d/digKit';
import type { UnitState } from '../src/engine/types';

describe('5.198.9 땅속에 숨은 병력의 고리', () => {
  it('고리의 반지름이 흙더미가 뻗는 거리보다 작지 않다', () => {
    const L = new MoundLayer(new THREE.Group()), body = 1.4, m = new THREE.Matrix4(), s = new THREE.Vector3();
    L.begin(); placeMounds(L, { uid: 3, pos: { x: 100, y: 100 }, burrowed: true } as unknown as UnitState, 10, body, () => 0); L.end();
    expect(L.mesh.count).toBe(1);
    L.mesh.getMatrixAt(0, m); m.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
    // 화면 거리 1 = 엔진 거리 10
    expect(body * MOUND_REACH).toBeGreaterThanOrEqual(Math.max(s.x, s.z) * 10 - 1e-3);
  });
});
