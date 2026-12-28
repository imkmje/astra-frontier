/** 5.4 외전: 보급 상자·보급품 목표·시간 제한·적 수 상한·궁극기 배수·연속 처치·둥근 선로 */
import { describe, expect, it } from 'vitest';
import { missionById, missions, unitById } from '../src/data/registry';
import { isSideOp } from '../src/data/chapters';
import { randomPool } from '../src/data/randomOp';
import { dailyOperation } from '../src/data/daily';
import { battleNotes } from '../src/engine/afterAction';
import { killUnit } from '../src/engine/combat';
import { objectiveStatus } from '../src/engine/objectives';
import { CRATE_ALLOY_SHARE, CRATE_LIFE } from '../src/engine/sideOps';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ultOnKill } from '../src/engine/ultimate';

function battle(id: string, main = 'helia', level = 10) {
  const { state: s, ctx } = createBattle({
    mission: missionById.get(id)!, loadout: { mainCommanderId: main, deputyId: 'dp_hana' },
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  return { s, ctx };
}
const far = { x: 2000, y: 700 };

describe('외전 (5.4)', () => {
  it('외전 작전은 오늘의 작전·무작위 전장 후보에 들지 않는다', () => {
    const side = missions.filter(isSideOp);
    expect(side.map((m) => m.id).sort()).toEqual(['beaconRelay', 'cartPush', 'flagMatch', 'mirrorTrial', 'miteFest', 'starGather', 'trainHeist']);
    expect(randomPool(missions, 99, () => 1, true).some(isSideOp)).toBe(false);
    for (const d of ['2026-01-01', '2026-05-05', '2026-12-14']) expect(isSideOp(dailyOperation(d, missions, 99)!.mission)).toBe(false);
  });

  it('화물칸을 부수면 상자가 떨어지고, 내 병력이 밟으면 보급품과 자재가 들어온다', () => {
    const { s, ctx } = battle('trainHeist');
    const car = spawnUnit(s, 'en_cargoCar', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
    killUnit(s, ctx, car);
    expect(s.crates?.length).toBe(1);
    expect(s.crates![0].amount).toBe(60);
    const alloy = s.resources.alloy;
    const me = s.units.find((u) => u.side === 'player' && u.stats.moveSpeed > 0)!;
    me.pos = { ...far };
    step(s, ctx);
    expect(s.haul).toBe(60);
    expect(s.crates!.length).toBe(0);
    expect(s.resources.alloy).toBeGreaterThanOrEqual(alloy + 60 * CRATE_ALLOY_SHARE);
  });

  it('금고 열차는 상자 여러 개로 흩어지고, 줍지 않은 상자는 시간이 지나면 사라진다', () => {
    const { s, ctx } = battle('trainHeist');
    const boss = spawnUnit(s, 'en_bossTrain', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
    killUnit(s, ctx, boss);
    const crates = s.crates!;
    expect(crates.length).toBeGreaterThan(1);
    expect(crates.reduce((a, c) => a + c.amount, 0)).toBeGreaterThanOrEqual(396);
    s.time += CRATE_LIFE + 1;
    step(s, ctx);
    expect(s.crates!.length).toBe(0);
    expect(s.haul ?? 0).toBe(0);
  });

  it('목표량은 마지막 장갑 열차를 놓쳐도 채울 수 있다 (5.128)', () => {
    const m = missionById.get('trainHeist')!;
    const last = Math.max(...m.waves.filter((w) => w.id.startsWith('armored')).map((w) => (w.trigger.type === 'time' ? w.trigger.at : 0)));
    const before = m.waves.filter((w) => w.trigger.type === 'time' && w.trigger.at < last && !w.id.startsWith('armored'))
      .reduce((t, w) => t + w.groups.reduce((a, g) => a + g.count * (m.loot![g.unitId] ?? 0), 0), 0);
    const goal = m.objectives[0];
    expect(goal.type === 'haul' && goal.amount).toBeLessThan(before * 0.95);
  });

  it('놓친 상자는 진 뒤에 알려 준다 (5.128)', () => {
    const { s, ctx } = battle('trainHeist');
    const boss = spawnUnit(s, 'en_bossTrain', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
    killUnit(s, ctx, boss);
    s.time += CRATE_LIFE + 1;
    step(s, ctx);
    expect(s.haulLost).toBeGreaterThanOrEqual(396);
    s.time = 720;
    step(s, ctx);
    expect(s.outcome).toBe('defeat');
    expect(battleNotes(s, ctx).find((n) => n.id === 'crates')?.fact).toContain('줍지 못했습니다');
  });

  it('보급품을 다 모으면 승리, 시간이 다 되면 패배', () => {
    const a = battle('trainHeist');
    a.s.haul = 4800;
    step(a.s, a.ctx);
    expect(a.s.outcome).toBe('victory');
    const b = battle('trainHeist');
    expect(objectiveStatus(b.s, b.ctx)?.detail).toContain('챙긴 보급품 0/4800');
    b.s.time = 719;
    step(b.s, b.ctx);
    expect(b.s.outcome).toBe('running');
    b.s.time = 720;
    step(b.s, b.ctx);
    expect(b.s.outcome).toBe('defeat');
    expect(b.s.endReason).toBe('시간이 다 됐습니다');
  });

  it('열차는 둥근 선로를 몇 바퀴든 돈다 (사라지지 않는다)', () => {
    const { s, ctx } = battle('trainHeist');
    const path = ctx.mission.map.paths[0];
    expect(path.points[0]).toBe(path.points[path.points.length - 1]);
    s.time = 13;
    for (let i = 0; i < 60 * 30; i++) step(s, ctx); // 30초
    const cars = s.units.filter((u) => u.waveId === 't1');
    expect(cars.length).toBeGreaterThan(0);
    const last = cars[0];
    // 마지막 구간으로 옮겨 놓고 끝까지 달리게 한다
    const end = ctx.pointDefs.get(path.points[path.points.length - 2])!.pos;
    last.pos = { ...end };
    if (last.order.type === 'followPath') last.order = { ...last.order, index: path.points.length - 1 };
    for (let i = 0; i < 60 * 25; i++) step(s, ctx);
    expect(s.units.includes(last) || last.hp <= 0).toBe(true);
    if (last.hp > 0 && last.order.type === 'followPath') expect(last.order.index).toBeLessThan(path.points.length - 1);
  });

  it('진드기 대축제: 살아 있는 적이 80을 넘지 않는다', () => {
    const { s, ctx } = battle('miteFest');
    s.units = s.units.filter((u) => u.side !== 'player' || u.stats.moveSpeed === 0);
    for (let i = 0; i < 60 * 90; i++) {
      step(s, ctx);
      if (s.outcome !== 'running') break;
      const n = s.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;
      expect(n).toBeLessThanOrEqual(80);
    }
  });

  it('진드기 대축제: 궁극기 게이지가 3배로 차고, 연속 처치를 센다', () => {
    const a = battle('miteFest', 'helia', 20);
    const b = battle('trainHeist', 'helia', 20);
    expect(a.s.ult?.player?.chargeMul).toBe(3);
    a.s.ult!.player!.charge = 0; b.s.ult!.player!.charge = 0;
    const m1 = spawnUnit(a.s, 'en_mite', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
    const m2 = spawnUnit(b.s, 'en_mite', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
    ultOnKill(a.s, m1); ultOnKill(b.s, m2);
    expect(a.s.ult!.player!.charge).toBeCloseTo(b.s.ult!.player!.charge * 3, 5);

    const { s, ctx } = battle('miteFest');
    for (let i = 0; i < 5; i++) {
      const m = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
      killUnit(s, ctx, m);
      s.time += 1;
    }
    expect(s.combo?.n).toBe(5);
    s.time += 3.5;
    step(s, ctx);
    expect(s.combo?.n).toBe(0);
    expect(s.combo?.best).toBe(5);
  });

  it('진드기 대축제: 보스가 낳는 새끼도 적 수 상한(80)을 넘지 않는다', () => {
    const { s, ctx } = battle('miteFest');
    s.units = s.units.filter((u) => u.side !== 'player' || u.stats.moveSpeed === 0);
    for (const w of ctx.mission.waves) { s.waveStartedAt[w.id] = 0; s.waveSpawned[w.id] = 1e9; } // 웨이브는 멈춘다
    const king = spawnUnit(s, 'en_festKing', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
    for (let i = 0; i < 76; i++) spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: far.x + (i % 10) * 12, y: far.y + 200 }, { type: 'idle' });
    king.nextSpawnAt = s.time;
    step(s, ctx);
    const alive = () => s.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;
    expect(alive()).toBe(80);
    expect(s.units.filter((u) => u.parentUid === king.uid).length).toBe(3);
  });
});

/* 외전을 늘림: 열차 강도 12분 · 진드기 대축제 8분 */
describe('외전 길이·새 장면', () => {
  const heist = missionById.get('trainHeist')!;
  const fest = missionById.get('miteFest')!;
  const wave = (m: typeof heist, id: string) => m.waves.find((w) => w.id === id)!;
  const at = (m: typeof heist, id: string) => { const t = wave(m, id).trigger; return t.type === 'time' ? t.at : -1; };

  it('열차 강도는 12분, 진드기 대축제는 8분이다 (글에도 그렇게 적혀 있다)', () => {
    expect(heist.timeLimit).toBe(720);
    const goal = heist.objectives[0];
    expect(goal.type === 'haul' && goal.amount).toBe(4800);
    expect(heist.briefing).toContain('12분');
    expect(fest.objectives[0].type === 'holdOut' && fest.objectives[0].duration).toBe(480);
    expect(fest.briefing).toContain('8분');
    for (const m of [heist, fest]) {
      const text = [m.briefing, ...m.objectives.map((o) => o.label), ...(m.dialogue?.intro ?? []).map((l) => l.text)].join(' ');
      expect(text, m.id).not.toMatch(m === heist ? /8분|1500|5300/ : /5분/);
    }
  });

  it('교신은 시간 순서이고 작전이 끝나기 전에 모두 나온다 ("1분 남았어요"는 끝 1분 전)', () => {
    for (const [m, end] of [[heist, 720], [fest, 480]] as const) {
      const ts = (m.radioScript ?? []).map((r) => (r.trigger.type === 'time' ? r.trigger.at : 0));
      expect(ts, m.id).toEqual([...ts].sort((a, b) => a - b));
      expect(Math.max(...ts), m.id).toBeLessThan(end);
      expect(new Set((m.radioScript ?? []).map((r) => r.id)).size).toBe(ts.length);
    }
    const oneMin = heist.radioScript!.find((r) => r.text.includes('1분 남았'))!;
    expect(oneMin.trigger.type === 'time' && oneMin.trigger.at).toBe(660);
    const half = fest.radioScript!.find((r) => r.text.includes('30초만 더'))!;
    expect(half.trigger.type === 'time' && half.trigger.at).toBe(450);
  });

  it('열차 강도: 화물 열차가 끝까지 오고, 점점 빨라지며, 경비대 습격도 끝까지 있다', () => {
    const trains = heist.waves.filter((w) => /^t\d+$/.test(w.id));
    const times = trains.map((w) => at(heist, w.id));
    expect(Math.max(...times)).toBeGreaterThanOrEqual(660);
    const speeds = trains.map((w) => w.pathSpeed!);
    expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
    expect(Math.max(...speeds)).toBeLessThanOrEqual(60);
    const guards = heist.waves.filter((w) => /^a\d+$/.test(w.id)).map((w) => at(heist, w.id));
    expect(guards.length).toBeGreaterThanOrEqual(7);
    expect(Math.max(...guards)).toBeGreaterThanOrEqual(600);
  });

  it('열차 강도: 금고 열차가 5분 30초·9분에 두 번, 장갑 열차가 10분 30초 무렵에 들어온다', () => {
    expect(at(heist, 'vault')).toBe(330);
    expect(at(heist, 'vault2')).toBe(540);
    for (const id of ['vault', 'vault2']) expect(wave(heist, id).groups[0].unitId).toBe('en_bossTrain');
    expect(wave(heist, 'vault2Escort').groups[0].count).toBe(3);
    const t = at(heist, 'armored');
    expect(t).toBeGreaterThanOrEqual(615);
    expect(t).toBeLessThanOrEqual(660);
    expect(wave(heist, 'armored').groups[0].unitId).toBe('en_armoredTrain');
    const cars = ['armoredLead', 'armoredTail'].flatMap((id) => wave(heist, id).groups.map((g) => g.unitId));
    expect(cars).toContain('en_turretCar');
    expect(heist.loot?.en_armoredTrain).toBeGreaterThan(heist.loot!.en_bossTrain);
  });

  it('장갑 열차는 금고 열차보다 단단하고 되쏘며, 부수면 상자 600어치가 흩어진다', () => {
    const vault = unitById.get('en_bossTrain')!, armored = unitById.get('en_armoredTrain')!;
    expect(armored.tags).toContain('boss');
    expect(armored.visual.locomotion).toBe('rail');
    expect(armored.stats.maxHp + (armored.stats.maxShield ?? 0)).toBeGreaterThan(vault.stats.maxHp + (vault.stats.maxShield ?? 0));
    expect(armored.stats.armor).toBeGreaterThan(vault.stats.armor);
    expect(armored.stats.attackRange).toBeGreaterThan(0);
    expect(armored.phases?.length).toBeGreaterThan(0);
    expect(unitById.get('en_turretCar')!.stats.attackRange).toBeGreaterThan(unitById.get('en_cargoCar')!.stats.attackRange);
    const { s, ctx } = battle('trainHeist');
    const boss = spawnUnit(s, 'en_armoredTrain', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
    killUnit(s, ctx, boss);
    expect(s.crates!.length).toBe(6);
    expect(s.crates!.reduce((a, c) => a + c.amount, 0)).toBe(600);
  });

  it('장갑 열차가 제때 선로에 나타난다', () => {
    const { s, ctx } = battle('trainHeist');
    s.units = s.units.filter((u) => u.side !== 'player' || u.stats.moveSpeed === 0);
    for (const w of ctx.mission.waves) if (!w.id.startsWith('armored')) { s.waveStartedAt[w.id] = 0; s.waveSpawned[w.id] = 1e9; }
    s.time = at(heist, 'armoredLead') - 1;
    for (let i = 0; i < 60 * 15; i++) step(s, ctx);
    const ids = s.units.filter((u) => u.side === 'enemy').map((u) => u.defId);
    expect(ids).toContain('en_armoredTrain');
    expect(ids.filter((x) => x === 'en_turretCar').length).toBe(3);
    const train = s.units.find((u) => u.defId === 'en_armoredTrain')!;
    expect(train.order.type).toBe('followPath');
  });

  it('진드기 대축제: 떼가 끝까지 오고, 큰엄마(약 4분)·축제의 왕(약 6분 30초)이 나온다', () => {
    const mites = fest.waves.filter((w) => /^m\d+$/.test(w.id));
    const sides = fest.waves.filter((w) => /^s\d+$/.test(w.id));
    expect(Math.max(...mites.map((w) => at(fest, w.id)))).toBeGreaterThanOrEqual(440);
    expect(Math.max(...sides.map((w) => at(fest, w.id)))).toBeGreaterThanOrEqual(440);
    // 완만한 오르막: 떼는 줄지 않고, 한 번에 늘어나는 폭은 5마리 이하
    const n = mites.map((w) => w.groups.find((g) => g.unitId === 'en_mite')!.count);
    for (let i = 1; i < n.length; i++) { expect(n[i]).toBeGreaterThanOrEqual(n[i - 1]); expect(n[i] - n[i - 1]).toBeLessThanOrEqual(5); }
    expect(at(fest, 'bigMama')).toBe(235);
    expect(at(fest, 'festKing')).toBe(390);
    expect(wave(fest, 'festKing').groups.some((g) => g.unitId === 'en_festKing')).toBe(true);
  });

  it('축제의 왕은 큰엄마보다 크고 단단하며, 제때 나타난다', () => {
    const mama = unitById.get('en_hiveMother')!, king = unitById.get('en_festKing')!;
    expect(king.tags).toContain('boss');
    expect(king.stats.maxHp).toBeGreaterThan(mama.stats.maxHp);
    expect(king.visual.size).toBeGreaterThan(mama.visual.size);
    expect(king.spawner?.unitId).toBe('en_mite');
    const { s, ctx } = battle('miteFest');
    s.units = s.units.filter((u) => u.side !== 'player' || u.stats.moveSpeed === 0);
    for (const w of ctx.mission.waves) if (w.id !== 'festKing') { s.waveStartedAt[w.id] = 0; s.waveSpawned[w.id] = 1e9; }
    s.time = 389;
    for (let i = 0; i < 60 * 6; i++) step(s, ctx);
    expect(s.units.some((u) => u.defId === 'en_festKing' && u.hp > 0)).toBe(true);
  });

  it('진드기 대축제: 8분을 버티면 승리', () => {
    const { s, ctx } = battle('miteFest');
    for (const w of ctx.mission.waves) { s.waveStartedAt[w.id] = 0; s.waveSpawned[w.id] = 1e9; }
    s.time = 470;
    step(s, ctx);
    expect(s.outcome).toBe('running');
    s.time = 480.1;
    step(s, ctx);
    expect(s.outcome).toBe('victory');
  });
});
