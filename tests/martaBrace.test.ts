import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { braced, makeMartaUlt } from '../src/render3d/ultfx/martaUlt';
import type { BattleState } from '../src/engine/types';

const unit = (uid: number, defId: string, until?: number) => ({ uid, defId, side: 'player', hp: 100, radius: 12, pos: { x: 100 + uid * 20, y: 100 }, buffs: until === undefined ? [] : [{ key: 'mtaBrace', until, modifiers: [] }] });
const st = (time: number, until?: number) => ({ time, units: [unit(1, 'mta_hero', until), unit(2, 'mta_deckhand', until), unit(3, 'un_rifle')], walls: [], ultRuns: [] }) as unknown as BattleState;
const ctx = { ground: () => 0, camera: new THREE.PerspectiveCamera() } as unknown as Parameters<ReturnType<typeof makeMartaUlt>['update']>[1];

describe('5.98 마르타 「붙어 서!」 연출', () => {
  it('보호막을 얻은 병력만 고르고, 시간이 지나면 빠진다', () => {
    expect(braced(st(1, 7)).map((k) => k.u.uid)).toEqual([1, 2]);
    expect(braced(st(7.1, 7))).toHaveLength(0);
  });
  it('보호막이 있는 동안만 그림이 켜진다', () => {
    const v = makeMartaUlt();
    v.update(st(0.5), ctx); expect(v.group.visible).toBe(false);
    v.update(st(1, 7), ctx); expect(v.group.visible).toBe(true);
    v.update(st(6.9, 7), ctx); expect(v.group.visible).toBe(true);
    v.update(st(7.2, 7), ctx); expect(v.group.visible).toBe(false);
    v.dispose();
  });
});
