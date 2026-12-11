import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { liftMaterial } from '../src/render3d/unitLift';
import { BIOMES } from '../src/render3d/biomes';

describe('어두운 지도 유닛 밝히기 (4.37)', () => {
  it('보통 재질에는 빛을 더하고, 기존 셰이더 고침(테두리 빛)과 함께 쓴다', () => {
    const m = new THREE.MeshStandardMaterial();
    m.customProgramCacheKey = () => 'rim';
    liftMaterial(m);
    expect(m.customProgramCacheKey()).toBe('rim|lift');
    liftMaterial(m); // 두 번 해도 한 번만
    expect(m.customProgramCacheKey()).toBe('rim|lift');
  });
  it('이미 빛나는 부품은 건드리지 않는다', () => {
    const g = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 3 });
    liftMaterial(g);
    expect(g.customProgramCacheKey()).not.toContain('lift');
  });
  it('어두운 지도일수록 더 밝힌다', () => {
    expect(BIOMES.volcano.unitLift!).toBeGreaterThan(0.3);
    expect(BIOMES.dust.unitLift ?? 0.06).toBeLessThan(0.1);
  });
});
