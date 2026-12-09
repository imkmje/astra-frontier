/** 2.3.0: 화면 ↔ 월드 좌표 변환 (2D·3D 공용 입력이 이걸 쓴다) */
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { GameLoop, type View3D } from '../src/engine/loop';
import { createBattle } from '../src/engine/simulation';

function makeLoop() {
  const mission = missions[0];
  const { state, ctx } = createBattle({
    mission, loadout: { mainCommanderId: commanders[0].id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 1, allyLevel: 1, difficulty: 'normal',
  });
  const loop = new GameLoop(state, ctx);
  loop.resize(1180, 820, 1);
  return loop;
}

describe('2.3: 좌표 변환', () => {
  it('2D: 화면 → 월드 → 화면이 제자리로 돌아온다', () => {
    const loop = makeLoop();
    for (const p of [{ x: 0, y: 0 }, { x: 590, y: 410 }, { x: 1100, y: 700 }]) {
      const w = loop.toWorld(p);
      const s = loop.toScreen(w);
      expect(s.x).toBeCloseTo(p.x, 6);
      expect(s.y).toBeCloseTo(p.y, 6);
    }
  });

  it('2D: 화면 가운데는 카메라 중심', () => {
    const loop = makeLoop();
    const w = loop.toWorld({ x: 590, y: 410 });
    expect(w.x).toBeCloseTo(loop.camera.x, 6);
    expect(w.y).toBeCloseTo(loop.camera.y, 6);
  });

  it('3D 층이 있으면 변환을 그쪽에 맡긴다', () => {
    const loop = makeLoop();
    const fake: View3D = {
      canvas: {} as HTMLCanvasElement,
      render: () => {}, resize: () => {}, dispose: () => {},
      toWorld: (sx, sy) => ({ x: sx * 2, y: sy * 2 }),
      toScreen: (p) => ({ x: p.x / 2, y: p.y / 2 }),
    };
    loop.setView3D(fake);
    expect(loop.toWorld({ x: 10, y: 20 })).toEqual({ x: 20, y: 40 });
    expect(loop.toScreen({ x: 20, y: 40 })).toEqual({ x: 10, y: 20 });
    loop.setView3D(null);
    expect(loop.view3d).toBeNull();
  });
});

describe('2.12.1: 3D 최대 확대 제한', () => {
  it('3D 화면이 maxZoom 을 주면 그 이상 당겨지지 않고, 2D 는 2.5 까지', () => {
    const loop = makeLoop();
    loop.setCamera({ ...loop.camera, zoom: 9 });
    expect(loop.camera.zoom).toBe(2.5);
    const fake = {
      canvas: {} as HTMLCanvasElement, maxZoom: 1.5,
      render() {}, resize() {}, dispose() {},
      toWorld: (x: number, y: number) => ({ x, y }), toScreen: (p: { x: number; y: number }) => p,
    } as unknown as View3D;
    loop.setView3D(fake);
    expect(loop.camera.zoom).toBe(1.5);
    loop.setCamera({ ...loop.camera, zoom: 9 });
    expect(loop.camera.zoom).toBe(1.5);
  });
});
