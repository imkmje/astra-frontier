/**
 * 4.37 유닛 밝히기: 어두운 지도(화산·잿빛·그늘)에서 금속 기체가 검은 덩어리로 가라앉지 않게
 * 유닛 재질에만 '자기 색만큼의 은은한 빛'을 더한다. 땅·바위는 그대로라 유닛이 도드라진다.
 * 세기는 지도마다 다르고(biomes.unitLift), 전투가 시작될 때 UNIT_LIFT.value 로 정한다.
 */
import * as THREE from 'three';

export const UNIT_LIFT = { value: 0.06 };

const done = new WeakSet<THREE.Material>();
export function liftMaterial(m: THREE.Material): void {
  const s = m as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial || done.has(s)) return;
  if (s.emissive && s.emissiveIntensity > 1 && s.emissive.getHex() !== 0) return; // 이미 빛나는 부품
  done.add(s);
  const prev = s.onBeforeCompile.bind(s);
  const prevKey = s.customProgramCacheKey.bind(s);
  s.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.uniforms.unitLift = UNIT_LIFT;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float unitLift;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * unitLift;');
  };
  s.customProgramCacheKey = () => prevKey() + '|lift';
  s.needsUpdate = true;
}
