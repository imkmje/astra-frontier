import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { leanSetup, skipUnlit, upload } from '../src/render3d/lean';

describe('5.85 헛일 덜기', () => {
  it('점 전등 계산만 빛이 닿을 때로 바꾸고, 다른 조명과 펼침 표시는 그대로 둔다', () => {
    const src = THREE.ShaderChunk.lights_fragment_begin.replace('if ( directLight.visible ) RE_Direct', 'RE_Direct');
    const out = skipUnlit(src);
    expect(out).not.toBe(src);
    expect(out.match(/if \( directLight\.visible \) RE_Direct\(/g)).toHaveLength(1);
    expect(out.replace('if ( directLight.visible ) ', '')).toBe(src);
    const at = out.indexOf('if ( directLight.visible )');
    expect(at).toBeGreaterThan(out.indexOf('getPointLightInfo( pointLight'));
    expect(at).toBeLessThan(out.indexOf('NUM_SPOT_LIGHTS > 0 ) && defined'));
    expect(skipUnlit('모르는 셰이더')).toBe('모르는 셰이더');
  });
  it('깊이를 적지 않는 재질은 한 번에 그리고, 깊이를 적는 재질은 예전 그대로다', () => {
    leanSetup();
    expect(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }).forceSinglePass).toBe(true);
    const solid = new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide });
    expect(solid.forceSinglePass).toBe(false);
    solid.forceSinglePass = true; expect(solid.clone().forceSinglePass).toBe(true);
    solid.forceSinglePass = false; expect(solid.forceSinglePass).toBe(false);
  });
  it('쓰는 앞부분만 올리고, 쓰는 것이 없으면 올리지 않는다', () => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(32 * 16), 16), v = a.version;
    upload(a, 0); expect(a.version).toBe(v);
    upload(a, 20); upload(a, 5);
    expect(a.updateRanges).toEqual([{ start: 0, count: 80 }]);
    upload(a, 99); expect(a.updateRanges[0].count).toBe(512);
  });
  it('땅: 읽지 않고 건너뛴 재질은 원래도 섞이는 비율이 0 이다', () => {
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const mix = (sp: number[], h: number[]) => { const sw = sp.map((v, i) => v + h[i] * 0.45), mx = Math.max(...sw) - 0.28; return sw.map((v) => Math.max(0, v - mx)); };
    for (let n = 0; n < 20000; n++) {
      const sp = [r() * 1.2, r() * 1.2, r() * 1.2, r() * 1.6], h = [r(), r(), r(), r()], cut = Math.max(...sp) - 0.73;
      const full = mix(sp, h), lean = mix(sp, h.map((v, i) => (sp[i] > cut ? v : 0)));
      full.forEach((v, i) => expect(lean[i]).toBeCloseTo(v, 9));
    }
  });
});
