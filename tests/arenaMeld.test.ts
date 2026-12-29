import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Actor } from '../src/arena/hero/actor';
import { DESIGNS, tailor } from '../src/arena/hero/index';
import { regroup, slotted } from '../src/arena/hero/meld';
import { readRig } from '../src/arena/hero/rig';

const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
const corner = (g: THREE.BufferGeometry, i: number) => g.index!.getX(i);

describe('아레나: 영웅의 몸을 적은 횟수로 그린다', () => {
  it('모든 영웅의 그리기 횟수가 크게 줄고, 세모와 재질은 하나도 빠지지 않는다', () => {
    let was = 0, now = 0;
    for (const id of Object.keys(DESIGNS)) {
      const s = tailor(R, id, 0.3), a = new Actor(R, s, DESIGNS[id].moves), g = a.doll.mesh.geometry, list = a.doll.mesh.material as THREE.MeshStandardMaterial[], n = s.geo.groups.length;
      was += n; now += g.groups.length; expect(g.groups.length, id).toBe(list.length); expect(g.index!.count, id).toBe(s.geo.index!.count);
      // 세모마다 제 재질의 색이 표에 적혀 있다
      if (g === s.geo) { a.dispose(); continue; }
      const count = new Map<string, number>(), hue = (k: string, d: number) => count.set(k, (count.get(k) ?? 0) + d), looks = s.looks!;
      for (const r of s.geo.groups) hue(String(r.materialIndex), r.count); let sum = 0;
      for (const r of g.groups) { const m = list[r.materialIndex!]; sum += r.count; if (!m.userData.slots) continue;
        // 부품이 셰이더에 덧붙인 이름과 표를 읽는 이름이 겹치면 그 영웅이 안 보인다
        const q = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; (m.userData.lead as { m: THREE.Material }).m.onBeforeCompile(q as never, null as never); expect(q.vertexShader + q.fragmentShader, id).not.toMatch(/\b(gSlot|uSlots|vSlot|aSlot)\b/);
        for (let i = r.start; i < r.start + r.count; i += 97) expect(g.attributes.aSlot.getX(corner(g, i)), id).toBeLessThan(m.userData.slots as number); }
      expect(sum).toBe([...count.values()].reduce((x, y) => x + y, 0)); expect(list.reduce((x, m) => x + ((m.userData.slots as number) ?? 1), 0)).toBe(looks.length); a.dispose();
    }
    expect(now).toBeLessThan(was * 0.4);
  }, 120000);
  it('싸움 중에 바뀐 재질의 빛을 그리기 직전에 고쳐 적는다', () => {
    const a = new Actor(R, tailor(R, 'grd_hero', 0.3), DESIGNS.grd_hero.moves), m = (a.doll.mesh.material as THREE.MeshStandardMaterial[]).find((q) => q.userData.slots)!, src = (m.userData.lead as { m: THREE.MeshStandardMaterial }).m, s = { uniforms: {} as Record<string, { value: THREE.DataTexture }>, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
    m.onBeforeCompile(s as never, null as never); const tab = s.uniforms.uSlots.value, v = tab.version; const draw = (frame: number) => (a.doll.mesh.onBeforeRender as unknown as (r: unknown) => void)({ info: { render: { frame } } }); draw(1); expect(tab.version).toBe(v); src.color.set(0x123456); draw(1); expect(tab.version).toBe(v); draw(2); expect(tab.version).toBe(v + 1); expect((tab.image.data as Float32Array)[0]).toBeCloseTo(src.color.r, 5);
    expect(s.fragmentShader).not.toMatch(/uLit|uniform vec3 diffuse;|uniform float roughness;/); expect(s.vertexShader).toContain('vSlot=int(aSlot');
  });
  it('무늬 숫자를 표의 제 칸에서 읽는다', () => {
    const t = slotted('void main() {}', 'uniform float uLit[6];\nuniform vec3 diffuse;\nvoid main() { float a=uLit[0]+uLit[5]; }', 6); expect(t.frag).toContain('gSlot[0][0]+gSlot[1][1]'); expect(t.frag).toContain('gSlot[1]=texelFetch(uSlots,ivec2(3,vSlot),0)');
  });
  it('판마다 모형을 치우고 다시 세워도 지난 판의 그물을 붙들지 않는다', () => {
    const g = tailor(R, 'grd_hero', 0.3).geo, n = g.groups.length, sets = [Array.from({ length: n }, (_, i) => i)];
    const flat = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); flat.setIndex([0, 1, 2, 3, 4, 5]); flat.addGroup(0, 3, 0); flat.addGroup(3, 3, 1);
    const held = (q: THREE.BufferGeometry) => ((q as unknown as { _listeners?: { dispose?: unknown[] } })._listeners?.dispose ?? []).length;
    for (const [q, by] of [[flat, [[0, 1]]], [g, sets]] as const) { const was = held(q); let last: THREE.BufferGeometry | null = null; for (let k = 0; k < 5; k++) { const cut = regroup(q, by as number[][]); if (q === flat) expect(cut).not.toBeNull(); if (cut) expect(cut).not.toBe(last); last = cut; q.dispose(); } expect(held(q)).toBeLessThanOrEqual(was); }
  });
});
