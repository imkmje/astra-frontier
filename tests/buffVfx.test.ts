import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buffKind, makeBuffVfx, shownBuff } from '../src/render3d/ultfx/buffVfx';
import { CAST_SHOWN } from '../src/engine/effects';
import type { BattleState } from '../src/engine/types';

const buff = (until: number, from?: string) => ({ modifiers: [], until, ...(from ? { from } : {}) });
const unit = (uid: number, buffs: ReturnType<typeof buff>[], side = 'player') => ({ uid, defId: 'un_rifle', side, hp: 100, radius: 12, pos: { x: uid * 20, y: 100 }, buffs });
const ctx = { ground: () => 0, camera: new THREE.PerspectiveCamera(), topOf: () => 2 } as unknown as Parameters<ReturnType<typeof makeBuffVfx>['update']>[1];
const st = (time: number, units: unknown[]) => ({ time, units }) as unknown as BattleState;

describe('5.99 강화·방해 스킬 표시', () => {
  it('스킬이 건 강화 가운데 나중 것만, 끝나기 전까지만 고른다', () => {
    const u = unit(1, [buff(9, 'sel_frenzy'), buff(5, 'bor_rime'), buff(99)]);
    expect(shownBuff(u, 1)?.from).toBe('bor_rime');
    expect(shownBuff(u, 6)?.from).toBe('sel_frenzy');
    expect(shownBuff(u, 10)).toBeNull();
    expect(shownBuff({ ...u, hp: 0 }, 1)).toBeNull();
  });
  it('걸려 있는 동안만 켜지고, 스킬이 걸지 않은 강화에는 켜지지 않는다', () => {
    const v = makeBuffVfx();
    v.update(st(1, [unit(1, [buff(9)])]), ctx); expect(v.group.visible).toBe(false);
    const us = [unit(1, [buff(9, 'sel_frenzy')]), unit(2, [buff(9, 'vk_analyze')], 'enemy')];
    v.update(st(1.1, us), ctx); expect(v.group.visible).toBe(true);
    v.update(st(9.1, us), ctx); expect(v.group.visible).toBe(false);
    v.dispose();
  });
  it('5.172 제 규칙으로 거는 스킬(실라 신경 자극·고치 감싸기)도 병력에 표시된다', () => {
    const u = (key: string) => ({ ...unit(1, []), buffs: [{ modifiers: [], until: 9, key }] });
    expect(shownBuff(u('slSpur'), 1)?.from).toBe('sl_spur');
    expect(shownBuff(u('slCocoon'), 1)?.from).toBe('sl_cocoonWrap');
    expect(shownBuff(u('other'), 1)).toBeNull();
    expect([buffKind('sl_spur'), buffKind('sl_cocoonWrap')]).toEqual(['fast', 'hard']);
  });
  it('방금 끝난 것을 남겨 두는 목록에 강화·회복·방해가 들어 있다', () => {
    for (const k of ['buff', 'heal', 'freeze', 'mark', 'shove']) expect(CAST_SHOWN.has(k)).toBe(true);
    expect(CAST_SHOWN.has('damageArea')).toBe(false);
  });
});
