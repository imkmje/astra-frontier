import { describe, expect, it } from 'vitest';
import fs from 'fs';
import * as THREE from 'three';
import { hasHumans, heroFrame, humanPose, registerHumans, setFrames } from '../src/render3d/humanKit';
import { COMMANDER_MODELS } from '../src/render3d/commanderModels';
import { ATTACK_POSE, IDLE_POSE } from '../src/render3d/frontierModels';
import { MODELS as ZRK } from '../src/render3d/models/zarkan';

/** 5.0 사람형 몸: 구운 파일을 읽어 자세를 만들고, 영웅 모델이 그 몸을 쓰는지 */
describe('사람형 몸 (humanKit)', () => {
  const buf = fs.readFileSync('public/assets3d/humans/ual.bin');
  registerHumans(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

  it('파일을 읽으면 동작 묶음과 장 수가 맞다', () => {
    expect(hasHumans()).toBe(true);
    expect(setFrames('walk')).toBe(8);
    expect(setFrames('slashLight')).toBe(6);
    expect(setFrames('idle')).toBe(6);
  });

  it('자세마다 몸 형상의 정점 수가 같고, 발은 땅 근처, 키는 약 1.8', () => {
    const counts = new Set<number>();
    for (const [s, n] of [['walk', 8], ['slashHeavy', 6], ['swordIdle', 6]] as const) for (let f = 0; f < n; f++) {
      const p = humanPose(s, f, s !== 'slashHeavy')!;
      counts.add(p.geos[0].attributes.position.count);
      const box = new THREE.Box3(); for (const g of p.geos) { g.computeBoundingBox(); box.union(g.boundingBox!); }
      expect(box.min.y).toBeGreaterThan(-0.25); expect(box.min.y).toBeLessThan(0.25);
      expect(box.max.y).toBeGreaterThan(1.0); expect(box.max.y).toBeLessThan(2.2);   // 웅크린 공격 자세는 키가 낮다
    }
    expect(counts.size).toBe(1);
  });

  it('장 사이 값은 앞뒤 장의 뼈를 섞는다', () => {
    const a = humanPose('walk', 2)!.at('hand_r'), b = humanPose('walk', 3)!.at('hand_r'), m = humanPose('walk', 2.5)!.at('hand_r');
    expect(m.distanceTo(a.clone().lerp(b, 0.5))).toBeLessThan(0.05);
  });

  it('영웅 자세 번호 → 동작 묶음', () => {
    expect(heroFrame(0.5, 'walk', 'slashLight', 'idle', ATTACK_POSE, IDLE_POSE)).toMatchObject({ set: 'walk', f: 4 });
    expect(heroFrame(ATTACK_POSE + 2 / 6, 'walk', 'slashLight', 'idle', ATTACK_POSE, IDLE_POSE)).toMatchObject({ set: 'slashLight', f: 2, loop: false });
    expect(heroFrame(-1, 'walk', 'slashLight', 'idle', ATTACK_POSE, IDLE_POSE)).toMatchObject({ set: 'idle', f: 0 });
  });

  it('이온·카론은 새 몸으로 짓고, 자세가 달라도 몸 형상 크기는 같다', () => {
    for (const k of ['ion_hero', 'cha_hero']) {
      const sizes = new Set<number>();
      for (const ph of [-1, 0, 0.5, ATTACK_POSE, IDLE_POSE + 0.5]) {
        const g = COMMANDER_MODELS[k](ph);
        let v = 0; g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry.index && m.geometry.attributes.position.count > 2000) v = m.geometry.attributes.position.count; });
        sizes.add(v);
        const box = new THREE.Box3().setFromObject(g);
        expect(box.min.y).toBeGreaterThan(-0.01);
        expect(box.max.y).toBeGreaterThan(k === 'cha_hero' ? 2.6 : 1.8);
      }
      expect(sizes.size).toBe(1); expect([...sizes][0]).toBeGreaterThan(2000);
    }
  });
  it('자르칸은 근육질 새 몸으로 짓고 키가 약 2.3 (전보다 15% 크게)', () => {
    for (const ph of [-1, 0, 0.5, ATTACK_POSE, ATTACK_POSE + 2 / 6, IDLE_POSE + 0.5]) {
      const g = ZRK.zrk_hero(ph);
      const box = new THREE.Box3().setFromObject(g);
      expect(box.min.y).toBeGreaterThan(-0.02);
      expect(box.max.y).toBeGreaterThan(2.0); expect(box.max.y).toBeLessThan(3.0);
    }
  });
});
