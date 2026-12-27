/** 5.151 던지고 뱉는 것은 제 모양으로 날아가고, 맞은 자리도 재질대로 터진다 */
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { unitById } from '../src/data/registry';
import { FLIGHT, burstsSoft, type FlightBody } from '../src/data/flight';
import { shotLook } from '../src/render3d/shotLooks';
import { BODY_GEO, Flights, MAX_BODIES } from '../src/render3d/flights';
import type { FX } from '../src/mockup/fx';

const fx = () => ({ glow: { add: vi.fn() }, smoke: { add: vi.fn() } });
const C = new THREE.Color(1, 0.8, 0.4);

describe('무엇이 날아가나', () => {
  it('적어 둔 병력은 모두 있고, 탄을 쏘는 병력이다', () => {
    for (const id of Object.keys(FLIGHT)) { const u = unitById.get(id); expect(u, id).toBeTruthy(); expect(shotLook(u!), id).toBe('shot'); if (!FLIGHT[id].way) expect(['beam', 'rail'], id).not.toContain(u!.projectile.style); }
  });
  it('불이 붙은 것만 불꽃 폭발이 남고, 총과 대포는 그대로다', () => {
    expect(burstsSoft('sel_spitter')).toBe(true); expect(burstsSoft('ign_tosser')).toBe(false); expect(burstsSoft('icl_siegeWalker')).toBe(false);
  });
  it('화살과 창은 앞(+x)이 뾰족하고, 어떤 모양에도 깨진 점이 없다', () => {
    for (const [b, make] of Object.entries(BODY_GEO)) { const p = make().getAttribute('position'); expect(p.count, b).toBeGreaterThan(8); for (const v of p.array) expect(Number.isFinite(v), b).toBe(true); }
    for (const b of ['arrow', 'spear', 'spike'] as FlightBody[]) { const g = BODY_GEO[b](); g.computeBoundingBox(); const p = g.getAttribute('position'), tip = g.boundingBox!.max.x; for (let i = 0; i < p.count; i++) if (p.getX(i) > tip - 1e-4) expect(Math.hypot(p.getY(i), p.getZ(i)), b).toBeLessThan(0.02); }
  });
});

describe('날아가는 물건', () => {
  it('나아가는 쪽을 겨누고, 정해 둔 수를 넘지 않는다', () => {
    const f = new Flights(fx() as unknown as FX), seg = vi.fn(); f.begin();
    for (let i = 0; i < MAX_BODIES + 9; i++) f.fly(FLIGHT.hlv_javelin, 0, 2, 0, 0, 0, 5, C, 1, i, seg);
    f.end(); expect(f.count('spear')).toBe(MAX_BODIES);
    const m = new THREE.Matrix4(); (f.group.children[0] as THREE.InstancedMesh).getMatrixAt(0, m);
    const v = new THREE.Vector3(1, 0, 0).transformDirection(m); expect(v.z).toBeCloseTo(1);
    f.begin(); f.end(); expect(f.group.children[0].visible).toBe(false);
  });
  it('소리는 물건 없이 물결로 간다', () => {
    const f = new Flights(fx() as unknown as FX), seg = vi.fn(); f.begin(); f.fly(FLIGHT.mu_piper, 0, 2, 0, 1, 0, 0, C, 1, 1, seg); f.end();
    expect(f.group.children.length).toBe(0); expect(seg.mock.calls.length).toBe(18);
  });
  it('터지는 모습마다 무언가 보이고, 한 대상만 맞으면 작게 튄다', () => {
    for (const id of Object.keys(FLIGHT)) { const a = fx(), b = fx(), at = new THREE.Vector3(0, 1, 0), n = (x: typeof a) => x.glow.add.mock.calls.length + x.smoke.add.mock.calls.length;
      new Flights(a as unknown as FX).burst(FLIGHT[id].burst, at, 0, C, 1); new Flights(b as unknown as FX).burst(FLIGHT[id].burst, at, 0, C, 0);
      expect(n(a), id).toBeGreaterThan(0); expect(n(b), id).toBeGreaterThan(0); expect(n(b), id).toBeLessThanOrEqual(n(a)); expect(n(a), id).toBeLessThan(45); }
  });
  it('5.153 뻗은 팔은 적에게 닿았다가 거두어지고, 남지 않는다', () => {
    const f = new Flights(fx() as unknown as FX), seg = vi.fn(), from = { x: 0, y: 3, z: 0 }, arm = () => f.group.children.find((x) => x.name === 'flight:limb') as THREE.Mesh | undefined;
    f.begin(1); f.fly(FLIGHT.en_brood, 12, 1, 5, 12, 0, 5, C, 1, 7, seg, from); f.end();
    expect(arm()!.visible).toBe(true);
    const p = arm()!.geometry.getAttribute('position'), end = p.count - 1;
    expect(Math.hypot(p.getX(0), p.getZ(0))).toBeLessThan(1.5); // 뿌리는 몸에
    expect(Math.hypot(p.getX(end) - 12, p.getY(end) - 1, p.getZ(end) - 5)).toBeLessThan(0.1); // 끝은 적에게
    for (const v of p.array) expect(Number.isFinite(v)).toBe(true);
    f.begin(1.1); f.end(); f.begin(1.3); f.end(); expect(arm()!.visible).toBe(true); expect(p.getX(end)).toBeLessThan(11);
    f.begin(1.6); f.end(); expect(arm()!.visible).toBe(false);
  });
  it('5.153 땅을 치는 공격은 물건 없이 흙만 솟는다', () => {
    const a = fx(), f = new Flights(a as unknown as FX); f.begin(1); f.fly(FLIGHT.en_sunHand, 5, 0, 0, 1, 0, 0, C, 1, 3, vi.fn(), { x: 0, y: 2, z: 0 }); f.end();
    expect(f.group.children.length).toBe(0); expect(a.smoke.add.mock.calls.length).toBeGreaterThan(0);
  });
  it('5.155 채찍과 갈고리는 단숨에 뻗었다가 거두어지고, 물줄기는 방울을 남긴다', () => {
    for (const id of ['cd15_core', 'lc_crane']) {
      const f = new Flights(fx() as unknown as FX), arm = () => f.group.children.find((x) => x.name === 'flight:limb') as THREE.Mesh, end = () => { const p = arm().geometry.getAttribute('position'); return p.getX(p.count - 1); };
      f.begin(1); f.strike(FLIGHT[id], { x: 0, y: 3, z: 0 }, 12, 1, 0, 7, 0, C, 0); f.end(); const first = end();
      f.begin(1.1); f.end(); expect(end(), id).toBeGreaterThan(first); expect(end(), id).toBeGreaterThan(11);
      f.begin(1.35); f.end(); expect(end(), id).toBeLessThan(11);
      f.begin(1.7); f.end(); expect(arm().visible, id).toBe(false);
    }
    const a = fx(), b = fx(), f = new Flights(a as unknown as FX); f.begin(1); f.strike(FLIGHT.mar_serpent, { x: 0, y: 3, z: 0 }, 12, 1, 0, 7, 0, C, 0); f.end();
    new Flights(b as unknown as FX).burst('water', new THREE.Vector3(), 0, C, 0);
    expect(a.smoke.add.mock.calls.length).toBeGreaterThan(b.smoke.add.mock.calls.length + 7); expect(f.group.children.some((x) => x.name === 'flight:limb')).toBe(false);
  });
});
