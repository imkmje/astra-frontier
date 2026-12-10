/* 3.41: 보행 기계 모델 (Quaternius Animated Mech Pack, CC0) */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MECH_IDS, registerMech, buildMechPose, SHOOT_POSE, hasMech } from '../src/render3d/mechKit';
import { mechFor, unitLook, LIVERIES } from '../src/render3d/units3d';

// 모델 안에 묻힌 자료(data: 주소)를 읽을 때 three 가 브라우저의 ProgressEvent 를 찾는다
const G = globalThis as unknown as { ProgressEvent?: unknown };
if (!G.ProgressEvent) G.ProgressEvent = class extends Event { loaded = 0; total = 0; lengthComputable = false; constructor(t: string, o: { loaded?: number; total?: number } = {}) { super(t); this.loaded = o.loaded ?? 0; this.total = o.total ?? 0; } };

const file = (id: string) => `public/assets3d/mechs/${id}.glb`;
const anims: Record<string, string[]> = {};
const buf = (id: string) => { const b = readFileSync(file(id)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

describe('보행 기계 모델', () => {
  beforeAll(async () => {
    for (const id of MECH_IDS) {
      await MeshoptDecoder.ready;
      const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buf(id), '');
      anims[id] = g.animations.map((a) => a.name);
      registerMech(id, g);
    }
  });
  it('세 모델 파일이 있고, 걷기·서 있기·쏘기 동작이 들어 있다', async () => {
    for (const id of MECH_IDS) {
      expect(existsSync(file(id)), id).toBe(true);
      const names = anims[id];
      for (const n of ['Walk', 'Idle', 'Shoot']) expect(names, `${id} ${n}`).toContain(n);
      expect(hasMech(id)).toBe(true);
    }
  });
  it('자세를 구우면 키가 맞고 발이 땅(y=0)에 닿는다', () => {
    const g = buildMechPose('leela', -1, 1.7)!;
    g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g);
    expect(b.max.y - b.min.y).toBeCloseTo(1.7, 1);
    expect(b.min.y).toBeCloseTo(0, 2);
  });
  it('걷기 자세마다 모양이 다르다 (동작이 실제로 구워짐)', () => {
    const sig = (ph: number) => {
      const g = buildMechPose('mike', ph, 8)!; g.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(g); return [b.max.x - b.min.x, b.max.z - b.min.z].map((v) => v.toFixed(2)).join();
    };
    const poses = new Set([sig(-1), sig(0), sig(0.25), sig(0.5), sig(0.75), sig(SHOOT_POSE)]);
    expect(poses.size).toBeGreaterThanOrEqual(4);
  });
  it('인간 쪽 보병·보행 기갑만 바꾸고, 기원 전용·사령관 전용·생체는 그대로 둔다', () => {
    unitLook.frontier = true;
    expect(mechFor('soldier', 'ally', LIVERIES.logan, '')).toBe('leela');
    expect(mechFor('walker', 'ally', LIVERIES.logan, '')).toBe('george');
    expect(mechFor('walker', 'enemy', LIVERIES.logan, '')).toBe('mike');
    expect(mechFor('soldier', 'ally', LIVERIES.helia, '')).toBeNull();   // 항성 기원 전용 모델
    expect(mechFor('soldier', 'ally', LIVERIES.echo, 'um:ech_mourner')).toBeNull(); // 사령관 전용 모델
    expect(mechFor('walker', 'bio', LIVERIES.selin, '')).toBeNull();
    expect(mechFor('tank', 'ally', LIVERIES.logan, '')).toBeNull();
    unitLook.frontier = false;
    expect(mechFor('soldier', 'ally', LIVERIES.logan, '')).toBeNull();    // 예전 화풍에서는 쓰지 않는다
  });
  it('3.42: 아군 보행 기갑은 사령관과 상관없이 조지, 미이크는 정강이를 굵혀 막대처럼 보이지 않는다', () => {
    unitLook.frontier = true;
    for (const id of ['ironclad', 'morgan', 'valkyrie07', 'seraph'] as const) expect(mechFor('walker', 'ally', LIVERIES[id], ''), id).toBe('george');
    unitLook.frontier = false;
    // 발 근처(아래 15%) 단면 폭이 키의 6% 이상 (굵히기 전 3.6%)
    const g = buildMechPose('mike', -1, 8)!; g.updateMatrixWorld(true);
    const v = new THREE.Vector3(); let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    g.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
        if (v.y > 8 * 0.15) continue;
        minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minZ = Math.min(minZ, v.z); maxZ = Math.max(maxZ, v.z);
      }
    });
    expect(Math.min(maxX - minX, maxZ - minZ)).toBeGreaterThan(8 * 0.06);
  });
});
