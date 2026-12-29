import { easeShade } from '../src/render3d/framePipe';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { crush, crushReset, crushStep } from '../src/arena/brawl';
import { Citadel } from '../src/arena/citadel';
import { smelter } from '../src/arena/hero/igna';
import { sentryTurret } from '../src/arena/hero/morgan';
import { SentryPack } from '../src/arena/sentrypack';
import { STEPS, THRIFT, Thrift, applyThrift } from '../src/arena/thrift';
import { PACE, Pacer } from '../src/render3d/pacer';

const run = (t: Thrift, sec: number, fps: (level: number) => number, stuck = true): number => { let n = 0; for (let i = 0; i < sec * 20; i++) if (t.step(0.05, fps(t.level), stuck)) n++; return n; };
/** 보이는 그물의 세모와 그리는 횟수 */
const drawn = (o: THREE.Object3D): { points: number; calls: number } => { let points = 0, calls = 0; o.traverseVisible((q) => { const m = q as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry, all = g.index?.count ?? g.attributes.position.count; calls++; points += Math.min(all, g.drawRange.count); }); return { points, calls }; };

describe('아레나: 느린 기기의 단계적 절약', () => {
  afterEach(() => { crushReset(); applyThrift(0, null); });
  it('선명도로 더 할 것이 없을 때만 한 단계씩 줄인다', () => {
    const t = new Thrift(); run(t, 60, () => 23, false); expect(t.level).toBe(0); run(t, 3, () => 23); expect(t.level).toBe(0); run(t, 2, () => 23); expect(t.level).toBe(1); run(t, 9, (l) => 23 + l * 3); expect(t.level).toBe(3); expect(t.most).toBe(3);
    run(t, 60, () => 20 + 6); expect(t.level).toBe(3);
  });
  it('여유가 이어지면 되돌리고, 되돌리자마자 다시 느려지면 더 오래 지켜본 뒤에 되돌린다', () => {
    const t = new Thrift(); run(t, 5, () => 30); expect(t.level).toBe(1); expect(run(t, 600, (l) => (l ? 58 : 30))).toBeLessThan(20); const u = new Thrift(); run(u, 5, () => 30); run(u, THRIFT.calm + 1, () => 58); expect(u.level).toBe(0);
    const v = new Thrift(); run(v, 5, () => 30); expect(run(v, 120, () => 46)).toBe(0); // 어중간한 빠르기에서는 그대로 둔다
  });
  it('기기가 초당 장면을 묶어 두어 줄여도 그대로면 모두 되돌리고 쉰다', () => { const t = new Thrift(); run(t, 18, () => 30); expect(t.level).toBe(0); expect(t.most).toBe(3); expect(run(t, THRIFT.rest - 10, () => 30)).toBe(0); });
  it('선명도 조절기는 바닥이거나 쉬는 중일 때만 더 할 것이 없다고 답한다', () => { const p = new Pacer(1); expect(p.stuck).toBe(false); for (let i = 0; i < 400; i++) p.tick(1 / 20 / Math.sqrt(1 / p.scale)); expect(p.stuck).toBe(true); expect(new Pacer(PACE.floor).stuck).toBe(true); });
  it('손잡이는 단계 0 에서 본디 값이고, 연기의 몫은 천천히 따라간다', () => {
    const b = { spare: 9 }; applyThrift(0, b as never); expect((b as { squeeze?: number }).squeeze).toBe(1); expect(b.spare).toBe(0); expect(crush.most).toBe(1); applyThrift(3, b as never); expect(b.spare).toBe(STEPS[3].spare); expect(2 + b.spare).toBeLessThanOrEqual(4); // 그늘 붙들기는 네 장면까지 버틴다 (shade.ts)
    expect(crushStep(100, 0.016)).toBeGreaterThan(0.9); for (let i = 0; i < 100; i++) crushStep(100, 0.05); expect(crush.keep).toBeCloseTo(STEPS[3].puff, 3);
  });
});

describe('아레나: 여러 조각을 한 번에 그린다', () => {
  it('본진과 포탑: 서 있는 조각과 잔해는 재질마다 한 번이고, 무너지는 조각은 따로 그린다', () => {
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(() => new THREE.Texture());
    for (const side of ['player', 'enemy'] as const) for (const kind of ['base', 'tower'] as const) {
      const c = new Citadel(side, kind), whole = drawn(c.root); expect(whole.calls, `${side} ${kind}`).toBeLessThan(18); let last = whole.points;
      for (let s = 1; s <= 4; s++) { c.update(s, 1 / 60, s, null); const now = drawn(c.root); expect(now.points).toBeGreaterThanOrEqual(last * 0.9); expect(now.calls).toBeGreaterThan(5); for (let i = 0; i < 480; i++) c.update(s, 1 / 30, s, null); last = drawn(c.root).points; }
      expect(drawn(c.root).calls, `${side} ${kind} 잔해`).toBeLessThan(14); c.dispose();
    }
  }, 60000);
  it('자동 포탑: 몇이 서도 그리는 횟수가 같고, 조각의 자리는 뼈대를 따른다', () => {
    const home = new THREE.Group(), pack = new SentryPack(home), list = Array.from({ length: 6 }, (_, i) => { const p = pack.take(sentryTurret(0x7ee08a, 7)); p.root.position.x = i * 10; home.add(p.root); return p; }), calls = () => { pack.draw(); let n = 0; home.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };
    for (const p of list) p.update(1, 1, 0.5); expect(calls()).toBe(6); list[0].update(1, 1, 0.5, 0, 0, 1); expect(calls()).toBe(11); // 달아오른 것은 몸의 다섯 모양을 따로
    const m = home.children.find((o) => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count === 5) as THREE.InstancedMesh, x = new THREE.Matrix4(); m.getMatrixAt(0, x); expect(x.elements[12]).toBeCloseTo(10, 0);
    for (const p of list) p.dispose(); expect(calls()).toBe(0); pack.dispose(); expect(home.children.length).toBe(0);
  });
});

describe('아레나: 고철 화로', () => {
  it('리벳까지 합쳐 그리고, 세모는 하나도 빠지지 않는다', () => {
    const a = smelter(0xffa23a, 1), solid = (r: THREE.Object3D) => { let calls = 0, points = 0; r.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || !m.castShadow) return; calls++; points += m.geometry.attributes.position.count; }); return { calls, points }; }, s = solid(a.root);
    expect(s.calls).toBeLessThan(22); expect(s.points).toBe(24240); a.update(1, 0.5, 1, 0); const b = smelter(0xff5a2a, 2); expect(solid(b.root)).toEqual(s); a.dispose(); b.update(1, 1, 1, 0); expect(solid(b.root)).toEqual(s); b.dispose();
  });
  it('그늘은 한순간에 꺼지지 않고 서서히 옅어진다', () => {
    expect(easeShade(-1, true, 0)).toBe(1); expect(easeShade(-1, false, 0)).toBe(0);
    let k = 1, n = 0; while (k > 0 && n < 200) { const q = easeShade(k, false, 1 / 60); expect(k - q).toBeLessThan(0.05); k = q; n++; } expect(k).toBe(0); expect(n).toBeGreaterThan(30); expect(easeShade(0.5, true, 1)).toBe(1);
  });
});
