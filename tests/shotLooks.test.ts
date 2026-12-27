/** 5.150 때리는 방식대로 보이는 공격 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { unitById } from '../src/data/registry';
import { isClose } from '../src/data/combatSound';
import { MAX_MARKS, ShotMarks, drawsMark, shotLook, type ShotLook } from '../src/render3d/shotLooks';
import type { FX } from '../src/mockup/fx';
import { gunTip } from '../src/render3d/gunTip';

const look = (id: string) => shotLook(unitById.get(id)!);
const cam = new THREE.PerspectiveCamera(40, 1.5, 0.1, 500); cam.position.set(0, 40, 30); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
const O = new THREE.Vector3(0, 2, 0), T = new THREE.Vector3(8, 2, 0), C = new THREE.Color('#ffd08a');
function rig() {
  let puffs = 0, segs = 0; const bad: number[] = [];
  const fx = { soil: new THREE.Color(), glow: { add: () => puffs++ }, smoke: { add: () => puffs++ } } as unknown as FX, m = new ShotMarks(fx, () => 0);
  const seg = (...a: unknown[]) => { segs++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(v); };
  return { m, step: (dt: number) => { segs = 0; m.update(dt, cam, seg as never); return segs; }, get puffs() { return puffs; }, bad };
}

describe('때리는 방식대로 보이는 공격', () => {
  it('물고 베고 찌르고 내리치는 병력은 탄을 그리지 않는다', () => {
    expect(['sel_stalker', 'arc_swarmling', 'ves_larva', 'sl_spinner'].map(look)).toEqual(['claw', 'claw', 'claw', 'claw']);
    expect(look('ech_reaper')).toBe('slash'); expect(look('vel_lancer')).toBe('thrust'); expect(look('lc_stoker')).toBe('smash'); expect(look('urs_tendril')).toBe('whip');
    for (const d of unitById.values()) if (isClose(d)) expect(drawsMark(shotLook(d)), d.id).toBe(true);
  });
  it('총·포·광선을 쏘는 병력은 그대로 탄을 그린다', () => {
    for (const id of ['vk_beam', 'vel_prism', 'hel_corona', 'df_judgmentSpire', 'mag_coil', 'ev_rifle']) expect(look(id), id).toBe('shot');
    expect(look('mrg_flameTank')).toBe('flame'); expect(look('ech_mourner')).toBe('sound'); expect(look('en_siphon')).toBe('drain');
  });
  it('무기가 닿을 때까지 기다렸다가 그리고, 곧 사라진다', () => {
    for (const l of ['claw', 'slash', 'thrust', 'whip', 'sound', 'smash', 'drain'] as ShotLook[]) {
      const r = rig(); r.m.add(l, O, T, C, 1, 0.1);
      expect(r.step(0.05), l).toBe(0); expect(r.puffs, l).toBe(0);
      let drawn = 0; for (let i = 0; i < 6; i++) drawn += r.step(0.03);
      expect(drawn + r.puffs, l).toBeGreaterThan(3); expect(r.bad, l).toEqual([]);
      for (let i = 0; i < 20; i++) r.step(0.05);
      expect(r.m.size, l).toBe(0);
    }
  });
  it('자국이 한없이 쌓이지 않는다', () => { const r = rig(); for (let i = 0; i < 300; i++) r.m.add('claw', O, T, C, 1, 0); expect(r.m.size).toBe(MAX_MARKS); });
});

describe('포구 자리', () => {
  const model = (...boxes: Array<[number, number, number, number, number, number]>) => {
    const at: number[] = [];
    for (const [w, h, d, x, y, z] of boxes) { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).getAttribute('position'); for (let i = 0; i < g.count; i++) at.push(g.getX(i), g.getY(i), g.getZ(i)); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    return { hull: { geo, mats: [], pivot: new THREE.Vector3() }, footprint: 4, height: 3 };
  };
  it('앞으로 뻗은 포신 끝을 찾고, 발밑의 궤도에는 속지 않는다', () => {
    const p = gunTip(model([4, 1, 2, 0, 0.5, 0], [2, 1, 1, 0, 1.8, 0], [3, 0.2, 0.2, 2, 2, 0.3]))!;
    expect(p.x).toBeCloseTo(3.5); expect(p.y).toBeCloseTo(2); expect(p.z).toBeCloseTo(0.3);
    expect(gunTip(model([9, 0.4, 2, 0, 0.2, 0], [1, 2.6, 1, 0, 1.3, 0]))!.x).toBeLessThan(1);
  });
  it('모양이 없으면 없다고 한다', () => { expect(gunTip({ hull: { geo: new THREE.BufferGeometry(), mats: [], pivot: new THREE.Vector3() }, footprint: 1, height: 1 })).toBeNull(); });
});
