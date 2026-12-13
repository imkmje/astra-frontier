/* 4.68: 조사 붙이기 · 자동 업그레이드 · 설명문 존댓말 */
import { describe, expect, it } from 'vitest';
import { josa } from '../src/engine/josa';
import { createBattle } from '../src/engine/simulation';
import { autoUpgrade, UPGRADE_ALLOY_RESERVE } from '../src/engine/autoplay';
import { availableUpgrades } from '../src/engine/objectives';
import { battleUpgrades, commanders, deputyOptions, missions } from '../src/data/registry';
import { ORIGINS } from '../src/data/origins';

describe('조사 (4.68)', () => {
  it('받침에 맞춰 고른다', () => {
    expect(josa('레녹스', '이/가')).toBe('레녹스가');
    expect(josa('이온', '이/가')).toBe('이온이');
    expect(josa('카론', '은/는')).toBe('카론은');
    expect(josa('벨로', '을/를')).toBe('벨로를');
    expect(josa('카론', '으로/로')).toBe('카론으로');
    expect(josa('벨로', '으로/로')).toBe('벨로로');
    expect(josa('거신 마을', '으로/로')).toBe('거신 마을로'); // ㄹ 받침은 '로'
    expect(josa('성채 주포', '을/를')).toBe('성채 주포를');
  });
});

describe('자동 업그레이드 (4.68)', () => {
  const battle = () => createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'valkyrie07', deputyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10,
  });
  it('연구가 비어 있고 자원이 넉넉하면 하나 사고, 자재 여유는 남긴다', () => {
    const { state: s } = battle();
    expect(availableUpgrades(s).length).toBeGreaterThan(0);
    s.resources.alloy = 5000; s.resources.ether = 5000;
    expect(autoUpgrade(s)).toBe(true);
    expect(s.upgradeResearch).toBeTruthy();
    // 연구 중이면 예약하지 않는다
    expect(autoUpgrade(s)).toBe(false);
    expect(s.upgradeQueue.length).toBe(0);
    // 자원이 모자라면 사지 않는다
    s.upgradeResearch = null;
    s.resources.alloy = UPGRADE_ALLOY_RESERVE;
    expect(autoUpgrade(s)).toBe(false);
  });
});

/** '…한다.' 처럼 반말로 끝나는 문장 ('…니다.' 는 괜찮다) */
const PLAIN = /(?<!니)다(\s*\([^)]*\))?[.:](\s|$)|(?<!니)다(\s*\([^)]*\))?$/;
describe('설명문 존댓말 (4.68)', () => {
  it('사령관·부관·업그레이드·세력 설명이 모두 존댓말이다', () => {
    const texts: Array<[string, string]> = [];
    const add = (where: string, t: string | undefined) => { if (t) texts.push([where, t.replace(/“[^”]*”/g, '').trim()]); }; // 따옴표 안 인물 대사는 말투 그대로
    for (const c of commanders) {
      add(`${c.id}`, c.description);
      add(`${c.id} passive`, c.passive.description);
      add(`${c.id} mech`, c.mechanic?.description);
      add(`${c.id} ult`, c.ultimate?.description);
      for (const k of c.skills) add(`${c.id} ${k.id}`, k.description);
      for (const u of c.units) add(`${c.id} ${u.id}`, u.description);
      for (const d of c.doctrines ?? []) add(`${c.id} ${d.id}`, d.description);
    }
    for (const d of deputyOptions) { add(`dep ${d.id}`, d.skill.description); add(`dep ${d.id} p`, d.passive.description); }
    for (const u of battleUpgrades) add(`upg ${u.id}`, u.description);
    for (const o of Object.values(ORIGINS)) { add(`origin ${o!.id}`, o!.blurb); add(`origin ${o!.id} t`, o!.trait.description); }
    const bad = texts.filter(([, t]) => PLAIN.test(t));
    expect(bad.map(([w, t]) => `${w}: ${t.slice(0, 60)}`)).toEqual([]);
  });
});
