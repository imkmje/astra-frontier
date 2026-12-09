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
    expect(loop.camera.zoom).toBeLessThanOrEqual(1.5); // 3.1.0: 시작 직후 바꾸면 첫 화면을 다시 맞춘다
    loop.setCamera({ ...loop.camera, zoom: 9 });
    expect(loop.camera.zoom).toBe(1.5);
  });
});

describe('2.16.1: 아군 지상 기체 몸집 간격', () => {
  it('큰 아군 기체는 넓게, 적은 예전 간격으로 밀어낸다', async () => {
    const { step, bodyRadius } = await import('../src/engine/simulation');
    const { spawnUnit } = await import('../src/engine/spawn');
    const mission = missions[0];
    const { state, ctx } = createBattle({
      mission, loadout: { mainCommanderId: commanders[0].id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' },
      commanderLevel: 1, allyLevel: 1, difficulty: 'normal',
    });
    state.units.length = 0;
    const c = { x: 600, y: 600 };
    const a = spawnUnit(state, 'icl_railTank', 'player', 'player', c)!;
    const b = spawnUnit(state, 'icl_railTank', 'player', 'player', { x: c.x + 2, y: c.y })!;
    const e1 = spawnUnit(state, 'en_carapace', 'enemy', 'enemyAI', { x: c.x, y: c.y + 400 })!;
    const e2 = spawnUnit(state, 'en_carapace', 'enemy', 'enemyAI', { x: c.x + 2, y: c.y + 400 })!;
    for (const u of [a, b, e1, e2]) u.stats.moveSpeed = 0; // 제자리에서 밀어내기만 본다
    for (let i = 0; i < 120; i++) step(state, ctx);
    const d = (p: typeof a, q: typeof a) => Math.hypot(p.pos.x - q.pos.x, p.pos.y - q.pos.y);
    expect(bodyRadius(21)).toBeCloseTo(21 * 1.7);
    expect(bodyRadius(9)).toBe(9);
    expect(d(a, b)).toBeGreaterThan(21 * 2 * 0.85 * 1.5);       // 판정 원(0.85×2r)보다 훨씬 멀리
    expect(d(e1, e2)).toBeLessThan(20 * 2 * 0.85 * 1.4);        // 적은 예전 간격(적 AI 이동으로 조금 벌어질 수 있다)
    expect(d(a, b)).toBeGreaterThan(d(e1, e2) * 1.2);
  });
});

describe('2.17.0: 화면 정보 창 겹침', () => {
  it('이름표 상자가 창과 겹치면 참, 떨어져 있으면 거짓', async () => {
    const { underHud } = await import('../src/engine/types');
    const hud = [{ x0: 0, y0: 90, x1: 320, y1: 300 }];
    expect(underHud(hud, 200, 280, 280, 296)).toBe(true);   // 목표 창 밑
    expect(underHud(hud, 330, 280, 400, 296)).toBe(false);  // 창 오른쪽
    expect(underHud(undefined, 0, 0, 10, 10)).toBe(false);
  });
});

describe('3.0.2: 장갑 관통', () => {
  it('관통만큼 장갑을 덜 쳐주고, 장갑보다 크면 장갑 0 으로 본다', async () => {
    const { damageUnit } = await import('../src/engine/combat');
    const { spawnUnit } = await import('../src/engine/spawn');
    const { state, ctx } = createBattle({
      mission: missions[0], loadout: { mainCommanderId: commanders[0].id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' },
      commanderLevel: 1, allyLevel: 1, difficulty: 'normal',
    });
    const u = spawnUnit(state, 'en_carapace', 'enemy', 'enemyAI', { x: 500, y: 500 })!;
    u.shield = 0; const armor = u.stats.armor; const hp0 = u.hp;
    damageUnit(state, ctx, u, 20, null, 0);
    expect(hp0 - u.hp).toBeCloseTo(Math.max(20 - armor, 4));
    const hp1 = u.hp;
    damageUnit(state, ctx, u, 20, null, 4);
    expect(hp1 - u.hp).toBeCloseTo(Math.max(20 - Math.max(0, armor - 4), 4));
    const hp2 = u.hp;
    damageUnit(state, ctx, u, 20, null, 99);
    expect(hp2 - u.hp).toBeCloseTo(20);
  });
});

describe('3.1.0: 변이 변태', () => {
  it('고치 속에서는 움직이지도 쏘지도 않고, 다 깨어나면 커진 몸으로 명령을 잇는다', async () => {
    const { startBot } = await import('./bot');
    const { useMechanicAt } = await import('../src/engine/mechanics');
    const { commandMove, step } = await import('../src/engine/simulation');
    const { morphOf, MORPH_TIME } = await import('../src/engine/types');
    const { morphPose, MUTANT_SCALE } = await import('../src/engine/morph');
    const { s, ctx } = startBot({ missionId: missions[0].id, main: 'selin', deputy: commanders.find((c) => c.id !== 'selin')!.id });
    const bio = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
    const c = { x: bio.reduce((a, u) => a + u.pos.x, 0) / bio.length, y: bio.reduce((a, u) => a + u.pos.y, 0) / bio.length };
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, c).ok).toBe(true);
    const m = s.units.filter((u) => morphOf(u, s.time) >= 0);
    expect(m.length).toBeGreaterThan(0);
    const u = m[0], p0 = { ...u.pos };
    commandMove(s, [u.uid], { x: p0.x + 300, y: p0.y }, false);
    for (let i = 0; i < Math.floor(MORPH_TIME * 30) - 2; i++) step(s, ctx);
    expect(Math.hypot(u.pos.x - p0.x, u.pos.y - p0.y)).toBeLessThan(12); // 밀려나는 정도만
    for (let i = 0; i < 60; i++) step(s, ctx);
    expect(morphOf(u, s.time)).toBe(1);
    expect(u.pos.x - p0.x).toBeGreaterThan(20);
    // 예전 저장(since 없음)은 끝난 변이로 본다
    expect(morphOf({ buffs: [{ key: 'mutation' }] }, 0)).toBe(1);
    // 모양은 단계 사이에서 튀지 않고, 끝나면 변이체 크기
    for (const p of [0.28, 0.72]) expect(Math.abs(morphPose(p - 1e-4).bodyY - morphPose(p + 1e-4).bodyY)).toBeLessThan(0.05);
    expect(morphPose(1).body).toBe(MUTANT_SCALE);
    expect(morphPose(0.999).cocoon!.grow).toBeLessThan(0.5);
  });
});

describe('3.1.1: 지점 상태 문구', () => {
  it('소유·진행에 따라 확보/적 점령/점령 중/미확보를 알려 준다', async () => {
    const { pointStatus } = await import('../src/engine/renderer');
    const st = (owner: 'player' | 'enemy' | null, captureProgress: number) => ({ id: 'x', owner, captureProgress, hp: null, hitFlash: 0, cooldown: 0 });
    expect(pointStatus('etherNode', st('player', 1))?.text).toBe('확보');
    expect(pointStatus('alloyNode', st('enemy', -1))?.text).toBe('적 점령');
    expect(pointStatus('alloyNode', st(null, 0))?.text).toBe('미확보');
    expect(pointStatus('etherNode', st(null, 0.4))?.text).toBe('점령 중 40%');
    expect(pointStatus('etherNode', st('player', 0.5))?.tone).toBe('enemy');
    expect(pointStatus('core', st(null, 0))).toBeNull();
  });
});
