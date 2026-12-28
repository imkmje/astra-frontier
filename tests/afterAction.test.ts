import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { battleNotes, MAX_NOTES } from '../src/engine/afterAction';
import { createBattle } from '../src/engine/simulation';

/** 5.125 전투 되짚기 */
const mission = missions.find((m) => m.id === 'cradleWake')!;
const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
const lost = () => {
  const b = createBattle({ mission, loadout: { mainCommanderId: 'volkova', deputyId: 'dp_hana' } as never, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, difficulty: 'normal', seed: 1 } as never);
  const s = b.state;
  s.time = 300; s.resources.alloy = 0; s.skillUses = 40; s.points[base.id].hp = 0; s.outcome = 'defeat';
  for (const p of mission.map.points) if (p.kind === 'alloyNode') s.points[p.id].owner = 'player';
  s.units = s.units.filter((u) => u.side === 'player');
  for (const u of s.units) u.pos = { ...base.pos };
  s.battleUpgrades = { bu_any: 1 }; // 업그레이드는 따로 본다
  return b;
};
const ids = (b: ReturnType<typeof lost>) => battleNotes(b.state, b.ctx).map((n) => n.id);

describe('전투 되짚기', () => {
  it('이긴 전투와 짚을 것이 없는 전투에는 아무 말도 하지 않는다', () => {
    const b = lost();
    expect(ids(b)).toEqual([]);
    b.state.resources.alloy = 5000; b.state.outcome = 'victory';
    expect(ids(b)).toEqual([]);
  });
  it('남긴 자재·쓰지 않은 스킬·비운 기지를 짚는다', () => {
    const b = lost();
    b.state.resources.alloy = 1240;
    expect(ids(b)).toEqual(['alloy']);
    expect(battleNotes(b.state, b.ctx)[0].fact).toBe('자재 1,240을 쓰지 않고 남겼습니다.');
    b.state.skillUses = 0;
    expect(ids(b)).toEqual(['alloy', 'skills']);
    for (const u of b.state.units) u.pos = { x: base.pos.x + 1500, y: base.pos.y };
    expect(ids(b)[0]).toBe('away');
  });
  it('자동을 이미 켜 두었으면 켜라고 하지 않는다', () => {
    const b = lost();
    b.state.resources.alloy = 1240; b.state.skillUses = 0;
    const tips = () => battleNotes(b.state, b.ctx).map((n) => n.tip).join(' ');
    expect(tips()).toContain('[자동]을 켜 두면'); expect(tips()).toContain('자동 단추를 켜면');
    b.state.auto.produceSet = [...b.state.buildable]; b.state.auto.skillSet = b.state.skills.map((k) => k.skillId);
    expect(tips()).not.toMatch(/켜 두면|켜면/);
  });
  it('5.181 업그레이드를 한 번도 하지 않고 자재를 남겼으면 그것부터 짚는다', () => {
    const b = lost();
    b.state.resources.alloy = 1240; b.state.time = 300; b.state.battleUpgrades = {};
    expect(ids(b)).toContain('upgrade'); expect(ids(b)).not.toContain('alloy');
    b.state.auto.upgrade = true;
    expect(ids(b)).not.toContain('upgrade');
  });
  it('많아도 셋까지만 말한다', () => {
    const b = lost();
    b.state.resources.alloy = 5000; b.state.skillUses = 0;
    for (const u of b.state.units) u.pos = { x: base.pos.x + 1500, y: base.pos.y };
    b.state.ult = { player: { commanderId: 'volkova', charge: 1, uses: 0 } };
    expect(ids(b)).toHaveLength(MAX_NOTES);
  });
});

/** 메뉴·전투 화면의 안내문은 존댓말로 쓴다. 결말(EndingScreen)만 이야기 글이라 예외 */
describe('화면 안내문의 말투', () => {
  const dir = new URL('../src/ui/', import.meta.url);
  const plain = /[가-힣]*(?:[한된는른린난온인준간친긴진]|았|었|였|했|겼|졌|있|없|같)다(?=[.<'"`)])/g;
  for (const f of readdirSync(dir).filter((x) => /\.tsx?$/.test(x) && x !== 'EndingScreen.tsx')) it(f, () => {
    const text = readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
    expect(text.match(plain) ?? []).toEqual([]);
  });
});
