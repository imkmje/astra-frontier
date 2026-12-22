/** 5.75 고유 장치 입체 연출: 쓰면 켜지고, 끝나면 숨고, 엔진 상태를 바꾸지 않는다 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { commanderById, missions } from '../src/data/registry';
import { DeviceVfx } from '../src/render3d/ultfx/deviceVfx';
import type { VfxCtx } from '../src/render3d/ultfx/types';

type B = ReturnType<typeof createBattle>;
const start = (cmd: string): B => {
  const b = createBattle({ mission: missions[0], loadout: { mainCommanderId: cmd, deputyId: 'dp_hana' } as never, theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 20 });
  step(b.state, b.ctx);
  b.state.units = b.state.units.filter((u) => u.side !== 'enemy');
  return b;
};
const vctx = (): VfxCtx => {
  const camera = new THREE.PerspectiveCamera(30, 1.4, 2, 1600);
  camera.position.set(40, 60, 90); camera.lookAt(40, 0, 50); camera.updateMatrixWorld();
  return { ground: () => 0, camera, realTime: 0, heavy: true, topOf: () => 2 };
};
const kinds = (fx: DeviceVfx) => (fx as unknown as { bursts: Array<{ kind: string }> }).bursts.map((b) => b.kind);
const foe = (b: B, x: number, y: number) => { const e = spawnUnit(b.state, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'hold' } as never)!; e.stats.moveSpeed = 0; e.hp = e.stats.maxHp = 9e5; return e; };
/** 그리기 전후의 엔진 상태가 글자 하나까지 같은지 보며 그린다 */
const draw = (b: B, fx: DeviceVfx, c: VfxCtx) => { const a = JSON.stringify(b.state); fx.update(b.state, c); expect(JSON.stringify(b.state)).toBe(a); };

/** 장치를 쓸 수 있게 판을 차린다. 돌려주는 값은 누를 자리 */
const SETUP: Record<string, (b: B, at: { x: number; y: number }) => void> = {
  magna: (b, at) => { b.state.mechanic.scrap = [{ pos: { x: at.x + 40, y: at.y }, n: 3, at: b.state.time }]; foe(b, at.x + 90, at.y); },
  bran: (b, at) => { b.state.mechanic.scrap = [{ pos: { x: at.x + 60, y: at.y }, n: 3, at: b.state.time }, { pos: { x: at.x - 60, y: at.y }, n: 2, at: b.state.time }]; },
  charon: (b, at) => { for (let i = 0; i < 4; i++) spawnUnit(b.state, 'cha_thrall', 'player', 'player', { x: at.x + 30 + i * 12, y: at.y + 20 }); foe(b, at.x + 120, at.y); },
  halvar: (b, at) => { foe(b, at.x + 120, at.y); }, ion: (b, at) => { foe(b, at.x + 120, at.y); },
  zarkan: (b, at) => { foe(b, at.x + 25, at.y).stats.moveSpeed = 30; }, // 못 움직이는 적은 던질 수 없다
  aurea: (b, at) => { foe(b, at.x + 90, at.y); const s = b.state.mechanic.scales!; s.left = s.right = s.cap; },
};
const WANT: Record<string, string> = { magna: 'magnet', bran: 'grab', charon: 'harvest', halvar: 'dash', ion: 'dash', zarkan: 'land', aurea: 'scales', orr: 'rewind' };

describe('고유 장치 입체 연출 (5.75)', () => {
  for (const [cmd, kind] of Object.entries(WANT)) it(`${commanderById.get(cmd)!.name}: 쓰는 순간 연출이 켜졌다가 사라진다`, () => {
    const b = start(cmd), { state: s, ctx } = b, fx = new DeviceVfx(), c = vctx(), m = mechanicOf(s, 'player')!;
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
    let hero = 'heroId' in m ? s.units.find((u) => u.defId === m.heroId && u.controller === 'player') : undefined;
    if ('heroId' in m && !hero) hero = spawnUnit(s, m.heroId, 'player', 'player', { x: base.x + 200, y: base.y })!;
    const at = hero ? { ...hero.pos } : { x: base.x + 220, y: base.y };
    if (cmd === 'orr') for (let i = 0; i < 180; i++) { for (const u of s.units) if (u.controller === 'player') u.hp = Math.max(1, u.hp - (i > 60 ? 0.5 : 0)); step(s, ctx); }
    SETUP[cmd]?.(b, at);
    s.mechanic.charge = 1;
    draw(b, fx, c); expect(kinds(fx)).toEqual([]);
    const mine = s.units.find((u) => u.controller === 'player' && u.hp > 0)!;
    const pos = cmd === 'halvar' || cmd === 'ion' ? { x: at.x + 130, y: at.y } : cmd === 'charon' ? { x: at.x + 45, y: at.y + 20 } : cmd === 'orr' ? { ...mine.pos } : at;
    expect(useMechanicAt(s, ctx, pos)).toMatchObject({ ok: true });
    let seen = false;
    for (let i = 0; i < 240; i++) { step(s, ctx); if (i % 3 === 0) { draw(b, fx, c); seen ||= kinds(fx).includes(kind); } }
    expect(seen).toBe(true);
    expect(kinds(fx)).toEqual([]);
    fx.dispose();
  }, 20000);

  it('넋·고철은 있는 동안 보이고 없어지면 숨는다', () => {
    for (const [cmd, key] of [['echo', 'remnants'], ['magna', 'scrap']] as const) {
      const b = start(cmd), fx = new DeviceVfx(), c = vctx();
      draw(b, fx, c); expect(fx.group.visible).toBe(false);
      b.state.mechanic[key] = [{ pos: { x: 300, y: 300 }, at: b.state.time - 1, defId: 'en_infantry', n: 2 }] as never;
      draw(b, fx, c); expect(fx.group.visible).toBe(true);
      b.state.mechanic[key] = [];
      draw(b, fx, c); expect(fx.group.visible).toBe(false);
    }
  });

  it('미로: 덫이 적을 삼키면 소용돌이가 인다', () => {
    const b = start('miro'), { state: s, ctx } = b, fx = new DeviceVfx(), c = vctx();
    const mine = s.units.find((u) => u.controller === 'player')!, at = { x: mine.pos.x + 80, y: mine.pos.y };
    for (let i = 0; i < 3; i++) { const e = foe(b, at.x + i * 8, at.y); e.hp = e.stats.maxHp = 100; e.stats.moveSpeed = 20; }
    s.mechanic.charge = 1; draw(b, fx, c);
    expect(useMechanicAt(s, ctx, at)).toMatchObject({ ok: true });
    let seen = false;
    for (let i = 0; i < 300 && !seen; i++) { step(s, ctx); draw(b, fx, c); seen = kinds(fx).includes('rift'); }
    expect(seen).toBe(true);
  }, 20000);

  it('과부하·급유선·번개 그물·매복은 켜진 동안만 보인다', () => {
    const on: Record<string, [(b: B) => void, (b: B) => void]> = {
      lennox: [(b) => { b.state.mechanic.overdrive = { until: b.state.time + 5, heatUntil: b.state.time + 9, beamAt: 1e9 }; }, (b) => { b.state.mechanic.overdrive = undefined; }],
      silla: [(b) => { const u = b.state.units.filter((o) => o.controller === 'player'); b.state.nerve = { player: { edges: [u[0].uid, u[1].uid], netUntil: b.state.time + 5 } } as never; }, (b) => { b.state.nerve = undefined; }],
      seraph: [(b) => { b.state.mechanic.tanker = { uid: b.state.units.find((o) => o.controller === 'player')!.uid, until: b.state.time + 5 } as never; }, (b) => { b.state.mechanic.tanker = undefined; }],
      kshir: [(b) => { const u = b.state.units.find((o) => o.controller === 'player')!; u.burrowed = true; u.ambush = { bonus: 1, stun: 1 }; }, (b) => { for (const u of b.state.units) u.burrowed = false; }],
    };
    for (const [cmd, [set, off]] of Object.entries(on)) {
      const b = start(cmd), fx = new DeviceVfx(), c = vctx(), m = mechanicOf(b.state, 'player')!;
      if ('heroId' in m && !b.state.units.some((u) => u.defId === m.heroId)) spawnUnit(b.state, m.heroId!, 'player', 'player', { x: 400, y: 400 });
      off(b); draw(b, fx, c); expect(fx.group.visible, cmd).toBe(false);
      set(b); draw(b, fx, c); expect(fx.group.visible, cmd).toBe(true);
      off(b); draw(b, fx, c); expect(fx.group.visible, cmd).toBe(false);
    }
  });

  it('장치가 없는 사령관에게는 아무것도 그리지 않는다', () => {
    const b = start('helia'), fx = new DeviceVfx();
    b.state.mechanic.remnants = [{ pos: { x: 300, y: 300 }, at: b.state.time, defId: 'en_infantry' }];
    draw(b, fx, vctx()); expect(fx.group.visible).toBe(false);
  });
});
