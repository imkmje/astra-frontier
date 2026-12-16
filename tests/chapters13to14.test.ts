/* 13~14장 · 땅울림 / 굴의 어미 (페이즈 3 「땅 밑」 앞 두 장) */
import { describe, expect, it } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { tunnelOpen } from '../src/engine/phase3Rules';
import { commanders, missions, unitById, validateRegistry } from '../src/data/registry';
import { CHAPTERS, chapterOf, phaseOf } from '../src/data/chapters';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { UNIT_COLORS } from '../src/data/cosmetics';
import { CODEX } from '../src/data/lore/codex';
import { CHAPTER_END, CHAPTER_START, COMMANDER_LINES, introWithCommander, outroWithCommander } from '../src/data/lore/commanderLines';
import type { BattleState, MissionDef } from '../src/engine/types';
import type { BattleCtx } from '../src/engine/combat';
import { findBroken } from './bot';
import { runDeepBot } from './deepBot';

const CH13 = ['quakeNight', 'firstTunnel', 'swallower'];
const CH14 = ['descent', 'lastBrood', 'blackMother'];
const OURS = [...CH13, ...CH14];
const byId = (id: string) => missions.find((m) => m.id === id)!;

function battle(id: string, cmd = 'ironclad', seed = 1) {
  const mission = byId(id);
  const deputy = commanders.find((c) => c.id !== cmd)!.id;
  return createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: deputy }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: mission.recommendedLevel, difficulty: 'normal', seed,
  });
}
const run = (s: BattleState, ctx: BattleCtx, sec: number) => { for (let i = 0; i < Math.round(sec * 30) && s.outcome === 'running'; i++) step(s, ctx); };
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** 목표를 이룬 것으로 적어 둔다 (다음 목표로 넘어가게) */
function complete(s: BattleState, ctx: BattleCtx, obId: string) {
  const i = ctx.mission.objectives.findIndex((o) => o.id === obId);
  s.objectiveCompletedAt[obId] = s.time;
  s.objectiveIndex = i + 1;
  s.objectiveStartedAt = s.time;
}

describe('13~14장 작전 구성', () => {
  const ch13 = missions.filter((m) => chapterOf(m) === 13).sort((a, b) => a.order - b.order);
  const ch14 = missions.filter((m) => chapterOf(m) === 14).sort((a, b) => a.order - b.order);

  it('장 이름이 있고 페이즈 3 에 속한다', () => {
    expect(CHAPTERS[13].name).toContain('땅울림');
    expect(CHAPTERS[14].name).toContain('굴의 어미');
    expect(phaseOf(13)?.id).toBe(3);
    expect(phaseOf(14)?.id).toBe(3);
  });

  it('작전 셋씩, 정한 순서대로 (12장 다음 42~47)', () => {
    expect(ch13.map((m) => [m.id, m.order])).toEqual([['quakeNight', 42], ['firstTunnel', 43], ['swallower', 44]]);
    expect(ch14.map((m) => [m.id, m.order])).toEqual([['descent', 45], ['lastBrood', 46], ['blackMother', 47]]);
  });

  it('데이터 참조 검사에 걸리는 것이 없다', () => {
    const issues = validateRegistry();
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(issues.filter((i) => OURS.some((id) => i.where.includes(id)))).toEqual([]);
  });

  it('추천 레벨 13장 17~18 · 14장 18~19, 보너스 목표 셋, 보상은 12장보다 많고 점점 늘어난다', () => {
    const ch12 = missions.filter((m) => chapterOf(m) === 12);
    let exp = Math.max(...ch12.map((m) => m.rewards.commanderExp));
    let fd = Math.max(...ch12.map((m) => m.rewards.frontierData));
    for (const m of ch13) {
      expect(m.recommendedLevel, m.id).toBeGreaterThanOrEqual(17);
      expect(m.recommendedLevel, m.id).toBeLessThanOrEqual(18);
    }
    for (const m of ch14) {
      expect(m.recommendedLevel, m.id).toBeGreaterThanOrEqual(18);
      expect(m.recommendedLevel, m.id).toBeLessThanOrEqual(19);
    }
    for (const m of [...ch13, ...ch14]) {
      expect(m.bonusObjectives?.length, m.id).toBe(3);
      expect(m.rewards.commanderExp, m.id).toBeGreaterThan(exp);
      expect(m.rewards.frontierData, m.id).toBeGreaterThan(fd);
      exp = m.rewards.commanderExp;
      fd = m.rewards.frontierData;
    }
  });

  it('처치 보너스는 실제로 나오는 적의 65% 이하', () => {
    for (const m of [...ch13, ...ch14]) {
      const garrison = m.map.points.reduce((a, p) => a + (p.garrison ?? []).reduce((b, g) => b + g.count, 0), 0);
      const waves = m.waves.reduce((a, w) => a + w.groups.reduce((b, g) => b + g.count, 0), 0);
      const k = m.bonusObjectives!.find((b) => b.type === 'kills');
      expect(k && k.type === 'kills' && k.count, m.id).toBeLessThanOrEqual((garrison + waves) * 0.65);
    }
  });

  it('작전마다 정한 목표 형태와 땅 밑 규칙', () => {
    const types = (m: MissionDef) => m.objectives.map((o) => o.type);
    // 흔들리는 밤: 버티기 + 무너지는 굴(처음 등장)에서 솟는 무리
    const q = byId('quakeNight');
    expect(types(q)).toEqual(['holdOut', 'capture', 'holdOut']);
    expect(q.collapses!.some((c) => c.spawnWave && q.waves.some((w) => w.id === c.spawnWave && w.fromCollapse))).toBe(true);
    expect(q.tunnels ?? []).toEqual([]);
    // 첫 굴: 입구 둘을 쥐면 땅속 길이 열리고(처음 등장), 뿌리 마디 셋을 부순다(뿌리 번짐 처음 등장)
    const f = byId('firstTunnel');
    expect(types(f)).toEqual(['capture', 'capture', 'intercept']);
    expect(f.tunnels!.filter((t) => t.openAfter).map((t) => t.openAfter)).toEqual(['capA', 'capB']);
    const roots = f.objectives[2];
    expect(roots.type === 'intercept' && roots.waveIds.length).toBe(3);
    const rootIds = f.waves.filter((w) => roots.type === 'intercept' && roots.waveIds.includes(w.id)).flatMap((w) => w.groups.map((g) => g.unitId));
    for (const id of rootIds) expect(unitById.get(id)?.creep, id).toBeTruthy();
    // 삼킴: 버티기 → 추격 (보스)
    const sw = byId('swallower');
    expect(types(sw)).toEqual(['holdOut', 'chase']);
    const ch = sw.objectives[1];
    expect(ch.type === 'chase' && ch.unitId).toBe('cd_swallower');
    // 내려가는 길: 땅속 길 여러 쌍을 차례로 연다 (점령할 때마다 다음 길)
    const d = byId('descent');
    expect(types(d).every((t) => t === 'capture')).toBe(true);
    const own = d.tunnels!.filter((t) => (t.side ?? 'player') === 'player');
    expect(own.length).toBeGreaterThanOrEqual(3);
    expect(own.map((t) => t.openAfter)).toEqual(d.objectives.slice(0, own.length).map((o) => o.id));
    // 마지막 둥지: 보호 + 버티기, 적 땅속 길과 무너진 구멍으로 몰려온다
    const lb = byId('lastBrood');
    expect(types(lb)).toEqual(['holdOut', 'destroy', 'holdOut']);
    expect(lb.failConditions.some((o) => o.type === 'protect')).toBe(true);
    expect(lb.tunnels!.filter((t) => t.side === 'enemy').length).toBeGreaterThanOrEqual(1);
    expect(lb.waves.some((w) => w.tunnelId)).toBe(true);
    expect(lb.waves.some((w) => w.fromCollapse)).toBe(true);
    // 검은 젖줄: 알집 셋 → 보스
    const bm = byId('blackMother');
    expect(types(bm)).toEqual(['destroy', 'destroy', 'destroy', 'bossRush']);
    const boss = bm.objectives[3];
    expect(boss.type === 'bossRush' && boss.stages.map((x) => x.unitId)).toEqual(['cd_blackMother']);
  });

  it('부르는 병종은 모두 있고, 미친 심층 무리(cd_)만 나온다', () => {
    for (const id of OURS) {
      const m = byId(id);
      const all = [...m.waves.flatMap((w) => w.groups.map((g) => g.unitId)), ...m.map.points.flatMap((p) => (p.garrison ?? []).map((g) => g.unitId))];
      for (const u of all) {
        expect(unitById.has(u), `${id}:${u}`).toBe(true);
        expect(u.startsWith('cd_'), `${id}:${u}`).toBe(true);
      }
    }
  });
});

describe('13~14장 땅 밑 규칙이 작전 안에서 돈다', () => {
  it('흔들리는 밤: 붉은 원이 무너지면 구멍에서 무리가 솟고, 갱도를 쥐면 마을 둘레 붕괴가 멈춘다', () => {
    const { state: s, ctx } = battle('quakeNight');
    const first = ctx.mission.collapses![0];
    run(s, ctx, (first.at ?? 0) + first.warn + 0.5);
    expect(s.p3?.holes.some((h) => h.hit)).toBe(true);
    expect(s.waveStartedAt[first.spawnWave!]).toBeDefined();
    expect(s.units.some((u) => u.waveId === first.spawnWave && u.hp > 0)).toBe(true);
    // 갱도를 쥐면(seal) 마을 둘레 원은 더 뜨지 않는다
    complete(s, ctx, 'hold1');
    complete(s, ctx, 'seal');
    const before = { ...s.p3!.next };
    run(s, ctx, 60);
    for (const c of ctx.mission.collapses!.filter((x) => x.until === 'seal')) expect(s.p3!.next[c.id!], c.id).toBe(before[c.id!]);
    // 그 뒤로는 들판 한가운데가 무너진다
    expect(s.p3!.next.qcLast).toBeGreaterThan(s.objectiveCompletedAt.seal);
  });

  it('첫 굴: 입구를 쥐기 전엔 닫혀 있고, 쥔 뒤엔 병력이 능선 너머로 건너간다. 뿌리 마디 둘레에 번짐이 자란다', () => {
    const { state: s, ctx } = battle('firstTunnel');
    const t = ctx.mission.tunnels!.find((x) => x.id === 'tA')!;
    expect(tunnelOpen(s, t)).toBe(false);
    run(s, ctx, 20);
    expect(s.p3!.creeps.length).toBeGreaterThanOrEqual(3);
    expect(s.p3!.creeps.every((c) => c.r > 0)).toBe(true);
    complete(s, ctx, 'capA');
    expect(tunnelOpen(s, t)).toBe(true);
    const u = spawnUnit(s, 'ug_guard', 'player', 'player', { x: t.a.x - 30, y: t.a.y })!;
    u.order = { type: 'move', pos: { ...t.a } };
    run(s, ctx, (t.travel ?? 3) + 1.5);
    expect(u.hp).toBeGreaterThan(0);
    expect(dist(u.pos, t.b)).toBeLessThan(t.radius + 20);
  });

  it('첫 굴: 마디를 다 부수면 목표를 이루고 번짐이 걷힌다', () => {
    const { state: s, ctx } = battle('firstTunnel');
    run(s, ctx, 5);
    complete(s, ctx, 'capA');
    complete(s, ctx, 'capB');
    for (const u of s.units) if (u.waveId && ['n1', 'n2', 'n3'].includes(u.waveId)) u.hp = 0;
    run(s, ctx, 8);
    expect(s.outcome).toBe('victory');
  });

  it('삼킴: 버티기가 끝나면 「삼킴」이 경로를 따라 달아나며 잠겼다 솟고, 솟는 자리를 무너뜨린다', () => {
    const { state: s, ctx } = battle('swallower');
    run(s, ctx, 2);
    complete(s, ctx, 'guard');
    const ob = ctx.mission.objectives[1];
    run(s, ctx, (ob.type === 'chase' ? ob.delay ?? 0 : 0) + 1);
    const sw = s.units.find((u) => u.defId === 'cd_swallower' && u.hp > 0)!;
    expect(sw).toBeTruthy();
    expect(sw.order.type).toBe('followPath');
    const start = { ...sw.pos };
    let dove = false, followed = false;
    for (let i = 0; i < 40 * 30 && s.outcome === 'running'; i++) {
      step(s, ctx);
      if (sw.burrowed) dove = true;
      if (s.p3?.holes.some((h) => h.follow === sw.uid)) followed = true;
    }
    expect(dove).toBe(true);
    expect(followed).toBe(true);
    expect(dist(sw.pos, start)).toBeGreaterThan(300);
    // 쓰러뜨리면 승리
    sw.hp = 0;
    run(s, ctx, 2);
    expect(s.outcome).toBe('victory');
  });

  it('내려가는 길: 굴 문을 쥘 때마다 다음 땅속 길이 하나씩 열린다', () => {
    const { state: s, ctx } = battle('descent');
    const own = ctx.mission.tunnels!.filter((t) => (t.side ?? 'player') === 'player');
    const opened = () => own.filter((t) => tunnelOpen(s, t)).length;
    expect(opened()).toBe(0);
    for (const [i, id] of ['c1', 'c2', 'c3'].entries()) {
      complete(s, ctx, id);
      expect(opened()).toBe(i + 1);
    }
  });

  it('마지막 둥지: 먹힌 굴로 온 무리는 둥지 가까운 출구에서 솟는다', () => {
    const { state: s, ctx } = battle('lastBrood');
    const w = ctx.mission.waves.find((x) => x.tunnelId === 'teN')!;
    const t = ctx.mission.tunnels!.find((x) => x.id === 'teN')!;
    const at = w.trigger.type === 'time' ? w.trigger.at : 0;
    s.points.playerBase.hp = 1e9; // 봇 없이 돌리므로 둥지가 먼저 무너지지 않게
    run(s, ctx, at + (t.travel ?? 3) + 3);
    const came = s.units.filter((u) => u.waveId === w.id && u.hp > 0 && !u.tunnelTo);
    expect(came.length).toBeGreaterThan(0);
    expect(came.every((u) => dist(u.pos, t.b) < dist(u.pos, t.a))).toBe(true);
  });

  it('검은 젖줄: 알집 셋을 부수면 어미가 굴에서 나오고, 번짐이 체력 구간마다 넓어진다', () => {
    const { state: s, ctx } = battle('blackMother');
    run(s, ctx, 2);
    for (const p of ['sacN', 'sacS', 'sacE']) s.points[p].hp = 0;
    run(s, ctx, 12);
    expect(s.objectiveIndex).toBe(3);
    const boss = s.units.find((u) => u.defId === 'cd_blackMother' && u.hp > 0)!;
    expect(boss).toBeTruthy();
    expect(dist(boss.pos, ctx.pointDefs.get('lair')!.pos)).toBeLessThan(250);
    const creep = () => s.p3?.creeps.find((c) => c.uid === boss.uid)?.r ?? 0;
    run(s, ctx, 3);
    const r0 = creep();
    boss.hp = boss.stats.maxHp * 0.3;
    run(s, ctx, 20);
    expect(creep()).toBeGreaterThan(r0 + 50);
  });

  it('작전마다 300초를 돌려도 상태가 망가지지 않는다', { timeout: 120_000 }, () => {
    for (const id of OURS) {
      const { state: s, ctx } = battle(id);
      s.auto.produceSet = [...s.buildable];
      s.auto.skillSet = s.skills.map((k) => k.skillId);
      runDeepBot(s, ctx, 300);
      expect(findBroken(s), id).toBeNull();
    }
  });
});

describe('기록·대사·업적', () => {
  it('작전마다 기록 보관소 항목이 열리고, 새 항목 id 는 p3a_ 로 시작한다', () => {
    for (const id of OURS) expect(CODEX.some((e) => e.unlock === id), id).toBe(true);
    for (const e of CODEX.filter((x) => OURS.includes(x.unlock))) expect(e.id.startsWith('p3a_'), e.id).toBe(true);
  });

  it('장 처음·끝 대사가 이어진다', () => {
    expect(CHAPTER_START.quakeNight).toBe('ch13_start');
    expect(CHAPTER_START.descent).toBe('ch14_start');
    expect(CHAPTER_END.swallower).toBe('ch13_end');
    expect(CHAPTER_END.blackMother).toBe('ch14_end');
    const cids = new Set(commanders.map((c) => c.id));
    const who = Object.entries(COMMANDER_LINES).filter(([, v]) => v.ch14_end);
    expect(who.length).toBeGreaterThanOrEqual(8);
    for (const [id, v] of who) {
      expect(cids.has(id), id).toBe(true);
      for (const k of ['ch13_start', 'ch13_end', 'ch14_start'] as const) expect(v[k], `${id}.${k}`).toBeTruthy();
      // 앞 장 대사가 지워지지 않는다
      expect(v.ch1_start, id).toBeTruthy();
    }
    for (const id of ['odra', 'kshir', 'ursha']) expect(COMMANDER_LINES[id].ch13_start, id).toBeTruthy();
    const odra = { id: 'odra', name: '오드라' };
    expect(introWithCommander(byId('quakeNight'), odra).at(-1)).toEqual({ who: '오드라', text: COMMANDER_LINES.odra.ch13_start });
    expect(outroWithCommander(byId('blackMother'), odra)!.at(-2)).toEqual({ who: '오드라', text: COMMANDER_LINES.odra.ch14_end });
  });

  it('줄거리 원칙 (5.14 바뀜): 천인은 내려오지 않고 지켜보기만 한다. 13~14장에는 흰 빛 한 번, 선주와 묶지 않는다', () => {
    const lines = OURS.flatMap((id) => {
      const m = byId(id);
      return [...(m.dialogue?.intro ?? []), ...(m.dialogue?.outro ?? []), ...(m.radioScript ?? [])];
    });
    const celestial = lines.filter((l) => /천인|흰 빛/.test(l.text) || l.who.includes('천인'));
    expect(celestial.length).toBeGreaterThanOrEqual(1);
    expect(celestial.length).toBeLessThanOrEqual(3);
    // 천인이 나오는 줄은 선주 이야기와 섞지 않는다 (선주가 어디로 갔는지 짐작하게 하지 않는다)
    for (const l of celestial) expect(l.text).not.toMatch(/선주/);
    expect(OURS.map((id) => byId(id).briefing).join(' ')).not.toMatch(/천인/);
    for (const e of CODEX.filter((x) => OURS.includes(x.unlock))) expect(e.body).not.toMatch(/천인/);
  });

  it('13·14장 업적과 보상 색', () => {
    for (const a of ['ach_ch13', 'ach_ch14']) {
      expect(ACHIEVEMENTS.some((x) => x.id === a), a).toBe(true);
      expect(UNIT_COLORS.some((c) => c.achievement === a), a).toBe(true);
    }
    const ids = UNIT_COLORS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('봇이 보통 난이도·권장 레벨로 끝까지 깬다', () => {
  // 사령관·시드는 시험 때마다 같은 결과가 나오도록 고정. 조정 기록 (사령관 10명 × 시드 2판, tests/deepBot.ts): 작전마다 결과를 아래 SUMMARY 에 남긴다.
  // (5.12) 「삼킴」이 솟은 뒤 숨을 고르게 되어, 공성 전개로 싸우는 아이언클래드로도 깬다 (전에는 로건으로 봤다)
  const runs: Array<[string, string, number]> = [...OURS.map((id): [string, string, number] => [id, 'ironclad', 1]), ['swallower', 'logan', 1]];
  for (const [id, cmd, seed] of runs) {
    it(`${id} (${cmd})`, { timeout: 600_000 }, () => {
      const { state: s, ctx } = battle(id, cmd, seed);
      s.auto.produceSet = [...s.buildable];
      s.auto.skillSet = s.skills.map((k) => k.skillId);
      runDeepBot(s, ctx, 1500);
      expect(s.outcome, `${id}: ${s.endReason ?? ''} t=${Math.round(s.time)}`).toBe('victory');
      // 봇은 사람보다 빠르게 움직이므로 하한은 넉넉히 잡는다 (사람 기준 8~15분)
      expect(s.time).toBeGreaterThan(180);
      expect(s.time).toBeLessThan(1000);
    });
  }
});
