import { describe, expect, it } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { HINT_AFTER, upgradeReady } from '../src/engine/upgradeHint';
import { missions } from '../src/data/registry';

const make = () => createBattle({ mission: missions[0], loadout: { mainCommanderId: 'borea', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10 });
const run = (b: ReturnType<typeof make>, sec: number) => { for (let i = 0; i < sec * 30; i++) step(b.state, b.ctx); };
const said = (b: ReturnType<typeof make>) => b.state.radio.filter((r) => r.text.includes('[업그레이드]')).length;

describe('5.181 업그레이드 권하기', () => {
  it('자재가 넉넉하고 연구가 비었을 때만 밝힌다', () => {
    const { state: s } = make();
    s.resources.alloy = 200; expect(upgradeReady(s)).toBe(false);
    s.resources.alloy = 2000; s.resources.ether = 200; expect(upgradeReady(s)).toBe(true);
    s.auto.upgrade = true; expect(upgradeReady(s)).toBe(false);
  });
  it('한동안 그대로면 무전으로 한 번만 알린다', () => {
    const b = make();
    b.state.resources.alloy = 5000; b.state.resources.ether = 300;
    run(b, 2); expect(said(b)).toBe(0);
    run(b, HINT_AFTER + 2); expect(said(b)).toBe(1);
    b.state.radio = []; run(b, HINT_AFTER + 5); expect(said(b)).toBe(0);
  });
});
