/**
 * 자동 점검: `npm test`
 * 버전을 올릴 때마다 돌려서, 새로 고친 것이 예전 기능을 망가뜨리지 않았는지 확인한다.
 */
import { describe, expect, it } from 'vitest';
import { commanders, missions, researchNodes, progression, validateRegistry } from '../src/data/registry';
import { createDefaultSave, purchaseResearch, sanitizeSave } from '../src/store/saveManager';
import { step } from '../src/engine/simulation';
import { digest, findBroken, runBot, startBot } from './bot';

const deputyFor = (id: string) => commanders.find((c) => c.id !== id)!.id;

describe('데이터', () => {
  it('레지스트리 검증 오류 없음', () => {
    const errors = validateRegistry().filter((i) => i.level === 'error');
    expect(errors).toEqual([]);
  });
});

describe('전투 시뮬레이션 (봇)', () => {
  for (const c of commanders) {
    for (const m of missions) {
      it(`${c.name} × ${m.name}: 4분 동안 오류·NaN 없음`, () => {
        const { s, ctx } = startBot({ missionId: m.id, main: c.id, deputy: deputyFor(c.id), level: 10 });
        runBot(s, ctx, 240);
        expect(findBroken(s)).toBeNull();
        expect(s.time).toBeGreaterThan(10);
      });
    }
  }

  it('같은 조건이면 결과가 똑같다 (결정론)', () => {
    const run = () => { const { s, ctx } = startBot({ missionId: missions[0].id, main: commanders[0].id, deputy: deputyFor(commanders[0].id), seed: 7 }); runBot(s, ctx, 120); return digest(s); };
    expect(run()).toBe(run());
  });

  it('이어 하기: 저장(JSON)했다 되살린 전투가 원래 전투와 똑같이 흘러간다', () => {
    const m = missions.find((x) => x.mode === 'endless') ?? missions[0];
    const c = commanders[1] ?? commanders[0];
    const { s, ctx } = startBot({ missionId: m.id, main: c.id, deputy: deputyFor(c.id), level: 10 });
    runBot(s, ctx, 90);
    const copy = JSON.parse(JSON.stringify(s));
    for (let i = 0; i < 30 * 60; i++) { step(s, ctx); step(copy, ctx); }
    expect(digest(copy)).toBe(digest(s));
  });
});

describe('성장', () => {
  it('레벨 보상 수치가 전투에 들어간다', () => {
    const c = commanders.find((x) => x.levels.some((l) => l.perks.some((p) => p.type === 'modifier' && p.modifier.stat === 'startAlloy')))!;
    const lvl = c.levels.find((l) => l.perks.some((p) => p.type === 'modifier' && p.modifier.stat === 'startAlloy'))!.level;
    const m = missions[0];
    const lo = startBot({ missionId: m.id, main: c.id, deputy: deputyFor(c.id), level: lvl - 1 });
    const hi = startBot({ missionId: m.id, main: c.id, deputy: deputyFor(c.id), level: lvl });
    expect(hi.s.resources.alloy).toBeGreaterThan(lo.s.resources.alloy);
  });

  it('연구가 전투에 들어가고, 구매는 데이터를 차감한다', () => {
    const save = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: commanders[0].id, deputyId: commanders[1].id });
    save.account.frontierData = 1000;
    const node = researchNodes.find((n) => n.id === 'rs_startAlloy')!;
    const r = purchaseResearch(save, node);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.save.account.frontierData).toBe(1000 - node.costPerRank[0]);
    const m = missions[0];
    const a = startBot({ missionId: m.id, main: commanders[0].id, deputy: commanders[1].id });
    const b = startBot({ missionId: m.id, main: commanders[0].id, deputy: commanders[1].id, research: r.save.account.research });
    expect(b.s.resources.alloy - a.s.resources.alloy).toBe(25);
  });

  it('세이브 정리(sanitize)를 거쳐도 내용이 유지된다', () => {
    const save = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: commanders[0].id, deputyId: commanders[1].id });
    save.account.frontierData = 123;
    const back = sanitizeSave(JSON.parse(JSON.stringify(save)), progression.maxCommanderLevel);
    expect(back.account.frontierData).toBe(123);
    expect(back.loadout).toEqual(save.loadout);
  });
});

describe('경제', () => {
  it('끝없는 전선 8분: 기지 보급이 수입의 중심이고, 전투 수입(잔해+격퇴)도 의미 있게 들어온다', () => {
    const m = missions.find((x) => x.mode === 'endless');
    if (!m) return;
    const { s, ctx } = startBot({ missionId: m.id, main: commanders[0].id, deputy: deputyFor(commanders[0].id), level: 5 });
    runBot(s, ctx, 480);
    const e = s.earned;
    const fight = e.salvage + e.waves;
    expect(e.base).toBeGreaterThan(1500);
    expect(fight).toBeGreaterThan(e.base * 0.15);
    expect(fight).toBeLessThan(e.base * 1.2);
  });
});

describe('AI 아군 (0.10)', () => {
  for (const m of missions) {
    it(`${m.name}: 아군이 병력을 뽑아 싸우고 오류가 없다`, () => {
      const [a, b] = commanders;
      const r = startBotWithAlly(m.id, a.id, b.id, commanders[2]?.id ?? b.id);
      runBot(r.s, r.ctx, 240);
      expect(findBroken(r.s)).toBeNull();
      expect(r.s.ally).not.toBeNull();
      expect(r.s.units.some((u) => u.controller === 'allyAI')).toBe(true);
    });
  }
  it('아군은 주력과 같은 사령관이면 생기지 않는다', () => {
    const r = startBotWithAlly(missions[0].id, commanders[0].id, commanders[1].id, commanders[0].id);
    expect(r.s.ally).toBeNull();
  });
});

import { createBattle } from '../src/engine/simulation';
function startBotWithAlly(missionId: string, main: string, deputy: string, ally: string) {
  const mission = missions.find((m) => m.id === missionId)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: main, deputyId: deputy, allyId: ally }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: 5, allyLevel: 5,
  });
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  return { s, ctx };
}
