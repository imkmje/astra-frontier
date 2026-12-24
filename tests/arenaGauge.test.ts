/** 아레나가 적어 둔 원작 모형 치수(src/arena/hero/gauge.ts)가 실제로 지은 모형과 같은가 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { describe, expect, it, vi } from 'vitest';
import { GAUGES } from '../src/arena/hero/gauge';
import { BEAST_LOOKS } from '../src/arena/hero/beasts';
import { SOLDIERS } from '../src/arena/hero/soldiers';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import '../src/arena/sim';
import { commanders, unitById } from '../src/data/registry';
import type { UnitDef } from '../src/engine/types';
import { bodyMotion, type MotionSet } from '../src/render3d/bodyMotion';
import { registerHumans } from '../src/render3d/humanKit';
import { registerMech } from '../src/render3d/mechKit';
import { UnitLayer, unitLook } from '../src/render3d/units3d';

const OWNED = [...HERO_KEYS.map((k) => HEROES[k].unitId), ...Object.keys(SOLDIERS), ...Object.keys(BEAST_LOOKS), 'sel_brood', 'arh_brood', 'arh_matron', 'ech_ghost', 'grt_titan', 'odr_worm'];
/** 0.002 보다 작은 차이는 같은 값으로 본다 (적을 때 반올림했다) */
const near = (a: number[] | undefined, b: readonly number[] | undefined, id: string) => { expect(a?.length, id).toBe(b?.length); a?.forEach((v, i) => expect(Math.abs(v - b![i]), `${id}: 잰 값 ${a.join(', ')}`).toBeLessThan(0.002)); };
/** 무늬를 그리는 캔버스 흉내. 모양과 치수에는 쓰이지 않는다 */
const dots = new Uint8ClampedArray(512 * 512 * 4), pen: unknown = new Proxy(() => pen, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? dots : pen), set: () => true, apply: () => pen });
const paper = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen, toDataURL: () => '' }) };
describe('원작 모형 치수표', () => {
  it('새 모형이 대신 서는 병종이 모두 적혀 있다', () => { expect(OWNED.filter((id) => !GAUGES[id])).toEqual([]); });
  it('적어 둔 값이 지어서 잰 값과 같다', async () => {
    const b = readFileSync('public/assets3d/mechs/george.glb');
    registerMech('george', await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, ''));
    const h = readFileSync('public/assets3d/humans/ual.bin'); registerHumans(h.buffer.slice(h.byteOffset, h.byteOffset + h.byteLength) as ArrayBuffer);
    const own = new Map(commanders.flatMap((c) => c.units.map((u) => [u.id, c.id] as const))), pre = new Map([...own].map(([u, c]) => [u.split('_')[0], c]));
    const was = bodyMotion.set, look = unitLook.frontier; unitLook.frontier = true; vi.stubGlobal('document', paper); bodyMotion.set = { owns: () => true } as unknown as MotionSet;
    try {
      const L = new UnitLayer(new THREE.Scene(), (id) => own.get(id) ?? pre.get(id.split('_')[0])) as unknown as { kindOf(d: UnitDef): { kind: string; variant: string; livery: unknown; sig: string }; tplOf(k: string, v: string, l: unknown, f: number, s: string): { base: number; model: { footprint: number; height: number; muzzle?: THREE.Vector3; turret?: { pivot: THREE.Vector3 } } } };
      for (const id of new Set(OWNED)) {
        const k = L.kindOf(unitById.get(id)!), t = L.tplOf(k.kind, k.variant, k.livery, -1, k.sig), m = t.model, g = GAUGES[id];
        near([t.base, m.footprint, m.height], [0, g.wide, g.tall], id); near(m.turret?.pivot.toArray(), g.pivot, id); near(m.muzzle?.toArray(), g.muzzle, id);
      }
    } finally { bodyMotion.set = was; unitLook.frontier = look; vi.unstubAllGlobals(); }
  }, 30000);
});
