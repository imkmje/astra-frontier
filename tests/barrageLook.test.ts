import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { colorOf } from '../src/render3d/skillVfx';
import { SkillScars } from '../src/render3d/skillScars';
import type { Stamp } from '../src/render3d/scars';
import type { ActiveEffectState, BattleState } from '../src/engine/types';
import { skillById } from '../src/data/registry';

const shell = (drawId?: string, over: Partial<ActiveEffectState> = {}): ActiveEffectState => ({
  id: 1, effect: { kind: 'damageArea', radius: 60, damage: 1, delay: 0.6 }, side: 'player', pos: { x: 100, y: 100 },
  dir: 0, elapsed: 0.7, ticks: 0, hp: 0, scale: 1, done: false, drawId, ...over,
});
describe('5.97 포격 낱발의 색과 자국', () => {
  it('산성비·우박은 그 스킬의 색으로 떨어진다', () => {
    for (const id of ['arc_acidRain', 'bor_hail']) expect(colorOf(shell(id)).getHex()).toBe(new THREE.Color(skillById.get(id)!.fx!.color!).getHex());
  });
  it('쇠 포탄과 어디서 왔는지 모르는 포탄은 달아오른 주황, 적의 것은 붉은색', () => {
    expect(colorOf(shell('lgn_ironBarrage')).getHex()).toBe(0xffc070);
    expect(colorOf(shell()).getHex()).toBe(0xffc070);
    expect(colorOf(shell(undefined, { side: 'enemy' })).getHex()).toBe(0xff6a4a);
  });
  it('우박 자리에는 그을음이 아니라 서리가 남는다', () => {
    const out: Stamp[] = [], v = new SkillScars(0.1, (s) => out.push(s));
    v.update({ effects: [shell('bor_hail')] } as unknown as BattleState);
    expect(out.length).toBeGreaterThan(0); expect(out.every((s) => s.frost > 0 && s.soot === 0)).toBe(true);
  });
});
